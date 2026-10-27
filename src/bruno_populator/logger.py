"""Structured logging configuration for Bruno Populator."""

import logging
import os
import sys
from enum import Enum
from pathlib import Path
from typing import Any

from paths import DEFAULT_LOG_FILE


class LogLevelMode(str, Enum):
    """Logging environment modes determining which env var controls log levels."""

    POPULATOR = "POPULATOR"  # Uses LOG_LEVEL env var (default: INFO)
    CONVERSE = "CONVERSE"  # Uses CONVERSE_LOG_LEVEL env var (default: WARNING)


_CURRENT_LOG_MODE: LogLevelMode = LogLevelMode.POPULATOR
_MANAGED_LOGGERS: set[logging.Logger] = set()


def set_log_level_mode(mode: LogLevelMode) -> None:
    """
    Set the active global logging mode (LogLevelMode.POPULATOR or LogLevelMode.CONVERSE).

    Updates existing managed loggers and sets default level behavior for future get_logger calls.
    """
    global _CURRENT_LOG_MODE
    _CURRENT_LOG_MODE = mode

    target_level = get_current_mode_log_level()
    for logger_obj in _MANAGED_LOGGERS:
        logger_obj.setLevel(target_level)


def get_current_mode_log_level() -> int:
    """Read target log level integer based on the active LogLevelMode."""
    if _CURRENT_LOG_MODE == LogLevelMode.CONVERSE:
        env_level = os.environ.get("CONVERSE_LOG_LEVEL", "WARNING")
    else:
        env_level = os.environ.get("LOG_LEVEL", "INFO")
    return parse_log_level(env_level)


def parse_log_level(level_val: Any) -> int:
    """
    Parse log level input (string name or int) into standard logging level integer.

    Supports 'DEBUG', 'INFO', 'WARNING', 'ERROR', 'CRITICAL' (case-insensitive) or int.
    Defaults to logging.INFO (20) if unrecognized.
    """
    if isinstance(level_val, int):
        return level_val
    if isinstance(level_val, str):
        val_upper = level_val.strip().upper()
        if hasattr(logging, val_upper):
            return getattr(logging, val_upper)
        if val_upper.isdigit():
            return int(val_upper)
    return logging.INFO


def get_default_log_file() -> Path:
    """Return the active default log file path, allowing override via RAGFLOW_LOG_FILE env var."""
    override = os.environ.get("RAGFLOW_LOG_FILE")
    if override:
        return Path(override).resolve()
    return DEFAULT_LOG_FILE


def set_default_log_file(new_log_file: Path | str, mode: str = "a") -> None:
    """
    Dynamically switch the default log file for all managed loggers.
    Updates existing FileHandlers on managed loggers to point to new_log_file.
    """
    resolved = Path(new_log_file).resolve()
    os.environ["RAGFLOW_LOG_FILE"] = str(resolved)
    resolved.parent.mkdir(parents=True, exist_ok=True)

    formatter = logging.Formatter(
        fmt="[%(asctime)s] [%(levelname)s] [%(name)s]: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    for logger_obj in _MANAGED_LOGGERS:
        # Close and remove existing FileHandlers
        file_handlers = [h for h in logger_obj.handlers if isinstance(h, logging.FileHandler)]
        for h in file_handlers:
            h.close()
            logger_obj.removeHandler(h)

        # Add new FileHandler pointing to resolved log file
        new_handler = logging.FileHandler(resolved, mode=mode, encoding="utf-8")
        new_handler.setFormatter(formatter)
        logger_obj.addHandler(new_handler)


def get_logger(
    name: str = "bruno_populator",
    level: int | str | None = None,
    log_file: Path | str | None = None,
) -> logging.Logger:
    """
    Retrieve or create a configured logger with standard formatting.

    If level is provided, it explicitly overrides. Otherwise, uses the active LogLevelMode environment setting.
    If log_file is provided (defaults to active default log file), logs will also be appended to that file.
    """
    logger = logging.getLogger(name)
    _MANAGED_LOGGERS.add(logger)

    if level is not None:
        target_level = parse_log_level(level)
    else:
        target_level = get_current_mode_log_level()

    logger.setLevel(target_level)

    formatter = logging.Formatter(
        fmt="[%(asctime)s] [%(levelname)s] [%(name)s]: %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S",
    )

    # Console stream handler
    has_stream_handler = any(
        isinstance(h, logging.StreamHandler) and not isinstance(h, logging.FileHandler) for h in logger.handlers
    )
    if not has_stream_handler:
        if hasattr(sys.stdout, "reconfigure"):
            try:
                sys.stdout.reconfigure(encoding="utf-8", errors="replace")
            except Exception:
                pass

        stream_handler = logging.StreamHandler(sys.stdout)
        stream_handler.setFormatter(formatter)
        logger.addHandler(stream_handler)

    # File handler
    target_file = get_default_log_file() if log_file is None else (Path(log_file).resolve() if log_file else None)
    if target_file:
        has_file_handler = any(
            isinstance(h, logging.FileHandler) and Path(h.baseFilename) == target_file for h in logger.handlers
        )
        if not has_file_handler:
            target_file.parent.mkdir(parents=True, exist_ok=True)
            file_handler = logging.FileHandler(target_file, encoding="utf-8")
            file_handler.setFormatter(formatter)
            logger.addHandler(file_handler)

    return logger

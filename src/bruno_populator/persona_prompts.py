"""System prompts of a project's personas: one Markdown file each in data/<project>/prompts."""

import re
from pathlib import Path
from typing import Any

from bruno_populator.logger import get_logger

logger = get_logger("bruno_populator.persona_prompts")

PROMPTS_DIR_NAME = "prompts"
# Projects created before the files existed have their prompts in context_state.json
LEGACY_METADATA_KEYS = ("generated_persona_prompts", "generated_prompt_files")


def load_persona_prompts(data_dir: Path, metadata: dict[str, Any]) -> dict[str, str]:
    """Return the prompt of each persona key. The files are the only source as soon as there are any."""
    files = _prompt_files(data_dir)
    if files:
        return {f.stem: f.read_text(encoding="utf-8") for f in files}
    legacy = metadata.get(LEGACY_METADATA_KEYS[0])
    return dict(legacy) if isinstance(legacy, dict) else {}


def save_persona_prompts(data_dir: Path, metadata: dict[str, Any], prompts: dict[str, str]) -> None:
    """Replace the prompts of the project."""
    prompts_dir = data_dir / PROMPTS_DIR_NAME
    prompts_dir.mkdir(parents=True, exist_ok=True)
    for key, prompt in prompts.items():
        (prompts_dir / f"{key}.md").write_text(prompt, encoding="utf-8", newline="\n")
    for outdated in [f for f in _prompt_files(data_dir) if f.stem not in prompts]:
        outdated.unlink()
        logger.info(f"Removed the prompt '{outdated.name}': this persona is no longer part of the project.")
    for key in LEGACY_METADATA_KEYS:
        metadata.pop(key, None)


def prompt_field(prompt: str, field: str) -> str | None:
    """Return the value of a '- FIELD: value' line, or None if it is missing, empty or still a '[PLACEHOLDER]'."""
    match = re.search(rf"^[ \t]*-[ \t]*{re.escape(field)}:[ \t]*(.+)$", prompt, flags=re.MULTILINE)
    value = match.group(1).strip() if match else ""
    return value if value and not value.startswith("[") else None


def has_prompt_files(data_dir: Path) -> bool:
    return bool(_prompt_files(data_dir))


def _prompt_files(data_dir: Path) -> list[Path]:
    return sorted((data_dir / PROMPTS_DIR_NAME).glob("persona_*.md"))

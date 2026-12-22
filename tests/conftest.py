"""Pytest test configuration and global fixtures."""

from pathlib import Path

import pytest

from bruno_populator.logger import set_default_log_file
from paths import TEST_LOG_FILE


def pytest_sessionstart(session: pytest.Session) -> None:
    """
    Configure all loggers to write to logs/pytest.log instead of ragflow_client.log.
    Prevents pytest runs from polluting the main application runtime logs.
    """
    set_default_log_file(TEST_LOG_FILE, mode="w")


@pytest.fixture(autouse=True)
def isolate_single_calls_dir(tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch) -> Path:
    """
    Ensure all tests run with an isolated single_calls directory in tmp_path.
    Prevents tests from modifying live files in bruno/RAGFlowApiClient/collections/RAGFlow single calls/
    while scripts or pipelines are running in parallel.
    """
    test_dir = tmp_path_factory.mktemp("single_calls")
    monkeypatch.setattr(
        "bruno_populator.steps.step_2_create_dataset.DEFAULT_SINGLE_CALLS_DIR",
        test_dir,
    )
    return test_dir


@pytest.fixture(autouse=True)
def isolate_environment(tmp_path_factory: pytest.TempPathFactory, monkeypatch: pytest.MonkeyPatch) -> Path:
    """
    Point the default config at an empty temporary project instead of the one from .env.
    Prevents tests from overwriting context_state.json of real projects or calling a real RAGFlow server.
    Values that tests load into os.environ are reset afterwards.
    """
    data_dir = tmp_path_factory.mktemp("project")
    (data_dir / "requirements.md").write_text("# Requirements\n", encoding="utf-8")
    (data_dir / "sources").mkdir()
    monkeypatch.setenv("DATA_DIR", str(data_dir))
    monkeypatch.setenv("BASE_URL", "http://localhost:9380")
    monkeypatch.setenv("RAGFLOW_API_KEY", "")
    monkeypatch.setenv("DEBUG", "false")
    return data_dir

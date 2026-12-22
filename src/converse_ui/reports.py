"""Conversation reports of a UI session, stored as Markdown files next to its messages."""

import re
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from bruno_populator.exceptions import BrunoPopulatorError
from converse_ui.store import ProjectStore

REPORTS_DIR_NAME = "reports"
# Before a session could have several reports, there was only this one
LEGACY_REPORT_FILENAME = "conversation_report.md"
# The id is the creation time, in a form that is safe as a file name
ID_FORMAT = "%Y-%m-%dT%H-%M-%S-%fZ"
ID_PATTERN = r"\d{4}-\d{2}-\d{2}T\d{2}-\d{2}-\d{2}-\d{6}Z"


class ReportStore:
    """Finds, names and deletes report files."""

    def __init__(self, store: ProjectStore):
        self.store = store

    def _reports_dir(self, project: str, session_id: str) -> Path:
        return self.store.session_dir(project, session_id) / REPORTS_DIR_NAME

    def new_path(self, project: str, session_id: str) -> Path:
        return self._reports_dir(project, session_id) / f"{_new_id(datetime.now(timezone.utc))}.md"

    def path(self, project: str, session_id: str, report_id: str) -> Path:
        path = self._reports_dir(project, session_id) / f"{report_id}.md"
        if not re.fullmatch(ID_PATTERN, report_id) or not path.is_file():
            raise BrunoPopulatorError("This report does not exist anymore.")
        return path

    def list(self, project: str, session_id: str) -> list[dict[str, Any]]:
        """All reports of a session, newest first."""
        self._adopt_legacy_report(project, session_id)
        paths = self._reports_dir(project, session_id).glob("*.md")
        reports = [describe_report(p) for p in paths if re.fullmatch(ID_PATTERN, p.stem)]
        return sorted(reports, key=lambda r: r["id"], reverse=True)

    def delete(self, project: str, session_id: str, report_id: str) -> None:
        self.path(project, session_id, report_id).unlink()

    def _adopt_legacy_report(self, project: str, session_id: str) -> None:
        legacy = self.store.session_dir(project, session_id) / LEGACY_REPORT_FILENAME
        if not legacy.is_file():
            return
        created_at = datetime.fromtimestamp(legacy.stat().st_mtime, timezone.utc)
        reports_dir = self._reports_dir(project, session_id)
        reports_dir.mkdir(exist_ok=True)
        legacy.replace(reports_dir / f"{_new_id(created_at)}.md")


def _new_id(created_at: datetime) -> str:
    return created_at.strftime(ID_FORMAT)


def describe_report(path: Path) -> dict[str, Any]:
    created_at = datetime.strptime(path.stem, ID_FORMAT).replace(tzinfo=timezone.utc)
    return {"id": path.stem, "created_at": created_at.isoformat()}


def download_name(project: str, path: Path) -> str:
    """'vr_bank report 2026-12-22 15-40.md'"""
    created_at = datetime.strptime(path.stem, ID_FORMAT)
    return f"{project} report {created_at:%Y-%m-%d %H-%M}.md"

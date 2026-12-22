"""File-based storage for UI projects, personas and chat sessions."""

import json
import re
import shutil
import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from bruno_converser.session import describe_persona
from bruno_populator.exceptions import BrunoPopulatorError
from bruno_populator.logger import get_logger
from bruno_populator.persona_prompts import load_persona_prompts
from paths import CONTEXT_STATE_FILENAME, PROJECT_ROOT

logger = get_logger("converse_ui.store")

DATA_ROOT = PROJECT_ROOT / "data"
SESSIONS_DIR_NAME = "sessions"
SESSION_FILENAME = "session.json"
TURNS_DIR_NAME = "turns"
TITLE_MAX_LEN = 60


def now_iso() -> str:
    """Return current UTC timestamp in ISO 8601 format."""
    return datetime.now(timezone.utc).isoformat()


def _read_metadata(project_dir: Path) -> dict[str, Any]:
    """Read metadata dict from a project's context_state.json (empty dict if missing/corrupt)."""
    state_file = project_dir / CONTEXT_STATE_FILENAME
    if not state_file.exists():
        return {}
    try:
        with open(state_file, encoding="utf-8") as f:
            data = json.load(f)
        metadata = data.get("metadata") if isinstance(data, dict) else None
        return metadata if isinstance(metadata, dict) else {}
    except Exception as exc:
        logger.warning(f"Failed to read context state '{state_file}': {exc}")
        return {}


class ProjectStore:
    """Discovers project folders under data/ and manages their chat sessions on disk."""

    def __init__(self, data_root: Path = DATA_ROOT):
        self.data_root = data_root.resolve()

    # ----- Projects -------------------------------------------------------------------------------

    def project_dir(self, project: str) -> Path:
        """Resolve a project folder by name, rejecting anything outside data_root."""
        candidate = (self.data_root / project).resolve()
        if candidate.parent != self.data_root or not candidate.is_dir():
            raise BrunoPopulatorError(f"Unknown project '{project}'.")
        return candidate

    def list_projects(self) -> list[dict[str, Any]]:
        """List all project folders with their readiness and session counts."""
        if not self.data_root.exists():
            return []
        projects = []
        for path in sorted(self.data_root.iterdir(), key=lambda p: p.name.lower()):
            if not path.is_dir():
                continue
            chats = _read_metadata(path).get("created_chats")
            sessions_dir = path / SESSIONS_DIR_NAME
            projects.append(
                {
                    "name": path.name,
                    "ready": isinstance(chats, dict) and bool(chats),
                    "persona_count": len(chats) if isinstance(chats, dict) else 0,
                    "session_count": len(list(sessions_dir.glob(f"*/{SESSION_FILENAME}")))
                    if sessions_dir.exists()
                    else 0,
                }
            )
        return projects

    def list_personas(self, project: str) -> list[dict[str, str]]:
        """List personas that have a created RAGFlow chat, sorted like ConversationSession."""
        project_dir = self.project_dir(project)
        metadata = _read_metadata(project_dir)
        chats = metadata.get("created_chats")
        if not isinstance(chats, dict) or not chats:
            return []
        prompts = load_persona_prompts(project_dir, metadata)
        return [describe_persona(key, prompts.get(key)) for key in sorted(chats.keys())]

    # ----- Sessions -------------------------------------------------------------------------------

    def sessions_dir(self, project: str) -> Path:
        return self.project_dir(project) / SESSIONS_DIR_NAME

    def session_dir(self, project: str, session_id: str) -> Path:
        if not re.fullmatch(r"[0-9a-f]{32}", session_id):
            raise BrunoPopulatorError(f"Invalid session id '{session_id}'.")
        return self.sessions_dir(project) / session_id

    def turns_dir(self, project: str, session_id: str) -> Path:
        return self.session_dir(project, session_id) / TURNS_DIR_NAME

    def create_session(self, project: str) -> dict[str, Any]:
        """Create and persist a new empty session for the project."""
        personas = self.list_personas(project)
        if not personas:
            raise BrunoPopulatorError(
                f"Project '{project}' has no created chats yet. Run the Bruno Populator pipeline first."
            )
        timestamp = now_iso()
        session = {
            "id": uuid.uuid4().hex,
            "project": project,
            "title": "New session",
            "created_at": timestamp,
            "updated_at": timestamp,
            "active_persona": personas[0]["key"],
            "messages": [],
        }
        self.save_session(session)
        logger.info(f"Created UI session '{session['id']}' in project '{project}'.")
        return session

    def load_session(self, project: str, session_id: str) -> dict[str, Any]:
        session_file = self.session_dir(project, session_id) / SESSION_FILENAME
        if not session_file.exists():
            raise BrunoPopulatorError(f"Session '{session_id}' not found in project '{project}'.")
        with open(session_file, encoding="utf-8") as f:
            return json.load(f)

    def save_session(self, session: dict[str, Any]) -> None:
        session_dir = self.session_dir(session["project"], session["id"])
        session_dir.mkdir(parents=True, exist_ok=True)
        tmp_file = session_dir / f"{SESSION_FILENAME}.tmp"
        with open(tmp_file, "w", encoding="utf-8") as f:
            json.dump(session, f, indent=2, ensure_ascii=False)
        tmp_file.replace(session_dir / SESSION_FILENAME)

    def delete_session(self, project: str, session_id: str) -> None:
        """Delete a session for good, with its turn files and reports."""
        session_dir = self.session_dir(project, session_id)
        if not (session_dir / SESSION_FILENAME).exists():
            raise BrunoPopulatorError(f"Session '{session_id}' not found in project '{project}'.")
        shutil.rmtree(session_dir)
        logger.info(f"Deleted UI session '{session_id}' in project '{project}'.")

    def list_sessions(self, project: str) -> list[dict[str, Any]]:
        """List session summaries (without messages), most recently updated first."""
        sessions_dir = self.sessions_dir(project)
        if not sessions_dir.exists():
            return []
        summaries = []
        for session_file in sessions_dir.glob(f"*/{SESSION_FILENAME}"):
            try:
                with open(session_file, encoding="utf-8") as f:
                    session = json.load(f)
            except Exception as exc:
                logger.warning(f"Skipping unreadable session file '{session_file}': {exc}")
                continue
            summaries.append(
                {
                    "id": session["id"],
                    "title": session.get("title", "Untitled"),
                    "created_at": session.get("created_at"),
                    "updated_at": session.get("updated_at"),
                    "message_count": len(session.get("messages", [])),
                }
            )
        return sorted(summaries, key=lambda s: s.get("updated_at") or "", reverse=True)

    @staticmethod
    def title_from_message(content: str) -> str:
        """Derive a session title from the first user message."""
        single_line = " ".join(content.split())
        return single_line if len(single_line) <= TITLE_MAX_LEN else single_line[: TITLE_MAX_LEN - 1].rstrip() + "…"

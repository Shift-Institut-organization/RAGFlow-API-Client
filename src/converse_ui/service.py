"""Chat orchestration between UI sessions and the Bruno-based converser runner."""

import json
import re
import threading
import time
import uuid
from collections.abc import Iterator
from pathlib import Path
from typing import Any, Protocol

from bruno_converser.report_generator import (
    extract_chunks_from_turn_file,
    extract_cited_indices,
    extract_page_numbers,
    generate_conversation_report,
)
from bruno_converser.runner import ConverserRunner
from bruno_converser.session import ConversationSession, clean_persona_name
from bruno_populator.exceptions import BrunoPopulatorError
from bruno_populator.logger import get_logger
from bruno_populator.pipeline.context import PipelineContext
from converse_ui.store import ProjectStore, now_iso
from paths import SOURCES_DIR_NAME, STAGED_SOURCES_DIR_NAME

logger = get_logger("converse_ui.service")

REPORT_FILENAME = "conversation_report.md"

# Converse.yml is a single shared file that gets rewritten per request, so only one
# Bruno converse call may run at a time across all projects and sessions.
_CONVERSE_LOCK = threading.Lock()


class MessageSender(Protocol):
    def send_message(self, session: ConversationSession, user_input: str) -> str: ...


class MockConverserRunner:
    """Offline stand-in for ConverserRunner, used to demo/develop the UI without RAGFlow."""

    def __init__(self, delay_seconds: float = 1.5):
        self.delay_seconds = delay_seconds

    def send_message(self, session: ConversationSession, user_input: str) -> str:
        session.add_user_message(user_input)
        time.sleep(self.delay_seconds)
        name = clean_persona_name(session.active_persona_key)
        answer = (
            f"(Mock reply from **{name}**) You said: “{user_input.strip()}”. "
            f"In a real run this answer comes from the RAGFlow chat of this persona [ID:0]."
        )
        session.add_persona_response(session.active_persona_key, answer)
        return answer


class ChatService:
    """Runs conversation rounds for UI sessions and persists the transcript after every reply."""

    def __init__(self, store: ProjectStore, runner: MessageSender | None = None):
        self.store = store
        self._runner = runner
        # Sessions in which a persona is answering. Saving the answer would bring a deleted session back.
        self._answering: set[str] = set()

    @property
    def runner(self) -> MessageSender:
        if self._runner is None:
            self._runner = ConverserRunner()
        return self._runner

    def _build_conversation(self, project: str, session_id: str) -> ConversationSession:
        context = PipelineContext(data_dir=self.store.project_dir(project))
        context.load_existing_state()
        return ConversationSession(context=context, history_dir=self.store.turns_dir(project, session_id))

    @staticmethod
    def _to_history(messages: list[dict[str, Any]], tag_names: list[str] | None = None) -> list[dict[str, Any]]:
        """Convert stored UI messages into ConversationSession history entries (optionally without @tags)."""
        history = []
        for msg in messages:
            if msg.get("role") == "user":
                content = strip_mentions(msg["content"], tag_names) if tag_names else msg["content"]
                history.append({"role": "user", "content": content})
            elif msg.get("role") == "assistant":
                history.append({"role": "assistant", "persona": msg["persona"], "content": msg["content"]})
        return history

    def send(
        self, project: str, session_id: str, content: str, persona_key: str | None = None
    ) -> Iterator[dict[str, Any]]:
        """
        Let one persona answer a message and yield UI events as they happen.

        Without a persona, the one that was asked last answers.
        """
        session = self.store.load_session(project, session_id)
        personas = self.store.list_personas(project)
        persona_key = persona_key or session["active_persona"]
        if persona_key not in [p["key"] for p in personas]:
            raise BrunoPopulatorError(f"Unknown persona '{persona_key}'.")

        # @tags only choose who answers; personas never see them, so they don't start tagging too
        tag_names = [p["name"] for p in personas]
        content = strip_mentions(content, tag_names)
        if not content:
            raise BrunoPopulatorError("Message content cannot be empty.")

        prior_messages = list(session["messages"])
        user_message = {
            "id": uuid.uuid4().hex,
            "role": "user",
            "content": content,
            "to": persona_key,
            "timestamp": now_iso(),
        }
        if not any(m["role"] == "user" for m in prior_messages):
            session["title"] = self.store.title_from_message(content)
        session["active_persona"] = persona_key
        self._add_message(session, user_message)
        yield {"type": "message", "message": user_message}
        yield {"type": "typing", "persona": persona_key}

        conversation = self._build_conversation(project, session_id)
        # send_message appends the user question itself, so it is left out of the history here
        conversation.history = self._to_history(prior_messages, tag_names)
        conversation.set_active_persona(persona_key)
        self._answering.add(session_id)
        try:
            with _CONVERSE_LOCK:
                answer = self.runner.send_message(conversation, content)
        except Exception as exc:
            logger.error(f"Converse request for '{persona_key}' failed: {exc}", exc_info=True)
            yield {"type": "error", "persona": persona_key, "error": str(exc)}
        else:
            turn_count = sum(
                1 for m in conversation.history if m.get("role") == "assistant" and m.get("persona") == persona_key
            )
            reply = {
                "id": uuid.uuid4().hex,
                "role": "assistant",
                "persona": persona_key,
                "content": answer,
                "timestamp": now_iso(),
                "turn_file": f"{persona_key}_message_{turn_count:02d}.json",
            }
            reply["references"] = self._cited_references(project, session_id, reply)
            self._add_message(session, reply)
            yield {"type": "message", "message": reply}
        finally:
            self._answering.discard(session_id)

        yield {"type": "done", "session": {k: v for k, v in session.items() if k != "messages"}}

    def _add_message(self, session: dict[str, Any], message: dict[str, Any]) -> None:
        session["messages"].append(message)
        session["updated_at"] = message["timestamp"]
        self.store.save_session(session)

    def _cited_references(self, project: str, session_id: str, reply: dict[str, Any]) -> dict[str, dict[str, Any]]:
        """Map each '[ID:n]' cited in a reply to a compact description of the RAGFlow chunk it points to."""
        turn_file = reply.get("turn_file")
        if not turn_file:
            return {}
        chunks = extract_chunks_from_turn_file(self.store.turns_dir(project, session_id) / turn_file)
        references: dict[str, dict[str, Any]] = {}
        for idx in extract_cited_indices(reply["content"]):
            if idx < len(chunks) and isinstance(chunks[idx], dict):
                chunk = chunks[idx]
                similarity = chunk.get("similarity", chunk.get("vector_similarity"))
                references[str(idx)] = {
                    "document": chunk.get("document_name") or "Unknown document",
                    "pages": extract_page_numbers(chunk),
                    "passage": " ".join(str(chunk.get("content", "")).split()),
                    "similarity": similarity if isinstance(similarity, int | float) else None,
                }
        return references

    def get_session(self, project: str, session_id: str) -> dict[str, Any]:
        """Load a session, filling in references for replies saved before they were stored on messages."""
        session = self.store.load_session(project, session_id)
        changed = False
        for msg in session["messages"]:
            if msg.get("role") == "assistant" and "references" not in msg:
                msg["references"] = self._cited_references(project, session_id, msg)
                changed = True
        if changed:
            self.store.save_session(session)
        return session

    def delete_session(self, project: str, session_id: str) -> None:
        if session_id in self._answering:
            raise BrunoPopulatorError("A persona is still answering in this session. Please try again afterwards.")
        self.store.delete_session(project, session_id)

    def source_path(self, project: str, filename: str) -> Path:
        """
        Resolve a source document of the project, refusing anything outside its source folders.

        Large PDFs are uploaded to RAGFlow in parts, which only exist in the staged folder. Citations name
        the part and count its pages, so the part itself has to be opened, not the original document.
        """
        for folder in (STAGED_SOURCES_DIR_NAME, SOURCES_DIR_NAME):
            sources_dir = (self.store.project_dir(project) / folder).resolve()
            candidate = (sources_dir / filename).resolve()
            if candidate.is_relative_to(sources_dir) and candidate.is_file():
                return candidate
        raise BrunoPopulatorError(f"Source document '{filename}' not found in project '{project}'.")

    def export(self, project: str, session_id: str) -> dict[str, Any]:
        """Generate the Markdown conversation report inside the session folder."""
        session = self.store.load_session(project, session_id)
        conversation = self._build_conversation(project, session_id)
        conversation.history = self._to_history(session["messages"])
        report_path = self.store.session_dir(project, session_id) / REPORT_FILENAME
        out_path = generate_conversation_report(conversation, runner=self.runner, filename=str(report_path))
        return {"path": str(out_path), "markdown": Path(out_path).read_text(encoding="utf-8")}

    def report_path(self, project: str, session_id: str) -> Path:
        path = self.store.session_dir(project, session_id) / REPORT_FILENAME
        if not path.exists():
            raise BrunoPopulatorError("No exported report found for this session yet.")
        return path


def strip_mentions(text: str, names: list[str]) -> str:
    """Remove '@<persona name>' tags from a message and tidy up the whitespace/punctuation left behind."""
    if not any(f"@{name}" in text for name in names):
        return text.strip()
    # Longest names first so a shorter name never cuts into a longer overlapping one
    for name in sorted(names, key=len, reverse=True):
        text = re.sub(rf"@{re.escape(name)}[,:;]?", "", text)
    text = re.sub(r"[ \t]+([,.;:!?])", r"\1", text)
    text = re.sub(r"[ \t]{2,}", " ", text)
    text = "\n".join(line.strip() for line in text.splitlines())
    return text.strip().lstrip(",;: ").strip()


def encode_event(event: dict[str, Any]) -> str:
    """Encode a UI event as one NDJSON line."""
    return json.dumps(event, ensure_ascii=False) + "\n"

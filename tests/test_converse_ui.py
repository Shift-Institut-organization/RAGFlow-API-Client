"""Tests for the converser web UI backend (project store, chat rounds, API)."""

import json
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

from bruno_converser.session import ConversationSession
from bruno_populator.exceptions import BrunoPopulatorError
from converse_ui.app import create_app
from converse_ui.service import ChatService, strip_mentions
from converse_ui.store import ProjectStore, describe_persona

PROMPT_THOMAS = "# System-Prompt für Persona: Dr. Thomas Weber\n\n- NAME: Dr. Thomas Weber\n- ALTER: 52\n- PROJEKT-ROLLE: Leiter ÖPNV\n"
PROMPT_SENIOR = (
    "# System-Prompt für Persona: Senior:in (~65 Jahre)\n\n- NAME: [NAME EINER PERSON]\n- PROJEKT-ROLLE: Bürger:in\n"
)


class RecordingRunner:
    """Fake runner capturing the payload history each persona would receive."""

    def __init__(self):
        self.calls: list[tuple[str, list[dict]]] = []

    def send_message(self, session: ConversationSession, user_input: str) -> str:
        session.add_user_message(user_input)
        self.calls.append((session.active_persona_key, session.build_payload_messages()))
        answer = f"answer from {session.active_persona_key}"
        session.add_persona_response(session.active_persona_key, answer)
        return answer


@pytest.fixture
def data_root(tmp_path: Path) -> Path:
    root = tmp_path / "data"
    ready = root / "Ready Project"
    ready.mkdir(parents=True)
    (ready / "context_state.json").write_text(
        json.dumps(
            {
                "metadata": {
                    "created_chats": {
                        "persona_dr_thomas_weber": {"chat_id": "c1"},
                        "persona_senior": {"chat_id": "c2"},
                    },
                    "generated_persona_prompts": {
                        "persona_dr_thomas_weber": PROMPT_THOMAS,
                        "persona_senior": PROMPT_SENIOR,
                    },
                }
            }
        ),
        encoding="utf-8",
    )
    (root / "Empty Project").mkdir()
    return root


def test_describe_persona_uses_name_and_falls_back_to_heading():
    assert describe_persona("persona_dr_thomas_weber", PROMPT_THOMAS) == {
        "key": "persona_dr_thomas_weber",
        "name": "Dr. Thomas Weber",
        "age": "52",
        "role": "Leiter ÖPNV",
    }
    assert describe_persona("persona_senior", PROMPT_SENIOR)["name"] == "Senior:in (~65 Jahre)"
    assert describe_persona("persona_pflegekraft", None)["name"] == "pflegekraft"


def test_list_projects_marks_readiness(data_root: Path):
    projects = {p["name"]: p for p in ProjectStore(data_root).list_projects()}
    assert projects["Ready Project"]["ready"] is True
    assert projects["Ready Project"]["persona_count"] == 2
    assert projects["Empty Project"]["ready"] is False


def test_project_dir_rejects_path_traversal(data_root: Path):
    store = ProjectStore(data_root)
    with pytest.raises(BrunoPopulatorError):
        store.project_dir("../outside")
    with pytest.raises(BrunoPopulatorError):
        store.session_dir("Ready Project", "../../x")


def test_create_session_requires_populated_project(data_root: Path):
    store = ProjectStore(data_root)
    with pytest.raises(BrunoPopulatorError):
        store.create_session("Empty Project")
    session = store.create_session("Ready Project")
    assert session["active_persona"] == "persona_dr_thomas_weber"
    assert store.list_sessions("Ready Project")[0]["id"] == session["id"]


def test_next_persona_sees_what_the_others_said(data_root: Path):
    store = ProjectStore(data_root)
    runner = RecordingRunner()
    service = ChatService(store, runner=runner)
    session = store.create_session("Ready Project")

    events = list(service.send("Ready Project", session["id"], "Your view?", "persona_senior"))
    list(service.send("Ready Project", session["id"], "Do you agree?", "persona_dr_thomas_weber"))

    assert [e["type"] for e in events] == ["message", "typing", "message", "done"]
    assert [persona for persona, _ in runner.calls] == ["persona_senior", "persona_dr_thomas_weber"]
    assert runner.calls[0][1] == [{"role": "user", "content": "Your view?", "files": []}]
    second_payload = runner.calls[1][1]
    assert second_payload[1] == {
        "role": "assistant",
        "content": "[Persona: Senior:in (~65 Jahre)] answer from persona_senior",
    }
    assert second_payload[-1]["content"] == "Do you agree?"

    saved = store.load_session("Ready Project", session["id"])
    assert [m["role"] for m in saved["messages"]] == ["user", "assistant", "user", "assistant"]
    assert saved["messages"][2]["to"] == "persona_dr_thomas_weber"
    assert saved["active_persona"] == "persona_dr_thomas_weber"
    assert saved["title"] == "Your view?"
    assert saved["messages"][1]["turn_file"] == "persona_senior_message_01.json"


def test_failed_reply_is_reported_and_keeps_the_question(data_root: Path):
    class FailingRunner:
        def send_message(self, session: ConversationSession, user_input: str) -> str:
            raise RuntimeError("Model not available")

    store = ProjectStore(data_root)
    session = store.create_session("Ready Project")
    events = list(ChatService(store, runner=FailingRunner()).send("Ready Project", session["id"], "Hi"))

    assert [e["type"] for e in events] == ["message", "typing", "error", "done"]
    assert events[2]["error"] == "Model not available"
    assert [m["content"] for m in store.load_session("Ready Project", session["id"])["messages"]] == ["Hi"]


def test_untagged_message_goes_to_active_persona(data_root: Path):
    store = ProjectStore(data_root)
    runner = RecordingRunner()
    service = ChatService(store, runner=runner)
    session = store.create_session("Ready Project")

    list(service.send("Ready Project", session["id"], "Hi", "persona_senior"))
    list(service.send("Ready Project", session["id"], "Follow-up"))

    assert [persona for persona, _ in runner.calls] == ["persona_senior", "persona_senior"]
    assert runner.calls[1][1][-1]["content"] == "Follow-up"


def test_strip_mentions_tidies_text():
    names = ["Dr. Thomas Weber", "Senior:in (~65 Jahre)"]
    assert strip_mentions("@Dr. Thomas Weber, was denken Sie?", names) == "was denken Sie?"
    assert strip_mentions("Was denken Sie @Dr. Thomas Weber?", names) == "Was denken Sie?"
    assert strip_mentions("Hallo @Senior:in (~65 Jahre) und @Dr. Thomas Weber wie geht's", names) == (
        "Hallo und wie geht's"
    )
    assert strip_mentions("@Dr. Thomas Weber", names) == ""
    assert strip_mentions("- a\n  - nested", names) == "- a\n  - nested"


def test_tags_are_never_sent_to_personas(data_root: Path):
    store = ProjectStore(data_root)
    runner = RecordingRunner()
    service = ChatService(store, runner=runner)
    session = store.create_session("Ready Project")

    list(service.send("Ready Project", session["id"], "@Dr. Thomas Weber Ihre Meinung?", "persona_dr_thomas_weber"))
    list(service.send("Ready Project", session["id"], "@Senior:in (~65 Jahre) und Sie?", "persona_senior"))

    # Neither the current question nor earlier tagged history reaches the LLM with tags
    sent_user_texts = [m["content"] for _, payload in runner.calls for m in payload if m["role"] == "user"]
    assert sent_user_texts == ["Ihre Meinung?", "Ihre Meinung?", "und Sie?"]
    assert all("@" not in text for text in sent_user_texts)


def test_tags_in_older_messages_are_not_sent(data_root: Path):
    store = ProjectStore(data_root)
    runner = RecordingRunner()
    session = store.create_session("Ready Project")
    session["messages"] = [{"id": "1", "role": "user", "content": "@Dr. Thomas Weber Ihre Meinung?", "mentions": []}]
    store.save_session(session)

    list(ChatService(store, runner=runner).send("Ready Project", session["id"], "Und?"))
    assert [m["content"] for m in runner.calls[0][1]] == ["Ihre Meinung?", "Und?"]


def test_tag_only_message_is_rejected(data_root: Path):
    store = ProjectStore(data_root)
    service = ChatService(store, runner=RecordingRunner())
    session = store.create_session("Ready Project")
    with pytest.raises(BrunoPopulatorError):
        list(service.send("Ready Project", session["id"], "@Dr. Thomas Weber", "persona_dr_thomas_weber"))
    assert store.load_session("Ready Project", session["id"])["messages"] == []


def test_sessions_never_share_history(data_root: Path):
    store = ProjectStore(data_root)
    runner = RecordingRunner()
    service = ChatService(store, runner=runner)
    first = store.create_session("Ready Project")
    second = store.create_session("Ready Project")

    list(service.send("Ready Project", first["id"], "Hi", "persona_senior"))
    list(service.send("Ready Project", first["id"], "Again"))
    list(service.send("Ready Project", second["id"], "Hello", "persona_senior"))

    # The follow-up in the first session carries its own history ...
    assert [m["content"] for m in runner.calls[1][1]] == ["Hi", "answer from persona_senior", "Again"]
    # ... while the second session starts clean
    assert runner.calls[2][1] == [{"role": "user", "content": "Hello", "files": []}]


def test_delete_session_removes_only_that_session(data_root: Path):
    store = ProjectStore(data_root)
    client = TestClient(create_app(store=store, runner=RecordingRunner()))
    url = "/api/projects/Ready Project/sessions"
    kept, deleted = client.post(url).json()["id"], client.post(url).json()["id"]
    (store.session_dir("Ready Project", deleted) / "turns").mkdir()

    assert client.delete(f"{url}/{deleted}").status_code == 204
    assert [s["id"] for s in client.get(url).json()] == [kept]
    assert not store.session_dir("Ready Project", deleted).exists()
    assert client.delete(f"{url}/{deleted}").status_code == 400
    assert client.delete(f"{url}/..%2F..").status_code >= 400
    assert (data_root / "Ready Project" / "context_state.json").exists()


def test_session_cannot_be_deleted_while_a_persona_answers(data_root: Path):
    store = ProjectStore(data_root)
    session = store.create_session("Ready Project")

    class DeletingRunner(RecordingRunner):
        def send_message(self, conversation: ConversationSession, user_input: str) -> str:
            with pytest.raises(BrunoPopulatorError, match="still answering"):
                service.delete_session("Ready Project", session["id"])
            return super().send_message(conversation, user_input)

    service = ChatService(store, runner=DeletingRunner())
    events = list(service.send("Ready Project", session["id"], "Hi"))
    assert [e["type"] for e in events] == ["message", "typing", "message", "done"]
    service.delete_session("Ready Project", session["id"])
    assert store.list_sessions("Ready Project") == []


def test_reports_can_be_created_read_downloaded_and_deleted(data_root: Path):
    store = ProjectStore(data_root)
    client = TestClient(create_app(store=store, runner=RecordingRunner()))
    session = client.post("/api/projects/Ready Project/sessions").json()
    url = f"/api/projects/Ready Project/sessions/{session['id']}"
    assert client.post(f"{url}/reports").status_code == 400  # nothing to report yet
    assert client.get(f"{url}/reports").json() == []

    client.post(f"{url}/messages", json={"content": "Hello"})
    first = client.post(f"{url}/reports").json()
    second = client.post(f"{url}/reports").json()
    assert client.get(f"{url}/reports").json() == [second, first]
    assert first["created_at"] >= client.get(url).json()["updated_at"]

    markdown = client.get(f"{url}/reports/{first['id']}").json()["markdown"]
    assert "answer from persona_dr_thomas_weber" in markdown
    assert str(data_root) not in markdown

    download = client.get(f"{url}/reports/{first['id']}/download")
    assert download.text.splitlines() == markdown.splitlines()
    assert download.headers["content-disposition"].startswith("attachment")

    assert client.delete(f"{url}/reports/{first['id']}").status_code == 204
    assert client.get(f"{url}/reports").json() == [second]
    for bad_id in [first["id"], "session", "..%2Fsession"]:
        assert client.get(f"{url}/reports/{bad_id}").status_code == 400 or "%2F" in bad_id
        assert client.delete(f"{url}/reports/{bad_id}").status_code >= 400
    assert client.get(url).status_code == 200


def test_report_from_before_there_were_several_is_kept(data_root: Path):
    store = ProjectStore(data_root)
    session = store.create_session("Ready Project")
    legacy = store.session_dir("Ready Project", session["id"]) / "conversation_report.md"
    legacy.write_text("# Old report", encoding="utf-8")
    client = TestClient(create_app(store=store, runner=RecordingRunner()))
    url = f"/api/projects/Ready Project/sessions/{session['id']}/reports"

    [report] = client.get(url).json()
    assert client.get(f"{url}/{report['id']}").json()["markdown"] == "# Old report"
    assert client.get(url).json() == [report]


def test_unknown_mention_is_rejected(data_root: Path):
    store = ProjectStore(data_root)
    service = ChatService(store, runner=RecordingRunner())
    session = store.create_session("Ready Project")
    with pytest.raises(BrunoPopulatorError):
        list(service.send("Ready Project", session["id"], "Hi", "persona_nobody"))


def test_api_streams_round_as_ndjson(data_root: Path):
    client = TestClient(create_app(store=ProjectStore(data_root), runner=RecordingRunner()))

    projects = client.get("/api/projects").json()
    assert {p["name"] for p in projects} == {"Ready Project", "Empty Project"}

    personas = client.get("/api/projects/Ready Project/personas").json()
    assert [p["name"] for p in personas] == ["Dr. Thomas Weber", "Senior:in (~65 Jahre)"]

    session = client.post("/api/projects/Ready Project/sessions").json()
    res = client.post(
        f"/api/projects/Ready Project/sessions/{session['id']}/messages",
        json={"content": "Hello", "persona": "persona_senior"},
    )
    assert res.status_code == 200
    events = [json.loads(line) for line in res.text.splitlines() if line.strip()]
    assert events[-1]["type"] == "done"
    assert events[2]["message"]["content"] == "answer from persona_senior"

    bad = client.post(
        f"/api/projects/Ready Project/sessions/{session['id']}/messages",
        json={"content": "Hello", "persona": "persona_nobody"},
    )
    assert bad.status_code == 400
    assert client.post("/api/projects/Empty Project/sessions").status_code == 400


class CitingRunner:
    """Fake runner answering with citations and writing an OpenAI-style turn file like ConverserRunner."""

    CHUNKS = [
        {"content": "Dichter   Takt\nist wichtig.", "document_name": "studie.pdf", "positions": [[16, 0, 1, 0, 1]]},
        {"content": "Ungenutzt.", "document_name": "andere.pdf", "positions": [[2, 0, 1, 0, 1]]},
        {
            "content": "Pendler steigen um.",
            "document_name": "studie.pdf",
            "positions": [[17, 0, 1, 0, 1]],
            "similarity": 0.42,
        },
    ]

    def send_message(self, session: ConversationSession, user_input: str) -> str:
        session.add_user_message(user_input)
        answer = "Ein dichter Takt hilft [ID:0][ID:2]. Siehe auch [ID:9]."
        session.add_persona_response(session.active_persona_key, answer)
        count = sum(1 for m in session.history if m.get("persona") == session.active_persona_key)
        turn = [
            {
                "results": [
                    {"response": {"data": {"choices": [{"message": {"content": answer, "reference": self.CHUNKS}}]}}}
                ]
            }
        ]
        (session.history_dir / f"{session.active_persona_key}_message_{count:02d}.json").write_text(
            json.dumps(turn), encoding="utf-8"
        )
        return answer


def test_reply_stores_only_cited_references(data_root: Path):
    store = ProjectStore(data_root)
    service = ChatService(store, runner=CitingRunner())
    session = store.create_session("Ready Project")

    events = list(service.send("Ready Project", session["id"], "Takt?", "persona_senior"))
    reply = events[2]["message"]

    # [ID:9] has no chunk, [ID:1] was retrieved but never cited
    assert reply["references"] == {
        "0": {"document": "studie.pdf", "pages": [16], "passage": "Dichter   Takt\nist wichtig.", "similarity": None},
        "2": {"document": "studie.pdf", "pages": [17], "passage": "Pendler steigen um.", "similarity": 0.42},
    }
    assert store.load_session("Ready Project", session["id"])["messages"][1]["references"] == reply["references"]


def test_get_session_backfills_references_for_older_replies(data_root: Path):
    store = ProjectStore(data_root)
    service = ChatService(store, runner=CitingRunner())
    session = store.create_session("Ready Project")
    list(service.send("Ready Project", session["id"], "Takt?", "persona_senior"))

    stored = store.load_session("Ready Project", session["id"])
    del stored["messages"][1]["references"]
    store.save_session(stored)

    loaded = service.get_session("Ready Project", session["id"])
    assert set(loaded["messages"][1]["references"]) == {"0", "2"}


def test_source_endpoint_serves_pdf_inline_and_blocks_traversal(data_root: Path):
    sources = data_root / "Ready Project" / "sources"
    sources.mkdir()
    (sources / "studie 1.pdf").write_bytes(b"%PDF-1.4 test")
    (data_root / "Ready Project" / "context_state.json").touch()
    client = TestClient(create_app(store=ProjectStore(data_root), runner=RecordingRunner()))

    res = client.get("/api/projects/Ready Project/sources/studie%201.pdf")
    assert res.status_code == 200
    assert res.content == b"%PDF-1.4 test"
    assert res.headers["content-type"] == "application/pdf"
    assert res.headers["content-disposition"].startswith("inline")

    assert client.get("/api/projects/Ready Project/sources/..%2Fcontext_state.json").status_code == 400
    assert client.get("/api/projects/Ready Project/sources/missing.pdf").status_code == 400


def test_source_endpoint_serves_parts_of_split_pdfs(data_root: Path):
    staged = data_root / "Ready Project" / "staged_sources"
    staged.mkdir()
    (staged / "studie_p021-040.pdf").write_bytes(b"%PDF-1.4 part")
    client = TestClient(create_app(store=ProjectStore(data_root), runner=RecordingRunner()))

    res = client.get("/api/projects/Ready Project/sources/studie_p021-040.pdf")
    assert res.status_code == 200
    assert res.content == b"%PDF-1.4 part"
    assert client.get("/api/projects/Ready Project/sources/..%2Fcontext_state.json").status_code == 400


def test_index_html_is_never_served_from_cache(data_root: Path, tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    dist = tmp_path / "dist"
    (dist / "assets").mkdir(parents=True)
    (dist / "index.html").write_text("<html>app</html>", encoding="utf-8")
    monkeypatch.setattr("converse_ui.app.UI_DIST_DIR", dist)
    client = TestClient(create_app(store=ProjectStore(data_root), runner=RecordingRunner()))

    for path in ["/", "/some/deep/link"]:
        res = client.get(path)
        assert res.status_code == 200
        assert res.headers["cache-control"] == "no-cache"

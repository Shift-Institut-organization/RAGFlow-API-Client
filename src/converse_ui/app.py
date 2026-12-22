"""FastAPI application exposing the converser to the web UI."""

import os
import subprocess
import sys
from pathlib import Path

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, JSONResponse, StreamingResponse
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel

from bruno_populator.exceptions import BrunoPopulatorError
from bruno_populator.logger import get_logger
from converse_ui.service import ChatService, MessageSender, encode_event
from converse_ui.store import ProjectStore
from paths import PROJECT_ROOT

logger = get_logger("converse_ui.app")

UI_DIST_DIR = PROJECT_ROOT / "ui" / "dist"


class SendMessageRequest(BaseModel):
    content: str
    persona: str | None = None


def _open_with_default_app(path: Path) -> None:
    if sys.platform.startswith("win"):
        os.startfile(path)  # type: ignore[attr-defined]
    elif sys.platform == "darwin":
        subprocess.Popen(["open", str(path)])
    else:
        subprocess.Popen(["xdg-open", str(path)])


def create_app(store: ProjectStore | None = None, runner: MessageSender | None = None) -> FastAPI:
    store = store or ProjectStore()
    service = ChatService(store, runner=runner)
    app = FastAPI(title="RAGFlow Converser UI")

    @app.exception_handler(BrunoPopulatorError)
    async def handle_domain_error(_: Request, exc: BrunoPopulatorError) -> JSONResponse:
        return JSONResponse(status_code=400, content={"detail": str(exc)})

    @app.get("/api/projects")
    def list_projects() -> list[dict]:
        return store.list_projects()

    @app.get("/api/projects/{project}/personas")
    def list_personas(project: str) -> list[dict]:
        return store.list_personas(project)

    @app.get("/api/projects/{project}/sessions")
    def list_sessions(project: str) -> list[dict]:
        return store.list_sessions(project)

    @app.post("/api/projects/{project}/sessions")
    def create_session(project: str) -> dict:
        return store.create_session(project)

    @app.get("/api/projects/{project}/sessions/{session_id}")
    def get_session(project: str, session_id: str) -> dict:
        return service.get_session(project, session_id)

    @app.delete("/api/projects/{project}/sessions/{session_id}", status_code=204)
    def delete_session(project: str, session_id: str) -> None:
        service.delete_session(project, session_id)

    @app.get("/api/projects/{project}/sources/{filename:path}")
    def get_source(project: str, filename: str) -> FileResponse:
        # Served inline so the browser's PDF viewer can jump to '#page=N'
        path = service.source_path(project, filename)
        return FileResponse(path, filename=path.name, content_disposition_type="inline")

    @app.post("/api/projects/{project}/sessions/{session_id}/messages")
    def send_message(project: str, session_id: str, body: SendMessageRequest) -> StreamingResponse:
        # Validate eagerly so bad requests fail with a normal HTTP error instead of a broken stream
        events = service.send(project, session_id, body.content, body.persona)
        first_event = next(events)

        def stream():
            yield encode_event(first_event)
            try:
                for event in events:
                    yield encode_event(event)
            except Exception as exc:
                logger.error(f"Conversation round failed: {exc}", exc_info=True)
                yield encode_event({"type": "error", "error": str(exc)})

        return StreamingResponse(stream(), media_type="application/x-ndjson")

    @app.post("/api/projects/{project}/sessions/{session_id}/export")
    def export_session(project: str, session_id: str) -> dict:
        return service.export(project, session_id)

    @app.post("/api/projects/{project}/sessions/{session_id}/export/open")
    def open_export(project: str, session_id: str) -> dict:
        path = service.report_path(project, session_id)
        _open_with_default_app(path)
        return {"path": str(path)}

    @app.post("/api/projects/{project}/sessions/{session_id}/export/reveal")
    def reveal_export(project: str, session_id: str) -> dict:
        path = service.report_path(project, session_id)
        if sys.platform.startswith("win"):
            subprocess.Popen(["explorer", "/select,", str(path)])
        else:
            _open_with_default_app(path.parent)
        return {"path": str(path)}

    if UI_DIST_DIR.exists():
        app.mount("/assets", StaticFiles(directory=UI_DIST_DIR / "assets"), name="assets")

        @app.get("/{full_path:path}", include_in_schema=False)
        def spa(full_path: str) -> FileResponse:
            if full_path.startswith("api/"):
                raise HTTPException(status_code=404)
            candidate = (UI_DIST_DIR / full_path).resolve()
            if full_path and candidate.is_file() and candidate.is_relative_to(UI_DIST_DIR.resolve()):
                return FileResponse(candidate)
            # index.html must always be revalidated: it points to the content-hashed bundles of the current
            # build, so a cached copy would keep loading an outdated UI after a rebuild
            return FileResponse(UI_DIST_DIR / "index.html", headers={"Cache-Control": "no-cache"})

    return app

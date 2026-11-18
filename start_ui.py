"""Main entrypoint script for running the RAGFlow Multi-Persona Converser web UI."""

import argparse
import shutil
import subprocess
import sys
import threading
import webbrowser
from pathlib import Path

# Ensure src/ is in sys.path
sys.path.insert(0, str((Path(__file__).parent / "src").resolve()))

import uvicorn  # noqa: E402

from bruno_populator.logger import LogLevelMode, get_logger, set_log_level_mode  # noqa: E402
from converse_ui.app import UI_DIST_DIR, create_app  # noqa: E402
from converse_ui.service import MockConverserRunner  # noqa: E402

logger = get_logger("start_ui")

UI_DIR = Path(__file__).parent / "ui"


def build_frontend() -> None:
    """Install frontend dependencies and build the UI bundle into ui/dist."""
    npm = shutil.which("npm")
    if npm is None:
        print("[Fatal Error] npm not found. Install Node.js to build the UI (or run 'npm run build' in ui/).")
        sys.exit(1)
    if not (UI_DIR / "node_modules").exists():
        subprocess.run([npm, "install"], cwd=UI_DIR, check=True)
    subprocess.run([npm, "run", "build"], cwd=UI_DIR, check=True)


def main() -> None:
    parser = argparse.ArgumentParser(description="Start the RAGFlow Converser web UI.")
    parser.add_argument("--port", type=int, default=8765)
    parser.add_argument("--mock", action="store_true", help="Use canned replies instead of calling RAGFlow.")
    parser.add_argument("--rebuild", action="store_true", help="Rebuild the frontend bundle before starting.")
    parser.add_argument("--api-only", action="store_true", help="Serve only the API (for 'npm run dev').")
    parser.add_argument("--no-browser", action="store_true")
    args = parser.parse_args()

    set_log_level_mode(LogLevelMode.CONVERSE)

    if not args.api_only and (args.rebuild or not UI_DIST_DIR.exists()):
        build_frontend()

    app = create_app(runner=MockConverserRunner() if args.mock else None)
    url = f"http://127.0.0.1:{args.port}"
    logger.info(f"Starting Converser UI at {url} (mock={args.mock}).")
    print(f"Converser UI running at {url}{'  [MOCK MODE]' if args.mock else ''}")

    if not args.no_browser and not args.api_only:
        threading.Timer(1.0, lambda: webbrowser.open(url)).start()

    uvicorn.run(app, host="127.0.0.1", port=args.port, log_level="warning")


if __name__ == "__main__":
    main()

"""QALA desktop launcher (PyInstaller entry point).

Starts the bundled Python server on 127.0.0.1 and opens the UI in an
Edge/Chrome app window. The server stops when that window is closed.
User data lives in %LOCALAPPDATA%\\QALA so it survives exe updates.
"""

from __future__ import annotations

import os
import shutil
import socket
import subprocess
import sys
import threading
import time
import urllib.request
import webbrowser
from pathlib import Path

PREFERRED_PORT = 3737


def bundle_dir() -> Path:
    if getattr(sys, "frozen", False):
        return Path(getattr(sys, "_MEIPASS"))
    return Path(__file__).resolve().parent.parent


def user_data_dir() -> Path:
    base = os.environ.get("LOCALAPPDATA") or str(Path.home())
    path = Path(base) / "QALA"
    (path / "data").mkdir(parents=True, exist_ok=True)
    return path


def seed_data(src: Path, dst: Path) -> None:
    """Copy bundled seed files (db, map layers) on first run only."""
    if not src.is_dir():
        return
    for item in src.iterdir():
        target = dst / item.name
        if item.is_file() and not target.exists():
            shutil.copy2(item, target)


def pick_port() -> int:
    for port in (PREFERRED_PORT, 0):
        with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
            try:
                s.bind(("127.0.0.1", port))
                return s.getsockname()[1]
            except OSError:
                continue
    raise RuntimeError("No free port")


def find_browser() -> str | None:
    candidates = []
    for env in ("PROGRAMFILES(X86)", "PROGRAMFILES", "LOCALAPPDATA"):
        root = os.environ.get(env)
        if not root:
            continue
        candidates.append(Path(root) / "Microsoft" / "Edge" / "Application" / "msedge.exe")
        candidates.append(Path(root) / "Google" / "Chrome" / "Application" / "chrome.exe")
    for c in candidates:
        if c.is_file():
            return str(c)
    return None


def wait_until_up(url: str, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            urllib.request.urlopen(url, timeout=1).close()
            return
        except Exception:
            time.sleep(0.2)


def main() -> None:
    root = bundle_dir()
    udata = user_data_dir()
    seed_data(root / "data", udata / "data")

    os.environ["QALA_ROOT_DIR"] = str(root)
    os.environ["QALA_DATA_DIR"] = str(udata / "data")
    port = pick_port()
    os.environ["PORT"] = str(port)

    sys.path.insert(0, str(root / "python_app"))
    import server  # noqa: E402  (paths must be set before import)

    from http.server import ThreadingHTTPServer

    server.bootstrap()
    httpd = ThreadingHTTPServer(("127.0.0.1", port), server.QalaPythonHandler)
    threading.Thread(target=httpd.serve_forever, daemon=True).start()

    url = f"http://127.0.0.1:{port}/"
    wait_until_up(url)

    browser = find_browser()
    if browser:
        profile = udata / "browser-profile"
        proc = subprocess.Popen([
            browser,
            f"--app={url}",
            f"--user-data-dir={profile}",
            "--no-first-run",
            "--no-default-browser-check",
            "--window-size=1400,880",
        ])
        proc.wait()
    else:
        webbrowser.open(url)
        try:
            while True:
                time.sleep(3600)
        except KeyboardInterrupt:
            pass

    httpd.shutdown()
    httpd.server_close()


if __name__ == "__main__":
    main()

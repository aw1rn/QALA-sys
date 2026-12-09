"""QALA.exe жинау (PyInstaller). Алдымен: npm run build ; pip install pyinstaller

    python desktop/build_exe.py

Нәтиже: release-exe/QALA.exe — Python-сервер + React интерфейсі бір файлда.
"""
from __future__ import annotations

import os
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SEP = ";" if os.name == "nt" else ":"

# server.py PyInstaller-ге «дерек» ретінде қосылады, сондықтан оның стандартты
# кітапханадағы импорттарын анық көрсетеміз
HIDDEN = [
    "http.server", "sqlite3", "smtplib", "ssl", "email.message", "email.header", "gzip", "zipfile",
    "ipaddress", "hashlib", "hmac", "secrets", "mimetypes", "urllib.request", "urllib.parse",
]


def ensure_pyinstaller() -> None:
    try:
        import PyInstaller  # noqa: F401
    except ImportError:
        print("Устанавливаю PyInstaller…")
        subprocess.run([sys.executable, "-m", "pip", "install", "--upgrade", "pyinstaller"], check=True)


def main() -> None:
    ensure_pyinstaller()
    if not (ROOT / "dist" / "index.html").exists():
        sys.exit("dist/ табылмады — алдымен `npm run build` орындаңыз")
    args = [
        sys.executable, "-m", "PyInstaller", "--noconfirm", "--onefile", "--noconsole", "--name", "QALA",
        "--distpath", str(ROOT / "release-exe"), "--workpath", str(ROOT / "build" / "pyinstaller"),
        "--icon", str(ROOT / "public" / "favicon.ico"),
        "--add-data", f"{ROOT / 'dist'}{SEP}dist",
        "--add-data", f"{ROOT / 'python_app'}{SEP}python_app",
        "--add-data", f"{ROOT / 'data' / 'astana_layers.json'}{SEP}data",
    ]
    for h in HIDDEN:
        args += ["--hidden-import", h]
    args.append(str(ROOT / "desktop" / "qala_desktop.py"))
    subprocess.run(args, check=True, cwd=ROOT)
    print("Дайын:", ROOT / "release-exe" / "QALA.exe")


if __name__ == "__main__":
    main()

#!/usr/bin/env bash
# QALA Жүйе — тек Python керек (3.10+). Node.js қажет емес.
cd "$(dirname "$0")"
command -v python3 >/dev/null 2>&1 || { echo "Python 3.10+ орнатыңыз: https://www.python.org/downloads/"; exit 1; }
[ -f .env ] || cp .env.example .env
( sleep 2; (xdg-open http://localhost:3000 || open http://localhost:3000) >/dev/null 2>&1 ) &
exec python3 python_app/server.py

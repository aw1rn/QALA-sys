#!/usr/bin/env bash
# Автоустановка (npm install, .env, сборка) и запуск QALA.
set -e
cd "$(dirname "$0")/.."
command -v node >/dev/null 2>&1 || { echo "Нужен Node.js 20+: https://nodejs.org"; exit 1; }
node scripts/setup.mjs --run

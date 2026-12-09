#!/usr/bin/env bash
# QALA — запуск с доступом из локальной сети (для iPhone/Android в том же Wi-Fi).
cd "$(dirname "$0")" || exit 1
export HOST=0.0.0.0
export PORT=3000
export QALA_NO_BROWSER=1

echo
echo "===================================================================="
echo " QALA запускается с доступом по Wi-Fi (HOST=0.0.0.0, порт 3000)."
echo " Откройте на телефоне (в той же сети Wi-Fi) адрес вида:"
echo "      http://ВАШ_IP:3000"
echo
echo " Ваши IP-адреса:"
echo "--------------------------------------------------------------------"
(hostname -I 2>/dev/null || ipconfig getifaddr en0 2>/dev/null || ifconfig 2>/dev/null | grep "inet ") | tr ' ' '\n' | grep -E "^(192|10|172)\." || echo "  (посмотрите IP вручную)"
echo "===================================================================="
echo

command -v node >/dev/null 2>&1 || { echo "Нужен Node.js 20+: https://nodejs.org"; exit 1; }
node scripts/setup.mjs --run

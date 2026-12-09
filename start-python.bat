@echo off
rem QALA Жүйе — тек Python керек (3.10+). Node.js қажет емес.
chcp 65001 >nul
cd /d "%~dp0"
where python >nul 2>nul || (echo Python 3.10+ орнатыңыз: https://www.python.org/downloads/ ^(орнатқанда "Add to PATH" белгілеңіз^) & pause & exit /b 1)
if not exist .env copy .env.example .env >nul
start "" http://localhost:3000
python python_app\server.py
pause

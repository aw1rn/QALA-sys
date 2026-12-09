@echo off
rem Автоустановка (npm install, .env, сборка) и запуск QALA.
chcp 65001 >nul
cd /d "%~dp0\.."
where node >nul 2>nul || (echo Нужен Node.js 20+: https://nodejs.org & pause & exit /b 1)
node scripts\setup.mjs --run
pause

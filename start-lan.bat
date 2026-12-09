@echo off
rem QALA — запуск с доступом из локальной сети (для iPhone/Android в том же Wi-Fi).
chcp 65001 >nul
cd /d "%~dp0"
set HOST=0.0.0.0
set PORT=3000
set QALA_NO_BROWSER=1

echo.
echo ====================================================================
echo  QALA запускается с доступом по Wi-Fi (HOST=0.0.0.0, порт 3000).
echo  Откройте на телефоне в одной сети Wi-Fi адрес вида:
echo       http://ВАШ_IP:3000
echo.
echo  Ваши IPv4-адреса (строки "IPv4 Address" / "IPv4-адрес"):
echo --------------------------------------------------------------------
ipconfig | findstr /i "IPv4"
echo ====================================================================
echo.

where node >nul 2>nul || (echo Нужен Node.js 20+: https://nodejs.org & pause & exit /b 1)
node scripts\setup.mjs --run
pause

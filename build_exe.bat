@echo off
rem Сборка QALA.exe: зависимости, интерфейс, PyInstaller - всё автоматически.
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Нужен Node.js 20+: https://nodejs.org & pause & exit /b 1)
where python >nul 2>nul || (echo Нужен Python 3.10+: https://www.python.org/downloads/ & pause & exit /b 1)
node scripts\setup.mjs || (pause & exit /b 1)
python desktop\build_exe.py || (pause & exit /b 1)
echo.
echo Готово: release-exe\QALA.exe
explorer release-exe
pause

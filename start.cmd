@echo off
cd /d "%~dp0"
where node.exe >nul 2>nul
if errorlevel 1 (
echo Please install Node.js 24 or newer from https://nodejs.org/
pause
exit /b 1
)
echo Glava  -  http://127.0.0.1:4173/
echo Keep this window open. Press Ctrl+C to stop the local server.
node launcher.mjs
if errorlevel 1 pause

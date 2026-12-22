@echo off
cd /d "%~dp0"
echo Glava - isolated demo at http://127.0.0.1:4174/
echo Closing this demo server clears all demo changes. Use Ctrl+C to stop.
node launcher.mjs --demo
if errorlevel 1 pause

@echo off
cd /d "%~dp0"
node.exe scripts\start.mjs --stop
if errorlevel 1 pause

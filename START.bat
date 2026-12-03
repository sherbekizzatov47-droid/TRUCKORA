@echo off
setlocal
cd /d "%~dp0"
where node.exe >nul 2>nul || (echo Install Node.js 24 LTS first. & pause & exit /b 1)
node.exe scripts\start.mjs --open
if errorlevel 1 pause

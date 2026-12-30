@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul
if errorlevel 1 (
  echo Serve Node.js 22.13 o successivo: https://nodejs.org
  pause
  exit /b 1
)
node server.js %*
pause

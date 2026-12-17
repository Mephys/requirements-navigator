@echo off
cd /d "%~dp0"
if not exist node_modules\yaml (
  call npm ci --ignore-scripts
  if errorlevel 1 exit /b 1
)
node src\cli.js start
if errorlevel 1 (
  pause
  exit /b 1
)
start "" "http://127.0.0.1:43131/"

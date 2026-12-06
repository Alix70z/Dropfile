@echo off
title Dropfile Server
color 0B
echo ==============================================================
echo        DROPFILE - Local P2P File Sharing Server
echo ==============================================================
echo.

cd /d "%~dp0"

where node >nul 2>nul
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH!
    echo Please install Node.js from https://nodejs.org
    echo.
    pause
    exit /b 1
)

if not exist "node_modules\ws" (
    echo Installing dependencies, please wait...
    call npm.cmd install
)

echo Starting Dropfile server...
echo.
start http://localhost:3000
node server.js
pause

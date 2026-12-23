@echo off
setlocal
title iPanStudio Launcher

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"
cd /d "%REPO_ROOT%"

set "NODE_BIN="
for /f "delims=" %%N in ('where node 2^>nul') do (
    if not defined NODE_BIN set "NODE_BIN=%%N"
)
if not defined NODE_BIN if exist "C:\Program Files\nodejs\node.exe" set "NODE_BIN=C:\Program Files\nodejs\node.exe"
if not defined NODE_BIN if exist "%LOCALAPPDATA%\Programs\nodejs\node.exe" set "NODE_BIN=%LOCALAPPDATA%\Programs\nodejs\node.exe"

if not defined NODE_BIN (
    echo [ERROR] Node.js not found. Please install Node.js 20+ and try again.
    pause
    exit /b 1
)

"%NODE_BIN%" "%REPO_ROOT%\scripts\launcher.mjs" %*
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] iPanStudio failed to start. See log above.
    pause
    exit /b %errorlevel%
)

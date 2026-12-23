@echo off
title iPanStudio Launcher
cd /d F:\iPanStudio
"C:\Program Files\nodejs\node.exe" "F:\iPanStudio\scripts\launcher.mjs"
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] iPanStudio failed to start. See log above.
    pause
)

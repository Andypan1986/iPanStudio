@echo off
setlocal
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0create_shortcut.ps1" -LaunchNow %*
if %errorlevel% neq 0 (
    echo.
    echo [ERROR] Failed to create iPanStudio shortcut. See log above.
    pause
    exit /b %errorlevel%
)

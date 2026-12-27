@echo off
setlocal
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0render_to_desktop.ps1" -OpenFolder %*
if errorlevel 1 (
    echo.
    echo [ERROR] Export to Desktop failed. See message above.
    pause
    exit /b 1
)
exit /b 0

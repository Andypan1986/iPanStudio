@echo off
setlocal
title iPanStudio Sync and VoiceStudio v0.6.3 Setup

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"
cd /d "%REPO_ROOT%"

echo =========================================================
echo   iPanStudio Sync + VoiceStudio v0.6.3 Installer
echo   1) git pull origin main
echo   2) npm run build
echo   3) Download, verify SHA256, and install VoiceStudio
echo   4) Launch iPanStudio
echo =========================================================
echo.

echo [1/4] Pulling latest code (git pull origin main)...
git pull origin main
if %errorlevel% neq 0 (
    echo [WARN] git pull failed or offline. Continuing with local code...
)

echo.
echo [2/4] Building iPanStudio...
call npm run build
if %errorlevel% neq 0 (
    echo [WARN] npm run build returned non-zero exit code. Check Node.js 20+ and deps.
)

echo.
echo [3/4] Running VoiceStudio v0.6.3 installer...
powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_ROOT%\scripts\install_voicestudio.ps1"

echo.
echo [4/4] Launching iPanStudio...
start "" "%REPO_ROOT%\scripts\launch_ipanstudio.bat"

echo.
echo [OK] Done! Once VoiceStudio is running, click Refresh in Brand Center -> Voice Lab.
pause

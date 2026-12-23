@echo off
chcp 65001 >nul
title iPanStudio - AI Video Auto-Editing Workbench
cd /d F:\iPanStudio
powershell -NoProfile -ExecutionPolicy Bypass -File "F:\iPanStudio\scripts\start.ps1"
if %errorlevel% neq 0 (
    echo.
    echo [错误] 启动失败，请查看上方报错信息。
    pause
)

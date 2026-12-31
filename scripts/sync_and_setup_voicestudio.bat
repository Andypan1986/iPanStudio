@echo off
chcp 65001 >nul
setlocal
title iPanStudio 一键同步 + VoiceStudio v0.6.3 安装启动器

for %%I in ("%~dp0..") do set "REPO_ROOT=%%~fI"
cd /d "%REPO_ROOT%"

echo =========================================================
echo   iPanStudio 早安一键就绪脚本
echo   1) 拉取最新代码 (守拙 x VibeMotion + VoiceStudio 集成)
echo   2) 重新编译工作台前后端
echo   3) 下载并 SHA256 校验安装 VoiceStudio v0.6.3
echo   4) 启动 VoiceStudio 与 iPanStudio 工作台
echo =========================================================
echo.

echo [1/4] 正在拉取最新代码 (git pull origin main)...
git pull origin main
if %errorlevel% neq 0 (
    echo [警告] git pull 失败或当前离线，继续使用本地现有代码...
)

echo.
echo [2/4] 正在编译 iPanStudio 工作台...
call npm run build
if %errorlevel% neq 0 (
    echo [警告] npm run build 返回异常，请确认 Node.js 20+ 与依赖已安装
)

echo.
echo [3/4] 正在下载/校验/安装 VoiceStudio v0.6.3...
powershell -NoProfile -ExecutionPolicy Bypass -File "%REPO_ROOT%\scripts\install_voicestudio.ps1"

echo.
echo [4/4] 正在启动 iPanStudio 工作台...
start "" "%REPO_ROOT%\scripts\launch_ipanstudio.bat"

echo.
echo [OK] 全部流程已完成！VoiceStudio 启动后，在工作台「品牌中心」点「刷新」即可连上 :3900。
pause

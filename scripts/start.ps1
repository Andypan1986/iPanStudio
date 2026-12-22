# iPanStudio Windows 一键启动脚本
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  iPanStudio — AI 视频自动剪辑旗舰工作台" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "Web 工作台: http://127.0.0.1:5178" -ForegroundColor Green
Write-Host "API 服务  : http://127.0.0.1:3818" -ForegroundColor Yellow

Start-Process "http://127.0.0.1:5178"
npm.cmd run dev

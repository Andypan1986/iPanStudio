# iPanStudio 一键安全推送 GitHub 脚本
param(
    [string]$RepoUrl = ""
)
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  iPanStudio — 安全推送至 GitHub 仓库" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 安全校验：确保 .env 绝不被跟踪
$trackedEnv = git ls-files .env
if ($trackedEnv) {
    Write-Host "[BLOCKED] 检测到 .env 被 Git 跟踪，已中止推送以防密钥泄漏！" -ForegroundColor Red
    exit 1
}

$existingRemote = git remote get-url origin 2>$null
if (-not $existingRemote) {
    if (-not $RepoUrl) {
        $RepoUrl = Read-Host "请输入你在 GitHub 新建好的空仓库 HTTPS 地址 (例如 https://github.com/你的用户名/iPanStudio.git)"
    }
    if (-not $RepoUrl) {
        Write-Host "未提供仓库地址，已取消。" -ForegroundColor Yellow
        exit 0
    }
    git remote add origin $RepoUrl
    Write-Host "已绑定远程仓库: $RepoUrl" -ForegroundColor Green
} else {
    Write-Host "当前已绑定远程仓库: $existingRemote" -ForegroundColor Green
}

Write-Host "正在推送 main 分支至 GitHub（首次推送将自动弹出 GitHub 官方浏览器授权窗口）..." -ForegroundColor Cyan
git push -u origin main
if ($LASTEXITCODE -eq 0) {
    Write-Host "✅ iPanStudio 已成功推送至 GitHub！" -ForegroundColor Green
}

# iPanStudio Windows 一键环境安装脚本
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

Write-Host "[1/3] 准备项目隔离缓存与虚拟环境..." -ForegroundColor Cyan
New-Item -ItemType Directory -Force -Path "$Root\.cache\pip","$Root\.cache\npm" | Out-Null
$env:PIP_CACHE_DIR = "$Root\.cache\pip"
$env:npm_config_cache = "$Root\.cache\npm"

if (-not (Test-Path "$Root\.venv\Scripts\python.exe")) {
    python -m venv "$Root\.venv"
}

Write-Host "[2/3] 安装 Python 音视频/克隆/爆款抓取依赖..." -ForegroundColor Cyan
& "$Root\.venv\Scripts\pip.exe" install -r "$Root\packages\audio-pipeline\requirements.txt"

Write-Host "[3/3] 安装 Node / Remotion 60fps / Web 工作台依赖..." -ForegroundColor Cyan
npm.cmd install --no-audit --no-fund

if (-not (Test-Path "$Root\.env")) {
    Copy-Item "$Root\.env.example" "$Root\.env"
    Write-Host "已生成 .env 配置文件，请按需填入 API Key。" -ForegroundColor Yellow
}

try {
    & "$Root\scripts\create_shortcut.ps1"
} catch {
    Write-Host "[提示] 快捷方式自动创建跳过，可稍后双击 scripts\install_shortcut.bat 创建: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "✅ iPanStudio 安装完成！双击桌面 iPanStudio 快捷方式，或运行 .\scripts\start.ps1 即可在 Chrome 中启动工作台。" -ForegroundColor Green

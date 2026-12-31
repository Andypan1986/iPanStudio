param(
  [switch]$Silent,
  [switch]$NoLaunch
)

$ErrorActionPreference = "Stop"
try {
  [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
  $OutputEncoding = [System.Text.Encoding]::UTF8
} catch {}

$RepoRoot = Split-Path -Parent $PSScriptRoot
$ToolsDir = Join-Path $RepoRoot ".tools\voicestudio"
New-Item -ItemType Directory -Force -Path $ToolsDir | Out-Null

$Version = "0.6.3"
$IsArm64 = $env:PROCESSOR_ARCHITECTURE -eq "ARM64"
if ($IsArm64) {
  $FileName = "VoiceStudio-$Version-win-arm64.exe"
  $ExpectedSha256 = "c47a92feba3031643adadd8a20e249b9207767bd709076a5095ef4a3441bde4d"
} else {
  $FileName = "VoiceStudio-$Version-win-x64.exe"
  $ExpectedSha256 = "6cd58b69818fba0e997756b1059f9c19ca732e6e428f20a919b95593f31f2dab"
}

$DownloadUrl = "https://github.com/debpalash/VoiceStudio/releases/download/v$Version/$FileName"
$InstallerPath = Join-Path $ToolsDir $FileName

Write-Host ""
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host "  iPanStudio x VoiceStudio v$Version 一键安装器" -ForegroundColor Cyan
Write-Host "  来源: debpalash/VoiceStudio (AGPL-3.0 | 本地零费用)" -ForegroundColor DarkGray
Write-Host "  注意: 默认 OmniVoice 权重为 CC-BY-NC，商用请选允许商用的模型" -ForegroundColor DarkGray
Write-Host "=====================================================" -ForegroundColor Cyan
Write-Host ""

# 检测是否已经安装
$InstalledCandidates = @(
  "$env:LOCALAPPDATA\Programs\VoiceStudio\VoiceStudio.exe",
  "$env:LOCALAPPDATA\Programs\voicestudio\VoiceStudio.exe",
  "$env:LOCALAPPDATA\VoiceStudio\VoiceStudio.exe",
  "$env:PROGRAMFILES\VoiceStudio\VoiceStudio.exe"
)
$ExistingApp = $InstalledCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1

if ($ExistingApp) {
  Write-Host "[OK] 检测到本机已安装 VoiceStudio: $ExistingApp" -ForegroundColor Green
  if (-not $NoLaunch) {
    Write-Host "[->] 正在启动 VoiceStudio 本地服务 (默认监听 http://127.0.0.1:3900)..." -ForegroundColor Yellow
    Start-Process -FilePath $ExistingApp
  }
  exit 0
}

# 下载安装包（优先使用 Windows 内置 curl.exe 满速下载，失败自动回退 Invoke-WebRequest）
if (-not (Test-Path $InstallerPath)) {
  Write-Host "[1/3] 正在下载官方安装包: $FileName (~169 MB)..." -ForegroundColor Yellow
  $CurlExe = Get-Command curl.exe -ErrorAction SilentlyContinue
  if ($CurlExe) {
    & $CurlExe.Source -fL --retry 3 -o $InstallerPath $DownloadUrl
    if ($LASTEXITCODE -ne 0) {
      Remove-Item -Force $InstallerPath -ErrorAction SilentlyContinue
      Write-Host "[!] curl.exe 下载异常，切换至 Invoke-WebRequest 重试..." -ForegroundColor Yellow
    }
  }
  if (-not (Test-Path $InstallerPath)) {
    $ProgressPreference = "SilentlyContinue"
    [Net.ServicePointManager]::SecurityProtocol = [Net.SecurityProtocolType]::Tls12
    Invoke-WebRequest -Uri $DownloadUrl -OutFile $InstallerPath -UseBasicParsing
  }
} else {
  Write-Host "[1/3] 发现已缓存安装包: $InstallerPath" -ForegroundColor Green
}

# SHA256 完整性校验
Write-Host "[2/3] 正在校验 SHA256 签名..." -ForegroundColor Yellow
$ActualSha256 = (Get-FileHash -Path $InstallerPath -Algorithm SHA256).Hash.ToLower()
if ($ActualSha256 -ne $ExpectedSha256.ToLower()) {
  Remove-Item -Force $InstallerPath -ErrorAction SilentlyContinue
  throw "SHA256 校验失败！期望: $ExpectedSha256, 实际: $ActualSha256。已自动删除损坏文件，请重试。"
}
Write-Host "[OK] SHA256 校验通过！" -ForegroundColor Green

if ($NoLaunch) {
  Write-Host "[OK] 安装包已就绪: $InstallerPath" -ForegroundColor Green
  exit 0
}

Write-Host "[3/3] 正在启动 VoiceStudio 安装向导（装完后打开软件即可自动连接 iPanStudio :3900）..." -ForegroundColor Cyan
if ($Silent) {
  Start-Process -FilePath $InstallerPath -ArgumentList "/S" -Wait
  $InstalledAfter = $InstalledCandidates | Where-Object { Test-Path $_ } | Select-Object -First 1
  if ($InstalledAfter) {
    Write-Host "[OK] 静默安装完成，正在启动: $InstalledAfter" -ForegroundColor Green
    Start-Process -FilePath $InstalledAfter
  }
} else {
  Start-Process -FilePath $InstallerPath
}

Write-Host ""
Write-Host "[提示] VoiceStudio 安装并启动后，回到 iPanStudio「品牌中心 -> 专属免费声纹工坊」点「刷新」即可使用 646 语言克隆 / 声音设计 / 配音！" -ForegroundColor Green

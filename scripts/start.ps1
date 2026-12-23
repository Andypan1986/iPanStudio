# iPanStudio Windows Quick Launcher (delegates to native Node detached launcher)
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
$NodeBin = $null
if ($NodeCmd) {
    $NodeBin = $NodeCmd.Source
} elseif (Test-Path "C:\Program Files\nodejs\node.exe") {
    $NodeBin = "C:\Program Files\nodejs\node.exe"
} elseif ($env:LOCALAPPDATA -and (Test-Path (Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"))) {
    $NodeBin = Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"
}

if (-not $NodeBin) {
    throw "未找到 Node.js，请先安装 Node.js 20+ 后重试。"
}

& $NodeBin (Join-Path $Root "scripts\launcher.mjs") @args

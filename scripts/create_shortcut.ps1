param(
    [switch]$AppMode,
    [switch]$LaunchNow,
    [switch]$SkipStartMenu,
    [string]$ShortcutName = "iPanStudio"
)

$ErrorActionPreference = "Stop"

$Root = Split-Path -Parent $PSScriptRoot
$LaunchBat = Join-Path $Root "scripts\launch_ipanstudio.bat"
$IconPath = Join-Path $Root "scripts\ipanstudio.ico"
$MakeIconPy = Join-Path $Root "scripts\make_icon.py"

if (-not (Test-Path $LaunchBat)) {
    throw "未找到启动脚本: $LaunchBat"
}

if ((-not (Test-Path $IconPath)) -and (Test-Path $MakeIconPy)) {
    try {
        $VenvPy = Join-Path $Root ".venv\Scripts\python.exe"
        if (Test-Path $VenvPy) {
            & $VenvPy $MakeIconPy | Out-Null
        } else {
            $SysPy = Get-Command python -ErrorAction SilentlyContinue
            if ($SysPy) {
                & $SysPy.Source $MakeIconPy | Out-Null
            }
        }
    } catch {
        Write-Host "[WARN] 自动生成图标失败，将使用系统默认图标: $($_.Exception.Message)" -ForegroundColor Yellow
    }
}

$DesktopDir = [Environment]::GetFolderPath("Desktop")
$ProgramsDir = [Environment]::GetFolderPath("Programs")

$TargetArgs = ""
if ($AppMode) {
    $TargetArgs = "--app"
}

$WshShell = New-Object -ComObject WScript.Shell
$CreatedPaths = @()

function New-IPanShortcut {
    param([string]$LinkPath)
    $ParentDir = Split-Path -Parent $LinkPath
    if (-not (Test-Path $ParentDir)) {
        New-Item -ItemType Directory -Force -Path $ParentDir | Out-Null
    }
    $Shortcut = $WshShell.CreateShortcut($LinkPath)
    $Shortcut.TargetPath = $LaunchBat
    $Shortcut.Arguments = $TargetArgs
    $Shortcut.WorkingDirectory = $Root
    if (Test-Path $IconPath) {
        $Shortcut.IconLocation = "$IconPath,0"
    }
    $Shortcut.WindowStyle = 7
    $Shortcut.Description = "iPanStudio AI Video Workbench (Chrome)"
    $Shortcut.Save()
    return $LinkPath
}

try {
    $DesktopLink = Join-Path $DesktopDir "$ShortcutName.lnk"
    $CreatedPaths += (New-IPanShortcut -LinkPath $DesktopLink)

    if (-not $SkipStartMenu) {
        $StartMenuLink = Join-Path $ProgramsDir "$ShortcutName.lnk"
        $CreatedPaths += (New-IPanShortcut -LinkPath $StartMenuLink)
    }
} finally {
    [void][System.Runtime.InteropServices.Marshal]::ReleaseComObject($WshShell)
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  iPanStudio 快捷方式创建成功" -ForegroundColor Green
Write-Host "==========================================" -ForegroundColor Cyan
foreach ($P in $CreatedPaths) {
    Write-Host "  -> $P" -ForegroundColor Green
}
if ($AppMode) {
    Write-Host "  模式: Google Chrome 独立应用窗口 (--app)" -ForegroundColor Cyan
} else {
    Write-Host "  模式: Google Chrome 标准标签页 (加 -AppMode 可启用无地址栏窗口)" -ForegroundColor Cyan
}

if ($LaunchNow) {
    Write-Host ""
    Write-Host "正在启动 iPanStudio 并在 Google Chrome 中打开..." -ForegroundColor Cyan
    if ($AppMode) {
        & $LaunchBat "--app"
    } else {
        & $LaunchBat
    }
}

# iPanStudio Windows 一键秒启脚本（直连探活等待就绪后再开浏览器，永不白屏/永不撞端口）
$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$Url = "http://localhost:3818"
$HealthUrl = "http://127.0.0.1:3818/api/health"

function Test-LocalHealth {
    try {
        $wc = New-Object System.Net.WebClient
        $wc.Proxy = $null
        $txt = $wc.DownloadString($HealthUrl)
        return ($txt -match '"ok"\s*:\s*true')
    } catch {
        return $false
    }
}

Write-Host "==========================================" -ForegroundColor Cyan
Write-Host "  iPanStudio — AI 全平台自动视频剪辑工作台" -ForegroundColor Cyan
Write-Host "==========================================" -ForegroundColor Cyan

# 1. 检测服务是否已经在运行（防止重复双击撞端口）
if (Test-LocalHealth) {
    Write-Host "✅ iPanStudio 工作台已在运行，正在为你打开：$Url" -ForegroundColor Green
    Start-Process $Url
    Start-Sleep -Seconds 2
    exit 0
}

# 2. 若前端构建产物不存在则自动构建
if (-not (Test-Path "$Root\apps\web\dist\index.html")) {
    Write-Host "[首次启动] 正在构建前端页面..." -ForegroundColor Yellow
    npm.cmd run build -w apps/web
}

# 3. 后台启动工作台主服务（单进程省内存，IPv4 127.0.0.1:3818 零冲突）
Write-Host "正在启动 iPanStudio 本地工作台引擎 ($Url)..." -ForegroundColor Cyan
$logOut = "$Root\.cache\server_stdout.log"
$logErr = "$Root\.cache\server_stderr.log"
New-Item -ItemType Directory -Force -Path "$Root\.cache" | Out-Null

$proc = Start-Process -FilePath "node" `
    -ArgumentList "node_modules/tsx/dist/cli.mjs","apps/server/src/index.ts" `
    -WorkingDirectory $Root `
    -RedirectStandardOutput $logOut `
    -RedirectStandardError $logErr `
    -WindowStyle Hidden `
    -PassThru

# 4. 直连轮询直到真正返回 HTTP 200 就绪才打开浏览器！
$ready = $false
for ($i = 0; $i -lt 30; $i++) {
    Start-Sleep -Milliseconds 400
    if ($proc.HasExited) {
        Write-Host "❌ 服务启动异常退出 (ExitCode=$($proc.ExitCode))，错误日志：" -ForegroundColor Red
        Get-Content $logErr -ErrorAction SilentlyContinue
        Read-Host "按回车键关闭窗口"
        exit 1
    }
    if (Test-LocalHealth) {
        $ready = $true
        break
    }
}

if (-not $ready) {
    Write-Host "❌ 等待服务就绪超时，请检查日志：$logErr" -ForegroundColor Red
    Get-Content $logErr -ErrorAction SilentlyContinue
    Read-Host "按回车键关闭窗口"
    exit 1
}

Write-Host "✅ iPanStudio 启动成功！正在打开浏览器：$Url" -ForegroundColor Green
Start-Process $Url
Start-Sleep -Seconds 2

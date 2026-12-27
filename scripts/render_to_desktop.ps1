param(
    [string]$ProjectId = "frame-atlas-viral",
    [ValidateSet("auto", "local-clone", "cosyvoice", "indextts", "edge")]
    [string]$VoiceEngine = "auto",
    [string]$VoiceId = "",
    [ValidateSet("9:16", "16:9", "3:4", "1:1")]
    [string]$Aspect = "9:16",
    [int]$Fps = 60,
    [switch]$SkipVoice,
    [switch]$OpenFolder
)

$ErrorActionPreference = "Stop"
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root

$ProjectDir = Join-Path $Root (Join-Path "projects" $ProjectId)
$StoryboardPath = Join-Path $ProjectDir "storyboard.json"
if (-not (Test-Path $StoryboardPath)) {
    throw "Storyboard not found: $StoryboardPath"
}

$PythonBin = Join-Path $Root ".venv\Scripts\python.exe"
if (-not (Test-Path $PythonBin)) {
    $PyCmd = Get-Command python -ErrorAction SilentlyContinue
    if ($PyCmd) {
        $PythonBin = $PyCmd.Source
    } else {
        throw "Python not found. Please run .\scripts\setup.ps1 first."
    }
}

$NodeBin = $null
$NodeCmd = Get-Command node -ErrorAction SilentlyContinue
if ($NodeCmd) {
    $NodeBin = $NodeCmd.Source
} elseif (Test-Path "C:\Program Files\nodejs\node.exe") {
    $NodeBin = "C:\Program Files\nodejs\node.exe"
} elseif ($env:LOCALAPPDATA -and (Test-Path (Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"))) {
    $NodeBin = Join-Path $env:LOCALAPPDATA "Programs\nodejs\node.exe"
}
if (-not $NodeBin) {
    throw "Node.js not found. Please install Node.js 20+ first."
}

$AudioDir = Join-Path $ProjectDir "audio"
$RendersDir = Join-Path $ProjectDir "renders"
New-Item -ItemType Directory -Force -Path $AudioDir, $RendersDir | Out-Null

if (-not $SkipVoice) {
    Write-Host "[1/4] Synthesizing voiceover, -16 LUFS audio & 8-viseme lip-sync ($VoiceEngine)..." -ForegroundColor Cyan
    $VoiceArgs = @(
        (Join-Path $Root "packages\audio-pipeline\voice_clone.py"),
        "batch-storyboard",
        "--storyboard", $StoryboardPath,
        "--out-dir", $AudioDir,
        "--engine", $VoiceEngine,
        "--fps", "$Fps",
        "--rate", "+14%"
    )
    if ($VoiceId -and $VoiceId.Trim() -ne "") {
        $VoiceArgs += @("--voice-id", $VoiceId.Trim())
    }
    & $PythonBin @VoiceArgs
    if ($LASTEXITCODE -ne 0) {
        throw "Voice synthesis failed with exit code $LASTEXITCODE"
    }
} else {
    Write-Host "[1/4] Skipping voice synthesis (-SkipVoice)." -ForegroundColor Yellow
}

$AspectSlug = $Aspect -replace ":", "x"
$OutFileName = "${ProjectId}_${AspectSlug}_${Fps}fps.mp4"
$OutMp4 = Join-Path $RendersDir $OutFileName

Write-Host "[2/4] Rendering ${Aspect} @ ${Fps}fps H.264 MP4 via Remotion..." -ForegroundColor Cyan
$RenderArgs = @(
    (Join-Path $Root "packages\remotion-engine\scripts\render.mjs"),
    "--mode", "video",
    "--storyboard", $StoryboardPath,
    "--out", $OutMp4,
    "--aspect", $Aspect,
    "--fps", "$Fps"
)
& $NodeBin @RenderArgs
if ($LASTEXITCODE -ne 0) {
    throw "Remotion render failed with exit code $LASTEXITCODE"
}

Write-Host "[3/4] Running Auto-QA Gate v2..." -ForegroundColor Cyan
$SubJson = Join-Path $AudioDir "subtitles.json"
$RmsJson = Join-Path $AudioDir "rms_envelope.json"
$MouthDir = Join-Path $Root "vault\brand\mouth"
$IpPng = Join-Path $Root "vault\brand\ip_bust.png"
$QaReport = Join-Path $ProjectDir "qa-report.json"

try {
    $QaArgs = @(
        (Join-Path $Root "packages\qa-gate\qa_gate.py"),
        "--video", $OutMp4,
        "--output", $QaReport
    )
    if (Test-Path $SubJson) { $QaArgs += @("--subtitles", $SubJson) }
    if (Test-Path $RmsJson) { $QaArgs += @("--rms", $RmsJson) }
    if (Test-Path $MouthDir) { $QaArgs += @("--mouth-dir", $MouthDir) }
    if (Test-Path $IpPng) { $QaArgs += @("--ip-png", $IpPng) }
    & $PythonBin @QaArgs
    if ($LASTEXITCODE -ne 0) {
        Write-Host "[WARN] QA Gate exited with code $LASTEXITCODE (continuing export)." -ForegroundColor Yellow
    }
} catch {
    Write-Host "[WARN] QA Gate skipped: $($_.Exception.Message)" -ForegroundColor Yellow
}

Write-Host "[4/4] Exporting finished package to Windows Desktop..." -ForegroundColor Cyan
$DesktopDir = [Environment]::GetFolderPath("Desktop")
if (-not $DesktopDir -or $DesktopDir.Trim() -eq "") {
    throw "Could not resolve Windows Desktop folder."
}
$ExportDir = Join-Path $DesktopDir ("iPanStudio成片_" + $ProjectId)
New-Item -ItemType Directory -Force -Path $ExportDir | Out-Null

Copy-Item -Path $OutMp4 -Destination (Join-Path $ExportDir $OutFileName) -Force

$CoverDir = Join-Path $ProjectDir "cover"
if (Test-Path $CoverDir) {
    $CoverFiles = Get-ChildItem -Path $CoverDir -Filter "*.png" -ErrorAction SilentlyContinue
    foreach ($cf in $CoverFiles) {
        Copy-Item -Path $cf.FullName -Destination (Join-Path $ExportDir $cf.Name) -Force
    }
}

$SrtPath = Join-Path $AudioDir "subtitles.srt"
if (Test-Path $SrtPath) {
    Copy-Item -Path $SrtPath -Destination (Join-Path $ExportDir "subtitles.srt") -Force
}

$CopyDoc = Join-Path $ProjectDir "publish_copy.md"
if (Test-Path $CopyDoc) {
    Copy-Item -Path $CopyDoc -Destination (Join-Path $ExportDir "publish_copy.md") -Force
}

if (Test-Path $QaReport) {
    Copy-Item -Path $QaReport -Destination (Join-Path $ExportDir "qa-report.json") -Force
}

Write-Host "=========================================================" -ForegroundColor Green
Write-Host "DONE! Exported to Desktop: $ExportDir" -ForegroundColor Green
Write-Host "Video: $(Join-Path $ExportDir $OutFileName)" -ForegroundColor Green
Write-Host "=========================================================" -ForegroundColor Green

if ($OpenFolder) {
    Start-Process explorer.exe -ArgumentList "`"$ExportDir`""
}

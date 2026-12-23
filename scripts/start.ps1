# iPanStudio Windows Quick Launcher (delegates to native Node detached launcher)
$Root = Split-Path -Parent $PSScriptRoot
Set-Location $Root
& "C:\Program Files\nodejs\node.exe" "$Root\scripts\launcher.mjs"

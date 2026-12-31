@echo off
setlocal
title VoiceStudio v0.6.3 Installer
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0install_voicestudio.ps1"
pause

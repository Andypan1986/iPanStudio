#!/usr/bin/env bash
set -euo pipefail

REPO_ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
TOOLS_DIR="$REPO_ROOT/.tools/voicestudio"
mkdir -p "$TOOLS_DIR"

VERSION="0.6.3"
OS="$(uname -s)"
ARCH="$(uname -m)"
LAUNCH=false
if [[ "${1:-}" == "--launch" ]]; then
  LAUNCH=true
fi

echo "====================================================="
echo "  iPanStudio x VoiceStudio v${VERSION} 一键安装器"
echo "  来源: debpalash/VoiceStudio (AGPL-3.0 · 本地零费用)"
echo "  注意: 默认 OmniVoice 权重为 CC-BY-NC，商用请选允许商用的模型"
echo "====================================================="

if [[ "$OS" == "Linux" ]]; then
  if [[ "$ARCH" != "x86_64" ]]; then
    echo "[ERROR] 官方 Linux 安装包仅支持 x86_64，当前架构: $ARCH"
    exit 1
  fi
  FILE_NAME="VoiceStudio-${VERSION}-linux-x64.AppImage"
  EXPECTED_SHA="c0c50a4694cb64d7858a0196efbc18b233ce450515e8cd49555c14855826b160"
  OUT_PATH="$TOOLS_DIR/$FILE_NAME"
  URL="https://github.com/debpalash/VoiceStudio/releases/download/v${VERSION}/${FILE_NAME}"

  if [[ ! -f "$OUT_PATH" ]]; then
    echo "[1/3] 正在下载官方 AppImage: $FILE_NAME (~191 MB)..."
    curl -fL "$URL" -o "$OUT_PATH"
  else
    echo "[1/3] 发现已缓存文件: $OUT_PATH"
  fi
  echo "[2/3] 校验 SHA256..."
  ACTUAL_SHA="$(sha256sum "$OUT_PATH" | awk '{print $1}')"
  if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
    rm -f "$OUT_PATH"
    echo "[ERROR] SHA256 校验失败！期望 $EXPECTED_SHA，实际 $ACTUAL_SHA"
    exit 1
  fi
  chmod +x "$OUT_PATH"
  echo "[3/3] 安装完成（已加可执行权限）: $OUT_PATH"
  if [[ "$LAUNCH" == "true" ]]; then
    nohup "$OUT_PATH" >/tmp/voicestudio.log 2>&1 &
    echo "[OK] 已后台启动 VoiceStudio (监听 http://127.0.0.1:3900)"
  else
    echo "[提示] 在桌面环境运行: $OUT_PATH（启动后自动连接 iPanStudio :3900）"
  fi
elif [[ "$OS" == "Darwin" ]]; then
  if [[ "$ARCH" == "arm64" ]]; then
    FILE_NAME="VoiceStudio-${VERSION}-mac-arm64.dmg"
    EXPECTED_SHA="1ada3d14735295ed3a0539c6d426f61b910dd1f05f4b47e5a91060d56bacab29"
  else
    echo "[提示] Intel Mac 建议使用官方远程后端模式，请前往 https://github.com/debpalash/VoiceStudio/releases/latest"
    exit 1
  fi
  OUT_PATH="$TOOLS_DIR/$FILE_NAME"
  URL="https://github.com/debpalash/VoiceStudio/releases/download/v${VERSION}/${FILE_NAME}"
  if [[ ! -f "$OUT_PATH" ]]; then
    curl -fL "$URL" -o "$OUT_PATH"
  fi
  ACTUAL_SHA="$(shasum -a 256 "$OUT_PATH" | awk '{print $1}')"
  if [[ "$ACTUAL_SHA" != "$EXPECTED_SHA" ]]; then
    rm -f "$OUT_PATH"
    echo "[ERROR] SHA256 校验失败！"
    exit 1
  fi
  echo "[OK] DMG 已下载并校验完成: $OUT_PATH"
  if [[ "$LAUNCH" == "true" ]]; then
    open "$OUT_PATH"
  fi
else
  echo "[ERROR] 请使用 scripts/install_voicestudio.ps1 (Windows)"
  exit 1
fi

#!/usr/bin/env bash
set -e
ROOT_DIR="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT_DIR"

echo "=========================================="
echo "  iPanStudio — AI Video Auto-Edit Studio"
echo "=========================================="
echo "Web Workbench : http://127.0.0.1:5178"
echo "API Server    : http://127.0.0.1:3818"

npm run dev

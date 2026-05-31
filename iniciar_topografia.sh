#!/usr/bin/env bash
set -euo pipefail
APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
cd "$APP_DIR"
if command -v node >/dev/null 2>&1; then
  node server.mjs
elif command -v python3 >/dev/null 2>&1; then
  cd dist
  python3 -m http.server 8080
elif command -v python >/dev/null 2>&1; then
  cd dist
  python -m http.server 8080
else
  echo "Instale Node.js o Python 3 para iniciar el servidor local."
  exit 1
fi

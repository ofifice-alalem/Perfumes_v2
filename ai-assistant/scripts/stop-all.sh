#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=env.sh
source "$SCRIPT_DIR/env.sh"

API_PID_FILE="$PROJECT_ROOT/.runtime/api.pid"
if [[ -f "$API_PID_FILE" ]]; then
  API_PID="$(cat "$API_PID_FILE")"
  if kill -0 "$API_PID" 2>/dev/null; then
    kill "$API_PID" 2>/dev/null || true
    echo "Stopped FastAPI AI extractor (PID $API_PID)"
  fi
  rm -f "$API_PID_FILE"
else
  echo "FastAPI AI extractor is not running."
fi

"$SCRIPT_DIR/stop-ollama.sh"

#!/usr/bin/env bash
set -euo pipefail

SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
# shellcheck source=env.sh
source "$SCRIPT_DIR/env.sh"

mkdir -p "$PROJECT_ROOT/logs" "$PROJECT_ROOT/.runtime"

# 1. Start isolated Ollama
"$SCRIPT_DIR/start-ollama.sh"

# 2. Start FastAPI extractor in background if not already running
API_PID_FILE="$PROJECT_ROOT/.runtime/api.pid"
API_LOG_FILE="$PROJECT_ROOT/logs/api.log"
API_HOST="${API_HOST:-127.0.0.1}"
API_PORT="${API_PORT:-8001}"
VENV_PY="$PROJECT_ROOT/.venv/bin/python"

if [[ ! -x "$VENV_PY" ]]; then
  echo "ERROR: Standalone virtualenv not found at $VENV_PY" >&2
  echo "Run: cd $PROJECT_ROOT && python3 -m venv .venv && .venv/bin/pip install -r requirements.txt" >&2
  exit 1
fi

if [[ -f "$API_PID_FILE" ]] && kill -0 "$(cat "$API_PID_FILE")" 2>/dev/null; then
  echo "FastAPI AI extractor already running (PID $(cat "$API_PID_FILE")) at http://${API_HOST}:${API_PORT}"
  exit 0
fi

cd "$PROJECT_ROOT"
nohup "$VENV_PY" -m uvicorn app.main:app --host "$API_HOST" --port "$API_PORT" >"$API_LOG_FILE" 2>&1 &
API_PID=$!
echo "$API_PID" > "$API_PID_FILE"

for _ in $(seq 1 20); do
  if curl -sf "http://${API_HOST}:${API_PORT}/health" >/dev/null 2>&1; then
    echo "Started FastAPI AI extractor:"
    echo "  PID:      $API_PID"
    echo "  Endpoint: http://${API_HOST}:${API_PORT}"
    echo "  Log:      $API_LOG_FILE"
    exit 0
  fi
  sleep 0.3
done

echo "WARNING: FastAPI started (PID $API_PID) but /health did not respond yet. Check $API_LOG_FILE"

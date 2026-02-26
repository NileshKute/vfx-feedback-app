#!/usr/bin/env bash
# Run VFX Feedback app: backend (port 5000) + frontend (port 3000)
# Usage: ./run-server.sh   or   bash run-server.sh

set -e
ROOT="$(cd "$(dirname "$0")" && pwd)"
cd "$ROOT"

BACKEND_PID=""
cleanup() {
  if [[ -n "$BACKEND_PID" ]]; then
    echo ""
    echo "Stopping backend (PID $BACKEND_PID)..."
    kill "$BACKEND_PID" 2>/dev/null || true
  fi
  exit 0
}
trap cleanup SIGINT SIGTERM

echo "Starting backend on http://192.168.1.108:5000 ..."
cd "$ROOT/backend"
node server.js &
BACKEND_PID=$!
cd "$ROOT"

sleep 2
if ! kill -0 "$BACKEND_PID" 2>/dev/null; then
  echo "Backend failed to start."
  exit 1
fi

echo "Starting frontend on http://192.168.1.108:3000 ..."
cd "$ROOT/frontend"
npm start

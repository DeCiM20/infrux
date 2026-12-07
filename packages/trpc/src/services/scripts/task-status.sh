TASK_KEY="$1"
TAIL_LINES="${2:-80}"

DIR="$HOME/.infrux/tasks"
PID_FILE="$DIR/${TASK_KEY}.pid"
STATUS_FILE="$DIR/${TASK_KEY}.status"
LOG_FILE="$DIR/${TASK_KEY}.log"

STATE="idle"
CODE=""

if [ -f "$PID_FILE" ]; then
  PID=$(cat "$PID_FILE" 2>/dev/null || true)
  if [ -n "$PID" ] && kill -0 "$PID" 2>/dev/null; then
    STATE="running"
  fi
fi

if [ "$STATE" != "running" ] && [ -f "$STATUS_FILE" ]; then
  RAW=$(cat "$STATUS_FILE" 2>/dev/null || true)
  case "$RAW" in
    done:0) STATE="success"; CODE="0" ;;
    done:*) STATE="failed"; CODE="${RAW#done:}" ;;
    running) STATE="failed"; CODE="-1" ;;
  esac
fi

echo "===STATE:$STATE:$CODE==="
if [ -f "$LOG_FILE" ]; then
  tail -n "$TAIL_LINES" "$LOG_FILE"
fi

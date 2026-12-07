TASK_KEY="$1"
SCRIPT_B64="$2"
ARG_CLAUSE="$3"

DIR="$HOME/.infrux/tasks"
mkdir -p "$DIR"

printf '%s' "$SCRIPT_B64" | base64 -d > "$DIR/${TASK_KEY}.sh"
echo "running" > "$DIR/${TASK_KEY}.status"
: > "$DIR/${TASK_KEY}.log"

nohup sh -c "sh \"\$1\"$ARG_CLAUSE; rc=\$?; echo \"done:\$rc\" > \"\$2\"" _ "$DIR/${TASK_KEY}.sh" "$DIR/${TASK_KEY}.status" >> "$DIR/${TASK_KEY}.log" 2>&1 </dev/null &
echo $! > "$DIR/${TASK_KEY}.pid"

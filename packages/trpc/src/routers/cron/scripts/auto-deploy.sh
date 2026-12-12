#!/bin/sh
set -eu

PROJECT=""
APPS_DIR="/srv/apps"
AUTO_ROLLBACK="1"

while [ "$#" -gt 0 ]; do
  case "$1" in
    --project)
      PROJECT="$2"
      shift 2
      ;;
    --apps-dir)
      APPS_DIR="$2"
      shift 2
      ;;
    --auto-rollback)
      AUTO_ROLLBACK="$2"
      shift 2
      ;;
    *)
      shift
      ;;
  esac
done

if [ -z "$PROJECT" ]; then
  echo "[auto-deploy] ERROR: --project is required" >&2
  exit 1
fi

PROJECT_DIR="${APPS_DIR%/}/$PROJECT"
if [ ! -d "$PROJECT_DIR" ]; then
  echo "[auto-deploy] ERROR: Project directory not found: $PROJECT_DIR" >&2
  exit 1
fi

cd "$PROJECT_DIR"

if [ ! -f "compose.yaml" ] && [ ! -f "compose.yml" ] && [ ! -f "docker-compose.yaml" ] && [ ! -f "docker-compose.yml" ]; then
  echo "[auto-deploy] ERROR: No Compose file found in $PROJECT_DIR" >&2
  exit 1
fi

TMP_DIR="/tmp/infrux-autodeploy-${PROJECT}-$$"
mkdir -p "$TMP_DIR"
cleanup() {
  rm -rf "$TMP_DIR"
}
trap cleanup EXIT INT TERM

STATE_FILE="$TMP_DIR/state.txt"
COMPOSE_CFG="$TMP_DIR/compose.resolved.yaml"

docker compose config > "$COMPOSE_CFG" 2>/dev/null || {
  echo "[auto-deploy] ERROR: Failed to resolve docker compose config" >&2
  exit 1
}

get_service_image() {
  svc="$1"
  awk -v target="$svc" '
    /^services:/ { in_services=1; next }
    in_services && /^[^ ]/ { in_services=0 }
    in_services && $0 ~ ("^  " target ":") { in_svc=1; next }
    in_svc && /^  [^ ]/ { in_svc=0 }
    in_svc && /^    image:/ {
      sub(/^    image:[[:space:]]*/, "")
      gsub(/["'\'']/, "")
      print
      exit
    }
  ' "$COMPOSE_CFG"
}

SERVICES=$(docker compose config --services)
if [ -z "$SERVICES" ]; then
  echo "[auto-deploy] No services found in Compose configuration."
  exit 0
fi

# Snapshot currently running container image IDs before pulling
: > "$STATE_FILE"
for SVC in $SERVICES; do
  IMG_NAME=$(get_service_image "$SVC")
  if [ -z "$IMG_NAME" ]; then
    continue
  fi

  CID=$(docker compose ps -q "$SVC" 2>/dev/null | head -n 1 || true)
  OLD_ID=""
  if [ -n "$CID" ]; then
    OLD_ID=$(docker inspect --format '{{.Image}}' "$CID" 2>/dev/null || true)
  fi
  if [ -z "$OLD_ID" ]; then
    OLD_ID=$(docker image inspect --format '{{.Id}}' "$IMG_NAME" 2>/dev/null || true)
  fi

  printf '%s|%s|%s\n' "$SVC" "$IMG_NAME" "$OLD_ID" >> "$STATE_FILE"
done

if [ ! -s "$STATE_FILE" ]; then
  echo "[auto-deploy] No registry image services to check."
  exit 0
fi

echo "[auto-deploy] Checking registry for new images in $PROJECT..."
docker compose pull --ignore-buildable -q

UPDATED_SERVICES=""
while IFS='|' read -r SVC IMG_NAME OLD_ID; do
  NEW_ID=$(docker image inspect --format '{{.Id}}' "$IMG_NAME" 2>/dev/null || true)
  if [ -n "$NEW_ID" ] && [ "$NEW_ID" != "$OLD_ID" ]; then
    echo "[auto-deploy] Update detected for '$SVC' ($IMG_NAME): ${OLD_ID:-none} -> $NEW_ID"
    UPDATED_SERVICES="$UPDATED_SERVICES $SVC"
  fi
done < "$STATE_FILE"

UPDATED_SERVICES=$(echo "$UPDATED_SERVICES" | sed 's/^ *//')
if [ -z "$UPDATED_SERVICES" ]; then
  echo "[auto-deploy] All images are up to date. Skipping deployment."
  exit 0
fi

echo "[auto-deploy] Deploying updated service(s): $UPDATED_SERVICES"
docker compose up -d --remove-orphans

# Post-deploy crash / restart-loop guard with auto-rollback
if [ "$AUTO_ROLLBACK" = "1" ]; then
  CHECK_ATTEMPTS=5
  ATTEMPT=0
  CRASHED_SVC=""
  CRASHED_CID=""

  while [ "$ATTEMPT" -lt "$CHECK_ATTEMPTS" ]; do
    sleep 2
    ATTEMPT=$((ATTEMPT + 1))

    for SVC in $UPDATED_SERVICES; do
      CID=$(docker compose ps -q "$SVC" 2>/dev/null | head -n 1 || true)
      if [ -z "$CID" ]; then
        continue
      fi

      STATUS=$(docker inspect --format '{{.State.Status}}' "$CID" 2>/dev/null || echo "unknown")
      RESTARTS=$(docker inspect --format '{{.RestartCount}}' "$CID" 2>/dev/null || echo "0")
      HEALTH=$(docker inspect --format '{{if .State.Health}}{{.State.Health.Status}}{{else}}none{{end}}' "$CID" 2>/dev/null || echo "none")

      if [ "$STATUS" = "exited" ] || [ "$STATUS" = "dead" ] || [ "$RESTARTS" -gt 0 ] || [ "$HEALTH" = "unhealthy" ]; then
        CRASHED_SVC="$SVC"
        CRASHED_CID="$CID"
        break
      fi
    done

    if [ -n "$CRASHED_SVC" ]; then
      break
    fi
  done

  if [ -n "$CRASHED_SVC" ]; then
    echo "[auto-deploy] ERROR: Service '$CRASHED_SVC' failed post-deploy startup check (status=$STATUS, restarts=$RESTARTS, health=$HEALTH)." >&2
    echo "[auto-deploy] Recent container logs:" >&2
    docker logs --tail 30 "$CRASHED_CID" >&2 || true

    echo "[auto-deploy] Rolling back to previous working image(s)..." >&2
    while IFS='|' read -r SVC IMG_NAME OLD_ID; do
      if [ -n "$OLD_ID" ]; then
        docker tag "$OLD_ID" "$IMG_NAME" 2>/dev/null || true
      fi
    done < "$STATE_FILE"

    docker compose up -d --no-build --pull never --remove-orphans
    echo "[auto-deploy] Rollback complete. Previous container version restored." >&2
    exit 3
  fi
fi

echo "[auto-deploy] Successfully deployed new image(s) for $PROJECT."
exit 0

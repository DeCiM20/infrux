APPS_DIR="${1:-/srv/apps}"

echo "=== COMPOSE ==="
docker compose ls --all --format json 2>/dev/null || echo "[]"

echo "=== DIRS ==="
if [ -d "$APPS_DIR" ]; then
  for d in "$APPS_DIR"/*/; do
    [ -d "$d" ] || continue
    name=$(basename "$d")
    compose_file=""
    for f in docker-compose.yml docker-compose.yaml compose.yml compose.yaml; do
      if [ -f "$d/$f" ]; then
        compose_file="$f"
        break
      fi
    done
    printf '{"name":"%s","directory":"%s","composeFile":"%s"}\n' "$name" "${d%/}" "$compose_file"
  done
fi

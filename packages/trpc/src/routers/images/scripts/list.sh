echo "=== IMAGES ==="
docker images --no-trunc --format '{{json .}}' 2>/dev/null || true
echo "=== USED ==="
docker ps -a --format '{{.Image}}' 2>/dev/null || true

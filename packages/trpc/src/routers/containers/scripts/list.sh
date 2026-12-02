echo "=== PS ==="
docker ps -a --no-trunc --format '{{json .}}' 2>/dev/null || true
echo "=== STATS ==="
docker stats --no-stream --format '{{json .}}' 2>/dev/null || true

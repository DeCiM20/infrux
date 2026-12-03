set -eu
docker logout "$1" >/dev/null 2>&1 || true

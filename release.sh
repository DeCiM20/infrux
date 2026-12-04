#!/usr/bin/env bash
set -euo pipefail

# Load .env if present
if [ -f .env ]; then
  set -a
  # shellcheck disable=SC1091
  . ./.env
  set +a
fi

REGISTRY="$(printf '%s' "${REGISTRY:-ghcr.io}" | tr -d '\r')"
IMAGE_NAMESPACE="$(printf '%s' "${IMAGE_NAMESPACE:-infrux}" | tr -d '\r' | tr '[:upper:]' '[:lower:]')"
IMAGE="${REGISTRY}/${IMAGE_NAMESPACE}/infrux"

read -r -p "Enter version tag (e.g. v1.0.0): " VERSION
VERSION="$(printf '%s' "$VERSION" | tr -d '\r' | xargs)"

if [ -z "$VERSION" ]; then
  echo "Error: Version tag cannot be empty." >&2
  exit 1
fi

if ! printf '%s' "$VERSION" | grep -Eq '^[a-zA-Z0-9._-]+$'; then
  echo "Error: Invalid Docker tag '$VERSION'." >&2
  exit 1
fi

echo "Building ${IMAGE}:latest and ${IMAGE}:${VERSION}..."
docker build -t "${IMAGE}:latest" -t "${IMAGE}:${VERSION}" .

read -r -p "Push ${IMAGE}:latest and ${IMAGE}:${VERSION}? [y/N]: " CONFIRM
case "$CONFIRM" in
  [yY]|[yY][eE][sS])
    docker push "${IMAGE}:latest"
    docker push "${IMAGE}:${VERSION}"
    echo "Done! Pushed ${IMAGE}:latest and ${IMAGE}:${VERSION}."
    ;;
  *)
    echo "Push cancelled. Images are built locally."
    ;;
esac

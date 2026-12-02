set -e
APPS_DIR="${1:-/srv/apps}"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
export DEBIAN_FRONTEND=noninteractive

echo "Updating system packages..."
$SUDO apt-get update -y

echo "Installing essential tools (curl, git, jq, gettext-base)..."
$SUDO apt-get install -y curl git jq gettext-base

if ! command -v docker >/dev/null 2>&1; then
  echo "Installing Docker using official script..."
  curl -fsSL https://get.docker.com | $SUDO sh
else
  echo "Docker already installed: $(docker --version)"
fi

if [ "$USER" != "root" ] && [ -n "$USER" ]; then
  echo "Adding $USER to docker group..."
  $SUDO usermod -aG docker "$USER" || true
fi

echo "Enabling and starting Docker service..."
$SUDO systemctl enable docker
$SUDO systemctl start docker

echo "Creating base application directory at $APPS_DIR..."
$SUDO mkdir -p "$APPS_DIR"
$SUDO chown -R "$USER":"$USER" "$APPS_DIR"

echo "Verifying Docker & Compose..."
$SUDO docker --version
$SUDO docker compose version
echo "Core server bootstrap complete."

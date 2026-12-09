set -e
APPS_DIR="${1:-/srv/apps}"
export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
export DEBIAN_FRONTEND=noninteractive
TARGET_USER="${USER:-$(id -un)}"
ARCH="$(uname -m)"

echo "Detected OS: $(uname -s) ($ARCH)"

if command -v apt-get >/dev/null 2>&1; then
  echo "Installing essential tools via apt-get..."
  $SUDO apt-get update -y
  $SUDO apt-get install -y curl git jq gettext-base
elif command -v dnf >/dev/null 2>&1; then
  echo "Installing essential tools via dnf..."
  $SUDO dnf install -y curl git jq gettext
elif command -v yum >/dev/null 2>&1; then
  echo "Installing essential tools via yum..."
  $SUDO yum install -y curl git jq gettext
elif command -v pacman >/dev/null 2>&1; then
  echo "Installing essential tools via pacman..."
  $SUDO pacman -Sy --noconfirm --needed curl git jq gettext
elif command -v apk >/dev/null 2>&1; then
  echo "Installing essential tools via apk..."
  $SUDO apk add --no-cache curl git jq gettext
elif command -v zypper >/dev/null 2>&1; then
  echo "Installing essential tools via zypper..."
  $SUDO zypper --non-interactive install curl git jq gettext-runtime
else
  echo "Unsupported package manager. Please install curl, git, jq, and envsubst manually." >&2
  exit 1
fi

if ! command -v docker >/dev/null 2>&1; then
  if command -v pacman >/dev/null 2>&1; then
    echo "Installing Docker via pacman..."
    $SUDO pacman -Sy --noconfirm --needed docker docker-compose
  elif command -v apk >/dev/null 2>&1; then
    echo "Installing Docker via apk..."
    $SUDO apk add --no-cache docker docker-cli-compose
  elif command -v zypper >/dev/null 2>&1; then
    echo "Installing Docker via zypper..."
    $SUDO zypper --non-interactive install docker docker-compose
  elif [ "$ARCH" = "i386" ] || [ "$ARCH" = "i686" ]; then
    echo "Installing Docker via distro package manager for 32-bit x86 ($ARCH)..."
    if command -v apt-get >/dev/null 2>&1; then
      $SUDO apt-get install -y docker.io docker-compose-v2 2>/dev/null || $SUDO apt-get install -y docker.io docker-compose
    elif command -v dnf >/dev/null 2>&1; then
      $SUDO dnf install -y docker docker-compose
    elif command -v yum >/dev/null 2>&1; then
      $SUDO yum install -y docker docker-compose
    fi
  else
    echo "Installing Docker using official script..."
    curl -fsSL https://get.docker.com | $SUDO sh || {
      echo "Official script failed; falling back to distro packages..."
      if command -v apt-get >/dev/null 2>&1; then
        $SUDO apt-get install -y docker.io docker-compose-v2 2>/dev/null || $SUDO apt-get install -y docker.io docker-compose
      elif command -v dnf >/dev/null 2>&1; then
        $SUDO dnf install -y docker docker-compose
      elif command -v yum >/dev/null 2>&1; then
        $SUDO yum install -y docker docker-compose
      else
        exit 1
      fi
    }
  fi
else
  echo "Docker already installed: $(docker --version)"
fi

if [ "$TARGET_USER" != "root" ] && [ -n "$TARGET_USER" ]; then
  echo "Adding $TARGET_USER to docker group..."
  $SUDO usermod -aG docker "$TARGET_USER" 2>/dev/null || $SUDO addgroup "$TARGET_USER" docker 2>/dev/null || true
fi

echo "Enabling and starting Docker service..."
if command -v systemctl >/dev/null 2>&1; then
  $SUDO systemctl enable docker 2>/dev/null || true
  $SUDO systemctl start docker 2>/dev/null || true
elif command -v rc-service >/dev/null 2>&1; then
  $SUDO rc-update add docker default 2>/dev/null || true
  $SUDO rc-service docker start 2>/dev/null || true
elif command -v service >/dev/null 2>&1; then
  $SUDO service docker start 2>/dev/null || true
fi

echo "Creating base application directory at $APPS_DIR..."
$SUDO mkdir -p "$APPS_DIR"
$SUDO chown -R "$TARGET_USER":"$TARGET_USER" "$APPS_DIR"

echo "Verifying Docker & Compose..."
$SUDO docker --version
$SUDO docker compose version 2>/dev/null || $SUDO docker-compose --version
echo "Core server bootstrap complete."

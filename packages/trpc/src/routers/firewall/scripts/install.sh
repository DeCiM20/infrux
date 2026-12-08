set -e
SSH_PORT="${1:-22}"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
export DEBIAN_FRONTEND=noninteractive

if ! command -v ufw >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then
    $SUDO apt-get update -y && $SUDO apt-get install -y ufw
  elif command -v dnf >/dev/null 2>&1; then
    $SUDO dnf install -y ufw
  elif command -v yum >/dev/null 2>&1; then
    $SUDO yum install -y ufw
  elif command -v apk >/dev/null 2>&1; then
    $SUDO apk add --no-cache ufw
  else
    echo "Unsupported package manager" >&2
    exit 1
  fi
fi

$SUDO ufw default deny incoming
$SUDO ufw default allow outgoing
$SUDO ufw allow "${SSH_PORT}/tcp" comment "SSH"
$SUDO ufw --force enable

command -v ufw >/dev/null 2>&1

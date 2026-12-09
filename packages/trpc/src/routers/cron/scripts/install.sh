set -e
export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
export DEBIAN_FRONTEND=noninteractive

if ! command -v crontab >/dev/null 2>&1; then
  if command -v apt-get >/dev/null 2>&1; then
    $SUDO apt-get update -y && $SUDO apt-get install -y cron
  elif command -v dnf >/dev/null 2>&1; then
    $SUDO dnf install -y cronie
  elif command -v yum >/dev/null 2>&1; then
    $SUDO yum install -y cronie
  elif command -v pacman >/dev/null 2>&1; then
    $SUDO pacman -Sy --noconfirm --needed cronie
  elif command -v apk >/dev/null 2>&1; then
    $SUDO apk add --no-cache dcron
  elif command -v zypper >/dev/null 2>&1; then
    $SUDO zypper --non-interactive install cron
  else
    echo "Unsupported package manager" >&2
    exit 1
  fi
fi

if command -v systemctl >/dev/null 2>&1; then
  $SUDO systemctl enable --now cron 2>/dev/null || $SUDO systemctl enable --now crond 2>/dev/null || true
elif command -v rc-service >/dev/null 2>&1; then
  $SUDO rc-update add dcron default 2>/dev/null || true
  $SUDO rc-service dcron start 2>/dev/null || true
elif command -v service >/dev/null 2>&1; then
  $SUDO service cron start 2>/dev/null || $SUDO service crond start 2>/dev/null || true
fi

command -v crontab >/dev/null 2>&1

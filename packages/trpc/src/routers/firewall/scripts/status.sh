export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi

if ! command -v ufw >/dev/null 2>&1; then
  echo "INSTALLED=0"
  exit 0
fi

echo "INSTALLED=1"
echo "---UFW_VERBOSE---"
$SUDO ufw status verbose 2>&1 || true
echo "---UFW_NUMBERED---"
$SUDO ufw status numbered 2>&1 || true

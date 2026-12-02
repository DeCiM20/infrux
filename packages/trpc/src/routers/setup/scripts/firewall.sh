set -e
SSH_PORT="${1:-22}"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
export DEBIAN_FRONTEND=noninteractive

echo "Installing UFW..."
$SUDO apt-get update -y
$SUDO apt-get install -y ufw

echo "Configuring firewall rules (SSH: $SSH_PORT, HTTP: 80, HTTPS: 443)..."
$SUDO ufw default deny incoming
$SUDO ufw default allow outgoing
$SUDO ufw allow "$SSH_PORT"
$SUDO ufw allow 80
$SUDO ufw allow 443

echo "Enabling UFW..."
$SUDO ufw --force enable
$SUDO ufw status verbose
echo "Firewall setup complete."

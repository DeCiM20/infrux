APPS_DIR="${1:-/srv/apps}"
export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
DOCKER="docker"
if command -v docker >/dev/null 2>&1 && ! docker info >/dev/null 2>&1 && [ -n "$SUDO" ]; then
  DOCKER="$SUDO docker"
fi

docker_installed=false
docker_version=""
if command -v docker >/dev/null 2>&1; then
  docker_installed=true
  docker_version=$(docker --version 2>/dev/null | sed 's/"/\\"/g')
fi

essentials_installed=false
if command -v curl >/dev/null 2>&1 && command -v git >/dev/null 2>&1 && command -v jq >/dev/null 2>&1 && command -v envsubst >/dev/null 2>&1; then
  essentials_installed=true
fi

ufw_installed=false
ufw_active=false
if command -v ufw >/dev/null 2>&1; then
  ufw_installed=true
  if $SUDO ufw status 2>/dev/null | grep -qi "Status: active" || \
     systemctl is-active --quiet ufw 2>/dev/null || \
     grep -qi "^ENABLED=yes" /etc/ufw/ufw.conf 2>/dev/null; then
    ufw_active=true
  fi
fi

apps_dir_exists=false
if [ -d "$APPS_DIR" ]; then
  apps_dir_exists=true
fi

traefik_running=false
if command -v docker >/dev/null 2>&1; then
  if $DOCKER ps --format '{{.Names}}' 2>/dev/null | grep -qx "traefik"; then
    traefik_running=true
  fi
fi

printf '{"dockerInstalled":%s,"dockerVersion":"%s","essentialsInstalled":%s,"ufwInstalled":%s,"ufwActive":%s,"appsDirExists":%s,"traefikRunning":%s}\n' \
  "$docker_installed" "$docker_version" "$essentials_installed" "$ufw_installed" "$ufw_active" "$apps_dir_exists" "$traefik_running"

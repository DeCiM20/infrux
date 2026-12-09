set -e
APPS_DIR="${1:-/srv/apps}"
ACME_EMAIL="$2"
TRAEFIK_DIR="$APPS_DIR/traefik"
export PATH="$PATH:/usr/local/sbin:/usr/local/bin:/usr/sbin:/sbin"
SUDO=""
if [ "$(id -u)" -ne 0 ]; then SUDO="sudo -n"; fi
DOCKER="docker"
if ! docker info >/dev/null 2>&1 && [ -n "$SUDO" ]; then
  DOCKER="$SUDO docker"
fi

if [ -z "$ACME_EMAIL" ]; then
  echo "Error: ACME email is required." >&2
  exit 1
fi

for net in web internal; do
  if ! $DOCKER network ls --format '{{.Name}}' | grep -qx "$net"; then
    echo "Creating docker network: $net..."
    $DOCKER network create "$net"
  else
    echo "Docker network '$net' already exists."
  fi
done

mkdir -p "$TRAEFIK_DIR/config"

cat > "$TRAEFIK_DIR/config/traefik.yml" <<EOF
api:
  dashboard: true

entryPoints:
  web:
    address: ":80"
  websecure:
    address: ":443"

providers:
  docker:
    exposedByDefault: false

certificatesResolvers:
  letsencrypt:
    acme:
      email: $ACME_EMAIL
      storage: /letsencrypt/acme.json
      httpChallenge:
        entryPoint: web
EOF

touch "$TRAEFIK_DIR/config/acme.json"
chmod 600 "$TRAEFIK_DIR/config/acme.json"

cat > "$TRAEFIK_DIR/docker-compose.yml" <<EOF
services:
  traefik:
    image: traefik:v3.6.14
    container_name: traefik
    restart: always
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - "/var/run/docker.sock:/var/run/docker.sock:ro"
      - "./config/traefik.yml:/etc/traefik/traefik.yml:ro"
      - "./config/acme.json:/letsencrypt/acme.json"
    networks:
      - web

networks:
  web:
    external: true
EOF

echo "Allowing HTTP (80) and HTTPS (443) in UFW..."
$SUDO ufw allow 80/tcp comment "HTTP"
$SUDO ufw allow 443/tcp comment "HTTPS"

cd "$TRAEFIK_DIR"
$DOCKER compose up -d
echo "Traefik is up and running."

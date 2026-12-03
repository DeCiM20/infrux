cat "${DOCKER_CONFIG:-$HOME/.docker}/config.json" 2>/dev/null || echo "{}"

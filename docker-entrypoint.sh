#!/bin/sh
set -eu

mkdir -p /app/data/redis

redis-server --daemonize yes --bind 127.0.0.1 --port 6379 --dir /app/data/redis --appendonly yes

i=0
until redis-cli -h 127.0.0.1 -p 6379 ping >/dev/null 2>&1; do
  i=$((i + 1))
  if [ "$i" -ge 30 ]; then
    echo "Redis failed to start within 30s" >&2
    exit 1
  fi
  sleep 1
done

exec "$@"

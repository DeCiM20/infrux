set -eu
docker login "$1" -u "$2" --password-stdin

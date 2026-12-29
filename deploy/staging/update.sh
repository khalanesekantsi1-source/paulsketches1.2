#!/bin/bash
# Runs on the staging server every two minutes (paulssketches-staging.timer). Starts the newest image GitHub has built,
# and goes back to the one before if it doesn't come up healthy. Touches nothing but this site.
set -euo pipefail
cd "${DIR:-/opt/paulssketches-staging}"
SOURCE="${SOURCE:-ghcr.io/khalanesekantsi1-source/paulssketches:staging}"
APP="${APP:-paulssketches}"

id() { docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true; }
start() { docker compose up -d --wait --wait-timeout 120 web; }

docker pull --quiet "$SOURCE" >/dev/null
new="$(id "$SOURCE")"
# Each image is tried once, so a broken one isn't started over and over.
[ "$new" != "$(cat last-tried 2>/dev/null || true)" ] || exit 0
echo "$new" > last-tried

old="$(id "$APP:staging")"
oldest="$(id "$APP:previous")"
[ "$new" != "$old" ] || exit 0
docker tag "$SOURCE" "$APP:staging"
if start; then
  [ -z "$old" ] || docker tag "$old" "$APP:previous"
  [ -z "$oldest" ] || [ "$oldest" = "$old" ] || [ "$oldest" = "$new" ] || docker image rm "$oldest" >/dev/null 2>&1 || true
  echo "Now running $new"
else
  echo "$new did not start properly" >&2
  [ -z "$old" ] || { docker tag "$old" "$APP:staging"; start; echo "Went back to $old" >&2; }
  exit 1
fi

#!/bin/bash
# Runs on the server every two minutes, once for each site (paulssketches@main.timer and paulssketches@staging.timer).
# Starts the newest image GitHub has built, and goes back to the one before if it doesn't come up healthy. Touches
# nothing but that site.
#   update.sh main|staging
set -euo pipefail
SITE="${1:?main or staging}"
cd "${DIR:-/opt/paulssketches}"
SOURCE="${SOURCE:-ghcr.io/khalanesekantsi1-source/paulssketches}:$SITE"
APP="${APP:-paulssketches}"

id() { docker image inspect --format '{{.Id}}' "$1" 2>/dev/null || true; }
start() { docker compose up -d --no-deps --wait --wait-timeout 120 "$SITE"; }

docker pull --quiet "$SOURCE" >/dev/null
new="$(id "$SOURCE")"
# Each image is tried once, so a broken one isn't started over and over.
[ "$new" != "$(cat "last-tried-$SITE" 2>/dev/null || true)" ] || exit 0
echo "$new" > "last-tried-$SITE"

old="$(id "$APP:$SITE")"
oldest="$(id "$APP:$SITE-previous")"
[ "$new" != "$old" ] || exit 0
docker tag "$SOURCE" "$APP:$SITE"
if start; then
  [ -z "$old" ] || docker tag "$old" "$APP:$SITE-previous"
  [ -z "$oldest" ] || [ "$oldest" = "$old" ] || [ "$oldest" = "$new" ] || docker image rm "$oldest" >/dev/null 2>&1 || true
  echo "Now running $new"
else
  echo "$new did not start properly" >&2
  [ -z "$old" ] || { docker tag "$old" "$APP:$SITE"; start; echo "Went back to $old" >&2; }
  exit 1
fi

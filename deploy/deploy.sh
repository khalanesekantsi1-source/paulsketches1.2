#!/bin/bash
# Builds the site here and starts it on our server, for when GitHub can't. The next push replaces it.
#   SERVER=user@server deploy/deploy.sh main|staging
# Needs Docker running, .env.local, and the server set up (see the README).
set -euo pipefail
cd "$(dirname "$0")/.."
: "${SERVER:?Set SERVER to user@server}"
case "${1:-}" in
  main) export SITE_URL=https://paulsketches.dartcloud.tech STAGING= ;;
  staging) export SITE_URL=https://staging.paulsketches.dartcloud.tech STAGING=1 ;;
  *) echo "main or staging?" >&2; exit 1 ;;
esac

set -a
. <(tr -d '\r' < .env.local | grep '^NEXT_PUBLIC_SUPABASE_')
set +a

docker build -t "paulssketches:$1" \
  --build-arg NEXT_PUBLIC_SUPABASE_URL \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --build-arg SITE_URL \
  --build-arg STAGING .

# The image that was running stays on as :$1-previous, to go back to.
ssh "$SERVER" "docker tag paulssketches:$1 paulssketches:$1-previous 2>/dev/null || true"
docker save "paulssketches:$1" | gzip -1 | ssh "$SERVER" "gunzip | docker load"
ssh "$SERVER" "cd /opt/paulssketches && docker compose up -d --no-deps --wait --wait-timeout 120 $1 && docker compose ps"

#!/bin/bash
# Builds the site here and starts it on the staging server.
#   STAGING_SSH=user@server deploy/staging/deploy.sh
# Needs Docker running, .env.local, and tunnel.env already on the server.
set -euo pipefail
cd "$(dirname "$0")/../.."
: "${STAGING_SSH:?Set STAGING_SSH to user@server}"
DIR=/opt/paulssketches-staging

set -a
. <(tr -d '\r' < .env.local | grep '^NEXT_PUBLIC_SUPABASE_')
set +a

docker build -t paulssketches:staging \
  --build-arg NEXT_PUBLIC_SUPABASE_URL \
  --build-arg NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY \
  --build-arg SITE_URL=https://paulssketches.dartcloud.tech \
  --build-arg STAGING=1 .

ssh "$STAGING_SSH" "mkdir -p $DIR && cat > $DIR/compose.yaml" < deploy/staging/compose.yaml
# The image that was running stays on as :previous, to go back to.
ssh "$STAGING_SSH" "docker tag paulssketches:staging paulssketches:previous 2>/dev/null || true"
docker save paulssketches:staging | gzip -1 | ssh "$STAGING_SSH" "gunzip | docker load"
ssh "$STAGING_SSH" "cd $DIR && docker compose up -d --wait --wait-timeout 120 && docker compose ps"

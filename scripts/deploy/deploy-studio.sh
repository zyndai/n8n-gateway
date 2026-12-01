#!/usr/bin/env bash
# Runs ON THE SERVER (invoked by .github/workflows/studio-deploy.yml, or by hand): updates ONLY Zynd Studio.
# The Gateway, n8n and Postgres are not touched. deploy.sh does the same Studio step as part of a full deploy.
# Needs $APP_DIR/studio.env. The SQLite file lives in the zynd-studio-data volume, so it survives every deploy.
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/zynd-n8n-gateway}"
REF="${1:-origin/main}"
NAME=zynd-studio
PORT="${STUDIO_PORT:-3100}"
NET=zynd-n8n-net

[ -f "$APP_DIR/studio.env" ] || { echo "!! $APP_DIR/studio.env not found" >&2; exit 1; }
cd "$APP_DIR/src"
git fetch --quiet origin
git reset --hard "$REF"
SHA=$(git rev-parse --short HEAD)
echo "==> deploying studio $SHA"

docker build --target studio -t "$NAME:$SHA" .
PREV=$(docker inspect -f '{{.Config.Image}}' "$NAME" 2>/dev/null || true)
docker network inspect "$NET" >/dev/null 2>&1 || docker network create "$NET" >/dev/null

run() {
  docker rm -f "$NAME" >/dev/null 2>&1 || true
  docker run -d --name "$NAME" --restart unless-stopped --network "$NET" \
    --env-file "$APP_DIR/studio.env" -p "127.0.0.1:$PORT:3100" --memory 512m \
    -v zynd-studio-data:/data -e STUDIO_DB_PATH=/data/studio.db "$1" >/dev/null
}
run "$NAME:$SHA"
for i in $(seq 1 30); do
  if curl -fsS "http://127.0.0.1:$PORT/api/health" >/dev/null 2>&1; then
    echo "==> studio healthy ($SHA)"
    docker image prune -f --filter "until=72h" >/dev/null || true
    exit 0
  fi
  sleep 2
done
echo "!! studio health check failed; logs:" >&2
docker logs --tail 40 "$NAME" >&2 || true
if [ -n "$PREV" ]; then echo "!! rolling back to $PREV" >&2; run "$PREV" || true; fi
exit 1

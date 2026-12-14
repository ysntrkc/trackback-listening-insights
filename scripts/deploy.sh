#!/bin/sh
# Runs on the production server, after git pull, when the Deploy workflow connects.
# Server config lives on the server: backend/.env, frontend/.env (VITE_BACKEND_URL=/api),
# nginx site and the spotify-backend systemd unit.
set -e
cd "$(dirname "$0")/.."
backend/.venv/bin/pip install -q -r backend/requirements.txt
cd frontend
npm ci --no-audit --no-fund
npm run build
rsync -a --delete dist/ /var/www/spotify/
sudo systemctl restart spotify-backend
# The 1 GB server can take several seconds to start the backend, more right after a build
for i in 1 2 3 4 5 6 7 8 9 10; do
  sleep 2
  if curl -fsS -o /dev/null http://127.0.0.1:8000/ 2>/dev/null; then
    echo "Deployed: backend is up"
    exit 0
  fi
done
echo "Backend did not answer within 20 seconds" >&2
exit 1

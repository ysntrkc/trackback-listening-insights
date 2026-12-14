#!/bin/sh
# Deploy origin/main to the production server (ssh alias "ubuntu-server").
# Server config lives on the server: backend/.env, frontend/.env (VITE_BACKEND_URL=/api),
# nginx site and the spotify-backend systemd unit.
set -e
ssh ubuntu-server 'set -e
cd ~/workspace/spotify-stats-tracker
git pull --ff-only
backend/.venv/bin/pip install -q -r backend/requirements.txt
cd frontend
npm ci --no-audit --no-fund
npm run build
rsync -a --delete dist/ /var/www/spotify/
sudo systemctl restart spotify-backend
sleep 2
curl -fsS -o /dev/null http://127.0.0.1:8000/ && echo "Deployed: backend is up"'

#!/usr/bin/env bash
# Sync source, never synchronize or delete deployment secrets.
set -euo pipefail
: "${VPS_HOST:?Set VPS_HOST to a configured SSH user@host}"
: "${VPS_DIR:?Set VPS_DIR to an absolute directory on the destination}"
[[ "$VPS_DIR" =~ ^/[a-zA-Z0-9_/-]+$ && "$VPS_DIR" != "/" && "$VPS_DIR" != */ ]] || { echo "Invalid VPS_DIR" >&2; exit 1; }
[[ "$VPS_HOST" =~ ^[a-zA-Z0-9._-]+@[a-zA-Z0-9.-]+$ ]] || { echo "Invalid VPS_HOST" >&2; exit 1; }
LOCAL_DIR="$(cd "$(dirname "$0")" && pwd)"
ssh "$VPS_HOST" "mkdir -p '$VPS_DIR'"
rsync -az --exclude '.git' --exclude 'node_modules' --exclude 'dist' --exclude '.env*' --exclude '*.key' --exclude '*.pem' --exclude 'credentials*.json' --exclude 'service-account*.json' --exclude 'backup' --exclude 'scratch' --exclude 'uploads' "$LOCAL_DIR/" "$VPS_HOST:$VPS_DIR/"
ssh "$VPS_HOST" "cd '$VPS_DIR' && test -f .env && docker compose up -d --build"

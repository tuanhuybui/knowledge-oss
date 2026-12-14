#!/usr/bin/env bash
# Export reviewed tracked files only; no source history, production credentials or untracked files.
set -euo pipefail
if [ "$#" -ne 1 ]; then echo "Usage: bash scripts/prepare-public-release.sh ../knowledge-oss-clean" >&2; exit 2; fi
for tool in git tar node npm gitleaks; do
  command -v "$tool" >/dev/null || { echo "Missing required tool: $tool" >&2; exit 2; }
done
[ "$(node -p 'process.versions.node.split(".")[0]')" = "22" ] || { echo "Use Node.js 22." >&2; exit 2; }
root="$(git rev-parse --show-toplevel)"
ref="$(git rev-parse HEAD)"
if [ -e "$1" ]; then echo "Destination must not already exist." >&2; exit 2; fi
mkdir -- "$1"
dest="$(cd -- "$1" && pwd -P)"
case "$dest/" in "$root/"*) echo "Destination must be outside source checkout." >&2; exit 2;; esac
git -C "$root" archive "$ref" | tar -xf - -C "$dest"
cd "$dest"
# Gitleaks must succeed before installing dependencies or initializing Git.
gitleaks dir --redact .
npm ci
npm ci --prefix backend
npm ci --prefix frontend
npm run lint --prefix backend
npm run lint --prefix frontend
npm run build
npm test --prefix backend
npm audit --audit-level=high
npm audit --prefix backend --audit-level=high
npm audit --prefix frontend --audit-level=high
# Commit exactly the originally tracked snapshot, not generated build files.
git init -b main
git -C "$root" ls-tree -r --name-only -z "$ref" | git --literal-pathspecs add --pathspec-from-file=- --pathspec-file-nul
git diff --cached --check
git commit -m "Initial Knowledge community release"
gitleaks git --redact .
echo "Local clean snapshot prepared at: $dest"
echo "No remote changes were made. Complete DB/access tests and rights review before publishing."

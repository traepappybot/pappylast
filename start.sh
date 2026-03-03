#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")"
cd backend
npm install
npm run build
node dist/simpleBot.js

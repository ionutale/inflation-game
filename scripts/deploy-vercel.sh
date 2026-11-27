#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$0")/.."

# Inflation Game is a client-only SPA built by @sveltejs/adapter-static.
# Deploy the build as a Vercel prebuilt static output with a 200.html fallback,
# which is the same shape as the other games in this playground.
pnpm build

rm -rf .vercel/output
mkdir -p .vercel/output/static
cp -R build/. .vercel/output/static/

cat > .vercel/output/config.json <<'JSON'
{
  "version": 3,
  "routes": [
    { "handle": "filesystem" },
    { "src": "/.*", "dest": "/200.html" }
  ]
}
JSON

vercel deploy --prebuilt --prod --yes "$@"

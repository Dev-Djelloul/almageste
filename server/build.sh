#!/bin/sh
# Assemble le relais Véga (avec le SDK Anthropic) en un seul fichier pour Cloudflare Pages :
# Pages n'a ainsi aucun paquet à installer. À relancer après toute modification de server/vega.js.
# Usage : sh server/build.sh   (nécessite npm install dans server/ et esbuild, fourni avec wrangler)
set -e
cd "$(dirname "$0")"
[ -d node_modules ] || npm install
ESBUILD="${ESBUILD:-esbuild}"
"$ESBUILD" vega.js --bundle --format=esm --platform=browser --conditions=workerd,worker,browser --target=es2022 --legal-comments=none --outfile=../functions/api/vega.js

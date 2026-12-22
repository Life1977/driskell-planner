#!/bin/sh
# Usage: ./build.sh https://your-host/path   (writes dist/, ready to host, and dist/manifest.xml to install)
set -e
cd "$(dirname "$0")"
BASE="${1:?Give the web address the files will be served from}"
rm -rf dist && mkdir dist
npx esbuild src/app.jsx --bundle --minify --define:process.env.NODE_ENV='"production"' --outfile=dist/planner.js --log-level=warning
npx esbuild src/taskpane.js --bundle --minify --outfile=dist/taskpane.js --log-level=warning
cp static/*.html static/*.png dist/
sed "s#__BASE__#${BASE%/}#g" manifest.template.xml > dist/manifest.xml

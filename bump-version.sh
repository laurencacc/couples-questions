#!/bin/sh
# Run this after changing any app file, before you push:
#   sh bump-version.sh
# It bumps the ?v=N on every file link, so phones and browsers
# download the new version right away instead of a saved old copy.
set -e
cd "$(dirname "$0")"
OLD=$(grep -o 'app.js?v=[0-9]*' index.html | grep -o '[0-9]*$')
NEW=$((OLD + 1))
sed -i.bak "s/?v=$OLD\"/?v=$NEW\"/g" index.html js/app.js js/backend.js
rm -f index.html.bak js/app.js.bak js/backend.js.bak
echo "Version $OLD -> $NEW"

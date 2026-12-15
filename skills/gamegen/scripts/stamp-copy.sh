#!/usr/bin/env bash
# Makes a copy of the game folder stamped the way the site's deploy stamps it
# (templates/web/pages.yml), so the offline, update and install checks test
# what players will get. A local, unstamped sw.js only caches as it goes, so
# going offline there fails in any area not yet visited.
#
#   stamp-copy.sh <game folder> <copy folder>
#
# Then serve the copy (serve.py <port> <copy folder>) and open it with ?sw=1.
# Run it again after each change: the copy doesn't follow the game folder.
set -eu
src="${1:?usage: stamp-copy.sh <game folder> <copy folder>}"
out="${2:?usage: stamp-copy.sh <game folder> <copy folder>}"
[ -f "$src/sw.js" ] || { echo "no sw.js in $src"; exit 1; }
rm -rf "$out"; mkdir -p "$out"; cp -R "$src/." "$out/"
cd "$out"
command -v sha256sum >/dev/null || sha256sum() { shasum -a 256 "$@"; }   # macOS
# The same stamp as pages.yml (a test keeps the two lines identical).
files=$(find . -type f ! -name sw.js ! -name robots.txt ! -name sitemap.xml | sed 's|^\./||' | sort | while IFS= read -r f; do printf '"%s":"%s"\n' "$f" "$(sha256sum "$f" | cut -c1-16)"; done | paste -sd, -)
built=$(date -u +%Y-%m-%dT%H:%M:%SZ)
sed -i.bak "s|'__BUILD__'|'local-$(date +%s)'|; s|'__BUILT__'|'$built'|; s|/\*__FILES__\*/|$files|" sw.js && rm -f sw.js.bak
if grep -q -e __BUILD__ -e __BUILT__ -e __FILES__ sw.js; then echo "sw.js wasn't stamped"; exit 1; fi
node --check sw.js
echo "stamped copy: $out"

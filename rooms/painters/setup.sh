# setup.sh LAB REPO : copies the painters to where their own paths work. LAB: an empty folder outside the repository; REPO: the Loudbox folder they write rooms/ files into
set -e; L=$(realpath -m "$1"); R=$(realpath "$2"); H=$(cd "$(dirname "$0")" && pwd); [ -n "$1" ] && [ -f "$R/rooms.js" ] || { echo "bash setup.sh LAB REPO"; exit 1; }
[ -z "$(ls -A "$L" 2>/dev/null)" ] || { echo "$L is not empty"; exit 1; }; mkdir -p "$L/out"
for p in airship:as alley:al arena:ar casino:ca common:common deepsea:ds deepsea:ds2 dojo:dj forge:fg haunt:hh hoard:dh meadow:mw nightradio:nr northern:nl pond:pd sill:bl smithy:sm stardeck:sd storm:st streamroom:gr tomb:tb truck:cb; do cp -r "$H/${p%%:*}" "$L/${p##*:}"; mkdir -p "$L/${p##*:}/r" "$L/${p##*:}/out" "$L/${p##*:}/font"; done
find "$L" -type f \( -name '*.py' -o -name '*.sh' -o -name '*.js' \) -exec sed -i "s#/home/user/lab#$L#g; s#/home/claude/loudbox#$R#g" {} +
echo "ready in $L"

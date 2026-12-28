cd /home/user/lab; python3 al/make_src.py && python3 al/build.py && node --check /home/claude/loudbox/rooms/alley.js || exit 1
T="store.sort='title';\$('sort').value='title';renderView();$4"
CUR=${CUR:-7} EV="$T" timeout 100 node room.js alley out/$1.jpg ${2:-1600} ${3:-900} 300 ${F:-40} "$5" 2>&1 | head -${LN:-5} | cut -c1-700

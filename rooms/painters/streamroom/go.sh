cd /home/user/lab; python3 gr/make2.py && node --check /home/claude/loudbox/rooms/streamroom.js || exit 1
T="store.sort='title';\$('sort').value='title';renderView();setInterval(()=>{const r=window.Rooms&&Rooms.now&&Rooms.now.room;if(r&&!window.LOOSE)r.steady=true},10);$4"
CUR=${CUR:-7} EV="$T" timeout 100 node room.js streamroom out/$1.jpg ${2:-1600} ${3:-900} 300 ${F:-40} "$5" 2>&1 | head -${LN:-5} | cut -c1-700

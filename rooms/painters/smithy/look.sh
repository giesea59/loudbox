# look.sh out frame ["code before"] ['{"frame":"code"}'] : pictures of the room
cd /home/user/lab; S0="store.sort='title';\$('sort').value='title';renderView();startWith(shown,shown[7]);"
CUR=${CUR-7} EV="$S0" EV2="load(tracks.find(t=>t.i===shown[7]),false);window.RM=Rooms.now.room;$3;0" ON="$4" AT_=$2 timeout ${LIM:-110} node film.js forge out/$1.jpg ${W:-1280} ${H:-720} ${N:-300} ${F:-2} 2>&1 | tail -4 | cut -c1-1500

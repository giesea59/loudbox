# clip.sh name "code before" frames [{"frame":"code"}] : one scene, picture by picture (30 a second)
cd /home/user/lab; mkdir -p out/cl; rm -f out/cl/$1-*.jpg
S0="store.sort='title';\$('sort').value='title';renderView();startWith(shown,shown[7]);"
CUR=7 EV="$S0" EV2="const L=Rooms.now.room.ride();window.L_=L;const pre=(n,o)=>{for(let i=0;i<60*n;i++)L.step(1/60,o)};$2;load(tracks.find(t=>t.i===shown[7]),false);" ON="$4" AT_=$(seq -s, 1 $3) node film.js storm out/cl/$1.jpg ${W:-1280} ${H:-720} 300 2 2>&1 | tail -1 | cut -c1-300 > out/cl/$1.log

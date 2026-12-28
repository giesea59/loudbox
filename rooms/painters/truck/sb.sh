cd /home/user/lab/cb; T='Rooms.now.room.hit(540,637).roll(1)'
bash clip.sh B "L.reset(5);pre(27,{gap:480,speed:29,wreck:true,rain:.5,lift:false})" 105 "{\"20\":\"$T\",\"27\":\"$T\",\"33\":\"$T\",\"38\":\"$T\"}"
echo ok > ../out/cl/okB

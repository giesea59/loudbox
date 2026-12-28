cd /home/user/lab/cb; NEAR="Rooms.now.room.hit(391,380).go();"
bash clip.sh A "$NEAR L.reset(2);pre(7.9,{gap:245,speed:32,wreck:true,rain:.6,lift:false})" 130 &
bash clip.sh C "L.reset(5);pre(20,{gap:60,speed:29,wreck:true,rain:.5,lift:false});" 160 '{"12":"L_.lift()"}' &
bash clip.sh B "L.reset(5);pre(27,{gap:480,speed:29,wreck:true,rain:.5,lift:false})" 105 '{"20":"Rooms.now.room.hit(507,640).roll(1)","27":"Rooms.now.room.hit(507,640).roll(1)","33":"Rooms.now.room.hit(507,640).roll(1)","38":"Rooms.now.room.hit(507,640).roll(1)"}' &
wait
bash clip.sh D "L.reset(5);pre(20,{gap:60,speed:29,wreck:true,rain:.5,lift:false});L.lift();pre(4.95,{gap:60,speed:29,wreck:true,rain:.5,lift:true});" 200 &
bash clip.sh E "$NEAR L.reset(8);pre(31.4,{gap:245,speed:32,wreck:true,rain:.6,lift:false})" 130 '{"62":"L_.st.crash={t:0,v:24,a:\"pole\"};L_.st.pv+=5.5;L_.st.hv-=3;L_.st.rv+=2"}' &
wait; echo ok > ../out/cl/ok

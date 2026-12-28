export P_steps_=460 P_front=0
P_D=4.1 P_mode=0 node shade.js pano.frag 9216 2304 r/far.f32 256
P_D=1.75 P_mode=0 node shade.js pano.frag 6144 1536 r/near.f32 256
for m in 1 2 3; do P_D=4.1 P_mode=$m node shade.js pano.frag 2048 512 r/fl$m.f32 256; done
echo done > r/pano.ok

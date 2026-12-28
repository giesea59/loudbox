cd /home/user/lab; while pgrep -f "alley.py static" >/dev/null; do sleep 2; done; ls -la al/out/static.exr
for m in "s0 20 2240" "s1 20 2240" "s2 20 2240" "s3 20 2240" "floor 16 1920" "col 24 1920"; do python3 -W ignore al/alley.py $m 2>&1 | grep "shot\|rror"; done
echo ALLDONE

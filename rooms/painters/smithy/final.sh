cd /home/user/lab/sm; q(){ python3 smithy.py "$@" > f/log-$1-$2 2>&1; }
q probe hall 48 256 f/probe-hall.exr; q probe fire 48 256 f/probe-fire.exr
q near depth 1 1300 f/near-depth.exr; q far depth 1 1300 f/far-depth.exr
q near fire 64 3000 f/near-fire.exr; q near hall 64 3000 f/near-hall.exr; q far hall 44 2200 f/far-hall.exr; q near iron 48 3000 f/near-iron.exr; q near pour 32 2000 f/near-pour.exr; q far pour 32 1600 f/far-pour.exr; echo ok > f/ok

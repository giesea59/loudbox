cd /home/user/lab
python3 -W ignore ar/show.py all 40 2560 bg st | grep "shot\|rror"
python3 -W ignore ar/show.py all 26 2560 row0 row1 row2 row3 row4 row5 | grep "shot\|rror"
python3 -W ignore ar/show.py col 24 1280 | grep "shot\|rror"
echo ALLDONE

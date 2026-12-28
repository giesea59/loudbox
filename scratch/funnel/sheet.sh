#!/bin/sh
# sheet.sh out cols width pics... : several pictures on one sheet, only for looking
out=$1; cols=$2; w=$3; shift 3; n=$#; in=""; f=""; i=0; for p in "$@"; do in="$in -i $p"; f="$f[$i:v]scale=$w:-2[s$i];"; i=$((i+1)); done; l=""; i=0; while [ $i -lt $n ]; do x=""; c=$((i%cols)); r=$((i/cols)); k=0; while [ $k -lt $c ]; do x="${x}+w0"; k=$((k+1)); done; y=""; k=0; while [ $k -lt $r ]; do y="${y}+h0"; k=$((k+1)); done; l="$l|${x#+}_${y#+}"; i=$((i+1)); done; l=$(echo "${l#|}" | sed 's/^_/0_/; s/|_/|0_/g; s/_|/_0|/g; s/_$/_0/'); s=""; i=0; while [ $i -lt $n ]; do s="$s[s$i]"; i=$((i+1)); done
"C:/Users/giese/Downloads/ytdlp-tools/ffmpeg.exe" -hide_banner -loglevel error -y $in -filter_complex "$f${s}xstack=inputs=$n:layout=$l:fill=black" -frames:v 1 -q:v 3 $out

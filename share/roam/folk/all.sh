# all.sh name name ...   makes people, two at a time (about two minutes each)
printf "%s\n" "$@" | xargs -P 2 -I{} python cast.py make {}

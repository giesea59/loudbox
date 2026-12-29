# STREET=1 bash trace.sh [samples] [passes]: works out all the light of the street (without STREET=1: of the lane) and writes it for the app. It can be cut off at any time and started again: every finished pass is kept.
# BLENDER names Blender's program; without it python must know bpy. T: how many threads it may take
cd "$(dirname "$0")"; b() { if [ -n "$BLENDER" ]; then nice -n 10 "$BLENDER" -b -noaudio --factory-startup -t "${T:-12}" -P "$1" -- "${@:2}"; else python "$@"; fi; }
b bake.py light "${1:-8}" "${2:-4}" && b bake.py where && b bake.py round 32 && b clean.py && python export.py geo light round && node lines.js $([ -n "$STREET" ] && echo street.bin || echo lane.bin) && node less.js && node squeeze.js
[ -z "$STREET" ] || { node squeeze.js plain street-folk.bin && python people/relight.py && node squeeze.js street-folk.bin; }   # the people of the street stand in it too

# all steps, about two minutes: sh make.sh   (numpy, Pillow, Blender 5)
cd "$(dirname "$0")" && python sculpt.py && "${BLENDER:-/c/Program Files/Blender Foundation/Blender 5.3/blender.exe}" -b -t 8 -P cut.py | grep "^l[0-9]\|island" && python paint.py && python pack.py ../../../games 45

for f in "$@"; do python3 -c "
from PIL import Image;Image.open('$f.ppm').save('$f.jpg',quality=92)"; rm $f.ppm; done

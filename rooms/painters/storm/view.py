import sys,numpy as np; sys.path.insert(0,'/home/user/lab/fg'); from see import tone
from PIL import Image
f,W,H,o=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; e=float(sys.argv[5]) if len(sys.argv)>5 else 1.
a=np.fromfile(f,np.float32).reshape(H,W,4); Image.fromarray(tone(a[...,:3],e)).save(o,quality=93)

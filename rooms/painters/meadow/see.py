# see.py out.jpg a.exr [b.exr ...]  lays the pictures over each other and shows them as the room would
import sys,numpy as np,bpy
from PIL import Image
def rd(p):
    i=bpy.data.images.load(p); a=np.empty(len(i.pixels),np.float32); i.pixels.foreach_get(a); return a.reshape(i.size[1],i.size[0],4)[::-1]
o=None
for p in sys.argv[2:]:
    a=rd(p)
    if o is None: o=a.copy()
    else:
        if a.shape!=o.shape: a=np.stack([np.asarray(Image.fromarray(a[...,k]).resize((o.shape[1],o.shape[0]),1)) for k in range(4)],-1)
        o=a+o*(1-a[...,3:4])
x=np.maximum(o[...,:3],0)*1.0; x=(x*(2.51*x+.03))/(x*(2.43*x+.59)+.14); x=np.clip(x,0,1)**(1/2.2); Image.fromarray((x*255).astype(np.uint8)).save(sys.argv[1],quality=92)

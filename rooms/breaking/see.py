import sys,os
import numpy as np
from PIL import Image
def rd(p):
    import bpy; i=bpy.data.images.load(os.path.abspath(p)); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1]
def tone(c,e=1.): c=np.maximum(c*e,0); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return (np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)

import sys,os; os.environ['OPENCV_IO_ENABLE_OPENEXR']='1'
import numpy as np
from PIL import Image
def rd(p):
    import bpy; i=bpy.data.images.load(os.path.abspath(p)); w,h=i.size; a=np.empty(w*h*4,np.float32); i.pixels.foreach_get(a); bpy.data.images.remove(i); return a.reshape(h,w,4)[::-1]
def tone(c,e=1.): c=np.maximum(c*e,0); c=c*(2.51*c+.03)/(c*(2.43*c+.59)+.14); return (np.clip(c,0,1)**(1/2.2)*255).astype(np.uint8)
if __name__=='__main__': a=rd(sys.argv[1]); Image.fromarray(tone(a[...,:3],float(sys.argv[3]) if len(sys.argv)>3 else .8)).save(sys.argv[2],quality=92); print(a.shape)

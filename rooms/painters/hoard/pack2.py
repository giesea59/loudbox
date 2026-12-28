import bpy
import numpy as np,os
from PIL import Image
Image.MAX_IMAGE_PIXELS=None
D='/home/user/lab/dh/r/'; R='/home/claude/loudbox/rooms/hoard'
import subprocess
def rd(n):
    im=bpy.data.images.load(D+n+'.png'); im.colorspace_settings.name='Non-Color'; a=np.empty(len(im.pixels),np.float32); im.pixels.foreach_get(a); a=a.reshape(im.size[1],im.size[0],4)[::-1]; return a[...,:3],a[...,3]
def save(n,im,q): im.save(f'{R}-{n}.webp',quality=q,method=6); print(n,im.size,os.path.getsize(f'{R}-{n}.webp')//1024,'KB',flush=True)
def enc(C): return Image.fromarray((np.vstack([np.clip(c,0,1)**.25 if k<3 else np.clip(c,0,1) for k,c in enumerate(C)])*255+.5).astype('uint8'),'L').convert('RGB')
L=[rd(m) for m in('day','gold','breath')]; un=lambda c,a: c.max(-1)
lin=lambda c:c
C=[lin(un(c,a)) for c,a in L]; print([[round(float(np.percentile(c,p)),4) for p in(50,99,99.9)] for c in C]); save('lit',enc(C+[L[0][1]]),86)
h,_=rd('hue'); a=_; h=h/np.maximum(a[...,None],.05); save('hue',Image.fromarray((np.clip(h,0,1)**.5*255+.5).astype('uint8')),86)
rows=[]
for m in(0,1,2,3):
    fr=[]
    for i in range(8): c,a=rd(f'lid-{("day","gold","breath","day")[m]}-{i}'); fr.append(un(c,a) if m<3 else a)
    rows.append(np.vstack([np.hstack(fr[:4]),np.hstack(fr[4:])]))
save('lid',enc(rows),86)

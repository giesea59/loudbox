import numpy as np,os
from scipy.ndimage import uniform_filter
from PIL import Image,ImageFilter
O='/home/user/lab/pd/out/'; RM='/home/claude/loudbox/rooms/pond-'
def op(n):   # the colour goes on a little under the edge, so that nothing dark or light shows round it
    im=Image.open(O+n+'.png').convert('RGBA'); a=np.asarray(im).astype(float); al=a[...,3:]/255; w=al; c=a[...,:3]*al
    for r in (2,6,16):
        f=lambda x:uniform_filter(x,(2*r+1,2*r+1,0) if False else (2*r+1,2*r+1,1)); cw=f(c); ww=f(w); miss=w<.02; c=np.where(miss,cw,c); w=np.where(miss,ww,w)
    rgb=c/np.maximum(w,1e-4); return Image.fromarray(np.concatenate([rgb,a[...,3:]],2).clip(0,255).astype('uint8'),'RGBA')
def sheet(name,cw,ch,cols,rows,names,q=86):
    s=np.zeros((ch*rows,cw*cols,4),'uint8')
    for i,n in enumerate(names):
        if os.path.exists(O+n+'.png'): y,x=i//cols*ch,i%cols*cw; s[y:y+ch,x:x+cw]=np.asarray(op(n).resize((cw,ch),1))
    Image.fromarray(s,'RGBA').save(RM+name+'.webp',quality=q,method=6,exact=True)
sheet('pads',512,512,4,2,[f'pad{i}' for i in range(8)]); sheet('koi',1024,410,1,6,[f'koi{i}' for i in range(6)],88); sheet('lotus',384,384,4,4,[f'lotus{i:02d}' for i in range(16)]); sheet('bits',256,256,4,2,['key0','key1','key2','pebble','leaf'],90)
for n,s in (('pole',(1024,160)),('trough',(1024,160)),('deck',(3072,384))): sheet(n,*s,1,1,[n])
for n in 'LR':
    if os.path.exists(O+f'rim{n}.png'): sheet('rim-'+n.lower(),1024,2048,1,1,['rim'+n])
Image.open(O+'bed.png').convert('RGB').save(RM+'bed.webp',quality=80,method=6)
print({f[5:]:os.path.getsize(RM[:-5]+f)//1024 for f in os.listdir(RM[:-5]) if f.startswith('pond-')})

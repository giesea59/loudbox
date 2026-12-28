import numpy as np,os
from PIL import Image
from scipy.ndimage import median_filter,gaussian_filter
R='/home/claude/loudbox/rooms/nightradio-'; f=lambda n:np.load(f'/home/user/lab/nr/{n}.npy')
a=f('albedo'); a=np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,1)**(1/2.4)-.055); Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(R+'c.webp',quality=86,method=6)
def dn(x):
    m=median_filter(x,3); return np.where(np.abs(x-m)>.12*m+.002,m,x)
SC=(.7,1.); ch=[]
for k,q in (('l1',0),('l2',0)):
    x=dn(f(k)[:,:,q]); print(k,np.percentile(x[x>0],[25,50,95,99.5]),x.max()); ch.append(np.sqrt(np.clip(x/SC[len(ch)],0,1)))
# (the two lamps share a picture; the room's own light keeps its colours: warm from the front, cold from the window)
sv=lambda n,l:Image.fromarray((l*255+.5).astype('uint8')).save(R+n+'.webp',quality=92,method=6); sv('l',np.stack(ch+[ch[0]*0],2))
r3=np.stack([dn(f('l3')[:,:,c]) for c in range(3)],2); print('l3',[np.percentile(r3[...,c][r3[...,c]>0],[50,95,99.5]) for c in range(3)]); sv('r',np.sqrt(np.clip(r3/.4,0,1)))
print([(n,os.path.getsize(R[:-1]+n)) for n in ('-c.webp','-l.webp','-r.webp','.bin')])

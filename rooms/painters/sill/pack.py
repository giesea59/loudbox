import numpy as np
from PIL import Image
from scipy.ndimage import median_filter
R='/home/claude/loudbox/rooms/'; f=lambda n:np.load(f'/home/user/lab/bl/{n}.npy')
a=f('albedo'); a=np.where(a<=.0031308,a*12.92,1.055*np.clip(a,0,1)**(1/2.4)-.055); Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(R+'rain-sill-c.webp',quality=88,method=6)
def dn(x):   # speckles out: a bright dot that stands alone takes its neighbours' value
    m=median_filter(x,3); return np.where(np.abs(x-m)>.12*m+.002,m,x)
SC=dict(lcand=3.2,lwin=.75,ldial=1.2); ch=[]
for k in ('lcand','lwin','ldial'):
    x=dn(f(k).mean(2)); print(k,np.percentile(x[x>0],[50,95,99.5]),x.max()); ch.append(np.sqrt(np.clip(x/SC[k],0,1)))
l=np.stack(ch,2); Image.fromarray((l*255+.5).astype('uint8')).save(R+'rain-sill-l.webp',quality=92,method=6)
import os; print([(n,os.path.getsize(R+n)) for n in ('rain-sill-c.webp','rain-sill-l.webp','rain-sill.bin')])

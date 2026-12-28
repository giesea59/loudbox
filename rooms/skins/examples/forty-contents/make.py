# ink that didn't take everywhere, rough board, sandpaper: pictures for the matchbox
import numpy as np
from PIL import Image
rng=np.random.default_rng(3)
def blur(a,s):
    f=np.fft.fft2(a); y=np.fft.fftfreq(a.shape[0])[:,None]; x=np.fft.fftfreq(a.shape[1])[None]; return np.real(np.fft.ifft2(f*np.exp(-2*(np.pi*s)**2*(x*x+y*y))))
def nm(a): return (a-a.mean())/a.std()
import os; D=os.path.dirname(os.path.abspath(__file__))+'/'
n=700
# worn ink: white specks and thin places, on black (screen blend)
fine=nm(blur(rng.normal(size=(n,n)),.9)); mid=nm(blur(rng.normal(size=(n,n)),5)); big=nm(blur(rng.normal(size=(n,n)),60))
fib=nm(blur(np.repeat(rng.normal(size=(n,1)),n,1)*0+rng.normal(size=(n,n)),.6))
v=np.clip((fine+mid*.55+big*.45-2.25)*1.5,0,1)*.9
# scuffs
yy,xx=np.mgrid[0:n,0:n]
for i in range(26):
    a=rng.uniform(-.5,.5); x0,y0=rng.uniform(0,n,2); L=rng.uniform(20,130); d=np.abs((xx-x0)*np.sin(a)-(yy-y0)*np.cos(a)); t=(xx-x0)*np.cos(a)+(yy-y0)*np.sin(a); v=np.maximum(v,np.clip(1.1-d,0,1)*((t>0)&(t<L))*np.clip(fine*.5+.45,0,1)*.6)
Image.fromarray((np.clip(v,0,1)*255).astype('uint8')).convert('RGB').save(D+'wear.webp',quality=70)
# board: warm paper with fibres
p=nm(blur(rng.normal(size=(n,n)),.7))*.35+nm(blur(rng.normal(size=(n,n)),2.5))*.4+big*.6
c=np.array([238,221,186])[None,None]+p[...,None]*np.array([3.6,4.2,5.4])
for i in range(140):
    a=rng.uniform(0,3.14); x0,y0=rng.uniform(0,n,2); L=rng.uniform(5,16); d=np.abs((xx-x0)*np.sin(a)-(yy-y0)*np.cos(a)); t=(xx-x0)*np.cos(a)+(yy-y0)*np.sin(a); c-=(np.clip(1-d,0,1)*((t>0)&(t<L)))[...,None]*rng.uniform(8,34)
Image.fromarray(np.clip(c,0,255).astype('uint8')).save(D+'board.webp',quality=78)
# the striker: red phosphorus and glass, printed in a honeycomb of dots, scratched where matches were struck
g=np.full((n,n,3),[74,36,30],float); sx,sy=14,12; r=(((xx+(((yy//sy)%2)*sx/2))%sx)-sx/2)**2+((yy%sy)-sy/2)**2
g+=np.clip((r-22)/14,0,1)[...,None]*np.array([64,34,26]); g+=nm(rng.normal(size=(n,n)))[...,None]*11
for i in range(16):
    x0=rng.uniform(0,n); a=rng.uniform(-.08,.08); d=np.abs(xx-x0-(yy)*a); w=rng.uniform(1.5,5); g+=np.clip(1-d/w,0,1)[...,None]*np.array([96,80,66])*rng.uniform(.3,.9)*np.clip(fine*.4+.6,0,1)[...,None]
Image.fromarray(np.clip(g,0,255).astype('uint8')).save(D+'striker.webp',quality=74)

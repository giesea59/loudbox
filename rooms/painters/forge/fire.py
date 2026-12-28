# a sheet of fire, worked out as air and heat really move: python3 fire.py   writes r/flames.npy (frames, heat 0..1). It has no left or right end
import numpy as np, time
from scipy.ndimage import map_coordinates, gaussian_filter
NX,NY=768,352; dt=1/48; rg=np.random.default_rng(3); t0=time.time()
kx=np.fft.fftfreq(NX)*2*np.pi; ky=np.fft.fftfreq(NY*2)*2*np.pi; K2=kx[None,:]**2+ky[:,None]**2; K2[0,0]=1
u=np.zeros((NY,NX)); v=np.zeros((NY,NX)); T=np.zeros((NY,NX)); F=np.zeros((NY,NX)); Y,X=np.mgrid[0:NY,0:NX].astype(float)   # y counts up from the coals
def adv(q,bx,by,o=1): return map_coordinates(q,[by,bx],order=o,mode=['nearest','wrap'] if False else 'grid-wrap' if o==1 else 'grid-wrap')
def proj(u,v):   # no air appears or vanishes; the coals are a floor
    U=np.vstack([u,u[::-1]]); W=np.vstack([v,-v[::-1]]); a=np.fft.fft2(U); b=np.fft.fft2(W); d=(kx[None,:]*a+ky[:,None]*b)/K2; return np.real(np.fft.ifft2(a-kx[None,:]*d))[:NY],np.real(np.fft.ifft2(b-ky[:,None]*d))[:NY]
def loopn(n,ph): # smooth noise round the ring, changing in time
    x=np.arange(NX)/NX*2*np.pi; s=np.zeros(NX)
    for k,(f,a,w,p) in enumerate(ph): s+=a*np.sin(f*x+w*n*dt+p)
    return s
P1=[(f,1/f**.25,rg.normal()*4.5,rg.uniform(0,6.3)) for f in range(3,44)]; P2=[(f,1/f**.3,rg.normal()*6,rg.uniform(0,6.3)) for f in range(6,60)]
out=[]; N=48*7
for n in range(N):
    s=loopn(n,P1); s=(s-s.mean())/s.std(); g=loopn(n,P2); g/=g.std(); src=np.clip(.36+.55*s+.40*g,0,1.5)
    for y in range(7): F[y]=np.maximum(F[y],src*(1-y/9)); T[y]=np.maximum(T[y],src*.9*(1-y/9))
    burn=np.minimum(F,dt*(1.0+2.2*T)*F+dt*.10); F-=burn; T+=burn*2.1; T=np.minimum(T,1.6)
    v+=dt*T*620; u+=dt*0; w=(np.roll(v,-1,1)-np.roll(v,1,1))/2-np.gradient(u,axis=0); aw=np.abs(w); gx=(np.roll(aw,-1,1)-np.roll(aw,1,1))/2; gy=np.gradient(aw,axis=0); m=np.hypot(gx,gy)+1e-5; e=dt*5; u+=e*gy/m*w; v-=e*gx/m*w
    u=gaussian_filter(u,.7,mode=['nearest','wrap'])*.985; v=gaussian_filter(v,.7,mode=['nearest','wrap'])*.985; v[-30:]*=np.linspace(1,.6,30)[:,None]; u,v=proj(u,v); v[0]=0
    bx=X-u*dt; by=np.clip(Y-v*dt,0,NY-1); mx=X-u*dt/2; VV=210*(1-np.exp(-Y/14)); my=np.clip(Y-(v+VV)*dt/2,0,NY-1); um=map_coordinates(u,[my,mx],order=1,mode='grid-wrap'); vm=map_coordinates(v,[my,mx],order=1,mode='grid-wrap'); bx=X-um*dt; by=np.clip(Y-(vm+VV)*dt,0,NY-1)
    u,v,T,F=[map_coordinates(q,[by,bx],order=o,mode='grid-wrap') for q,o in((u,1),(v,1),(T,3),(F,1))]; T=np.clip(T,0,2); F=np.clip(F,0,2)
    T-=dt*(1.5*T**4+1.5*T+.85); T=np.clip(T,0,2)
    if n%2==0 and n>=48*2.4: out.append(T[::-1].astype(np.float32).copy())
A=np.array(out); print(A.shape,A.max(),np.percentile(A,[50,90,99]),round(time.time()-t0)); np.save('r/flames.npy',A)

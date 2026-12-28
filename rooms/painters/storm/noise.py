# a block of noise without seams, 128 to a side: r soft hills, g big round cells, b small round cells, a fine hills
import numpy as np
from scipy.spatial import cKDTree
N=128; rg=np.random.default_rng(5)
def perlin(f):
    g=rg.normal(size=(f,f,f,3)); g/=np.linalg.norm(g,axis=-1,keepdims=True); t=np.arange(N)/N*f; i=t.astype(int); w=t-i; s=w*w*w*(w*(w*6-15)+10); o=np.zeros((N,N,N),np.float32)
    for a in (0,1):
        for b in (0,1):
            for c in (0,1):
                G=g[np.ix_((i+a)%f,(i+b)%f,(i+c)%f)]; d=G[...,0]*(w-a)[:,None,None]+G[...,1]*(w-b)[None,:,None]+G[...,2]*(w-c)[None,None,:]
                W=(s if a else 1-s)[:,None,None]*(s if b else 1-s)[None,:,None]*(s if c else 1-s)[None,None,:]; o+=d*W
    return o
def fbm(f,n,ro=.55): return sum(perlin(f*2**k)*ro**k for k in range(n))
def worley(f):
    p=(np.stack(np.meshgrid(*[np.arange(f)]*3,indexing='ij'),-1)+rg.random((f,f,f,3)))/f; p=p.reshape(-1,3); t=cKDTree(p%1,boxsize=1); q=np.stack(np.meshgrid(*[(np.arange(N)+.5)/N]*3,indexing='ij'),-1).reshape(-1,3); d,_=t.query(q,workers=4); return (1-np.clip(d*f/1.1,0,1)).reshape(N,N,N)
def nz(a): lo,hi=np.percentile(a,[.3,99.7]); return np.clip((a-lo)/(hi-lo),0,1)
r=nz(fbm(4,4)); g=nz(worley(5)*.62+worley(10)*.26+worley(20)*.12); b=nz(worley(12)*.6+worley(24)*.28+worley(40)*.12); a=nz(fbm(12,3))
(np.stack([r,g,b,a],-1)*255+.5).astype(np.uint8).tofile('r/noise.bin'); print('ok')

# the smithy's pictures for the page: python3 pack.py (takes the full-size renders where they are done, else the first small ones)
import sys,os,json; sys.path.insert(0,'/home/user/lab/fg'); from see import *
from scipy import ndimage as N
OUT='/home/claude/loudbox/rooms/forge'; rg=np.random.default_rng(1)
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w,h),Image.LANCZOS)) for k in range(a.shape[2])],-1)
def get(n,alt=None):
    if os.path.exists(f'f/{n}.exr') and(os.path.getmtime(f'f/{n}.exr')<__import__('time').time()-3): return rd(f'f/{n}.exr')
    print('  not yet:',n); return None if alt is None else np.load(alt) if alt.endswith('.npy') else rd(alt)
BOX={1:(0.3385,0.6423,0.6781,0.8493),2:(0.6038,0.7769,0.0000,0.3904)}
def patch(a,n): # the parts that were built anew: the rack and the barrel
    for k,(x0,x1,y0,y1) in BOX.items():
        p=f'g/{n}-{k}.exr'
        if not(os.path.exists(p) and os.path.getmtime(p)<__import__('time').time()-3): print('  old part:',n,k); continue
        b=rd(p); H_,W_=b.shape[:2]; assert b.shape==a.shape,(b.shape,a.shape); X0,X1=round(x0*W_)+3,round(x1*W_)-3; Y0,Y1=round((1-y1)*H_)+3,(H_ if y0==0 else round((1-y0)*H_)-3); a[Y0:Y1,X0:X1]=b[Y0:Y1,X0:X1]
    return a
def put(n,rgb,q,al=None,w=None):
    c=np.clip(rgb/4,0,1)**.5
    if al is not None: c=np.concatenate([c,al],-1)
    if w and w<c.shape[1]: c=np.clip(rs(c.astype(np.float32),w,round(w*c.shape[0]/c.shape[1])),0,1)
    m=np.clip(c*255+rg.random(c.shape)*(np.arange(c.shape[2])<3)*.999+(np.arange(c.shape[2])==3)*.5,0,255).astype(np.uint8); kw=dict(exact=True,alpha_quality=95) if al is not None else {}; Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,**kw); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
h=patch(get('near-hall'),'hall'); al=np.clip(h[...,3:4],0,1); solid=al[...,0]>.5
def fill(a,s): i=N.distance_transform_edt(~s,return_distances=False,return_indices=True); return a[i[0],i[1]]
def mend_(m): # chinks in the low wall through which the hall would shine
    H,W=m.shape; y0,y1,x0,x1=[int(v) for v in((.55+.23)/1.46*H,(.665+.23)/1.46*H,(-.52+1.3)/2.6*W,(.315+1.3)/2.6*W)]; m[y0:y1,x0:x1]=True; return m
hole=mend_(solid.copy())&~solid; al[hole]=1
def near(a): s=rs(solid[...,None].astype(np.float32),a.shape[1],a.shape[0])[...,0]>.9; c=np.maximum(a[...,:3],0)/np.maximum(np.clip(a[...,3:4],0,1),.05); c=fill(c,s); hh=rs(hole[...,None].astype(np.float32),a.shape[1],a.shape[0]); return c*(1-.85*np.clip(hh,0,1))
put('near',near(h),94,al)
f=patch(get('near-fire'),'fire'); put('fire',near(f),92)
for n,k in(('iron',.7),('pour',.6)):
    put(n,near(patch(get('near-'+n),n)),82,None,2000)
F=get('far-hall','r/far.npy'); put('hall',np.maximum(F[...,:3],0),94)
a=get('far-pour')
if a is not None: m=a[...,:3].max(-1); H_,W_=m.shape; lab,_n=N.label(m>3.5); ix=np.argmax(np.bincount(lab.ravel())[1:])+1; b_=N.binary_dilation(lab==ix,iterations=9); ys,xs=np.where(b_); print('stream',xs.min()/W_,xs.max()/W_,ys.min()/H_,ys.max()/H_); a=fill(a,~b_); a=np.where(b_[...,None],N.gaussian_filter(a,(6,6,0)),a)
put('hallpour',np.maximum(a[...,:3],0) if a is not None else np.zeros((84,150,3),np.float32),80,None,1400)
for p in('hall','fire'): put('probe-'+p,np.maximum(rd(f'f/probe-{p}.exr')[...,:3],0),92)
def depth(n,w,lim): d=rd(f'f/{n}-depth.exr'); d=patch(d,'depth') if n=='near' else d; z=d[...,0]; ok=(z>.3)&(d[...,3]>.5) if n=='near' else z>.3; q=np.where(ok,1/np.maximum(z,.3),0); q=np.where(mend_(ok.copy())&~ok,fill(q,ok),q) if n=='near' else q; H=round(w*q.shape[0]/q.shape[1]); q=np.asarray(Image.fromarray(q.astype(np.float32)).resize((w,H),Image.NEAREST)); print(n,q.shape,'nearest',1/q.max(),'none',(q==0).mean()); return q
D={}; buf=open('r/things.bin','rb').read(); buf+=b'\0'*(-len(buf)%4)
for n,w in(('near',1300),('far',700)): q=depth(n,w,0); k=float(q.max()); D[n]=dict(at=len(buf),w=q.shape[1],h=q.shape[0],k=round(k,6)); buf+=np.round(q/k*65535).astype('<u2').tobytes(); buf+=b'\0'*(-len(buf)%4)
open(OUT+'-things.bin','wb').write(buf); J=json.load(open('r/json.json')); json.dump(dict(near=J,things=json.load(open('r/things.json')),depth=D),open(OUT+'.json','w'),separators=(',',':')); print('bin',len(buf)//1024,'KB')

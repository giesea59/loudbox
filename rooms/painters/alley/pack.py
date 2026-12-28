# Neon Alley: the rendered plates -> rooms/alley-*.webp and rooms/alley.json. Light is stored as its fourth root, three lights under each other in grey
import sys
WALL=.012; src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/al/out/'); R='/home/claude/loudbox/rooms/alley'; J=json.load(open(D+'data.json')); LINE=[0,1,2,0,1,2,0,1,2,0,1,0]
def stack(n,a,q): a=np.vstack([a[...,i] for i in range(a.shape[2])]); Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'),'L').convert('RGB').save(f'{R}-{n}.webp',quality=q,method=6); print(n,a.shape,os.path.getsize(f'{R}-{n}.webp'),flush=True)
root=lambda a,s: np.clip(a[...,:3]/s,0,1)**.25
st=exr('static'); print('static',[round(float(np.percentile(st[...,i],p)),4) for i in range(3) for p in(50,95,99.8)]); SS=1.6
S=[exr('s%d'%i) for i in range(4)]; m=max(float(np.percentile(s[...,:3],99.8)) for s in S); print('signs',[[round(float(np.percentile(s[...,i],p)),5) for p in(50,95,99.8)] for s in S for i in range(3)]); SG=m*1.3
st=st.copy(); hh,ww=st.shape[:2]; fy=exr('far')[...,0]   # the street at the end lies far beyond the sharp part of the picture: every light there becomes a soft round disc
from scipy.signal import fftconvolve
r0=ww/3840*11; q=int(r0)+2; yy,xx=np.mgrid[-q:q+1,-q:q+1]; D_=np.clip(r0+.5-np.hypot(xx,yy),0,1)*(.75+.25*np.clip(np.hypot(xx,yy)/r0,0,1)**4); D_/=D_.sum()
far=np.clip((fy-37)/4,0,1)*(fy>1); far=np.where((fy<=0),1,far); ys,xs=np.where((fy>41)); y0,y1,x0,x1=max(0,ys.min()-40),min(hh,ys.max()+40),max(0,xs.min()-40),min(ww,xs.max()+40); print('far',y0,y1,x0,x1)
K_=far[y0:y1,x0:x1]; kk=np.maximum(fftconvolve(K_,D_,'same'),1e-3)
for i in(0,1): a=st[y0:y1,x0:x1,i]; b=np.maximum(fftconvolve(np.minimum(a,9)*K_,D_,'same'),0)/kk; st[y0:y1,x0:x1,i]=a*(1-K_)+b*K_*1.15+(K_*.004 if i else 0)
stack('static',root(st,SS),84); [stack('s%d'%i,root(s,SG),76) for i,s in enumerate(S)]
h=exr('col'); Image.fromarray((np.sqrt(np.clip(h[...,:3],0,1))*255+.5).astype('uint8')).save(f'{R}-hue.webp',quality=82,method=6); print('hue',h.shape,os.path.getsize(f'{R}-hue.webp'))
w=exr('floor'); w=np.stack([np.asarray(Image.fromarray(w[...,i]).resize((1920,800),1)) for i in range(4)],-1); a=np.clip(w[...,3:4],0,1); c=np.where(a>.02,w[...,:3]/np.maximum(a,.02),0); stack('wet',np.dstack([np.sqrt(np.clip(c,0,1)),a]),82)
json.dump(dict(sign=[dict(q=s['q'],line=LINE[i]) for i,s in enumerate(J['sign'])],panel=J['panel'],scale=dict(static=SS,sign=SG)),open(R+'.json','w'),separators=(',',':')); print('json',os.path.getsize(R+'.json'),SG)

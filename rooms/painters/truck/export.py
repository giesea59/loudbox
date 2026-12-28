# the pieces for the page: storm.bin + storm.json; the skies, the sheet of stuffs, the leaves
import numpy as np,json,os,sys,math; from PIL import Image,ImageDraw,ImageFilter
OUT='/home/claude/loudbox/rooms/storm'; rg=np.random.default_rng(3); NAMES='barn house silo bin pole windpump rotor fence bale curve limit town shield billboard mailbox cow tower shed treea treeb treec'.split()
buf=b''; J={}
for n in NAMES:
    d=np.load(f'a/{n}.npz'); P,N,U,I,C,pc,sd,t=[d[k] for k in('P','N','U','I','C','pc','sd','tint')]; lo=np.minimum(P.min(0),pc.min(0)); hi=np.maximum(P.max(0),pc.max(0)); sz=np.maximum(hi-lo,1e-3).max()
    q=lambda a: np.clip((a-lo)/sz*65535+.5,0,65535).astype(np.uint16); V=np.zeros(len(P),dtype=[('p','<u2',3),('s','<u2'),('c','<u2',3),('t','<u2'),('u','<u2',2),('n','i1',4),('l','u1',4)])
    V['p']=q(P); V['s']=sd*65535; V['c']=q(pc); V['t']=np.clip(t/1.3*65535,0,65535); V['u']=np.clip(U*65535,0,65535); V['n'][:,:3]=np.round(N/np.maximum(np.linalg.norm(N,axis=1),1e-6)[:,None]*127); V['l'][:,:3]=np.clip(np.sqrt(np.clip(C,0,4)/4)*255+.5,0,255)
    b=V.tobytes(); i=I.astype(np.uint16).tobytes(); assert len(P)<65536; i+=b'\0'*(-len(i)%4); J[n]=dict(v=len(buf),n=len(P),i=len(buf)+len(b),k=int(I.size),lo=[round(float(x),4) for x in lo],sz=round(float(sz),4))
    if len(d['leaves']): J[n]['leaves']=[[round(float(x),2) for x in p] for p in d['leaves']]
    buf+=b+i
open(OUT+'-things.bin','wb').write(buf); json.dump(J,open('a/things.json','w'),separators=(',',':')); print('things',len(buf)//1024,'KB')
Image.open('a/tiles.png').save(OUT+'-tiles.webp',quality=88,method=6); print('tiles',os.path.getsize(OUT+'-tiles.webp')//1024)
# a tuft of leaves: color and shape
S=512; im=Image.new('RGBA',(S*2,S*2),(0,0,0,0)); d=ImageDraw.Draw(im); r=np.random.default_rng(8)
for k in range(430):
    z=k/430; a=r.uniform(0,6.283); R=S*.86*math.sqrt(r.random())*(1-.12*z); x,y=S+math.cos(a)*R,S+math.sin(a)*R*.9; l=r.uniform(46,84); w=l*r.uniform(.24,.42); an=r.uniform(0,6.283); g=.34+.66*z; h=r.uniform(-1,1); col=np.array([.33+.10*h,.40+.03*h,.13])*g*(.8+.4*(1-y/(2*S))); c=tuple(int(255*max(0,min(1,q))) for q in col)
    pts=[(x+math.cos(an)*l*t*.5-math.sin(an)*w*math.sin((t+1)*math.pi/2)*s_*.5,y+math.sin(an)*l*t*.5+math.cos(an)*w*math.sin((t+1)*math.pi/2)*s_*.5) for s_,ts in((1,np.linspace(-1,1,9)),(-1,np.linspace(1,-1,9))) for t in ts]; d.polygon(pts,fill=c+(255,)); d.line([(x-math.cos(an)*l*.45,y-math.sin(an)*l*.45),(x+math.cos(an)*l*.45,y+math.sin(an)*l*.45)],fill=tuple(int(q*1.25) if q*1.25<255 else 255 for q in c)+(255,),width=2)
a=np.asarray(im.resize((S,S),Image.LANCZOS)).astype(float); bl=np.asarray(im.resize((S,S),Image.LANCZOS).filter(ImageFilter.GaussianBlur(14))).astype(float); al=a[...,3:]/255; bg=bl[...,:3]/np.maximum(bl[...,3:]/255,.02); a[...,:3]=np.where(al>.5,a[...,:3],np.clip(bg,0,255)); Image.fromarray(a.clip(0,255).astype(np.uint8)).save(OUT+'-leaves.webp',quality=90,method=6,exact=True); print('leaves',os.path.getsize(OUT+'-leaves.webp')//1024)
def ring(a):   # the two ends of the round meet
    H,W=a.shape[:2]; b=W//13; m=W//90; L=a[:,:m].mean(1); R_=a[:,-m:].mean(1); k=np.ones(H//40|1); k/=k.size; bl=lambda v:np.stack([np.convolve(np.pad(v[:,c],k.size//2,'edge'),k,'valid') for c in range(v.shape[1])],1); r=(bl(R_)/np.maximum(bl(L),1e-3)).clip(.2,5)**.5; w=(1-np.arange(b)/b)[None,:,None]; w=w*w*(3-2*w); a=a.copy(); a[:,:b]*=r[:,None]**w; a[:,-b:]*=(1/r[:,None])**w[:,::-1]
    q=W//40; u=(.5*(1-np.arange(q)/q))[None,:,None]; l=a[:,:q].copy(); rr=a[:,-q:].copy(); a[:,:q]=l*(1-u)+rr[:,::-1]*u; a[:,-q:]=rr*(1-u[:,::-1])+l[:,::-1]*u[:,::-1]; return a
if 'sky' in sys.argv:
    def red(n,W,H,k): a=np.fromfile(f'r/{n}.f32',np.float32).reshape(H,W,4)[...,:3]; w,h=int(W/k),int(H/k); return np.stack([np.asarray(Image.fromarray(a[...,c]).resize((w,h),Image.BOX if k==int(k) else Image.LANCZOS)) for c in range(3)],-1)
    for n,W,H,k in(('far',9216,2304,1.5),('near',6144,1536,1.5)): a=np.clip(ring(red(n,W,H,k))/2,0,1)**.5*255; Image.fromarray((a+rg.random(a.shape)).clip(0,255).astype(np.uint8)).save(f'{OUT}-{n}.webp',quality=95,method=6); print(n,a.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024)
    f=np.stack([np.fromfile(f'r/fl{i}.f32',np.float32).reshape(512,2048,4)[...,2] for i in(1,2,3)],-1); Image.fromarray((np.clip(f/.9,0,1)**.5*255).astype(np.uint8)).resize((1024,256),Image.LANCZOS).save(OUT+'-flash.webp',quality=85); print('flash',np.percentile(f,[50,99]))

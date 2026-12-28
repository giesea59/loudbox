import sys,os,json,shutil; sys.argv=['x','/dev/null.jpg']
src=open('/home/user/lab/mw/see.py').read(); exec(src[:src.index("o=None")])
OUT='/home/claude/loudbox/rooms/meadow'
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w,h),Image.LANCZOS if a.shape[1]>w else Image.BICUBIC)) for k in range(a.shape[2])],-1)
rg=np.random.default_rng(1)
def flat(a): # colour divided by how solid it is, as a root, 8 bits
    al=np.clip(a[...,3:4],0,1); c=np.clip(a[...,:3]/np.maximum(al,.004)/1.6,0,1)**.5; c=np.where(al>.004,c,0)
    # where a thing is thin or gone, the colour of what is near it, so that no strange colours come up at soft edges
    from scipy.ndimage import gaussian_filter as G
    pm=np.minimum(a[...,:3],2.)*(al>.02); f=None
    for q in(3,12,48):
        w=G(al[...,0]*(al[...,0]>.02),q); k=np.stack([G(pm[...,i],q) for i in range(3)],-1)/np.maximum(w,1e-5)[...,None]; f=np.where((w<.02)[...,None],k if f is None else k,k) if f is None else np.where((w0<.02)[...,None],k,f); w0=w if q==3 else np.maximum(w0,w)
    f=np.clip(f/1.6,0,1)**.5; t=np.clip((al-.04)/.22,0,1); c=c*t+f*(1-t)
    return np.concatenate([c,al],-1)
def save(n,x,q): 
    m=(np.clip(x,0,1)*255+rg.random(x.shape)*.999).astype(np.uint8) if x.shape[-1]==3 else (np.clip(x,0,1)*255+.5).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=90,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
meta={}
a=rd('r/far.exr'); save('far',(np.clip(a[...,:3]/4,0,1))**.5,97)
for n,w,top,q in(('mid',1800,196,78),('near',2880,240,80),('fore',1080,540,70)):
    a=rd(f'r/{n}.exr'); H=a.shape[0]; y=int(top/900*H); a=a[y:]; from scipy.ndimage import gaussian_filter as G; sg=dict(mid=2.6,near=.0,fore=3.)[n]; a=np.stack([G(np.minimum(a[...,k],3.),sg) for k in range(4)],-1) if sg else a; a=a.copy(); a[...,2]=np.minimum(a[...,2],a[...,1]*.80) if n=='mid' else a[...,2]; h=round(w*a.shape[0]/a.shape[1]/2)*2; a=rs(a,w,h) if a.shape[1]!=w else a; save(n,flat(a),q); meta[n]=[y/H,1-y/H]
S=(2048,1360); at=np.zeros((S[1],S[0],4),np.float32); box={}
def put(n,p,x,y,w,h):
    a=rs(rd(p),w-8,h-8); at[y+4:y+h-4,x+4:x+w-4]=flat(np.maximum(a,0)); box[n]=[x+4,y+4,w-8,h-8]
for i in range(16): put(f'wheel{i}',f'r/wheel{i}.exr',i%8*256,i//8*256,256,256)
put('fence','r/fence.exr',0,512,1270,606)
for i in range(4): put(f'daisy{i+1}',f'r/daisy{i+1}.exr',1280+i%2*200,512+i//2*200,200,200)
put('stem','r/stem.exr',1700,512,240,840); put('stick','r/stick.exr',1280,912,190,258); put('bug','r/bug.exr',1480,912,200,154)
save('things',at,88); json.dump({'size':S,'things':box,**{k:[round(q,5) for q in v] for k,v in meta.items()}},open(OUT+'.json','w'),separators=(',',':'))
Lf=np.zeros((840,1584,4),np.float32)
for i in range(6): Lf[i%3*280+8:i%3*280+273,i//3*792+6:i//3*792+786]=flat(np.maximum(rd(f'r/leaf{i}.exr'),0))
save('leaves',Lf,84)
F='/home/user/lab/mw/font/package/'
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
for s,o in(('normal',''),('italic','-i')): shutil.copy(F+f'files/sorts-mill-goudy-latin-400-{s}.woff2',f'{OUT}-goudy{o}.woff2')
shutil.copy(F+'LICENSE',OUT+'-goudy-LICENSE.txt')

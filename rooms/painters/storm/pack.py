import sys,os,shutil,json; sys.path.insert(0,'/home/user/lab/fg'); from see import *
OUT='/home/claude/loudbox/rooms/storm'; rg=np.random.default_rng(1)
best=lambda n: f'r/{n}-n.exr' if os.path.exists(f'r/{n}-n.exr') else f'r/{n}-p.exr'
def put(n,c,q): m=np.clip(c*255+rg.random(c.shape)*.999,0,255).astype(np.uint8) if c.shape[-1]==3 else np.clip(c*255+.5,0,255).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=92,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
def cutout(a,s=4): al=np.clip(a[...,3:4],0,1); return np.concatenate([np.clip(a[...,:3]/s/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1)
a=np.fromfile('r/skyhi.f32',np.float32).reshape(2904,5200,4)[...,:3]; a=a.reshape(1452,2,2600,2,3).mean((1,3)); print('sky',np.percentile(a,[1,50,99,99.9])); put('sky',np.clip(a/2,0,1)**.5,92)
f=np.stack([np.fromfile(f'r/f{i}.f32',np.float32).reshape(670,1200,4)[...,2] for i in(1,2,3)],-1); print('flash',np.percentile(f,[50,99,99.9])); put('flash',np.clip(f/2.4,0,1)**.5,85)
for n,q in(('ground',88),('signs',90),('rail',88)):
    if os.path.exists(best(n)): put(n,cutout(rd(best(n))),q)
W,H=900,378; A=np.zeros((H*2,W*3,4),np.float32); F=np.full((H*2,W*3,3),.5,np.float32); F[...,1]=1; cells=[]
for i in range(6):
    c,m=rd(f'r/b{i}-col.exr'),rd(f'r/b{i}-nor.exr'); y,x=i//3*H,i%3*W; rs=lambda a: np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((W-8,H-8),Image.LANCZOS)) for k in range(a.shape[-1])],-1)
    A[y+4:y+H-4,x+4:x+W-4]=np.maximum(rs(c),0); al=np.maximum(rs(m)[...,3:],0); k=rs(m)[...,:3]; F[y+4:y+H-4,x+4:x+W-4]=np.where(al>.02,k/np.maximum(al,.02),F[y+4:y+H-4,x+4:x+W-4]); cells.append([round((x+4)/(3*W),5),round((y+4)/(2*H),5),round((W-8)/(3*W),5),round((H-8)/(2*H),5)])
put('boards',cutout(A,1),88); f=np.clip(F,0,1); put('faces',np.asarray(Image.fromarray((f*255).astype(np.uint8)).resize((W*3//2,H),Image.LANCZOS))/255.,90)
N=512
def spec(p,seed,k0=2,k1=90): g=np.random.default_rng(seed); k=np.hypot(np.fft.fftfreq(N)[:,None]*N,np.fft.fftfreq(N)[None]*N); s=np.where((k>=k0)&(k<=k1),1/np.maximum(k,1)**p,0); a=np.fft.ifft2(np.fft.fft2(g.normal(size=(N,N)))*s).real; return a
def nz(a): lo,hi=np.percentile(a,[1,99]); return np.clip((a-lo)/(hi-lo),0,1)
def cells_(f,seed):
    from scipy.spatial import cKDTree
    g=np.random.default_rng(seed); p=(np.stack(np.meshgrid(np.arange(f),np.arange(f),indexing='ij'),-1)+g.random((f,f,2))).reshape(-1,2)/f; t=cKDTree(p%1,boxsize=1); q=(np.stack(np.meshgrid(np.arange(N),np.arange(N),indexing='ij'),-1)+.5)/N; return 1-np.clip(t.query(q.reshape(-1,2))[0]*f,0,1).reshape(N,N)
g=nz(cells_(9,1)*.6+cells_(20,2)*.3+cells_(44,3)*.14); Image.fromarray((np.stack([nz(spec(1.9,4)),g,nz(spec(1.5,6,6)),nz(spec(1.0,7,12,200))],-1)*255).astype(np.uint8)).save(OUT+'-noise.webp',lossless=True,method=6,exact=True); print('noise',os.path.getsize(OUT+'-noise.webp')//1024)
J=json.load(open('r/storm.json')); J['cells']=cells; json.dump(J,open(OUT+'.json','w'),separators=(',',':'))
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
for d,fn,ex,out,nm in(('fontsource-overpass-6.0.1','overpass-latin-900-normal','overpass-latin-ext-900-normal','road','Loudbox Road'),('fontsource-londrina-solid-6.0.0','londrina-solid-latin-900-normal',None,'hand','Loudbox Boards')):
    P=f'font/{d}/package/'; g=TTFont(P+f'files/{fn}.woff2'); g.flavor=None; g.save('/tmp/a.ttf')
    if ex:
        try: e=TTFont(P+f'files/{ex}.woff2'); e.flavor=None; e.save('/tmp/b.ttf'); g=Merger().merge(['/tmp/a.ttf','/tmp/b.ttf'])
        except Exception as x: print('one font',x); g=TTFont('/tmp/a.ttf')
    for r in g['name'].names:
        if r.nameID in(1,4,16): r.string=nm
        if r.nameID==6: r.string=nm.replace(' ','')
    g.flavor='woff2'; g.save(f'{OUT}-{out}.woff2'); shutil.copy(P+'LICENSE',f'{OUT}-{out}-LICENSE.txt'); g.flavor=None; g.save(os.path.expanduser(f'~/.fonts/{nm.replace(" ","")}.ttf')); print(nm,os.path.getsize(f'{OUT}-{out}.woff2'))

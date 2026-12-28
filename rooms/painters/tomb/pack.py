import sys,os,shutil,json; sys.path.insert(0,'/home/user/lab/fg'); from see import *
from scipy.ndimage import map_coordinates
OUT='/home/claude/loudbox/rooms/tomb'; rg=np.random.default_rng(1)
best=lambda n: f'r/{n}-n.exr' if os.path.exists(f'r/{n}-n.exr') else f'r/{n}-p.exr'
def put(n,c,q): m=np.clip(c*255+rg.random(c.shape)*.999,0,255).astype(np.uint8) if c.shape[-1]==3 else np.clip(c*255+.5,0,255).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=92,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
def cutout(a,s=4): al=np.clip(a[...,3:4],0,1); return np.concatenate([np.clip(a[...,:3]/s/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1)
put('base',np.clip(rd(best('base'))[...,:3]/4,0,1)**.5,90)
a=rd(best('alb'))[...,:3]; put('alb',np.clip(a,0,1)**.5,84)
a=rd(best('nor'))[...,:3]; put('nor',np.clip(a,0,1),86)
d=rd(best('dep'))[...,0]; m=rd(best('met'))[...,0]
if d.shape[1]>1300: d,m=d[::2,::2],m[::2,::2]
v=np.clip(np.where(d<.2,5,d)/8*65535+.5,0,65535).astype(np.uint16); Image.fromarray(np.stack([(v>>8).astype(np.uint8),(v&255).astype(np.uint8),(np.clip(m,0,1)*15).astype(np.uint8)*17],-1)).save(OUT+'-dep.webp',lossless=True,method=6,exact=True); print('dep',d.shape,d.min(),d.max(),os.path.getsize(OUT+'-dep.webp')//1024,'KB')
t=[rd(f'r/t{k}-alb.exr')[...,:3] for k in range(3)]; put('tiles',np.clip(np.concatenate(t),0,1)**.5,86); t=[rd(f'r/t{k}-nor.exr')[...,:3] for k in range(3)]; put('faces',np.clip(np.concatenate(t),0,1),86)
put('scarab',cutout(rd('r/scarab.exr')),90)
A=np.load('/home/user/lab/fg/r/flames.npy'); print(A.shape); W,H=120,200; at=np.zeros((H*4,W*8),np.float32); yy,xx=np.mgrid[0:H,0:W]; u=(xx+.5)/W*2-1; v=1-(yy+.5)/H
wd=.80*np.clip(v/.10,0,1)**.5*(1-.72*np.clip((v-.12)/.80,0,1)**1.1); K,M=32,8
fr=[A[20+k] if k>=M else A[20+k]*(k/M)+A[20+K+k]*(1-k/M) for k in range(K)]
for k,a in enumerate(fr):
    c=a[:, 300:300+int(a.shape[0]*.62)]; q=np.asarray(Image.fromarray(np.ascontiguousarray(c)).resize((W,H),Image.LANCZOS)); mk=np.clip((wd-np.abs(u))/.30,0,1); core=np.exp(-(u/(.34*np.maximum(wd,.05)))**2)*np.clip(1-v/.62,0,1); y,x=k//8*H,k%8*W; at[y:y+H,x:x+W]=np.clip(q*1.15*mk+core*.55*mk,0,1.3)*np.clip((1-v)/.06,0,1)
Image.fromarray((np.clip(at/1.3,0,1)*255+.5).astype(np.uint8)).convert('RGB').save(OUT+'-flames.webp',quality=82,method=6); print('flames',os.path.getsize(OUT+'-flames.webp')//1024)
shutil.copy('r/tomb.json',OUT+'.json')
from fontTools.ttLib import TTFont
from fontTools.merge import Merger
F=sys.argv[1] if len(sys.argv)>1 else 'limelight-latin-400'; P=[x for x in os.listdir('font') if x.startswith('fontsource-'+F.split('-latin')[0]+'-6')][0]; P=f'font/{P}/package/'; g=TTFont(P+f'files/{F}-normal.woff2'); g.flavor=None; g.save('/tmp/a.ttf'); ex=P+f"files/{F.replace('latin','latin-ext')}-normal.woff2"
try: e=TTFont(ex); e.flavor=None; e.save('/tmp/b.ttf'); g=Merger().merge(['/tmp/a.ttf','/tmp/b.ttf'])
except Exception as x: print('one font',x); g=TTFont('/tmp/a.ttf')
for r in g['name'].names:
    if r.nameID in(1,4,16): r.string='Loudbox Tomb'
    if r.nameID==6: r.string='LoudboxTomb'
g.flavor='woff2'; g.save(OUT+'-gold.woff2'); shutil.copy(P+'LICENSE',OUT+'-gold-LICENSE.txt'); g.flavor=None; g.save(os.path.expanduser('~/.fonts/LoudboxTomb.ttf')); print('font',os.path.getsize(OUT+'-gold.woff2'))

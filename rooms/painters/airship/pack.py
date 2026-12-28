import sys,os,shutil,json; S=sys.argv[1] if len(sys.argv)>1 else '-n'; sys.argv=['x']
exec(open('/home/user/lab/as/see.py').read().split("if __name__")[0])
OUT='/home/claude/loudbox/rooms/airship'; rg=np.random.default_rng(1)
best=lambda n: f'r/{n}-n.exr' if os.path.exists(f'r/{n}-n.exr') else f'r/{n}-p.exr'
def put(n,c,q): m=np.clip(c*255+rg.random(c.shape)*.999,0,255).astype(np.uint8) if c.shape[-1]==3 else np.clip(c*255+.5,0,255).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=92,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
a=rd(best('sky'))[...,:3]; print('sky',np.percentile(a,[1,50,99,99.9])); put('sky',np.clip(a/3,0,1)**.5,93)
def cutout(a): al=np.clip(a[...,3:4],0,1); return np.concatenate([np.clip(a[...,:3]/4/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1)
put('rail',cutout(rd(best('rail'))),90)
J=json.load(open('r/ship.json'))
def sheet(name,out,cnt,cols,w,h):
    rows=-(-cnt//cols); at=np.zeros((rows*h,cols*w,4),np.float32); box=[]
    for i in range(cnt):
        a=rd(best(name+str(i))); a=np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w-4,h-4),Image.LANCZOS)) for k in range(4)],-1); y,x=i//cols*h,i%cols*w; at[y+2:y+h-2,x+2:x+w-2]=np.maximum(a,0); box.append([(x+2)/(cols*w),(y+2)/(rows*h),(w-4)/(cols*w),(h-4)/(rows*h)])
    put(out,cutout(at),88); return box
J['whe']=sheet('wheel','wheel',9,3,700,632); J['lev']=sheet('lev','lever',11,4,620,554); json.dump(J,open(OUT+'.json','w'),separators=(',',':'))
from fontTools.ttLib import TTFont
F='/home/user/lab/as/font/package/'; g=TTFont(F+'files/bevan-latin-400-normal.woff2'); g.flavor=None; g.save('/tmp/a.ttf')
from fontTools.merge import Merger
try: e=TTFont(F+'files/bevan-latin-ext-400-normal.woff2'); e.flavor=None; e.save('/tmp/b.ttf'); g=Merger().merge(['/tmp/a.ttf','/tmp/b.ttf'])
except Exception as x: print('one font',x); g=TTFont('/tmp/a.ttf')
g.flavor='woff2'; g.save(OUT+'-sign.woff2'); shutil.copy(F+'LICENSE',OUT+'-sign-LICENSE.txt'); g.flavor=None
for r in g['name'].names:
    if r.nameID in(1,4,16): r.string='Loudbox Airship'
    if r.nameID==6: r.string='LoudboxAirship'
g.save(os.path.expanduser('~/.fonts/LoudboxAirship.ttf')); print('font',os.path.getsize(OUT+'-sign.woff2'))

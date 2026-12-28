import sys,os,shutil,json; S='-p' if len(sys.argv)>1 else ''; sys.argv=['x']
exec(open('/home/user/lab/gr/see.py').read().split("if __name__")[0])
OUT='/home/claude/loudbox/rooms/forge'; rg=np.random.default_rng(1)
best=lambda n: f'r/{n}-n.exr' if all(os.path.exists(f'r/{m}-n.exr') for m in ([n] if not n[-1].isdigit() else [n.rstrip('0123456789')+str(k) for k in range(12 if n[0]=='h' else 11)])) else f'r/{n}-p.exr'
def put(n,c,q): m=np.clip(c*255+rg.random(c.shape)*.999,0,255).astype(np.uint8) if c.shape[-1]==3 else np.clip(c*255+.5,0,255).astype(np.uint8); Image.fromarray(m).save(f'{OUT}-{n}.webp',quality=q,method=6,alpha_quality=92,exact=False); print(n,m.shape,os.path.getsize(f'{OUT}-{n}.webp')//1024,'KB')
for n,sc,q in(('fire',4,92),('bar',4,92)):
    a=rd(best(n))[...,:3]; put(n,np.clip(a/sc,0,1)**.5,q)
a=rd(best('bed'))[...,:3]; put('bed',np.clip(a/4,0,1)**.5,90)
a=rd(best('cold')); al=np.clip(a[...,3:4],0,1); put('cold',np.concatenate([np.clip(a[...,:3]/2,0,1)**.5,al],-1),92)
a=rd(best('hall')); a=a[:round(a.shape[0]*.57/1.34),:,:3]; print(np.percentile(a,[50,90,99])); put('hall',np.clip(a/2,0,1)**.5,92)
A=np.load('r/flames.npy'); K=48; M_=12; L=[A[20+k] if k>=M_ else A[20+k]*(k/M_)+A[20+K+k]*(1-k/M_) for k in range(K)]; at=np.zeros((1696,3096),np.float32)
for k,a in enumerate(L): q=np.asarray(Image.fromarray(np.concatenate([a[:,-24:],a,a[:,:24]],1)).resize((544,208),Image.LANCZOS))[:,14:530]; y,x=k//6*212,k%6*516; at[y+2:y+210,x:x+516]=q
Image.fromarray((np.clip(at/1.3,0,1)*255+.5).astype(np.uint8)).convert('RGB').save(OUT+'-flames.webp',quality=80,method=6); print('flames',os.path.getsize(OUT+'-flames.webp')//1024,'KB')
for n in('wheel','gear'): a=rd(best(n)); al=np.clip(a[...,3:4],0,1); put(n,np.concatenate([np.clip(a[...,:3]/4/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1),88)
a=rd(best('mask'))[...,:3]; put('mask',np.clip(a,0,1),88)
J=json.load(open('r/forge.json'))
def sheet(name,cnt,cols,w,h):
    rows=-(-cnt//cols); at=np.zeros((rows*h,cols*w,4),np.float32); box=[]
    for i in range(cnt):
        a=rd(best(name+str(i))); a=np.stack([np.asarray(Image.fromarray(np.ascontiguousarray(a[...,k])).resize((w-4,h-4),Image.LANCZOS if a.shape[1]>w else Image.BICUBIC)) for k in range(4)],-1); y,x=i//cols*h,i%cols*w; at[y+2:y+h-2,x+2:x+w-2]=np.maximum(a,0); box.append([(x+2)/(cols*w),(y+2)/(rows*h),(w-4)/(cols*w),(h-4)/(rows*h)])
    al=np.clip(at[...,3:4],0,1); c=np.clip(at[...,:3]/4/np.maximum(al,.004),0,1)**.5*(al>.004); put(name,np.concatenate([c,al],-1),88); return box
J['ham']=sheet('hammer',12,4,760,600); J['bel']=sheet('bellows',11,6,460,386); json.dump(J,open(OUT+'.json','w'),separators=(',',':'))
a=rd('r/tongs.exr')[:240]; al=np.clip(a[...,3:4],0,1); put('tongs',np.concatenate([np.clip(a[...,:3]/4/np.maximum(al,.004),0,1)**.5*(al>.004),al],-1),88)
from fontTools.ttLib import TTFont
F='/home/user/lab/fg/font/package/'; f=[x for x in os.listdir(F+'files') if x.endswith('latin-400-normal.woff2')][0]
from fontTools.merge import Merger
g=TTFont(F+'files/'+f); ex=F+'files/'+f.replace('latin-','latin-ext-')
g.flavor=None; g.save('/tmp/a.ttf'); 
if os.path.exists(ex):
    e=TTFont(ex); e.flavor=None; e.save('/tmp/b.ttf')
    try: g=Merger().merge(['/tmp/a.ttf','/tmp/b.ttf'])
    except Exception as x: print('merge',x); g=TTFont('/tmp/a.ttf')
g.flavor='woff2'; g.save(OUT+'-stamp.woff2'); shutil.copy(F+'LICENSE',OUT+'-stamp-LICENSE.txt'); g.flavor=None
for r in g['name'].names:
    if r.nameID in(1,4,16): r.string='Loudbox Forge'
    if r.nameID==6: r.string='LoudboxForge'
g.save(os.path.expanduser('~/.fonts/LoudboxForge.ttf')); print('font',os.path.getsize(OUT+'-stamp.woff2'))

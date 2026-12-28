# brk.py [lo]: packs the broken desk: rooms/streamroom-break-{room,screen,lamp,string}.webp (clean picture on top, the things under it) and rooms/streamroom-break.bin
import sys,json; LO='lo' in sys.argv; sys.path.insert(0,'.')
from see import *
OUT='../streamroom-break'; W=2400; H=1360; rg=np.random.default_rng(1)
# name: u0 u1 v0 v1 -> where it lies in the sheet under the clean picture (x, y), in dots
CR=dict(keys=(-.86,.86,.86,1.16,0,0),lamp=(-.98,-.55,.06,.92,1960,0),robot=(.60,.78,.165,.40,1740,0),poster=(-1.06,-.66,.06,.59,0,300),mug=(-1.0,-.56,.68,1.10,400,300),spk=(.54,.92,.34,.93,840,300),mouse=(.74,1.08,.74,1.12,1220,300),bounce=(-.60,.60,.56,.885,400,895))
SH=1220
def crop(a,n):
    u0,u1,v0,v1=CR[n][:4] if n in CR else (-1.2,1.2,-.18,.30); x=round((u0+1.2)*1000); y=round((v0+.18)*1000); w=round((u1-u0)*1000); h=round((v1-v0)*1000); return a[y:y+h,x:x+w]
def big(a): return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((W,H),Image.BICUBIC)) for i in range(3)],-1)
enc=lambda a:np.clip(np.clip(a/2,0,1)**.5*255+rg.random(a.shape)*.999,0,255).astype(np.uint8)
for m in('room','screen','lamp'):
    cl=big(rd(f'r/t-clean-{m}.exr')[...,:3]) if LO else rd(f'r/F-{m}-clean.exr')[...,:3]; al=big(rd(f'r/t-all-{m}.exr')[...,:3]) if LO else None
    S=np.zeros((SH,W,3),np.float32)
    for n,(u0,u1,v0,v1,x,y) in CR.items(): c=crop(al,n) if LO else rd(f'r/F-{m}-{n}.exr')[...,:3]; S[y:y+c.shape[0],x:x+c.shape[1]]=c[:SH-y,:W-x]
    A=enc(np.concatenate([cl,S])); f=f'{OUT}-{m}.webp'; Image.fromarray(A).save(f,quality=95,method=6); print(m,A.shape,os.path.getsize(f)//1024,'KB')
    if m=='room': c=crop(al,'string') if LO else rd('r/F-room-bulbs.exr')[...,:3]; f=f'{OUT}-string.webp'; Image.fromarray(enc(c)).save(f,quality=95,method=6); print('string',c.shape,os.path.getsize(f)//1024)
G=np.load('geo.npz'); J=json.load(open('geo.json')); pad=np.load('pad.npz'); shapes={}; data=bytearray()
def put(name,p,n,k,i):
    s=float(np.abs(p).max())/32767; assert len(p)<65536; 
    while len(data)%4: data.append(0)
    o=len(data); data.extend(np.round(p/s).astype(np.int16).tobytes()); a=len(data); data.extend(np.concatenate([np.round(n*127).astype(np.int8).view(np.uint8),k[:,None].astype(np.uint8)],1).tobytes())
    while len(data)%2: data.append(0)
    b=len(data); data.extend(i.astype(np.uint16).tobytes()); shapes[name]=[o,a,b,len(p),len(i),s]
# only the materials that show; what stays needs no normals and no wall (a thing may fly out of the window)
use=sorted({int(q) for k in G.files if k.endswith('|2') and not k.startswith('still') for q in np.unique(G[k])}); to={m:i for i,m in enumerate(use)}; mats=[J['mats'][m] for m in use]
for n in sorted({k.split('|')[0] for k in G.files}):
    p,no,k,i=[G[f'{n}|{q}'] for q in range(4)]
    if n=='still': wall=[j for j,m in enumerate(J['mats']) if m['n']=='wall'][0]; t=i.reshape(-1,3); t=t[k[t[:,0]]!=wall]; u,inv=np.unique(t.ravel(),return_inverse=True); q=np.round(p[u]*2e4).astype(int); _,f,iv=np.unique(q,axis=0,return_index=True,return_inverse=True); put('still',p[u][f],np.zeros((len(f),3)),np.zeros(len(f),int),iv.ravel()[inv.ravel()]); continue
    put(n,p,no,np.array([to[int(q)] for q in k]),i)
put('pad',pad['p'],pad['n'],pad['k'],pad['i'])
V={m:np.load(f'r/vol-{m}.npy') for m in('room','screen','lamp')}; dark=sum(v.mean((3,4)) for v in V.values()); bad=dark<np.percentile(dark,50)*.02; print('inside things',bad.sum(),'of',bad.size)
for v in V.values():
    b=bad.copy()
    for _ in range(12):
        if not b.any(): break
        acc=np.zeros_like(v); cnt=np.zeros(b.shape)
        for ax in range(3):
            for d in(-1,1):
                g=np.roll(~b,d,ax); s=np.roll(v,d,ax); e=[slice(None)]*3; e[ax]=0 if d==1 else -1; g[tuple(e)]=False; acc+=s*g[...,None,None]; cnt+=g
        f=b&(cnt>0); v[f]=acc[f]/cnt[f][:,None,None]; b&=~f
A4=np.concatenate([V['room'],V['lamp'].mean(-1,keepdims=True)],-1).transpose(3,0,1,2,4); SC1=V['screen'].mean(-1).transpose(3,0,1,2); m4=np.percentile(A4.reshape(-1,4),99.8,0); m1=float(np.percentile(SC1,99.8))
while len(data)%4: data.append(0)
o=len(data); data.extend((np.clip(A4/m4,0,1)**.5*255+.5).astype(np.uint8).tobytes()); o2=len(data); data.extend((np.clip(SC1/m1,0,1)**.5*255+.5).astype(np.uint8).tobytes())
head=dict(homes=J['homes'],mats=mats,shapes=shapes,crops=CR,vol=dict(at=o,at2=o2,n=[20,11,10],box=[-.95,.95,.22,1.05,-.163,.42],top=[round(float(q),5) for q in m4],top2=round(m1,5))); h=json.dumps(head,separators=(',',':')).encode(); h+=b' '*((4-len(h)%4)%4)
open(OUT+'.bin','wb').write(np.uint32(len(h)).tobytes()+h+bytes(data)); print('bin',(len(h)+len(data))//1024,'KB',[(m['n'],m['c'],m['r']) for m in mats][:30])

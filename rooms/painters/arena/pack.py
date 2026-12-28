# Arena: the rendered plates -> rooms/arena-*.webp and rooms/arena.json
import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")])
D=os.environ.get('SRC','/home/user/lab/ar/out2/'); R='/home/claude/loudbox/rooms/arena'; J=json.load(open(D+'data.json'))
sv=lambda n,a,q=84,**k:(Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8')).save(f'{R}-{n}.webp',quality=q,method=6,**k),print(n,a.shape,os.path.getsize(f'{R}-{n}.webp'),flush=True))
def pack(rects,width,pad=3):   # shelves
    o=sorted(range(len(rects)),key=lambda i:-rects[i][1]); x=y=h=0; pos=[None]*len(rects)
    for i in o:
        w,q=rects[i][0]+pad,rects[i][1]+pad
        if x+w>width: y+=h; x=h=0
        pos[i]=(x,y); x+=w; h=max(h,q)
    return pos,y+h
def bbox(a): al=a[...,3]>.01; ys=np.where(al.any(1))[0]; xs=np.where(al.any(0))[0]; return (xs[0],ys[0],xs[-1]+1,ys[-1]+1) if len(ys) else None
def rs(a,w,h): return np.stack([np.asarray(Image.fromarray(a[...,i].astype(np.float32)).resize((w,h),1)) for i in range(a.shape[2])],-1)
def level(a,n):   # how bright each light gets: the white of the code, and a gain per light so that the three use the same room
    m=[np.percentile(a[...,i][a[...,3]>.05],99.7) for i in range(3)]; print(n,'99.7%',[round(float(v),4) for v in m]); return m
bg=exr('bg'); mb=level(bg,'bg'); rows=['row%d'%i for i in range(6)]+['st']; Rw=[exr(n) for n in rows]; ms=[level(a,n) for a,n in zip(Rw,rows)]
SCB=float(sys.argv[1]) if len(sys.argv)>1 else max(mb)*1.1; SCC=float(sys.argv[2]) if len(sys.argv)>2 else max(max(m) for m in ms)*.9; J['scale']=dict(bg=SCB,crowd=SCC)
al=bg[...,3:4]; bg=np.dstack([bg[...,:3],np.ones(al.shape[:2])])
def stack(n,a,q): a=np.vstack([a[...,i] for i in range(a.shape[2])]); Image.fromarray((np.clip(a,0,1)*255+.5).astype('uint8'),'L').convert('RGB').save(f'{R}-{n}.webp',quality=q,method=6); print(n,a.shape,os.path.getsize(f'{R}-{n}.webp'),flush=True)
stack('bg',rgba(bg,SCB)[...,:3],84); sv('bghue',rgba(exr('col_bg'),1.)[...,:3],80)
B=[]
for a in Rw: hh,ww=a.shape[:2]; b=bbox(a); B.append((0 if b[0]<8 else b[0]//2*2,b[1]//2*2,ww if b[2]>ww-8 else (b[2]+1)//2*2,min(hh,(b[3]+1)//2*2)))
SW=max(b[2]-b[0] for b in B)+4; pos,H_=pack([(b[2]-b[0],b[3]-b[1]) for b in B],SW,4); H_=int((H_+1)//2*2); A=np.zeros((H_,SW,4),np.float32); C=np.zeros((H_//2,SW//2,4),np.float32); J['parts']={}
for n,a,b,(x,y) in zip(rows,Rw,B,pos):
    hh,ww=a.shape[:2]; y=int(y)//2*2; x=int(x)//2*2; q=a[b[1]:b[3],b[0]:b[2]]; A[y:y+q.shape[0],x:x+q.shape[1]]=q; h=exr('col_'+n); h=h if h.shape[0]*2==hh else rs(h,ww//2,hh//2); h=h[b[1]//2:b[3]//2,b[0]//2:b[2]//2]; C[y//2:y//2+h.shape[0],x//2:x//2+h.shape[1]]=h; J['parts'][n]=[float(v) for v in(b[0]/ww*2.4-1.2,b[1]/hh,(b[2]-b[0])/ww*2.4,(b[3]-b[1])/hh)]+[x,y,int(b[2]-b[0]),int(b[3]-b[1])]
J['sheet']=[int(SW),H_]; stack('crowd',rgba(A,SCC),80); sv('hues',rgba(C,1.)[...,:3],78); [J.pop(k) for k in('F','hv','floor','stage')]
def rd(x): return round(x,5) if isinstance(x,float) else [rd(q) for q in x] if isinstance(x,(list,tuple)) else {k:rd(v) for k,v in x.items()} if isinstance(x,dict) else x
json.dump(rd(json.loads(json.dumps(J,default=float))),open(R+'.json','w'),separators=(',',':')); print('json',os.path.getsize(R+'.json'),J['scale'],J['sheet'],{k:[round(e,3) for e in v[:4]] for k,v in J['parts'].items()})

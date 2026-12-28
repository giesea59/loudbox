# nl/pack.py [test]: the plates and northern.json into Loudbox's rooms folder (test: from the small quick plates)
import sys
src=open('/home/user/lab/pd/poolpack.py').read(); exec(src[:src.index("W=sys.argv")]); i=src.index("def pack("); exec(src[i:src.index("def bbox")]); D='/home/user/lab/nl/out/'; R='/home/claude/loudbox/rooms/northern'
bbox=lambda a:(lambda al:(np.where(al.any(0))[0][0],np.where(al.any(1))[0][0],np.where(al.any(0))[0][-1]+1,np.where(al.any(1))[0][-1]+1))(a[...,3]>.01)
Q='test' in sys.argv; import json,os
def pl(n):
    f=n if os.path.exists(D+n+'.exr') and not Q else 't_'+n; print(n,f); return exr(f)
lum=lambda a:a[...,:3]@np.array([.3,.6,.1],np.float32); RZ=lambda a,w:np.asarray(Image.fromarray(a.astype(np.float32)).resize((w,round(w*a.shape[0]/a.shape[1])),3))
SCD=.75; d=pl('dome'); sv('dome',rgba(d,SCD),82,alpha_quality=95)
W2=2560 if not Q else 960
g=lambda n,a,q=82:sv(n,np.dstack([a,a,a]),q)
m=lum(pl('moon')); g('moon',np.sqrt(np.clip(m/1.2,0,1)))
c=lum(pl('cab')); print('cab',c.max(),np.percentile(c,[50,90,99])); g('cab',np.clip(c/8,0,1)**.25,84)
f=lum(pl('fire')); print('fire',f.max()); g('fire',np.clip(f/3,0,1)**.25,84)
z=exr('depth')[...,0]; z=np.where(z>.05,z,4.); g('depth',np.clip(z/4,0,1),88)
J=json.load(open(D+'data.json')); h,w=z.shape; at=lambda u,v:10**z[min(h-1,max(0,int(v*h))),min(w-1,max(0,int((u+1.2)/2.4*w)))]
F=J['F']; sky=1.
L_=lum(d)/np.maximum(d[...,3],.01); LH,LW_=L_.shape; import math
def fit(c):   # the widest piece of clean snow before the cabin, and the name's place on it
    G=np.array(c['name']); nr,nc=G.shape[:2]; ys=c['at'][1]; u=G[...,0]; v=G[...,1]; iu=np.clip(((u+1.2)/2.4*LW_).astype(int),0,LW_-1); iv=np.clip((v*LH).astype(int),0,LH-1); dz=10**z[np.clip((v*h).astype(int),0,h-1),np.clip(((u+1.2)/2.4*w).astype(int),0,w-1)]; ok=(L_[iv,iu]>.26)&(dz>ys-24)&(np.abs(u)<1.185)&(v<.985); best=None
    for r0 in range(0,3):
        for r1 in range(r0+6,nr+1):
            cl=ok[r0:r1].mean(0)>.86; k=0
            while k<nc:
                if not cl[k]: k+=1; continue
                e=k
                while e+1<nc and cl[e+1]: e+=1
                ww=u[r0,e]-u[r0,k]; hv=v[r1-1,nc//2]-v[r0,nc//2]; ce=(u[r0,e]+u[r0,k])/2-c['at'][0]*F/ys; W3=min(ww-.012,.25 if ys<100 else .195 if ys<115 else .225); 
                if W3>.09:
                    hh=min(hv,W3*.36); W3=min(W3,hh/(.30 if ys<115 else .27)); sc=W3-.35*max(0,abs(ce)-.03)
                    lo=k+6; 
                    mid=min(max(nc//2,k+(W3/2+.006)/.005),e-(W3/2+.006)/.005); sc=W3-.30*abs(mid-nc//2)*.005
                    if best is None or sc>best[0]: best=(sc,mid,W3,r0,hh/hv*(r1-1-r0))
                k=e+1
    if not best: return None
    _,mid,W3,r0,dr=best; out=[]
    for j in range(6):
        rr=r0+dr*j/5; a=int(rr); t=rr-a; row=G[a]*(1-t)+G[min(a+1,nr-1)]*t; out.append([[float(np.interp(mid+(q/12-.5)*W3/.005,np.arange(nc),row[:,o])) for o in(0,1)] for q in range(13)])
    return out,W3,hh if False else None
for c in J['cab']:
    r_=fit(c); c['name']=r_[0] if r_ else [[p for p in r[:13]] for r in c['name'][:6]]; print('fit',[round(v,2) for v in c['at'][:2]],r_ and round(r_[1],3))
    x,y,zz=c['at']; c['base']=[x*F/y,.5-zz*F/y]; c['h']=5.6*F/y; pts=[c['name'][j][i] for j in(0,2,4) for i in range(1,12)]; c['vis']=1 if r_ else 0; c['top3']=[round(v,3) for v in c.pop('top')]; c.pop('win',0); c.pop('at'); c.pop('s'); c.pop('k'); c['name']=[[p[:2] for p in r] for r in c['name']]; print('cabin',[round(v,2) for v in c['base']],c['vis'])
a=d[...,3]; col=[int((1.2+u)/2.4*a.shape[1]) for u in np.linspace(-.6,.6,40)]; J['sky']=round(float(np.median([np.argmax(a[:,k]>.5)/a.shape[0] for k in col])),3); print('sky',J['sky'])
B=J['board']; J['board']={k:B[k] for k in('next','back','thermo','mk','tube')}; J['now']=[[p[:2] for p in r] for r in J['now']]; J['glyph']=[[p[:2] for p in r] for r in J['glyph']]; J['hand']=json.load(open('/home/user/lab/nr/abc.json'))
I=[];N=[]
for n in ['fS%d'%i for i in range(5)]+['fM%d'%i for i in range(3)]+['fL']: q=exr(n); b=bbox(q); I.append(q[b[1]:b[3],b[0]:b[2]]); N.append(n)
pos,hh=pack([(q.shape[1],q.shape[0]) for q in I],2048); A=np.zeros((hh,2048,4),np.float32)
for q,(x,y) in zip(I,pos): A[y:y+q.shape[0],x:x+q.shape[1]]=q
J['bits']={n:[x,y,q.shape[1],q.shape[0]] for n,q,(x,y) in zip(N,I,pos)}; J['bitsheet']=[2048,hh]; sv('bits',rgba(A,1.),84,alpha_quality=90)
def rd(x): return round(x,4) if isinstance(x,float) else [rd(q) for q in x] if isinstance(x,list) else {k:rd(v) for k,v in x.items()} if isinstance(x,dict) else x
json.dump(rd(J),open(R+'.json','w'),separators=(',',':'),ensure_ascii=False); print('json',os.path.getsize(R+'.json'),J['fire'],sorted(J))

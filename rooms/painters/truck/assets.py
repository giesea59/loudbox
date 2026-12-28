# what stands along the road, out of single boards, sheets and stones, so the storm can take it apart. Light (low sun and sky) is baked into every corner: python3 assets.py [name] [spp]
import bpy,sys,math,json,numpy as np,os
ONLY=sys.argv[1] if len(sys.argv)>1 and sys.argv[1]!='all' else ''; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 48
TILE=dict(red=0,white=1,grey=2,shingle=3,tin=4,galv=5,window=6,brick=7,straw=8,roll=9,door=10,bark=11,paint=12,black=13,cream=14,signs=15); M_=4.0   # a tile of the sheet shows 4 metres
V=lambda *a: np.array(a,float)
class A:
    def __init__(s,name,seed=1): s.n=name; s.P=[];s.N=[];s.U=[];s.I=[];s.pc=[];s.sd=[];s.S=[];s.k=0;s.rg=np.random.default_rng(seed); s.tint=[]
    def uv(s,tile,u,v,box=None):   # u, v in 0..1 of the tile, kept off its edge
        c,r=tile%4,tile//4; e=.012; return ((c+e+np.clip(u,0,1)*(1-2*e))/4,(r+e+np.clip(v,0,1)*(1-2*e))/4)
    def grid(s,O,L,W,nl,nw,tile,center,seed,uv=None,smooth=None,flip=False,tint=1.):   # a flat piece of skin: from O along L and W
        O,L,W=map(lambda a:np.array(a,float),(O,L,W)); n=np.cross(L,W); n/=np.linalg.norm(n)+1e-9
        if flip: n=-n
        l,w=np.linalg.norm(L),np.linalg.norm(W); b=len(s.P); 
        if uv is None: u0,v0=s.rg.random()*max(0,1-w/M_),s.rg.random(); uv=lambda a,c:(u0+c*min(w/M_,1),1-abs(((v0+a*l/M_)%2)-1))
        for i in range(nl+1):
            for j in range(nw+1): a,c=i/nl,j/nw; s.P.append(O+L*a+W*c); s.S.append(O+L*(.5+(a-.5)*(1-.24/nl))+W*(.5+(c-.5)*(.45 if nw==1 else 1-.3/nw))+n*min(.05,.5*max(l,w))); s.N.append(n); s.U.append(s.uv(tile,*uv(a,c))); s.pc.append(center); s.sd.append(seed); s.tint.append(tint)
        for i in range(nl):
            for j in range(nw):
                q=[b+i*(nw+1)+j,b+(i+1)*(nw+1)+j,b+(i+1)*(nw+1)+j+1,b+i*(nw+1)+j+1]; q=q[::-1] if flip else q; s.I+= [q[0],q[1],q[2],q[0],q[2],q[3]]
    def board(s,O,L,W,T,tile,nl=1,nw=1,uv=None,ends=True,edge=None,piece=None,tint=None,sides=True):   # a box: O a corner, L the long way, W the broad way, T the thickness; the outer face looks along L x W
        O,L,W,T=map(lambda a:np.array(a,float),(O,L,W,T)); 
        if np.dot(np.cross(L,W),T)>0: O,T=O+T,-T    # the face at O looks away from T
        c=O+(L+W+T)/2 if piece is None else piece[0]; sd=s.rg.random() if piece is None else piece[1]; tn=tint if tint is not None else s.rg.uniform(.82,1.08); e=tile if edge is None else edge
        s.grid(O,L,W,nl,nw,tile,c,sd,uv,tint=tn); s.grid(O+T,L,W,nl,nw,tile if edge is None else e,c,sd,None if edge is not None else uv,flip=True,tint=tn*.9)
        if sides: s.grid(O+T,L,-T,nl,1,e,c,sd,tint=tn*.8); s.grid(O+W,L,T,nl,1,e,c,sd,tint=tn*.8)
        if ends and sides: s.grid(O,W,T,1,1,e,c,sd,tint=tn*.8); s.grid(O+L+T,W,-T,1,1,e,c,sd,tint=tn*.8)
        return c,sd
    def beam(s,a,b,r,tile,nl=1,**k): a,b=V(*a),V(*b); d=b-a; u=np.cross(d,(0,0,1.)) ; u=u if np.linalg.norm(u)>.05*np.linalg.norm(d) else np.cross(d,(1.,0,0)); u/=np.linalg.norm(u); w=np.cross(d,u); w/=np.linalg.norm(w); return s.board(a-u*r-w*r,d,u*2*r,w*2*r,tile,nl,**k)
    def tube(s,prof,ax,o,tile,n=14,piece=None,uvs=1.,smooth=True,capu=True,uvf=None,tint=1.):   # turned round an axis: prof [(radius, height)...]
        ax=np.array(ax,float); ax/=np.linalg.norm(ax); o=np.array(o,float); u=np.cross(ax,(0,0,1.)) ; u=u if np.linalg.norm(u)>.05 else V(1,0,0); u/=np.linalg.norm(u); w=np.cross(ax,u); b=len(s.P); c=piece[0] if piece else o+ax*np.mean([p[1] for p in prof]); sd=piece[1] if piece else s.rg.random(); h=0
        for i,(r,z) in enumerate(prof):
            p,q=prof[max(0,i-1)],prof[min(len(prof)-1,i+1)]; dr,dz=q[0]-p[0],q[1]-p[1]; m=math.hypot(dr,dz) or 1
            if i: h+=math.hypot(r-prof[i-1][0],z-prof[i-1][1])
            for j in range(n+1): a=j/n*2*math.pi; d=u*math.cos(a)+w*math.sin(a); nn=(d*dz-ax*dr)/m; s.P.append(o+ax*z+d*r); s.S.append(o+ax*z+d*r+nn*.04); s.N.append(nn); s.U.append(s.uv(tile,*(uvf(j/n,i/(len(prof)-1)) if uvf else (1-abs((j/n*uvs*2)%2-1),1-abs((h/M_)%2-1))))); s.pc.append(c); s.sd.append(sd); s.tint.append(tint)
        for i in range(len(prof)-1):
            for j in range(n): q=[b+i*(n+1)+j,b+i*(n+1)+j+1,b+(i+1)*(n+1)+j+1,b+(i+1)*(n+1)+j]; s.I+=[q[0],q[1],q[2],q[0],q[2],q[3]]
        return c,sd
    def ell(s,c,r,tile,piece,uvf=None,n=12,rot=0,tint=1.):
        b=len(s.P); c=np.array(c,float); cr,sr=math.cos(rot),math.sin(rot)
        for i in range(n//2+1):
            t=i/(n//2)*math.pi
            for j in range(n+1):
                a=j/n*2*math.pi; d=V(math.sin(t)*math.cos(a),math.sin(t)*math.sin(a),math.cos(t)); p=d*np.array(r); m=d/np.array(r); m/=np.linalg.norm(m); R=lambda q:V(q[0]*cr+q[2]*sr,q[1],-q[0]*sr+q[2]*cr); s.P.append(c+R(p)); s.S.append(c+R(p)+R(m)*.05); s.N.append(R(m)); s.U.append(s.uv(tile,*(uvf(c+R(p)) if uvf else (1-abs((j/n*2)%2-1)*.5,i/(n//2)*.5)))); s.pc.append(piece[0]); s.sd.append(piece[1]); s.tint.append(tint)
        for i in range(n//2):
            for j in range(n): q=[b+i*(n+1)+j,b+(i+1)*(n+1)+j,b+(i+1)*(n+1)+j+1,b+i*(n+1)+j+1]; s.I+=[q[0],q[1],q[2],q[0],q[2],q[3]]
# ---------------------------------------------------------------- walls of upright boards with holes, a wall being an origin, a way along it and its outer side
def wall(a,O,D,out,wd,top,tile,bw=.30,holes=(),th=.03,seg=1.3,lap=True):
    O,D,out=map(lambda q:np.array(q,float),(O,D,out)); x=0
    while x<wd-1e-3:
        w=min(bw,wd-x); m=x+w/2; h=top(m); cuts=[(0,h)]
        for x0,x1,z0,z1 in holes:
            if x0<m<x1: cuts=[c for z in cuts for c in((z[0],min(z[1],z0)),(max(z[0],z1),z[1])) if c[1]-c[0]>.08]
        for z0,z1 in cuts:
            o=O+D*(x+.006)+V(0,0,z0)+out*(.012*a.rg.random()); L=V(0,0,z1-z0); W=D*(w-.012); sgn=1 if np.dot(np.cross(L,W),out)>0 else -1
            if sgn<0: o,W=o+W,-W
            a.board(o,L,W,-out*th,tile,max(1,round((z1-z0)/seg)))
        x+=w
def siding(a,O,D,out,wd,top,tile,bh=.24,plen=3.4,holes=(),z0=0):
    O,D,out=map(lambda q:np.array(q,float),(O,D,out)); z=z0
    while True:
        lo,hi=0,wd; h=z+bh/2
        while lo<hi and top(lo+.02)<h: lo+=.1
        while hi>lo and top(hi-.02)<h: hi-=.1
        if hi-lo<.3: break
        x=lo; 
        while x<hi-1e-3:
            l=min(plen*a.rg.uniform(.7,1.2),hi-x); l=hi-x if hi-x-l<.5 else l; segs=[(x,x+l)]
            for x0,x1,q0,q1 in holes:
                if q0<h<q1: segs=[c for s_ in segs for c in((s_[0],min(s_[1],x0)),(max(s_[0],x1),s_[1])) if c[1]-c[0]>.05]
            for p,q in segs:
                o=O+D*p+V(0,0,z)+out*.03; L=D*(q-p); W=V(0,0,bh*1.06)-out*.028
                if np.dot(np.cross(L,W),out)<0: o,L=o+L,-L
                a.board(o,L,W,-out*.02,tile,max(1,round((q-p)/1.2)),ends=False,sides=True)
            x+=l
        z+=bh
def sheets(a,O,D,S_,wd,tile,w=.9,nl=3,th=.02,over=1.04):   # a roof side: D along the ridge, S_ from the eaves up
    O,D,S_=map(lambda q:np.array(q,float),(O,D,S_)); n=int(round(wd/w)); w=wd/n
    for i in range(n):
        o=O+D*(i*w); W=D*w*over; L=S_; nn=np.cross(L,W); 
        if nn[2]<0: o,W=o+W,-W; nn=-nn
        a.board(o+nn/np.linalg.norm(nn)*(.02+.012*(i%2)),L,W,-nn/np.linalg.norm(nn)*th,tile,nl,2)
def window(a,O,D,out,w,h):
    O,D,out=map(lambda q:np.array(q,float),(O,D,out)); L,W=V(0,0,h),D*w; o=O.copy(); fl=np.dot(np.cross(L,W),out)<0
    if fl: o,W=o+W,-W
    k=a.board(o+out*.05,L,W,-out*.08,TILE['window'],1,1,uv=lambda p,q:(q if not fl else 1-q,1-p),edge=TILE['white'],tint=1.)
def barn():
    a=A('barn',3); hw,hl,e=6.2,9.5,4.6; prof=lambda x:(lambda d:(e+ (hw-d)*1.62 if d>4.0 else e+2.2*1.62+(4.0-d)*.62))(abs(x))
    top=lambda x: prof(x-hw); door=[(hw-1.9,hw+1.9,0,3.9)]
    wall(a,(-hw,-hl,0),(1,0,0),(0,-1,0),2*hw,top,TILE['red'],holes=door+[(hw-.8,hw+.8,5.6,7.3)]); wall(a,(-hw,hl,0),(1,0,0),(0,1,0),2*hw,top,TILE['red'],holes=[(hw-1.5,hw+1.5,0,3.4)])
    for s in(-1,1): wall(a,(s*hw,-hl,0),(0,1,0),(s,0,0),2*hl,lambda x:e,TILE['red'],holes=[(3+k*4.2,4+k*4.2,1.7,2.7) for k in range(4)])
    for s in(-1,1):
        z1=e+2.2*1.62; sheets(a,(s*(hw+.35),-hl-.45,e-.35*1.62),(0,1,0),(-s*2.55,0,2.55*1.62),2*hl+.9,TILE['tin']); sheets(a,(s*4.05,-hl-.45,z1-.03),(0,1,0),(-s*4.05,0,4.05*.62),2*hl+.9,TILE['tin'])
    for y in np.linspace(-hl+.15,hl-.15,6):
        for s in(-1,1): a.beam((s*(hw-.15),y,0),(s*(hw-.15),y,e),.10,TILE['grey'],2); a.beam((s*(hw-.15),y,e),(s*3.9,y,e+2.2*1.62-.1),.07,TILE['grey']); a.beam((s*3.9,y,e+2.2*1.62-.1),(0,y,e+2.2*1.62+4*.62-.12),.07,TILE['grey'])
        a.beam((-hw+.1,y,e),(hw-.1,y,e),.09,TILE['grey'],4)
    for s in(-1,1):   # white trim, doors with their cross
        a.beam((s*2.0,-hl-.06,0),(s*2.0,-hl-.06,4.0),.09,TILE['white'],3); a.beam((s*(hw+.02),-hl-.05,0),(s*(hw+.02),-hl-.05,e),.10,TILE['white'],3); a.beam((s*(hw+.32),-hl-.42,e-.5),(s*4.05,-hl-.42,e+2.2*1.62+.02),.10,TILE['white'],3); a.beam((s*4.05,-hl-.42,e+2.2*1.62+.02),(0,-hl-.42,e+2.2*1.62+4*.62+.04),.10,TILE['white'],3)
        o=V(s*2.05 if s>0 else -5.85,-hl-.16,.1); 
        for k in range(10): a.board(o+V(k*.38,0,0),(0,0,3.75),(.37,0,0),(0,.05,0),TILE['red'],3)
        x0,x1=o[0],o[0]+3.8; [a.beam(p,q,.07,TILE['white'],3) for p,q in(((x0,o[1]-.05,.2),(x1,o[1]-.05,.2)),((x0,o[1]-.05,3.75),(x1,o[1]-.05,3.75)),((x0,o[1]-.05,.2),(x1,o[1]-.05,3.75)),((x1,o[1]-.05,.2),(x0,o[1]-.05,3.75)))]
    a.beam((-2.1,-hl-.06,4.05),(2.1,-hl-.06,4.05),.10,TILE['white'],2)
    for s in(-1,1): a.beam((s*.85,-hl-.06,5.55),(s*.85,-hl-.06,7.35),.06,TILE['white']); a.beam((-.85,-hl-.06,6.45+s*.9),(.85,-hl-.06,6.45+s*.9),.06,TILE['white'])
    cz=e+2.2*1.62+4*.62; a.board((-.7,-.7,cz-.4),(0,0,1.7),(1.4,0,0),(0,1.4,0),TILE['white'],2); a.tube([(1.15,0),(0,1.0)],(0,0,1),(0,0,cz+1.3),TILE['tin'],4)
    return a
def house():
    a=A('house',5); hw,hl,e=4.2,5.4,5.6; top=lambda x: e+(hw-abs(x-hw))*.95; w1,w2=TILE['white'],TILE['grey']
    a.board((-hw-.1,-hl-.1,-.3),(0,0,.75),(2*hw+.2,0,0),(0,2*hl+.2,0),TILE['brick'],1,4)
    WF=[(1.2,2.3,1.4,3.0),(6.1,7.2,1.4,3.0),(1.2,2.3,4.1,5.6),(6.1,7.2,4.1,5.6),(3.7,4.7,.45,2.75),(3.65,4.75,6.4,7.8)]; WS=[(1.5+k*3.1,2.6+k*3.1,z,z+1.6) for k in range(3) for z in(1.4,4.0)]
    for s in(-1,1): siding(a,(-hw,s*hl,0),(1,0,0),(0,s,0),2*hw,top,w1,holes=WF,z0=.45); siding(a,(s*hw,-hl,0),(0,1,0),(s,0,0),2*hl,lambda x:e,w1,holes=WS,z0=.45)
    for s in(-1,1):
        for x0,x1,z0,z1 in WF:
            if z0<1: a.board((x0-hw,s*hl,z0),(0,0,z1-z0),(x1-x0,0,0),(0,-s*.06,0),TILE['door'],1,1,uv=lambda p,q:(q,1-p))
            else: window(a,(x0-hw,s*hl,z0),(1,0,0),(0,s,0),x1-x0,z1-z0)
        for x0,x1,z0,z1 in WS: window(a,(s*hw,x0-hl,z0),(0,1,0),(s,0,0),x1-x0,z1-z0)
        for q in(-1,1): a.beam((s*(hw+.02),q*(hl+.02),.4),(s*(hw+.02),q*(hl+.02),e),.08,w1,4)
    for s in(-1,1):   # shingles in fields of their own
        for i in range(10):
            for j in range(5): d=(hw+.45)/5; x=(hw+.45-j*d); y=-hl-.4+i*(2*hl+.8)/10; o=V(s*x,y,e+(hw-x)*.95+.06); L=V(-s*d*1.03,0,d*.95*1.03); W=V(0,(2*hl+.8)/10,0); (o,W)=(o,W) if np.cross(L,W)[2]>0 else (o+W,-W); a.board(o,L,W,(0,0,-.05),TILE['shingle'],1,1)
        a.beam((s*(hw+.45),-hl-.4,e-.45),(0,-hl-.4,e+hw*.95),.09,w1,4); a.beam((s*(hw+.45),hl+.4,e-.45),(0,hl+.4,e+hw*.95),.09,w1,4)
    # porch
    for k in range(18): a.board((-hw-.1+k*.475,-hl-2.2,.42),(0,2.2,0),(.46,0,0),(0,0,-.05),w2,2)
    for x in(-hw+.1,-1.4,1.4,hw-.1): a.beam((x,-hl-2.05,.42),(x,-hl-2.05,2.9),.07,w1,2)
    sheets(a,(-hw-.3,-hl-2.5,2.85),(1,0,0),(0,2.6,.75),2*hw+.6,TILE['shingle'],w=1.1,nl=2,th=.05); a.beam((-hw-.2,-hl-2.05,2.9),(hw+.2,-hl-2.05,2.9),.09,w1,4)
    for q in range(3): a.board((-1.0,-hl-2.5-q*.3,.28-q*.14),(2.0,0,0),(0,.3,0),(0,0,-.14),w2)
    for k in range(9): a.board((1.4,1.2,6.5+k*.42),(0,0,.42),(.75,0,0),(0,.75,0),TILE['brick'],1)
    return a
def silo():
    a=A('silo',7); R,n=2.3,18
    for k in range(9):
        for j in range(n):
            t0,t1=[2*math.pi*(j+q)/n for q in(0,1)]; p,q=V(math.cos(t0)*R,math.sin(t0)*R,k*1.5),V(math.cos(t1)*R,math.sin(t1)*R,k*1.5); a.board(q,(0,0,1.5),p-q,-(p+q)/2*.02/R*2,TILE['cream'],1,1,sides=False)
        a.tube([(R+.03,-.05),(R+.06,0),(R+.03,.05)],(0,0,1),(0,0,k*1.5+.75),TILE['galv'],n)
    for j in range(n):
        t=2*math.pi/n; b=len(a.P); a.tube([(R+.1,0),(R*.8,1.0),(R*.42,1.75),(.05,2.05)],(0,0,1),(0,0,13.5),TILE['galv'],n) if j==0 else None
    for k in range(26): a.beam((R+.25,-.25,.5+k*.5),(R+.25,.25,.5+k*.5),.02,TILE['galv'])
    for s in(-1,1): a.beam((R+.25,s*.25,0),(R+.25,s*.25,13.8),.03,TILE['galv'],5)
    return a
def gbin():
    a=A('bin',8); R,n=3.4,20
    for k in range(5):
        for j in range(n): t0,t1=[2*math.pi*(j+q)/n for q in(0,1)]; p,q=V(math.cos(t0)*R,math.sin(t0)*R,k*1.15),V(math.cos(t1)*R,math.sin(t1)*R,k*1.15); a.board(q,(0,0,1.15),p-q,-(p+q)/2*.02/R*2,TILE['galv'],1,1,sides=False,tint=a.rg.uniform(.9,1.05))
    for j in range(n): t0,t1=[2*math.pi*(j+q)/n for q in(0,1)]; p,q=V(math.cos(t0)*(R+.15),math.sin(t0)*(R+.15),5.7),V(math.cos(t1)*(R+.15),math.sin(t1)*(R+.15),5.7); m=V(0,0,7.6); a.board(p,(q-p),(m-p)*.93,(0,0,-.03),TILE['galv'],1,2,sides=False)
    a.tube([(.5,0),(.5,.35),(0,.55)],(0,0,1),(0,0,7.35),TILE['galv'],12); return a
def pole():
    a=A('pole',9); k=None
    for i in range(3): a.tube([(.17-.016*i-.004*j,i*3.1+j*.62) for j in range(6)],(0,0,1),(0,0,-.1),TILE['bark'],9,uvs=.5)
    top=(V(0,0,8.4),.5); a.beam((-1.25,-.14,8.35),(1.25,-.14,8.35),.065,TILE['grey'],2,piece=top); [a.beam((s*.7,-.14,8.32),(0,-.14,7.7),.025,TILE['galv'],piece=top) for s in(-1,1)]
    for x in(-1.1,-.45,.45,1.1): a.tube([(.03,0),(.06,.03),(.035,.07),(.065,.10),(.04,.15),(0,.17)],(0,0,1),(x,-.14,8.41),TILE['black'],8,piece=top)
    a.tube([(.0,0),(.24,0),(.25,.1),(.25,.75),(.18,.82),(0,.84)],(0,0,1),(.34,.1,6.6),TILE['galv'],12); return a
def windpump():
    a=A('windpump',11); H=10.5; c=lambda k,z:V((1.35-(1.35-.16)*z/H)*(1 if k in(0,3) else -1),(1.35-(1.35-.16)*z/H)*(1 if k<2 else -1),z)
    for k in range(4):
        for i in range(4): a.beam(c(k,H*i/4),c(k,H*(i+1)/4),.045,TILE['galv'])
        for i in range(5): z0,z1=H*i/5,H*(i+1)/5; a.beam(c(k,z0),c((k+1)%4,z0),.025,TILE['galv']); a.beam(c(k,z0),c((k+1)%4,z1),.018,TILE['galv'])
    a.board((-.03,.35,H+.05),(0,2.3,.0),(0,0,.95),(.03,0,0),TILE['galv'],2); a.beam((0,-.4,H+.35),(0,.5,H+.35),.06,TILE['galv']); return a
def rotor():
    a=A('rotor',12); [a.board((math.cos(t)*.45-.12*math.sin(t),-.02,math.sin(t)*.45+.12*math.cos(t)),(math.cos(t)*1.25,0,math.sin(t)*1.25),(.40*math.sin(t),.16,-.40*math.cos(t)),(0,.01,0),TILE['galv'],1,1,sides=False) for t in np.linspace(0,2*math.pi,18,endpoint=False)]; a.tube([(0,0),(.12,0),(.12,.2),(0,.25)],(0,1,0),(0,-.1,0),TILE['galv'],10); return a
def fence():
    a=A('fence',13); [a.tube([(.065,0),(.06,.7),(.055,1.25),(.0,1.27)],(.03*(i-.5),.02,1),(0,i*3.5,-.05),TILE['grey'],7,uvs=.4) for i in(0,1)]
    for z in(.5,.82,1.12): a.board((0,0,z),(0,3.5,0),(0,0,.012),(.012,0,0),TILE['galv'],2,piece=(V(0,1.75,z),a.rg.random()))
    a.board((0,3.5,.5),(0,3.5,0),(0,0,.012),(.012,0,0),TILE['galv'],1); a.board((0,3.5,.82),(0,3.5,0),(0,0,.012),(.012,0,0),TILE['galv'],1); a.board((0,3.5,1.12),(0,3.5,0),(0,0,.012),(.012,0,0),TILE['galv'],1); return a
def bale():
    a=A('bale',14); p=(V(0,0,.8),.5); a.tube([(.80,-.75),(.80,.0),(.80,.75)],(1,0,0),(0,0,.8),TILE['straw'],22,piece=p,uvs=2); 
    for s in(-1,1):
        b=len(a.P); a.tube([(.0,s*.78),(.4,s*.78),(.80,s*.75)][::-s],(1,0,0),(0,0,.8),TILE['roll'],22,piece=p,uvf=(lambda j,i,s=s:(.5+.47*(1-i if s>0 else i)*math.cos(j*6.2832),.5+.47*(1-i if s>0 else i)*math.sin(j*6.2832))))
    return a
RECT=dict(curve=(0,0,256,256),limit=(256,0,256,256),shield=(512,0,256,256),tower=(0,256,1024,200),town=(0,456,512,256),board=(0,712,1024,312))
def rect(n): x,y,w,h=RECT[n]; return lambda q,r:((x+3+r*(w-6))/1024,(y+3+(1-q)*(h-6))/1024)   # q up, r to the right
def sign(name,cell,w,h,z,seed,post=1):
    a=A(name,seed); p=(V(0,0,z+h/2),.5); uf=rect(cell)
    a.board((w/2,-.05,z),(0,0,h),(-w,0,0),(0,.02,0),TILE['signs'],1,1,uv=lambda q,r:uf(q,1-r),edge=TILE['galv'],piece=p,tint=1.)
    for x in([0] if post==1 else [-w*.32,w*.32]): a.beam((x,0,-.1),(x,0,z+h*.95),.035 if post==1 else .06,TILE['galv' if post==1 else 'grey'],2)
    return a
def billboard():
    a=A('billboard',33); W,H,z=9.2,2.8,3.2; n=12
    for i in range(n): a.board((-W/2+(i+1)*W/n,-.12,z),(0,0,H),(-W/n,0,0),(0,.04,0),TILE['signs'],2,1,uv=lambda q,r,i=i:rect('board')(q,(i+1-r)/n),edge=TILE['grey'],tint=1.)
    for x in(-3.6,-1.2,1.2,3.6): a.beam((x,.05,-.2),(x,.05,z+H),.11,TILE['grey'],4); a.beam((x,1.9,-.2),(x,.1,z+H*.7),.08,TILE['grey'],3)
    for q in(z-.1,z+H): a.beam((-W/2-.1,-.1,q),(W/2+.1,-.1,q),.07,TILE['white'],4)
    for s in(-1,1): a.beam((s*(W/2+.04),-.1,z-.1),(s*(W/2+.04),-.1,z+H),.07,TILE['white'],2)
    a.board((-W/2,-1.0,z-.25),(W,0,0),(0,.8,0),(0,0,-.04),TILE['grey'],4); return a
def mailbox():
    a=A('mailbox',19); a.beam((0,0,0),(0,0,1.05),.05,TILE['grey']); p=(V(0,0,1.2),.4); a.board((-.13,-.27,1.05),(0,.54,0),(.26,0,0),(0,0,.16),TILE['galv'],1,piece=p); a.tube([(.0,-.27),(.13,-.27),(.13,.27),(0,.27)],(0,1,0),(0,0,1.21),TILE['galv'],12,piece=p); a.board((.14,-.2,1.2),(0,0,.28),(0,.05,0),(.01,0,0),TILE['red'],1); return a
def cow():
    a=A('cow',20); p=(V(0,0,1),.5); f=lambda q:((lambda k:(.12 if k>.12 else .62,.3))(math.sin(q[0]*4.1+1)*math.sin(q[2]*5+q[0]*2+.6)+.35*math.sin(q[1]*6+q[0]*5))); T_=TILE['paint']; g=lambda q:(.88,.3); n=14
    a.ell((0,0,1.02),(.92,.36,.42),T_,p,f,18); a.ell((-.45,0,1.05),(.45,.33,.42),T_,p,f,n); a.ell((.55,0,1.06),(.42,.34,.40),T_,p,f,n); a.ell((1.02,0,1.22),(.36,.17,.24),T_,p,f,n,.5); a.ell((1.36,0,1.32),(.27,.14,.16),T_,p,f,n,-.45); a.ell((1.52,0,1.22),(.11,.11,.10),T_,p,g,10); a.ell((-.25,0,.66),(.17,.14,.12),T_,p,g,10)
    for x in(-.62,.62):
        for s in(-1,1): a.tube([(.13,0),(.085,-.32),(.06,-.55),(.055,-.80),(.07,-.90)][::-1],(0,0,1),(x,s*.20,.90),T_,8,piece=p,uvf=lambda j,i:(.62,.3)); 
    for s in(-1,1): a.ell((1.22,s*.20,1.44),(.05,.12,.06),T_,p,lambda q:(.12,.3),8); a.tube([(.028,0),(.02,.1),(.0,.18)],(0,s*.8,.7),(1.25,s*.08,1.46),T_,6,piece=p,uvf=lambda j,i:(.62,.1))
    a.tube([(.03,0),(.022,-.5),(.045,-.66),(.0,-.75)][::-1],(.12,0,1),(-.93,0,1.22),T_,6,piece=p,uvf=lambda j,i:(.12 if i<.4 else .62,.3)); return a
def tower():
    a=A('tower',21); R,H=3.4,19; 
    for k in range(6):
        t=k*math.pi/3; f=lambda z:V(math.cos(t)*(R*1.15-z*.045),math.sin(t)*(R*1.15-z*.045),z); g=lambda z,t=t+math.pi/3:V(math.cos(t)*(R*1.15-z*.045),math.sin(t)*(R*1.15-z*.045),z)
        for i in range(4): a.beam(f(H*i/4),f(H*(i+1)/4),.13,TILE['cream']); a.beam(f(H*i/4),g(H*(i+1)/4),.03,TILE['galv']); a.beam(g(H*i/4),f(H*(i+1)/4),.03,TILE['galv']); a.beam(f(H*(i+1)/4),g(H*(i+1)/4),.06,TILE['cream'])
    a.tube([(.0,-2.2),(R*.6,-1.8),(R*.92,-1.0),(R,0),(R,3.4),(R*.96,3.6),(R*.5,4.7),(0,5.1)],(0,0,1),(0,0,H),TILE['cream'],28,piece=(V(0,0,H+1.5),.5),uvs=2); a.tube([(.35,0),(.35,H-2)],(0,0,1),(0,0,0),TILE['cream'],10); a.tube([(R+.7,0),(R+.75,.05),(R,.05)],(0,0,1),(0,0,H),TILE['cream'],28,piece=(V(0,0,H+1.5),.5))
    for s in(-1,1):   # its name
        n=10
        for i in range(n): t0,t1=[math.radians(-90*s+(-46+92*(i+q)/n)) for q in(0,1)]; p,q=[V(math.cos(t)*(R+.03),math.sin(t)*(R+.03),H+.7) for t in(t0,t1)]; a.board(p,(0,0,1.9),q-p,(p*0+V(0,0,0))+(-V(p[0],p[1],0)*.004),TILE['signs'],1,1,uv=lambda u,v,i=i:rect('tower')(u,(i+v)/n),piece=(V(0,0,H+1.5),.5),sides=False,tint=1.)
    return a
def shed():
    a=A('shed',22); wall(a,(-2.4,-2,0),(1,0,0),(0,-1,0),4.8,lambda x:2.4+x*.18,TILE['grey'],holes=[(1.6,2.9,0,2.1)]); wall(a,(-2.4,2,0),(1,0,0),(0,1,0),4.8,lambda x:2.4+x*.18,TILE['grey']); wall(a,(-2.4,-2,0),(0,1,0),(-1,0,0),4,lambda x:2.4,TILE['grey']); wall(a,(2.4,-2,0),(0,1,0),(1,0,0),4,lambda x:3.26,TILE['grey']); sheets(a,(-2.7,-2.3,2.42),(0,1,0),(5.4,0,.97),4.6,TILE['tin'],nl=4); return a
def trunk(name,seed,H,sp):   # a tree's wood, and where its leaves hang
    a=A(name,seed); r=a.rg; L=[]
    def limb(o,d,l,rad,k):
        n=4; ps=[o]; dd=d.copy()
        for i in range(n): dd=dd+r.normal(0,.16,3)+V(0,0,.05); dd/=np.linalg.norm(dd); ps.append(ps[-1]+dd*l/n)
        for i in range(n): p,q=ps[i],ps[i+1]; r0,r1=rad*(1-.62*i/n),rad*(1-.62*(i+1)/n); a.tube([(r0,0),(r1,float(np.linalg.norm(q-p)))],q-p,p,TILE['bark'],[9,7,5,4][min(k,3)],piece=(V(0,0,H*.4),.5 if k==0 else r.random()),uvs=.4)
        if k>=3: L.append(ps[-1]); L.append(ps[2]); return
        for j in range([5,4,4][k]): i=r.integers(2 if k==0 else 1,n+1); ax=r.normal(size=3); ax[2]*=.4; e=dd*(.55 if k else .35)+ax/np.linalg.norm(ax)*sp; e/=np.linalg.norm(e); limb(ps[i],e,l*r.uniform(.55,.8),rad*(1-.62*i/n)*.72,k+1)
        limb(ps[-1],dd,l*.6,rad*.38,k+1)
    limb(V(0,0,-.2),V(.02,.03,1.),H*.42,.045*H*.75,0); a.leaves=np.array(L); return a
MK=dict(barn=barn,house=house,silo=silo,bin=gbin,pole=pole,windpump=windpump,rotor=rotor,fence=fence,bale=bale,curve=lambda:sign('curve','curve',.8,.8,1.5,15),limit=lambda:sign('limit','limit',.62,.78,1.5,16),town=lambda:sign('town','town',2.6,1.3,1.1,17,2),shield=lambda:sign('shield','shield',.62,.62,1.6,18),mailbox=mailbox,billboard=billboard,cow=cow,tower=tower,shed=shed,treea=lambda:trunk('treea',23,9,.8),treeb=lambda:trunk('treeb',24,12,.62),treec=lambda:trunk('treec',31,6.5,.95))
if __name__=='__main__':
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.render.threads_mode='FIXED'; S.render.threads=4
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sx.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-1; l.new(sx.outputs[2],mr.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.48; e[0].color=(.10,.075,.045,1); e[1].position=1; e[1].color=(.10,.15,.21,1); x=e.new(.505); x.color=(.62,.44,.27,1); x=e.new(.56); x.color=(.36,.36,.33,1); x=e.new(.66); x.color=(.13,.19,.25,1); l.new(rp.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=1.15
    from mathutils import Vector
    sd=Vector((-.80,-.42,.30)).normalized(); l_=bpy.data.lights.new('s','SUN'); o=bpy.data.objects.new('s',l_); S.collection.objects.link(o); l_.energy=0.0; l_.color=(1,.70,.42); l_.angle=.03; o.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
    gm=bpy.data.materials.new('g'); gm.use_nodes=True; gm.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(.20,.15,.07,1); bpy.ops.mesh.primitive_plane_add(size=400); bpy.context.object.data.materials.append(gm)
    wm=bpy.data.materials.new('w'); wm.use_nodes=True; q=wm.node_tree.nodes; bs=q['Principled BSDF']; bs.inputs['Base Color'].default_value=(.8,.8,.8,1); bs.inputs['Roughness'].default_value=1; bs.inputs['Specular IOR Level'].default_value=0
    os.makedirs('a',exist_ok=True)
    for name in([ONLY] if ONLY else MK):
        a=MK[name](); P,N,U,I=np.array(a.P,np.float32),np.array(a.N,np.float32),np.array(a.U,np.float32),np.array(a.I).reshape(-1,3)
        g=np.cross(P[I[:,1]]-P[I[:,0]],P[I[:,2]]-P[I[:,0]]); fl=(g*N[I].sum(1)).sum(-1)<0; I[fl]=I[fl][:,::-1]
        me=bpy.data.meshes.new(name); me.from_pydata(P.tolist(),[],I.tolist()); me.update(); me.materials.append(wm); ob=bpy.data.objects.new(name,me); S.collection.objects.link(ob)
        # the light is asked for a little off each corner, where the piece itself is, not in the crack beside the next one
        Q=np.array(a.S,np.float32); u=np.cross(N,np.where(np.abs(N[:,2:])<.8,[[0,0,1.]],[[1.,0,0]])); u/=np.linalg.norm(u,axis=1)[:,None]; w_=np.cross(N,u); T3=np.stack([Q+u*.0012,Q-u*.0006+w_*.001,Q-u*.0006-w_*.001],1).reshape(-1,3); mb=bpy.data.meshes.new('q'); mb.from_pydata(T3.tolist(),[],[(k,k+1,k+2) for k in range(0,len(T3),3)]); mb.materials.append(wm); ca=mb.color_attributes.new('b','FLOAT_COLOR','POINT'); mb.color_attributes.active_color=ca; oq=bpy.data.objects.new('q',mb); S.collection.objects.link(oq); bpy.ops.object.select_all(action='DESELECT'); oq.select_set(True); bpy.context.view_layer.objects.active=oq
        S.render.bake.use_pass_color=False; bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); c=np.empty(len(T3)*4,np.float32); ca.data.foreach_get('color',c); c=c.reshape(-1,3,4)[...,:3].mean(1); bpy.data.objects.remove(ob); bpy.data.objects.remove(oq)
        np.savez(f'a/{name}.npz',P=P,N=N,U=U,I=I,C=c,pc=np.array(a.pc,np.float32),sd=np.array(a.sd,np.float32),tint=np.array(a.tint,np.float32),leaves=getattr(a,'leaves',np.zeros((0,3)))); print(name,len(P),len(I),'light',np.percentile(c,[5,50,95]).round(2),P.min(0).round(1),P.max(0).round(1),flush=True)

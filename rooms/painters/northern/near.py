# the near hill: deep snow, a campfire with a log to sit on, a trail signpost
def nh(x,y):
    e=sm(6.0,9.5,y+.5*math.sin(x*.5+1)); z=-1.70+.16*math.sin(x*.55+1.3)+.10*fb((x*.5,y*.5,3),4)+.10*sm(2.2,5,abs(x))+.05*(y-5)-e*(y-6)*1.3
    for cx,cy,r,dp in((-1.95,5.1,.62,.07),(2.52,4.6,.20,-.06)): d=math.hypot(x-cx,y-cy); z+=-dp*(1-sm(r*.5,r*(2.4 if dp>0 else 1.6),d))
    return z
STEP=[]; 
for i in range(17):   # footprints: from the left edge to the fire, and on to the post
    t=i/16; x=lerp(-4.9,1.95,t); y=4.22+.26*math.sin(t*5.5+.4)+.55*(1-sm(0,.3,t)); s=1 if i%2 else -1; STEP.append((x+rnd.uniform(-.03,.03),y+s*.115+rnd.uniform(-.02,.02),rnd.uniform(-.14,.14)+.35*math.cos(t*5.5+.4)*.26,rnd.uniform(.85,1.1)))
def nearhill():
    def f(u,v):
        x=-9+18*u; y=1.6+11*v**1.25; z=nh(x,y)
        for a,b,l,_ in STEP:
            dx,dy=x-a,y-b
            if abs(dx)<.36 and abs(dy)<.24:
                c_,s_=math.cos(l),math.sin(l); px=(dx*c_+dy*s_)/.150; py=(-dx*s_+dy*c_)/(.056+.014*sm(-.3,1,px)-.012*math.exp(-((px+.15)/.3)**2)); q=(px*px+py*py)**1.6*(1+.25*N.noise(V((x*12,y*12,4)))); z+=-.105*_*math.exp(-q)+.016*math.exp(-(q**.31-1.35)**2/.045)*(1+N.noise(V((x*20,y*20,9))))
        return (x,y,z+.006*N.noise(V((x*14,y*14,1))))
    grid('near',1500,620,f,SNOW)
nearhill()
def snowcap(cx,cy,z,rx,ry,h,seed=0,n=20):
    def f(u,v): a=u*2*math.pi; r=math.sin(v*math.pi/2); e=1+.12*fb((math.cos(a)*2+seed,math.sin(a)*2,1),3); return (cx+math.cos(a)*rx*r*e,cy+math.sin(a)*ry*r*e,z+h*math.cos(v*math.pi/2)**.7-.02*r)
    return grid('cap',n,8,f,SNOW)
def stone_(x,y,z,s,seed,snow=True):
    def shape(p): return s*(1+.30*fb((p.x*1.1+seed,p.y*1.1,p.z*1.1),3)+.10*fb((p.x*3.7+seed,p.y*3.7,p.z*3.7),4)-.10*abs(N.noise(V((p.x*1.9,p.y*1.9+seed,p.z*1.9)))))
    b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=6,radius=1)
    for v in b.verts: p=v.co.normalized(); v.co=p*shape(p); v.co.z*=.72
    me=bpy.data.meshes.new('st'); b.to_mesh(me); b.free(); me.materials.append(ROCK); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); put(me,Matrix.Translation((x,y,z)))
    if snow:   # what lies on it, thickest on top, with a ragged edge
        b=bmesh.new(); bmesh.ops.create_icosphere(b,subdivisions=5,radius=1); kill=[]
        for v in b.verts:
            p=v.co.normalized(); e=p.z-.52-.35*fb((p.x*1.7+seed,p.y*1.7,5),3)+.16*(p.y-.2)
            if e<-.10: kill.append(v)
            q=p*shape(p); q.z*=.72; v.co=q+V((0,0,.034*max(0,min(1,(e+.02)/.30))**.6-.012))
        bmesh.ops.delete(b,geom=kill,context='VERTS'); me=bpy.data.meshes.new('ss'); b.to_mesh(me); b.free(); me.materials.append(SNOW); me.polygons.foreach_set('use_smooth',[True]*len(me.polygons)); put(me,Matrix.Translation((x,y,z)))
FX,FY=-1.95,5.1; FZ=nh(FX,FY)
for i in range(12): a=i*.5236+.12*math.sin(i*2.3); stone_(FX+.47*math.cos(a),FY+.42*math.sin(a),FZ+.04,.112+.030*math.sin(i*4.1),i*3.3,i%3!=1)
P_=[]
for i in range(7): a=i*.9+.3; b=(FX+.33*math.cos(a),FY+.30*math.sin(a),FZ+.03); P_.append((*tube(b,(FX-.07*math.cos(a+.4),FY-.07*math.sin(a+.4),FZ+.36+.05*(i%3)),.046,.026,18),0))
for i in range(4): a=i*1.7; P_.append((*tube((FX+.30*math.cos(a),FY+.26*math.sin(a),FZ+.06),(FX-.26*math.cos(a),FY-.22*math.sin(a),FZ+.10),.05,.045,18),0))
put(join(P_,'logs',[CHAR]))
# a log to sit on, with snow along it, and split wood
def logbark(a,b,r,seed,nu=200,nv=170):
    a,b=V(a),V(b); d=(b-a); L=d.length; d.normalize(); s=d.orthogonal().normalized(); t=d.cross(s)
    def rad(q,v):   # ridges that run along it and split and join
        w=q+.10*N.noise(V((math.cos(q)*2,math.sin(q)*2+seed,v*L*2.5))); g=abs(N.noise(V((math.cos(w)*6.5,math.sin(w)*6.5+seed,v*L*1.6))))+.5*abs(N.noise(V((math.cos(w)*13,math.sin(w)*13+seed,v*L*4)))); return r*(1+.035*N.noise(V((math.cos(q)*1.2,math.sin(q)*1.2,v*L*1.3+seed)))+.115*min(.55,g)-.03)
    def f(u,v): q=u*2*math.pi; return tuple(a+d*(v*L)+(s*math.cos(q)+t*math.sin(q))*rad(q,v))
    grid('log',nu,nv,f,BARK)
    for e,v_,o in((a,0,-1),(b,1,1)):   # the cut: rings, cracks, a rim of bark
        nr=26; vs=[]; na=96
        for j in range(nr+1):
            k=j/nr
            for i in range(na): q=i*2*math.pi/na; R_=rad(q,v_)*k*.995; h=.0016*math.sin(k*r*560+2*N.noise(V((math.cos(q)*k*2+seed,math.sin(q)*k*2,1))))-.012*max(0,1-abs(((q*3/6.283+seed)%1)-.5)*26)*k*(1-k)*2; vs.append(tuple(e+(s*math.cos(q)+t*math.sin(q))*R_+d*o*h))
        fs=[(j*na+i,j*na+(i+1)%na,(j+1)*na+(i+1)%na,(j+1)*na+i) for j in range(nr) for i in range(na)]; me=mesh('end',vs,fs,CUT); me.materials.append(BARK); me.polygons.foreach_set('material_index',[1 if n//na>=nr-2 else 0 for n in range(len(fs))]); put(me)
CUT=mat('cut',(.30,.19,.105),.8,.002,40,alt=(.42,.29,.17))
def seat(x0,y0,x1,y1,r_,seed,sn=True):
    za=nh((x0+x1)/2,(y0+y1)/2)+r_*.72; logbark((x0,y0,za),(x1,y1,za+.01),r_,seed); dx,dy=x1-x0,y1-y0; L=math.hypot(dx,dy); ux,uy=dx/L,dy/L; vx,vy=-uy,ux
    if sn:
        def f(u,v): a=(v-.5)*2*1.05; e=(1-abs(2*u-1)**14); th=(.075+.045*fb((u*L*3,v*1.5,seed),3))*e*(1-abs(2*v-1)**3); q=r_+th; return (x0+ux*L*(.015+.97*u)+vx*math.sin(a)*q,y0+uy*L*(.015+.97*u)+vy*math.sin(a)*q,za+math.cos(a)*q)
        grid('sl',70,22,f,SNOW)
seat(-3.55,4.95,-3.05,6.25,.19,2)
PX=3.75
for (x0,rr) in((-.26,0),(-.09,0),(.08,0),(.25,0),(-.175,1),(-.0,1),(.16,1),(-.09,2),(.08,2)):
    y0=5.55+.03*math.sin(x0*31); z=nh(PX,5.6)+.07+.145*rr; logbark((PX+x0,y0,z),(PX+x0+.02,y0+.55,z),.083,x0*7+rr,90,60)
def f(u,v):   # the snow on the pile
    x=lerp(-.36,.36,u); y=lerp(5.60,6.12,v); k=x/.36; top=.45-.30*max(0,abs(k)-.25)**1.1; ed=(1-abs(2*u-1)**6)*(1-abs(2*v-1)**6); return (PX+x,y,nh(PX,5.6)+top-.03+.10*ed**.6+.03*fb((u*4,v*3,9),3))
grid('ls2',50,26,f,SNOW)
# ---------- the signpost ----------
QX,QY=2.52,4.6; QZ=nh(QX,QY); BD={}   # BD: the places of what the page writes on: four corners each, from the top left round
def plank(name,x0,x1,z0,z1,y,tip=0,tilt=0,th=.030,m=WOOD,seed=1,snow=True):
    cx,cz=(x0+x1)/2,(z0+z1)/2; c,s=math.cos(tilt),math.sin(tilt); R=lambda x,z:(cx+(x-cx)*c-(z-cz)*s,cz+(x-cx)*s+(z-cz)*c); h=(z1-z0)/2; n=26; up=[];dn=[]
    for i in range(n+1):
        t=i/n; x=lerp(x0,x1,t); k=h
        if tip>0: k=h*min(1,(x1-x)/(h*1.05)+.02)
        if tip<0: k=h*min(1,(x-x0)/(h*1.05)+.02)
        j=.0035*N.noise(V((x*9,seed,0))); up.append((x,cz+k+j)); dn.append((x,cz-k+.0035*N.noise(V((x*9,seed,5)))))
    ring=up+dn[::-1]; vs=[]
    for yy in(y-th/2,y+th/2): vs+=[(R(*p)[0],yy,R(*p)[1]) for p in ring]
    q=len(ring); fs=[tuple(range(q))[::-1],tuple(range(q,2*q))]+[(i,(i+1)%q,q+(i+1)%q,q+i) for i in range(q)]; o=put(mesh(name,vs,fs,m,False),name=name); b=o.modifiers.new('b','BEVEL'); b.width=.004; b.segments=2; b.limit_method='ANGLE'
    BD[name]=[[R(x0,z1)[0],y-th/2-.001,R(x0,z1)[1]],[R(x1,z1)[0],y-th/2-.001,R(x1,z1)[1]],[R(x1,z0)[0],y-th/2-.001,R(x1,z0)[1]],[R(x0,z0)[0],y-th/2-.001,R(x0,z0)[1]]]
    if snow:
        def f(u,v):
            t=.02+.96*u; i=min(n-1,int(t*n)); f_=t*n-i; x=lerp(up[i][0],up[i+1][0],f_); z=lerp(up[i][1],up[i+1][1],f_); a,b=R(x,z); e=(1-abs(2*u-1)**12); w=math.pi*v; return (a,y-math.cos(w)*(th*.62+.008),b-.006+math.sin(w)*e*(.036+.022*fb((x*7,seed,2),3)))
        grid(name+'s',60,10,f,SNOW)
def shaft():
    def f(u,v): q=u*2*math.pi; r=.056*(1+.05*N.noise(V((math.cos(q)*2,math.sin(q)*2,v*5)))+.05*math.sin(q*7+v*2)); return (QX+math.cos(q)*r+.012*math.sin(v*4),QY+math.sin(q)*r,QZ-.1+v*(2.0))
    grid('post',40,60,f,BARK)
shaft(); snowcap(QX+.01,QY,QZ+1.885,.085,.085,.10,4)
plank('next',QX-.16,QX+.60,QZ+1.56,QZ+1.78,QY-.085,1,.045,seed=2); plank('back',QX-.62,QX+.14,QZ+1.27,QZ+1.49,QY-.085,-1,.035,seed=5); plank('marks',QX-.33,QX+.33,QZ+.99,QZ+1.19,QY-.085,0,-.02,seed=8)
plank('thermo',QX-.075,QX+.075,QZ+.36,QZ+.92,QY-.080,0,.0,.026,seed=11)
for nm,xs in(('next',(-.03,.03)),('back',(-.03,.03)),('marks',(-.03,.03))):
    b=BD[nm]; mx=QX; mz=(b[0][2]+b[2][2])/2
    for dz in(-.055,.055): put(join([(*tube((mx,QY-.108,mz+dz),(mx,QY-.095,mz+dz),.011,.011,12),0)],'nail',[IRON]))
ENAM=mat('enamel',(.62,.62,.56),.25,.002,30,alt=(.70,.70,.64))
b=BD['marks']; BD['mk']=[]
for i in range(3):
    x=QX-.215+.215*i; z=(b[0][2]+b[2][2])/2-(x-QX)*.02; vs=[(x+.080*math.cos(a*math.pi/24),QY-.106-(.006 if r else 0),z+.080*math.sin(a*math.pi/24)) for r in(0,1) for a in range(48)]; o=put(mesh('mk',vs,[tuple(range(48,96))]+[(a,(a+1)%48,48+(a+1)%48,48+a) for a in range(48)],ENAM,False)); BD['mk'].append([x,QY-.1125,z])
    for s in(-1,1): put(join([(*tube((x,QY-.118,z+s*.066),(x,QY-.10,z+s*.066),.006,.006,8),0)],'n2',[IRON]))
q=BD['thermo']; put(join([(*box(QX-.040,QX+.040,QY-.103,QY-.093,q[2][2]+.045,q[0][2]-.045),0)],'plate',[ENAM])); GLASS=mat('glass',(.55,.55,.55),.1); put(join([(*tube((QX+.008,QY-.106,q[2][2]+.085),(QX+.008,QY-.106,q[0][2]-.075),.0075,.0075,10),0)],'gl',[GLASS])); put(join([(*tube((QX+.008,QY-.106,q[2][2]+.055),(QX+.008,QY-.106,q[2][2]+.095),.016,.013,14),0)],'bulb',[mat('red',(.45,.01,.01),.2)])); BD['tube']=[[QX+.008,QY-.115,q[2][2]+.09],[QX+.008,QY-.115,q[0][2]-.08]]
def fir(seed,h):   # near enough to see its twigs: boughs that carry sprays of needles, each with its own snow
    r=random.Random(seed); P=[(*tube((0,0,-1),(0,0,h*.97),h*.020,.012,14),0)]; nd=[];nf=[];sv=[];sf=[]
    def spray(o,d,l,up):   # a flat fan of needled twigs
        s_=V((-d.y,d.x,0)); s_=s_.normalized() if s_.length>1e-4 else V((1,0,0))
        for sgn in(-1,0,1):
            dd=(d+s_*sgn*.62).normalized(); ll=l*(1 if sgn==0 else .72); n=5; w=.045+.10*ll*.35; k=len(nd); q=len(sv)
            for i in range(n+1):
                t=i/n; c=o+dd*(ll*t)+V((0,0,-.22*ll*t*t)); ww=w*math.sin(math.pi*min(1,.18+t*.80))*(1.25 if i%2 else .8); sd=V((-dd.y,dd.x,0)); hh=.035*math.sin(math.pi*min(1,.12+t*.85))*up+.004
                nd.extend([tuple(c-sd*ww-V((0,0,ww*.55))),tuple(c+V((0,0,.004))),tuple(c+sd*ww-V((0,0,ww*.55)))]); e=ww*r.uniform(.62,.98); sv.extend([tuple(c-sd*e+V((0,0,.012-e*.45))),tuple(c+V((r.uniform(-.01,.01),0,hh+.018))),tuple(c+sd*e+V((0,0,.012-e*.45)))])
            for i in range(n):
                for a in(0,1): nf.append((k+i*3+a,k+i*3+a+1,k+i*3+a+4,k+i*3+a+3)); (sf.append((q+i*3+a,q+i*3+a+1,q+i*3+a+4,q+i*3+a+3)) if up>.15 else None)
    nw=int(h*5.2)
    for w in range(nw):
        t=(w+r.random()*.7)/nw; z=h*(.03+.95*t); L=h*.25*(1-t)**.85+.12; nb=max(5,int(12-6*t)); a0=r.random()*6.3
        for b in range(nb):
            a=a0+b*2*math.pi/nb+r.uniform(-.28,.28); l=L*r.uniform(.72,1.12); up=max(0,r.gauss(.95,.45)); d=V((math.cos(a),math.sin(a),0)); s_=V((-d.y,d.x,0)); m=max(3,int(l/.17)); dr=lerp(.55,.12,t)
            for i in range(1,m+1):
                q=i/m; c=d*(l*q)+V((0,0,z-dr*l*q**1.6+.08*l*max(0,q-.65))); ln=(.16+.30*l*(1-q)*.8+.10)*r.uniform(.8,1.15)
                for sg in((-1,1) if i<m else (0,)): dd=(d*(.75 if sg else 1)+s_*sg*.85+V((0,0,-.25))).normalized(); spray(c,dd,ln,up)
            P.append((*tube((0,0,z),tuple(d*(l*.95)+V((0,0,z-dr*l*.92))),.010+.012*l,.004,5,False),0))
    P.append((nd,nf,1)); P.append((sv,sf,2)); return join(P,'fir',[BARK,PINE,SNOW])
# a big fir at each side, near, half in the picture
for x,y,h,sd in((-9.3,8.8,9.5,31),(9.2,8.7,8.5,32),(-11.5,13.5,11,33),(11.3,13.0,10.5,34)):
    put(fir(sd,h),Matrix.Translation((x,y,nh(x,min(y,7))-1.2-.35*max(0,y-8))))
gr=lambda x0,x1,y0,y1:[[[round(v,5) for v in pix((lerp(x0,x1,i/12),lerp(y0,y1,j/5),nh(lerp(x0,x1,i/12),lerp(y0,y1,j/5))))] for i in range(13)] for j in range(6)]
DATA.update(now=gr(-.62,1.88,5.72,4.62),glyph=gr(-1.36,-.80,5.42,4.70),board=BD,fire=[FX,FY,FZ],post=[QX,QY,QZ])

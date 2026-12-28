# Arena: you are in the crowd, on somebody's shoulders, and look at the stage. x right, y away, z up, metres; the eye is at 0,0,0; the hall's floor 3.0 under it, the stage's 1.5.
# show.py look|data|all|col [spp] [width] [parts...]   lights: red = the big screens, green = the lamps behind the stage, blue = the front light on the stage and the house lights over the people
import bpy,sys,os,math,random,json,time
import numpy as np
from multiprocessing import Pool
sys.path.insert(0,'/home/user/lab/ar'); from people import person
from mathutils import Vector as V,Matrix,noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 24; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; ONLY=sys.argv[4:]; OUT='/home/user/lab/ar/out2/'; os.makedirs(OUT,exist_ok=True)
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.57; SF,HF=-1.5,-3.0
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=3; S.cycles.diffuse_bounces=1; S.cycles.glossy_bounces=2; S.cycles.sample_clamp_indirect=4; S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.shift_y=(HV-.5)/AS; cam.clip_start=.1; cam.clip_end=300; co.rotation_euler=(math.pi/2,0,0); cam.dof.use_dof=True; cam.dof.focus_distance=21.; cam.dof.aperture_fstop=cam.lens/1000/.026
def pix(p): return p[0]*F/p[1],HV-p[2]*F/p[1]
rnd=random.Random(5); lerp=lambda a,b,t:a+(b-a)*t; T=Matrix.Translation; RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X'); RY=lambda a:Matrix.Rotation(a,4,'Y'); SC=lambda s:Matrix.Scale(s,4)
GREY=MODE not in('col','look'); HUE=MODE=='col'   # the light is baked with everything as grey as it is bright; what colour a thing has is on a second plate
shade=lambda c:tuple([max(c)]*3) if GREY else tuple(q/max(max(c),1e-4) for q in c) if HUE else tuple(c)
def glow(m,col=None):
    n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); e=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0],o.inputs[0])
    if col: e.inputs[0].default_value=(*col,1)
    else: q=n.new('ShaderNodeObjectInfo'); l.new(q.outputs['Color'],e.inputs[0])
    return m
def mat(name,col,rough=.6,obj=False,spec=.4,bump=0,scale=30,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; col=shade(col)
    if HUE: return glow(m,None if obj else col)
    n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Base Color'].default_value=(*col,1)
    if obj: o=n.new('ShaderNodeObjectInfo'); l.new(o.outputs['Color'],b.inputs['Base Color'])
    if metal: b.inputs['Metallic'].default_value=metal
    if bump: t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=6; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=bump; l.new(t.outputs[0],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
    return m
def put(me,M=Matrix(),g='bg',col=None): o=bpy.data.objects.new('o',me); o.matrix_world=M; C.objects.link(o); o['g']=g; o.color=(*shade(col or (.5,.5,.5)),1); return o
def mesh(vs,fs,m,smooth=False): me=bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in vs],[],fs); [me.materials.append(q) for q in(m if isinstance(m,list) else [m])]; me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.update(); return me
def box(b,m,g='bg',bev=0,M=Matrix(),col=None):
    x0,x1,y0,y1,z0,z1=b; o=put(mesh([(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m),M,g,col)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
def tube(a,b,r,m,g='bg',n=10,r2=None,M=Matrix(),caps=True):
    a,b=V(a),V(b); r2=r if r2 is None else r2; d=(b-a).normalized(); s=d.orthogonal().normalized(); t=d.cross(s); vs=[p+(s*math.cos(q*2*math.pi/n)+t*math.sin(q*2*math.pi/n))*rr for p,rr in((a,r),(b,r2)) for q in range(n)]; me=mesh(vs,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+([tuple(range(n))[::-1],tuple(range(n,2*n))] if caps else []),m,True)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    return put(me,M,g)
# ---------- people: every one of the near ones is somebody else ----------
CLO=[(.02,.02,.022),(.02,.02,.022),(.02,.02,.024),(.03,.03,.035),(.08,.08,.085),(.22,.22,.22),(.16,.02,.02),(.02,.04,.12),(.02,.08,.06),(.08,.03,.11),(.05,.055,.06)]
PM=[mat('skin',(.30,.19,.135),.5),mat('hair',(.03,.02,.015),.75,spec=.15),mat('shirt',(.1,.1,.1),.85,obj=True),mat('pants',(.03,.035,.05),.85),mat('dark',(.02,.012,.010),.3),mat('mouth',(.26,.07,.06),.4)]
SK=[(.46,.29,.21),(.36,.22,.15),(.24,.14,.09),(.12,.065,.04),(.52,.35,.27)]; HR=[(.018,.013,.010),(.022,.015,.011),(.045,.026,.016),(.06,.034,.02),(.11,.065,.034),(.24,.165,.09),(.09,.026,.013),(.02,.02,.022)]
POSE=(['up2']*9+['up1']*10+['film']*9+['v']*6+['over']*4+['clap']*4+['idle']*18); POSF=(['up2']*9+['up1']*9+['v']*3+['film']*7+['clap']*4+['idle']*32)
def job(a): i,p,h,res=a; v,f,mt,inf=person(i,p,h,res); return v.astype(np.float32),f.astype(np.int32),mt.astype(np.int8),{k:[float(x) for x in q[0]] for k,q in inf['hands'].items()},(inf['hat'],inf['lg'],inf['bald'],[float(x) for x in inf['head']])
def crew(name,L):
    fn=OUT+name+'.npy'
    if os.path.exists(fn): return np.load(fn,allow_pickle=True)
    with Pool(4) as p: q=p.map(job,L,1)
    A=np.empty(len(q),object); A[:]=q; np.save(fn,A,allow_pickle=True); return A
t0=time.time(); NR="n1"; near=crew(NR,[(i*13+5,p,1.58+.024*((i*7)%11),.0105) for i,p in enumerate(POSE)]); far=crew('far',[(i*17+400,p,1.60+.02*(i%9),.026) for i,p in enumerate(POSF)])
def pm(q,i):
    v,f,mt,h=q[:4]; r=random.Random(i); ms=list(PM); ms[0]=mat(f's{i}',r.choice(SK),.5); hc=r.choice(HR); ms[1]=mat(f'h{i}',r.choice(CLO) if q[4][0] else hc,.85,spec=.12); me=mesh(v.tolist(),f.tolist(),ms,True); me.polygons.foreach_set('material_index',mt.astype(int).tolist()); return me
def hairs(q,i):   # real strands on the heads that are near: that is what a lamp behind somebody shows
    v,f,mt,h,(hat,lg,bald,hd)=q
    if hat or bald: return None
    r=np.random.default_rng(i); f=f[mt==1]; tri=v[f]; n=np.cross(tri[:,1]-tri[:,0],tri[:,2]-tri[:,0]); ar=np.linalg.norm(n,axis=1); n/=ar[:,None]+1e-9; K=9000 if lg else 7000; k=r.choice(len(f),K,p=ar/ar.sum()); w=r.dirichlet((1,1,1),K); p0=(tri[k]*w[...,None]).sum(1); nn=n[k]; hd=np.array(hd)
    if ((p0-hd)*nn).sum(1).mean()<0: nn=-nn
    rr=random.Random(i); kind=rr.random(); L=(r.uniform(.05,.13,K) if lg else r.uniform(.012,.030,K)*(1+kind)); down=np.array([0,0,-1.]); clump=np.sin(p0*np.array([70,60,45])+i)*.5; wild=.10+.25*kind; P=np.zeros((K,5,3)); d=nn*(.35 if lg else .55)+clump*.35+r.normal(0,wild,(K,3)); d+=down*(.9 if lg else .25); d/=np.linalg.norm(d,axis=1)[:,None]; P[:,0]=p0-nn*.004
    for a in range(1,5): P[:,a]=P[:,a-1]+d*(L/4)[:,None]; d=d+down*(.45 if lg else .16)+r.normal(0,.08,(K,3)); d/=np.linalg.norm(d,axis=1)[:,None]
    fly=r.random(K)<.02; cu=bpy.data.hair_curves.new('h'); cu.add_curves([5]*K); cu.attributes['position'].data.foreach_set('vector',P.astype(np.float32).ravel()); a=cu.attributes.new('radius','FLOAT','POINT'); a.data.foreach_set('value',np.tile(np.array([1.1,1.1,1.,.8,.3])*.00115,K).astype(np.float32)); c=random.Random(i).choice(SK) and None
    m=bpy.data.materials.new('hs'); m.use_nodes=True; nt=m.node_tree; nt.nodes.clear(); b=nt.nodes.new('ShaderNodeBsdfHairPrincipled'); b.parametrization='COLOR'; q2=random.Random(i); q2.choice(SK); hc=shade(q2.choice(HR)); b.inputs['Color'].default_value=(*[min(1,e*1.15) for e in hc],1); b.inputs['Roughness'].default_value=.38; b.inputs['Radial Roughness'].default_value=.45; o=nt.nodes.new('ShaderNodeOutputMaterial'); nt.links.new(b.outputs[0],o.inputs[0]); HUE and glow(m,hc); cu.materials.append(m); return cu
NEAR=[(p,pm(q,i),q[3],hairs(q,i)) for i,(p,q) in enumerate(zip(POSE,near))]; FAR=[pm(q,900+i) for i,q in enumerate(far)]; print('people',round(time.time()-t0),flush=True)
ROW=[(3.55,4.05),(4.7,5.25),(5.9,6.5),(7.15,7.75,8.35),(9.0,9.65,10.3,11.0,11.7),(12.4,13.1,13.8,14.5,15.2,15.9,16.6,17.3,17.9)]; FAR_Y=[3.9,5.0,6.2,7.7,10.3,15.]; bag=[]; PHONE=[]
def somebody(cond):
    global bag
    for k in range(200):
        if not bag: bag=list(range(len(NEAR))); rnd.shuffle(bag)
        i=bag.pop()
        if cond(NEAR[i][0]): return i
    return 0
for r,ys in enumerate(ROW):
    for y in ys:
        x=-1.28*y/F+rnd.random()*.4
        while x<1.28*y/F:
            X,Y=x+rnd.uniform(-.06,.06),y+rnd.uniform(-.16,.16); yaw=math.pi+rnd.uniform(-.30,.30)+math.atan2(X,Y)*.35; s=rnd.uniform(.95,1.05); col=rnd.choice(CLO); q=rnd.random()
            mid=abs(X/Y*F)<.60
            if r<4:
                calm_=r==0 or (mid and rnd.random()<.62); i=somebody((lambda p:p in('idle','clap')) if r==0 and q<.75 else (lambda p:p in('idle','clap','film')) if calm_ else (lambda p:True)); p,me,h,hs=NEAR[i]; M=T((X,Y,HF))@RZ(yaw)@SC(s); put(me,M,f'row{r}',col); hs and put(hs,M,f'row{r}')
                if p=='film':
                    k,c=max(((k,c) for k,c in h.items()),key=lambda e:-abs(e[1][0]) ) if rnd.random()<0 else min(h.items(),key=lambda e:abs(e[1][0])) ; land=rnd.random()<.45; w,hh=(.158,.076) if land else (.076,.158); L=M@T(V(c)+V((0,.010,.030+hh/2)))@RX(rnd.uniform(-.16,.04))@RY(rnd.uniform(-.07,.07)); box((-w/2,w/2,-.0045,.0045,-hh/2,hh/2),PM[4],f'row{r}',.004,L)
                    PHONE.append(dict(row=r,far=Y,q=[[round(e,5) for e in pix(L@V((a*(w/2-.004),.0055,b*(hh/2-.004))))] for a,b in((1,1),(-1,1),(-1,-1),(1,-1))],land=int(land),u=round(pix(L@V((0,0,0)))[0],4)))
            else: put(rnd.choice(FAR),T((X,Y,HF))@RZ(yaw)@SC(s),f'row{r}',col)
            x+=rnd.uniform(.46,.64)
# ---------- the stage ----------
CON=mat('con',(.035,.035,.04),.8); BLK=mat('blk',(.012,.012,.014),.45); GRIL=mat('gril',(.022,.022,.025),.55,bump=.002,scale=220); MET=mat('met',(.32,.32,.34),.32,metal=.9); CHR=mat('chr',(.75,.75,.78),.16,metal=1.); DRP=mat('drp',(.010,.010,.012),.9); FLR=mat('floor',(.016,.016,.018),.16,spec=.6,bump=.0006,scale=2.); RED=mat('red',(.32,.012,.010),.18,spec=.7); SKN=mat('skn',(.70,.68,.62),.5); BRS=mat('brs',(.80,.52,.16),.24,metal=1.); WOD=mat('wod',(.16,.07,.03),.4)
box((-60,60,-6,80,HF-.2,HF),CON); box((-13,13,18.9,31,SF-.10,SF),FLR,'st'); box((-13,13,18.95,31,HF,SF-.10),DRP); box((-13,13,18.87,18.91,SF-.12,SF+.004),MET,'st',.004)
# the big screens: twelve panels on winches, the outer ones turned a little toward the middle
COLS,ROWS=4,3; TW,TH,GX,GZ=4.95,2.10,.20,.16; ZT=8.42; TILE=[]
def panel(M,w,h,g='bg'): box((-w/2-.05,w/2+.05,.006,.16,-h/2-.05,h/2+.05),BLK,g,.01,M); [box((-w/2+w*i/5-.02,-w/2+w*i/5+.02,.16,.26,-h/2,h/2),MET,g,0,M) for i in range(6)]
for j in range(ROWS):
    for i in range(COLS):
        a=(i-1.5); x=a*(TW+GX); z=ZT-TH/2-j*(TH+GZ); yaw=-a*.075; y=22.3-abs(a)*.42-(.0 if (i+j)%2 else .22); M=T((x,y,z))@RZ(yaw); panel(M,TW,TH); TILE.append(dict(q=[[round(e,4) for e in M@V((u*TW/2,0,v*TH/2))] for u,v in((-1,1),(1,1),(1,-1),(-1,-1))],row=j,col=i,M=M))
for i in range(COLS):   # what they hang from
    for s in(-1.7,1.7): x=(i-1.5)*(TW+GX)+s; tube((x,22.5,ZT),(x,22.5,14),.012,MET,n=5)
RIB=dict(x0=-10.25,x1=10.25,y=21.35,z0=.42,z1=1.16); box((-10.33,10.33,21.36,21.55,.34,1.24),BLK,'bg',.01)
for x in(-10.2,-5.1,5.1,10.2): tube((x,21.6,SF),(x,21.6,1.),.05,MET,n=8)
box((-19,19,29.5,29.6,HF,14),DRP); [box((s*19-.05,s*19+.05,24,30,HF,14),DRP) for s in(-1,1)]
def truss(a,b,s=.5,g='bg'):
    a,b=V(a),V(b); d=(b-a); L=d.length; d.normalize(); u=V((0,0,1)) if abs(d.z)<.5 else V((0,1,0)); w=d.cross(u).normalized(); u=w.cross(d); P=[(u*q+w*k)*s/2 for q,k in((1,1),(1,-1),(-1,-1),(-1,1))]; [tube(a+p,b+p,.026,MET,g,7) for p in P]; n=max(1,round(L/s))
    for i in range(n):
        for k in range(4): p,q=P[k],P[(k+1)%4]; A,B=a+d*(L*i/n),a+d*(L*(i+1)/n); tube(A+(p if i%2 else q),B+(q if i%2 else p),.012,MET,g,5)
LAMP=[]
def mover(x,y,z,up,g='bg'):   # a lamp that can turn: yoke and head
    s=1 if up else -1; box((x-.17,x+.17,y-.15,y+.15,min(z,z+s*.16),max(z,z+s*.16)),BLK,g,.02); [box((x+k*.17-.02,x+k*.17+.02,y-.05,y+.05,min(z+s*.14,z+s*.5),max(z+s*.14,z+s*.5)),BLK,g,.01) for k in(-1,1)]; tube((x,y+.17,z+s*.40),(x,y-.17,z+s*.36),.135,BLK,g,20,.155); LAMP.append([round(x,3),y-.18,round(z+s*.36,3),1 if up else 0])
truss((-12.5,24.6,8.9),(12.5,24.6,8.9)); truss((-13,20.2,9.6),(13,20.2,9.6)); [truss((s*12.6,20.2,HF),(s*12.6,20.2,9.6)) for s in(-1,1)]; [truss((s*12.4,20.2,9.6),(s*12.4,24.6,9.0)) for s in(-1,1)]
for i in range(9): mover(-10.8+2.7*i,20.2,9.3,False)
for i in range(6): mover((-9.6,-6.9,-4.0,4.0,6.9,9.6)[i],23.4,SF+.02,True)
for z in(-.2,1.7,3.6,5.5): [mover(s*12.6-.0,19.85,z,False) for s in(-1,1)]
# the loudspeakers that hang left and right, each with a strip of light down its side
PA=[]
for s in(-1,1):
    x,y,z=s*11.45,19.6,7.75; ang=.03; st=[]
    for i in range(13):
        M=T((x,y,z))@RZ(-s*.10)@RX(ang); box((-.52,.52,0,.55,-.395,-.005),BLK,'bg',.02,M); box((-.40,.40,-.012,.02,-.375,-.025),GRIL,'bg',.004,M); [box((q*.46-.028,q*.46+.028,-.018,.02,-.37,-.03),BLK,'bg',.004,M) for q in(-1,1)]
        st.append([[round(e,4) for e in M@V((-s*.46+q*.017,-.024,zz))] for q,zz in((-1,-.045),(1,-.045),(1,-.355),(-1,-.355))]); q=M@V((0,0,-.40)); x,y,z=q; ang+=.012+.0035*i
    tube((s*11.45,19.9,7.7),(s*11.45,19.9,14),.02,MET); PA.append(st); VZ=(x,y,z)
    if s==1: box((x-.56,x+.56,y+.02,y+.14,z-.50,z-.07),BLK,'bg',.01); VOL=dict(x0=round(x-.52,3),x1=round(x+.52,3),y=round(y+.015,3),z0=round(z-.47,3),z1=round(z-.10,3))
# the signs on the stage: round boxes with bulbs or glass tubes on their faces
SIGNS={}
BLB=mat('blb',(.50,.46,.38),.12,spec=.9)
def ico(c,r,g):
    n,m=8,5; vs=[(c[0]+r*math.sin(a*math.pi/m)*math.cos(b*2*math.pi/n),c[1]-r*.9*math.sin(a*math.pi/m)*math.sin(b*2*math.pi/n),c[2]+r*math.cos(a*math.pi/m)) for a in range(m+1) for b in range(n)]; return vs,[(a*n+b,a*n+(b+1)%n,a*n+n+(b+1)%n,a*n+n+b) for a in range(m) for b in range(n)]
def roundel(n,x,y,r,yaw=0):
    z=SF+.10+r; M=T((x,y,z))@RZ(yaw); tube((0,.26,0),(0,0,0),r,BLK,'st',72,M=M); 
    k=72; vs=[(math.cos(a*2*math.pi/k)*q,p,math.sin(a*2*math.pi/k)*q) for q,p in((r-.045,-.004),(r-.045,-.060),(r+.014,-.060),(r+.014,.02)) for a in range(k)]; put(mesh(vs,[(l*k+a,l*k+(a+1)%k,l*k+k+(a+1)%k,l*k+k+a) for l in range(3) for a in range(k)],CHR,True),M,'st'); [box((s*r*.55-.03,s*r*.55+.03,.0,.30,-r-.10,-r*.80),MET,'st',0,M) for s in(-1,1)]; box((-r*.75,r*.75,-.08,.42,-r-.10,-r-.05),BLK,'st',.01,M)
    P={}; big=n in('back','play','next'); inside={}
    if big:
        st=.118*r/.72*.92; tri=lambda a,b,d:(-.40*r<a*d<.46*r and abs(b)<(.46*r-a*d)*.60)
        if n=='play': P['play']=[(a,b) for a in np.arange(-.40*r+.02,.50*r,st*.90) for b in np.arange(-6,7)*st if abs(b)<=(.50*r-a)*.60+.004]; P['pause']=[(s*.235*r+q*st*.5,b*st) for s in(-1,1) for q in(-1,1) for b in np.arange(-3,4)*1.0]
        else:
            d=1 if n=='next' else -1; P[n]=[(d*(a-.10*r),b) for a in np.arange(-.36*r,.44*r,st*.90) for b in np.arange(-6,7)*st if abs(b)<=(.42*r-a)*.62+.004]+[(d*.43*r,b*st) for b in np.arange(-3,4)*1.0]
        m=max(18,round(2*math.pi*(r-.10)/.17)); P['ring']=[((r-.105)*math.cos(q*2*math.pi/m),(r-.105)*math.sin(q*2*math.pi/m)) for q in range(m)]; vs=[];fs=[]
        for q in P.values():
            for a,b in q: v,f=ico((a,-.022,b),.027*r/.8,'st'); k0=len(vs); vs+=v; fs+=[tuple(e+k0 for e in g) for g in f]
        put(mesh(vs,fs,BLB,True),M,'st')
    SIGNS[n]=dict(at=[x,y,z],r=r,yaw=yaw,bulbs={k:[[round(e,5) for e in pix(M@V((a,-.05,b)))] for a,b in q] for k,q in P.items()},face=[[round(e,4) for e in M@V((u*r*.72,-.012,v*r*.72))] for u,v in((-1,1),(1,1),(1,-1),(-1,-1))],br=round(.027*r/.8*F/y,5))
for n,x,y,r,yw in(('back',-2.35,20.0,.76,.05),('play',0,19.85,.90,0),('next',2.35,20.0,.76,-.05),('like',4.55,20.0,.54,-.08),('shuffle',6.0,20.1,.54,-.10),('repeat',7.45,20.0,.54,-.13)): roundel(n,x,y,r,yw)
# a drum kit on its riser, amplifiers, microphones, wedges, cables
def drum(x,y,z,r,h,m,ax=(0,0,1),g='st'):
    a=V(ax).normalized(); c=V((x,y,z)); tube(c-a*h/2,c+a*h/2,r,m,g,40); [tube(c+a*q*(h/2-.012),c+a*q*(h/2+.012),r+.012,CHR,g,40) for q in(-1,1)]; [tube(c+a*q*(h/2+.012),c+a*q*(h/2+.016),r-.008,SKN,g,40) for q in(-1,1)]
def cymbal(x,y,z,r,ti,base): M=T((x,y,z))@RY(ti[0])@RX(ti[1]); tube((0,0,-.012),(0,0,.020),r,BRS,'st',40,.05,M=M); tube((0,0,.018),(0,0,.045),.05,BRS,'st',20,.02,M=M); tube((x,y,z),(x,y+.05,base),.011,CHR,'st',8)
RX_,RYY,RZT=-6.6,20.9,SF+.36; box((RX_-1.55,RX_+1.55,RYY-1.1,RYY+1.2,SF,RZT),BLK,'st',.01); box((RX_-1.55,RX_+1.55,RYY-1.115,RYY-1.10,RZT-.05,RZT),MET,'st')
drum(RX_,RYY-.35,RZT+.30,.29,.42,RED,(0,1,0)); drum(RX_-.26,RYY-.28,RZT+.82,.155,.22,RED,(.1,-.35,1)); drum(RX_+.24,RYY-.28,RZT+.84,.17,.24,RED,(-.1,-.35,1)); drum(RX_+.72,RYY+.05,RZT+.44,.21,.36,RED,(-.05,-.12,1)); drum(RX_-.62,RYY+.10,RZT+.62,.18,.14,CHR,(.05,-.1,1)); [tube((RX_+a,RYY+.05+b,RZT),(RX_+.72+(a-.72)*.75,RYY+.05+b*.8,RZT+.5),.010,CHR,'st',6) for a,b in((.52,-.1),(.95,-.1),(.74,.2))]
cymbal(RX_-.98,RYY-.12,RZT+1.28,.24,(.15,.22),RZT); cymbal(RX_-1.02,RYY+.12,RZT+.86,.18,(0,.04),RZT); cymbal(RX_+.62,RYY-.38,RZT+1.36,.27,(-.16,.25),RZT); cymbal(RX_+1.15,RYY,RZT+1.10,.29,(-.2,.18),RZT)
def amp(x,y,n=2,w=.76):
    for i in range(n): box((x-w/2,x+w/2,y,y+.36,SF+.06+i*.76,SF+.06+i*.76+.74),BLK,'st',.018); box((x-w/2+.04,x+w/2-.04,y-.008,y+.01,SF+.10+i*.76,SF+.06+i*.76+.70),GRIL,'st',.004)
    z=SF+.06+n*.76; box((x-w/2,x+w/2,y+.02,y+.30,z,z+.29),BLK,'st',.018); box((x-w/2+.03,x+w/2-.03,y+.008,y+.03,z+.03,z+.11),BRS,'st'); box((x-w/2+.04,x+w/2-.04,y+.010,y+.03,z+.13,z+.26),GRIL,'st'); [tube((x-w/2+.09+k*.055,y+.012,z+.07),(x-w/2+.09+k*.055,y-.012,z+.07),.013,BLK,'st',12) for k in range(8)]
amp(-3.95,21.0); amp(4.35,21.15); amp(5.25,21.2); amp(8.9,20.9)
def mic(x,y,h=1.52,lean=.0): tube((x,y,SF),(x,y,SF+.025),.15,BLK,'st',28); tube((x,y,SF),(x+lean*.5,y,SF+h),.013,CHR,'st',8); a=V((x+lean*.5,y,SF+h)); tube(a,a+V((0,.05,.12)),.013,BLK,'st',10,.018); b=a+V((0,.055,.135)); v,f=ico(b,.030,'st'); put(mesh(v,f,MET,True),g='st')
mic(-1.2,19.35); mic(-4.4,19.6,1.46); mic(3.45,19.6,1.55)
def wedge(x,y,yaw): b=put(mesh([(sx,*p) for sx in(-.32,.32) for p in((.22,0),(-.24,0),(-.24,.16),(-.02,.38),(.10,.34))],[(0,1,2,3,4),(9,8,7,6,5)]+[(i,5+i,5+(i+1)%5,(i+1)%5) for i in range(5)],BLK),T((x,y,SF))@RZ(yaw+math.pi),'st').modifiers.new('b','BEVEL'); b.width=.012
for x,yw in((-3.4,.1),(-1.2,0),(1.2,0),(3.5,-.1),(6.8,-.2)): wedge(x,19.15,yw)
def cable(P,r=.011):
    cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; s=cu.splines.new('NURBS'); s.points.add(len(P)-1); s.use_endpoint_u=True; s.order_u=4
    for q,p in zip(s.points,P): q.co=(*p,1)
    cu.materials.append(BLK); o=bpy.data.objects.new('k',cu); C.objects.link(o); o['g']='st'
for x0,x1 in((-4.4,-3.9),(-1.2,-2.9),(3.45,4.3)): cable([(x0,19.4,SF+.01),(x0+.4,19.7,SF+.01),((x0+x1)/2-.5,19.9,SF+.01),(x1,20.6,SF+.01),(x1,21.,SF+.01)])
# ---------- the stands at the sides ----------
def ring(r0,r1,z0,z1,m,a0,a1,n=40,cy=6.): return put(mesh([(math.sin(a)*r,cy+math.cos(a)*r,z) for r,z in((r0,z0),(r1,z1)) for a in[lerp(a0,a1,i/n) for i in range(n+1)]],[(i,i+1,n+2+i,n+1+i) for i in range(n)],m,True))
seats=0
for s in(-1,1):
    for r,z,n in((20.5,-1.2,12),(31.5,6.2,9)):
        ring(r,r,HF if z<0 else z-1.6,z,CON,s*.55,s*1.75)
        for k in range(n):
            R0=r+k*.85; Z=z+k*(.42 if z<0 else .6); ring(R0,R0,Z-.6,Z,CON,s*.55,s*1.75); ring(R0,R0+.85,Z,Z,CON,s*.55,s*1.75); a=.55
            while a<1.75:
                q=R0+.45; X,Y=s*math.sin(a)*q,6+math.cos(a)*q
                if abs(X/max(Y,1)*F)<1.35 and Y>3 and abs((a*5.)%1-.5)<.45 and rnd.random()<.94: put(rnd.choice(FAR),T((X,Y,Z))@RZ(math.pi/2*(1 if s<0 else -1)*-1+rnd.uniform(-.5,.5)),'bg',rnd.choice(CLO)); seats+=1
                a+=.58/q*rnd.uniform(.9,1.2)
print('seats',seats,'phones',len(PHONE),flush=True)
# ---------- light ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']; BG.inputs[0].default_value=(.0,.0,1,1) if GREY else (.5,.55,.7,1); BG.inputs[1].default_value=.004
r_,g_,b_=((1,0,0),(0,1,0),(0,0,1)) if MODE!='look' else ((.30,.42,1.),(1.,.22,.55),(1.,.78,.55))
def emit(q,col,e):
    m=bpy.data.materials.new('e'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); a=n.new('ShaderNodeEmission'); a.inputs[0].default_value=(*col,1); a.inputs[1].default_value=e; g=n.new('ShaderNodeNewGeometry'); mx=n.new('ShaderNodeMixShader'); k=n.new('ShaderNodeBsdfTransparent'); o=n.new('ShaderNodeOutputMaterial'); l=m.node_tree.links; l.new(g.outputs['Backfacing'],mx.inputs[0]); l.new(a.outputs[0],mx.inputs[1]); l.new(k.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],o.inputs[0]); o=put(mesh(q,[(3,2,1,0)],m),g='lamp'); o['cam']=1; o.visible_camera=MODE=='look'
def spot(p,to,e,col,size=70,soft=.15): L=bpy.data.lights.new('l','SPOT'); L.energy=e; L.color=col; L.spot_size=math.radians(size); L.spot_blend=.6; L.shadow_soft_size=soft; o=bpy.data.objects.new('l',L); o.location=p; o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); return o
if MODE=='col': BG.inputs[1].default_value=0
else:
    for t in TILE: emit([(p[0],p[1]-.01,p[2]) for p in t['q']],r_,1.)
    R=RIB; emit([(R['x0'],R['y'],R['z1']),(R['x1'],R['y'],R['z1']),(R['x1'],R['y'],R['z0']),(R['x0'],R['y'],R['z0'])],r_,1.)
    for x in(-9.4,-4.7,0,4.7,9.4): spot((x,24.2,9.4),(x*.45,7,HF+1.6),9000,g_,64,.12)
    for x in(-11,11): spot((x,21,6.5),(x*.1,9,HF+1.6),5200,g_,60,.12)
    for x in(-6,-2,2,6): spot((x,11.5,8.5),(x*.95,20.5,SF+.7),1500,b_,46,.12)
    for x in(-9,-3,3,9):
        for y in(6,13): spot((x,y,9),(x,y+.5,HF),420,b_,120,.8)
def show(gs):
    for o in C.objects:
        if o.type in('MESH','CURVE','CURVES') and not o.get('cam'): o.visible_camera=gs is None or o.get('g') in gs
def shot(n):
    if ONLY and n not in ONLY: return
    S.render.filepath=OUT+n; bpy.ops.render.render(write_still=True); print('shot',n,round(time.time()-t0),flush=True)
for t in TILE: t.pop('M')
json.dump(dict(F=F,hv=HV,tile=TILE,rib=RIB,lamps=LAMP,pa=PA,vol=VOL,sign=SIGNS,phone=PHONE,far=FAR_Y,floor=HF,stage=SF),open(OUT+'data.json','w')); G=['bg','st']+[f'row{i}' for i in range(6)]; print('ready',round(time.time()-t0),flush=True)
if MODE=='look': shot('look')
elif MODE=='all': [(show([g]),shot(g)) for g in G]
elif MODE=='col': [(show([g]),shot('col_'+g)) for g in G]

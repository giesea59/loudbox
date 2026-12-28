# Northern Lights: a snowed-in valley at night, seen from the near hill. x right, y away, z up, metres; the eye is at 0,0,0.
# valley.py look|dome|moon|cab|fire  [spp] [width]
import bpy,bmesh,sys,os,json,math,random
import numpy as np
from mathutils import Vector as V, Matrix, noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 32; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1600
OUT='/home/user/lab/nl/out/'; PITCH=math.radians(0.0); F=.5/math.tan(math.radians(23)); XL,XR=-1.2,1.2; AS=XR-XL
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.cycles.diffuse_bounces=3; S.cycles.sample_clamp_indirect=4
S.render.film_transparent=True; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2; S.render.use_persistent_data=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.clip_start=.1; cam.clip_end=9000; co.rotation_euler=(math.pi/2-PITCH,0,0)
CP,SP=math.cos(PITCH),math.sin(PITCH)
def pix(p): d=p[1]*CP-p[2]*SP; u=p[2]*CP+p[1]*SP; return p[0]*F/d,.5-u*F/d
rnd=random.Random(11); lerp=lambda a,b,t:a+(b-a)*t
def sm(a,b,x): t=min(1,max(0,(x-a)/(b-a))); return t*t*(3-2*t)
def fb(p,o=4,s=1.):
    v=0;a=.5
    for i in range(o): v+=a*N.noise(V(p)*s); s*=2.1; a*=.5
    return v
# ---------- stuff ----------
def mat(name,col,rough=.8,bump=0,scale=20,var=0,emit=None,alt=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=.3
    if emit: b.inputs['Emission Color'].default_value=(*emit[:3],1); b.inputs['Emission Strength'].default_value=emit[3]
    if bump or alt:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=8; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0])
        if bump: u=n.new('ShaderNodeBump'); u.inputs['Strength'].default_value=1; u.inputs['Distance'].default_value=bump; l.new(t.outputs[0],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
        if alt: r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.65; r.color_ramp.elements[0].color=(*col,1); r.color_ramp.elements[1].color=(*alt,1); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    return m
SNOW=mat('snow',(.80,.84,.90),.75,.012,14); SNOWF=mat('snowf',(.80,.84,.90),.75,.10,1.6); LOG=mat('log',(.13,.070,.036),.8,.02,9,alt=(.26,.155,.085)); DARK=mat('dark',(.035,.022,.014),.8); PINE=mat('pine',(.012,.026,.016),.8,alt=(.022,.040,.020),scale=1.5); BARK=mat('bark',(.035,.024,.017),.95,.012,26,alt=(.135,.098,.070)); ROCK=mat('rock',(.085,.085,.095),.85,.010,34,alt=(.22,.205,.195)); IRON=mat('iron',(.03,.03,.034),.5); WOOD=mat('wood',(.20,.125,.070),.75,.006,14,alt=(.33,.225,.135)); CHAR=mat('char',(.012,.010,.010),.95,.02,20,alt=(.07,.05,.04))
def mesh(name,vs,fs,m,smooth=True): me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.materials.append(m); me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.update(); return me
def put(me,M=Matrix(),name='o'): o=bpy.data.objects.new(name,me); o.matrix_world=M; C.objects.link(o); return o
def grid(name,nu,nv,f,m): vs=[f(i/nu,j/nv) for j in range(nv+1) for i in range(nu+1)]; w=nu+1; return put(mesh(name,vs,[(j*w+i,j*w+i+1,j*w+w+i+1,j*w+w+i) for j in range(nv) for i in range(nu)],m),name=name)
def join(parts,name,mats):   # parts: (verts, faces, material number)
    vs=[];fs=[];mi=[]
    for a,b,k in parts: q=len(vs); vs+=a; fs+=[tuple(i+q for i in f) for f in b]; mi+=[k]*len(b)
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); [me.materials.append(m) for m in mats]; me.polygons.foreach_set('material_index',mi); me.polygons.foreach_set('use_smooth',[True]*len(mi)); me.update(); return me
def box(x0,x1,y0,y1,z0,z1): return [(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)]
def tube(a,b,r0,r1,n=10,cap=True):
    a,b=V(a),V(b); d=(b-a).normalized(); s=d.orthogonal().normalized(); t=d.cross(s); vs=[]
    for p,r in((a,r0),(b,r1)): vs+=[tuple(p+(s*math.cos(q*2*math.pi/n)+t*math.sin(q*2*math.pi/n))*r) for q in range(n)]
    fs=[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]
    if cap: fs+=[tuple(range(n))[::-1],tuple(range(n,2*n))]
    return vs,fs
# ---------- the land ----------
Y0,Z0,Y1,Z1=66,-25.6,133,11.0   # the slope that faces you: its foot and its top
def base(x,y):
    t=(y-Y0)/(Y1-Y0); z=Z0+(Z1-Z0)*t if t>0 else Z0+(y-Y0)*.02
    if t<.12: z=Z0+(Z1-Z0)*.12*sm(-.12,.24,t)**1.0*2 if t>-.12 else Z0
    if t>1: z=Z1+(y-Y1)*.14
    return z+4.5*fb((x*.012+3,y*.014,1),3)+1.1*fb((x*.06,y*.06,4),3)-.0010*max(0,abs(x)-55)**2*-.35
CAB=[]   # the cabins: x, y, how it is turned, size, kind
ROWS=[(y,[u*y/F for u in us]) for y,us in((93,[-1.08,-.78,-.17,.13,.43,1.02]),(108,[-1.16,-.875,-.585,-.295,-.005,.285,.93]),(123,[-1.02,-.735,-.445,-.16,.125,.405,.82,1.10]))]
for r,(y,xs) in enumerate(ROWS):
    for x in xs: CAB.append((x+rnd.uniform(-1.5,1.5),y+rnd.uniform(-1.5,1.5),rnd.uniform(-.5,.5),rnd.uniform(1.28,1.48),rnd.randrange(4)))
def hgt(x,y):
    z=base(x,y)
    for cx,cy,a,s,k in CAB:   # each stands on a level place cut into the hill
        d=math.hypot((x-cx)*.9,(y-cy)*1.1)
        if d<13: z=lerp(base(cx,cy)+.1,z,sm(3.6,13,d)**.75)
    return z
class HM:   # looked up from a grid, for speed
    def __init__(s): s.nx,s.ny=460,200; s.a=np.array([[hgt(-150+300*i/(s.nx-1),48+140*j/(s.ny-1)) for i in range(s.nx)] for j in range(s.ny)])
    def __call__(s,x,y):
        u=min(max((x+150)/300*(s.nx-1),0),s.nx-1.001); v=min(max((y-48)/140*(s.ny-1),0),s.ny-1.001); i,j=int(u),int(v); a,b=u-i,v-j; h=s.a; return float((h[j,i]*(1-a)+h[j,i+1]*a)*(1-b)+(h[j+1,i]*(1-a)+h[j+1,i+1]*a)*b)
H=HM()
# a trail that winds down from door to door
def seg(p,a,b): a,b,p=V(a),V(b),V(p); t=max(0,min(1,(p-a).dot(b-a)/max(1e-6,(b-a).length_squared))); return (p-a-(b-a)*t).length
TR=[]
for y,xs in ROWS:
    row=sorted([c for c in CAB if abs(c[1]-y)<3]); q=[(c[0]+7.5,c[1]-3.6) for c in row]; TR+=[(q[i],q[i+1]) for i in range(len(q)-1)]
for (y,xs),(y2,xs2) in zip(ROWS,ROWS[1:]):
    a=sorted([c for c in CAB if abs(c[1]-y)<3]); b=sorted([c for c in CAB if abs(c[1]-y2)<3])
    for i in range(1,len(a),2): TR.append(((a[i][0]+7.5,a[i][1]-3.6),(b[i][0]+7.5,b[i][1]-3.6)))
TRN=np.array([[*a,*b] for a,b in TR])
def trail(X,Y):   # how near a trodden path: 1 on it
    X=X+1.4*np.sin(Y*.35)+.9*np.sin(X*.23); Y=Y+1.3*np.sin(X*.21); best=np.full(X.shape,9.)
    for ax,ay,bx,by in TRN: dx,dy=bx-ax,by-ay; t=np.clip(((X-ax)*dx+(Y-ay)*dy)/(dx*dx+dy*dy),0,1); best=np.minimum(best,np.hypot(X-ax-dx*t,Y-ay-dy*t))
    return best
def slope():
    nu,nv=1500,700; X,Y=np.meshgrid(np.linspace(-140,140,nu+1),np.linspace(50,178,nv+1)); gx=(X+150)/300*(H.nx-1); gy=(Y-48)/140*(H.ny-1); i=np.clip(gx.astype(int),0,H.nx-2); j=np.clip(gy.astype(int),0,H.ny-2); a,b=gx-i,gy-j; h=H.a; Z=(h[j,i]*(1-a)+h[j,i+1]*a)*(1-b)+(h[j+1,i]*(1-a)+h[j+1,i+1]*a)*b
    d=trail(X,Y); r=np.random.default_rng(3); q=r.random((nv+1,nu+1)); st=np.exp(-(d/.62)**2); Z=Z-.34*st+.10*np.exp(-((d-1.05)/.40)**2)+st*(q-.5)*.16
    for f,am in((.11,.30),(.30,.20),(.75,.075),(1.7,.03)): Z+=am*np.sin(X*f+2*np.sin(Y*f*.7))*np.sin(Y*f*1.3+1.5*np.sin(X*f*.5))
    vs=np.dstack([X,Y,Z]).reshape(-1,3); w=nu+1; k=np.arange(nv)[:,None]*w+np.arange(nu)[None]; fs=np.dstack([k,k+1,k+w+1,k+w]).reshape(-1,4); me=bpy.data.meshes.new('slope'); me.vertices.add(len(vs)); me.vertices.foreach_set('co',vs.astype(np.float32).ravel()); me.loops.add(fs.size); me.loops.foreach_set('vertex_index',fs.astype(np.int32).ravel()); me.polygons.add(len(fs)); me.polygons.foreach_set('loop_start',np.arange(0,fs.size,4,dtype=np.int32)); me.polygons.foreach_set('use_smooth',np.ones(len(fs),bool)); me.update(calc_edges=True); me.materials.append(SNOWF); put(me,name='slope')
slope()
def mountains():
    m=bpy.data.materials.new('mt'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.9; g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Normal'],s.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=.014; t.inputs['Detail'].default_value=9; l.new(g.outputs['Position'],t.inputs[0]); a=n.new('ShaderNodeMath'); a.operation='MULTIPLY_ADD'; a.inputs[1].default_value=.42; l.new(t.outputs[0],a.inputs[0]); l.new(s.outputs[2],a.inputs[2]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.80; r.color_ramp.elements[1].position=.93; r.color_ramp.elements[0].color=(.075,.080,.095,1); r.color_ramp.elements[1].color=(.80,.84,.90,1); l.new(a.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    def ridge(x,y,s,o=7):
        v=0;a=1;w=1;x*=s;y*=s
        for i in range(o): q=1-abs(N.noise(V((x,y,i*7.3+2))))*1.55; q=max(q,0)**2*w; w=min(1,q*1.6); v+=q*a; x*=2.03;y*=2.03;a*=.5
        return v
    def far(u,v):
        y=1500+4200*v; x=(u-.5)*2.7*y; e=sm(0,.45,v)*(1-.5*sm(.8,1,v)); k=.68+.24*math.sin(x/y*2.6+.9)+.13*math.sin(x/y*7+2); return (x,y,20+e*(120+760*k*ridge(x,y,.00062)*.62))
    grid('far',900,330,far,m)
    def mid(u,v): y=175+640*v; x=(u-.5)*2.7*y; e=sm(0,.6,v); return (x,y,13.5+(y-175)*.075+e*(4+46*fb((x*.0035+9,y*.004,3),5)+10*abs(math.sin(x*.004+1))))
    grid('mid',500,120,mid,SNOWF); return mid
MID=mountains()
# ---------- trees ----------
def pine(seed,h=10.,fine=1,load=.75):
    r=random.Random(seed); P=[(*tube((0,0,-.6),(0,0,h*.97),h*.018,.01,7),0)]; nw=int(h*3.0*fine**.4)
    for w in range(nw):
        t=(w+r.random()*.6)/nw; z=h*(.09+.89*t); L=h*.215*(1-t)**.80*(1+.16*math.sin(w*2.4))+.10; nb=max(5,int((13-6*t)*fine)); o=r.random()*6.3
        for b in range(nb):
            a=o+b*2*math.pi/nb+r.uniform(-.25,.25); l=L*r.uniform(.72,1.12); dr=lerp(.62,.18,t)*l*r.uniform(.8,1.2); wd=l*.34; ns=max(4,int(5*fine)); vs=[];top=[]; ca,sa=math.cos(a),math.sin(a)
            for i in range(ns+1):
                q=i/ns; x=l*q; zz=z-dr*q**1.5+.10*l*max(0,q-.7); ww=wd*math.sin(math.pi*min(1,q*.86+.14))**.8*(1+(.35 if i%2 else -.30)*(fine>0)); 
                for s in(-1,0,1): vs.append((ca*x-sa*s*ww,sa*x+ca*s*ww,zz-abs(s)*ww*.42+r.uniform(-.02,.02)*l))
                e=ww*(.80+.25*r.random()); hh=l*.075*math.sin(math.pi*min(1,q*.9+.08))+.01
                for s in(-1,0,1): top.append((ca*x*.97-sa*s*e,sa*x*.97+ca*s*e,zz-abs(s)*e*.40+(hh if s==0 else .012*l)+.02))
            fs=[(i*3+k,i*3+k+1,i*3+k+4,i*3+k+3) for i in range(ns) for k in(0,1)]; P.append((vs,fs,1))
            if r.random()<load: P.append((top,fs,2))
    P.append((*tube((0,0,h*.95),(0,0,h*1.02),.05*h/10,.005,5),2)); return join(P,'pine',[BARK,PINE,SNOW])
PINES=[pine(i,10,1,.62+.1*(i%4)) for i in range(6)]
def plant(me,x,y,z,s): o=put(me,Matrix.Translation((x,y,z))@Matrix.Rotation(rnd.random()*6.3,4,'Z')@Matrix.Diagonal((s*rnd.uniform(.85,1.15),)*2+(s,1)),'tree'); return o
def names(x,y):   # where a name will be trodden: no tree stands there, nor before a cabin
    for cx,cy,a,s,k in CAB:
        if abs(x-cx)<13.5 and cy-13<y<cy+3.5: return True
        if math.hypot(x-cx,y-cy)<7: return True
    return False
spots=[]
NWID=lambda y:(.092 if y>100 else .125)*y/F
def hides(x,y,h):   # would a tree here stand before a name, as one sees it?
    u=x*F/y; w=.17*h*F/y; z=H(x,y); v1=.5-z*F/y; v0=.5-(z+h)*F/y
    for cx,cy,a,s,k in CAB:
        if y>cy-4 or abs(u-cx*F/cy)>.115+w: continue
        a0=.5-H(cx,cy-5.4)*F/(cy-5.4); b0=.5-H(cx,cy-13.6)*F/(cy-13.6)
        if v0<b0+.004 and v1>a0: return True
    return False
for _ in range(9000):
    x=rnd.uniform(-135,135); y=rnd.uniform(66,170); w=fb((x*.03+7,y*.05,2),2)+(.42 if y>133 else 0)+(.5 if .60<x*F/y<.76 else 0)+.35*sm(60,120,abs(x)); 
    if w<rnd.uniform(-.02,.42) or names(x,y) or any((x-a)**2+(y-b)**2<(2.4 if y>133 else 3.4)**2 for a,b in spots[-400:]) : continue
    if y<133 and float(trail(np.array([x]),np.array([y]))[0])<1.6: continue
    spots.append((x,y))
for x,y in spots:
    q=rnd.uniform(.45,.95) if y<133 else rnd.uniform(.8,1.35)
    if not hides(x,y,10*q): plant(rnd.choice(PINES),x,y,H(x,y)-.2,q)
for _ in range(2600):   # the woods behind
    v=rnd.random()**1.6; u=rnd.random(); x,y,z=MID(u,v)
    if fb((x*.009,y*.012,5),3)>-.02+.14*v: plant(rnd.choice(PINES[:3]),x,y,z-.4,rnd.uniform(.7,1.7))
for _ in range(700):
    x=rnd.uniform(-110,110); y=rnd.uniform(74,132)
    if names(x,y) or float(trail(np.array([x]),np.array([y]))[0])<1.8 or any((x-a)**2+(y-b)**2<9 for a,b in spots) or fb((x*.05+2,y*.08,8),2)<.02: continue
    q=rnd.uniform(.16,.62)
    if hides(x,y,10*q): continue
    spots.append((x,y)); plant(rnd.choice(PINES),x,y,H(x,y)-.2,q)
def fence(pts):
    P=[]
    for (ax,ay),(bx,by) in zip(pts,pts[1:]):
        n=max(1,round(math.hypot(bx-ax,by-ay)/2.6)); q=[(lerp(ax,bx,i/n),lerp(ay,by,i/n)) for i in range(n+1)]
        for i,(x,y) in enumerate(q):
            z=H(x,y); P.append((*tube((x,y,z-.4),(x+rnd.uniform(-.06,.06),y,z+1.05),.085,.075,7),0)); P.append((*tube((x,y,z+1.03),(x,y,z+1.16),.12,.05,7),1))
            if i: 
                x0,y0=q[i-1]; z0=H(x0,y0)
                for h in(.45,.85): P.append((*tube((x0,y0-.08,z0+h+rnd.uniform(-.05,.05)),(x,y-.08,z+h),.05,.05,6),0)); P.append((*tube((x0,y0-.08,z0+h+.06),(x,y-.08,z+h+.06),.035,.035,5),1))
    put(join(P,'fence',[LOG,SNOW]))
for cx,cy,a,s_,k in CAB:
    if k in(0,2): fence([(cx-7.5,cy+3.6),(cx-7.2,cy-1.6)]); 
    if k in(1,3): fence([(cx+7.2,cy-2.0),(cx+7.6,cy+3.8),(cx+3.5,cy+5.2)])
print('trees',len(spots),flush=True)
# ---------- cabins ----------
GLOW=mat('glow',(.02,.01,.005),.4,emit=(1,.50,.17,7)); LAMPG=mat('lampg',(.02,.01,.005),.4,emit=(1,.50,.17,30))
CUR=mat('curtain',(.30,.05,.03),.9,emit=(1,.22,.06,1.2))
def cabin(k):
    r=random.Random(k*5+1); w,d,h=[(5.2,4.0,2.5),(4.4,3.8,2.4),(6.0,4.2,2.5),(4.6,4.6,2.7)][k]; P=[]; rr=.145; n=int(h/(rr*1.9))
    for i in range(n+1):   # logs, crossing at the corners
        z=.15+i*rr*1.9
        for y in(-d/2,d/2): P.append((*tube((-w/2-.28,y,z),(w/2+.28,y,z),rr*r.uniform(.92,1.06),rr*r.uniform(.92,1.06),8),0))
        for x in((-w/2,w/2) if i<n else ()): P.append((*tube((x,-d/2-.28,z+rr*.95),(x,d/2+.28,z+rr*.95),rr,rr,8),0))
    P.append((*box(-w/2,w/2,-d/2,d/2,-1.2,h),1)); rise=w*.42 if k%2 else d*.55; ov=.55; alongx=k%2==0
    # a roof: two sides under deep snow
    def roof(th,lift,m,nn=1,ex=0):
        a=(d/2+ov+ex) if alongx else (w/2+ov+ex); b=(w/2+ov*.8+ex) if alongx else (d/2+ov*1.3+ex)
        def pt(s,t,up): q=a*s; z=h+rise*(1-abs(s)*(a/((d if alongx else w)/2)))+lift; e=b*t; p=(e,q) if alongx else (q,e); return (*p,z+up)
        if nn==1:
            vs=[pt(s,t,u) for u in(0,-th) for s in(-1,0,1) for t in(-1,1)]; return vs,[(0,1,3,2),(2,3,5,4),(6,8,9,7),(8,10,11,9),(0,2,8,6),(2,4,10,8),(1,7,9,3),(3,9,11,5),(0,6,7,1),(4,5,11,10)]
        nu,nv=34,26; vs=[];q0=k*9.1
        for j in range(nv+1):
            for i in range(nu+1):
                s=-1+2*i/nu; t=-1+2*j/nv; e=max(abs(s),abs(t)); ed=(1-abs(s)**14)*(1-abs(t)**14); rd=.16*math.exp(-(s*6)**2); f=1+.045*fb((s*3+q0,t*3,2),3)*(e>.9); p=pt(s*f,t*f,0); vs.append((p[0],p[1],p[2]-rd+th*ed**.45*(1+.35*fb((s*2.2+q0,t*2.2,7),3))-(1-ed)*.10))
        w_=nu+1; return vs,[(j*w_+i,j*w_+i+1,j*w_+w_+i+1,j*w_+w_+i) for j in range(nv) for i in range(nu)]
    P.append((*roof(.10,.04,2),2)); P.append((*roof(.46,.05,3,2,.10),3))
    g=(h,rise)   # gables
    if alongx: P+= [([(x,-d/2,h),(x,d/2,h),(x,0,h+rise)],[(0,1,2)],0) for x in(-w/2-.02,w/2+.02)]
    else: P+=[([(-w/2,y,h),(w/2,y,h),(0,y,h+rise)],[(0,1,2)],0) for y in(-d/2-.02,d/2+.02)]
    fy=-d/2-.17; W=[]
    def window(x,z,ww,hh):
        P.append((*box(x-ww/2,x+ww/2,fy+.0,fy+.03,z-hh/2,z+hh/2),4)); t=.07
        for a,b,c,e in((x-ww/2-t,x-ww/2,z-hh/2-t,z+hh/2+t),(x+ww/2,x+ww/2+t,z-hh/2-t,z+hh/2+t),(x-ww/2,x+ww/2,z+hh/2,z+hh/2+t),(x-ww/2,x+ww/2,z-hh/2-t,z-hh/2),(x-.022,x+.022,z-hh/2,z+hh/2),(x-ww/2,x+ww/2,z-.02,z+.02)): P.append((*box(a,b,fy-.05,fy+.05,c,e),2))
        for s in(-1,1): P.append((*box(x+s*ww/2-(.16 if s>0 else 0)*ww*1.6,x+s*ww/2+(.16 if s<0 else 0)*ww*1.6,fy-.012,fy+.0,z-hh/2,z+hh/2),6))
        P.append((*box(x-ww/2-.12,x+ww/2+.12,fy-.16,fy+.03,z-hh/2-t-.02,z-hh/2-t+.09),3)); W.append((x,z,ww,hh))
    if k==0: window(-1.45,1.35,1.0,.95); window(1.55,1.35,1.0,.95); dx=.05
    elif k==1: window(1.05,1.35,1.15,1.0); dx=-.95; window(0,h+rise*.42,.62,.6)
    elif k==2: window(-2.0,1.35,.95,.95); window(-.45,1.35,.95,.95); window(2.1,1.35,.9,.95); dx=.95
    else: window(-1.2,1.4,.95,1.0); window(1.3,1.4,.95,1.0); window(0,h+rise*.40,.75,.7); dx=.08
    P.append((*box(dx-.44,dx+.44,fy-.02,fy+.05,.12,2.05),2)); P.append((*box(dx-.52,dx+.52,fy-.05,fy+.04,2.05,2.17),0)); P.append((*box(dx-.8,dx+.8,fy-1.0,fy,-.3,.10),2)); P.append((*box(dx-.80,dx+.8,fy-1.15,fy-.35,.02,.16),3))
    lx=dx+.72; P.append((*box(lx-.07,lx+.07,fy-.26,fy-.12,1.72,1.94),5)); P.append((*box(lx-.10,lx+.10,fy-.29,fy-.09,1.94,2.0),1))
    cx,cy=(w*.27,d*.16) if alongx else (w*.20,d*.18); zt=h+rise+.75; P.append((*box(cx-.32,cx+.32,cy-.28,cy+.28,h,zt),7)); P.append((*box(cx-.39,cx+.39,cy-.35,cy+.35,zt-.12,zt),7)); P.append((*box(cx-.36,cx+.36,cy-.32,cy+.32,zt,zt+.16),3))
    for i in range(20):   # wood against the wall
        P.append((*tube((w/2+.25+.17*(i%5),-d/2+.2,.12+.16*(i//5)),(w/2+.25+.17*(i%5),-d/2+1.0,.12+.16*(i//5)),.08,.08,7),0))
    return join(P,'cabin',[LOG,DARK,WOOD,SNOW,GLOW,LAMPG,CUR,ROCK]),W,(lx,fy-.2,1.83),(cx,cy,zt),(dx,fy)
KIND=[cabin(k) for k in range(4)]; LC=[]; DATA=dict(cab=[],F=F,pitch=PITCH,XL=XL,XR=XR)
for x,y,a,s,k in CAB:
    me,W,lp,ch,dr=KIND[k]; M=Matrix.Translation((x,y,hgt(x,y)-.05))@Matrix.Rotation(a+math.atan2(-x,y)*-.0,4,'Z')@Matrix.Scale(s,4); put(me,M,'cabin')
    for wx,wz,ww,hh in W: 
        L=bpy.data.lights.new('w','AREA'); L.shape='RECTANGLE'; L.size=ww; L.size_y=hh; L.energy=230*ww*hh; L.color=(1,.50,.18); o=bpy.data.objects.new('w',L); o.matrix_world=M@Matrix.Translation((wx,dr[1]-.10,wz))@Matrix.Rotation(math.radians(90-24),4,'X'); C.objects.link(o); LC.append(o); L.spread=math.radians(150)
    L=bpy.data.lights.new('l','POINT'); L.energy=70; L.shadow_soft_size=.07; L.color=(1,.50,.18); o=bpy.data.objects.new('l',L); o.matrix_world=M@Matrix.Translation((lp[0],lp[1]-.12,lp[2])); C.objects.link(o); LC.append(o)
    q=M@V(ch); NW=NWID(y); LO=[c[0]*F/c[1]+.012 for c in CAB if 6<y-c[1]<24]; LA=[u for u in LO if u<x*F/y]; LB=[u for u in LO if u>=x*F/y]; MX=(max(LA)+min(LB))/2*y/F if LA and LB and min(LB)-max(LA)<.36 else x; MX=min(x+4.5,max(x-4.5,MX)); NG=[[ [round(v,5) for v in pix((x+q*y/F,yy,H(x+q*y/F,yy)))[:2]] for q in [lerp(-.19,.19,i/76) for i in range(77)]] for yy in [y-5.2-8.6*j/10 for j in range(11)]]; DATA['cab'].append(dict(name=NG,at=[x,y,hgt(x,y)],top=list(q),s=s,k=k,win=[[*pix(M@V((wx,dr[1],wz)))] for wx,wz,ww,hh in W]))
exec(open('/home/user/lab/nl/near.py').read())
exec(open('/home/user/lab/nl/light.py').read())

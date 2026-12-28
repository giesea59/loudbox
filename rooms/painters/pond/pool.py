# Koi Pond, second picture: a garden pond seen from its deck. x right, y away, z up, water at z 0, metres.
# pool.py look|bank|lamp|bedsun|bedsky|refl|refllamp|pads|stones|lotus|tags|leaf|koi  [spp] [width]
import sys,os,json
MODE=sys.argv[1]; SPP_=int(sys.argv[2]) if len(sys.argv)>2 else 32; WID=int(sys.argv[3]) if len(sys.argv)>3 else 3840
src=open('/home/user/lab/pd/pond.py').read(); sys.argv=['x','none',str(SPP_)]; exec(src[:src.rindex('\ndict(pads=pads')])
OUT='/home/user/lab/pd/pool/'; H=1.5; PITCH=math.radians(41); F=.5/math.tan(math.radians(23)); XL,XR=-1.55,.85; AS=XR-XL   # the picture is AS wide for a height of 1; 0 is straight ahead
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP_; S.cycles.use_denoising=True; S.cycles.max_bounces=7; S.cycles.transparent_max_bounces=24; S.cycles.sample_clamp_indirect=4; S.render.use_persistent_data=True; S.view_settings.view_transform='Standard'; S.render.film_transparent=True
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.image_settings.exr_codec='ZIP'
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.shift_x=(XL+XR)/2/AS; cam.clip_end=80; co.location=(0,0,H); co.rotation_euler=(math.pi/2-PITCH,0,0); S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2
def pix(p):   # where a point is in the picture: x in -1.55 … .85, y 0 (top) … 1
    d=p[1]*math.cos(PITCH)+(H-p[2])*math.sin(PITCH); u=(p[2]-H)*math.cos(PITCH)+p[1]*math.sin(PITCH); return p[0]*F/d,.5-u*F/d
DATA={}; rnd=random.Random(7); GR=[]; exec(open('/home/user/lab/pd/flower.py').read())
def group(name): return [o for o in C.objects if o.get('g')==name]
def tagg(name,before): [o.__setitem__('g',name) for o in C.objects if o not in before]
class part:
    def __init__(s,n): s.n=n
    def __enter__(s): s.b=set(C.objects)
    def __exit__(s,*a): tagg(s.n,s.b)
# ---------- the shape of the pond ----------
def land(x,y):   # how far onto the land (minus: over the water)
    yb=2.86+.20*math.sin(x*1.25+.6)+.10*math.sin(x*2.9+1.2)+.05*math.sin(x*6.1); a=y-yb; b=.50-math.hypot(x-1.50,(y-2.52)*1.1)+.05*math.sin(x*7+y*5); c=x-(2.02+.12*math.sin(y*3)); d=-4.35-x; return max(a,b,c,d)
def hgt(x,y):
    l=land(x,y); n=N.noise(V((x*1.7,y*1.7,3)))*.5+N.noise(V((x*5,y*5,8)))*.2
    if l<0: t=min(1,-l/.42); return -.40*(t*t*(3-2*t))+n*.05*t
    t=min(1,l/.5); return .02+.10*(t*(2-t))+max(0,l-.2)*.24+n*.07*min(1,l*4)
gm=bpy.data.materials.new('ground'); gm.use_nodes=True
def ground():
    n=gm.node_tree.nodes; l=gm.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.95; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=9; t.inputs['Detail'].default_value=10; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.36; e[0].color=(.018,.034,.008,1); e[1].position=.66; e[1].color=(.085,.135,.022,1); l.new(t.outputs[0],r.inputs[0])
    sep=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Object'],sep.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=-.06; mr.inputs[2].default_value=.02; l.new(sep.outputs[2],mr.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(mr.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=(.040,.036,.024,1); l.new(r.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color'])
    t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=90; t2.inputs['Detail'].default_value=5; l.new(tc.outputs['Object'],t2.inputs[0]); bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.9; bu.inputs['Distance'].default_value=.02; l.new(t2.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    grid('ground',420,260,lambda u,v:(-5.2+8.2*u,.2+5.4*v,hgt(-5.2+8.2*u,.2+5.4*v)),gm)
with part('ground'): ground()
# ---------- stones ----------
M=[stone(f'm{i}',60+i,.66,.20,moss=.25+.55*rnd.random(),sub=6) for i in range(7)]; P=[stone(f's{i}',i,.45+.3*rnd.random(),.12+.10*rnd.random(),sub=3,col=[(.085,.080,.055),(.125,.112,.075),(.060,.068,.050),(.16,.14,.095),(.10,.10,.075),(.13,.085,.050),(.20,.19,.145),(.070,.085,.062)]) for i in range(9)]
def rest(me,x,y,s,sink=.3,**k): put(me,T((x,y,hgt(x,y)+s*(.62-sink)))@R(rnd.random()*6.3,4,'Z')@R(rnd.uniform(-.22,.22),4,'X')@Matrix.Scale(s,4))
with part('rocks'):
    x=-4.6
    while x<1.15:   # along the far shore
        yb=2.4
        while land(x,yb)<0 and yb<3.6: yb+=.01
        s=.10+.17*rnd.random()**1.4; rest(rnd.choice(M),x,yb+rnd.uniform(-.05,.05),s,.42)
        for _ in range(3): q=.03+.05*rnd.random(); rest(rnd.choice(M),x+rnd.uniform(-.15,.15),yb-.06-.12*rnd.random(),q,.3)
        x+=s*(1.05+.7*rnd.random())
    for i in range(15):   # round the lantern's point
        a=math.radians(150+i*15.5); s=.09+.10*rnd.random(); rest(rnd.choice(M),1.50+.50*math.cos(a),2.52+.45*math.sin(a),s,.40)
    y=.9
    while y<2.3: s=.11+.12*rnd.random(); rest(rnd.choice(M),2.04+.12*math.sin(y*3)+rnd.uniform(-.04,.04),y,s,.4); y+=s*1.3
    for x,y,s in((-1.95,2.45,.15),(-2.12,2.60,.10),(.62,2.62,.12)): rest(rnd.choice(M),x,y,s,.12)
with part('pebbles'):
    def lay(cnt,lo,hi,pw):
        for _ in range(cnt):
            x=rnd.uniform(-4.4,2.1); y=rnd.uniform(.55,3.0)
            if land(x,y)>.02: continue
            s=lo+(hi-lo)*rnd.random()**pw; rest(rnd.choice(P),x,y,s,.45)
    lay(9000,.012,.03,1.); lay(3800,.03,.055,1.5); lay(420,.055,.12,1.6)
# ---------- green ----------
def leafmesh(name,items,m):   # items: matrices; each a small bent leaf
    vs=[];fs=[]
    for A in items:
        k=len(vs); vs+=[A@V(p) for p in((0,0,0),(.5,.34,.05),(.5,0,-.02),(.5,-.34,.05),(1,0,-.10))]; fs+=[(k,k+2,k+1),(k,k+3,k+2),(k+1,k+2,k+4),(k+2,k+3,k+4)]
    me=bpy.data.meshes.new(name); me.from_pydata([tuple(v) for v in vs],[],fs); me.materials.append(m); return me
LG=[mat(f'lg{i}',.38,c,trans=.36) for i,c in enumerate(((.055,.125,.020),(.085,.17,.028),(.04,.095,.022)))]
def shrub(i,n=9000):   # a clipped azalea: a ball of small leaves
    r=random.Random(i); L=[]
    for _ in range(n):
        d=V((r.gauss(0,1),r.gauss(0,1),abs(r.gauss(0,1))*.9-.12)).normalized(); q=.93+.10*r.random()+.05*N.noise(d*3+V((i,0,0))); p=V((d.x*q,d.y*q,d.z*q*.78)); s=.045*(.7+.6*r.random()); L.append(T(p)@(d.to_track_quat('X','Z').to_matrix().to_4x4())@R(r.gauss(0,.9),4,'Y')@R(r.random()*6.3,4,'X')@R(r.gauss(0,.8),4,'Z')@Matrix.Scale(s,4))
    return leafmesh('shrub',L,LG[i%3])
fm=[mat(f'fern{i}',.42,c,trans=.42) for i,c in enumerate(((.10,.22,.035),(.15,.29,.045),(.07,.16,.035)))]; FR=[frond(fm[i%3],1.,i,.42+.2*rnd.random()) for i in range(7)]
gmt=[mat(f'gr{i}',.40,c,trans=.4) for i,c in enumerate(((.12,.24,.035),(.20,.29,.06),(.09,.19,.04)))]
def fern(x,y,L,n=9,z=None):
    z=hgt(x,y) if z is None else z; a0=rnd.random()*6
    for i in range(n): put(rnd.choice(FR),T((x,y,z+.01))@R(a0+i*math.tau/n+rnd.uniform(-.25,.25),4,'Z')@R(-.55+rnd.uniform(-.25,.2),4,'Y')@Matrix.Scale(L*rnd.uniform(.72,1.1),4))
def blades(name,n,L,w,lean,seed,m):   # a tuft
    r=random.Random(seed); vs=[];fs=[]
    for _ in range(n):
        a=r.random()*math.tau; le=lean*r.random()**.7; l=L*r.uniform(.55,1.1); x0,y0=r.gauss(0,.10)*L*.5,r.gauss(0,.10)*L*.5; k=len(vs); q=7; ww=w*r.uniform(.7,1.2); c,s=math.cos(a),math.sin(a)
        for j in range(q+1): h=j/q; o=le*l*h**1.9; zz=l*(h-.42*le*h**2.4); wd=ww*(1-h**2.2)*.5+.0002; vs+=[(x0+c*o-s*wd,y0+s*o+c*wd,zz),(x0+c*o+s*wd,y0+s*o-c*wd,zz)]
        fs+=[(k+2*j,k+2*j+1,k+2*j+3,k+2*j+2) for j in range(q)]
    me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); me.materials.append(m); [setattr(p,'use_smooth',True) for p in me.polygons]; return me
SH=[shrub(i) for i in range(4)]; TU=[blades(f't{i}',34,.24,.0045,1.1,i,gmt[i%3]) for i in range(5)]; IR=[blades(f'i{i}',15,.62,.017,.45,20+i,gmt[2]) for i in range(3)]; MO=[blades(f'mo{i}',420,.035,.0030,1.2,40+i,gmt[i%2]) for i in range(4)]
with part('green'):
    x=-5.0
    while x<2.4:
        for row,(dy,s0) in enumerate(((.55,.26),(1.05,.42),(1.7,.62))):
            if rnd.random()<.9 and math.hypot(x-1.4,dy-.0)>.0: s=s0*rnd.uniform(.8,1.25); xx=x+rnd.uniform(-.2,.2); yy=2.9+dy+rnd.uniform(-.12,.12); put(rnd.choice(SH),T((xx,yy,hgt(xx,yy)-s*.12))@R(rnd.random()*6.3,4,'Z')@Matrix.Diagonal((s,s,s*.9,1)))
        x+=.42
    for _ in range(46):
        x=rnd.uniform(-4.6,1.9); y=2.6
        while land(x,y)<.05 and y<3.6: y+=.02
        y+=.18*rnd.random(); fern(x,y,.20+.16*rnd.random(),rnd.randint(7,11))
    for x,y,L in((1.86,2.42,.30),(1.62,2.86,.34),(1.98,1.95,.30),(2.02,2.2,.26),(1.14,2.80,.22),(1.90,1.62,.24)): fern(x,y,L,10,max(.05,hgt(x,y)))
    for _ in range(120):
        x=rnd.uniform(-4.6,2.1); y=rnd.uniform(1.3,3.5)
        if not -.01<land(x,y)<.30: continue
        put(rnd.choice(TU),T((x,y,hgt(x,y)))@R(rnd.random()*6.3,4,'Z')@Matrix.Scale(rnd.uniform(.5,1.1),4))
    n=0
    while n<2600:
        x=rnd.uniform(-4.6,2.3); y=rnd.uniform(1.0,3.7)
        if land(x,y)<.0: continue
        n+=1; put(rnd.choice(MO),T((x,y,hgt(x,y)-.004))@R(rnd.random()*6.3,4,'Z')@Matrix.Scale(rnd.uniform(.7,1.5),4))
    for cx,cy,k in((-.55,2.74,7),(-3.05,2.62,8),(.98,2.66,4)):   # irises that stand in the shallow
        for _ in range(k): put(rnd.choice(IR),T((cx+rnd.gauss(0,.11),cy+rnd.gauss(0,.05),-.08))@R(rnd.random()*6.3,4,'Z')@Matrix.Scale(rnd.uniform(.75,1.05),4))
# ---------- maple over the pond: seen in the water, and its shade ----------
def mapleaf(vs,fs,A,s):
    k=len(vs); vs.append(tuple(A@V((0,0,0)))); q=[]
    for i,(a,l) in enumerate(((-2.2,.42),(-1.25,.78),(-.62,.36),(0,1.),(.62,.36),(1.25,.78),(2.2,.42))): vs.append(tuple(A@V((math.cos(a)*l*s,math.sin(a)*l*s,-.12*l*l*s))))
    fs+=[(k,k+1,k+2),(k,k+2,k+3),(k,k+3,k+4),(k,k+4,k+5),(k,k+5,k+6),(k,k+6,k+7)]
MPM=[mat(f'mp{i}',.45,c,trans=.5) for i,c in enumerate(((.13,.25,.035),(.20,.29,.040),(.09,.19,.030),(.42,.13,.025)))]; bark=mat('bark',.85,(.045,.032,.022))
def spray(i,n=230):   # one flat layer of a maple's leaves, a metre wide
    r=random.Random(100+i); vs=[];fs=[]
    for _ in range(n): q=.55*math.sqrt(r.random()); a=r.random()*math.tau; mapleaf(vs,fs,T((q*math.cos(a)*1.25,q*math.sin(a)*.85,.05*r.gauss(0,1)-.25*q*q))@R(r.random()*6.3,4,'Z')@R(r.gauss(0,.35),4,'X'),.036*r.uniform(.7,1.25))
    me=bpy.data.meshes.new('spray'); me.from_pydata(vs,[],fs); me.materials.append(MPM[3 if i==5 else i%3]); return me
SPR=[spray(i) for i in range(6)]
def limb(pts,r0,r1):
    cu=bpy.data.curves.new('l','CURVE'); cu.dimensions='3D'; cu.bevel_depth=1; cu.bevel_resolution=2; s=cu.splines.new('NURBS'); s.points.add(len(pts)-1); s.use_endpoint_u=True; s.order_u=4
    for i,(q,p) in enumerate(zip(s.points,pts)): q.co=(*p,1); q.radius=r0+(r1-r0)*i/(len(pts)-1)
    o=bpy.data.objects.new('l',cu); C.objects.link(o); cu.materials.append(bark)
with part('canopy'):
    r=random.Random(12)
    for (x0,y0),lean,h in(((-2.6,4.6),(.9,-1.6),3.6),((1.9,4.2),(-1.3,-1.9),3.3),((-.3,6.2),(.2,-1.2),5.2),((-5.4,4.4),(1.4,-1.0),3.8)):
        top=(x0+lean[0],y0+lean[1],h); limb([(x0,y0,.2),(x0+.1,y0-.1,h*.35),(x0+lean[0]*.5,y0+lean[1]*.45,h*.72),top],.075,.018)
        for b in range(9):
            t=.38+.6*r.random(); p=V((x0+lean[0]*t*t,y0+lean[1]*t*t,.2+(h-.2)*t)); a=r.random()*6.3; L=.7+1.1*r.random(); q=p+V((math.cos(a)*L,math.sin(a)*L*.9,.35*L*r.random())); limb([p,(p+q)/2+V((0,0,.12)),q],.020,.005)
            for s in(.45,.75,1.): put(r.choice(SPR[:5]) if r.random()<.9 else SPR[5],T(p.lerp(q,s)+V((r.gauss(0,.12),r.gauss(0,.12),.04)))@R(r.random()*6.3,4,'Z')@Matrix.Scale(r.uniform(.8,1.25),4))
    for _ in range(150):   # the wood behind: only a mass of leaves
        x=r.uniform(-9,7); y=r.uniform(5.5,9); z=r.uniform(.4,3.4+1.1*math.sin(x*.9+1)); put(r.choice(SPR[:3]),T((x,y,z))@R(r.random()*6.3,4,'Z')@R(r.uniform(.3,1.1),4,'X')@Matrix.Scale(r.uniform(1.6,2.8),4))
# ---------- the lantern ----------
LX,LY=1.36,2.36
def lantern():
    g=stone('g',300,1,0,col=[(.30,.29,.26)]*2,moss=.15,sub=2).materials[0]; m2=stone('g2',301,1,0,col=[(.27,.265,.245)]*2,moss=.62,sub=2).materials[0]; z0=hgt(LX,LY)-.01
    def hexa(prof,m,n=6,tw=0,wob=.0,name='h'):   # rings of a hexagon with soft corners
        nu=96; vs=[];fs=[]
        for r0,z in prof:
            for i in range(nu):
                a=i/nu*math.tau; k=math.cos(math.pi/n)/math.cos((a%(math.tau/n))-math.pi/n); k=1/max(1/k*.0+1/k,1.); c=.985*k+.015; q=r0*c; vs.append((q*math.cos(a+tw),q*math.sin(a+tw),z+wob*r0*abs(math.cos(a*n/2))**4))
        for j in range(len(prof)-1): fs+=[(j*nu+i,j*nu+(i+1)%nu,(j+1)*nu+(i+1)%nu,(j+1)*nu+i) for i in range(nu)]
        me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(m); o=put(me,T((LX,LY,z0))); o.modifiers.new('e','EDGE_SPLIT').split_angle=math.radians(38); return o
    hexa([(.001,.150),(.17,.150),(.182,.156),(.182,.182),(.172,.190),(.001,.190)],g)   # the table
    for i in range(4):   # legs that swing out
        a=math.radians(45+90*i); grid('leg',10,14,lambda u,v:(LX+math.cos(a)*(.115+.065*(1-v)**1.6)+(.032*(1.15-.3*v))*math.cos(u*math.tau)*1.0,LY+math.sin(a)*(.115+.065*(1-v)**1.6)+(.032*(1.15-.3*v))*math.sin(u*math.tau),z0-.05+.205*v),g)
    for i in range(6):   # the fire box: posts, sill, head
        a=math.radians(60*i); cx,cy=LX+.112*math.cos(a),LY+.112*math.sin(a); grid('post',12,2,lambda u,v:(cx+.021*math.cos(u*math.tau),cy+.021*math.sin(u*math.tau),z0+.188+.135*v),g)
    hexa([(.095,.188),(.128,.188),(.128,.212),(.095,.212)],g); hexa([(.095,.300),(.130,.300),(.130,.324),(.02,.324)],g)
    pa=mat('paper',.7,(.85,.78,.62),trans=.6); hexa([(.100,.205),(.100,.305)],pa,name='paper')
    hexa([(.02,.322),(.150,.322),(.285,.326),(.292,.338),(.282,.350),(.200,.385),(.115,.424),(.055,.447),(.030,.452),(.030,.470),(.048,.478),(.052,.496),(.036,.520),(.012,.540),(.0005,.548)],m2,wob=.045)   # the wide roof that waits for snow
    DATA['lamp']=[LX,LY,z0+.255]
    l=bpy.data.lights.new('flame','POINT'); l.energy=0; l.color=(1,.52,.18); l.shadow_soft_size=.03; o=bpy.data.objects.new('flame',l); o.location=(LX,LY,z0+.255); C.objects.link(o)
with part('lantern'): lantern()
with part('sign'):
    A=T((1.045,2.045,.135))@R(math.radians(-8),4,'Z')@R(math.radians(-32),4,'X'); wm=mat('signw',.6,(.34,.235,.13)); wn=bamat_ if 0 else wm
    me=bpy.data.meshes.new('sg'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(.27,.012,.105),verts=b.verts); bmesh.ops.bevel(b,geom=b.edges[:],offset=.004,segments=3,profile=.6,affect='EDGES'); b.to_mesh(me); b.free(); me.materials.append(wm); put(me,A); n=wm.node_tree.nodes; l=wm.node_tree.links; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(5,9,95); l.new(tc.outputs['Object'],mp.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.; t.inputs['Detail'].default_value=8; l.new(mp.outputs[0],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.3; r.color_ramp.elements[1].position=.72; r.color_ramp.elements[0].color=(.20,.13,.07,1); r.color_ramp.elements[1].color=(.44,.32,.19,1); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],n['Principled BSDF'].inputs['Base Color'])
    for x in(-.10,.10): grid('stake',10,2,lambda u,v:tuple(A@V((x+.008*math.cos(u*math.tau),.012+.008*math.sin(u*math.tau),-.16+.20*v))),bark)
    DATA['sign']=[list(A@V((x,-.0062,z))) for x,z in((-.135,.0525),(.135,.0525),(.135,-.0525),(-.135,-.0525))]
# ---------- the bamboo spout ----------
def bam(name,p0,p1,rad,nodes,m,half=False):
    p0,p1=V(p0),V(p1); d=(p1-p0); L=d.length; Q=d.to_track_quat('X','Z').to_matrix().to_4x4(); A=T(p0)@Q
    def rr(u): t=min(abs(u-k) for k in nodes); return rad*(1+.09*math.exp(-(t*L/.004)**2)-.05*math.exp(-((t*L-.009)/.004)**2))
    f=(lambda u,v:tuple(A@V((u*L,rr(u)*math.cos(math.tau*v),rr(u)*math.sin(math.tau*v))))) if not half else (lambda u,v:tuple(A@V((u*L,rr(u)*math.cos(math.pi+math.pi*v),rr(u)*math.sin(math.pi+math.pi*v)))))
    o=grid(name,240,28,f,m); q=.80*rad
    if half: grid(name+'i',120,20,lambda u,v:tuple(A@V((u*L,q*math.cos(math.pi+math.pi*v),q*math.sin(math.pi+math.pi*v)))),bin_); [grid(name+'e',120,1,lambda u,v:tuple(A@V((u*L,s*(q+(rr(u)-q)*v),0))),bcut) for s in(-1,1)]; [grid(name+'c',1,20,lambda u,v:tuple(A@V((e*L,(q+(rad-q)*u)*math.cos(math.pi+math.pi*v),(q+(rad-q)*u)*math.sin(math.pi+math.pi*v)))),bcut) for e in(0,1)]
    else: [grid(name+'c',1,28,lambda u,v:tuple(A@V((e*L,(q+(rad-q)*u)*math.cos(math.tau*v),(q+(rad-q)*u)*math.sin(math.tau*v)))),bcut) for e in(0,1)]; grid(name+'in',30,28,lambda u,v:tuple(A@V((u*L,q*math.cos(math.tau*v),q*math.sin(math.tau*v)))),bin_)
    return o
def bamat(name,c0,c1):
    m=mat(name,.36,c0,coat=.15); n=m.node_tree.nodes; l=m.node_tree.links; tc=n.new('ShaderNodeUVMap'); tc.uv_map='u'; mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,46,1); l.new(tc.outputs[0],mp.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.6; t.inputs['Detail'].default_value=8; l.new(mp.outputs[0],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.70; r.color_ramp.elements[0].color=(*c0,1); r.color_ramp.elements[1].color=(*c1,1); l.new(t.outputs[0],r.inputs[0])
    t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=7; t2.inputs['Detail'].default_value=8; tc2=n.new('ShaderNodeTexCoord'); l.new(tc2.outputs['Object'],t2.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.45; mr.inputs[2].default_value=.70; mr.inputs[4].default_value=.75; l.new(t2.outputs[0],mr.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(mr.outputs[0],mx.inputs[0]); l.new(r.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(c0[0]*.42,c0[1]*.44,c0[2]*.42,1); l.new(mx.outputs[2],m.node_tree.nodes['Principled BSDF'].inputs['Base Color']); return m
bamb=bamat('bamb',(.20,.165,.062),(.36,.30,.125)); bin_=bamat('bin',(.16,.125,.055),(.26,.21,.10)); bcut=mat('bcut',.6,(.40,.33,.18)); rope=mat('rope',.9,(.10,.075,.045))
SPX,SPY=-.98,2.50
with part('spout'):
    bam('post',(SPX-.10,3.02,-.05),(SPX-.10,3.02,.44),.038,(0,.5,.98),bamb); bam('pipe',(SPX-.10,3.10,.375),(SPX,SPY,.265),.024,(0,.30,.72,1.0),bamb)
    for k in range(5): grid('rp',24,6,lambda u,v:(SPX-.10+(.043+.005*math.cos(v*math.tau))*math.cos(u*math.tau),3.02+(.043+.005*math.cos(v*math.tau))*math.sin(u*math.tau),.33+k*.0098+.005*math.sin(v*math.tau)+.018*math.sin(u*math.tau+k)),rope)
    DATA['spout']=[SPX,SPY,.258]
# ---------- the deck: boards that run along the water, at an angle ----------
DA=math.radians(9.5); D0=V((0,1.00,.13)); dx=V((math.cos(DA),math.sin(DA),0)); dy=V((-math.sin(DA),math.cos(DA),0)); DK=lambda s,t,z=0:D0+dx*s+dy*t+V((0,0,z))
def deckm(i):
    m=mat(f'plank{i}',.62,(.2,.15,.1)); n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; uv=n.new('ShaderNodeUVMap'); uv.uv_map='u'; mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(2.2,26,1); mp.inputs['Location'].default_value=(i*3.7,i*9.1,0); l.new(uv.outputs[0],mp.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.5; t.inputs['Detail'].default_value=12; t.inputs['Roughness'].default_value=.68; t.inputs['Distortion'].default_value=.6; l.new(mp.outputs[0],t.inputs[0])
    mp2=n.new('ShaderNodeMapping'); mp2.inputs['Scale'].default_value=(3,210,1); l.new(uv.outputs[0],mp2.inputs[0]); t2=n.new('ShaderNodeTexNoise'); t2.inputs['Scale'].default_value=1; t2.inputs['Detail'].default_value=6; l.new(mp2.outputs[0],t2.inputs[0]); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.33; e[0].color=(.050,.034,.022,1); e[1].position=.70; e[1].color=(.215,.165,.115,1); q=e.new(.5); q.color=(.125,.088,.056,1); mx=n.new('ShaderNodeMath'); mx.operation='MULTIPLY_ADD'; mx.inputs[1].default_value=.45; l.new(t2.outputs[0],mx.inputs[0]); m3=n.new('ShaderNodeMath'); m3.operation='MULTIPLY'; m3.inputs[1].default_value=.60; l.new(t.outputs[0],m3.inputs[0]); l.new(m3.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],r.inputs[0])
    w=n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=2.6; w.inputs['Detail'].default_value=5; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],w.inputs[0]); wr=n.new('ShaderNodeMapRange'); wr.inputs[1].default_value=.46; wr.inputs[2].default_value=.60; l.new(w.outputs[0],wr.inputs[0])   # where it's still wet from the rain
    mm=n.new('ShaderNodeMix'); mm.data_type='RGBA'; mm.blend_type='MULTIPLY'; l.new(wr.outputs[0],mm.inputs[0]); l.new(r.outputs[0],mm.inputs[6]); mm.inputs[7].default_value=(.40,.38,.36,1); l.new(mm.outputs[2],b.inputs['Base Color']); ro=n.new('ShaderNodeMapRange'); ro.inputs[3].default_value=.68; ro.inputs[4].default_value=.16; l.new(wr.outputs[0],ro.inputs[0]); l.new(ro.outputs[0],b.inputs['Roughness'])
    bu=n.new('ShaderNodeBump'); bu.inputs['Strength'].default_value=.55; bu.inputs['Distance'].default_value=.003; l.new(mx.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal']); return m
with part('deck'):
    t=0.; bw=.118
    for i in range(5):
        dz=rnd.uniform(-.002,.002); m=deckm(i); e=.008; S0,S1=-4.,2.4
        def f(u,v):   # round the top edges: down the front, over, down the back
            pr=[(0,-.045),(0,-.010),(.0025,-.0035),(.009,0),(bw*.33,.0008),(bw*.66,.0006),(bw-.009,0),(bw-.0025,-.0035),(bw,-.010),(bw,-.045)]; k=v*9; j=min(8,int(k)); q=k-j; a,bb=pr[j],pr[j+1]; y=a[0]+(bb[0]-a[0])*q; z=a[1]+(bb[1]-a[1])*q; s=S0+(S1-S0)*u; p=DK(s,t-bw+y,z+dz+.0016*math.sin(s*3+i)); return tuple(p)
        grid('board',500,54,f,m,uv=lambda u,v:(u*6.4,v))
        for s in(-3.4,-2.35,-1.3,-.25,.72,1.6):
            for q in(.028,.090): put(ico('n',3,mat('nail',.42,(.07,.058,.05))),T(DK(s+rnd.uniform(-.005,.005),t-bw+q,.0004+dz))@Matrix.Diagonal((.0052,.0052,.0016,1)))
        t-=bw+.0065
    [grid('beam',4,2,lambda u,v:tuple(DK(-4+6.4*u,-.02,-.05-.20*v)),mat('beam',.8,(.05,.038,.028)))]
    DATA['deck']=[list(D0),list(dx),list(dy)]
    # the half bamboo the leaf sails along
    C0,C1,CT=-.62,.50,-.062; a=DK(C0,CT,.040); b=DK(C1,CT,.040); bam('chan',a,b,.044,(.0,.215,.43,.645,.86,1.),bamb,True); DATA['chan']=[C0,C1,CT,.040,.044*.80]
    pm_=[stone(f'pb{i}',500+i,.42,.035,col=[c]*2,sub=6) for i,c in enumerate(((.46,.44,.39),(.42,.41,.38),(.49,.46,.40)))]; DATA['peb']=[]
    for i,s in enumerate((.605,.735,.865)): put(pm_[i],T(DK(s,-.056+(.006,-.008,.003)[i],.012))@R(i*1.3+DA,4,'Z')@Matrix.Diagonal((.052,.045,.046,1))); DATA['peb'].append(list(DK(s,-.056+(.006,-.008,.003)[i],.030)))
    for s in(C0+.10,C1-.10): grid('wedge',1,1,lambda u,v:(0,0,0),bark) if 0 else box_(DK(s,CT-.040,.006),.012,.05,.012) if 0 else None
with part('buds'):
    for i,(x,y,h,o,k,a) in enumerate(((-.70,1.80,.10,.0,.17,.5),(.44,2.36,.13,.10,.19,2.),(-1.72,2.02,.12,.0,.18,4.),(-2.2,1.72,.10,.06,.17,1.),(-1.20,2.30,.14,.02,.17,3.),(1.10,1.80,.09,.0,.15,2.))):
        M_=T((x,y,h-.004))@R(.16*math.sin(a*3),4,'X')@R(a,4,'Z')@Matrix.Scale(k,4); flower(o,M_,9+i); grid('stem',8,6,lambda u,v:(x+.0042*math.cos(u*math.tau)+.02*(1-v)**2,y+.0042*math.sin(u*math.tau),-.05+(h+.05)*v),gmt[2])
# ---------- light ----------
def light(sun=1.,sky=1.):
    for o in [o for o in C.objects if o.type=='LIGHT' and o.data.type=='SUN']: bpy.data.objects.remove(o)
    if sun: l=bpy.data.lights.new('sun','SUN'); l.energy=7.5*sun; l.angle=math.radians(.9); l.color=(1,.82,.58); o=bpy.data.objects.new('sun',l); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((.84,-.20,-.58)).normalized().to_track_quat('-Z','Y'); C.objects.link(o)
    W=S.world or bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; n=W.node_tree.nodes; l=W.node_tree.links; n.clear(); out=n.new('ShaderNodeOutputWorld'); b=n.new('ShaderNodeBackground'); l.new(b.outputs[0],out.inputs[0]); g=n.new('ShaderNodeNewGeometry'); s=n.new('ShaderNodeSeparateXYZ'); tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Generated'],s.inputs[0]); r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=0; e[0].color=(.95,.86,.72,1); e[1].position=.75; e[1].color=(.36,.53,.80,1); q=e.new(.28); q.color=(.70,.78,.86,1); l.new(s.outputs[2],r.inputs[0]); l.new(r.outputs[0],b.inputs[0]); b.inputs[1].default_value=1.05*sky
def vis(names,cam_=None,all_=None):
    for o in C.objects:
        if o.get('g') in names:
            if cam_ is not None: o.visible_camera=cam_
            if all_ is not None: o.hide_render=not all_
def shotx(name,border=None):
    S.render.use_border=bool(border); S.render.use_crop_to_border=bool(border)
    if border: S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=border
    S.render.filepath=OUT+name; bpy.ops.render.render(write_still=True); print('shot',name,flush=True)
def hold():   # the water's face: what's under it doesn't show
    m=bpy.data.materials.new('hold'); m.use_nodes=True; n=m.node_tree.nodes; n.clear(); h=n.new('ShaderNodeHoldout'); o=n.new('ShaderNodeOutputMaterial'); m.node_tree.links.new(h.outputs[0],o.inputs[0]); p=grid('hold',1,1,lambda u,v:(-9+16*u,-1+7*v,0),m); p.visible_diffuse=p.visible_glossy=p.visible_shadow=p.visible_transmission=p.visible_volume_scatter=False; return p
exec(open('/home/user/lab/pd/pool2.py').read())

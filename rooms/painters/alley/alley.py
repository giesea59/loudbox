# Neon Alley: you stand in a narrow alley at night, just after the rain. x right, y away, z up, metres, the eye at 0, the ground 1.65 under it.
# alley.py look|data|static|s0..s4|floor|col [spp] [width]     static: red = lamps and windows, green = the sky and the street at the end, blue = the drinks machine; s0..s4: three signs each
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
MODES=sys.argv[1].split(','); MODE=MODES[0]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 24; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT=os.environ.get('OUTD','/home/user/lab/al/out/'); t0=time.time()
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.55; G0=-1.65
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.cycles.diffuse_bounces=3; S.cycles.glossy_bounces=2; S.cycles.sample_clamp_indirect=3; S.view_settings.view_transform='Standard'; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2; S.render.film_transparent=True
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); C.objects.link(co); S.camera=co; cam.sensor_fit='HORIZONTAL'; cam.sensor_width=36; cam.lens=36*F/AS; cam.shift_y=(HV-.5)/AS; cam.clip_start=.1; cam.clip_end=400; co.rotation_euler=(math.pi/2,0,0)
def pix(p): return p[0]*F/p[1],HV-p[2]*F/p[1]
exec(open('/home/user/lab/common/bl.py').read())
def nodes(name,rough=.8,spec=.3): m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; return m,n,m.node_tree.links,b
def finish(m,n,l,b,col):   # col: a socket with the colour; the light is baked grey, the colour on a plate of its own
    if HUE: n.clear() if 0 else None; e=n.new('ShaderNodeEmission'); o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; d=n.new('ShaderNodeSeparateColor'); d.mode='HSV'; k=n.new('ShaderNodeCombineColor'); k.mode='HSV'; l.new(col,d.inputs[0]); l.new(d.outputs[0],k.inputs[0]); l.new(d.outputs[1],k.inputs[1]); k.inputs[2].default_value=1; l.new(k.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0])
    elif GREY: d=n.new('ShaderNodeSeparateColor'); d.mode='HSV'; l.new(col,d.inputs[0]); l.new(d.outputs[2],b.inputs['Base Color'])
    else: l.new(col,b.inputs['Base Color'])
    return m
def grime(name,c1,c2,c3,scale=.7,rough=(.55,.95),brick=None,bump=.004,drip=.5,spec=.3):   # plaster or concrete, or tiles and bricks, stained by the rain
    m,n,l,b=nodes(name,.8,spec); tc=n.new('ShaderNodeNewGeometry').outputs['Position']; t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=9; t.inputs['Roughness'].default_value=.62; l.new(tc,t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.34; r.color_ramp.elements[1].position=.68; r.color_ramp.elements[0].color=(*c1,1); r.color_ramp.elements[1].color=(*c2,1); l.new(t.outputs[0],r.inputs[0]); col=r.outputs[0]
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(2.6,2.6,.16); l.new(tc,mp.inputs[0]); d=n.new('ShaderNodeTexNoise'); d.inputs['Scale'].default_value=2.2; d.inputs['Detail'].default_value=7; l.new(mp.outputs[0],d.inputs[0]); q=n.new('ShaderNodeMapRange'); q.inputs[1].default_value=.50; q.inputs[2].default_value=.72; l.new(d.outputs[0],q.inputs[0]); k=n.new('ShaderNodeMath'); k.operation='MULTIPLY'; k.inputs[1].default_value=drip; l.new(q.outputs[0],k.inputs[0]); mx=n.new('ShaderNodeMixRGB'); l.new(k.outputs[0],mx.inputs[0]); l.new(col,mx.inputs[1]); mx.inputs[2].default_value=(*c3,1); col=mx.outputs[0]; h=t.outputs[0]
    if brick:
        w,hh,mort,cm,flip=brick; mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(math.pi/2,0,math.pi/2) if flip else (math.pi/2,0,0); l.new(tc,mp.inputs[0]); sp=n.new('ShaderNodeSeparateXYZ'); l.new(tc,sp.inputs[0]); cb=n.new('ShaderNodeCombineXYZ'); l.new(sp.outputs[1 if flip else 0],cb.inputs[0]); l.new(sp.outputs[2],cb.inputs[1]); bt=n.new('ShaderNodeTexBrick'); bt.inputs['Scale'].default_value=1; bt.inputs['Brick Width'].default_value=w; bt.inputs['Row Height'].default_value=hh; bt.inputs['Mortar Size'].default_value=mort; bt.inputs['Mortar Smooth'].default_value=.2; bt.inputs['Bias'].default_value=0; bt.inputs['Color1'].default_value=(.62,.62,.62,1); bt.inputs['Color2'].default_value=(1.,1.,1.,1); bt.inputs['Mortar'].default_value=(*cm,1); l.new(cb.outputs[0],bt.inputs[0]); mm=n.new('ShaderNodeMixRGB'); mm.blend_type='MULTIPLY'; mm.inputs[0].default_value=1; l.new(col,mm.inputs[1]); l.new(bt.outputs[0],mm.inputs[2]); col=mm.outputs[0]; bb=n.new('ShaderNodeBump'); bb.invert=True; bb.inputs['Distance'].default_value=.006; l.new(bt.outputs[1],bb.inputs['Height'])
    u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=bump; f=n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=28; f.inputs['Detail'].default_value=8; l.new(tc,f.inputs[0]); l.new(f.outputs[0],u.inputs['Height']); brick and l.new(bb.outputs[0],u.inputs['Normal']); l.new(u.outputs[0],b.inputs['Normal']); rr=n.new('ShaderNodeMapRange'); rr.inputs[3].default_value=rough[1]; rr.inputs[4].default_value=rough[0]; l.new(q.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],b.inputs['Roughness']); return finish(m,n,l,b,col)
CONC=grime('conc',(.16,.155,.15),(.30,.29,.275),(.055,.055,.05)); PLA=grime('pla',(.34,.30,.24),(.46,.42,.34),(.10,.09,.07),1.1); PLB=grime('plb',(.16,.22,.22),(.26,.33,.32),(.05,.06,.055),.9); TIL=grime('til',(.24,.30,.30),(.40,.46,.44),(.07,.08,.075),.8,(.12,.40),(.20,.10,.007,(.35,.35,.33),True),.0015,.5,.6); BRI=grime('bri',(.24,.085,.05),(.36,.15,.09),(.07,.035,.025),1.,(.5,.95),(.23,.075,.010,(.55,.52,.48),True),.004,.55); TIW=grime('tiw',(.52,.51,.47),(.66,.64,.58),(.14,.12,.09),.8,(.10,.35),(.11,.11,.006,(.30,.29,.27),True),.001,.45,.6)
SHU=grime('shu',(.22,.24,.25),(.34,.36,.36),(.09,.06,.04),1.6,(.35,.7),None,.001,.55,.5); WOO=grime('woo',(.12,.055,.025),(.22,.11,.05),(.03,.018,.012),2.5,(.35,.75),None,.003,.35); RUST=grime('rust',(.10,.045,.025),(.20,.10,.055),(.03,.02,.015),3.,(.6,.95),None,.003,.3)
BLK=mat('blk',(.014,.014,.016),.42); IRN=mat('irn',(.10,.10,.11),.42,metal=.7); ALU=mat('alu',(.52,.53,.55),.34,metal=.9); WHT=mat('wht',(.62,.62,.58),.45); PVC=mat('pvc',(.42,.41,.37),.5); RUB=mat('rub',(.02,.02,.022),.7); CRT=[mat('c%d'%i,c,.45) for i,c in enumerate([(.55,.36,.02),(.42,.03,.02),(.03,.10,.34),(.05,.22,.09)])]; GRN=mat('grn',(.05,.13,.03),.55,spec=.3); POT=mat('pot',(.30,.12,.06),.75); BINM=mat('bin',(.03,.10,.16),.42); GLS=mat('gls',(.03,.035,.04),.08,spec=.8)
def emi(name,col,e,vis=1,soft=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); a=n.new('ShaderNodeEmission'); a.inputs[0].default_value=(*col,1); a.inputs[1].default_value=e; o=n.new('ShaderNodeOutputMaterial'); l.new(a.outputs[0],o.inputs[0])
    if soft: w=n.new('ShaderNodeLayerWeight'); w.inputs[0].default_value=.5; q=n.new('ShaderNodeMapRange'); q.inputs[3].default_value=e; q.inputs[4].default_value=e*.12; l.new(w.outputs[1],q.inputs[0]); l.new(q.outputs[0],a.inputs[1])
    return m
# ---------- light: which of the lamps burn in this picture ----------
ST=[m for m in MODES][0]=='static'; LOOK=MODE=='look'
KW=(1,0,0) if ST else (1.,.62,.30) if LOOK else (0,0,0); KS=(0,1,0) if ST else (.30,.42,.75) if LOOK else (0,0,0); KV=(0,0,1) if ST else (.80,.95,1.) if LOOK else (0,0,0)
WIN=emi('win',KW,1.0); WIN2=emi('win2',KW,.45); LAN=emi('lan',KW,1.5,1,1); FARL=emi('farl',KS,1.6); VEN=emi('ven',KV,1.5)
if HUE: WIN=mat('win',(1.,.92,.80),.5); WIN2=mat('win2',(1.,.90,.75),.5); LAN=mat('lan',(1.,.24,.12),.6); FARL=mat('farl',(1,1,1)); VEN=mat('ven',(1,1,1))
# ---------- the two sides: houses, each with its own front ----------
WX=3.05
def wall(s,y0,y1,z1,m,x=WX): xs=s*x; box((min(xs,xs+s*.3),max(xs,xs+s*.3),y0,y1,G0-.1,z1),m); return xs
def along(s,y0,y1,z0,z1,d,m,x=WX,bev=0): xs=s*x; return box((min(xs,xs-s*d),max(xs,xs-s*d),y0,y1,z0,z1),m,'bg',bev)   # something d thick on a wall
def window(s,y,z,w,h,lit,x=WX,bars=0): along(s,y-w/2-.06,y+w/2+.06,z-h/2-.06,z+h/2+.06,.05,ALU if rnd.random()<.6 else WOO,x); along(s,y-w/2,y+w/2,z-h/2,z+h/2,.056,lit,x); [along(s,y+q*w-.012,y+q*w+.012,z-h/2,z+h/2,.075,ALU,x) for q in(-.0,)]; bars and [along(s,y-w/2+w*i/7-.008,y-w/2+w*i/7+.008,z-h/2-.05,z+h/2+.05,.16,IRN,x) for i in range(8)]; along(s,y-w/2-.1,y+w/2+.1,z-h/2-.12,z-h/2-.06,.12,CONC,x)
def shutter(s,y0,y1,z1,x=WX): xs=s*(x-.02); n=int((z1-G0)/.075); vs=[(xs-s*(.018 if i%2 else 0),y,G0+i*(z1-G0)/n) for i in range(n+1) for y in(y0,y1)]; put(mesh(vs,[(2*i,2*i+1,2*i+3,2*i+2) for i in range(n)],SHU)); along(s,y0-.05,y1+.05,z1,z1+.28,.26,SHU,x,.01); [along(s,y-.04,y+.04,G0,z1,.07,ALU,x) for y in(y0,y1)]
def aircon(s,y,z,x=WX): along(s,y-.40,y+.40,z,z+.56,.32,WHT,x,.02); M=T((s*(x-.33),y-.10,z+.28))@RY(math.pi/2); [tube((0,0,0),(0,0,.012),.21,IRN,n=28,M=M)]; [put(mesh(*(lambda r:([(math.cos(a*math.pi/18)*(r+q),math.sin(a*math.pi/18)*(r+q),.016*(1 if s<0 else -1)) for q in(-.004,.004) for a in range(36)],[(a,(a+1)%36,36+(a+1)%36,36+a) for a in range(36)]))(r),WHT),M) for r in(.05,.09,.13,.17,.205)]; [along(s,y+q-.02,y+q+.02,z-.32,z,.03,IRN,x) for q in(-.3,.3)]; [along(s,y+q-.02,y+q+.02,z-.03,z,.34,IRN,x) for q in(-.3,.3)]; pipe([(s*(x-.06),y+.32,z+.1),(s*(x-.05),y+.50,z+.0),(s*(x-.05),y+.50,z-1.2)],.022,PVC)
def curve(P,r,m,nurbs=True,g='bg'):
    cu=bpy.data.curves.new('k','CURVE'); cu.dimensions='3D'; cu.bevel_depth=r; cu.bevel_resolution=3; s=cu.splines.new('NURBS' if nurbs else 'POLY'); s.points.add(len(P)-1); s.use_endpoint_u=True; s.order_u=3
    for q,p in zip(s.points,P): q.co=(*p,1)
    cu.materials.append(m); o=bpy.data.objects.new('k',cu); C.objects.link(o); o['g']=g; return o
def pipe(P,r,m=PVC): return curve(P,r,m)
def sag(a,b,d,r=.009,m=RUB,n=14): a,b=V(a),V(b); return curve([tuple(a.lerp(b,i/n)-V((0,0,d*4*(i/n)*(1-i/n)))) for i in range(n+1)],r,m,False)
# left: tiles below, plaster above; a shutter; brick; a ramen place with its light; right: white tiles, plaster, concrete
wall(-1,3.0,6.6,7.5,TIW); wall(-1,6.6,10.4,9.,PLA,3.12); wall(-1,10.4,15.2,8.,BRI,2.98); wall(-1,15.2,22,10.,CONC,3.1); wall(-1,22,34,9.,PLB,3.0)
wall(1,3.0,6.2,8.,PLB,3.1); wall(1,6.2,9.6,9.,BRI,3.02); wall(1,9.6,14.,7.5,PLA,3.12); wall(1,14.,20.,10.,TIL,3.0); wall(1,20,34,9.,CONC,3.08)
shutter(-1,3.7,5.7,.75); shutter(1,6.8,8.8,.7,3.02); shutter(1,15,16.8,.7,3.0); shutter(-1,16.2,18.,.6,3.1)
for s,y,z,w,h,l,x,b in((-1,8.2,2.6,1.1,.9,WIN2,3.12,1),(-1,12.4,2.7,1.3,1.,WIN,2.98,0),(-1,12.4,5.2,1.3,1.,GLS,2.98,0),(1,4.9,2.9,1.2,1.,WIN2,3.1,1),(1,11.6,2.5,1.2,.9,WIN,3.12,0),(1,17,3.,1.4,1.,WIN2,3.,0),(-1,18.5,3.,1.4,1.,WIN,3.1,0),(1,7.8,4.4,1.1,1.,GLS,3.02,0),(-1,5.2,4.2,1.1,1.,GLS,3.05,0),(1,12.,5.,1.2,1.,WIN2,3.12,0),(-1,25,2.,1.6,1.,WIN,3.,0),(1,25,2.5,1.6,1.,WIN,3.08,0)): window(s,y,z,w,h,l,x,b)
# the ramen place on the left: an opening full of warm light, a counter, a cloth over it, lanterns
y0,y1=7.3,10.0; along(-1,y0,y1,G0+.35,.75,.02,WIN2,3.10); along(-1,y0,y1,G0,G0+.36,.05,WOO,3.12); along(-1,y0-.1,y0,G0,.95,.16,WOO,3.12); along(-1,y1,y1+.1,G0,.95,.16,WOO,3.12); along(-1,y0-.1,y1+.1,.75,.95,.55,WOO,3.12,.01)
for i in range(4):
    ya=y0+i*(y1-y0)/4; yb=ya+(y1-y0)/4; dd=.055+.03*(i%2); [along(-1,q-.03,q+.03,G0,.75,dd+.01,WOO,3.12) for q in(ya+.03,yb-.03)]; [along(-1,ya,yb,z-.02,z+.02,dd,WOO,3.12) for z in(G0+.36,-.45,.72)]; [along(-1,ya+(yb-ya)*k/4-.007,ya+(yb-ya)*k/4+.007,G0+.36,.72,dd-.01,WOO,3.12) for k in(1,2,3)]; [along(-1,ya,yb,G0+.36+k*.21-.006,G0+.36+k*.21+.006,dd-.012,WOO,3.12) for k in range(1,10)]
CLO=mat('noren',(.50,.035,.03),.85)
for i in range(5):
    ya=y0+.12+i*(y1-y0-.24)/5; yb=ya+(y1-y0-.24)/5-.03; n=8; vs=[(-2.60+.02*math.sin(a*1.9+i)*b/4+.03*(b/4)**2*math.sin(i*2.1),ya+(yb-ya)*a/n,.72-.46*b/4) for b in range(5) for a in range(n+1)]; put(mesh(vs,[(b*9+a,b*9+a+1,b*9+a+10,b*9+a+9) for b in range(4) for a in range(n)],CLO,True))
def lantern(x,y,z,r=.17,h=.40,m=LAN):
    n,k=28,30; vs=[]
    for j in range(k+1): t=j/k; rr=r*(.52+.48*math.sin(math.pi*min(max(t,.0),1))**.55)*(1+.018*math.cos(t*k*math.pi)); vs+=[(x+math.cos(a*2*math.pi/n)*rr,y+math.sin(a*2*math.pi/n)*rr,z+h/2-h*t) for a in range(n)]
    put(mesh(vs,[(j*n+a,j*n+(a+1)%n,j*n+n+(a+1)%n,j*n+n+a) for j in range(k) for a in range(n)],m,True)); [tube((x,y,z+s*h/2-.015),(x,y,z+s*h/2+.015),r*.55,BLK,n=24) for s in(-1,1)]; tube((x,y,z+h/2),(x,y,z+h/2+.25),.006,RUB,n=5)
for i in range(4): lantern(-2.52,7.45+i*.80,.42+.0)
for i in range(3): box((-2.62,-2.30,7.7+i*.8,8.02+i*.8,G0+.62,G0+.66),WOO,'bg',.01); [tube((x,y,G0),(x,y,G0+.62),.014,IRN,n=8) for x in(-2.58,-2.34) for y in(7.74+i*.8,7.98+i*.8)]
# what stands and hangs about
for s,y,z,x in((-1,6.1,1.6,3.05),(1,5.8,1.2,3.1),(1,9.2,2.1,3.02),(-1,11.0,1.3,2.98),(1,13.2,1.0,3.12),(-1,14.4,3.6,2.98),(1,10.2,3.6,3.12),(-1,15.8,1.8,3.1),(1,18.4,1.5,3.),(-1,20,2.2,3.1),(-1,4.4,2.9,3.05)): aircon(s,y,z,x)
for s,y,x,r in((-1,6.55,3.05,.055),(-1,10.35,3.12,.06),(1,6.25,3.1,.05),(1,9.55,3.02,.06),(1,13.9,3.12,.055),(-1,15.1,2.98,.06),(-1,3.6,3.05,.04),(1,9.35,3.02,.035)): pipe([(s*(x-.09),y,G0),(s*(x-.09),y,7.4)],r); [along(s,y-r-.02,y+r+.02,z,z+.03,.10+r,IRN,x) for z in(-1,.6,2.2,3.8,5.4)]
for i in range(26): y=rnd.uniform(4,24); sag((-3,y,rnd.uniform(3.6,7)),(3,y+rnd.uniform(-4,4),rnd.uniform(3.6,7)),rnd.uniform(.15,.7),rnd.choice((.006,.009,.013)))
for i in range(8): s=rnd.choice((-1,1)); y=rnd.uniform(4,16); sag((s*2.96,y,rnd.uniform(1.8,4)),(s*2.96,y+rnd.uniform(2,6),rnd.uniform(1.8,4)),.2,.012)
def crate(x,y,z,m,yaw=0):
    M=T((x,y,z))@RZ(yaw); w,d,h=.44,.33,.27; [box(b,m,'bg',.006,M) for b in((-w/2,w/2,-d/2,d/2,0,.02),(-w/2,-w/2+.02,-d/2,d/2,0,h),(w/2-.02,w/2,-d/2,d/2,0,h),(-w/2,w/2,-d/2,-d/2+.02,0,.07),(-w/2,w/2,-d/2,-d/2+.02,.11,.15),(-w/2,w/2,-d/2,-d/2+.02,.21,h),(-w/2,w/2,d/2-.02,d/2,0,h))]; [box((-w/2+w*i/5-.012,-w/2+w*i/5+.012,-d/2,-d/2+.022,0,h),m,'bg',0,M) for i in range(6)]
for x,y,z,c,a in((-2.62,5.95,0,0,.1),(-2.60,5.98,.28,1,-.06),(-2.64,5.93,.56,0,.12),(-2.12,6.10,0,2,.3),(2.62,6.5,0,1,.1),(2.58,6.52,.28,0,-.1),(-2.6,11.2,0,3,0),(-2.58,11.2,.28,0,.2),(2.6,10.6,0,2,.1),(2.62,10.6,.28,2,-.1),(2.6,10.62,.56,1,.05)): crate(x,y,G0+z,CRT[c],a)
def bin_(x,y,yaw=0): M=T((x,y,G0))@RZ(yaw); tube((0,0,.0),(0,0,.66),.23,BINM,n=36,r2=.28,M=M); tube((0,0,.66),(0,0,.70),.30,BINM,n=36,M=M); tube((0,0,.70),(0,0,.76),.27,BINM,n=36,r2=.12,M=M)
bin_(-2.62,6.72); bin_(2.66,9.2,.4); bin_(2.60,13.6); bin_(-2.6,14.2)
def plant(x,y,h=.6,seed=1):
    tube((x,y,G0),(x,y,G0+.24),.11,POT,n=24,r2=.15); r=random.Random(seed); vs=[];fs=[]
    for i in range(70):
        a=r.uniform(0,6.28); e=r.uniform(.2,1.25); L=r.uniform(.4,1.)*h; d=V((math.cos(a)*math.cos(e),math.sin(a)*math.cos(e),math.sin(e))); s=d.cross(V((0,0,1))).normalized()*.022; p=V((x,y,G0+.24)); k=len(vs)
        for t in range(5): u=t/4; c=p+d*L*u-V((0,0,L*.45*u*u)); w=math.sin(math.pi*(.12+.86*u)); vs+=[tuple(c-s*w),tuple(c+s*w)]
        fs+=[(k+2*t,k+2*t+1,k+2*t+3,k+2*t+2) for t in range(4)]
    put(mesh(vs,fs,GRN,True))
plant(-2.55,10.35,.7,3); plant(2.55,8.3,.6,5); plant(2.62,12.6,.8,8); plant(-2.5,12.9,.6,11)
def stair(s,y,z0,z1,x):   # iron stairs at the back
    n=14
    for i in range(n): z=lerp(z0,z1,i/n); box((min(s*x,s*(x-.8)),max(s*x,s*(x-.8)),y+i*.24,y+i*.24+.22,z,z+.03),IRN)
    [curve([(s*(x-q),y,z0),(s*(x-q),y+n*.24,z1)],.03,IRN,False) for q in(.02,.8)]; curve([(s*(x-.8),y,z0+.95),(s*(x-.8),y+n*.24,z1+.95)],.02,IRN,False)
stair(-1,18.6,G0,1.9,3.1)
# signs far down the alley, too far to read
def far_(s,y,z,w,h,c,i): m=mat('fs%d'%i,c) if HUE else emi('fs%d'%i,tuple(k*q for k,q in zip(KW,c)) if LOOK else KW,1.3); x=s*(2.95-w/2-.12); box((x-w/2-.03,x+w/2+.03,y+.02,y+.12,z-h/2-.03,z+h/2+.03),BLK); box((x-w/2,x+w/2,y,y+.02,z-h/2,z+h/2),m); [tube((x,y+.07,z+q*h*.4),(s*2.95,y+.07,z+q*h*.4),.02,IRN,n=6) for q in(-1,1)]
for i,q in enumerate(((-1,14.,1.4,.42,1.5,(1.,.10,.16)),(1,15.5,2.6,.5,1.6,(1.,.52,.08)),(-1,17.5,3.4,.5,1.8,(.10,.75,1.)),(1,18.5,.7,.6,.9,(1.,.12,.45)),(-1,21,1.2,.9,.5,(1.,.72,.20)),(1,22,3.6,.6,1.6,(.25,1.,.45)),(-1,25,3.6,1.,.6,(1.,.20,.12)),(1,27,1.4,1.1,.7,(.55,.35,1.)),(-1,30,1.6,1.2,.9,(1.,.45,.10)))): far_(*q,i)
for i,(s,y,z,w,h,c) in enumerate(((1,5.35,.1,.42,.60,(.55,.50,.38)),(1,5.85,.05,.42,.60,(.50,.16,.12)),(1,5.36,-.62,.42,.60,(.14,.30,.36)),(-1,6.05,.3,.36,.52,(.52,.47,.36)),(1,9.9,.0,.42,.6,(.46,.42,.30)))): along(s,y-w/2,y+w/2,z-h/2,z+h/2,.012,mat('pos%d'%i,c,.7,bump=.002,scale=9),3.1 if s>0 else 3.05)
along(1,4.35,4.8,-.25,.35,.16,IRN,3.1,.01); pipe([(3.02,4.55,.35),(3.02,4.55,7)],.025,IRN)
# the street at the end, bright and out of focus
# another street runs across there: a pavement, shops and flats on its far side, lamps, wires, a parked van
box((-30,30,39.5,64,G0-.2,G0-.02),CONC); r4=random.Random(8); FW=[emi('fw%d'%k,KW,e) if not HUE else mat('fw%d'%k,c,.5) for k,(e,c) in enumerate(((.55,(1.,.80,.52)),(1.3,(1.,.86,.62)),(.18,(1.,.62,.34)),(2.2,(1.,.90,.72))))]; FC=[emi('fc%d'%k,KS,e) if not HUE else mat('fc%d'%k,c,.5) for k,(e,c) in enumerate(((.5,(.75,.86,1.)),(1.6,(.85,.92,1.)),(9.,(1,1,1))))]
for k,(x0,x1,zz) in enumerate(((-16,-5.2,8.),(-5.2,-.9,10.5),(-.9,3.1,6.6),(3.1,7.5,12.),(7.5,17,8.))):
    box((x0,x1,56+k%2*.5,58,G0,zz),(CONC,BRI,PLA,PLB,CONC)[k]); yy=55.98+k%2*.5; n=max(2,int((x1-x0)/1.25)); dx=(x1-x0)/n
    for fl in range(1,int((zz-1.6)/2.6)+1):
        for j in range(n):
            x=x0+dx*(j+.5); z=G0+3.6+(fl-1)*2.6; box((x-.42,x+.42,yy-.10,yy,z-.08,z),CONC)
            if r4.random()<.45: box((x-.36,x+.36,yy-.02,yy+.03,z,z+1.25),r4.choice(FW+FC[:1])); box((x-.02,x+.02,yy-.05,yy,z,z+1.25),IRN); r4.random()<.5 and box((x-.36,x-.36+.72*r4.random(),yy-.03,yy,z+.5,z+1.25),SHU)
            else: box((x-.36,x+.36,yy-.02,yy+.03,z,z+1.25),GLS)
    box((x0+.3,x1-.3,yy-.04,yy+.02,G0+.35,G0+2.35),(FW[1],FC[1],FW[3],FW[0],FC[1])[k]); [box((x-.05,x+.05,yy-.09,yy,G0,G0+2.4),BLK) for x in [x0+.3+q*(x1-x0-.6)/5 for q in range(6)]]; box((x0+.2,x1-.2,yy-1.1,yy,G0+2.4,G0+2.55),(SHU,RUST,WOO,SHU,RUST)[k]); box((x0+.6,x1-.6,yy-.2,yy,G0+2.62,G0+3.15),(FC[1],FW[1],FC[0],FW[2],FW[1])[k])
    for q in range(4): x=r4.uniform(x0+.5,x1-.5); hh=r4.uniform(.4,1.2); box((x,x+r4.uniform(.3,.8),yy-.6,yy-.1,G0,G0+hh),r4.choice([BLK,WOO,BINM,SHU]))
for x,y in((-3.6,47),(2.3,49.5),(6.8,46),(-8,49)): tube((x,y,G0),(x,y,G0+4.6),.06,IRN); tube((x,y,G0+4.6),(x-.7,y,G0+4.75),.045,IRN); box((x-.95,x-.55,y-.12,y+.12,G0+4.64,G0+4.70),FC[2])
for x0,y,c in((-3.1,48.5,BINM),(3.6,50.5,SHU)): box((x0,x0+2.6,y,y+1.5,G0+.35,G0+1.05),c,'bg',.18); box((x0+.35,x0+2.0,y+.1,y+1.4,G0+1.0,G0+1.62),GLS,'bg',.2); [tube((x0+q,y-.02,G0+.33),(x0+q,y+.2,G0+.33),.32,RUB,n=18) for q in(.55,2.05)]; box((x0-.02,x0+.06,y+.1,y+.4,G0+.62,G0+.80),FW[3]); 
[sag((-9,46+k*.6,G0+5.4+k*.35),(9,46.5+k*.6,G0+5.7+k*.3),.5,.02) for k in range(4)]
# ---------- the ground: wet stone, puddles in the middle where the water runs to a grate ----------
def ground():
    m,n,l,b=nodes('ground',.5,.6); tc=n.new('ShaderNodeNewGeometry').outputs['Position']; bt=n.new('ShaderNodeTexBrick'); bt.inputs['Scale'].default_value=1; bt.inputs['Brick Width'].default_value=.46; bt.inputs['Row Height'].default_value=.30; bt.inputs['Mortar Size'].default_value=.011; bt.inputs['Mortar Smooth'].default_value=.35; bt.inputs['Color1'].default_value=(.10,.10,.105,1); bt.inputs['Color2'].default_value=(.19,.185,.18,1); bt.inputs['Mortar'].default_value=(.035,.034,.032,1); l.new(tc,bt.inputs[0]); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=1.05; t.inputs['Detail'].default_value=5; t.inputs['Roughness'].default_value=.55; l.new(tc,t.inputs[0]); f=n.new('ShaderNodeTexNoise'); f.inputs['Scale'].default_value=22; f.inputs['Detail'].default_value=8; l.new(tc,f.inputs[0])
    sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc,sx.inputs[0]); ab=n.new('ShaderNodeMath'); ab.operation='ABSOLUTE'; l.new(sx.outputs[0],ab.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.2; mr.inputs[2].default_value=2.7; mr.inputs[3].default_value=.10; mr.inputs[4].default_value=-.14; l.new(ab.outputs[0],mr.inputs[0]); ad=n.new('ShaderNodeMath'); l.new(t.outputs[0],ad.inputs[0]); l.new(mr.outputs[0],ad.inputs[1]); mo=n.new('ShaderNodeMath'); mo.operation='MULTIPLY_ADD'; l.new(bt.outputs[1],mo.inputs[0]); mo.inputs[1].default_value=.07; l.new(ad.outputs[0],mo.inputs[2]); w=n.new('ShaderNodeMapRange'); w.interpolation_type='SMOOTHSTEP'; w.inputs[1].default_value=.505; w.inputs[2].default_value=.575; l.new(mo.outputs[0],w.inputs[0]); wet=w.outputs[0]
    rr=n.new('ShaderNodeMapRange'); rr.inputs[3].default_value=.46; rr.inputs[4].default_value=.035; l.new(wet,rr.inputs[0]); l.new(rr.outputs[0],b.inputs['Roughness']); hb=n.new('ShaderNodeMath'); hb.operation='MULTIPLY_ADD'; l.new(bt.outputs[1],hb.inputs[0]); hb.inputs[1].default_value=-1.3; l.new(f.outputs[0],hb.inputs[2]); iv=n.new('ShaderNodeMapRange'); iv.inputs[3].default_value=.0055; iv.inputs[4].default_value=.0001; l.new(wet,iv.inputs[0]); bu=n.new('ShaderNodeBump'); l.new(iv.outputs[0],bu.inputs['Distance']); l.new(hb.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    dk=n.new('ShaderNodeMixRGB'); dk.blend_type='MULTIPLY'; l.new(wet,dk.inputs[0]); l.new(bt.outputs[0],dk.inputs[1]); dk.inputs[2].default_value=(.45,.45,.45,1)
    if MODE=='floor': e=n.new('ShaderNodeEmission'); o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; k=n.new('ShaderNodeCombineColor'); l.new(wet,k.inputs[0]); l.new(bt.outputs[1],k.inputs[1]); l.new(f.outputs[0],k.inputs[2]); l.new(k.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); return m
    return finish(m,n,l,b,dk.outputs[0])
GRD=ground(); o=box((-3.4,3.4,2.0,40,G0-.2,G0),GRD); o['g']='floor'
box((-.32,.32,7.0,7.5,G0-.004,G0+.006),IRN); [box((-.28+.56*i/9-.014,-.28+.56*i/9+.014,7.04,7.46,G0+.005,G0+.009),BLK) for i in range(10)]; STEAM=[0,7.25,G0]
# ---------- the signs: across, how far, height of the middle, wide, high, which wall it hangs from ----------
SG=[(-.545,4.55,.215,.33,.120,-1),(-.555,4.9,.372,.32,.112,-1),(-.560,4.7,.530,.30,.108,-1),
    (-.232,7.2,.128,.25,.092,-1),(-.240,7.7,.262,.235,.086,-1),(-.215,8.6,.392,.215,.080,-1),
    (.080,7.9,.185,.245,.090,1),(.072,9.2,.325,.210,.078,1),(.030,11.,.452,.18,.066,1),
    (.378,5.9,.128,.285,.098,1),(.352,6.2,.262,.265,.094,1),(.660,4.4,.255,.29,.112,1)]
SIGN=[]
for i,(u,y,v,w,h,s) in enumerate(SG):
    x,z,W,H=u*y/F,(HV-v)*y/F,w*y/F,h*y/F; yaw=-math.atan2(x,y)*.55; M=T((x,y,z))@RZ(yaw); bw,bh=W/2+.05,H/2+.045
    box((-bw,bw,.03,.13,-bh,bh),BLK,'bg',.012,M); [box(b,IRN,'bg',0,M) for b in((-bw,bw,-.012,.03,bh-.018,bh),(-bw,bw,-.012,.03,-bh,-bh+.018),(-bw,-bw+.018,-.012,.03,-bh,bh),(bw-.018,bw,-.012,.03,-bh,bh))]
    e=M@V((s*bw,.08,0)); wx=s*2.98
    for dz in(-bh*.7,bh*.7): tube((e.x-s*.05,e.y,e.z+dz),(wx,e.y,e.z+dz),.022,IRN,n=8)
    if abs(e.x)<2.4: tube((e.x-s*.1,e.y,e.z+bh),(wx,e.y+.02,e.z+bh+.45),.014,IRN,n=8)
    sag((e.x-s*.1,e.y+.04,e.z+bh*.4),(wx,e.y+.2,e.z+bh+.2),.12,.010)
    SIGN.append(dict(q=[[round(k,4) for k in M@V((a*W/2,0,b*H/2))] for a,b in((-1,1),(1,1),(1,-1),(-1,-1))],s=s)); on=MODE=='s%d'%(i//3)
    if on or LOOK:
        col=[0,0,0]; col[i%3]=1; col=col if on else ((1,.15,.35),(.1,.8,1),(1,.5,.08),(.3,1,.4),(.5,.25,1))[i%5]; o=put(mesh([M@V((a*W*.43,-.03,b*H*.36)) for a,b in((-1,1),(1,1),(1,-1),(-1,-1))],[(0,1,2,3)],emi('sg%d'%i,col,1.4)),g='lamp'); o.visible_camera=LOOK
# ---------- the drinks machine: it plays the music ----------
# worn paint: chipped at the edges down to the metal, scratched, streaked with dirt from every seam
def paint(name,c,under=(.30,.29,.28),dirt=(.07,.055,.04),wear=1.,rough=.34):
    m,n,l,b=nodes(name,rough,.55); ge=n.new('ShaderNodeNewGeometry'); tc=n.new('ShaderNodeTexCoord').outputs['Object']; bv=n.new('ShaderNodeBevel'); bv.samples=6; bv.inputs[0].default_value=.013; dt=n.new('ShaderNodeVectorMath'); dt.operation='DOT_PRODUCT'; l.new(bv.outputs[0],dt.inputs[0]); l.new(ge.outputs['Normal'],dt.inputs[1]); ed=n.new('ShaderNodeMapRange'); ed.inputs[1].default_value=.995; ed.inputs[2].default_value=.80; l.new(dt.outputs['Value'],ed.inputs[0])
    def noi(sc,det=8,mp=None):
        q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det
        if mp: g=n.new('ShaderNodeMapping'); g.inputs['Scale'].default_value=mp; l.new(tc,g.inputs[0]); l.new(g.outputs[0],q.inputs[0])
        else: l.new(tc,q.inputs[0])
        return q.outputs[0]
    def rng(x,a,b,c=0,d=1): q=n.new('ShaderNodeMapRange'); q.interpolation_type='SMOOTHSTEP'; [q.inputs[k+1].__setattr__('default_value',v) for k,v in enumerate((a,b,c,d))]; l.new(x,q.inputs[0]); return q.outputs[0]
    def mth(op,a,b): q=n.new('ShaderNodeMath'); q.operation=op; q.use_clamp=True; [l.new(v,q.inputs[k]) if not isinstance(v,(int,float)) else q.inputs[k].__setattr__('default_value',v) for k,v in enumerate((a,b))]; return q.outputs[0]
    def mix(f,a,bb,t='MIX'): q=n.new('ShaderNodeMixRGB'); q.blend_type=t; l.new(f,q.inputs[0]) if not isinstance(f,(int,float)) else q.inputs[0].__setattr__('default_value',f); [l.new(v,q.inputs[k+1]) if not isinstance(v,tuple) else q.inputs[k+1].__setattr__('default_value',(*v,1)) for k,v in enumerate((a,bb))]; return q.outputs[0]
    chip=mth('MAXIMUM',rng(mth('ADD',mth('MULTIPLY',ed.outputs[0],.34*wear),noi(16,10)),.66,.70),rng(noi(9,12),.70,.715)); scr=mth('MULTIPLY',rng(noi(1.,3,(4,4,130)),.70,.73),rng(noi(4,3),.50,.62)); chip=mth('MAXIMUM',chip,mth('MULTIPLY',scr,.7)); drip=mth('MULTIPLY',rng(noi(1.,8,(17,17,.9)),.50,.78),rng(noi(2.6,4),.36,.62)); grub=rng(noi(3.4,10),.50,.80,0,.55)
    col=mix(rng(noi(1.7,5),.3,.7,0,.35),c,tuple(k*.62 for k in c)); col=mix(mth('MULTIPLY',mth('MAXIMUM',drip,grub),.80),col,dirt); col=mix(chip,col,under); l.new(mix(chip,(rough,)*3,(.55,)*3),b.inputs['Roughness']); ro=mth('ADD',rng(noi(5,8),.3,.8,rough*.7,rough*1.4),mth('MULTIPLY',drip,.3)); l.new(ro,b.inputs['Roughness'])
    u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=.0012; u.invert=True; l.new(chip,u.inputs['Height']); u2=n.new('ShaderNodeBump'); u2.inputs['Distance'].default_value=.010; l.new(noi(2.2,2),u2.inputs['Height']); l.new(u2.outputs[0],u.inputs['Normal']); l.new(u.outputs[0],b.inputs['Normal']); return finish(m,n,l,b,col)
def words(t,x,z,size,m,dd=.004,font='Inter-Black',ex=.0015,al='CENTER',spin=0): cu=bpy.data.curves.new('t','FONT'); cu.body=t; cu.font=bpy.data.fonts.load('/usr/share/fonts/opentype/inter/%s.otf'%font); cu.size=size; cu.align_x=al; cu.align_y='CENTER'; cu.extrude=ex; cu.materials.append(m); o=bpy.data.objects.new('t',cu); C.objects.link(o); o.matrix_world=VM@T((x,-dd,z))@RX(math.pi/2)@RZ(spin); o['g']='bg'; return o
VM=T((1.80,3.55,G0))@RZ(-math.atan2(1.80,3.55)*.62); BODY=paint('body',(.46,.035,.025)); FACE=paint('face',(.70,.67,.58),(.26,.25,.24),(.10,.075,.05),.9); STL=paint('stl',(.44,.45,.46),(.20,.20,.20),(.07,.06,.05),.5,.30); INN=mat('inn',(.80,.82,.80),.5); BLG=mat('blg',(.012,.012,.014),.12,spec=.7); INKK=mat('inkk',(.05,.05,.06),.5); REDK=mat('redk',(.55,.04,.03),.5); w,d,h=1.02,.62,1.86
def vb(b,m,bev=0): return box(b,m,'bg',bev,VM)
vb((-w/2,w/2,.075,d,.06,h),BODY,.018); vb((-w/2+.03,w/2-.03,.06,d-.05,0,.07),BLK); [tube((x,.09,0),(x,.09,.05),.03,IRN,M=VM) for x in(-.42,.42)]
[vb(b,BODY,.010) for b in((-w/2,-w/2+.045,0,.10,.06,h),(w/2-.045,w/2,0,.10,.06,h),(-w/2,w/2,0,.10,h-.13,h),(-w/2,w/2,0,.10,.06,.13))]; vb((-w/2+.045,w/2-.045,.004,.08,1.215,1.240),STL,.003); vb((-w/2+.045,w/2-.045,.006,.09,.13,1.215),FACE,.004)
words('COLD DRINKS',-.05,h-.064,.072,mat('crm',(.82,.78,.66),.5),.0015); words('24H',.40,h-.064,.052,mat('crm2',(.95,.75,.20),.5),.0015)
[tube((sx*(w/2-.022),-.003,z),(sx*(w/2-.022),.004,z),.007,STL,n=10,M=VM) for sx in(-1,1) for z in(.20,.62,1.02,1.40,1.74)]
SPN=emi('spn',KV,.55) if not HUE else mat('spn',(.90,.96,1.)); vb((-w/2+.045,w/2-.045,.066,.072,1.240,h-.13),SPN)   # the lit window with the cans in it
CANC=[(.62,.03,.02),(.03,.14,.55),(.04,.40,.14),(.75,.50,.03),(.75,.75,.72),(.55,.20,.03),(.38,.05,.40),(.10,.10,.11)]; CAN=[mat('can%d'%i,c,.28,spec=.7) for i,c in enumerate(CANC)]; CAP=mat('cap',(.70,.71,.72),.25,spec=.8)
LMP=[emi('lp%d'%i,KV,1.6) if not HUE else mat('lp%d'%i,c) for i,c in enumerate(((.25,.65,1.),(1.,.25,.15)))]
for row in range(2):
    z=1.272+row*.232; vb((-w/2+.05,w/2-.05,-.004,.05,z-.030,z-.002),STL)
    for i in range(10):
        x=-w/2+.098+i*(w-.196)/9; a=(i*3+row*5+i//3)%8; k,k2=CAN[a],CAN[(a*3+4)%8]; tube((x,.014,z),(x,.014,z+.004),.026,CAP,n=22,M=VM,r2=.031); tube((x,.014,z+.004),(x,.014,z+.146),.031,k,n=26,M=VM,caps=False); tube((x,.014,z+.146),(x,.014,z+.157),.031,CAP,n=26,r2=.025,M=VM)
        kind=(i+row)%4   # labels: a band, two thin rings, a round badge, a slanting stripe
        if kind==0: tube((x,.014,z+.045),(x,.014,z+.100),.0314,k2,n=26,M=VM,caps=False)
        elif kind==1: [tube((x,.014,z+q),(x,.014,z+q+.010),.0314,k2,n=26,M=VM,caps=False) for q in(.028,.112)]; words('AZ'[row]+str(i),x,z+.074,.034,k2,.0185,ex=.001)
        elif kind==2: tube((x,-.0145,z+.078),(x,-.0185,z+.078),.020,k2,n=24,M=VM)
        else: tube((x,.014,z+.030),(x,.014,z+.075),.0314,k2,n=26,M=VM,caps=False); words('%d'%(5+i),x,z+.108,.030,k2,.0185,ex=.001)
        vb((x-.036,x+.036,-.0075,-.004,z-.027,z-.006),INN); words('%d'%(120+10*((i*7+row*3)%5)),x-.010,z-.0165,.016,INKK,.0078,'Inter-Bold',.0003); vb((x+.016,x+.031,-.012,-.004,z-.024,z-.009),LMP[(i*5+row)%7==0],.002)
vb((-w/2+.05,w/2-.05,-.004,.02,h-.150,h-.130),VEN)
[vb((-.30+q,.12+q,-.0005,.0008,1.262,1.264),INN) for q in()]
# the lower half: coins, notes, the flap, vents, stickers
vb((-.44,-.02,-.004,.02,.425,.555),STL,.004); vb((-.40,-.385,-.006,.02,.465,.52),BLG); words('COINS',-.392,.443,.015,INKK,.0045,'Inter-Bold',.0003); vb((-.335,-.135,-.012,.02,.455,.530),BLG,.006); vb((-.315,-.155,-.0135,-.010,.485,.492),LMP[0]); words('NOTES',-.235,.443,.015,INKK,.0045,'Inter-Bold',.0003); tube((-.075,-.022,.492),(-.075,.02,.492),.022,STL,n=20,M=VM); vb((-.081,-.069,-.026,-.018,.474,.510),IRN,.002)
vb((.10,.42,-.004,.02,.440,.540),REDK,.004); words('THANK YOU',.26,.505,.034,mat('crm3',(.85,.82,.74),.5),.0045,ex=.0004); words('ALWAYS OPEN',.26,.466,.019,mat('crm4',(.85,.82,.74),.5),.0045,'Inter-Bold',.0004)
vb((-.36,.36,-.010,.02,.185,.385),STL,.008); vb((-.325,.325,-.006,.03,.205,.365),BLG,.004); vb((-.320,.320,-.020,-.012,.290,.362),FACE,.006); words('PUSH',0,.326,.040,INKK,.0205,ex=.0006)
[vb((x-.055,x+.055,.000,.02,.150+q*.012,.156+q*.012),BLG) for x in(-.42,.42) for q in range(9)]; tube((.462,-.006,.86),(.462,.01,.86),.014,STL,n=18,M=VM); vb((.459,.465,-.0075,-.004,.852,.868),BLG)
for x,z,ww,hh,c,a in((.275,.575,.085,.030,(.80,.62,.05),.05),(-.455,.60,.040,.055,(.10,.35,.55),-.12),(.415,.40,.050,.050,(.75,.72,.65),.20)):
    o=box((-ww/2,ww/2,-.0015,0,-hh/2,hh/2),paint('stk%d'%int(x*1000),c,(.55,.52,.45),wear=1.6),'bg',0,VM@T((x,-.001 if z>.56 or x>.4 else .004,z))@RY(a))
PL={}; lay=lambda n,x0,x1,z0,z1,dd=.012: PL.__setitem__(n,[[round(k,5) for k in VM@V((x,-dd-.001,z))] for x,z in((x0,z1),(x1,z1),(x1,z0),(x0,z0))])
def key(n,x,z,ww,hh): vb((x-ww/2-.012,x+ww/2+.012,-.003,.02,z-hh/2-.012,z+hh/2+.012),STL,.005); vb((x-ww/2,x+ww/2,-.012,.02,z-hh/2,z+hh/2),BLG,.006); lay(n,x-ww/2+.006,x+ww/2-.006,z-hh/2+.006,z+hh/2-.006,.0125)
vb((-.45,.45,-.002,.02,1.035,1.205),STL,.004); vb((-.44,.44,-.005,.02,1.045,1.195),BLG); lay('disp',-.43,.43,1.055,1.185,.006)
for n,x in(('back',-.305),('play',0.),('next',.305)): key(n,x,.895,.27,.20)
for n,x in(('like',-.355),('shuffle',-.205),('repeat',-.055)): key(n,x,.675,.125,.125)
vb((.055,.445,-.002,.02,.600,.750),STL,.004); vb((.062,.438,-.005,.02,.607,.743),BLG); lay('vol',.070,.430,.614,.736,.006)
if ST or LOOK: vis=emi('front',KV,.35); o=put(mesh([VM@V(p) for p in((-.46,-.004,h-.11),(.46,-.004,h-.11),(.46,-.004,1.24),(-.46,-.004,1.24))],[(0,1,2,3)],vis),g='lamp'); o.visible_camera=False; o.visible_glossy=False
# ---------- what lights all this ----------
W_=bpy.data.worlds.new('w'); S.world=W_; W_.use_nodes=True; BG=W_.node_tree.nodes['Background']; BG.inputs[0].default_value=(*KS,1); BG.inputs[1].default_value=.045 if ST or LOOK else 0
def spot(p,to,e,col,size=70,soft=.15): L=bpy.data.lights.new('l','SPOT'); L.energy=e; L.color=col; L.spot_size=math.radians(size); L.spot_blend=.8; L.shadow_soft_size=soft; o=bpy.data.objects.new('l',L); o.location=p; o.rotation_euler=(V(to)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); return o
if ST or LOOK: spot((-1.6,1.2,1.9),(1.75,3.5,G0+.75),70,KW,70,.35); o=put(mesh([VM@V(p) for p in((-.46,-.16,h-.13),(.46,-.16,h-.13),(.46,-.03,h-.10),(-.46,-.03,h-.10))],[(0,1,2,3)],emi('dwn',KV,3.5)),g='lamp'); o.visible_camera=False; o.visible_glossy=False
if ST or LOOK: spot((-2.9,8.6,.6),(-1.2,8.2,G0),60,KW,150,.5)
json.dump(dict(sign=SIGN,panel=PL,steam=STEAM,ground=G0),open(OUT+'data.json','w')); print('ready',len(C.objects),round(time.time()-t0),flush=True)
if MODE=='far': m=bpy.data.materials.new('far'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); g=n.new('ShaderNodeNewGeometry'); q=n.new('ShaderNodeSeparateXYZ'); e=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); l.new(g.outputs['Position'],q.inputs[0]); l.new(q.outputs[1],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); S.view_layers[0].material_override=m; S.cycles.use_denoising=False; S.render.image_settings.color_depth='32'
def shot(n): S.render.filepath=OUT+n; bpy.ops.render.render(write_still=True); print('shot',n,round(time.time()-t0),flush=True)
if MODE=='floor':
    for o in C.objects:
        if o.get('g')!='floor' and o.type in('MESH','CURVE'): o.active_material and o.material_slots and [setattr(k,'material',BLKE) for k in o.material_slots] if 0 else o.__setattr__('is_holdout',True)
    S.cycles.samples=16
if MODE=='col': S.cycles.samples=max(8,SPP//3)
if MODE!='data': shot(MODE)

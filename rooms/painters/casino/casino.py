# Casino: a money wheel taller than a man, seen from right in front of its rim, beside it the dealer's table; the hall lies out of focus. x right, y away, z up, metres, the eye at 0.
# casino.py look|lit|col|chips|chipsc|data [spp] [width]   lit: red = the hall and its lamps, green = the bulbs on the ring's lower half, blue = those on its upper half and the sign; alpha: 0 where the wheel turns (the page draws it)
import bpy,sys,os,math,random,json,time
import numpy as np
from mathutils import Vector as V,Matrix,noise as N
MODE=sys.argv[1]; SPP=int(sys.argv[2]) if len(sys.argv)>2 else 16; WID=int(sys.argv[3]) if len(sys.argv)>3 else 1200; OUT=os.environ.get('OUTD','/home/user/lab/ca/out/'); t0=time.time()
F=.5/math.tan(math.radians(23)); AS=2.4; HV=.44; WY=1.3; K=WY/F; CU,CV=-1.38,.5; TZ=-.36
P=lambda u,v,y=WY:V((u*y/F,y,(HV-v)*y/F)); WC=P(CU,CV)
A=open('/home/user/lab/ds2/bell.py').read(); exec(A[A.index("bpy.ops.wm.read"):A.index("S.render.resolution_x")]); S.render.resolution_x=WID; S.render.resolution_y=round(WID/AS/2)*2; S.render.film_transparent=False
NAME=MODE; MODE={'chipsc':'col','sharpc':'col','chips':'lit','sharp':'lit','dep':'col'}.get(MODE,MODE); exec(open('/home/user/lab/common/bl.py').read()); MODE=NAME; exec(A[A.index("def sock("):A.index("BRS=metal(")]); NAME=MODE; CHP=MODE.startswith('chips'); SH=MODE.startswith('sharp'); DEP=MODE=='dep'; MODE={'chipsc':'col','sharpc':'col','chips':'lit','sharp':'lit','dep':'col'}.get(MODE,MODE); LK=MODE=='look'; GREY=not LK and MODE!='col'; HUE=MODE=='col'
def wood(name,c,dark,rough=.22,sc=(1,1,14),coat=.6):   # varnished: long grain, darker pores, worn dull here and there
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; noi,rng,mth,mix=sock(n,l); tc=n.new('ShaderNodeTexCoord').outputs['Object']
    g=noi(tc,9,8,sc,.6); g2=noi(tc,60,4,sc,.7); col=mix(rng(g,.30,.72),dark,c); col=mix(mth('MULTIPLY',rng(g2,.52,.70),.6),col,tuple(q*.35 for q in dark)); d=n.new('ShaderNodeSeparateColor'); d.mode='HSV'; l.new(col,d.inputs[0])
    if HUE: k=n.new('ShaderNodeCombineColor'); k.mode='HSV'; l.new(d.outputs[0],k.inputs[0]); l.new(d.outputs[1],k.inputs[1]); k.inputs[2].default_value=1; e=n.new('ShaderNodeEmission'); o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; l.new(k.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); return m
    l.new(d.outputs[2] if GREY else col,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.5; b.inputs['Coat Weight'].default_value=coat; l.new(mix(rng(noi(tc,5,6),.4,.7),(rough*.5,)*3,(rough*1.6,)*3),b.inputs['Coat Roughness']); u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=.0004; l.new(g2,u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal']); return m
def cloth(name,c,fuzz=1.):   # felt: matt, a little mottled, a bright nap at grazing angles
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; noi,rng,mth,mix=sock(n,l); tc=n.new('ShaderNodeTexCoord').outputs['Object']; col=mix(rng(noi(tc,14,10,None,.7),.3,.75),tuple(q*.72 for q in c),c); d=n.new('ShaderNodeSeparateColor'); d.mode='HSV'; l.new(col,d.inputs[0])
    if HUE: k=n.new('ShaderNodeCombineColor'); k.mode='HSV'; l.new(d.outputs[0],k.inputs[0]); l.new(d.outputs[1],k.inputs[1]); k.inputs[2].default_value=1; e=n.new('ShaderNodeEmission'); o=[q for q in n if q.type=='OUTPUT_MATERIAL'][0]; l.new(k.outputs[0],e.inputs[0]); l.new(e.outputs[0],o.inputs[0]); return m
    l.new(d.outputs[2] if GREY else col,b.inputs['Base Color']); b.inputs['Roughness'].default_value=.95; b.inputs['Sheen Weight'].default_value=.35*fuzz; b.inputs['Sheen Roughness'].default_value=.4; u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=.0009; l.new(noi(tc,700,3),u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal']); return m
BRS=metal('brs',(.84,.60,.25),(.26,.15,.06),None,.20); BRD=metal('brd',(.55,.37,.15),(.14,.085,.04),None,.34); STE=metal('ste',(.62,.62,.62),(.20,.17,.14),None,.24); DRK=metal('drk',(.30,.29,.28),(.06,.05,.045),None,.36,1.2,1.,None,(.030,.026,.026))
MAH=wood('mah',(.32,.085,.030),(.11,.026,.012)); MAH2=wood('mah2',(.22,.055,.022),(.05,.013,.008),.5,(1,1,14),.15); FELT=cloth('felt',(.020,.165,.080)); LEA=metal('lea',(.05,.03,.02),(.03,.02,.015),None,.42,.6,0.,None,(.085,.022,.016)); BLK=mat('blk',(.012,.011,.011),.5); IVO=mat('ivo',(.86,.80,.66),.35); CRD=mat('crd',(.88,.87,.84),.45); ACR=mat('acr',(.80,.80,.80),.25)
def glow_(m,c,e): n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); q=n.new('ShaderNodeEmission'); q.inputs[0].default_value=(*c,1); q.inputs[1].default_value=e; o=n.new('ShaderNodeOutputMaterial'); l.new(q.outputs[0],o.inputs[0]); return m
def lamp(name,col,e,ch=0):
    if HUE: return mat(name,col,.5)
    m=bpy.data.materials.new(name); m.use_nodes=True; return glow_(m,col if LK else tuple(max(col)*(i==ch) for i in range(3)),e)
def lum(c): return c if LK else (max(c),0,0)
r=random.Random(9); BX=lambda b,m,bev=0,M=Matrix(): box(b,m,'bg',bev,M)
def ringat(prof,m,n=360,a0=-.62,a1=.62,c=WC,smooth=True):   # a profile (radius in picture units, towards the eye in metres) swept round the wheel's axis; only the part that can be seen
    k=len(prof); vs=[(c.x+R*K*math.cos(q),WY-d,c.z+R*K*math.sin(q)) for R,d in prof for q in [a0+(a1-a0)*i/n for i in range(n+1)]]; return put(mesh(vs,[(j*(n+1)+i,j*(n+1)+i+1,(j+1)*(n+1)+i+1,(j+1)*(n+1)+i) for j in range(k-1) for i in range(n)],m,smooth))
# ---------- the wheel's place: a plain white disc that catches the light; the ring round it ----------
if MODE!='col': ringat([(.02,0),(1.412,0)],mat('disc',(.5,.5,.5),1.,spec=0),240,-math.pi,math.pi)
RI,RO=1.425,1.565
ringat([(RI-.004,-.03),(RI-.004,.018),(RI,.022),(RI+.012,.022),(RI+.016,.018)],BRS); ringat([(RI+.016,.016),(RI+.022,.026),(RI+.060,.026),(RI+.066,.020)],MAH); ringat([(RI+.066,.018),(RI+.069,.024),(RI+.074,.024),(RI+.077,.018)],BRS); ringat([(RI+.077,.016),(RI+.082,.034),(RI+.094,.044),(RI+.118,.046),(RI+.130,.036),(RO-.004,.010),(RO,-.05)],MAH)
LR=RI+.041; BR=RI+.106; NL=27; ANG=lambda dv,R:math.asin(dv/R)
MK=[]   # where the letters stand: [u, v] from the top; and the bulbs, from below
for i in range(NL): j=i-13; dv=(j+(.62 if j>=0 else -.62) if j or 1 else 0)*.0318-(.62*.0318 if j==0 else 0); MK.append(dv)
MK=[-(.046+.0335*(12.5-i-.0)) if i<13 else .046+.0335*(i-13.5) for i in range(27)]
MK=[(-.040-.0335*(12-i)) if i<13 else (.040+.0327*(i-13)) for i in range(27)]
for dv in MK: q=ANG(-dv,LR); M=T((WC.x+LR*K*math.cos(q),WY-.026,WC.z+LR*K*math.sin(q)))@RY(-q); BX((-.0165,.0165,-.003,.002,-.0150,.0150),BRD,.0016,M)
NB=34; BU=[]; 
for i in range(NB):
    q=ANG(-.485+.97*i/(NB-1),BR); 
    if abs(q)<.022: continue
    c=V((WC.x+BR*K*math.cos(q),WY-.046,WC.z+BR*K*math.sin(q))); BU.append(q); tube(c+V((0,.012,0)),c-V((0,.004,0)),.0145,BRS,n=28,r2=.0125)
    bpy.ops.mesh.primitive_uv_sphere_add(segments=24,ring_count=14,radius=.0112,location=c-V((0,.010,0))); o=bpy.context.object; [cc.objects.unlink(o) for cc in list(o.users_collection)]; C.objects.link(o); o.data.materials.append(IVO); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); o['g']='bg'
    if not HUE: li=bpy.data.lights.new('b','POINT'); li.energy=.085; li.shadow_soft_size=.012; li.color=(1,.70,.36) if LK else ((0,1,0) if q<0 else (0,0,1)); lo=bpy.data.objects.new('b',li); lo.location=c-V((0,.034,0)); C.objects.link(lo); o.visible_shadow=False
# ---------- the flapper's holder ----------
H=P(.205,.5); BX((H.x-.018,H.x+.060,WY-.090,WY-.030,H.z-.034,H.z+.034),BRS,.008); BX((H.x-.024,H.x+.006,WY-.098,WY-.024,H.z-.018,H.z+.018),DRK,.004); [tube((H.x+.040,WY-.090,H.z+s*.020),(H.x+.040,WY-.096,H.z+s*.020),.0075,STE,n=6) for s in(-1,1)]; tube((H.x+.021,WY-.055,H.z-.034),(H.x+.021,WY-.055,-1.4),.017,BRD,n=32); [tube((H.x+.021,WY-.055,z),(H.x+.021,WY-.055,z+.018),.026,BRS,n=32) for z in(H.z-.075,)]
# ---------- the table: felt, a padded rail along its rounded edge ----------
def edge(o=0,n=80):   # its left edge, from far to near
    out=[]; 
    for i in range(n+1): t=i/n; y=2.35-1.75*t; x=.262-.085*t+.95*max(0,1-t*2.6)**2.2; out.append(V((x,y,TZ)))
    if not o: return out
    return [p+(V((-(out[min(i+1,n)]-out[max(i-1,0)]).y,(out[min(i+1,n)]-out[max(i-1,0)]).x,0)).normalized())*-o for i,p in enumerate(out)]
E=edge(); put(mesh(E+[V((4,p.y,TZ)) for p in E],[(i,i+1,len(E)+i+1,len(E)+i) for i in range(len(E)-1)],FELT))
def sweep(prof,m):   # out from the edge (metres, to the left), up
    L=[edge(o) if o else E for o,_ in prof]; n=len(E); put(mesh([p+V((0,0,z)) for l,(o,z) in zip(L,prof) for p in l],[(j*n+i,j*n+i+1,j*n+n+i+1,j*n+n+i) for j in range(len(prof)-1) for i in range(n-1)],m,True))
sweep([(-.004,-.002),(-.002,.004),(.004,.006),(.010,.002)],BRS); sweep([(.008,0),(.010,.012),(.020,.024),(.036,.029),(.052,.024),(.062,.012),(.064,-.004),(.058,-.016)],LEA); sweep([(.056,-.012),(.058,-.05),(.05,-.06),(.05,-.10),(.10,-.20),(.06,-1.2)],MAH2)
for k in(.045,): sweep([(-k,.0004),(-k-.004,.0004)],mat('ln',(.75,.58,.25),.8))
# ---------- the console: a slanted brass-edged box with room for the lit buttons ----------
CA,CB=P(.243,.985,.92),P(.655,.800,1.12)
def cons(u,v): t=(.985-v)/.185; y=.775+.15*t; return P(u,v,y)
def slab(u0,u1,v0,v1,off,m,bev=.004):
    a,b,c,d=cons(u0,v1),cons(u1,v1),cons(u1,v0),cons(u0,v0); n=(b-a).cross(d-a).normalized(); n=n if n.y<0 else -n; vs=[p+n*off for p in(a,b,c,d)]+[p-n*.05 for p in(a,b,c,d)]; o=put(mesh(vs,[(0,1,2,3),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],m)); q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3; return n
slab(.236,.662,.792,.990,.0,BRS,.008); slab(.243,.655,.800,.984,.004,DRK,.004)
BT={'back':(.250,.322,.812,.886),'play':(.332,.452,.812,.886),'next':(.462,.534,.812,.886),'find':(.250,.338,.900,.974),'repeat':(.348,.444,.900,.974),'menu':(.454,.534,.900,.974)}
for k,(a,b,c,d) in BT.items(): slab(a-.0045,b+.0045,c-.0045,d+.0045,.007,STE,.003); slab(a,b,c,d,.013,ACR,.005)
SP=(.594,.892,.049); c0=cons(SP[0],SP[1]); n0=(cons(.6,.98)-cons(.6,.80)).cross(cons(.65,.9)-cons(.55,.9)).normalized(); n0=n0 if n0.y<0 else -n0; tube(c0,c0+n0*.012,.0485,STE,n=60,r2=.046); tube(c0+n0*.01,c0+n0*.018,.0405,BLK,n=60); 
RD=mat('red',(.72,.035,.025),.16); Q=n0.to_track_quat('Z','Y').to_matrix().to_4x4(); rs=[(.039,.016),(.039,.026),(.034,.032),(.022,.0365),(.008,.0382),(.0005,.0384)]; n_=60; put(mesh([T(c0)@Q@V((R*math.cos(2*math.pi*i/n_),R*math.sin(2*math.pi*i/n_),z)) for R,z in rs for i in range(n_)],[(j*n_+i,j*n_+(i+1)%n_,j*n_+n_+(i+1)%n_,j*n_+n_+i) for j in range(len(rs)-1) for i in range(n_)],RD,True))
for u,v in((.2415,.7985),(.6565,.7985),(.2415,.9845),(.6565,.9845)): c=cons(u,v); tube(c,c+n0*.0035,.0042,STE,n=20)
# ---------- on the felt: two standing cards in brass feet, a heap of chips ----------
def card(u,v0,v1,w,y,m=CRD,tilt=.16):
    a=P(u,v1,y); h=(v1-v0)*y/F/math.cos(tilt); M=T(a)@RX(-tilt); hw=w*y/F/2; o=BX((-hw,hw,-.0012,.0012,.004,h),m,.0006,M); BX((-hw*.62,hw*.62,-.014,.016,-.002,.011),BRS,.003,M); return [[*pc(M@V((sx*hw,-.0014,z)))] for sx,z in((-1,h),(1,h),(1,.004),(-1,.004))]
pc=lambda p:(round(p.x*F/p.y,4),round(HV-p.z*F/p.y,4)); yv=lambda v:-TZ*F/(v-HV)
CARDS={'like':card(.300,.615,.758,.092,yv(.758)),'shuffle':card(.412,.615,.758,.092,yv(.758))}
CHC=[(.62,.045,.035),(.05,.13,.42),(.05,.30,.13),(.86,.80,.66),(.035,.035,.04)]
def chip(x,y,z,c,m,R=.040,h=.0088):
    tube((x,y,z+.0004),(x,y,z+h-.0004),R,m[0],n=56,r2=R); a=c
    for i in range(6): q=a+i*math.pi/3; M=T((x,y,z))@RZ(q); BX((-.0085,.0085,R-.0035,R+.0004,.0002,h-.0002),m[1],.0003,M); BX((-.0085,.0085,R-.012,R-.001,h-.0006,h+.0001),m[1],0,M)
    tube((x,y,z+h-.0004),(x,y,z+h+.00045),R*.62,m[1],n=48); tube((x,y,z+h),(x,y,z+h+.0008),R*.54,m[0],n=48)
CM=[(mat('ch%d'%i,c,.38),mat('chw%d'%i,(.82,.78,.68) if i!=3 else (.55,.04,.04),.4)) for i,c in enumerate(CHC)]
if 1:
    q=random.Random(2)
    for x,y,k,m in((1.02,1.78,9,0),(1.13,1.84,14,3),(1.24,1.75,6,1),(1.17,1.66,4,2),(1.38,1.86,11,4),(1.52,1.80,8,0),(1.33,1.68,2,3)): [chip(x+q.uniform(-.002,.002),y+q.uniform(-.002,.002),TZ+.0092*j,q.random()*3,CM[m]) for j in range(k)]
    [chip(1.08+q.uniform(-.05,.4),1.5+q.uniform(-.05,.08),TZ,q.random()*3,CM[q.randrange(5)]) for j in range(4)]
    for i in range(7): M=T((1.62+.030*i,1.52-.004*i,TZ+.0004+.0006*i))@RZ(.28-.05*i); BX((-.045,.045,-.063,.063,0,.0008),CRD,0,M)   # a hand of cards for wide windows
# ---------- the sign: a light box in a brass frame with bulbs, on two posts ----------
SY=1.75; sg=(.262,.648,.085,.375); a,b=P(sg[0],sg[3],SY),P(sg[1],sg[2],SY); BX((a.x-.035,b.x+.035,SY,SY+.10,a.z-.035,b.z+.035),MAH,.010); BX((a.x-.012,b.x+.012,SY-.012,SY+.02,a.z-.012,b.z+.012),BRS,.006); BX((a.x,b.x,SY-.013,SY+.03,a.z,b.z),lamp('sign',(1.,.90,.74),.9,2),0)
[tube((x,SY+.05,a.z-.03),(x,SY+.05,TZ),.013,BRS,n=28) for x in(a.x+.05,b.x-.05)]; [tube((x,SY+.05,TZ),(x,SY+.05,TZ+.012),.036,BRS,n=36,r2=.030) for x in(a.x+.05,b.x-.05)]
# ---------- the hall: far, soft ----------
FL=-1.45; CE=3.4; carp=mat('carp',(.16,.022,.028),.95); wal=mat('wal',(.20,.085,.045),.7); gold=mat('gold',(.62,.42,.17),.4,metal=.6)
BX((-14,16,-6,26,FL-.1,FL),carp); [BX((x-.5,x+.5,y-.5,y+.5,FL,FL+.002),mat('carp2',(.30,.13,.05),.95) if (x+y)%2<1 else carp) for x in range(-6,14,2) for y in range(3,22,2)]
BX((-14,16,20,20.3,FL,CE),wal); BX((-14,16,-6,26,CE,CE+.1),mat('ceil',(.36,.26,.16),.8)); [BX((x-.09,x+.09,1,20,CE-.18,CE),gold) for x in np.arange(-9,13,2.2)]; [BX((-12,14,y-.09,y+.09,CE-.16,CE),gold) for y in np.arange(3,20,2.2)]
WARM=[(1.,.62,.26),(1.,.72,.38),(1.,.55,.20)]; 
for x in np.arange(-7.9,12,2.2):
    for y in np.arange(4.1,20,2.2): tube((x,y,CE-.012),(x,y,CE-.02),.10,lamp('dl%d%d'%(x*10,y*10),r.choice(WARM),22),n=16)
SL=[(1.,.10,.06),(1.,.55,.10),(.15,.55,1.),(.85,.15,.75),(.15,.95,.55),(1.,.80,.35),(.95,.25,.10)]
def slot(x,y,yaw,q):
    M=T((x,y,FL))@RZ(yaw); BX((-.34,.34,0,.6,0,1.05),DRK,.03,M); BX((-.34,.34,.12,.6,1.05,2.0),DRK,.04,M); c=q.choice(SL); c2=q.choice(SL); BX((-.28,.28,.10,.13,1.12,1.52),lamp('s%f'%q.random(),tuple(k*.35 for k in c),q.uniform(.6,1.6)),0,M); [BX((-.25+.17*i,-.25+.17*i+.14,.09,.11,1.20,1.42),lamp('s%f'%q.random(),q.choice([(1.,.9,.75),(1.,.85,.6),c]),q.uniform(1.,2.6)),0,M) for i in range(3)]; [BX((-.24+.17*i+.02*q.random(),-.18+.17*i+.03*q.random(),.085,.10,1.25+.05*q.random(),1.35+.03*q.random()),lamp('s%f'%q.random(),q.choice(SL),q.uniform(.5,1.6)),0,M) for i in range(3)]; BX((-.30,.30,.10,.13,1.60,1.94),lamp('s%f'%q.random(),c2,q.uniform(.7,2.4)),0,M); [BX((-.24+.2*i*q.random(),.02+.22*q.random(),.09,.11,1.65+.12*i,1.70+.12*i),lamp('s%f'%q.random(),q.choice(SL),q.uniform(1,4)),0,M) for i in range(2)]; BX((-.30,.30,-.02,.02,.92,.99),lamp('s%f'%q.random(),q.choice(SL),1.5),0,M); [tube((-.30+.12*i,.09,2.05),(-.30+.12*i,.09,2.09),.03,lamp('sb',(1.,.75,.4),9),n=8,M=M) for i in range(6)]
q=random.Random(12)
for row,(x0,yaw) in enumerate(((2.3,math.pi/2*1.0),(5.4,-math.pi/2*1.),(6.6,math.pi/2),(-1.4,-math.pi/2),(-3.0,math.pi/2))): [slot(x0,y,yaw,q) for y in np.arange(4.6,17,.86)]
[slot(x,13.5+.3*q.random(),0,q) for x in np.arange(-.2,2,.8)]
for x,y in((1.35,7.4),(4.2,10.5),(8.4,9.0)):   # chandeliers: rings of small flames under the ceiling
    for R,z,k in((.55,2.35,22),(.38,2.58,16),(.20,2.78,10)): [tube((x+R*math.cos(2*math.pi*i/k),y+R*math.sin(2*math.pi*i/k),z),(x+R*math.cos(2*math.pi*i/k),y+R*math.sin(2*math.pi*i/k),z+.06),.022,lamp('fl',(1.,.74,.40),60),n=8) for i in range(k)]
[tube((x,y,FL),(x,y,CE),.20,gold if i%2 else wal,n=28) for i,(x,y) in enumerate(((3.9,6.6),(3.9,12.),(-.2,16.5)))]
def area(p,at,w,h,e,c):
    if HUE: return
    li=bpy.data.lights.new('a','AREA'); li.shape='RECTANGLE'; li.size=w; li.size_y=h; li.energy=e; li.color=lum(c); o=bpy.data.objects.new('a',li); o.location=p; o.rotation_euler=(V(at)-V(p)).to_track_quat('-Z','Y').to_euler(); C.objects.link(o); o.visible_camera=False
area((-.25,.10,1.25),(-.3,1.35,-.1),.7,.35,9,(1.,.80,.56)); area((.75,1.15,1.35),(.55,1.25,-.36),.45,.35,7,(1.,.78,.52)); area((1.6,.3,.9),(.4,1.4,-.1),.3,.8,2.2,(.70,.80,1.)); area((-1.2,-.6,.2),(0,1.3,0),1.2,1.2,1.6,(1.,.62,.40))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(*lum((.10,.055,.035)),1) if not HUE else (0,0,0,1); w.node_tree.nodes['Background'].inputs[1].default_value=.5
cam.dof.use_dof=not(SH or CHP or DEP); cam.dof.focus_distance=1.30; cam.dof.aperture_fstop=float(os.environ.get('FST','.62'))
if MODE=='data': json.dump(dict(cu=CU,cv=CV,wy=WY,ri=RI,ro=RO,lr=LR,br=BR,marks=[round(m,4) for m in MK],bulbs=[round(b,4) for b in BU],bt=BT,spin=SP,cards=CARDS,sign=sg,hold=[.205,.5],chip=[.565,.758]),open(OUT+'data.json','w')); sys.exit()
S.render.resolution_y=round(WID/AS/2)*2; XL=-1.2
def border(u0,u1,v0,v1): S.render.use_border=True; S.render.use_crop_to_border=CHP; S.render.border_min_x=(u0-XL)/AS; S.render.border_max_x=(u1-XL)/AS; S.render.border_min_y=1-v1; S.render.border_max_y=1-v0
if CHP:
    q=random.Random(5); sets=[]
    for j in range(18): n0=set(C.objects); y=yv(.758); chip(.565*y/F+q.uniform(-.0018,.0018),y+q.uniform(-.0018,.0018),TZ+.0092*j,q.random()*3,CM[(0,3)[j%6==5]]); sets.append([o for o in C.objects if o not in n0])
    border(.505,.625,.600,.795); n_=18
    for k in range(11):
        for j,s_ in enumerate(sets):
            for o in s_: o.hide_render=j>=round(k*1.8)
        S.render.filepath=OUT+'%s%d'%(NAME,k); bpy.ops.render.render(write_still=True)
    print('shot',NAME,round(time.time()-t0),flush=True); sys.exit()
if SH: border(-.02,1.2,0,1); S.render.film_transparent=False
if DEP:
    m=bpy.data.materials.new('dep'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); g=n.new('ShaderNodeNewGeometry'); x=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],x.inputs[0]); c_=n.new('ShaderNodeMath'); c_.operation='LESS_THAN'; c_.inputs[1].default_value=2.33; l.new(x.outputs[1],c_.inputs[0]); e=n.new('ShaderNodeEmission'); l.new(c_.outputs[0],e.inputs[0]); o=n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0],o.inputs[0]); S.view_layers[0].material_override=m; S.world=None
S.render.filepath=OUT+NAME; bpy.ops.render.render(write_still=True); print('shot',NAME,round(time.time()-t0),flush=True)

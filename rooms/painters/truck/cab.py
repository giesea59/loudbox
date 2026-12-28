# the cab of a storm chaser's truck: python3 cab.py MODE spp width out   MODE: cab (map lamp and evening), flash (lightning), head (the toy cow's head alone), json
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix, Euler
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); BARE=MODE in('bare','bareflash'); ONLY=MODE if MODE in('cup','toy','shot','shades','hood') else ''; NAMED={}; MODE={'bare':'cab','bareflash':'flash','toy':'cab','shot':'cab','shades':'cab','hood':'cab'}.get(MODE,MODE); r=random.Random(4); rg=np.random.default_rng(4); fs=open('/home/user/lab/fg/forge.py').read(); st=open('/home/user/lab/st/storm.py').read()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=7; S.cycles.sample_clamp_indirect=6; S.render.film_transparent=True
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'
AS,TALL,FO,PI,EZ=2.4,1.34,1.10,math.radians(10.2),-.17
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,EZ); cam.rotation_euler=(math.pi/2-PI,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.clip_start=.02; co_.clip_end=50
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2; c_,s_=math.cos(PI),math.sin(PI)
def eye(p): x,y,z=p; z-=EZ; return (x,y*c_-z*s_,y*s_+z*c_)
def pic(p): x,y,z=eye(p); return (FO*x/y,.5-FO*z/y)
def at(u,v,d): x,z=u*d/FO,(.5-v)*d/FO; return V((x,d*c_+z*s_,EZ-d*s_+z*c_))   # the place in the cab that shows at (u, v) of the picture, d away
exec(fs[fs.index("def mat(n):"):fs.index("WORK=stuff(")]); exec(st[st.index("def noise_col("):st.index("GALV=")])
def T(x,y,z): return Matrix.Translation((x,y,z))
def R_(a,ax): return Matrix.Rotation(math.radians(a),4,ax)
# ---------- stuffs
def vinyl(n_,col,ro=.62,gr=520,bump=.35,dust=.35):   # grained vinyl, worn and dusty where the sun got at it
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Specular IOR Level'].default_value=.42; tc=n.new('ShaderNodeTexCoord'); g=n.new('ShaderNodeTexVoronoi'); g.inputs['Scale'].default_value=gr; l.new(tc.outputs['Object'],g.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=7; q.inputs['Detail'].default_value=10; q.inputs['Roughness'].default_value=.68; l.new(tc.outputs['Object'],q.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(q.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.36; e[0].color=(*[c*.72 for c in col],1); e[1].position=.70; e[1].color=(*[c*(1-dust)+.32*dust*k for c,k in zip(col,(1,.88,.72))],1); l.new(rp.outputs[0],b.inputs['Base Color']); rr=n.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value=.3; rr.inputs['From Max'].default_value=.7; rr.inputs['To Min'].default_value=ro-.10; rr.inputs['To Max'].default_value=min(1,ro+.22); l.new(q.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],b.inputs['Roughness'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.0006; l.new(g.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
PAD=vinyl('pad',(.036,.038,.040),.66,620,.45,.30); FACE=noise_col('face',[(.050,.150,.150),(.075,.215,.208),(.085,.235,.225),(.13,.27,.25)],3.2,det=12,rough=.34,bump=.06,bd=.0008); BLACK=vinyl('black',(.018,.018,.019),.42,900,.2,.10); TAN=vinyl('tan',(.17,.115,.07),.6,420,.4,.2)
CHROME=stuff('chrome',(.72,.73,.75),.12,1.,.04,9,.10,None,.0006); BRUSH=stuff('brush',(.42,.42,.42),.34,1.,.10,60,.15,None,.0006); PLAST=stuff('plast',(.020,.020,.022),.38,0,.12,60,.3,None,.0006,coat=.1); IVORY=stuff('ivory',(.62,.55,.42),.40,0,.10,30,.15,None,.0006,coat=.15); GLASSB=stuff('glassb',(.006,.006,.007),.08,0,.02,4,.2,None,.0002,coat=.6); STEEL=stuff('steel',(.34,.35,.36),.28,1.,.12,30,.25,None,.001); RUB=stuff('rub',(.012,.012,.012),.75,0,.3,90,.3,None,.0008); GREENP=stuff('greenp',(.030,.105,.070),.30,0,.12,16,.25,None,.0008,coat=.4); PAPER=noise_col('paper',[(.66,.60,.48),(.74,.69,.57),(.79,.75,.64)],5,det=10,rough=.88,bump=.10,bd=.0008); COVER=stuff('cover',(.34,.045,.030),.42,0,.2,26,.2,None,.0008,coat=.2); CARD=stuff('card',(.80,.76,.66),.8,0,.1,20,.08,None,.0005); COFFEE=stuff('coffee',(.60,.56,.48),.6,0,.06,12,.08,None,.0004)
# ---------- the shell: pillars, roof edge, dash
WX=.86; DZ=-.175
def tube(ps,rad,m,n_=18,cap=True):   # a bent rod through places
    ps=[V(p) for p in ps]; secs=[]
    for i,p in enumerate(ps):
        d=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized(); w_=d.cross(u); k=rad if not callable(rad) else rad(i/(len(ps)-1)); secs.append([p+u*math.cos(a)*k+w_*math.sin(a)*k for a in [j*2*math.pi/n_ for j in range(n_)]])
    return loft(secs,m,closed=cap)
for s in(-1,1): loft([[(s*(WX+.02)+dx,y,z+dz) for dx,dz in((-.045*s,-.0),(.10*s,-.0),(.10*s,.06),(-.025*s,.05))] for y,z in((1.46,-.50),(1.16,-.02),(.84,.42),(.74,.60))],PAD,bev=.01,smooth=True); tube([(s*(WX-.022),1.42,-.44),(s*(WX-.022),1.14,.0),(s*(WX-.022),.82,.41)],.007,RUB)
box(-1.2,1.2,.30,.86,.46,.56,TAN,bev=.03)
prof=[(1.46,-.312),(1.36,-.302),(1.22,-.292),(1.08,-.288),(.985,-.292),(.945,-.302),(.930,-.318),(.930,-.334),(.940,-.344)]; prof=[(y,z+DZ) for y,z in prof]
def crown(x): return .026*math.exp(-((x+.70)/.27)**4)   # the hump in front of the driver
xs=np.linspace(-1.25,1.25,110); vs=[(x,y-.030*(x/1.2)**2*max(0,min(1,(1.40-y)/.3)),z-.012*(x/1.2)**2+crown(x)*max(0,min(1,(1.40-y)/.2))*(1 if j_>3 or 1 else 1)) for x in xs for j_,(y,z) in enumerate(prof)]; k=len(prof); o=mesh('dash',vs,[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)],PAD,smooth=True); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2
for zz in(.004,): tube([(x,prof[4][0]-.030*(x/1.2)**2+.012,prof[4][1]-.012*(x/1.2)**2+crown(x)+.0004) for x in np.linspace(-1.2,1.2,90)],.0011,RUB,6)   # the seam along the edge
box(-1.25,1.25,.935,1.02,-1.15,DZ-.338,FACE,bev=.010); box(-1.25,1.25,.922,.95,DZ-.362,DZ-.351,CHROME,bev=.004)
for x in np.linspace(-.70,.70,11): box(x-.055,x+.055,1.325,1.345,DZ-.3010,DZ-.2965,RUB,bev=.001)
# ---------- the radio in the dash
RX,RY,RZ=-.262,.922,DZ-.459; RW,RH=.176,.090; FR=T(RX,RY,RZ)
def fb(x0,x1,z0,z1,m,d0=-.01,d1=.02,bev=.003): return box(x0,x1,d0,d1,z0,z1,m,bev=bev,seg=3,mw=FR)
fb(-RW-.014,RW+.014,-RH-.012,RH+.012,CHROME,-.006,.03,.006); fb(-RW-.006,RW+.006,-RH-.004,RH+.004,BLACK,-.010,.02,.004)
fb(-RW+.006,RW-.006,.004,RH-.010,CHROME,-.014,.0,.004); fb(-RW+.012,RW-.012,.010,RH-.016,GLASSB,-.0155,.0,.002)
KN=[]   # the two knobs, the five bars, the three keys
for sx in(-1,1):
    c=(sx*(RW-.036),-.012,-.047); lathe([(0,0),(.030,0),(.030,.004),(.028,.006)],BLACK,FR@T(*c)@R_(90,'X'),48); p=[(0,.0),(.0225,.0),(.0238,.004),(.0230,.020),(.0212,.0235),(.0175,.0245),(.0165,.0235),(0,.0235)]; lathe(p,CHROME if sx<0 else BRUSH,FR@T(*c)@R_(90,'X'),64)
    for i in range(36): a=i*math.pi/18; box(-.0009,.0009,-.0205,-.005,-.0009,.0009,CHROME,bev=0,mw=FR@T(c[0]+.0232*math.cos(a),c[1],c[2]+.0232*math.sin(a)))
    KN.append(c)
BARS=[]; bw=.0335
for i in range(5): x=(i-2)*(bw+.0045); fb(x-bw/2,x+bw/2,-.033,-.006,IVORY,-.024,.0,.0035); BARS.append((x,-.0195))
KEYS=[]
for i,(x,w_) in enumerate(((-.060,.047),(0,.064),(.060,.047))): fb(x-w_/2,x+w_/2,-.082,-.043,BRUSH if i!=1 else CHROME,-.026,.0,.005); KEYS.append((x,-.071,w_))
# ---------- round it: vents, a lighter, switches, labels; the CB set and its microphone
def vent(x,z,rad): lathe([(rad*1.12,0),(rad*1.14,.010),(rad*1.0,.016),(rad*.94,.006),(rad*.94,-.02)],CHROME,T(x,.930,z)@R_(90,'X'),48); lathe([(0,-.018),(rad*.94,-.018)],RUB,T(x,.930,z)@R_(90,'X'),40); [box(-rad*.90*math.sqrt(1-(i/3.6)**2),rad*.90*math.sqrt(1-(i/3.6)**2),-.012,.004,-.0014,.0014,BLACK,bev=.0008,mw=T(x,.924,z+i*rad*.27)@R_(28,'X')) for i in range(-3,4)]
vent(-.520,DZ-.428,.040); vent(.78,DZ-.428,.046); vent(-.95,DZ-.428,.046)
for i,x in enumerate(()): lathe([(0,0),(.012,0),(.013,.003),(.010,.012),(.0,.014)],[CHROME,IVORY,CHROME][i],T(x,.808,-.575)@R_(90,'X'),28); box(x-.012,x+.012,.8105,.813,-.602,-.594,IVORY,bev=.001)
PX,PZ=RX,RZ-.127; box(PX-.170,PX+.170,.916,.94,PZ-.024,PZ+.024,BRUSH,bev=.004); TOG=[(PX-.112,PZ-.004),(PX,PZ-.004),(PX+.112,PZ-.004)]
for x in(PX-.160,PX+.160):
    for z in(PZ-.016,PZ+.016): lathe([(0,0),(.0045,0),(.004,.0018),(0,.002)],STEEL,T(x,.916,z)@R_(90,'X'),16)
for x,z in TOG: lathe([(0,0),(.0135,0),(.0135,.003),(.0095,.0035),(.0095,.008),(.007,.0095),(0,.0095)],CHROME,T(x,.916,z)@R_(90,'X'),28)
# ---------- the steering wheel behind the atlas
WC=at(-1.06,.90,.76); WM=Matrix.Translation(WC)@R_(-128,'X')
def ring(R,rad,m,mw,n=96): return loft([[(mw@V(((R+rad*math.cos(b))*math.cos(a),(R+rad*math.cos(b))*math.sin(a),rad*math.sin(b)*1.15))) for b in [j*2*math.pi/16 for j in range(16)]] for a in [i*2*math.pi/n for i in range(n+1)]],m,closed=False)
if MODE=='wheel0':
    ring(.225,.0145,BLACK,WM); lathe([(0,-.05),(.06,-.05),(.075,-.03),(.07,-.012),(.0,-.004)],BLACK,WM,48)
    for a in(200,340,90): box(.05,.21,-.018,.018,-.030,-.020,BRUSH,bev=.004,mw=WM@R_(a,'Z'))
# ---------- the atlas, open on the wheel
BC=at(.408,.775,.56); BA=math.radians(60); BU=V((0,math.cos(BA),math.sin(BA))); BN=V((0,-math.sin(BA),math.cos(BA))); PW,PH=.187,.198
def bulge(t): return .026*math.exp(-t*9)*(1-math.exp(-t*60))*1.9+.010*math.sin(math.pi*t)**1.0*(1-t*.3)    # how the paper stands off the board, from the spine (0) to the edge (1)
def leaf_(s,t,h,lift=0): return BC+V((s*PW*t*(1-.012*(1-t)),0,0))+BU*(h-.5)*PH+BN*(bulge(t)+lift)
bk=Matrix.Translation(BC)@Matrix(((1,0,0,0),(0,BU.y,BN.y,0),(0,BU.z,BN.z,0),(0,0,0,1)))
box(-PW-.008,PW+.008,-PH/2-.008,PH/2+.008,-.016,-.012,COVER,bev=.0015,mw=bk)
for s in(-1,1):
    for layer in range(7):
        off=layer*.0016; n1,n2=40,6; vs=[leaf_(s,(i/n1)*(1-.004*layer*(1 if s>0 else .6)),j/n2,-off) for i in range(n1+1) for j in range(n2+1)]; o=mesh('pg',vs,[(i*(n2+1)+j,(i+1)*(n2+1)+j,(i+1)*(n2+1)+j+1,i*(n2+1)+j+1) for i in range(n1) for j in range(n2)],PAPER,smooth=True); u=o.modifiers.new('s','SOLIDIFY'); u.thickness=.0004
def clip_(x,h): ps=[]; [ps.append(leaf_(-1,x,h)+BN*.003+V((dx,0,0))+BU*dy) for dx,dy in((-.006,-.020),(-.006,.016),(-.003,.020),(.002,.020),(.005,.016),(.005,-.026),(.002,-.030),(-.007,-.030),(-.010,-.026),(-.010,.010))]; tube(ps,.0009,CHROME,8)
tube([leaf_(1,.90,.985)+BN*.003+V((dx,0,0))+BU*dy for dx,dy in((-.006,-.020),(-.006,.016),(-.003,.020),(.002,.020),(.005,.016),(.005,-.026),(.002,-.030),(-.007,-.030),(-.010,-.026),(-.010,.010))],.0009,CHROME,8)
# ---------- things on the dash: a cup, a pencil, receipts, glasses, a toy cow whose head nods
def cup(x,y,z): lathe([(0,0),(.030,0),(.0405,.105),(.0425,.107),(.0425,.110),(.040,.110),(.029,.003)],COFFEE,T(x,y,z),56); lathe([(.0315,.030),(.0385,.085)],stuff('sleeve',(.30,.17,.08),.85,0,.5,70,.2,None,.001),T(x,y,z)@Matrix.Scale(1.012,4),56); lathe([(0,.114),(.036,.114),(.038,.118),(.0435,.118),(.0445,.112),(.0435,.106)],PLAST,T(x,y,z),56)
def named(n,f):
    was=set(bpy.data.objects); f(); NAMED[n]=[o for o in bpy.data.objects if o not in was]
named('cup',lambda:cup(-.655,1.03,-.281))
box(-.040,.040,-.03,.03,0,.0006,CARD,bev=0,mw=T(-.060,1.01,DZ-.2880)@R_(-24,'Z')); box(-.028,.028,-.06,.06,0,.0005,CARD,bev=0,mw=T(-.13,1.12,DZ-.2885)@R_(38,'Z')@R_(1.5,'X'))
def cow(head):
    M=T(-.085,1.030,DZ-.2865)@R_(206,'Z')@Matrix.Scale(.92,4); W_=stuff('cw',(.70,.68,.63),.34,0,.06,14,.06,None,.0004,coat=.5); K_=stuff('ck',(.020,.017,.016),.32,0,.06,14,.2,None,.0004,coat=.5); P_=stuff('cp',(.62,.30,.25),.36,0,.05,14,.08,None,.0004,coat=.4)
    def ell(c,s,m,rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24); o=bpy.context.object; o.matrix_world=M@T(*c)@Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()@Matrix.Diagonal((*s,1)); o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
    if not head:
        lathe([(0,0),(.050,0),(.052,.004),(.049,.009),(0,.010)],GREENP,M,48); ell((.012,.0,.052),(.040,.024,.026),W_); ell((.030,-.008,.060),(.018,.018,.018),K_); ell((-.005,-.012,.045),(.014,.014,.015),K_); ell((-.018,.004,.062),(.012,.018,.012),K_); ell((.014,0,.030),(.010,.008,.006),P_)
        for x,y in((-.016,-.013),(-.016,.013),(.040,-.013),(.040,.013)): tube([M@V((x,y,.044)),M@V((x,y,.024)),M@V((x,y,.010))],.0060,W_,12); tube([M@V((x,y,.0165)),M@V((x,y,.0095))],.0066,K_,12)
        tube([M@V(p) for p in((.050,0,.064),(.058,.004,.056),(.060,.005,.036))],.0016,W_,8); ell((.060,.005,.033),(.0035,.0035,.006),K_); tube([M@V((-.024,0,.066)),M@V((-.030,0,.076))],.0035,STEEL,10)
    else:
        ell((-.021,0,.073),(.0105,.0115,.019),W_,(0,-38,0)); ell((-.036,0,.088),(.021,.019,.020),W_); ell((-.052,0,.081),(.013,.0145,.011),P_); ell((-.033,-.012,.095),(.012,.009,.012),K_); [ell((-.0635,y,.083),(.002,.0028,.0022),K_) for y in(-.006,.006)]
        for y in(-1,1): ell((-.030,y*.024,.097),(.005,.013,.007),K_ if y<0 else W_,(y*-18,0,0)); tube([M@V((-.030,y*.009,.105)),M@V((-.031,y*.015,.112)),M@V((-.032,y*.016,.119))],lambda t:.0030*(1-t*.8),IVORY,10); ell((-.050,y*.010,.095),(.0035,.0032,.0042),K_); ell((-.0525,y*.0095,.0963),(.0011,.0011,.0011),CARD)
if MODE!='head': named('toy',lambda:cow(False))

# ---------- the mirror, a chain with a small brass bell, the map lamp's stalk
MC=at(-.36,.055,.80); mm=Matrix.Translation(MC)@R_(10,'X')@R_(-10,'Z'); box(-.105,.105,-.008,.016,-.030,.030,PLAST,bev=.012,mw=mm); box(-.097,.097,-.0095,-.008,-.024,.024,CHROME,bev=.006,mw=mm); rod(tuple(MC+V((0,.012,.02))),tuple(MC+V((0,.03,.20))),.006,PLAST)
box(-1.2,1.2,.66,.86,EZ+.330,EZ+.47,TAN,bev=.03); box(-.80,-.12,.62,.76,EZ+.306,EZ+.324,TAN,bev=.010); box(.10,.76,.62,.76,EZ+.306,EZ+.324,TAN,bev=.010)
def photo(M,img):
    m,n,l=mat('ph'); b=n['Principled BSDF']; t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(img); uv=n.new('ShaderNodeUVMap'); l.new(t.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.25; box(-.044,.044,-.0006,.0,-.048,.060,CARD,bev=.0006,mw=M); me=bpy.data.meshes.new('q'); me.from_pydata([M@V(p) for p in((-.038,-.0010,-.022),(.038,-.0010,-.022),(.038,-.0010,.054),(-.038,-.0010,.054))],[],[(0,1,2,3)]); u=me.uv_layers.new(); [setattr(u.data[k],'uv',q) for k,q in enumerate(((0,0),(1,0),(1,1),(0,1)))]; me.materials.append(m); o=bpy.data.objects.new('q',me); S.collection.objects.link(o)
named('shot',lambda:photo(T(-.790,1.10,DZ-.215)@R_(12,'Z')@R_(-16,'X')@R_(5,'Y')@Matrix.Scale(.80,4),'/home/user/lab/cb/r/photo.png'))
LP=at(.34,-.30,.46); LD=(leaf_(1,-.05,.52)-LP).normalized()
TP=stuff('tp',(.024,.025,.027),.55,0,.10,80,.15,None,.0004); RUBR=stuff('rubr',(.030,.030,.030),.80,0,.10,60,.2,None,.0006)
# a tablet with the radar, in a thick rubber case, on a ball arm that stands on the dash
TC=V((-.330,1.02,DZ-.212)); TM=Matrix.Translation(TC)@R_(-9,'Z')@R_(-14,'X'); TW_,TH_=.118,.076
box(-TW_-.012,TW_+.012,-.004,.014,-TH_-.012,TH_+.012,RUBR,bev=.010,seg=4,mw=TM); box(-TW_-.003,TW_+.003,-.0055,.0,-TH_-.003,TH_+.003,GLASSB,bev=.002,mw=TM)
for x in(-1,1):
    for z in(-1,1): lathe([(0,-.010),(.016,-.010),(.018,-.004),(.018,.010),(.012,.017),(0,.018)],RUBR,TM@T(x*(TW_+.004),.0,z*(TH_+.004))@R_(90,'X'),24)
tube([TM@V((0,.014,-.01)),TM@V((0,.040,-.03)),V((-.318,1.075,DZ-.262)),V((-.318,1.080,DZ-.286))],.0075,TP,14); lathe([(0,0),(.034,0),(.032,.008),(.012,.014),(0,.014)],TP,T(-.318,1.080,DZ-.289),32)
tube([TM@V((TW_*.7,.012,-TH_-.008)),TM@V((TW_*.75,.020,-TH_-.045)),V((-.10,1.03,DZ-.284)),V((.02,1.16,DZ-.286)),V((.10,1.30,DZ-.292))],.0024,RUB,8)
# the CB's microphone on its clip, with a curly cord
MM=T(-.024,.905,DZ-.440)@R_(6,'Y')@R_(-6,'X'); loft([[MM@V((x*w_,y*1.0,z)) for x,y in((-.021,-.012),(-.014,-.020),(.014,-.020),(.021,-.012),(.021,.010),(-.021,.010))] for z,w_ in((-.040,.72),(-.034,.86),(-.010,1.),(.022,1.06),(.036,1.0),(.041,.8))],TP,bev=.003)
for i in range(7): box(-.012,.012,-.0212,-.0195,-.002+i*.0044,.0002+i*.0044,BLACK,bev=.0004,mw=MM)
box(.0205,.0245,-.012,.006,-.012,.016,IVORY,bev=.0015,mw=MM); box(-.010,.010,.010,.018,.0,.030,CHROME,bev=.002,mw=MM)
cs=[]; A0,A1=MM@V((0,0,-.040)),V((-.128,.915,RZ-.082))
for i in range(900): t=i/899; p=A0.lerp(A1,t); p.z-=.42*t*(1-t)*.45; a=t*2*math.pi*46; q=.0062*min(1,t*14,(1-t)*14); cs.append(p+V((math.cos(a)*q*.75,math.sin(a)*q,math.cos(a)*q*.55)))
tube(cs,.0014,RUB,6)
# the driver's gauges, lit from inside; a small camera on the glass
for x,q in((-.70,.043),(-.585,.043)): lathe([(0,0),(q*.92,0),(q,.006),(q*1.05,-.002)],CHROME,T(x,.905,DZ-.312)@R_(80,'X'),40); lathe([(0,.001),(q*.9,.001)],GLASSB,T(x,.905,DZ-.312)@R_(80,'X'),40)
cm=Matrix.Translation(at(-.085,.030,1.0))@R_(6,'X'); box(-.040,.040,-.030,.010,-.018,.018,TP,bev=.006,mw=cm); lathe([(0,.0),(.013,.0),(.013,.012),(.0,.012)],GLASSB,cm@T(-.018,.012,0)@R_(-90,'X'),24); box(-.012,.012,.0,.03,.018,.05,TP,bev=.004,mw=cm); box(.020,.026,-.0312,-.029,.004,.010,glow('red',(1,.03,.02),7),bev=.001,mw=cm); tube([cm@V((.038,0,.004)),cm@V((.055,.02,.06)),cm@V((.06,.04,.30))],.0022,RUB,8)
# sunglasses thrown on the dash
def shades():
    M=T(-.575,1.10,DZ-.2700)@R_(190,'Z'); F_=stuff('sg',(.015,.014,.014),.22,0,.05,20,.05,None,.0002,coat=.6); L_=stuff('sl',(.010,.008,.006),.05,0,.02,4,.0,None,.0001,coat=1.)
    for sx in(-1,1): e=[M@V((sx*.033+.026*math.cos(a)*(1+.10*math.cos(2*a)),0.004*math.sin(a),.0185*math.sin(a)+.004)) for a in[i*2*math.pi/28 for i in range(28)]]; tube(e+[e[0]],.0022,F_,8,cap=False); mesh('le',e,[tuple(range(28))],L_); tube([M@V((sx*.059,0,.012)),M@V((sx*.064,.012,.013)),M@V((sx*.058,.11,.004)),M@V((sx*.054,.135,-.010))],.0021,F_,8)
    tube([M@V((-.010,0,.010)),M@V((0,-.002,.014)),M@V((.010,0,.010))],.0022,F_,8)
named('shades',shades)
# the hood outside: old white paint that hail has been at
def hood():
    m,n,l=mat('hoodp'); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(.42,.43,.42,1); b.inputs['Roughness'].default_value=.30; b.inputs['Coat Weight'].default_value=.7; b.inputs['Coat Roughness'].default_value=.10; tc=n.new('ShaderNodeTexCoord'); vo=n.new('ShaderNodeTexVoronoi'); vo.inputs['Scale'].default_value=7.5; vo.inputs['Randomness'].default_value=1; l.new(tc.outputs['Object'],vo.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.interpolation_type='SMOOTHSTEP'; mr.inputs['From Min'].default_value=.0; mr.inputs['From Max'].default_value=.26; l.new(vo.outputs['Distance'],mr.inputs[0]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.55; bp.inputs['Distance'].default_value=.012; l.new(mr.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=5; no.inputs['Detail'].default_value=11; no.inputs['Roughness'].default_value=.7; l.new(tc.outputs['Object'],no.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(no.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.38; e[0].color=(.11,.085,.060,1); e[1].position=.60; e[1].color=(.30,.31,.30,1); l.new(rp.outputs[0],b.inputs['Base Color'])
    xs=np.linspace(-1.02,1.02,60); ys=np.linspace(1.50,2.95,40); z=lambda x,y: -.560-.045*((y-1.5)/1.45)**2-.05*(abs(x)/1.02)**4+.030*math.exp(-((abs(x)-.52)/.07)**2)*(1-.5*(y-1.5)/1.45)-.022*(abs(x)<.44)*0
    vs=[(x*(1-.10*(y-1.5)/1.45),y,z(x,y)) for x in xs for y in ys]; k=len(ys); o=mesh('hood',vs,[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)],m,smooth=True); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=1
    box(-1.1,1.1,1.44,1.505,-.60,-.572,RUB,bev=.004)
    tube([(-.86,2.86,-.62),(-.862,2.88,-.30),(-.868,2.90,.35)],.0045,BLACK,8)
named('hood',hood)
if MODE.startswith('die') or MODE in('wiper','wheel','lever'):
    for o in list(bpy.data.objects):
        if o.type=='MESH': bpy.data.objects.remove(o)
    co_.type='ORTHO'; cam.location=(0,-3,0); cam.rotation_euler=(math.pi/2,0,0); co_.sensor_fit='AUTO'
    if MODE=='wheel':
        WM=R_(90,'X'); S.render.resolution_x=S.render.resolution_y=WID; co_.ortho_scale=.50; ring(.225,.0145,BLACK,WM); lathe([(0,.0),(.06,.0),(.075,.01),(.074,.02),(.055,.030),(.0,.034)],BLACK,WM,64); lathe([(.050,.031),(.053,.033),(.050,.035)],CHROME,WM,48)
        for a in(0,180,270):
            for d in(-.010,.010): box(.05,.215,d-.005,d+.005,.002,.008,BRUSH,bev=.002,mw=WM@R_(a,'Z'))
    elif MODE=='lever':
        S.render.resolution_x=WID//2; S.render.resolution_y=WID; co_.ortho_scale=.06; lathe([(.0028,0),(.0040,.030),(.0052,.040),(.0050,.046),(.0030,.050),(0,.051)],CHROME,T(0,0,-.024),40)
    elif MODE!='wiper':
        k=int(MODE[3]); FUR=stuff('fur',(.36,.020,.028),.95,0,.35,30,.1,None,.001); co_.ortho_scale=2.9; S.render.resolution_x=S.render.resolution_y=WID; M=(R_(14,'X')@R_([26,-33][k],'Z')@R_([4,-6][k],'Y')); box(-.8,.8,-.8,.8,-.8,.8,FUR,bev=.22,seg=6,mw=M)
        P=[];F=[]; N=90000
        for f in range(6):
            a=rg.uniform(-.80,.80,(N//6,2)); d=np.maximum(np.hypot(*(np.maximum(np.abs(a)-.6,0).T)),0); h=.8-(.2-np.sqrt(np.maximum(.04-d**2,0))); ax=f//2; sg=1 if f%2 else -1; q=np.zeros((N//6,3)); q[:,ax]=h*sg; q[:,(ax+1)%3]=a[:,0]; q[:,(ax+2)%3]=a[:,1]; nr=q/np.linalg.norm(q,axis=1)[:,None]*.35; nr[:,ax]+=sg*.65; dr=nr+rg.normal(0,.42,(N//6,3)); dr[:,2]-=.15; L=rg.uniform(.07,.15,N//6)[:,None]; t=q+dr*L; sd_=np.cross(dr,rg.normal(size=(N//6,3))); sd_/=np.linalg.norm(sd_,axis=1)[:,None]; b=len(P)*3; P.append(np.stack([q-sd_*.006,q+sd_*.006,t],1).reshape(-1,3))
        P=np.concatenate(P); 
        dots={0:[(0,0)],1:[(-.36,-.36),(.36,.36)],2:[(-.4,-.4),(0,0),(.4,.4)],3:[(-.36,-.36),(.36,.36),(-.36,.36),(.36,-.36)],4:[(-.4,-.4),(.4,.4),(-.4,.4),(.4,-.4),(0,0)],5:[(-.36,-.42),(-.36,0),(-.36,.42),(.36,-.42),(.36,0),(.36,.42)]}
        WF=stuff('wf',(.78,.74,.66),.95,0,.1,30,.1,None,.001); c=P.reshape(-1,3,3); wh=np.zeros(len(c),bool)
        for f,nd in zip(range(6),[4,1,0,5,2,3]):
            ax=f//2; sg=1 if f%2 else -1; i_=c[:,0,ax]*sg>.74
            for x,y in dots[nd]: wh|=i_&(np.hypot(c[:,0,(ax+1)%3]-x,c[:,0,(ax+2)%3]-y)<.15)
        for m_,sel in((FUR,~wh),(WF,wh)): q=c[sel].reshape(-1,3); mesh('fur',[tuple(M@V(p)) for p in q],[(i,i+1,i+2) for i in range(0,len(q),3)],m_)
    else:
        S.render.resolution_x=WID; S.render.resolution_y=WID//16*2; co_.ortho_scale=1.06; box(-.5,.18,-.01,.01,-.006,.006,STEEL,bev=.004); lathe([(0,0),(.022,0),(.022,.02),(.012,.03),(0,.03)],PLAST,T(-.49,0,0)@R_(90,'X'),24); box(-.12,.50,-.004,.004,-.030,-.021,RUB,bev=.002); box(-.10,.48,-.006,.006,-.021,-.014,BRUSH,bev=.003)
        for x in(-.02,.18,.38): box(x-.012,x+.012,-.008,.008,-.022,.004,PLAST,bev=.002)
        box(-.02,.38,-.008,.004,-.005,.004,PLAST,bev=.003)
if MODE=='head':
    for o in list(bpy.data.objects):
        if o.type=='MESH': o.visible_camera=False
    cow(True)
if MODE in('json',): 
    G=lambda p: [round(q,5) for q in eye(p)]; n1,n2=16,4; J={'pages':[[[G(leaf_(s,t/n1,1-h/n2,.0006)) for t in range(n1+1)] for h in range(n2+1)] for s in(-1,1)],'spine':G(BC),'bu':[0,*[round(a,5) for a in (BU.y*c_-BU.z*s_,BU.y*s_+BU.z*c_)]],'bn':[0,*[round(a,5) for a in (BN.y*c_-BN.z*s_,BN.y*s_+BN.z*c_)]],'pw':PW,'ph':PH}
    f=lambda x0,x1,z0,z1,d: [G(FR@V(p)) for p in((x0,d,z1),(x1,d,z1),(x1,d,z0),(x0,d,z0))]
    J['dial']=f(-RW+.012,RW-.012,.010,RH-.016,-.0158); J['bars']=[f(x-bw/2,x+bw/2,-.033,-.006,-.0245) for x,_ in BARS]; J['keys']=[f(x-w_/2,x+w_/2,-.082,-.043,-.0265) for x,_,w_ in KEYS]; J['knobs']=[f(c[0]-.0238,c[0]+.0238,c[2]-.0238,c[2]+.0238,c[1]-.0245) for c in KN]
    J['levers']=[G((x,.907,z)) for x,z in TOG]; J['plate']=[G(p) for p in((PX-.170,.916,PZ+.024),(PX+.170,.916,PZ+.024),(PX+.170,.916,PZ-.024),(PX-.170,.916,PZ-.024))]; wm=Matrix.Translation(WC)@R_(-128,'X'); J['wheel']=[G(wm@V(p)) for p in((-.25,.25,0),(.25,.25,0),(.25,-.25,0),(-.25,-.25,0))]; J['mirror']=G(MC); J['gauges']=[[G(T(x,.905,DZ-.312)@R_(80,'X')@V(p)) for p in((-q,q,.002),(q,q,.002),(q,-q,.002),(-q,-q,.002))] for x,q in((-.70,.039),(-.585,.039))]; J['mir']=[G(mm@V(p)) for p in((-.094,-.0105,.022),(.094,-.0105,.022),(.094,-.0105,-.022),(-.094,-.0105,-.022))]; J['radar']=[G(TM@V(p)) for p in((-TW_,-.0058,TH_),(TW_,-.0058,TH_),(TW_,-.0058,-TH_),(-TW_,-.0058,-TH_))]; J['pivots']=[G((x,1.44,DZ-.300)) for x in(-.60,.16)]; J['neck']=G((T(-.085,1.030,DZ-.2865)@R_(206,'Z')@Matrix.Scale(.92,4))@V((-.028,0,.074))); json.dump(J,open(OUT,'w')); sys.exit()
# ---------- light
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']
def lamp(kind,loc,to,e,col,size,**k): l_=bpy.data.lights.new('q',kind); o=bpy.data.objects.new('q',l_); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).normalized().to_track_quat('-Z','Y').to_euler(); l_.energy=e; l_.color=col; [setattr(l_,a,b) for a,b in k.items()]; (setattr(l_,'angle',size) if kind=='SUN' else setattr(l_,'shadow_soft_size',size) if kind=='SPOT' else setattr(l_,'size',size)); return l_
if MODE!='flash':
    ev=np.load('/home/user/lab/cb/r/env.npy'); im=bpy.data.images.new('env',1024,512,float_buffer=True); im.colorspace_settings.name='Non-Color'; q=np.ones((512,1024,4),np.float32); q[...,:3]=ev[::-1]; im.pixels.foreach_set(q.ravel()); im.update(); te=n.new('ShaderNodeTexEnvironment'); te.image=im; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Rotation'].default_value=(0,0,math.radians(-90)); l.new(tc.outputs['Generated'],mp.inputs[0]); l.new(mp.outputs[0],te.inputs[0]); l.new(te.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=1.05
    lamp('SPOT',LP,LP+LD,6.0,(1,.80,.56),.020,spot_size=math.radians(58),spot_blend=.9); lamp('SUN',(0,0,0),(.80,-.50,-.30),3.4,(1,.63,.34),.03); lamp('AREA',tuple(FR@V((0,-.03,.05))),tuple(FR@V((0,-.5,.03))),.05,(1,.55,.18),.10); lamp('AREA',tuple(TM@V((0,-.012,0))),tuple(TM@V((0,-.6,-.1))),.07,(.45,1,.70),.12); lamp('AREA',(.1,-.25,.12),(.0,.9,-.50),.42,(.80,.90,1.),.5)
else:
    bg.inputs[0].default_value=(.10,.12,.15,1); bg.inputs[1].default_value=1.; lamp('SUN',(0,0,0),(-.35,-.90,-.42),5,(.78,.87,1),.06)
if MODE=='head': S.render.use_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=.42,.62,.36,.60
if BARE:
    for q in NAMED.values():
        for o in q: bpy.data.objects.remove(o)
if ONLY:
    from bpy_extras.object_utils import world_to_camera_view as wv
    bpy.context.view_layer.update(); xy=[]
    for o in bpy.data.objects:
        if o.type=='MESH': o.visible_camera=o in NAMED[ONLY]
    for o in NAMED[ONLY]: xy+=[wv(S,cam,o.matrix_world@V(c)) for c in o.bound_box]
    S.render.use_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=min(p.x for p in xy)-.004,max(p.x for p in xy)+.004,min(p.y for p in xy)-.007,max(p.y for p in xy)+.007
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print(MODE,round(time.time()-t0,1))

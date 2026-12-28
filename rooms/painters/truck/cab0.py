# the cab of a storm chaser's truck: python3 cab.py MODE spp width out   MODE: cab (map lamp and evening), flash (lightning), head (the toy cow's head alone), json
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix, Euler
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4); fs=open('/home/user/lab/fg/forge.py').read(); st=open('/home/user/lab/st/storm.py').read()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=7; S.cycles.sample_clamp_indirect=6; S.render.film_transparent=True
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'
AS,TALL,FO,PI=2.4,1.34,1.30,math.radians(14)
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.rotation_euler=(math.pi/2-PI,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.clip_start=.02; co_.clip_end=50
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2; c_,s_=math.cos(PI),math.sin(PI)
def eye(p): x,y,z=p; return (x,y*c_-z*s_,y*s_+z*c_)
def pic(p): x,y,z=eye(p); return (FO*x/y,.5-FO*z/y)
exec(fs[fs.index("def mat(n):"):fs.index("WORK=stuff(")]); exec(st[st.index("def noise_col("):st.index("GALV=")])
def T(x,y,z): return Matrix.Translation((x,y,z))
def R_(a,ax): return Matrix.Rotation(math.radians(a),4,ax)
# ---------- stuffs
def vinyl(n_,col,ro=.52,gr=520,bump=.35,dust=.35):   # grained vinyl, worn and dusty where the sun got at it
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Specular IOR Level'].default_value=.42; tc=n.new('ShaderNodeTexCoord'); g=n.new('ShaderNodeTexVoronoi'); g.inputs['Scale'].default_value=gr; l.new(tc.outputs['Object'],g.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=7; q.inputs['Detail'].default_value=10; q.inputs['Roughness'].default_value=.68; l.new(tc.outputs['Object'],q.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(q.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.36; e[0].color=(*[c*.72 for c in col],1); e[1].position=.70; e[1].color=(*[c*(1-dust)+.32*dust*k for c,k in zip(col,(1,.88,.72))],1); l.new(rp.outputs[0],b.inputs['Base Color']); rr=n.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value=.3; rr.inputs['From Max'].default_value=.7; rr.inputs['To Min'].default_value=ro-.10; rr.inputs['To Max'].default_value=min(1,ro+.22); l.new(q.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],b.inputs['Roughness'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.0006; l.new(g.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
PAD=vinyl('pad',(.055,.066,.068)); FACE=vinyl('face',(.16,.205,.20),.50,520,.25,.22); BLACK=vinyl('black',(.014,.014,.015),.42,900,.2,.10); TAN=vinyl('tan',(.17,.115,.07),.6,420,.4,.2)
CHROME=stuff('chrome',(.72,.73,.75),.12,1.,.04,9,.10,None,.0006); BRUSH=stuff('brush',(.42,.42,.42),.34,1.,.10,60,.15,None,.0006); PLAST=stuff('plast',(.020,.020,.022),.38,0,.12,60,.3,None,.0006,coat=.1); IVORY=stuff('ivory',(.62,.55,.42),.40,0,.10,30,.15,None,.0006,coat=.15); GLASSB=stuff('glassb',(.006,.006,.007),.08,0,.02,4,.2,None,.0002,coat=.6); STEEL=stuff('steel',(.34,.35,.36),.28,1.,.12,30,.25,None,.001); RUB=stuff('rub',(.012,.012,.012),.75,0,.3,90,.3,None,.0008); GREENP=stuff('greenp',(.030,.105,.070),.30,0,.12,16,.25,None,.0008,coat=.4); PAPER=noise_col('paper',[(.66,.60,.48),(.74,.69,.57),(.79,.75,.64)],5,det=10,rough=.88,bump=.10,bd=.0008); COVER=stuff('cover',(.34,.045,.030),.42,0,.2,26,.2,None,.0008,coat=.2); CARD=stuff('card',(.80,.76,.66),.8,0,.1,20,.08,None,.0005); COFFEE=stuff('coffee',(.60,.56,.48),.6,0,.06,12,.08,None,.0004)
# ---------- the shell: pillars, roof edge, dash
WX=.80
def tube(ps,rad,m,n_=18,cap=True):   # a bent rod through places
    ps=[V(p) for p in ps]; secs=[]
    for i,p in enumerate(ps):
        d=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized(); w_=d.cross(u); k=rad if not callable(rad) else rad(i/(len(ps)-1)); secs.append([p+u*math.cos(a)*k+w_*math.sin(a)*k for a in [j*2*math.pi/n_ for j in range(n_)]])
    return loft(secs,m,closed=cap)
for s in(-1,1): loft([[(s*(WX+.00)+dx,y,z+dz) for dx,dz in((-.05*s,-.0),(.10*s,-.0),(.10*s,.06),(-.03*s,.05))] for y,z in((1.32,-.36),(1.05,.05),(.78,.46),(.70,.60))],PAD,bev=.01,smooth=True); tube([(s*(WX-.045),1.285,-.30),(s*(WX-.045),1.03,.05),(s*(WX-.045),.76,.46)],.008,RUB)
box(-1.2,1.2,.30,.80,.44,.56,TAN,bev=.03)
prof=[(1.34,-.300),(1.24,-.292),(1.05,-.282),(.90,-.280),(.845,-.288),(.815,-.312),(.806,-.345),(.812,-.375)]   # the padded top, rolled over at its edge
xs=np.linspace(-1.15,1.15,70); vs=[(x,y-.035*(x/1.15)**2*(1 if y<1.2 else 0),z-.012*(x/1.15)**2) for x in xs for y,z in prof]; k=len(prof); o=mesh('dash',vs,[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)],PAD,smooth=True); q=o.modifiers.new('s','SUBSURF'); q.levels=q.render_levels=2
box(-1.15,1.15,.812,.90,-.95,-.372,FACE,bev=.01); box(-1.15,1.15,.800,.83,-.392,-.380,CHROME,bev=.004)
for x in np.linspace(-.62,.62,9):   # the slots that blow at the windshield
    box(x-.055,x+.055,1.21,1.225,-.2915,-.2885,RUB,bev=.001)
glass=[(-WX+.02,1.30,-.30),(WX-.02,1.30,-.30),(WX-.02,.745,.47),(-WX+.02,.745,.47)]
# ---------- the radio in the dash
RX,RY,RZ=.455,.800,-.500; RW,RH=.215,.108; FR=T(RX,RY,RZ)
def fb(x0,x1,z0,z1,m,d0=-.01,d1=.02,bev=.003): return box(x0,x1,d0,d1,z0,z1,m,bev=bev,seg=3,mw=FR)
fb(-RW-.014,RW+.014,-RH-.012,RH+.012,CHROME,-.006,.03,.006); fb(-RW-.006,RW+.006,-RH-.004,RH+.004,BLACK,-.010,.02,.004)
fb(-RW+.006,RW-.006,.004,RH-.010,CHROME,-.014,.0,.004); fb(-RW+.012,RW-.012,.010,RH-.016,GLASSB,-.0155,.0,.002)
KN=[]   # the two knobs, the five bars, the three keys
for sx in(-1,1):
    c=(sx*(RW-.044),-.012,-.054); lathe([(0,0),(.034,0),(.034,.004),(.031,.006)],BLACK,FR@T(*c)@R_(90,'X'),48); p=[(0,.0),(.026,.0),(.0275,.004),(.0265,.020),(.0245,.0235),(.020,.0245),(.019,.0235),(0,.0235)]; lathe(p,CHROME if sx<0 else BRUSH,FR@T(*c)@R_(90,'X'),64)
    for i in range(36): a=i*math.pi/18; box(-.0009,.0009,-.0205,-.005,-.0009,.0009,CHROME,bev=0,mw=FR@T(c[0]+.0268*math.cos(a),c[1],c[2]+.0268*math.sin(a)))
    KN.append(c)
BARS=[]; bw=.0405
for i in range(5): x=(i-2)*(bw+.0045); fb(x-bw/2,x+bw/2,-.036,-.006,IVORY,-.024,.0,.0035); BARS.append((x,-.021))
KEYS=[]
for i,(x,w_) in enumerate(((-.073,.058),(0,.078),(.073,.058))): fb(x-w_/2,x+w_/2,-.092,-.050,BRUSH if i!=1 else CHROME,-.026,.0,.005); KEYS.append((x,-.071,w_))
# ---------- round it: vents, a lighter, switches, labels; the CB set and its microphone
def vent(x,z,rad): lathe([(rad*1.12,0),(rad*1.14,.010),(rad*1.0,.016),(rad*.94,.006),(rad*.94,-.02)],CHROME,T(x,.806,z)@R_(90,'X'),48); lathe([(0,-.018),(rad*.94,-.018)],RUB,T(x,.806,z)@R_(90,'X'),40); [box(-rad*.90*math.sqrt(1-(i/3.6)**2),rad*.90*math.sqrt(1-(i/3.6)**2),-.012,.004,-.0014,.0014,BLACK,bev=.0008,mw=T(x,.800,z+i*rad*.27)@R_(28,'X')) for i in range(-3,4)]
vent(.165,-.455,.046); vent(.765,-.455,.046)
for i,x in enumerate((.115,.165,.215)): lathe([(0,0),(.012,0),(.013,.003),(.010,.012),(.0,.014)],[CHROME,IVORY,CHROME][i],T(x,.808,-.575)@R_(90,'X'),28); box(x-.012,x+.012,.8105,.813,-.602,-.594,IVORY,bev=.001)
box(.27,.66,.70,.86,-.735,-.655,PLAST,bev=.006); box(.275,.655,.692,.70,-.728,-.662,BRUSH,bev=.003); lathe([(0,0),(.016,0),(.016,.014),(.0,.015)],PLAST,T(.31,.692,-.695)@R_(90,'X'),30); lathe([(0,0),(.013,0),(.013,.014),(.0,.015)],PLAST,T(.62,.692,-.695)@R_(90,'X'),30); box(.40,.53,.689,.70,-.715,-.675,GLASSB,bev=.002)
# ---------- the steering wheel behind the atlas
WC=V((-.36,.70,-.43)); WM=Matrix.Translation(WC)@R_(-128,'X')
def ring(R,rad,m,mw,n=96): return loft([[(mw@V(((R+rad*math.cos(b))*math.cos(a),(R+rad*math.cos(b))*math.sin(a),rad*math.sin(b)*1.15))) for b in [j*2*math.pi/16 for j in range(16)]] for a in [i*2*math.pi/n for i in range(n+1)]],m,closed=False)
ring(.225,.0145,BLACK,WM); lathe([(0,-.05),(.06,-.05),(.075,-.03),(.07,-.012),(.0,-.004)],BLACK,WM,48)
for a in(200,340,90): box(.05,.21,-.018,.018,-.030,-.020,BRUSH,bev=.004,mw=WM@R_(a,'Z'))
# ---------- the atlas, open on the wheel
BC=V((-.170,.535,-.372)); BA=math.radians(50); BU=V((0,math.cos(BA),math.sin(BA))); BN=V((0,-math.sin(BA),math.cos(BA))); PW,PH=.262,.300
def bulge(t): return .026*math.exp(-t*9)*(1-math.exp(-t*60))*1.9+.010*math.sin(math.pi*t)**1.0*(1-t*.3)    # how the paper stands off the board, from the spine (0) to the edge (1)
def leaf_(s,t,h,lift=0): return BC+V((s*PW*t*(1-.012*(1-t)),0,0))+BU*(h-.5)*PH+BN*(bulge(t)+lift)
bk=Matrix.Translation(BC)@Matrix(((1,0,0,0),(0,BU.y,BN.y,0),(0,BU.z,BN.z,0),(0,0,0,1)))
box(-PW-.008,PW+.008,-PH/2-.008,PH/2+.008,-.016,-.012,COVER,bev=.0015,mw=bk)
for s in(-1,1):
    for layer in range(7):
        off=layer*.0016; n1,n2=40,6; vs=[leaf_(s,(i/n1)*(1-.004*layer*(1 if s>0 else .6)),j/n2,-off) for i in range(n1+1) for j in range(n2+1)]; o=mesh('pg',vs,[(i*(n2+1)+j,(i+1)*(n2+1)+j,(i+1)*(n2+1)+j+1,i*(n2+1)+j+1) for i in range(n1) for j in range(n2)],PAPER,smooth=True); u=o.modifiers.new('s','SOLIDIFY'); u.thickness=.0004
def clip_(x,h): ps=[]; [ps.append(leaf_(-1,x,h)+BN*.003+V((dx,0,0))+BU*dy) for dx,dy in((-.006,-.020),(-.006,.016),(-.003,.020),(.002,.020),(.005,.016),(.005,-.026),(.002,-.030),(-.007,-.030),(-.010,-.026),(-.010,.010))]; tube(ps,.0009,CHROME,8)
clip_(.90,.985)
# ---------- things on the dash: a cup, a pencil, receipts, glasses, a toy cow whose head nods
def cup(x,y,z): lathe([(0,0),(.030,0),(.0405,.105),(.0425,.107),(.0425,.110),(.040,.110),(.029,.003)],COFFEE,T(x,y,z),56); lathe([(.0315,.030),(.0385,.085)],stuff('sleeve',(.30,.17,.08),.85,0,.5,70,.2,None,.001),T(x,y,z)@Matrix.Scale(1.012,4),56); lathe([(0,.114),(.036,.114),(.038,.118),(.0435,.118),(.0445,.112),(.0435,.106)],PLAST,T(x,y,z),56)
cup(.690,.985,-.281)
box(-.040,.040,-.03,.03,0,.0006,CARD,bev=0,mw=T(.33,.92,-.279)@R_(24,'Z')); box(-.028,.028,-.06,.06,0,.0005,CARD,bev=0,mw=T(.46,1.05,-.2795)@R_(-38,'Z')@R_(1.5,'X'))
def cow(head):
    M=T(.245,.955,-.281)@R_(-26,'Z')@Matrix.Scale(.92,4); W_=stuff('cw',(.70,.68,.63),.34,0,.06,14,.06,None,.0004,coat=.5); K_=stuff('ck',(.020,.017,.016),.32,0,.06,14,.2,None,.0004,coat=.5); P_=stuff('cp',(.62,.30,.25),.36,0,.05,14,.08,None,.0004,coat=.4)
    def ell(c,s,m,rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=40,ring_count=24); o=bpy.context.object; o.matrix_world=M@T(*c)@Euler([math.radians(a) for a in rot]).to_matrix().to_4x4()@Matrix.Diagonal((*s,1)); o.data.materials.append(m); o.data.polygons.foreach_set('use_smooth',[True]*len(o.data.polygons)); return o
    if not head:
        lathe([(0,0),(.050,0),(.052,.004),(.049,.009),(0,.010)],GREENP,M,48); ell((.012,.0,.052),(.040,.024,.026),W_); ell((.030,-.008,.060),(.018,.018,.018),K_); ell((-.005,-.012,.045),(.014,.014,.015),K_); ell((-.018,.004,.062),(.012,.018,.012),K_); ell((.014,0,.030),(.010,.008,.006),P_)
        for x,y in((-.016,-.013),(-.016,.013),(.040,-.013),(.040,.013)): tube([M@V((x,y,.044)),M@V((x,y,.024)),M@V((x,y,.010))],.0060,W_,12); tube([M@V((x,y,.0165)),M@V((x,y,.0095))],.0066,K_,12)
        tube([M@V(p) for p in((.050,0,.064),(.058,.004,.056),(.060,.005,.036))],.0016,W_,8); ell((.060,.005,.033),(.0035,.0035,.006),K_); tube([M@V((-.024,0,.066)),M@V((-.030,0,.076))],.0035,STEEL,10)
    else:
        ell((-.036,0,.088),(.021,.019,.020),W_); ell((-.052,0,.081),(.013,.0145,.011),P_); ell((-.033,-.012,.095),(.012,.009,.012),K_); [ell((-.0635,y,.083),(.002,.0028,.0022),K_) for y in(-.006,.006)]
        for y in(-1,1): ell((-.030,y*.024,.097),(.005,.013,.007),K_ if y<0 else W_,(y*-18,0,0)); tube([M@V((-.030,y*.009,.105)),M@V((-.031,y*.015,.112)),M@V((-.032,y*.016,.119))],lambda t:.0030*(1-t*.8),IVORY,10); ell((-.050,y*.010,.095),(.0035,.0032,.0042),K_); ell((-.0525,y*.0095,.0963),(.0011,.0011,.0011),CARD)
if MODE!='head': cow(False)
if MODE in('json',): 
    G=lambda p: [round(q,5) for q in eye(p)]; n1,n2=16,4; J={'pages':[[[G(leaf_(s,t/n1,1-h/n2,.0006)) for t in range(n1+1)] for h in range(n2+1)] for s in(-1,1)],'spine':G(BC),'bu':[0,*[round(a,5) for a in (BU.y*c_-BU.z*s_,BU.y*s_+BU.z*c_)]],'bn':[0,*[round(a,5) for a in (BN.y*c_-BN.z*s_,BN.y*s_+BN.z*c_)]],'pw':PW,'ph':PH}
    f=lambda x0,x1,z0,z1,d: [G(FR@V(p)) for p in((x0,d,z1),(x1,d,z1),(x1,d,z0),(x0,d,z0))]
    J['dial']=f(-RW+.012,RW-.012,.010,RH-.016,-.0158); J['bars']=[f(x-bw/2,x+bw/2,-.036,-.006,-.0245) for x,_ in BARS]; J['keys']=[f(x-w_/2,x+w_/2,-.092,-.050,-.0265) for x,_,w_ in KEYS]; J['knobs']=[f(c[0]-.0275,c[0]+.0275,c[2]-.0275,c[2]+.0275,c[1]-.0245) for c in KN]
    J['neck']=G((T(.245,.955,-.281)@R_(-26,'Z')@Matrix.Scale(.92,4))@V((-.028,0,.074))); json.dump(J,open(OUT,'w')); sys.exit()
if MODE=='head':
    for o in list(bpy.data.objects):
        if o.type=='MESH': o.visible_camera=False
    cow(True)
else: cow(True) if False else None
# ---------- the mirror, a chain with a small brass bell, the map lamp's stalk
box(-.115,.115,-.010,.012,-.034,.034,PLAST,bev=.012,mw=T(.30,.80,.300)@R_(12,'X')@R_(9,'Z')); box(-.106,.106,-.0115,-.010,-.027,.027,CHROME,bev=.006,mw=T(.30,.80,.300)@R_(12,'X')@R_(9,'Z')); rod((.30,.81,.31),(.30,.80,.46),.007,PLAST)
tube([(-.60,.92,-.30),(-.61,.86,-.12),(-.57,.78,-.03),(-.50,.70,-.005)],.0045,BRUSH,14); LP=V((-.475,.685,-.018)); LD=(leaf_(1,.05,.48)-LP).normalized(); lm=Matrix.Translation(LP)@LD.to_track_quat('Z','Y').to_matrix().to_4x4(); lathe([(0,-.030),(.010,-.029),(.016,-.020),(.026,.010),(.030,.028),(.0285,.028),(.022,.004),(.0,-.004)],GREENP,lm,48); lathe([(0,.004),(.012,.006),(.013,.014),(0,.022)],glow('bulb',(1,.72,.38),26),lm,24)
# ---------- light
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sx.inputs[0]); rp=n.new('ShaderNodeValToRGB'); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-1; l.new(sx.outputs[2],mr.inputs[0]); l.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
if MODE!='flash':
    e[0].position=.40; e[0].color=(.05,.04,.03,1); e[1].position=1; e[1].color=(.05,.075,.12,1)
    for p,q in((.495,(.10,.075,.045,1)),(.505,(.62,.42,.22,1)),(.555,(.36,.33,.27,1)),(.62,(.085,.125,.17,1))): x=e.new(p); x.color=q
    bg.inputs[1].default_value=1.9; l_=bpy.data.lights.new('m','SPOT'); o=bpy.data.objects.new('m',l_); S.collection.objects.link(o); o.location=LP+LD*.030; o.rotation_euler=LD.to_track_quat('-Z','Y').to_euler(); l_.energy=4.2; l_.color=(1,.73,.42); l_.spot_size=math.radians(104); l_.spot_blend=.85; l_.shadow_soft_size=.012
    sd=V((-.75,.60,.14)).normalized(); l_=bpy.data.lights.new('s','SUN'); o=bpy.data.objects.new('s',l_); S.collection.objects.link(o); l_.energy=1.6; l_.color=(1,.62,.32); l_.angle=.05; o.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
    l_=bpy.data.lights.new('d','AREA'); o=bpy.data.objects.new('d',l_); S.collection.objects.link(o); o.location=FR@V((0,-.03,.05)); o.rotation_euler=(math.radians(90),0,math.pi); l_.energy=.10; l_.color=(1,.55,.18); l_.shape='RECTANGLE'; l_.size=.36; l_.size_y=.05
else:
    e[0].position=.49; e[0].color=(.02,.02,.025,1); e[1].position=.51; e[1].color=(.75,.85,1.,1); bg.inputs[1].default_value=1.; sd=V((.35,.90,.42)).normalized(); l_=bpy.data.lights.new('s','SUN'); o=bpy.data.objects.new('s',l_); S.collection.objects.link(o); l_.energy=5; l_.color=(.78,.87,1); l_.angle=.06; o.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print(MODE,round(time.time()-t0,1))

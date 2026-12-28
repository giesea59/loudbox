# the burial chamber: python3 tomb.py MODE spp width out   MODE: base (as the torches and the shaft of sun light it), alb (its colours; alpha: 1 stone .. metal), nor, dep, json
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4); fs=open('/home/user/lab/fg/forge.py').read(); st=open('/home/user/lab/st/storm.py').read()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=MODE=='base'; S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=5
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'
AS,TALL,FO,HOR,EY=2.4,1.34,1.2,.50,1.6
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,EY); cam.rotation_euler=(math.pi/2,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.shift_y=(HOR-.5)/AS; co_.clip_start=.05; co_.clip_end=100
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2
def at(u,v,y): return V((u*y/FO,y,EY-(v-HOR)*y/FO))
exec(fs[fs.index("def mat(n):"):fs.index("WORK=stuff(")]); exec(st[st.index("def noise_col("):st.index("GALV=")])
IMG={}
def img(p,raw):
    if p not in IMG: IMG[p]=bpy.data.images.load(p,check_existing=True)
    IMG[p].colorspace_settings.name='Non-Color' if raw else 'sRGB'; return IMG[p]
def carved(n_,name,col=((.17,.115,.066),(.33,.235,.140),(.47,.355,.225)),dist=.02,wear=.5,sc=2.5):   # sandstone with a carving and what is left of its paint
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.86; b.inputs['Specular IOR Level'].default_value=.18; tc=n.new('ShaderNodeTexCoord'); uv=n.new('ShaderNodeUVMap')
    def nz(sc,det=9,ro=.62,st=(1,1,1)): mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=st; l.new(tc.outputs['Object'],mp.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; l.new(mp.outputs[0],q.inputs[0]); return q.outputs[0]
    a=nz(sc); rp=n.new('ShaderNodeValToRGB'); l.new(a,rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.30; e[0].color=(*col[0],1); e[1].position=.72; e[1].color=(*col[2],1); x=e.new(.5); x.color=(*col[1],1); c=rp.outputs[0]; g=nz(28,6,.7); h=None
    if name:
        ti=n.new('ShaderNodeTexImage'); ti.image=img(f'r/{name}-c.png',False); l.new(uv.outputs[0],ti.inputs[0]); w=nz(5.5,10,.72); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=wear-.06; mr.inputs['From Max'].default_value=wear+.10; mr.inputs['To Min'].default_value=.92; mr.inputs['To Max'].default_value=.12; l.new(w,mr.inputs[0]); mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(ti.outputs[1],mu.inputs[0]); l.new(mr.outputs[0],mu.inputs[1]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(mu.outputs[0],mx.inputs[0]); l.new(c,mx.inputs[6]); l.new(ti.outputs[0],mx.inputs[7]); c=mx.outputs[2]
        hi=n.new('ShaderNodeTexImage'); hi.image=img(f'r/{name}-h.png',True); l.new(uv.outputs[0],hi.inputs[0]); h=hi.outputs[0]
    l.new(c,b.inputs['Base Color']); b1=n.new('ShaderNodeBump'); b1.inputs['Strength'].default_value=.55; b1.inputs['Distance'].default_value=.012; ad=n.new('ShaderNodeMath'); ad.operation='MULTIPLY_ADD'; l.new(a,ad.inputs[0]); ad.inputs[1].default_value=1.4; l.new(g,ad.inputs[2]); l.new(ad.outputs[0],b1.inputs['Height']); o=b1.outputs[0]
    if h: b2=n.new('ShaderNodeBump'); b2.inputs['Strength'].default_value=1.; b2.inputs['Distance'].default_value=dist; l.new(h,b2.inputs['Height']); l.new(o,b2.inputs['Normal']); o=b2.outputs[0]
    l.new(o,b.inputs['Normal']); return m
WALL=carved('wall','wall',dist=.030); SHAFT=carved('shaft','shaft',dist=.030,wear=.60); LINT=carved('lint','lintel',dist=.05,wear=.62); STONE=carved('stone',None); PALE=carved('pale',None,((.24,.175,.105),(.40,.30,.19),(.54,.43,.285))); DARK=carved('dark',None,((.02,.014,.009),(.035,.025,.016),(.05,.036,.024)))
GOLD=stuff('gold',(.92,.56,.17),.27,1.,.16,14,.16,(1.,.66,.24),.0025); GOLD2=stuff('gold2',(.74,.44,.14),.46,.85,.30,22,.25,(.92,.60,.24),.003); LEAF=stuff('leaf',(.80,.50,.18),.52,.62,.22,9,.14,(.95,.66,.28),.002); BRONZE=stuff('bronze',(.82,.52,.24),.20,1.,.03,3,.06,(.85,.55,.27),.001); LAPIS=stuff('lapis',(.018,.050,.22),.30,0,.25,16,.6,(.06,.12,.42),.002,coat=.5); CARN=stuff('carn',(.36,.042,.016),.30,0,.25,16,.5,(.55,.09,.03),.002,coat=.5); TURQ=stuff('turq',(.030,.24,.215),.34,0,.25,16,.5,(.07,.40,.34),.002,coat=.4); ALAB=stuff('alab',(.62,.52,.38),.35,0,.15,9,.22,None,.002,coat=.2); CLAY=stuff('clay',(.30,.13,.065),.75,0,.4,12,.4,None,.003); EBON=stuff('ebon',(.022,.016,.013),.35,0,.3,20,.4,None,.002,coat=.3)
SAND=noise_col('sand',[(.24,.165,.090),(.40,.285,.165),(.52,.39,.24)],3.,det=14,ro=.7,rough=.95,bump=.7,bd=.02)
def quad(p,m,uv=((0,0),(1,0),(1,1),(0,1))): o=mesh('q',p,[(0,1,2,3)],m); u=o.data.uv_layers.new(name='u'); [setattr(u.data[i],'uv',uv[i]) for i in range(4)]; return o
def ubox(x0,x1,y0,y1,z0,z1,m,s=2.4,bev=.012,mw=None):   # a block; its front carries the carving, s metres to a picture
    mw=mw or Matrix(); o=mesh('b',boxm((x1-x0)/2,(y1-y0)/2,(z1-z0)/2),BF,m,bev=bev,seg=2,mw=mw@Matrix.Translation(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2))); u=o.data.uv_layers.new(name='u')
    for p in o.data.polygons:
        for i in p.loop_indices: c=o.data.vertices[o.data.loops[i].vertex_index].co; a=c.x+(x0+x1)/2 if abs(p.normal.y)>.5 or abs(p.normal.z)>.5 else c.y+(y0+y1)/2; u.data[i].uv=(a/s,(c.z+(z0+z1)/2)/s)
    return o
Y0=5.; COLS=[-.4725,-.1575,.1575,.4725]; ROWS=[.190,.355,.520]; BW,BH=.300,.150
xs=lambda u,y=Y0: u*y/FO
zs=lambda v,y=Y0: EY-(v-HOR)*y/FO
def J_():
    q=lambda x0,x1,y,z0,z1: [[round(a,5) for a in p] for p in((x0,y,z1-EY),(x1,y,z1-EY),(x1,y,z0-EY),(x0,y,z0-EY))]
    b=[q(xs(u-BW/2),xs(u+BW/2),Y0,zs(v+BH/2),zs(v-BH/2)) for v in ROWS for u in COLS]; J={'blocks':b,'lip':q(-2.46,2.46,RY,RZ0+.02,RZ1-.02),'tools':q(xs(-.63),xs(.63),Y0-.146,zs(.0915),zs(.039)),'plate':q(-PW,PW,AY-.035,AZ-.262,AZ-.092),'keys':q(-PW,PW,AY-.036,AZ-.371,AZ-.287),'ob':[OX,OY,OB0-EY,OB1-EY],'mir':[MX,MY,MZ-EY],'fl':[[f.x,f.y,f.z-EY] for f in FL]}; json.dump(J,open(OUT,'w'))
AY,AZ,PW=2.30,1.045,.90; RY,RZ0,RZ1=4.55,zs(.716,4.55),zs(.662,4.55); OX,OY,OB0,OB1=2.42,4.0,.86,2.12; MX,MY,MZ=-2.24,3.55,1.46; FL=[V((-2.86,4.62,2.86)),V((2.86,4.62,2.86))]
if MODE=='json': J_(); sys.exit()
# ---------- the wall with the twelve openings
L0,L1=xs(-.660),xs(.660)
for i in range(5): u=COLS[0]-BW/2-.0200 if i==0 else COLS[4-1]+BW/2+.0200 if i==4 else (COLS[i-1]+COLS[i])/2; w_=.0200 if i in(0,4) else (COLS[1]-COLS[0]-BW)/2; ubox(xs(u-w_),xs(u+w_),Y0-.02,Y0+.5,zs(.62),zs(.09),PALE,bev=.010)
for i in range(4): v=ROWS[0]-BH/2-.012 if i==0 else ROWS[2]+BH/2+.012 if i==3 else (ROWS[i-1]+ROWS[i])/2; h=.012 if i in(0,3) else (ROWS[1]-ROWS[0]-BH)/2; ubox(L0,L1,Y0-.024,Y0+.5,zs(v+h),zs(v-h),PALE,bev=.010)
quad([(L0,Y0+.46,zs(.62)),(L1,Y0+.46,zs(.62)),(L1,Y0+.46,zs(.09)),(L0,Y0+.46,zs(.09))],DARK)
ubox(L0,L1,Y0-.05,Y0+.5,1.0,zs(.6070),STONE)
TB=[(-.50,LAPIS),(-.25,CARN),(0.,TURQ),(.25,LAPIS),(.50,CARN)]   # the beam with the five plaques
ubox(L0-.05,L1+.05,Y0-.10,Y0+.5,zs(.107),zs(.022),PALE)
for u,m in TB: box(xs(u-.115),xs(u+.115),Y0-.135,Y0-.09,zs(.0965,Y0),zs(.034,Y0),GOLD,bev=.010); box(xs(u-.107),xs(u+.107),Y0-.142,Y0-.10,zs(.0895,Y0),zs(.041,Y0),m,bev=.006)
z0,z1=zs(.020),zs(-.150); quad([(-1.55,Y0-.06,z0),(1.55,Y0-.06,z0),(1.55,Y0-.06,z1),(-1.55,Y0-.06,z1)],LINT); ubox(L0-.05,L1+.05,Y0-.05,Y0+.5,z0,z1+.05,STONE); ubox(-6,6,Y0-.12,Y0+.5,z1+.02,z1+.30,PALE)
ro=lambda m,uv: quad(m,WALL,uv)
for s in(-1,1): 
    a,b=sorted((s*abs(L1),s*6.2)); ro([(a,Y0+.02,1.0),(b,Y0+.02,1.0),(b,Y0+.02,4.6),(a,Y0+.02,4.6)],((a/3.2,0),(b/3.2,0),(b/3.2,1.12),(a/3.2,1.12)))
    x=s*4.9; p=[(x,-1,0),(x,Y0+.1,0),(x,Y0+.1,4.6),(x,-1,4.6)]; ro(p if s<0 else [p[1],p[0],p[3],p[2]],((0,0),(1.9,0),(1.9,1.4),(0,1.4)))
box(-7,-2.1,-2,6,4.45,4.9,STONE,bev=0); box(-.9,7,-2,6,4.45,4.9,STONE,bev=0); box(-2.1,-.9,-2,2.3,4.45,4.9,STONE,bev=.03); box(-2.1,-.9,3.4,6,4.45,4.9,STONE,bev=.03)
# ---------- the columns
def column(x,y,rad,z0,z1):
    n_=72; H=z1-z0; pr=[(rad*1.32,0),(rad*1.36,.05),(rad*1.32,.12),(rad*1.02,.14)]; o=lathe([(0,0)]+pr+[(0,.14)],PALE,Matrix.Translation((x,y,z0)),48); ps=[(rad*.93,.14),(rad*1.02,.32),(rad*1.04,.8),(rad*1.0,H*.55),(rad*.90,H*.79)]
    k=len(ps); vs=[(p[0]*math.cos(a),p[0]*math.sin(a),p[1]) for p in ps for a in [i*2*math.pi/n_ for i in range(n_+1)]]; f=[(j*(n_+1)+i,j*(n_+1)+i+1,(j+1)*(n_+1)+i+1,(j+1)*(n_+1)+i) for j in range(k-1) for i in range(n_)]; o=mesh('s',vs,f,SHAFT,smooth=True,mw=Matrix.Translation((x,y,z0))); u=o.data.uv_layers.new(name='u')
    for l_ in o.data.loops: i=l_.vertex_index%(n_+1); j=l_.vertex_index//(n_+1); u.data[l_.index].uv=(i/n_,(ps[j][1]-.14)/(H*.79-.14))
    for q in range(5): lathe([(rad*.90,H*.79+q*.035),(rad*.955,H*.79+q*.035+.017),(rad*.90,H*.79+q*.035+.034)],[LAPIS,GOLD2,CARN,GOLD2,TURQ][q],Matrix.Translation((x,y,z0)),48)
    c=[(rad*(.92+.62*t**2.4),H*.84+H*.13*t) for t in np.linspace(0,1,12)]; lathe(c+[(rad*1.60,H*.975),(0,H*.975)],PALE,Matrix.Translation((x,y,z0)),48); box(x-rad*1.2,x+rad*1.2,y-rad*1.2,y+rad*1.2,z0+H*.975,z1+.1,PALE)
    for i in range(16): a=i/16*2*math.pi; q=[(rad*(.94+.62*t**2.4)+.012,H*.845+H*.118*t,.16*rad*math.sin(math.pi*min(1,t*1.02))**.7*2.1) for t in np.linspace(0.02,1,10)]; M=Matrix.Translation((x,y,z0))@Matrix.Rotation(a,4,'Z'); mesh('lf',[(p[0],-p[2],p[1]) for p in q]+[(p[0],p[2],p[1]) for p in q],[(j,j+1,j+11,j+10) for j in range(9)],[TURQ,CARN][i%2],smooth=True,mw=M)
for s in(-1,1): column(s*3.28,4.35,.30,1.0,4.42)
# ---------- the steps, the floor
for i,(y,z) in enumerate(((RY,1.0),(4.22,.80),(3.88,.60),(3.54,.40))): ubox(-6,6,y,Y0+.3,-.1 if i==3 else z-.24,z,PALE if i else STONE,bev=.02)
box(-2.52,2.52,RY-.028,RY+.02,RZ0-.004,RZ1+.004,GOLD2,bev=.008); box(-2.49,2.49,RY-.034,RY+.02,RZ0+.012,RZ1-.012,LAPIS,bev=.004)
for i in range(9):
    for j in range(8): x0=-5+i*1.15+(j%2)*.5; box(x0+.01,x0+1.14,-1+j*.68,-.34+j*.68,-.2,rg.uniform(-.012,.006),STONE,bev=.014)
def dune(x,y,a,b,h,n=60): g=np.linspace(-1,1,n); vs=[(x+a*i,y+b*j,h*max(0,1-(i*i+j*j))**1.6*(1+.18*math.sin(i*9+j*5))-.004) for j in g for i in g]; return vs,[(j*n+i,j*n+i+1,(j+1)*n+i+1,(j+1)*n+i) for j in range(n-1) for i in range(n-1)]
for q,z in (((-4.1,3.2,1.5,1.3,.62),0),((4.2,2.9,1.5,1.4,.52),0),((-1.75,3.0,.9,.8,.22),0),((-3.9,4.5,1.2,.7,.35),1.0),((4.1,4.5,1.0,.7,.30),1.0),((1.9,3.1,.8,.7,.16),0)): vs,f=dune(*q); mesh('d',[(a,b,c+z) for a,b,c in vs],f,SAND,smooth=True)
# ---------- the altar: a chest of stone and gold
ubox(-1.16,1.16,AY,AY+.62,0,AZ-.05,PALE,bev=.02); box(-1.24,1.24,AY-.07,AY+.70,AZ-.045,AZ,LEAF,bev=.012); box(-1.20,1.20,AY-.045,AY+.66,AZ-.075,AZ-.045,LAPIS,bev=.006)
box(-PW-.045,PW+.045,AY-.030,AY+.02,AZ-.276,AZ-.080,GOLD,bev=.014); box(-PW-.012,PW+.012,AY-.034,AY,AZ-.262,AZ-.094,EBON,bev=.004)
for i,m in ((-1,CARN),(0,LAPIS),(1,TURQ)): x=i*.62; box(x-.312,x+.312,AY-.030,AY+.02,AZ-.382,AZ-.280,GOLD,bev=.010); box(x-.300,x+.300,AY-.036,AY,AZ-.371,AZ-.291,m,bev=.005)
for s in(-1,1):
    for i in range(7): lathe([(0,0),(.020,.006),(.026,.016),(.020,.026),(0,.03)],[CARN,TURQ,LAPIS][i%3],Matrix.Translation((s*1.055,AY-.012,AZ-.105-i*.044))@Matrix.Rotation(math.pi/2,4,'X'),20)
    box(s*1.055-.045,s*1.055+.045,AY-.012,AY+.01,AZ-.42,AZ-.08,LEAF,bev=.008)
# ---------- the bronze mirror, turned to the light
def disc(c,rad,nrm,m,rim): q=V(nrm).normalized().to_track_quat('Z','Y').to_matrix().to_4x4(); M=Matrix.Translation(c)@q; lathe([(0,.014),(rad*.93,.010),(rad*.95,.0),(0,-.01)],m,M,96); lathe([(rad*.93,-.02),(rad*.93,.022),(rad*.985,.034),(rad*1.03,.012),(rad*1.0,-.022)],rim,M,96)
disc((MX,MY,MZ),.35,(.52,-.62,.30),BRONZE,GOLD); rod((MX,MY+.10,.0),(MX,MY+.06,MZ-.31),.032,EBON); lathe([(0,0),(.26,0),(.27,.03),(.20,.055),(.08,.09),(.045,.16),(.05,.2)],GOLD,Matrix.Translation((MX,MY+.10,0)),40); lathe([(.0,0),(.05,.02),(.062,.05),(.05,.08),(0,.1)],LAPIS,Matrix.Translation((MX,MY+.07,MZ-.42)),24)
# ---------- the obelisk that measures the sound
b,tp=.215,.135; z0,z1=.40,OB1+.10; vs=[(OX+sx*b,OY+sy*b,z0+.16) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]+[(OX+sx*tp,OY+sy*tp,z1) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))]; mesh('o',vs,[(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],EBON,bev=.008); mesh('py',vs[4:]+[(OX,OY,z1+.30)],[(0,1,4),(1,2,4),(2,3,4),(3,0,4)],GOLD,bev=.004); box(OX-.30,OX+.30,OY-.30,OY+.30,z0,z0+.16,GOLD2,bev=.02)
for i in range(11): z=OB0+(OB1-OB0)*i/10; w_=.060 if i%5 else .100; k=(z-z0-.16)/(z1-z0-.16); yf=OY-(b+(tp-b)*k)-.004; box(OX-w_,OX+w_,yf-.004,yf+.006,z-.008,z+.008,GOLD,bev=.002)
# ---------- the torches: iron baskets on the wall
for f in FL: s=1 if f.x>0 else -1; lathe([(.015,-.42),(.03,-.40),(.034,-.2),(.05,-.16),(.115,-.05),(.125,.0),(.105,-.02),(.0,-.06)],GOLD2,Matrix.Translation(f+V((0,0,-.02))),28); rod(f+V((0,0,-.34)),f+V((0,.42,-.52)),.02,EBON); lathe([(0,0),(.09,.01),(.09,.03),(0,.04)],GOLD2,Matrix.Translation(f+V((0,.40,-.52)))@Matrix.Rotation(math.pi/2,4,'X'),24)
# ---------- what was laid beside him: jars, vases, chests, bowls of gold
def jar(x,y,z,h,m,lid,cap=1):   # a canopic jar
    p=[(0,0),(.20,0),(.22,.02),(.30,.35),(.32,.62),(.27,.84),(.19,.92),(.20,.95),(0,.95)]; lathe([(a*h,b_*h) for a,b_ in p],m,Matrix.Translation((x,y,z)),40); lathe([(.20*h,.95*h),(.225*h,1.0*h),(.21*h,1.10*h),(.15*h,1.22*h),(.05*h,1.29*h),(0,1.30*h)],lid,Matrix.Translation((x,y,z)),36); lathe([(.302*h,.36*h),(.315*h,.365*h),(.322*h,.42*h),(.312*h,.425*h)],GOLD,Matrix.Translation((x,y,z)),40)
def vase(x,y,z,h,m): lathe([(a*h,b_*h) for a,b_ in((0,0),(.13,0),(.14,.03),(.09,.07),(.22,.28),(.27,.48),(.21,.68),(.10,.80),(.09,.90),(.16,1.),(.145,1.),(.075,.9),(0,.86))],m,Matrix.Translation((x,y,z)),44); lathe([(.262*h,.42*h),(.275*h,.46*h),(.272*h,.52*h),(.255*h,.54*h)],LAPIS,Matrix.Translation((x,y,z)),44)
for x,y,z,h,m,l_ in((-3.62,3.55,.12,.46,ALAB,GOLD),(-3.12,3.30,.03,.42,ALAB,LAPIS),(-3.30,2.95,.02,.36,ALAB,GOLD),(-2.86,3.62,.0,.38,ALAB,EBON),(3.55,3.30,.10,.46,ALAB,LAPIS),(3.95,3.55,.18,.42,ALAB,GOLD),(3.30,2.98,.02,.36,ALAB,GOLD)): jar(x,y,z,h,m,l_)
for x,y,z,h,m in((-4.05,3.05,.28,.72,GOLD),(-3.75,2.70,.05,.50,CLAY),(3.75,2.80,.04,.62,GOLD),(4.25,3.2,.28,.80,CLAY),(-1.55,3.10,.10,.42,GOLD),(1.62,3.18,.08,.46,ALAB),(2.05,2.95,.03,.34,GOLD),(-4.35,4.45,1.05,.62,GOLD),(4.35,4.45,1.05,.62,GOLD),(3.95,4.62,1.0,.46,CLAY),(-3.95,4.62,1.02,.42,CLAY)): vase(x,y,z,h,m)
def chest(x,y,z,w_,d,h,turn): M=Matrix.Translation((x,y,z))@Matrix.Rotation(turn,4,'Z'); box(-w_/2,w_/2,-d/2,d/2,0,h,GOLD2,bev=.012,mw=M); [box(a-.018,a+.018,-d/2-.012,d/2+.012,-.004,h+.012,LAPIS if k%2 else GOLD,bev=.004,mw=M) for k,a in enumerate(np.linspace(-w_/2+.03,w_/2-.03,5))]; o=mesh('lid',[(xx,d/2*math.cos(a),h+.02+d*.30*math.sin(a)) for xx in(-w_/2-.01,w_/2+.01) for a in np.linspace(0,math.pi,17)],[(i,i+1,i+18,i+17) for i in range(16)]+[tuple(range(17)),tuple(range(33,16,-1))],GOLD,smooth=False,mw=M)
chest(3.0,2.62,.0,.78,.46,.36,-.35); chest(-2.75,2.55,.0,.70,.42,.32,.42)
def coins(x,y,z,n_,rr):
    for i in range(n_): a,d=rg.uniform(0,6.28),rr*abs(rg.normal(0,.5)); M=Matrix.Translation((x+d*math.cos(a),y+d*math.sin(a),z+max(0,.10-d*.22)*rg.uniform(.2,1)+.006))@Matrix.Rotation(rg.uniform(-.5,.5),4,'X')@Matrix.Rotation(rg.uniform(-.5,.5),4,'Y'); lathe([(0,-.003),(.030,-.003),(.030,.003),(0,.003)],GOLD,M,14,False)
coins(3.35,2.35,.0,120,.42); coins(-2.35,2.30,.0,110,.40); coins(-3.35,2.55,.0,60,.3)
# ---------- light: two torches, and the sun through a hole in the roof upon the mirror
if MODE=='base':
    w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.16,.30,1); w.node_tree.nodes['Background'].inputs[1].default_value=.10
    for f in FL: l_=bpy.data.lights.new('t','POINT'); o=bpy.data.objects.new('t',l_); S.collection.objects.link(o); o.location=f+V((0,-.02,.20)); l_.energy=66; l_.color=(1,.50,.17); l_.shadow_soft_size=.09
    H=V((-1.5,2.85,4.7)); T=V((MX,MY,MZ)); l_=bpy.data.lights.new('s','SPOT'); o=bpy.data.objects.new('s',l_); S.collection.objects.link(o); d=(T-H).normalized(); o.location=T-d*9; o.rotation_euler=d.to_track_quat('-Z','Y').to_euler(); l_.energy=15000; l_.color=(1,.90,.74); l_.spot_size=math.radians(8.2); l_.spot_blend=.25; l_.shadow_soft_size=.05
    l_=bpy.data.lights.new('f','AREA'); o=bpy.data.objects.new('f',l_); S.collection.objects.link(o); o.location=(0,.6,4.1); o.rotation_euler=(math.radians(38),0,0); l_.energy=85; l_.color=(1,.70,.44); l_.size=3.2
else:
    S.world=bpy.data.worlds.new('w'); S.world.use_nodes=True; S.world.node_tree.nodes['Background'].inputs[1].default_value=0
    for m in list(bpy.data.materials):
        n,l=m.node_tree.nodes,m.node_tree.links; b=n.get('Principled BSDF')
        if not b: continue
        em=n.new('ShaderNodeEmission')
        if MODE=='alb': 
            i=b.inputs['Base Color']; (l.new(i.links[0].from_socket,em.inputs[0]) if i.links else em.inputs[0].__setattr__('default_value',i.default_value))
        elif MODE=='met': k=b.inputs['Metallic'].default_value; q=b.inputs['Coat Weight'].default_value; em.inputs[0].default_value=(k,max(k,q),0,1)
        elif MODE=='nor': s_=b.inputs['Normal'].links[0].from_socket if b.inputs['Normal'].links else n.new('ShaderNodeNewGeometry').outputs['Normal']; k=n.new('ShaderNodeVectorMath'); k.operation='MULTIPLY_ADD'; k.inputs[1].default_value=(.5,-.5,.5); k.inputs[2].default_value=(.5,.5,.5); l.new(s_,k.inputs[0]); l.new(k.outputs[0],em.inputs[0])
        elif MODE=='dep': g=n.new('ShaderNodeNewGeometry'); k=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],k.inputs[0]); l.new(k.outputs[1],em.inputs[0])
        l.new(em.outputs[0],n['Material Output'].inputs[0])
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print(MODE,round(time.time()-t0,1))

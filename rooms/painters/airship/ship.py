# the ship's rail and its brass: python3 ship.py MODE spp width out   MODE: rail, wheel, lev0 ... lev10
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.sample_clamp_indirect=6
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'; S.render.film_transparent=True
FO=1.30; PITCH=math.radians(17); TALL=1.34; AS=2.4   # lens; how far you look down; the picture's height and breadth in window heights
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.rotation_euler=(math.pi/2-PITCH,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.clip_start=.02
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2
c,s_=math.cos(PITCH),math.sin(PITCH)
def eye(p): x,y,z=p; return (x, y*c-z*s_, y*s_+z*c)     # seen from the eye: right, away, up
def pic(p): x,y,z=eye(p); return (FO*x/y,.5-FO*z/y)
def ray(u,v,plane):  # the place on a plane (point, normal) that is seen at u,v
    d=V((u/FO,1,(.5-v)/FO)); w=V((d.x,d.y*c+d.z*s_,-d.y*s_+d.z*c)); p,n=plane; return w*(V(p).dot(V(n))/w.dot(V(n)))
def mat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
def stuff(n_,col,ro=.6,metal=0.,bump=.4,sc=40.,mott=.5,col2=None,dist=.004,coat=0,rust=0):
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Roughness'].default_value=ro; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; tc=n.new('ShaderNodeTexCoord'); oi=n.new('ShaderNodeObjectInfo')
    ad=n.new('ShaderNodeVectorMath'); l.new(tc.outputs['Object'],ad.inputs[0]); sc_=n.new('ShaderNodeVectorMath'); sc_.operation='SCALE'; sc_.inputs[0].default_value=(7,3,5); l.new(oi.outputs['Random'],sc_.inputs['Scale']); l.new(sc_.outputs[0],ad.inputs[1])
    a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=sc; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.62; l.new(ad.outputs[0],a.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc*.18; q.inputs['Detail'].default_value=7; l.new(ad.outputs[0],q.inputs[0])
    rp=n.new('ShaderNodeValToRGB'); rp.color_ramp.elements[0].position=.36; rp.color_ramp.elements[1].position=.66; rp.color_ramp.elements[0].color=(*[x*(1-mott) for x in col],1); rp.color_ramp.elements[1].color=(*(col2 or [min(1,x*(1+mott)) for x in col]),1); l.new(q.outputs[0],rp.inputs[0]); l.new(rp.outputs[0],b.inputs['Base Color'])
    rr=n.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value=.3; rr.inputs['From Max'].default_value=.7; rr.inputs['To Min'].default_value=max(.05,ro-.16); rr.inputs['To Max'].default_value=min(1,ro+.16); l.new(a.outputs[0],rr.inputs[0]); l.new(rr.outputs[0],b.inputs['Roughness'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=dist; l.new(a.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def glow(n_,col,e): m,n,l=mat(n_); n.clear(); o=n.new('ShaderNodeOutputMaterial'); q=n.new('ShaderNodeEmission'); q.inputs[0].default_value=(*col,1); q.inputs[1].default_value=e; l.new(q.outputs[0],o.inputs[0]); return m
def mesh(n_,vs,fs,m,smooth=False,bev=0,seg=2,mw=None):
    me=bpy.data.meshes.new(n_); me.from_pydata([tuple(v) for v in vs],[],fs); me.validate(); o=bpy.data.objects.new(n_,me); S.collection.objects.link(o); me.materials.append(m)
    if mw is not None: o.matrix_world=mw
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=seg; b.limit_method='ANGLE'; b.harden_normals=True
    if smooth or bev: me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return o
BF=[(0,3,2,1),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)]
def boxm(a,b,cc): return [(-a,-b,-cc),(a,-b,-cc),(a,b,-cc),(-a,b,-cc),(-a,-b,cc),(a,-b,cc),(a,b,cc),(-a,b,cc)]
def box(x0,x1,y0,y1,z0,z1,m,bev=.006,seg=2,mw=None): mw=mw or Matrix(); return mesh('b',boxm((x1-x0)/2,(y1-y0)/2,(z1-z0)/2),BF,m,bev=bev,seg=seg,mw=mw@Matrix.Translation(((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)))
def lathe(prof,m,mw,n_=40,smooth=True):
    k=len(prof); vs=[(p[0]*math.cos(a),p[0]*math.sin(a),p[1]) for p in prof for a in [i*2*math.pi/n_ for i in range(n_)]]; fs=[(j*n_+i,j*n_+(i+1)%n_,(j+1)*n_+(i+1)%n_,(j+1)*n_+i) for j in range(k-1) for i in range(n_)]; o=mesh('l',vs,fs,m,smooth=smooth,mw=mw); return o
def rod(a,b,rad,m,n_=16): a,b=V(a),V(b); d=b-a; q=d.to_track_quat('Z','Y').to_matrix().to_4x4(); return lathe([(0,0),(rad,0),(rad,d.length),(0,d.length)],m,Matrix.Translation(a)@q,n_)
def loft(secs,m,closed=True,bev=0,mw=None,smooth=True):   # rings of the same number of places joined to a skin
    n_=len(secs[0]); vs=[p for q in secs for p in q]; fs=[(j*n_+i,j*n_+(i+1)%n_,(j+1)*n_+(i+1)%n_,(j+1)*n_+i) for j in range(len(secs)-1) for i in range(n_)]
    if closed: fs+= [tuple(range(n_-1,-1,-1)),tuple(range((len(secs)-1)*n_,len(secs)*n_))]
    return mesh('f',vs,fs,m,smooth=smooth,bev=bev,mw=mw)
WORK=stuff('work',(.105,.098,.094),.42,.80,.9,17,.42,(.20,.165,.13),.006); IRON=stuff('iron',(.115,.105,.098),.46,.75,.55,46,.45,(.21,.165,.125),.0035); IRON2=stuff('iron2',(.17,.16,.155),.38,.85,.45,30,.35,None,.003); STEEL=stuff('steel',(.42,.40,.38),.27,1.,.25,36,.25,None,.0015); BRICK=stuff('brick',(.060,.042,.034),.9,0,.9,26,.6,(.115,.075,.055),.008); STONE=stuff('stone',(.17,.155,.14),.8,0,.9,18,.5,None,.012); WOOD=stuff('wood',(.17,.090,.042),.62,0,.5,24,.55,None,.004); LEATH=stuff('leather',(.20,.085,.038),.58,0,.7,50,.5,None,.003); BRASS=stuff('brass',(.52,.30,.10),.30,1.,.3,40,.3,None,.0015); SOOT=stuff('soot',(.040,.036,.034),.9,0,.8,22,.5,None,.01)
LC=(-math.sin(math.radians(35)),.9,.42)
WOOD=stuff('teak',(.26,.120,.050),.34,0,.25,10,.45,(.34,.17,.075),.002,coat=.55); DARK=stuff('dark',(.150,.076,.034),.36,0,.3,9,.6,(.23,.125,.06),.002,coat=.5); BRASS=stuff('brass',(.72,.46,.17),.24,1.,.18,30,.22,(.82,.56,.24),.0008); OLD=stuff('old',(.50,.31,.12),.36,1.,.3,22,.35,None,.001); IRON=stuff('iron',(.10,.10,.11),.45,.8,.4,40,.4,None,.001); ROPE=stuff('rope',(.42,.33,.21),.85,0,.8,120,.3,None,.002)
# the evening: a low sun ahead on the left, a warm horizon, a blue sky over it
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sx.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=-.6; l.new(sx.outputs[2],mr.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(mr.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
e[0].position=.1; e[0].color=(.34,.27,.26,1); e[1].position=1; e[1].color=(.07,.12,.28,1)
for p,q in((.34,(.62,.46,.38,1)),(.40,(1.2,.62,.30,1)),(.52,(.55,.42,.42,1)),(.70,(.20,.25,.42,1))): x=e.new(p); x.color=q
l.new(rp.outputs[0],n['Background'].inputs[0]); n['Background'].inputs[1].default_value=.80
sd=V((-.45,.86,.20)).normalized(); sl=bpy.data.lights.new('s','SUN'); so=bpy.data.objects.new('s',sl); S.collection.objects.link(so); sl.energy=4.2; sl.color=(1,.60,.32); sl.angle=.05; so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
al=bpy.data.lights.new('a','AREA'); ao=bpy.data.objects.new('a',al); S.collection.objects.link(ao); al.energy=9; al.size=1.6; al.color=(.75,.82,1); ao.location=(.3,-.7,1.2); ao.rotation_euler=(V((0,1,-.45))-V(ao.location)).to_track_quat('-Z','Y').to_euler()
J={'FO':FO}
def quad(name,cs): J[name]=[[round(q,5) for q in eye(p)] for p in cs]
# the console: a slanting board of dark wood behind the rail, edged in brass. Its plane faces you
PC=V(ray(0,.843,((0,.92,0),(0,1,0)))); TILT=math.radians(38); PU=V((0,math.sin(TILT),math.cos(TILT))); PN=V((0,-math.cos(TILT),math.sin(TILT)))
rotp=Matrix((( 1,0,0),(0,PU.y,PN.y),(0,PU.z,PN.z))).to_4x4()
def on(x,y,h=0): return PC+V((x,0,0))+PU*y+PN*h
def at(x,y,h=0): return Matrix.Translation(on(x,y,h))@rotp
def slab(x0,x1,y0,y1,h0,h1,m,bev=.003,seg=3): return box(x0,x1,y0,y1,h0,h1,m,bev,seg,mw=Matrix.Translation(PC)@rotp)
def disc(x,y,prof,m,n_=48): return lathe(prof,m,at(x,y),n_)
def screw(x,y,h=.004): disc(x,y,[(.0036,h),(.0032,h+.0014),(0,h+.0018)],BRASS,14)
if MODE=='rail':
    slab(-1.30,1.30,-.36,.115,-.05,0,DARK,.004)
    for k in range(-3,4): slab(k*.40-.001,k*.40+.001,-.36,.115,-.002,.0006,IRON,0)
    slab(-1.30,1.30,.108,.128,-.05,.010,BRASS,.004)            # a brass edge along the top
    # the cap rail over it: rounded teak
    prof=[(.030*math.cos(a)*1.2,.020*math.sin(a)) for a in np.linspace(0,2*math.pi,29)[:-1]]; loft([[on(x,.146+p[0]*.5,.0)+V((0,p[0]*.8,p[1])) for p in prof] for x in(-1.4,1.4)],WOOD)
    for x in(-1.02,-.51,.51,1.02): lathe([(.024,-.012),(.027,0),(.024,.012)],BRASS,Matrix.Translation(on(x,.146))@Matrix.Rotation(math.pi/2,4,'Y'),36)
    # the long plate with the song's name, its rod under it
    slab(-.36,.36,-.022,.072,0,.005,BRASS,.0025); [screw(x,y,.005) for x in(-.350,.350) for y in(-.013,.063)]
    slab(-.346,.346,-.010,.060,.0045,.0056,OLD,.001,1)
    for x in(-.350,.350): disc(x,-.044,[(.013,0),(.013,.004),(.007,.007),(.007,.024),(.009,.026),(.009,.034),(0,.036)],BRASS,28)
    rod(on(-.35,-.044,.026),on(.35,-.044,.026),.0042,BRASS,20)
    # three plates to press
    for x in(-.235,0,.235): slab(x-.098,x+.098,-.118,-.066,0,.006,BRASS,.0045,3); slab(x-.090,x+.090,-.112,-.072,.0055,.0066,OLD,.001,1)
    # a small gauge and coiled rope, only to look at
    disc(.86,.030,[(.050,0),(.050,.010),(.045,.014),(.041,.012),(.041,.008),(0,.008)],BRASS,56); disc(.86,.030,[(.041,.0085),(0,.0085)],stuff('dial',(.80,.76,.66),.5,0,.1,30,.12),40); slab(.859,.861,.030,.062,.0095,.0105,IRON,0)
    for a in range(-4,5): p=a*.52; slab(.86+.036*math.sin(p)-.0007,.86+.036*math.sin(p)+.0007,.030+.036*math.cos(p)-.003,.030+.036*math.cos(p)+.003,.009,.0095,IRON,0)
    for k in range(3): lathe([(.070-.013*k+.007*math.cos(a),.009+.007*math.sin(a)+.004*k) for a in np.linspace(0,2*math.pi,13)],ROPE,at(1.02,-.015),60)
    quad('plate',[on(-.335,.057,.006),on(.335,.057,.006),on(.335,-.007,.006),on(-.335,-.007,.006)]); quad('rod',[on(-.335,-.026,.026),on(.335,-.026,.026),on(.335,-.062,.026),on(-.335,-.062,.026)])
    quad('keys',[on(-.333,-.072,.007),on(.333,-.072,.007),on(.333,-.112,.007),on(-.333,-.112,.007)]); quad('lip',[on(-.66,.106,.001),on(.66,.106,.001),on(.66,.078,.001),on(-.66,.078,.001)])
    J['wheel']=[round(q,5) for q in pic(on(-.545,.0,.05))]; J['lever']=[round(q,5) for q in pic(on(.53,-.02,.02))]; json.dump(J,open('r/ship.json','w'))
if MODE[:3]=='whe':     # seen straight on, turned by the page
    M=at(-.56,-.005,.05)@Matrix.Rotation(-math.radians(5*int(MODE[5:])),4,'Z'); R0=.108
    lathe([(R0+.011*math.cos(a),.011*math.sin(a)) for a in np.linspace(0,2*math.pi,17)],WOOD,M,96); lathe([(R0-.006,.0112),(R0+.004,.0125),(R0+.006,.0112)],BRASS,M,96)
    lathe([(0,.030),(.012,.030),(.026,.020),(.030,.006),(.030,-.010),(0,-.010)],BRASS,M,48); lathe([(0,.036),(.008,.034),(.010,.028)],OLD,M,32)
    for k in range(8):
        a=k*math.pi/4; E=M@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(math.pi/2,4,'Y'); lathe([(.0065,.024),(.0075,.045),(.0055,.052),(.0085,.064),(.0060,.076),(.0062,R0-.006)],WOOD,E,20); lathe([(.0050,R0+.008),(.0085,R0+.016),(.0062,R0+.026),(.0090,R0+.040),(.0075,R0+.052),(0,R0+.056)],WOOD,E,20)
if MODE[:3]=='lev':
    k=int(MODE[3:]); X=.53
    disc(X,-.02,[(.094,0),(.094,.008),(.088,.012),(.030,.012),(.030,.022),(.024,.028),(0,.030)],BRASS,72); disc(X,-.02,[(.082,.0125),(.036,.0125)],OLD,72)
    for q in range(11): a=math.radians(-62+12.4*q); m_=at(X,-.02)@Matrix.Rotation(-a,4,'Z'); box(-.0011 if q%5 else -.002,.0011 if q%5 else .002,.066,.080,.012,.0138,IRON,0,1,mw=m_)
    a=math.radians(-62+124*k/10); m_=at(X,-.02,.020)@Matrix.Rotation(-a,4,'Z'); box(-.0060,.0060,-.012,.150,.004,.013,BRASS,.003,3,mw=m_); lathe([(0,-.020),(.010,-.018),(.0155,-.006),(.0165,.006),(.012,.018),(.007,.024),(.006,.030)][::-1],DARK,m_@Matrix.Translation((0,.168,.0085))@Matrix.Rotation(-math.pi/2,4,'X')@Matrix.Rotation(math.pi,4,'X'),32)
S.render.threads_mode='FIXED'; S.render.threads=4
bx={'whe':(-.96,-.34,.58,1.14),'lev':(.28,.84,.58,1.08)}.get(MODE[:3])
if bx: S.render.use_border=S.render.use_crop_to_border=True; S.render.border_min_x,S.render.border_max_x=[(q+AS/2)/AS for q in bx[:2]]; S.render.border_min_y,S.render.border_max_y=1-(bx[3]+.17)/TALL,1-(bx[2]+.17)/TALL
S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print(MODE,round(time.time()-t0,1))

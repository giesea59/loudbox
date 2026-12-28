# the desk: room.py room|screen|lamp spp width out     three pictures, each with one kind of light; the page adds them up
import bpy,bmesh,sys,math,random,time
import numpy as np
from mathutils import Vector as V
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(5); rg=np.random.default_rng(6)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=7; S.cycles.diffuse_bounces=4; S.cycles.sample_clamp_indirect=4; S.render.threads_mode='FIXED'; S.render.threads=4; S.view_settings.view_transform='Standard'
FO=1.566; VH=.52; DZ=-.17; SY=.60; SC=.05; SW,SH=.18,.135; WY=1.08    # lens; where the horizon lies; the desk's height under the eye; the screen: how far, how high, half its breadth and height; the wall
S.render.resolution_x=WID; TALL=1.36; S.render.resolution_y=round(WID*TALL/2.4/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.rotation_euler=(math.pi/2,0,0); cam.sensor_fit='HORIZONTAL'; cam.lens=FO/2.4*cam.sensor_width; cam.shift_y=(VH-.5)/2.4; cam.clip_start=.02; cam.dof.use_dof=True; cam.dof.focus_distance=.60; cam.dof.aperture_fstop=9.
def mat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
def plain(n_,c,ro=.5,metal=0,coat=0.,bump=0.,bs=300.,mottle=0.,spec=.5):
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*c,1); b.inputs['Roughness'].default_value=ro; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.08; b.inputs['Specular IOR Level'].default_value=spec; tc=n.new('ShaderNodeTexCoord')
    if bump: nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=bs; nz.inputs['Detail'].default_value=3; l.new(tc.outputs['Object'],nz.inputs[0]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.0006; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
    if mottle: nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=9; nz.inputs['Detail'].default_value=8; l.new(tc.outputs['Object'],nz.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; ra=n.new('ShaderNodeMapRange'); ra.inputs['From Min'].default_value=.35; ra.inputs['From Max'].default_value=.7; l.new(nz.outputs[0],ra.inputs[0]); l.new(ra.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=(*c,1); mx.inputs[7].default_value=(c[0]*(1-mottle*.6),c[1]*(1-mottle),c[2]*(1-mottle*1.4),1); l.new(mx.outputs[2],b.inputs['Base Color']); l.new(ra.outputs[0],b.inputs['Roughness']) if 0 else None
    return m
def glow(n_,c,e): m,n,l=mat(n_); n.clear(); o=n.new('ShaderNodeOutputMaterial'); q=n.new('ShaderNodeEmission'); q.inputs[0].default_value=(*c,1); q.inputs[1].default_value=e; l.new(q.outputs[0],o.inputs[0]); return m
def add(o,m): o.data.materials.append(m); return o
def box(x0,x1,y0,y1,z0,z1,m,bev=.003,seg=3,rot=None,at=None):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object; o.scale=(x1-x0,y1-y0,z1-z0); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); add(o,m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(x1-x0,y1-y0,z1-z0)*.45); b.segments=seg; bpy.ops.object.shade_smooth(); b.harden_normals=True
    if rot: o.rotation_euler=rot
    if at: o.location=at
    return o
def cyl(x,y,z,rad,dep,m,rot=(0,0,0),bev=.001,vs=48): bpy.ops.mesh.primitive_cylinder_add(vertices=vs,radius=rad,depth=dep,location=(x,y,z),rotation=rot); o=bpy.context.object; add(o,m); bpy.ops.object.shade_smooth(); b=o.modifiers.new('b','BEVEL'); b.width=bev; b.segments=3; b.harden_normals=True; return o
def ball(x,y,z,rad,m,sc=(1,1,1)): bpy.ops.mesh.primitive_uv_sphere_add(radius=rad,location=(x,y,z),segments=40,ring_count=24); o=bpy.context.object; o.scale=sc; bpy.ops.object.shade_smooth(); return add(o,m)
def turned(prof,m,at,n_=64):
    p=np.array(prof,float); t=np.arange(n_)*2*math.pi/n_; X=np.cos(t)[:,None]*p[None,:,0]; Y=np.sin(t)[:,None]*p[None,:,0]; Z=np.broadcast_to(p[None,:,1],X.shape); P=np.stack([X,Y,Z],-1); k=len(p); i,j=np.meshgrid(np.arange(n_),np.arange(k-1),indexing='ij'); i2=(i+1)%n_; F=np.stack([i*k+j,i2*k+j,i2*k+j+1,i*k+j+1],-1).reshape(-1,4); me=bpy.data.meshes.new('t'); me.from_pydata(P.reshape(-1,3).tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.materials.append(m); o=bpy.data.objects.new('t',me); o.location=at; S.collection.objects.link(o); return o
def wire(pts,rad,m):
    cv=bpy.data.curves.new('w','CURVE'); cv.dimensions='3D'; cv.bevel_depth=rad; cv.bevel_resolution=4; cv.resolution_u=16; sp=cv.splines.new('BEZIER'); sp.bezier_points.add(len(pts)-1)
    for p,q in zip(sp.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
    o=bpy.data.objects.new('w',cv); S.collection.objects.link(o); cv.materials.append(m); return o
def pic(n_,A,ro=.6,em=0):
    im=bpy.data.images.new(n_,A.shape[1],A.shape[0],float_buffer=True); im.colorspace_settings.name='Linear Rec.709'; im.pixels.foreach_set(np.concatenate([A[::-1],np.ones(A.shape[:2]+(1,))],-1).astype(np.float32).ravel()); m,n,l=mat(n_); t=n.new('ShaderNodeTexImage'); t.image=im; b=n['Principled BSDF']; l.new(t.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=ro
    if em: l.new(t.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=em; b.inputs['Base Color'].default_value=(0,0,0,1)
    return m
def sheet(x0,x1,z0,z1,y,m,rot=0):
    me=bpy.data.meshes.new('s'); me.from_pydata([(x0,0,z0),(x1,0,z0),(x1,0,z1),(x0,0,z1)],[],[(0,1,2,3)]); uv=me.uv_layers.new(); [setattr(uv.data[i],'uv',q) for i,q in enumerate(((0,0),(1,0),(1,1),(0,1)))]; me.materials.append(m); o=bpy.data.objects.new('s',me); o.location=(0,y,0); S.collection.objects.link(o); return o
BEIGE=plain('beige',(.60,.52,.38),.46,bump=.35,bs=900,mottle=.16); BEI2=plain('beige2',(.50,.43,.31),.5,bump=.35,bs=900,mottle=.14); DARKP=plain('dark',(.030,.030,.034),.42,bump=.3,bs=900); CHROME=plain('chrome',(.75,.74,.72),.14,1); RUB=plain('rubber',(.012,.012,.013),.75)
# ---------- desk and wall
m,n,l=mat('desk'); b=n['Principled BSDF']; g=n.new('ShaderNodeNewGeometry'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,46,46); l.new(g.outputs['Position'],mp.inputs[0]); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.4; nz.inputs['Detail'].default_value=9; nz.inputs['Distortion'].default_value=.7; l.new(mp.outputs[0],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.32; e[0].color=(.085,.036,.014,1); e[1].position=.68; e[1].color=(.26,.125,.052,1); l.new(nz.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.30; b.inputs['Coat Weight'].default_value=.25; b.inputs['Coat Roughness'].default_value=.18; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.001; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal'])
box(-1.6,1.6,.15,WY,DZ-.03,DZ,m,.004)
wall=plain('wall',(.13,.15,.26),.9,bump=.5,bs=70); box(-2,2,WY,WY+.1,-.6,1.2,wall,0)
# posters: pictures of our own. A sun over a sea of lines, a ringed planet
def P1(w=360,h=500):
    y,x=np.mgrid[0:h,0:w]/np.array([h,w]).reshape(2,1,1); c=np.zeros((h,w,3)); sky=y<.62; t=y/.62; c+=np.where(sky[...,None],(np.array([.06,.012,.13])*(1-t[...,None])+np.array([.62,.07,.22])*t[...,None]),0); d=np.hypot((x-.5)*.72,(y-.42)); sun=(d<.20)&~((y>.42)&(np.sin((y-.42)*150)>.2+(.62-y)*6)); c[sun]=(np.array([1.,.62,.10])*(1-((y-.22)/.4)[...,None])+np.array([.95,.10,.28])*((y-.22)/.4)[...,None])[sun]; fl=~sky; dep=1/np.maximum(y-.62,.004); gx=np.abs(((x-.5)*dep*.55+.5)%1-.5); gy=np.abs((dep*.34)%1-.5); ln=(gx<.02+.012*dep*.05)|(gy>.46); c[fl]=np.array([.03,.01,.10]); c[fl&ln]=np.array([.10,.62,.85]); st=(np.random.default_rng(2).random((h,w))>.9985)&(y<.35); c[st]=.9; b=(x<.035)|(x>.965)|(y<.025)|(y>.975); c[b]=.62; return c
def P2(w=360,h=460):
    y,x=np.mgrid[0:h,0:w]/np.array([h,w]).reshape(2,1,1); c=np.ones((h,w,3))*np.array([.012,.016,.05]); X,Y=(x-.5),(y-.45)*h/w; d=np.hypot(X,Y); q=np.clip(1-(d/.25)**2,0,1)**.5; lit=np.clip((-X*.7-Y*.6)/.25+q*.5,0,1); band=.7+.3*np.sin(Y*46+np.sin(X*9)); pl=d<.25; c[pl]=(np.stack([.85*band,.42*band,.24+0*band],-1)*lit[...,None]+.01)[pl]; a=-.35; u=X*np.cos(a)+Y*np.sin(a); v=(-X*np.sin(a)+Y*np.cos(a))*4.2; R=np.hypot(u,v); ring=(R>.33)&(R<.47)&~((R>.40)&(R<.412))&~(pl&(v<0)); c[ring]=np.array([.80,.66,.45])*(.55+.45*np.sin(R*210))[ring][:,None]; st=(np.random.default_rng(3).random((h,w))>.997)&~pl; c[st]=.8; b=(x<.035)|(x>.965)|(y<.03)|(y>.97); c[b]=.60; return c
sheet(-.72,-.47,-.03,.30,WY-.003,pic('p1',P1()*.8,.35)); 
# a window with the night in it, and slats
def night(w=1000,h=740):
    y,x=np.mgrid[0:h,0:w]/np.array([h,w]).reshape(2,1,1); c=np.stack([.010+.030*y,.022+.030*y,.075+.05*y],-1); rr=np.random.default_rng(8)
    top=np.zeros(w); 
    for layer,(n_,h0,h1,dim) in enumerate(((16,.40,.62,.35),(11,.52,.78,1.))):
        xs=np.sort(rr.random(n_)); 
        for a in xs:
            b0=int((a-.06)*w); b1=int(b0+(.05+.07*rr.random())*w); t=int((h0+(h1-h0)*rr.random())*h); b0=max(b0,0); b1=min(b1,w)
            if b1<=b0: continue
            c[t:,b0:b1]=np.array([.010,.013,.034])*(1.6-layer*.8); gx=7; gy=9
            for yy in range(t+6,h-4,gy):
                for xx in range(b0+4,b1-4,gx):
                    if rr.random()<.34: c[yy:yy+5,xx:xx+3]=np.array([(1,.62,.24),(1,.78,.48),(.55,.75,1)][rr.choice(3,p=[.6,.3,.1])])*(.25+.75*rr.random())*dim*1.5
    d=np.hypot((x-.24)*1.4,y-.24); c+=np.array([.9,.92,1.])*np.clip((.052-d)*60,0,1)[...,None]*1.6+np.array([.12,.15,.24])*np.exp(-(d/.16)**2)[...,None]; return c
WX0,WX1,WZ0,WZ1=.40,1.02,-.02,.44; sheet(WX0,WX1,WZ0,WZ1,WY-.002,pic('night',night(),1.,2.2 if MODE=='room' else 0.))
WH=plain('frame',(.62,.60,.56),.5)
for x0,x1,z0,z1 in((WX0-.03,WX0,WZ0-.03,WZ1),(WX1,WX1+.03,WZ0-.03,WZ1),(WX0-.03,WX1+.03,WZ0-.045,WZ0-.005),((WX0+WX1)/2-.010,(WX0+WX1)/2+.010,WZ0,WZ1),(WX0,WX1,.205,.222)): box(x0,x1,WY-.022,WY,z0,z1,WH,.002)
box(WX0-.05,WX1+.05,WY-.06,WY,WZ0-.062,WZ0-.045,WH,.003)
# little bulbs on a string
bulb=glow('bulb',(1,.50,.16),26. if MODE=='room' else 0.); sock=plain('sock',(.03,.05,.03),.6); pts=[]
for i in range(41): u=i/40*4; x=-1.15+i*2.3/40; pts.append((x,WY-.020,.345-.045*(1-(2*(u%1)-1)**2)+.004*math.sin(i*2.1)))
wire(pts,.0013,sock)
for i,p in enumerate(pts):
    if i%2==0: ball(p[0],p[1],p[2]-.013,.0052,bulb,(1,1,1.35)); cyl(p[0],p[1],p[2]-.004,.0030,.008,sock,bev=.0004,vs=12)
# ---------- the monitor
BW,BT,BB=.031,.030,.058     # breadth of its frame at the sides, the top, the bottom
def frame():
    x0,x1,z0,z1=-SW-BW,SW+BW,SC-SH-BB,SC+SH+BT; bm=bmesh.new()
    def ring(w,h,rad,y,cx=0,cz=0,k=12):
        o=[]
        for q,(sx,sz) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))):
            for i in range(k+1): a=q*math.pi/2+i/k*math.pi/2; o.append(bm.verts.new((cx+sx*(w-rad)+rad*math.cos(a),y,cz+sz*(h-rad)+rad*math.sin(a))))
        return o
    cz=(z0+z1)/2; w,h=(x1-x0)/2,(z1-z0)/2; f=SY-.018
    R=[ring(SW-.012,SH-.012,.030,SY+.012,0,SC),ring(SW-.001,SH-.001,.022,SY-.002,0,SC),ring(SW+.004,SH+.004,.024,f+.002,0,SC),ring(SW+.0065,SH+.0065,.025,f,0,SC),ring(w-.010,h-.010,.018,f,0,cz),ring(w-.003,h-.003,.020,f+.003,0,cz),ring(w,h,.021,f+.010,0,cz),ring(w,h,.021,f+.050,0,cz),ring(w-.006,h-.006,.02,f+.052,0,cz),ring(w-.012,h-.014,.02,f+.12,0,cz),ring(w*.72,h*.66,.03,f+.36,0,cz+.01),ring(w*.68,h*.60,.03,f+.37,0,cz+.01)]
    for a,b in zip(R,R[1:]):
        for i in range(len(a)): j=(i+1)%len(a); bm.faces.new((a[i],a[j],b[j],b[i]))
    bm.faces.new(R[-1]); bmesh.ops.recalc_face_normals(bm,faces=bm.faces); me=bpy.data.meshes.new('mon'); bm.to_mesh(me); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.materials.append(BEIGE); o=bpy.data.objects.new('mon',me); S.collection.objects.link(o); md=o.modifiers.new('e','EDGE_SPLIT'); md.split_angle=math.radians(38); return z0
MZ=frame(); f=SY-.018
gl=glow('screen',(1,1,1),2.6) if MODE=='screen' else plain('glass',(.004,.005,.006),.12)
bpy.ops.mesh.primitive_grid_add(x_subdivisions=40,y_subdivisions=30,size=1); o=bpy.context.object; o.rotation_euler=(math.pi/2,0,0); o.scale=(2*SW,2*SH,1); bpy.ops.object.transform_apply(location=False,rotation=True,scale=True); me=o.data; P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3); P[:,1]=.010*((P[:,0]/SW)**2+(P[:,2]/SH)**2)-.004; me.vertices.foreach_set('co',P.ravel()); o.location=(0,SY,SC); bpy.ops.object.shade_smooth(); add(o,gl)
zc=SC-SH-BB*.56; box(-.030,.030,f-.0012,f+.004,zc-.0075,zc+.0075,plain('badge',(.20,.20,.22),.3,.8),.0015)
for i in range(4): cyl(.090+i*.0145,f-.001,zc,.0046,.008,BEI2,(math.pi/2,0,0),.0008,32)
cyl(.166,f-.002,zc,.0090,.010,BEIGE,(math.pi/2,0,0),.0014); cyl(.166,f-.0062,zc,.0064,.004,BEI2,(math.pi/2,0,0),.001)
led=glow('led',(.15,1,.25),6 if MODE=='room' else 0); box(.1475,.1505,f-.001,f+.002,zc-.0010,zc+.0010,led,.0004)
for i in range(26): box(-.17+i*.0062,-.17+i*.0062+.0026,f-.0002,f+.004,zc-.009,zc+.009,RUB,0) if i<11 else None
# a few stickers, stuck there years ago
def star(cx,cz,R,c):
    a=np.arange(10)*math.pi/5+math.pi/2; q=np.where(np.arange(10)%2==0,R,R*.45); me=bpy.data.meshes.new('st'); me.from_pydata([(cx+q_*math.cos(t),f-.0006,cz+q_*math.sin(t)) for t,q_ in zip(a,q)],[],[tuple(range(10))]); me.materials.append(plain('stk',c,.35)); S.collection.objects.link(bpy.data.objects.new('st',me))
star(-SW-.015,SC-.098,.0095,(.85,.60,.05)); star(-SW-.017,SC-.076,.0065,(.75,.08,.10)); star(-.055,zc+.001,.0085,(.06,.45,.70))
cyl(0,SY+.12,DZ+.012,.105,.022,BEI2,bev=.004,vs=96); turned([(.085,0),(.075,.012),(.085,.03),(.10,.05)],BEIGE,(0,SY+.12,DZ+.020))
# ---------- the speaker, and its twin on the other side
def speaker(x,y,turn):
    w,d,h=.062,.075,.118; p=bpy.data.objects.new('sp',None); S.collection.objects.link(p); obs=[box(-w,w,0,2*d,0,2*h,BEIGE,.008,4),box(-w+.007,w-.007,-.0015,.004,.007,2*h-.007,DARKP,.004)]
    for zc_,R in((.070,.043),(.158,.024)):
        a=turned([(R*1.16,.0),(R*1.14,.004),(R*1.04,.005),(R*1.0,.002),(R*.92,.0045),(R*.84,.0005),(R*.80,-.002),(R*.34,-R*.40),(R*.33,-R*.40)],plain('cone',(.022,.021,.024),.62,bump=.3,bs=500),(0,-.0015,zc_)); a.rotation_euler=(math.pi/2,0,0); c=ball(0,-.0015+R*.40,zc_,R*.36,plain('dust',(.035,.033,.036),.35),(1,.55,1)); t=turned([(R*1.15,.0045),(R*1.10,.006),(R*1.05,.0045)],CHROME,(0,-.0015,zc_)); t.rotation_euler=(math.pi/2,0,0); obs+=[a,c,t]
    obs+=[cyl(.036,-.003,.205,.0085,.010,CHROME,(math.pi/2,0,0),.001),cyl(-.036,-.002,.205,.0022,.004,led,(math.pi/2,0,0),.0004,12)]
    for o in obs: o.parent=p
    p.location=(x,y,DZ); p.rotation_euler=(0,0,turn)
speaker(.328,.70,math.radians(-9)); speaker(-.545,.72,math.radians(11))
# ---------- the lava lamp
LX,LY=-.348,.735; met=plain('lampmetal',(.62,.60,.60),.20,1); turned([(.0001,0),(.052,0),(.054,.004),(.036,.075),(.030,.088),(.034,.094),(.050,.128),(.051,.131),(.047,.132)],met,(LX,LY,DZ)); 
lg=glow('lampglass',(1,1,1),7. if MODE=='lamp' else 0.)
if MODE!='lamp': lg=plain('lampglass',(.02,.02,.025),.08)
GP=[-0.14487, 0.31611, -0.25073, 0.05982, 0.04604]; lo=turned([(float(np.polyval(GP,q)),.130+.188*q) for q in np.linspace(0,1,40)],lg,(LX,LY,DZ)); lo.visible_camera=MODE!='lamp'; turned([(.028,.314),(.0275,.322),(.021,.352),(.019,.356),(.0001,.357)],met,(LX,LY,DZ))
# ---------- keyboard, mouse, cable
KX,KY0,KY1=.225,.415,.562; tilt=math.radians(5)
kb=bpy.data.objects.new('kb',None); S.collection.objects.link(kb); kb.location=(0,KY0,DZ+.004); kb.rotation_euler=(tilt,0,0)
o=box(-KX,KX,0,KY1-KY0,0,.017,BEIGE,.006,4); o.parent=kb; o=box(-KX+.010,KX-.010,.010,KY1-KY0-.010,.012,.0185,BEI2,.002); o.parent=kb
kc=[plain('key',(.66,.59,.45),.42,bump=.2,bs=900),plain('key2',(.42,.37,.29),.42,bump=.2,bs=900),plain('keyr',(.55,.10,.06),.4)]; u=.0215
rows=[(0,[1]*15,1),(1,[1]*13+[2],0),(2,[1.5]+[1]*12+[1.5],0),(3,[1.8]+[1]*11+[2.2],0),(4,[2.3]+[1]*10+[2.7],0),(5,[1.4,1.4,1.4,6.2,1.4,1.4,1.8],0)]
def key(x,y,w,m):
    bm=bmesh.new(); a=[(-w/2+.0010,.0010,0),(w/2-.0010,.0010,0),(w/2-.0010,u-.0016,0),(-w/2+.0010,u-.0016,0)]; t=[(-w/2+.0034,.0034,.0088),(w/2-.0034,.0034,.0088),(w/2-.0034,u-.0032,.0098),(-w/2+.0034,u-.0032,.0098)]; A=[bm.verts.new(q) for q in a]; T=[bm.verts.new(q) for q in t]; [bm.faces.new((A[i],A[(i+1)%4],T[(i+1)%4],T[i])) for i in range(4)]; bm.faces.new(T); bmesh.ops.bevel(bm,geom=[e for e in bm.edges if e.verts[0] in T or e.verts[1] in T],offset=.0011,segments=2,affect='EDGES'); me=bpy.data.meshes.new('k'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',np.ones(len(me.polygons),bool)); me.materials.append(m); o=bpy.data.objects.new('k',me); S.collection.objects.link(o); o.parent=kb; o.location=(x,y,.0165)
for i,ws,g_ in rows:
    x=-KX+.0155; y=KY1-KY0-.0105-(i+1)*u-(0 if i==0 else .002)
    for j,w in enumerate(ws):
        W_=w*u; dark=(i==0 and (j<1 or 5<=j<9)) or (w>1.2 and not(i==5 and w>3)) ; key(x+W_/2,y,W_,kc[2] if i==0 and j==0 else kc[1] if dark else kc[0]); x+=W_
    x=KX-.0155-4*u
    if i>0:
        for j in range(4): key(x+u*j+u/2,y,u,kc[1] if j==3 or i==1 else kc[0])
MX,MY=.300,.520; ms=ball(MX,MY,DZ+.006,.034,BEIGE,(.92,1.55,.86)); ms.rotation_euler=(0,0,math.radians(-6)); wire([(MX+.004,MY+.05,DZ+.012),(MX+.01,MY+.10,DZ+.004),(MX+.05,MY+.17,DZ+.003),(MX+.03,MY+.30,DZ+.003)],.0018,BEI2); box(MX-.085,MX+.085,MY-.085,MY+.075,DZ,DZ+.003,plain('pad',(.035,.05,.16),.9,bump=.4,bs=700),.001)
wire([(.05,KY1,DZ+.012),(.06,KY1+.03,DZ+.004),(.10,KY1+.05,DZ+.003),(.09,KY1+.12,DZ+.003)],.002,BEI2)
# ---------- mug, floppies, cases, a toy robot, a gamepad
cx,cy=-.268,.560; cer=plain('ceramic',(.045,.16,.17),.18,0,.5); turned([(.0001,.003),(.030,.003),(.033,0),(.0365,.004),(.0385,.030),(.0385,.088),(.0375,.0905),(.0355,.088),(.0350,.070),(.0001,.070)],cer,(cx,cy,DZ)); turned([(.0352,.0745),(.0001,.0745)],plain('coffee',(.018,.007,.003),.08),(cx,cy,DZ)); bpy.ops.mesh.primitive_torus_add(major_radius=.022,minor_radius=.0052,location=(cx-.044,cy-.004,DZ+.046),rotation=(math.pi/2,0,.25)); o=bpy.context.object; o.scale=(.85,1.18,1); bpy.ops.object.shade_smooth(); add(o,cer)
for i,(c,a) in enumerate((((.03,.03,.035),.10),((.05,.12,.42),-.16),((.03,.03,.035),.04),((.50,.07,.05),.30),((.03,.03,.035),-.06))): z=DZ+i*.0036; o=box(-.045,.045,-.045,.045,-.0016,.0016,plain('fl',c,.4),.0012); o.location=(.455,.60,z+.0018); o.rotation_euler=(0,0,a); q=box(-.032,.032,-.040,.0,.0016,.0019,plain('lab',(.72,.70,.62),.7),0); q.parent=o; q2=box(-.018,.022,.018,.0445,-.0019,.0019,CHROME,.0004); q2.parent=o
cols=[(.55,.06,.05),(.08,.10,.12),(.75,.60,.10),(.10,.28,.50),(.6,.6,.58),(.16,.36,.16),(.07,.05,.10),(.62,.25,.08),(.12,.12,.13)]
for i,c in enumerate(cols): o=box(-.071,.071,-.062,.062,0,.0098,plain('case',c,.22,0,.6),.0008); o.location=(.62+.004*r.random(),.80,DZ+i*.0103); o.rotation_euler=(0,0,r.uniform(-.05,.05)); q=box(-.066,.066,-.0626,-.0618,.0022,.0078,plain('spine',(.70,.68,.62) if i%3 else (.05,.05,.06),.5),0); q.parent=o
rb=plain('robot',(.62,.10,.06),.32,.2,.5); rb2=plain('robot2',(.55,.55,.56),.3,.9); X,Y,Z=.335,.775,DZ+.236
box(X-.020,X+.020,Y-.012,Y+.012,Z+.026,Z+.058,rb,.003); box(X-.015,X+.015,Y-.011,Y+.011,Z+.062,Z+.084,rb2,.003); [ball(X+s*.0065,Y-.0112,Z+.074,.0034,glow('eye',(1,.75,.2),3 if MODE=='room' else 0)) for s in(-1,1)]; [box(X+s*.0095-.0065,X+s*.0095+.0065,Y-.012,Y+.010,Z,Z+.027,rb2,.002) for s in(-1,1)]; [cyl(X+s*.0255,Y-.004,Z+.040,.0048,.030,rb2,(.35,0,0),.001,20) for s in(-1,1)]; cyl(X,Y,Z+.090,.0010,.014,CHROME,vs=10); ball(X,Y,Z+.099,.0028,rb); box(X-.010,X+.010,Y-.0128,Y-.011,Z+.036,Z+.049,BEI2,.0006)
gp=plain('pad2',(.13,.13,.15),.4,bump=.3,bs=900); GX,GY=-.44,.62; [ball(GX+s*.036,GY-.006,DZ+.016,.026,gp,(1,1.25,.62)) for s in(-1,1)]; box(GX-.042,GX+.042,GY-.018,GY+.026,DZ+.006,DZ+.029,gp,.008,4); [cyl(GX+.036+a*.0085,GY+.002+b_*.0085,DZ+.0335,.0038,.004,plain('b',c,.3),bev=.0008,vs=24) for a,b_,c in((1,0,(.6,.05,.04)),(-1,0,(.05,.2,.55)),(0,1,(.65,.5,.05)),(0,-1,(.06,.4,.12)))]; box(GX-.047,GX-.025,GY-.001,GY+.005,DZ+.031,DZ+.0345,RUB,.001); box(GX-.039,GX-.033,GY-.009,GY+.013,DZ+.031,DZ+.0345,RUB,.001); wire([(GX,GY+.026,DZ+.016),(GX-.01,GY+.07,DZ+.003),(GX+.06,GY+.12,DZ+.003),(GX+.02,GY+.24,DZ+.003)],.0020,RUB)
# ---------- light
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; bg=w.node_tree.nodes['Background']; bg.inputs[0].default_value=(.10,.13,.30,1); bg.inputs[1].default_value=.10 if MODE=='room' else 0
def area(loc,to,en,c,size): li=bpy.data.lights.new('a','AREA'); li.energy=en; li.color=c; li.size=size; o=bpy.data.objects.new('a',li); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler()
if MODE=='room': area((.75,WY-.05,.30),(.1,.5,-.15),2.0,(.36,.50,1.),.45); area((-.5,-.5,1.1),(0,.6,0),1.1,(1,.62,.34),.8); area((.9,-.2,.5),(.2,.6,0),.5,(.4,.5,1.),.6)
if MODE=='screen': pass
print('built',round(time.time()-t0,1),flush=True)
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('shot',round(time.time()-t0,1))

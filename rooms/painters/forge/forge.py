# the forge: python3 forge.py MODE spp width out   MODE: fire (the coals' light), cold (the night's), bar (the bar on the anvil), mask, hammerN, bellowsN, json
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=5; S.cycles.sample_clamp_indirect=6
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'; S.render.film_transparent=True
NOBARS=MODE=='bed'; MODE='fire' if NOBARS else MODE; FO=1.30; PITCH=math.radians(31); TALL=1.34; AS=2.4   # lens; how far you look down; the picture's height and breadth in window heights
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
HOT=MODE in('fire',)
# ---------- the bed of coals: a plane that leans toward you
BC=(0,1.42,-.80); BA=math.radians(24); BN=(0,-math.sin(BA),math.cos(BA)); BU=V((0,math.cos(BA),math.sin(BA)))
bed=lambda x,t,h=0: V(BC)+V((x,0,0))+BU*t+V(BN)*h
rot=Matrix((( 1,0,0),(0,BU.y,BN[1]),(0,BU.z,BN[2]))).to_4x4()
TL=-.36; TT=float(min(np.arange(0,.66,.005),key=lambda t: abs(pic(bed(0,t,.02))[1]-.338)))   # the bed ends here: behind it the hall opens
def at_bed(x,t,h=0): return Matrix.Translation(bed(x,t,h))@rot
if MODE[:3] not in('ham','bel'):
    # the coals
    def coal(seed):
        import bmesh; bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=3,radius=1); q=np.random.default_rng(seed); pl=[V(q.normal(size=3)).normalized() for _ in range(13)]; hh=q.uniform(.55,.92,13)
        for v in bm.verts:
            for n_,h in zip(pl,hh):
                d=v.co.dot(n_)
                if d>h: v.co-=n_*(d-h)*.94
            v.co*=1+q.normal()*.018
        me=bpy.data.meshes.new('coal'); bm.to_mesh(me); bm.free(); me.polygons.foreach_set('use_smooth',[False]*len(me.polygons)); return me
    m,n,l=mat('coal'); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(.028,.024,.022,1); b.inputs['Roughness'].default_value=.55; oi=n.new('ShaderNodeObjectInfo'); tc=n.new('ShaderNodeNewGeometry'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=34; nz.inputs['Detail'].default_value=6; l.new(tc.outputs['Position'],nz.inputs[0])
    lw=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Normal'],lw.inputs[0]); big=n.new('ShaderNodeTexNoise'); big.inputs['Scale'].default_value=5; l.new(tc.outputs['Position'],big.inputs[0])
    def ma(op,a_,b_=None,c_=None):
        k=n.new('ShaderNodeMath'); k.operation=op
        for i,x in enumerate((a_,b_,c_)):
            if x is None: continue
            if isinstance(x,(int,float)): k.inputs[i].default_value=x
            else: l.new(x,k.inputs[i])
        return k.outputs[0]
    h=ma('ADD',ma('MULTIPLY',nz.outputs[0],1.5),ma('MULTIPLY',big.outputs[0],1.6)); h=ma('ADD',h,ma('MULTIPLY',oi.outputs['Random'],.55)); h=ma('SUBTRACT',h,ma('MULTIPLY',lw.outputs[2],.62)); h=ma('SUBTRACT',h,1.62)
    rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements; e[0].position=.0; e[0].color=(0,0,0,1); e[1].position=1; e[1].color=(1,.62,.20,1)
    for p,col in((.22,(.10,.006,.0,1)),(.45,(.55,.07,.006,1)),(.72,(1,.26,.03,1))): q=e.new(p); q.color=col
    l.new(h,rp.inputs[0]); l.new(rp.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=4.2 if HOT else 0
    CO=m; ms=[coal(i) for i in range(9)]; [k.materials.append(CO) for k in ms]; N=0
    for lay in range(3):
        st=.052
        for x in np.arange(-1.75,1.75,st):
            for t in np.arange(TL+.045,TT-.03,st):
                o=bpy.data.objects.new('k',ms[r.randrange(9)]); S.collection.objects.link(o); q=r.uniform(.022,.044)*(1.25 if lay==0 else 1); o.matrix_world=Matrix.Translation(bed(x+r.uniform(-.026,.026),t+r.uniform(-.026,.026),-.075+lay*.030+r.uniform(-.014,.014)+.018*math.sin(x*7+t*5)))@Matrix.Rotation(r.uniform(0,6.3),4,V((r.random()-.5,r.random()-.5,r.random()-.5)).normalized())@Matrix.Diagonal((q,q*r.uniform(.75,1.15),q*r.uniform(.7,1),1)); N+=1
    under=glow('under',(1,.17,.02),7. if HOT else 0); mesh('u',[bed(-1.8,TL,-.10),bed(1.8,TL,-.10),bed(1.8,TT,-.10),bed(-1.8,TT,-.10)],[(0,1,2,3)],under)
# ---------- fourteen pieces of work, thrown into the fire: every one another shape. x runs along it, -1 to 1; y across, -1 to 1 where the name stands
def arc(cx,cy,rx,ry,a0,a1,n_): return [(cx+rx*math.cos(math.radians(a0+(a1-a0)*k/n_)),cy+ry*math.sin(math.radians(a0+(a1-a0)*k/n_))) for k in range(n_+1)]
SH={
 'sword':([(-1,-.22),(-.78,-.26),(-.76,-1.10),(-.70,-1.10),(-.69,-.86),(.70,-.74),(1.0,.0),(.70,.74),(-.69,.86),(-.70,1.10),(-.76,1.10),(-.78,.26),(-1,.22)],-.66,.74),
 'cleaver':([(-1,-.30),(-.66,-.34),(-.62,-1),(.93,-1.04),(1.0,-.86),(.97,.70),(.80,1.0),(-.62,.92),(-.66,.12),(-1,.16)],-.60,.92),
 'hinge':(arc(-.90,0,.10,.62,40,320,10)+[(-.78,-.92),(.55,-.70),(.66,-.34),(.74,-.36)]+arc(.80,0,.10,.92,-120,-10,5)+[(1.0,0)]+arc(.80,0,.10,.92,10,120,5)+[(.74,.36),(.66,.34),(.55,.70),(-.78,.92)],-.76,.58),
 'spear':([(-1,-.34),(-.66,-.30),(-.56,-.62),(-.38,-1),(.30,-.92),(.74,-.52),(1.0,0),(.74,.52),(.30,.92),(-.38,1),(-.56,.62),(-.66,.30),(-1,.34)],-.46,.52),
 'chisel':([(-1,-.52),(-.90,-.70),(.62,-.80),(.86,-1.12),(1.0,-1.16),(1.0,1.16),(.86,1.12),(.62,.80),(-.90,.70),(-1,.52)],-.90,.80),
 'knife':([(-1,-.44),(-.64,-.40),(-.62,-.80),(.50,-.90),(.82,-.56),(1.0,.34),(.96,.62),(-.62,.86),(-.64,.36),(-1,.42)],-.58,.72),
 'billet':([(-1,-.72),(-.95,-.90),(-.3,-.96),(.4,-.90),(.96,-.94),(1.0,-.70),(.985,.76),(.94,.92),(.2,.96),(-.5,.90),(-.96,.94),(-1,.74)],-.94,.94),
 'share':([(-1,-.90),(.30,-1.0),(.72,-.62),(1.0,-.06),(.98,.10),(.62,.80),(.10,1.0),(-1,.92),(-.94,.40),(-.97,-.3)],-.90,.60),
 'taper':([(-1,-.95),(-.2,-.92),(.55,-.74),(.98,-.44),(1.0,.40),(.55,.74),(-.2,.92),(-1,.96),(-1.01,0)],-.94,.76)}
ORDER=['sword','billet','hinge','knife', 'share','sword','cleaver', 'chisel','spear','knife','taper']
ROWS=[(.384,4),(.489,3),(.597,4)]; slots=[]; items=[]; k_=0
for j,(v0,cnt) in enumerate(ROWS):
    for i in range(cnt):
        q=random.Random(j*7+i+3); half=(.201 if cnt==4 else .272)+q.uniform(-.004,.004); u0=(i-(cnt-1)/2)*(.436 if cnt==4 else .592)+q.uniform(-.004,.004); v_=v0+q.uniform(-.002,.002)
        p=ray(u0,v_,(bed(0,0,.05),BN)); d=eye(p)[1]; w=half*d/FO; h=.0405*d/FO/math.sin(PITCH+BA)*1.0; name=ORDER[k_]; flip=(k_*5%3==1) and name not in('sword',)
        a=math.radians(q.uniform(-1.4,1.4)); mw=Matrix.Translation(p)@rot@Matrix.Rotation(a,4,'Z')@Matrix.Rotation(math.radians(q.uniform(-2,2)),4,'X'); T=.013; pts,x0,x1=SH[name]
        if flip: pts=[(-x,y) for x,y in pts][::-1]; x0,x1=-x1,-x0
        f=.88
        cor=lambda X0,X1,F: [[round(z,5) for z in eye(mw@V(p_))] for p_ in((X0*w,F*h,T),(X1*w,F*h,T),(X1*w,-F*h,T),(X0*w,-F*h,T))]
        slots.append(cor(x0,x1,f)); items.append({'q':cor(-1.06,1.06,1.45),'c':2 if j==1 else i%2})
        if MODE[:3] not in('ham','bel','jso') and not NOBARS:
            n_=len(pts); vs=[(x*w,y*h,T) for x,y in pts]+[(x*w*1.004,y*h*1.02,-T) for x,y in pts]; area2=sum(pts[k][0]*pts[(k+1)%n_][1]-pts[(k+1)%n_][0]*pts[k][1] for k in range(n_)); o=mesh('bar',vs,[tuple(range(n_)) if area2>0 else tuple(range(n_-1,-1,-1))]+[(k,k+n_,(k+1)%n_+n_,(k+1)%n_) if area2>0 else (k,(k+1)%n_,(k+1)%n_+n_,k+n_) for k in range(n_)],WORK,bev=.0055,seg=3,mw=mw); o['bar']=1+items[-1]['c']
        k_+=1
print('bars',round(time.time()-t0,1)); J={'FO':FO,'slots':slots,'items':items}
ZF=-.70   # the anvil's face, under the eye
ap=ray(.075,.860,((0,0,ZF),(0,0,1))); ANV=(ap.x,ap.y); KA=eye(ap)[1]/FO; print('anvil',ap,KA)
bw,bh,bt=.415*KA,.058*KA/math.sin(PITCH+.30),.013; BAR=Matrix.Translation((ANV[0]+.0,ANV[1],ZF+bt))@Matrix.Rotation(math.radians(-.6),4,'Z')
J['bar']=[[round(z,5) for z in eye(BAR@V(p))] for p in((-bw,bh,bt),(bw,bh,bt),(bw,-bh,bt),(-bw,-bh,bt))]
FY=ANV[1]-(bh+.035); fx=bw+.01
J['front']=[[round(z,5) for z in eye(p)] for p in((ANV[0]-fx,FY-.001,ZF-.010),(ANV[0]+fx,FY-.001,ZF-.010),(ANV[0]+fx,FY+.004,ZF-.062),(ANV[0]-fx,FY+.004,ZF-.062))]
J['hit']=[round(z,4) for z in pic((ANV[0]+bw*.86,ANV[1],ZF+2*bt+.02))]
print('front',pic((0,FY,ZF-.01)),pic((0,FY,ZF-.062)))
# ---------- the hearth's front: a heavy iron lip with rivets; what stands on it is written by the page
LZ=bed(0,TL)
lip=[(LZ.y-.030,LZ.z+.020),(LZ.y-.030,LZ.z-.085)]
def lipq(x0,x1): return [[round(z,5) for z in eye(p)] for p in((x0,lip[0][0]-.002,LZ.z+.043),(x1,lip[0][0]-.002,LZ.z+.043),(x1,lip[1][0]-.002,LZ.z-.014),(x0,lip[1][0]-.002,LZ.z-.014))]
J['lip']=lipq(-.86,.86)
if MODE[:3] not in('ham','bel','jso'):
    box(-2,2,LZ.y-.030,LZ.y+.03,LZ.z-.10,LZ.z+.050,IRON2,.008,3); box(-2,2,LZ.y+.02,LZ.y+.3,LZ.z-.12,LZ.z-.08,IRON,0); box(-2,2,LZ.y-.05,LZ.y+.04,LZ.z-.135,LZ.z-.10,IRON,.006,2)
    for x in np.arange(-1.95,2,.60): lathe([(0,.012),(.008,.011),(.014,.006),(.016,0)],IRON2,Matrix.Translation((x+.15,LZ.y-.031,LZ.z+.036))@Matrix.Rotation(math.pi/2,4,'X'),14)
    # stone under it
    for j in range(5):
        x=-2.1+(j%2)*.17
        while x<2.1: w=r.uniform(.24,.40); box(x+.004,x+w-.004,LZ.y-.02+r.uniform(-.008,.008),LZ.y+.2,LZ.z-.135-(j+1)*.13+.004,LZ.z-.135-j*.13-.004,STONE,.014,3); x+=w
    # the far edge of the hearth: hewn stones; runes are cut into them, and the page lights them
    M_=at_bed(0,TT)@Matrix.Rotation(math.radians(38),4,'X'); x=-2.0; q_=random.Random(8)
    while x<2.0: w=q_.uniform(.30,.44); box(x+.003,x+w-.003,-.012+q_.uniform(-.004,.004),.09,-.10,.020+q_.uniform(-.003,.003),STONE,.010,3,mw=M_); x+=w
    J['runes']=[[round(z,5) for z in eye(M_@V(p))] for p in((-1.02,.078,.024),(1.02,.078,.024),(1.02,.006,.024),(-1.02,.006,.024))]
    yb=bed(0,TT).y+.30
    # two posts of the gallery, old oak with iron round them, and the beam they carry
    for sx in(-1,1):
        p=ray(sx*1.02,.2,((0,1.55,0),(0,1,0))); secs=[[(p.x+sx*.12+.125*math.cos(a)*(1+.05*math.sin(3*a+z*5)),1.55+.12*math.sin(a),z) for a in np.linspace(0,2*math.pi,15)[:-1]] for z in np.linspace(-1.4,1.6,16)]; loft(secs,stuff('oak%d'%sx,(.120,.062,.030),.70,0,1.,16,.6,(.20,.115,.06),.010))
        for z in(.02,-.30): lathe([(.128,-.030),(.142,-.030),(.142,.030),(.128,.030)],IRON2,Matrix.Translation((p.x+sx*.12,1.55,z)),36); [lathe([(0,.010),(.007,.009),(.011,0)],STEEL,Matrix.Translation((p.x+sx*.12+.142*math.sin(a),1.55-.142*math.cos(a),z))@Matrix.Rotation(math.pi/2,4,'X'),12) for a in(-.7,0,.7)]
    # the floor
    box(-3,3,-.6,2,-1.95,-1.9,STONE,0)
    # the rail with five tags on hooks: find, like, shuffle, repeat, menu
    J['tags']=[]
    ry=yb-.05; rz=ray(0,-.128,((0,ry,0),(0,1,0))).z; rz+=.03; box(-2.4,2.4,ry-.07,ry+.09,rz+.012,rz+.24,stuff('beam',(.115,.060,.030),.72,0,1.,9,.6,(.20,.115,.06),.010),.016,3); rod((-2,ry,rz),(2,ry,rz),.008,IRON2); [lathe([(.012,-.004),(.017,0),(.012,.004)],IRON,Matrix.Translation((x,ry,rz-.012*k))@Matrix.Rotation(math.pi/2*(k%2),4,'Z')@Matrix.Rotation(math.pi/2,4,'X')@Matrix.Scale(1,4),16) for x in(-1.02,-.60,.56,1.06) for k in range(1,34 if abs(x)>1 else 16)]
    for i,u in enumerate((-.70,-.35,0,.35,.70)):
        p=ray(u,-.128,((0,ry,0),(0,1,0))); w,h=.150,.058; zc=rz-.085; mw=Matrix.Translation((p.x,ry-.012,zc))@Matrix.Rotation(math.radians((i*37%5-2)*.7),4,'Y')@Matrix.Rotation(math.radians(-14),4,'X')
        o=mesh('t',[(x_,y_,z_) for y_ in(-.005,.005) for x_,z_ in((-w,-h),(w,-h),(w,h*.55),(w*.78,h),(-w*.78,h),(-w,h*.55))],[(0,1,2,3,4,5),(11,10,9,8,7,6)]+[(k,k+6,(k+1)%6+6,(k+1)%6) for k in range(6)],IRON2,bev=.003,mw=mw)
        for sx in(-.6,.6): a=mw@V((sx*w,0,h*.80)); rod(a,(a.x,ry-.012,rz),.0035,IRON); lathe([(0,.006),(.006,.005),(.008,0)],STEEL,mw@Matrix.Translation((sx*w,-.006,h*.70))@Matrix.Rotation(math.pi/2,4,'X'),12)
        J['tags'].append([[round(z,5) for z in eye(mw@V(p_))] for p_ in((-w*.94,-.007,h*.62),(w*.94,-.007,h*.62),(w*.94,-.007,-h*.90),(-w*.94,-.007,-h*.90))])
    # tools on the wall between them
    # ---------- the anvil
    ax,ay=ANV;  sec=lambda x,wt,wb,zt,zb: [(ax+x,ay-wt,zt),(ax+x,ay+wt,zt),(ax+x,ay+wb,zb),(ax+x,ay-wb,zb)]
    loft([sec(-bw-.03,bh+.035,bh+.02,ZF,ZF-.10),sec(bw+.03,bh+.035,bh+.02,ZF,ZF-.10)],STEEL,bev=.006); 
    hn=[]; 
    for k in range(13):
        f=k/12; rad=(bh+.022)*(1-f)**.62+.003; hn.append([(ax-bw-.03-.155*f,ay+rad*math.cos(a),ZF-.030-.06*(1-f)**.7+rad*.62*math.sin(a)+.026*f*f) for a in np.linspace(0,2*math.pi,25)[:-1]])
    loft(hn[::-1],STEEL); box(ax-bw-.05,ax-bw-.03,ay-bh-.02,ay+bh+.02,ZF-.11,ZF-.02,STEEL,.006)
    loft([[(ax+sx*wx,ay+sy*wy,z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))] for wx,wy,z in((bw+.0,.09,ZF-.10),(.27,.085,ZF-.19),(.20,.075,ZF-.27),(.20,.08,ZF-.33),(.30,.12,ZF-.40),(.34,.15,ZF-.46),(.34,.15,ZF-.50))][::-1],IRON2,bev=.01)
    lathe([(0,0),(.30,0),(.33,.03),(.33,.5),(.31,.55),(0,.55)],WOOD,Matrix.Translation((ax,ay+.02,ZF-1.05)),48)
    # the barrel with the water, right; a bucket of sand, left
    for bx,by,rad in((.86,ANV[1]-.02,.15),):
        z1=ZF-.02; lathe([(rad*.86,-.6),(rad*1.06,-.3),(rad*.98,0),(rad*.90,.0),(rad*.90,-.05)],WOOD,Matrix.Translation((bx,by,z1)),20,False)
        for z_ in(-.05,-.22,-.42): lathe([(rad*1.03,-.018),(rad*1.045,-.018),(rad*1.045,.018),(rad*1.0,.018)],IRON,Matrix.Translation((bx,by,z1+z_)),40)
        wm=stuff('water',(.01,.012,.014),.05,0,.12,14,.1,None,.004); lathe([(0,-.05),(rad*.91,-.05)],wm,Matrix.Translation((bx,by,z1)),40)
        J['barrel']=[round(z,4) for z in (*pic((bx,by,z1-.05)),rad*FO/eye((bx,by,z1))[1])]
    # tongs over the barrel's edge
    rod((.76,ANV[1]-.10,ZF-.2),(.93,ANV[1]+.12,ZF+.10),.006,IRON); rod((.79,ANV[1]-.10,ZF-.2),(.90,ANV[1]+.13,ZF+.10),.006,IRON)
# ---------- the hammer, at so many degrees over the iron
if MODE[:3]=='ham':
    k=int(MODE[6:]); hit=V((ANV[0]+bw*.86,ANV[1]-.002,ZF+2*bt)); piv=V(ray(.99,1.10,((0,0,ZF+.035),(0,0,1)))); d=(hit+V((0,0,.035))-piv); L=d.length; X=d.normalized(); Yv=V((0,0,1)).cross(X).normalized(); Zv=X.cross(Yv); M=Matrix((( X.x,Yv.x,Zv.x),(X.y,Yv.y,Zv.y),(X.z,Yv.z,Zv.z))).to_4x4(); ang=math.radians(46*(k/11)**1.0)
    mw=Matrix.Translation(piv)@M@Matrix.Rotation(-ang,4,'Y')
    hs=[]; 
    for f in np.linspace(0,1,14): a_=.0125+.0035*math.sin(f*5+.6)+.003*(f<.2); hs.append([(f*L*1.03,a_*1.0*math.cos(t),a_*1.35*math.sin(t)) for t in np.linspace(0,2*math.pi,17)[:-1]])
    loft(hs,WOOD,mw=mw)
    HM=stuff('ham',(.15,.14,.135),.42,.90,.5,26,.4,(.34,.31,.28),.003); o_=[]
    for z,w,l_ in((-.036,.026,.026),(-.030,.030,.030),(-.012,.027,.027),(0,.024,.027),(.014,.024,.026),(.034,.020,.028),(.052,.007,.029)): o_.append([(L+sx*w,sy*l_,z) for sx,sy in((-1,-.7),(-.7,-1),(.7,-1),(1,-.7),(1,.7),(.7,1),(-.7,1),(-1,.7))])
    loft(o_,HM,mw=mw,bev=.002,smooth=False)
    J['ham']={'k':12}
# ---------- the bellows: two boards on a hinge at the nozzle, leather in folds between them
if MODE[:3]=='bel':
    k=int(MODE[7:]); C=V(ray(-.735,.775,((0,0,-.66),(0,0,1)))); tip=V(ray(-.765,1.10,((0,0,-.66),(0,0,1)))); d=(tip-C); L=d.length*.86; X=d.normalized(); E=Matrix.Rotation(0,4,'X'); eyev=-(C.normalized()); Zv=(eyev-X*eyev.dot(X)).normalized(); Yv=Zv.cross(X); M=Matrix.Translation(C)@Matrix((( X.x,Yv.x,Zv.x),(X.y,Yv.y,Zv.y),(X.z,Yv.z,Zv.z))).to_4x4()@Matrix.Rotation(math.radians(-8),4,'X'); op=math.radians(4+17*k/10)
    pear=[(.10,.030),(.20,.052),(.34,.082),(.50,.100),(.66,.094),(.78,.066),(.84,.030),(.90,.016),(1.14,.018),(1.17,.010)]; pear=[(x,z*.50) for x,z in pear]
    for sg in(1,-1):
        R_=M@Matrix.Rotation(sg*op,4,'Z'); pts=[(x*L,z,sg*.0) for x,z in pear]+[(x*L,-z,0) for x,z in pear[::-1]]; n_=len(pts); th=.009
        mesh('bd',[(p[0],sg*.004,p[1]) for p in pts]+[(p[0],sg*(.004+th),p[1]) for p in pts],[tuple(range(n_)),tuple(range(2*n_-1,n_-1,-1))]+[(q,q+n_,(q+1)%n_+n_,(q+1)%n_) for q in range(n_)],WOOD,bev=.0025,mw=R_)
        for x_ in(.24,.40,.56,.72):
            zz=np.interp(x_,[p[0] for p in pear],[p[1] for p in pear])*.86
            for z_ in(zz,-zz): lathe([(0,.004),(.003,.003),(.0042,0)],BRASS,R_@Matrix.Translation((x_*L,sg*(.004+th),z_))@Matrix.Rotation(-sg*math.pi/2,4,'X'),10)
    F_=9; secs=[]
    for q in range(F_+1):
        g=q/F_; a_=(g*2-1)*op; ins=.0 if q%2==0 else .016+.012*(1-k/10)
        ring=[(x*L,max(.004,z*.94-ins)) for x,z in pear[:7]]; pts=ring+[(x,-z) for x,z in ring[::-1]]; secs.append([(x*math.cos(a_)-0*math.sin(a_),x*math.sin(a_),z) for x,z in pts])
    loft(secs,LEATH,closed=False,mw=M,smooth=False)
    nz=[(-.30,.0065),(-.16,.0085),(.00,.013),(.10,.021),(.15,.026)]; lathe([(0,-.30*L)]+[(b_*1.0,a_*L*1.0) for a_,b_ in nz]+[(0,.15*L)],BRASS,M@Matrix.Rotation(math.pi/2,4,'Y'),24)
# ---------- light
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; bgn=W.node_tree.nodes['Background']; bgn.inputs[0].default_value=(.10,.16,.30,1); bgn.inputs[1].default_value=.10 if MODE=='cold' else 0
def area(loc,to,size,e,col): l_=bpy.data.lights.new('a','AREA'); l_.energy=e; l_.color=col; l_.shape='RECTANGLE'; l_.size,l_.size_y=size; o=bpy.data.objects.new('a',l_); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).to_track_quat('-Z','Y').to_euler(); o.visible_camera=False; return o
FIREL=[((x,1.35,-.35),(x*.8,1.5,-.9)) for x in(-.9,0,.9)]
if MODE=='cold': area((0,2.6,.5),(0,1.4,-.5),(2.6,.7),46,(.36,.58,1)); area((-1.7,.2,1.1),(0,1.0,-.85),(.7,.5),26,(.42,.60,1)); area((1.5,-.3,1.0),(.2,.9,-.8),(.6,.6),9,(1,.62,.32))
if MODE=='fire':   # light that stands over the coals as flames do, on the bars' faces and all round
    for x in(-1.0,-.33,.33,1.0): area((x,1.05,-.22),(x,1.45,-.80),(.5,.10),2.0,(1,.38,.09)); area((x,.98,-.52),(x*.6,.55,-1.0),(.5,.2),3.4,(1,.36,.08))
if MODE[:3] in('ham','bel'):
    for x in(-1.0,-.33,.33,1.0): area((x,1.05,-.22),(x,1.45,-.80),(.5,.10),2.0,(1,.38,.09)); area((x,.98,-.52),(x*.6,.55,-1.0),(.5,.2),3.4,(1,.36,.08))
    area((0,1.25,-.62),(0,.5,-.75),(1.6,.3),6.,(1,.36,.08)); area((-1.2,.1,.6),(0,.7,-.8),(.7,.5),7,(.42,.60,1)); area((ANV[0],ANV[1],ZF+.02),(ANV[0]+.05,ANV[1],1),(bw*2,bh*2),1.6,(1,.45,.12))
    bo=dict(ham=(.10,1.2,.30,1.17),bel=(-1.0,-.50,.66,1.08))[MODE[:3]]; S.render.use_border=True; S.render.use_crop_to_border=True; S.render.border_min_x=(bo[0]+1.2)/2.4; S.render.border_max_x=(bo[1]+1.2)/2.4; S.render.border_max_y=1-(bo[2]+(TALL-1)/2)/TALL; S.render.border_min_y=1-(bo[3]+(TALL-1)/2)/TALL
def anvilbar(m_):
    n_=40; prof=[(-bh,-bt),(-bh,bt*.7),(-bh*.93,bt),(bh*.93,bt),(bh,bt*.7),(bh,-bt)]; secs=[[( -bw+2*bw*k/n_, p[0]*(1+.012*math.sin(k*1.3)), p[1]) for p in prof] for k in range(n_+1)]; return loft(secs,m_,mw=BAR,smooth=False)
if MODE=='bar': anvilbar(glow('h',(1,1,1),6.))
elif MODE in('fire','cold'): anvilbar(IRON)
if MODE=='mask':
    blk=glow('k',(0,0,0),0); wt=glow('w',(1,1,1),1)
    for o in list(S.collection.objects):
        if o.type=='MESH' and not o.get('bar'): 
            for i in range(len(o.data.materials)): o.data.materials[i]=blk
    ms=[glow('m%d'%k,[(1,0,0),(0,1,0),(0,0,1)][k],1) for k in range(3)]
    for o in S.collection.objects:
        if o.get('bar'): o.data.materials[0]=ms[int(o['bar'])-1]
    o=anvilbar(glow('b',(1,1,1),1)); S.cycles.max_bounces=0; S.cycles.use_denoising=False
if MODE=='json': pass
if MODE in('fire','cold','bar','mask'): json.dump(J,open('r/forge.json','w'),separators=(',',':'))
print('built',round(time.time()-t0,1)); S.render.filepath='/home/user/lab/fg/'+OUT; bpy.ops.render.render(write_still=True); print('shot',round(time.time()-t0,1))

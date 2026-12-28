# the plain under the storm: python3 storm.py MODE spp width out   MODE: ground, signs, rail, json
import bpy,sys,math,random,time,json
import numpy as np
src=open('/home/user/lab/fg/forge.py').read(); MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4)
from mathutils import Vector as V, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=4; S.cycles.sample_clamp_indirect=6
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'; S.render.film_transparent=True
AS,TALL,FO,HOR,EY=2.4,1.34,1.0,.66,1.7
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,EY); cam.rotation_euler=(math.pi/2,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.shift_y=(HOR-.5)/AS; co_.clip_start=.05; co_.clip_end=9000
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2
def at(u,v,y): return V((u*y/FO,y,EY-(v-HOR)*y/FO))
a=src.index("def mat(n):"); b=src.index("WORK=stuff("); exec(src[a:b])
# light: a low sun on the left, a dark blue storm ahead, a gold gap under it
sd=V((-.80,-.52,.24)).normalized(); sl=bpy.data.lights.new('s','SUN'); so=bpy.data.objects.new('s',sl); S.collection.objects.link(so); sl.energy=4.6; sl.color=(1,.70,.42); sl.angle=.02; so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']; tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sx.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(sx.outputs[2],rp.inputs[0]); e=rp.color_ramp.elements; e[0].position=.0; e[0].color=(.70,.50,.30,1); e[1].position=1; e[1].color=(.10,.16,.24,1)
for p,q in((.09,(.45,.42,.36,1)),(.16,(.15,.20,.25,1))): x=e.new(p); x.color=q
l.new(rp.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.85
def noise_col(n_,cs,sc,det=8,ro=.62,stretch=(1,1,1),rough=.8,bump=.2,bd=.01,obj='Object',spec=.3):
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=stretch; l.new(tc.outputs[obj],mp.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=sc; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; l.new(mp.outputs[0],q.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(q.outputs[0],rp.inputs[0]); e=rp.color_ramp.elements
    e[0].position=.32; e[0].color=(*cs[0],1); e[1].position=.70; e[1].color=(*cs[-1],1)
    for i,c in enumerate(cs[1:-1]): x=e.new(.32+.38*(i+1)/(len(cs)-1)); x.color=(*c,1)
    l.new(rp.outputs[0],b.inputs['Base Color']); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=bd; l.new(q.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
GALV=noise_col('galv',[(.13,.14,.145),(.21,.22,.225),(.29,.30,.305)],9,rough=.45,bump=.12,spec=.6); WOODP=noise_col('post',[(.045,.038,.032),(.115,.095,.075),(.20,.17,.14)],5,stretch=(9,9,.6),bump=.6,bd=.008)
# ---------- the signs: middle u,v, breadth, height, colour, border, shape, turn (degrees)
SIGNS={'song':(-.555,.728,.60,.140,(.012,.150,.075),(.80,.80,.78),'r',2),'find':(-.775,.846,.150,.062,(.010,.075,.30),(.80,.80,.78),'r',-3),'like':(-.605,.846,.150,.062,(.46,.030,.022),(.80,.80,.78),'r',2),'menu':(-.435,.846,.150,.062,(.72,.72,.70),(.02,.02,.02),'r',-2),
 'back':(.245,.728,.132,.132,(.72,.72,.70),(.02,.02,.02),'r',3),'stop':(.420,.724,.158,.158,(.48,.016,.014),(.82,.82,.80),'o',0),'next':(.595,.728,.132,.132,(.72,.72,.70),(.02,.02,.02),'r',-3),
 'shuffle':(.282,.846,.176,.062,(.86,.50,.010),(.02,.02,.02),'r',2),'repeat':(.505,.846,.176,.062,(.86,.50,.010),(.02,.02,.02),'r',-2),'vol':(.785,.750,.150,.215,(.74,.74,.72),(.02,.02,.02),'r',4)}
YS=5.
def signmat(n_,col,edge,w_,h_,shape,W_):
    m,n,l=mat(n_); b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.38; b.inputs['Specular IOR Level'].default_value=.55; b.inputs['Coat Weight'].default_value=.25; b.inputs['Coat Roughness'].default_value=.2
    tc=n.new('ShaderNodeTexCoord'); g=n.new('ShaderNodeTexNoise'); g.inputs['Scale'].default_value=3.2; g.inputs['Detail'].default_value=9; g.inputs['Roughness'].default_value=.68; l.new(tc.outputs['Object'],g.inputs[0]); rr=n.new('ShaderNodeMapRange'); rr.inputs['From Min'].default_value=.36; rr.inputs['From Max'].default_value=.74; rr.inputs['To Min'].default_value=1.08; rr.inputs['To Max'].default_value=.62; l.new(g.outputs[0],rr.inputs[0])
    st=n.new('ShaderNodeTexNoise'); st.inputs['Scale'].default_value=6; st.inputs['Detail'].default_value=6; mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(4,1,.35); l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],st.inputs[0]); r2=n.new('ShaderNodeMapRange'); r2.inputs['From Min'].default_value=.5; r2.inputs['From Max'].default_value=.8; r2.inputs['To Min'].default_value=1; r2.inputs['To Max'].default_value=.66; l.new(st.outputs[0],r2.inputs[0])
    mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; l.new(rr.outputs[0],mu.inputs[0]); l.new(r2.outputs[0],mu.inputs[1]); k=n.new('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs[0].default_value=col; l.new(mu.outputs[0],k.inputs['Scale']); l.new(k.outputs[0],b.inputs['Base Color'])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.12; bp.inputs['Distance'].default_value=.02; l.new(g.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def outline(w_,h_,shape,ins=0,rad=.07):
    if shape=='o': R=w_/2/math.cos(math.pi/8)-ins; return [(R*math.cos(math.pi/8+i*math.pi/4),R*math.sin(math.pi/8+i*math.pi/4)) for i in range(8)]
    if shape=='c': R=w_/2-ins; return [(R*math.cos(i*math.pi/32),R*math.sin(i*math.pi/32)) for i in range(64)]
    a,b,q=w_/2-ins,h_/2-ins,max(.004,rad-ins); return [(sx*(a-q)+q*math.cos(t),sy*(b-q)+q*math.sin(t)) for sx,sy,t0_ in((1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)) for t in [math.radians(t0_+i*15) for i in range(7)]]
def plate(name,spec):
    u,v,w_,h_,col,edge,shape,turn=spec; c=at(u,v,YS); W_,H_=w_*YS,h_*YS; M=Matrix.Translation(c)@Matrix.Rotation(math.radians(turn),4,'Z')@Matrix.Rotation(math.radians(r.uniform(-1,1)),4,'Y')
    m=signmat(name,col,edge,W_,H_,shape,W_); me=signmat(name+'e',edge,edge,W_,H_,shape,W_); rad=min(.09,H_*.16)
    def slab(o,y0,y1,mt): k=len(o); return mesh(name,[(x,y0,z) for x,z in o]+[(x,y1,z) for x,z in o],[tuple(range(k)),tuple(range(2*k-1,k-1,-1))]+[(i,i+k,(i+1)%k+k,(i+1)%k) for i in range(k)],mt,mw=M)
    slab(outline(W_,H_,shape,0,rad),-.004,.004,m); bi=min(.022,H_*.05); bw=min(.020,H_*.055); A,B=outline(W_,H_,shape,bi,rad),outline(W_,H_,shape,bi+bw,rad); k=len(A); mesh(name+'b',[(x,-.0052,z) for x,z in A+B],[(i,(i+1)%k,(i+1)%k+k,i+k) for i in range(k)],me,mw=M)
    return M,W_,H_
def corners(name):
    u,v,w_,h_,*q=SIGNS[name]; c=at(u,v,YS); M=Matrix.Translation(c)@Matrix.Rotation(math.radians(q[-1]),4,'Z'); a,b=w_*YS/2,h_*YS/2; return [tuple(M@V(p)-V((0,0,EY))) for p in((-a,-.01,b),(a,-.01,b),(a,-.01,-b),(-a,-.01,-b))]
RY,RZ=3.15,.83   # the rail: how far, how high its middle
if MODE=='json':
    J={k:[[round(x,5) for x in p] for p in corners(k)] for k in SIGNS}; J['lip']=[[round(x,5) for x in p] for p in((-2.62,RY-.05,RZ+.085-EY),(2.62,RY-.05,RZ+.085-EY),(2.62,RY-.05,RZ-.085-EY),(-2.62,RY-.05,RZ-.085-EY))]; json.dump(J,open(OUT,'w')); sys.exit()
def post(x,z1,y=YS+.05,rad=.028): rod((x,y,-.2),(x,y,z1),rad,GALV,12)
if MODE=='signs':
    for k,s in SIGNS.items(): plate(k,s)
    for x,k in((-.80,'song'),(-.31,'song')): post(x*YS,at(0,SIGNS[k][1]-SIGNS[k][3]/2,YS).z-.05,YS+.18,rad=.036)
    for u,k in((-.605,'song'),(.245,'back'),(.420,'stop'),(.595,'next'),(.735,'vol'),(.835,'vol')): post(u*YS,at(0,SIGNS[k][1]-SIGNS[k][3]/2,YS).z+(.02 if k!='song' else -.1))
    for z in (.831,.861):   # the bars the small ones hang on
        zz=at(0,z,YS).z; rod((-.86*YS,YS+.03,zz),(-.30*YS,YS+.03,zz),.012,GALV,8); rod((.21*YS,YS+.03,zz),(.60*YS,YS+.03,zz),.012,GALV,8)
elif MODE=='rail':
    # a crash barrier: the W of rolled steel, on wooden posts; and the grass that stands before it
    pr=[(-.156,.0),(-.140,-.028),(-.105,-.081),(-.062,-.083),(-.020,-.020),(.020,-.020),(.062,-.083),(.105,-.081),(.140,-.028),(.156,.0)]; vs=[];fs=[]
    xs=np.linspace(-9,9,61); 
    for x in xs:
        for z,y in pr: vs.append((x,RY+y+.012*math.sin(x*1.7),RZ+z*.98+.010*math.sin(x*.9+1)))
    k=len(pr); fs=[(i*k+j,(i+1)*k+j,(i+1)*k+j+1,i*k+j+1) for i in range(len(xs)-1) for j in range(k-1)]; o=mesh('rail',vs,fs,GALV,smooth=True); q=o.modifiers.new('s','SOLIDIFY'); q.thickness=.005
    for x in (-7.3,-5.4,-3.5,-1.75,0,1.75,3.5,5.4,7.3): box(x-.09,x+.09,RY+.03,RY+.23,-.3,RZ+.115,WOODP,bev=.012)
def blades(n_,area,hmin,hmax,cols,lean,seed,wid=.004,clump=0):
    rg=np.random.default_rng(seed); x0,x1,y0,y1,pw=area; y=1/((1/y1**pw)+rg.random(n_)*(1/y0**pw-1/y1**pw))**(1/pw); hw=np.clip(y*1.32,0,None); x=rg.uniform(-1,1,n_)*hw; ok=(x>x0)&(x<x1); x,y=x[ok],y[ok]
    if clump: q=np.sin(x*1.9+np.sin(y*1.3))*np.sin(y*2.1+x*.6); ok=rg.random(len(x))<.55+.45*q; x,y=x[ok],y[ok]
    return x,y,rg
def grass(n_,area,hmin,hmax,colA,colB,lean,seed,wid=.004,skip=None,head=True):
    x,y,rg=blades(n_,area,hmin,hmax,None,lean,seed)
    if skip is not None: k=~skip(x,y); x,y=x[k],y[k]
    N=len(x); h=rg.uniform(hmin,hmax,N)*(1+.35*np.sin(x*.8+y*.33)*np.sin(y*.51)); wd=wid*(1+y/7)*rg.uniform(.7,1.3,N); an=rg.uniform(0,2*np.pi,N); lx=lean*h*rg.uniform(.5,1.3,N)+rg.normal(0,.10,N)*h; ly=rg.normal(0,.12,N)*h; SG=4; P=np.empty((N,SG*2+1,3),np.float32); dx,dy=np.cos(an)*wd,np.sin(an)*wd*.4
    for i in range(SG+1):
        t=i/SG; cx=x+lx*t*t; cy=y+ly*t*t; cz=h*(t-.18*t*t*abs(lean)); q=(1-t*.75) if not head else (1-.6*t if t<.6 else (1.9 if t<.99 else 0))
        if i<SG: P[:,i*2]=np.stack([cx-dx*q,cy-dy*q,cz],-1); P[:,i*2+1]=np.stack([cx+dx*q,cy+dy*q,cz],-1)
        else: P[:,SG*2]=np.stack([cx,cy,cz],-1)
    K=SG*2+1; b_=np.arange(N)[:,None]*K; quads=np.concatenate([b_+np.array([i*2,i*2+1,i*2+3,i*2+2]) for i in range(SG-1)]); tri=b_+np.array([SG*2-2,SG*2-1,SG*2]); me=bpy.data.meshes.new('g'); me.vertices.add(N*K); me.vertices.foreach_set('co',P.reshape(-1)); nl=len(quads)*4+len(tri)*3; me.loops.add(nl); me.loops.foreach_set('vertex_index',np.concatenate([quads.reshape(-1),tri.reshape(-1)]).astype(np.int32)); me.polygons.add(len(quads)+len(tri)); me.polygons.foreach_set('loop_start',np.concatenate([np.arange(len(quads))*4,len(quads)*4+np.arange(len(tri))*3]).astype(np.int32)); me.update()
    ca=me.color_attributes.new('c','FLOAT_COLOR','POINT'); m1=rg.random(N)[:,None]; m2=.5+.5*np.sin(x*.21+1)*np.sin(y*.09+x*.05); m1=np.clip(m1*.7+m2[:,None]*.45,0,1); C=np.empty((N,K,4),np.float32); base=np.array(colA)*(1-m1)+np.array(colB)*m1; tt=np.array([i//2/SG for i in range(K-1)]+[1.])[None,:,None]; C[...,:3]=base[:,None,:]*(.40+.75*tt); C[...,3]=1; ca.data.foreach_set('color',C.reshape(-1))
    o=bpy.data.objects.new('g',me); S.collection.objects.link(o); m,n,l=mat('grass'); at_=n.new('ShaderNodeVertexColor'); at_.layer_name='c'; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.55; b.inputs['Specular IOR Level'].default_value=.3; l.new(at_.outputs[0],b.inputs['Base Color']); tr=n.new('ShaderNodeBsdfTranslucent'); l.new(at_.outputs[0],tr.inputs[0]); mx=n.new('ShaderNodeMixShader'); mx.inputs[0].default_value=.35; l.new(b.outputs[0],mx.inputs[1]); l.new(tr.outputs[0],mx.inputs[2]); l.new(mx.outputs[0],n['Material Output'].inputs[0]); me.materials.append(m); return o
DRY,GOLD,GREEN=(.20,.135,.060),(.46,.315,.125),(.105,.125,.042)
RW=3.6
if MODE=='rail': grass(26000,(-9,9,2.05,3.0,.6),.28,.62,GREEN,GOLD,.42,7,.0032)
if MODE=='ground':
    gm=noise_col('field',[(.085,.070,.030),(.22,.155,.066),(.36,.25,.10)],.06,det=14,ro=.72,stretch=(1,.32,1),rough=.95,bump=.0); bpy.ops.mesh.primitive_plane_add(size=1,location=(0,4000,-.02),scale=(1,1,1)); o=bpy.context.object; o.scale=(16000,8200,1); o.data.materials.append(gm)
    # the road runs straight at the storm
    asp=noise_col('asphalt',[(.030,.031,.033),(.052,.052,.054),(.085,.083,.080)],3.,det=14,ro=.75,rough=.62,bump=.5,bd=.006); bpy.ops.mesh.primitive_plane_add(size=1,location=(0,2003.4,.0)); o=bpy.context.object; o.scale=(RW*2,4000,1); o.data.materials.append(asp)
    bpy.ops.mesh.primitive_plane_add(size=1,location=(0,4.6,.001)); o=bpy.context.object; o.scale=(60,1.7,1); o.data.materials.append(noise_col('gravel',[(.11,.095,.075),(.20,.175,.14),(.30,.27,.22)],22,det=8,rough=.95,bump=.9,bd=.03))
    yel=noise_col('yel',[(.10,.075,.03),(.52,.33,.025),(.62,.40,.03)],5,det=9,ro=.7,rough=.6,bump=.1); whi=noise_col('whi',[(.12,.12,.12),(.50,.50,.47),(.62,.62,.58)],5,det=9,ro=.7,rough=.6,bump=.1)
    for i in range(80): y=8+i*9; box(-.07,.07,y,y+3.6,.002,.006,yel,bev=0)
    for x in(-RW+.22,RW-.22): box(x-.06,x+.06,5.6,2500,.002,.006,whi,bev=0)
    sk=lambda x,y: (np.abs(x)<RW+.12+.25*np.sin(y*1.7)*.5)|((y<5.7))
    grass(420000,(-400,400,5.6,170,.75),.30,.66,DRY,GOLD,.55,3,.0040,sk); grass(120000,(-400,400,5.6,60,.7),.16,.36,GREEN,DRY,.45,5,.0045,sk)
    # telegraph poles beside the road, a fence, a farm with a wind pump far off
    pw=WOODP
    for i in range(1,17):
        y=17+i*26; x=-7.6; rod((x,y,-.2),(x+.05,y,8.2),.12,pw,10); box(x-1.05,x+1.05,y-.05,y+.05,7.35,7.5,pw,bev=0)
        for k,dx in enumerate((-.95,-.4,.4,.95)):
            if i<16:
                p=[V((x+dx,y+26*t,7.6-1.1*4*t*(1-t))) for t in [j/10 for j in range(11)]]
                for a_,b_ in zip(p,p[1:]): rod(a_,b_,.011,pw,4)
    for s in(-1,1):
        for i in range(60): y=9+i*3.4; x=s*(6.0+.12*math.sin(i*2.1)); rod((x,y,-.1),(x+.05*math.sin(i*1.3),y,1.15),.05,pw,7)
        for z in(.55,.85,1.08): rod((s*6.,9,z),(s*6.,210,z),.006,GALV,4)
    bpy.ops.mesh.primitive_uv_sphere_add(radius=1)
    o=bpy.context.object; o.hide_render=True
    hx,hy=62,170; wall=noise_col('wall',[(.30,.28,.25),(.50,.47,.42),(.60,.57,.52)],1.2); roof=noise_col('roof',[(.06,.045,.04),(.11,.075,.06),(.15,.10,.08)],1.5); barn=noise_col('barn',[(.14,.025,.018),(.24,.045,.030),(.30,.07,.045)],1.0)
    def house(x,y,a,b,h,rr,mw,mr): mesh('h',[(x-a,y-b,0),(x+a,y-b,0),(x+a,y+b,0),(x-a,y+b,0),(x-a,y-b,h),(x+a,y-b,h),(x+a,y+b,h),(x-a,y+b,h),(x-a,y,h+rr),(x+a,y,h+rr)],[(0,1,5,4),(1,2,6,9,5),(2,3,7,6),(3,0,4,8,7)],mw); mesh('r',[(x-a-.4,y-b-.5,h-.3),(x+a+.4,y-b-.5,h-.3),(x+a+.4,y,h+rr+.1),(x-a-.4,y,h+rr+.1),(x-a-.4,y+b+.5,h-.3),(x+a+.4,y+b+.5,h-.3)],[(0,1,2,3),(3,2,5,4)],mr)
    house(hx,hy,5.5,4,5.2,3,wall,roof); house(hx+20,hy+12,8,6,6,4.5,barn,roof); lathe([(2.2,0),(2.2,11),(0,13)],GALV,Matrix.Translation((hx+33,hy+10,0)),24)
    leaf=noise_col('leaf',[(.018,.026,.010),(.045,.055,.020),(.085,.090,.035)],1.5,rough=.9,bump=1.,bd=.5)
    for i in range(150):
        far=i>30; y=rg.uniform(600,1500) if far else rg.uniform(165,200); x=rg.uniform(-1.3,1.3)*y if far else rg.choice([hx-14+rg.uniform(-4,5),hx+9+rg.uniform(-3,3),hx+44+rg.uniform(-3,8)]); R=rg.uniform(5,10) if far else rg.uniform(2.,3.6)
        if abs(x)<30: continue
        for k in range(3 if far else 6): bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=2,radius=R*rg.uniform(.5,.9),location=(x+rg.uniform(-1,1)*R*(2.5 if far else .8),y+rg.uniform(-1,1)*R*.6,R*rg.uniform(.4,1.3))); o=bpy.context.object; o.scale=(1.1,1,.9); o.data.materials.append(leaf); d=o.modifiers.new('d','DISPLACE'); tx=bpy.data.textures.new('t','CLOUDS'); tx.noise_scale=R*.4; d.texture=tx; d.strength=R*.6
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print(MODE,round(time.time()-t0,1))

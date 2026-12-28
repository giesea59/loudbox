# the smithy, seen by the one who stands at the anvil: python3 smithy.py LAYER PASS spp width out
# LAYER: far (the hall), near (all that is within reach), PASS: hall (the hall's own light), fire (the furnace), iron (hot iron on the anvil), pour (the great ladle), depth; or LAYER json
import bpy,sys,math,random,time,json
import numpy as np
from mathutils import Vector as V, Matrix, Euler
LAYER,PASS,SPP,WID,OUT=sys.argv[1],sys.argv[2],int(sys.argv[3]),int(sys.argv[4]),sys.argv[5]; t0=time.time(); r=random.Random(4); rg=np.random.default_rng(4); fs=open('/home/user/lab/fg/forge.py').read()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=6; S.cycles.sample_clamp_indirect=5; S.render.film_transparent=LAYER!='far'
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.render.image_settings.color_mode='RGBA'; S.view_settings.view_transform='Raw'
AS,TALL,FO,PI,EZ=2.6,1.46,1.0,math.radians(10),1.62
co_=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',co_); S.collection.objects.link(cam); S.camera=cam; cam.location=(0,0,EZ); cam.rotation_euler=(math.pi/2-PI,0,0); co_.sensor_fit='HORIZONTAL'; co_.sensor_width=36; co_.lens=FO/AS*36; co_.clip_start=.05; co_.clip_end=400
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2; c_,s_=math.cos(PI),math.sin(PI)
def eye(p): x,y,z=p; z-=EZ; return (x,y*c_-z*s_,y*s_+z*c_)
def pic(p): x,y,z=eye(p); return (FO*x/y,.5-FO*z/y)
exec(fs[fs.index("def mat(n):"):fs.index("WORK=stuff(")]); st=open('/home/user/lab/st/storm.py').read(); exec(st[st.index("def noise_col("):st.index("GALV=")])
def T(x,y,z): return Matrix.Translation((x,y,z))
def R_(a,ax): return Matrix.Rotation(math.radians(a),4,ax)
FACE=R_(90,'X')
# ---------- stuffs
def stone(n_,c1,c2,sc=1.,ro=.78,bump=.55,di=.02,wet=.0):   # hewn stone: chisel marks, chips, soot; darker in its hollows
    m,n,l=mat(n_); b=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); oi=n.new('ShaderNodeObjectInfo'); ad=n.new('ShaderNodeVectorMath'); ad.operation='ADD'; k=n.new('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs[0].default_value=(17,29,11); l.new(oi.outputs['Random'],k.inputs['Scale']); l.new(tc.outputs['Object'],ad.inputs[0]); l.new(k.outputs[0],ad.inputs[1])
    def noi(s,d,r_,t='ShaderNodeTexNoise'): q=n.new(t); q.inputs['Scale'].default_value=s*sc; q.inputs['Detail'].default_value=d; q.inputs['Roughness'].default_value=r_; l.new(ad.outputs[0],q.inputs[0]); return q
    a=noi(2.2,12,.66); f=noi(26,8,.7); rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements; e[0].position=.34; e[0].color=(*c1,1); e[1].position=.68; e[1].color=(*c2,1); l.new(a.outputs[0],rp.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.55; rv=n.new('ShaderNodeMapRange'); rv.inputs[1].default_value=0; rv.inputs[2].default_value=1; rv.inputs[3].default_value=.62; rv.inputs[4].default_value=1.12; l.new(oi.outputs['Random'],rv.inputs[0]); l.new(rp.outputs[0],mx.inputs[6]); cb=n.new('ShaderNodeCombineColor'); [l.new(rv.outputs[0],cb.inputs[i]) for i in range(3)]; l.new(cb.outputs[0],mx.inputs[7]); be=n.new('ShaderNodeBevel'); be.samples=4; be.inputs[0].default_value=.014/sc**.5; g2=n.new('ShaderNodeNewGeometry'); do=n.new('ShaderNodeVectorMath'); do.operation='DOT_PRODUCT'; l.new(be.outputs[0],do.inputs[0]); l.new(g2.outputs['Normal'],do.inputs[1]); em_=n.new('ShaderNodeMapRange'); em_.inputs[1].default_value=.995; em_.inputs[2].default_value=.90; l.new(do.outputs['Value'],em_.inputs[0]); m2=n.new('ShaderNodeMix'); m2.data_type='RGBA'; m2.inputs[7].default_value=(*[min(1,c*2.1) for c in c2],1); sc_=n.new('ShaderNodeMath'); sc_.operation='MULTIPLY'; sc_.inputs[1].default_value=.65; l.new(em_.outputs[0],sc_.inputs[0]); l.new(sc_.outputs[0],m2.inputs[0]); l.new(mx.outputs[2],m2.inputs[6]); l.new(m2.outputs[2],b.inputs['Base Color'])
    ge=n.new('ShaderNodeNewGeometry'); vo=n.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=5*sc; l.new(ad.outputs[0],vo.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[2].default_value=.05; l.new(vo.outputs[0],mr.inputs[0])
    wv=n.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=9*sc; wv.inputs['Distortion'].default_value=5; wv.inputs['Detail'].default_value=3; l.new(ad.outputs[0],wv.inputs[0]); sm=n.new('ShaderNodeMath'); sm.operation='MULTIPLY_ADD'; sm.inputs[1].default_value=.22; l.new(wv.outputs[1],sm.inputs[0]); l.new(f.outputs[0],sm.inputs[2]); s2=n.new('ShaderNodeMath'); s2.operation='MULTIPLY_ADD'; s2.inputs[1].default_value=1.2; l.new(a.outputs[0],s2.inputs[0]); l.new(sm.outputs[0],s2.inputs[2]); s3=n.new('ShaderNodeMath'); s3.operation='MULTIPLY_ADD'; s3.inputs[1].default_value=.25; l.new(mr.outputs[0],s3.inputs[0]); l.new(s2.outputs[0],s3.inputs[2])
    bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=di; l.new(s3.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); r2=n.new('ShaderNodeMapRange'); r2.inputs[1].default_value=.35; r2.inputs[2].default_value=.65; r2.inputs[3].default_value=ro-.22-wet; r2.inputs[4].default_value=ro+.08; l.new(f.outputs[0],r2.inputs[0]); l.new(r2.outputs[0],b.inputs['Roughness']); return m
STN=stone('stn',(.040,.040,.044),(.125,.118,.112)); STD=stone('std',(.026,.026,.030),(.080,.076,.074),1.2,.70); STB=stone('stb',(.060,.056,.052),(.175,.158,.138),.8,.72); BIG=stone('big',(.050,.053,.060),(.135,.135,.142),.16,.80,.8,.12); FLO=stone('flo',(.036,.036,.040),(.095,.090,.086),.35,.42,.4,.05,.10)
IRON=stuff('iron',(.060,.055,.052),.46,.85,.6,38,.45,(.15,.110,.080),.0030); BLKI=stuff('blki',(.028,.026,.025),.42,.80,.55,44,.35,(.060,.046,.036),.0028); STEEL=stuff('steel',(.20,.19,.185),.36,1.,.30,30,.28,None,.0016); BRASS=stuff('brass',(.62,.36,.13),.26,1.,.30,34,.45,(.30,.17,.07),.0014); OAK=noise_col('oak',[(.045,.024,.012),(.105,.058,.028),(.17,.10,.052)],7,det=11,ro=.7,stretch=(1,1,.10),rough=.62,bump=.45,bd=.004); LEA=stuff('lea',(.10,.045,.022),.55,0,.5,60,.35,None,.002)
def em(n_,col,e,on=True): return glow(n_,col,e if on else 0)
H,F,I,P_=PASS in('hall','all'),PASS in('fire','all'),PASS in('iron','all'),PASS in('pour','all')
def blk(x0,x1,y0,y1,z0,z1,m,bev=.012,j=0.,seg=2): mw=T((x0+x1)/2,(y0+y1)/2,(z0+z1)/2); mw=mw@Euler([r.uniform(-j,j) for _ in range(3)]).to_matrix().to_4x4(); return mesh('b',boxm(abs(x1-x0)/2,abs(y1-y0)/2,abs(z1-z0)/2),BF,m,bev=bev,seg=seg,mw=mw)
def wall(org,ux,uz,W_,H_,th,ch,cw,m,seed,gap=.006,rough=.016,hole=None):   # courses of hewn blocks; org: lower left corner, ux/uz: which way it runs; its face looks along ux x uz
    q=random.Random(seed); ux,uz=V(ux),V(uz); nn=ux.cross(uz).normalized(); z=0; row=0
    while z<H_-.01:
        h=min(ch*q.uniform(.86,1.14),H_-z); h=H_-z if H_-z-h<ch*.45 else h; x=-(row%2)*cw*.5*q.uniform(.7,1.2)
        while x<W_:
            w=cw*q.uniform(.62,1.35); a,b=max(x,0),min(x+w,W_); x+=w
            if b-a<.03 or(hole and hole((a+b)/2,z+h/2,(b-a)/2,h/2)): continue
            d=q.uniform(0,rough); M=Matrix((( *ux,0),( *uz,0),( *nn,0),(0,0,0,1))).transposed(); hew(mesh('w',boxm((b-a)/2-gap,h/2-gap,th/2),BF,m,bev=min(.02,h*.10),seg=2,mw=Matrix.Translation(V(org)+ux*(a+b)/2+uz*(z+h/2)+nn*(d-th/2))@M@Euler((q.uniform(-.012,.012),q.uniform(-.012,.012),q.uniform(-.006,.006))).to_matrix().to_4x4()))
        z+=h; row+=1
TX={}
def hew(o,a=1.,sub=4):
    q=o.modifiers.new('s','SUBSURF'); q.subdivision_type='SIMPLE'; q.levels=q.render_levels=sub
    for k,(am,sc) in enumerate(((.020*a,.11*a),(.0065*a,.026*a))):
        t=TX.get((k,a)) or bpy.data.textures.new('hw%d%g'%(k,a),'CLOUDS'); TX[(k,a)]=t; t.noise_scale=sc; t.noise_depth=3; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=am; d.mid_level=.55; d.texture_coords='GLOBAL'
    return o
def prism(n_,rad,z0,z1,m,mw,bev=.02,tw=0,r2=None): a=[math.pi/n_+tw+i*2*math.pi/n_ for i in range(n_)]; r2=r2 or rad; return mesh('p',[(rad*math.cos(k),rad*math.sin(k),z0) for k in a]+[(r2*math.cos(k),r2*math.sin(k),z1) for k in a],[tuple(range(n_-1,-1,-1)),tuple(range(n_,2*n_))]+[(i,(i+1)%n_,n_+(i+1)%n_,n_+i) for i in range(n_)],m,bev=bev,mw=mw)
def light(kind,loc,to,e,col,size,**k): l_=bpy.data.lights.new('q',kind); o=bpy.data.objects.new('q',l_); S.collection.objects.link(o); o.location=loc; o.rotation_euler=(V(to)-V(loc)).normalized().to_track_quat('-Z','Y').to_euler(); l_.energy=e; l_.color=col; setattr(l_,'angle' if kind=='SUN' else 'shadow_soft_size' if kind in('SPOT','POINT') else 'size',size); [setattr(l_,a,b) for a,b in k.items()]; return l_
def tube(ps,rad,m,n_=14,cap=True):
    ps=[V(p) for p in ps]; secs=[]
    for i,p in enumerate(ps): d=(ps[min(i+1,len(ps)-1)]-ps[max(i-1,0)]).normalized(); u=d.cross(V((0,0,1)) if abs(d.z)<.9 else V((1,0,0))).normalized(); w_=d.cross(u); k=rad if not callable(rad) else rad(i/(len(ps)-1)); secs.append([p+u*math.cos(a)*k+w_*math.sin(a)*k for a in [j*2*math.pi/n_ for j in range(n_)]])
    return loft(secs,m,closed=cap)
def chain(p,L,w,m):   # links hanging down from p
    z=0; k=0
    while z<L: a=[(math.cos(t)*w*.5,0,math.sin(t)*w*.5+(w*.32 if math.sin(t)>0 else -w*.32)) for t in np.linspace(0,2*math.pi,21)]; M=T(p[0],p[1],p[2]-z-w*.8)@R_(90*(k%2)+r.uniform(-9,9),'Z'); tube([M@V(q) for q in a],w*.13,m,8,False); z+=w*1.36; k+=1
def rivets(ps,m,rad=.010,ax='X',a=90): [lathe([(0,rad*.62),(rad*.55,rad*.5),(rad*.95,rad*.15),(rad,0)],m,T(*p)@R_(a,ax),14) for p in ps]
exec(open('/home/user/lab/sm/hall2.py').read()); exec(open('/home/user/lab/sm/near.py').read())
if LAYER=='json': json.dump(J,open(OUT,'w'),separators=(',',':')); print({k:(v if len(str(v))<200 else '...') for k,v in J.items()}); sys.exit()
if LAYER=='far': far()
else: near()
if LAYER=='probe':   # what the iron mirrors: all round the anvil
    cam.location=(.1,1.30,1.45); cam.rotation_euler=(math.pi/2,0,0); co_.type='PANO'; (setattr(co_,'panorama_type','EQUIRECTANGULAR') if hasattr(co_,'panorama_type') else setattr(co_.cycles,'panorama_type','EQUIRECTANGULAR')); S.render.resolution_x=WID; S.render.resolution_y=WID//2; S.render.film_transparent=False
    if H: mesh('sky',boxm(9,.1,6),BF,glow('sk',(.20,.26,.42),.22),mw=T(0,12,3)); mesh('dy',boxm(.9,.1,1.8),BF,glow('dy',(.5,.72,1),4),mw=T(0,11.8,2.6)); mesh('lv',boxm(1.2,.1,.5),BF,glow('lv',(1,.4,.08),3),mw=T(0,11.8,.2)); mesh('rf',boxm(5,5,.1),BF,glow('rf',(.8,.68,.52),.10),mw=T(0,0,4.2))
for o in bpy.data.objects:
    if o.type=='MESH': o.visible_camera=(o.name.startswith('H_'))==(LAYER=='far')
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.10,.16,.26,1); w.node_tree.nodes['Background'].inputs[1].default_value=.10 if H else 0
if PASS=='depth':
    S.cycles.use_denoising=False; vl=S.view_layers[0]; vl.use_pass_z=True; m,n,l=mat('dz'); n.clear(); o_=n.new('ShaderNodeOutputMaterial'); e=n.new('ShaderNodeEmission'); cd=n.new('ShaderNodeCameraData'); l.new(cd.outputs['View Z Depth'],e.inputs[1]); l.new(e.outputs[0],o_.inputs[0]); vl.material_override=m; S.cycles.max_bounces=0; S.cycles.sample_clamp_direct=0
if len(sys.argv)>6: S.render.use_border=True; S.render.border_min_x,S.render.border_max_x,S.render.border_min_y,S.render.border_max_y=[float(x) for x in sys.argv[6].split(',')]
print('built',round(time.time()-t0,1),len(bpy.data.objects)); S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath='/home/user/lab/sm/'+OUT; bpy.ops.render.render(write_still=True); print(LAYER,PASS,round(time.time()-t0,1))

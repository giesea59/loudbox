# the things that stand in the meadow, one by one, in the same evening light: props.py <what> spp out [args]
import sys,re
src=open('/home/user/lab/mw/grass.py').read(); A0=sys.argv; WHAT=A0[1]; SP=int(A0[2]); OUT_=A0[3]; ARG=[float(a) for a in A0[4:]]
sys.argv=['x','none',str(SP),'400',OUT_]; exec(src[:src.index("# ---------- who stands where")])
S.render.film_transparent=True; fl.energy=11.; fl.size=2.4; fl.color=(.86,.88,1.); fo.location=(-1.8,-4.2,3.2); fo.rotation_euler=Vector((-1.8,-4.2,3.4)).to_track_quat('Z','Y').to_euler(); sl.energy=17.; sl.color=(1.,.60,.27); so.rotation_euler=Vector((.62,1.,.55)).to_track_quat('Z','Y').to_euler(); cam.dof.use_dof=False; cam.type='ORTHO'; cam.shift_y=0
def shot(cx,cz,w,h,pxw):
    cam.ortho_scale=max(w,h) if h>w else w; cam.sensor_fit='HORIZONTAL' if w>=h else 'VERTICAL'; co.location=(cx,-1.,cz); co.rotation_euler=(math.pi/2,0,0); S.render.resolution_x=pxw; S.render.resolution_y=round(pxw*h/w)
r=np.random.default_rng(int(ARG[0]) if ARG else 1)
def nodemat(name): m=bpy.data.materials.new(name); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def grid(m,V,c,flip=False,uv=None):
    a,b=V.shape[:2]; i,j=np.meshgrid(np.arange(a-1),np.arange(b-1),indexing='ij'); f=np.stack([i*b+j,i*b+j+1,(i+1)*b+j+1,(i+1)*b+j],-1); m.add(V,f[...,::-1] if flip else f,c if np.ndim(c)<2 else c.reshape(-1,3),uv)
def noise(x,y,s=0):
    h=lambda a,b:(np.sin(a*127.1+b*311.7+s*74.7)*43758.5453)%1; ix,iy=np.floor(x),np.floor(y); f,g=x-ix,y-iy; f=f*f*(3-2*f); g=g*g*(3-2*g); return (h(ix,iy)*(1-f)+h(ix+1,iy)*f)*(1-g)+(h(ix,iy+1)*(1-f)+h(ix+1,iy+1)*f)*g
fb=lambda x,y,s=0: noise(x,y,s)*.5+noise(x*2.1+7,y*2.1,s)*.27+noise(x*4.3+3,y*4.3,s)*.15+noise(x*8.7,y*8.7,s)*.08
def woodmat(up=False):
    m,n,l=nodemat('wood'); b=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(46.,40.,3.) if up else (3.,40.,46.); mp.inputs['Location'].default_value=(r.random()*9,r.random()*9,r.random()*9); l.new(tc.outputs['Object'],mp.inputs[0]); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.5; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.62; nz.inputs['Distortion'].default_value=.5; l.new(mp.outputs[0],nz.inputs[0])
    cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.33; e[0].color=(.24,.17,.105,1); e[1].position=.66; e[1].color=(.78,.66,.48,1); l.new(nz.outputs[0],cr.inputs[0]); n2=n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=26; n2.inputs['Detail'].default_value=5; l.new(tc.outputs['Object'],n2.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=.5; l.new(cr.outputs[0],mx.inputs[6]); c2=n.new('ShaderNodeValToRGB'); c2.color_ramp.elements[0].position=.35; c2.color_ramp.elements[0].color=(.42,.38,.33,1); c2.color_ramp.elements[1].position=.62; l.new(n2.outputs[0],c2.inputs[0]); l.new(c2.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.72; b.inputs['Specular IOR Level'].default_value=.3; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.45; bp.inputs['Distance'].default_value=.004; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
def board(m,x0,x1,z0,z1,th,rag=.008,rd=.03):
    """a plank with worn, rounded edges: front, back and rim out of one sheet"""
    nu,nv=90,50; u=np.linspace(0,1,nu); v=np.linspace(0,1,nv); U,Vv=np.meshgrid(u,v,indexing='ij'); W,H=x1-x0,z1-z0; X=x0+U*W; Z_=z0+Vv*H; X=X+(sm(.75,1,U)-sm(.25,0,U))*rag*(fb(Z_*14,U*0+3,1)-.5)*2; Z_=Z_+(sm(.7,1,Vv)-sm(.3,0,Vv))*rag*(fb(X*9,Vv*0,2)-.5)*2; ex=np.minimum(U,1-U)*W; ez=np.minimum(Vv,1-Vv)*H; d=np.minimum(ex,ez); rr=np.sqrt(np.clip(1-(1-np.clip(d/rd,0,1))**2,0,1)); y=th*.5*rr; grid(m,np.stack([X,-y,Z_],-1),(1,1,1)); grid(m,np.stack([X,y,Z_],-1),(1,1,1),True)
if WHAT=='label':      # a plate of old wood on a stick. args: seed
    m=Mesh(); board(m,-.5,.5,-.205,.205,.055,.012,.030); m.make('plate',woodmat()); m=Mesh(); board(m,-.045,.045,-1.15,.03,.05,.006,.02); s_=m.make('stick',woodmat(True)); s_.location=(.0,.05,0)
    for x in(-.0,): 
        nl=Mesh(); th=np.linspace(0,2*math.pi,17)[:-1]; t=np.linspace(0,1,5); 
        for zc in(.172,): V=np.stack([np.stack([x+np.cos(th)*.013*math.cos(q*1.57),np.full(16,-.030-.008*math.sin(q*1.57)),zc+np.sin(th)*.013*math.cos(q*1.57)],-1) for q in t]); i,j=np.meshgrid(np.arange(4),np.arange(16),indexing='ij'); j2=(j+1)%16; nl.add(V,np.stack([i*16+j,i*16+j2,(i+1)*16+j2,(i+1)*16+j],-1),(1,1,1))
        mm,n,l=nodemat('nail'); n['Principled BSDF'].inputs['Base Color'].default_value=(.13,.09,.07,1); n['Principled BSDF'].inputs['Metallic'].default_value=.8; n['Principled BSDF'].inputs['Roughness'].default_value=.55; nl.make('nail',mm)
    shot(0,-.42,1.12,1.32,560)
elif WHAT=='wheel':    # the paper wheel. args: turn in degrees, 1 for its stick alone
    a0=math.radians(ARG[0]) if ARG else 0; m=Mesh(); n_=26
    for q in range(4):
        # a quarter of the square: middle, one corner (a), the other corner rolled over into the middle (b)
        R_=.45; a_,b_=np.meshgrid(np.linspace(0,1,40)**.9*1.414,np.linspace(0,1,40),indexing='ij'); L=(1.414-a_)*b_; th=L/R_; ac=R_*1.42*np.sin(th); up=R_*.80*(1-np.cos(th))*(.35+.65*(1-a_/1.414)); V=np.stack([a_*.90,-up-.01-.05*q*.2,ac],-1); an=a0+q*math.pi/2; Rm=np.array([[math.cos(an),0,math.sin(an)],[0,1,0],[-math.sin(an),0,math.cos(an)]]); grid(m,V@Rm.T,(1,1,1),False,np.stack([a_,L],-1))
    mt,n,l=nodemat('paper'); n.clear(); at=n.new('ShaderNodeAttribute'); at.attribute_name='st'; vm=n.new('ShaderNodeVectorMath'); vm.operation='SCALE'; vm.inputs[3].default_value=5.2; l.new(at.outputs['Vector'],vm.inputs[0]); fr=n.new('ShaderNodeVectorMath'); fr.operation='FRACTION'; l.new(vm.outputs[0],fr.inputs[0]); di=n.new('ShaderNodeVectorMath'); di.operation='DISTANCE'; di.inputs[1].default_value=(.5,.5,0); l.new(fr.outputs[0],di.inputs[0]); lt=n.new('ShaderNodeMath'); lt.operation='LESS_THAN'; lt.inputs[1].default_value=.24; l.new(di.outputs['Value'],lt.inputs[0])
    c1=n.new('ShaderNodeMix'); c1.data_type='RGBA'; l.new(lt.outputs[0],c1.inputs[0]); c1.inputs[6].default_value=(.70,.045,.028,1); c1.inputs[7].default_value=(.86,.78,.62,1); ge=n.new('ShaderNodeNewGeometry'); c2=n.new('ShaderNodeMix'); c2.data_type='RGBA'; l.new(ge.outputs['Backfacing'],c2.inputs[0]); c2.inputs[6].default_value=(.88,.76,.50,1); l.new(c1.outputs[2],c2.inputs[7]); d_=n.new('ShaderNodeBsdfDiffuse'); t_=n.new('ShaderNodeBsdfTranslucent'); l.new(c2.outputs[2],d_.inputs[0]); l.new(c1.outputs[2],t_.inputs[0]); a_=n.new('ShaderNodeMixShader'); a_.inputs[0].default_value=.34; l.new(d_.outputs[0],a_.inputs[1]); l.new(t_.outputs[0],a_.inputs[2]); o_=n.new('ShaderNodeOutputMaterial'); l.new(a_.outputs[0],o_.inputs[0])
    if not(len(ARG)>1 and ARG[1]): m.make('wheel',mt)
    if not(len(ARG)>1 and ARG[1]):
        bpy.ops.mesh.primitive_uv_sphere_add(radius=.085,location=(0,-.80,0),segments=32,ring_count=16); pb=bpy.context.object; bpy.ops.object.shade_smooth(); mm,n,l=nodemat('pin'); n['Principled BSDF'].inputs['Base Color'].default_value=(.75,.52,.16,1); n['Principled BSDF'].inputs['Metallic'].default_value=1; n['Principled BSDF'].inputs['Roughness'].default_value=.25; pb.data.materials.append(mm)
    if len(ARG)>1 and ARG[1]: m=Mesh(); board(m,-.045,.045,-3.2,.08,.09,.004,.04); m.make('st',woodmat(True))
    shot(0,0 if not(len(ARG)>1 and ARG[1]) else -1.6,2.5,2.5 if not(len(ARG)>1 and ARG[1]) else 3.4,360 if not(len(ARG)>1 and ARG[1]) else 180)
elif WHAT=='daisy':    # from the front, its middle large enough for a letter
    B=frame((r.normal()*.12,-1,r.normal()*.12+.10)); N_=int(12+r.random()*4)
    for i in range(N_*2): a=i*2*math.pi/N_+(.17 if i>=N_ else 0)+r.normal()*.06; Rr=B@rot([0,0,1],a); F=np.stack([Rr[:,0],Rr[:,2],Rr[:,1]],1); petal(pet,B[:,2]*(-.02 if i>=N_ else 0)+F[:,2]*.24,F,.70+.12*r.random(),.150+.02*r.random(),.18+r.normal()*.14,(.84,.83,.72),(.93,.92,.88),10,6,.05,.60)
    for i in range(1500): a=i*2.39996; s=math.sqrt(i/1500); o=B@np.array([math.cos(a)*s*.40,math.sin(a)*s*.40,.10*(1-s*s)]); seed(core,o,B@np.array([math.cos(a)*s*.5,math.sin(a)*s*.5,1]),.045,.0125,np.array([.90,.52,.03])*(.8+.35*r.random())*(1 if s<.85 else .75),5,3)
    pet.make('pet',leafmat('pet',.40,.45,.05,.10,5)); core.make('core',leafmat('core',.25,.5,.04,0)); shot(0,0,2.1,2.1,300)
elif WHAT=='stem':     # what stays of a dandelion: its stalk, the small leaves under the head and the pitted ball the seeds sit on. The ball stands at 0, its radius is .15
    t=np.linspace(0,1,40); p=np.stack([.10*np.sin(t*2.2)*t*1.4,t*0,-.13-t*5.2],1); tube(grass,p,.052+.012*t,np.stack([.34+.06*(1-t),.42-.04*t,.14+.02*t],1),14)
    for i in range(700): z=1-2*(i+.5)/700; a=i*2.39996; s=math.sqrt(1-z*z); v=np.array([math.cos(a)*s,math.sin(a)*s,z]); seed(core,v*.118*np.array([1,1,.86]),v,.030,.0095,np.array([.72,.62,.42])*(.75+.4*r.random()),5,3)
    for i in range(15): a=i*2.39996; Fm=np.array([math.cos(a),math.sin(a),-1.0+.9*r.random()]); f=Fm/np.linalg.norm(Fm); B=frame(f); F=np.stack([B[:,0],np.cross(f,B[:,0]),f],1); petal(grass,np.array([0,0,-.10]),F,.34+.10*r.random(),.030,.5+.6*r.random(),(.20,.27,.07),(.34,.32,.12),10,4,.10,.7)
    grass.make('g',leafmat('grass',.35,.4,.10)); core.make('core',leafmat('core',.35,.6,.03,0)); shot(0,-1.7,1.2,4.2,300)
elif WHAT=='bug':      # a ladybird, seen a little from above, looking to the right
    def lump(m,c,rx,ry,rz,col,n=64,k=40,cut=-1.):
        a=np.linspace(0,2*math.pi,n); b=np.linspace(math.asin(max(-1,cut)),math.pi/2,k); A_,B_=np.meshgrid(a,b,indexing='ij'); V=np.stack([np.cos(A_)*np.cos(B_)*rx+c[0],np.sin(A_)*np.cos(B_)*ry+c[1],np.sin(B_)*rz+c[2]],-1); grid(m,V,col(V) if callable(col) else np.broadcast_to(np.array(col),V.shape).copy()); return V
    def shell(V):
        x,y,z=V[...,0],V[...,1],V[...,2]; c=np.broadcast_to(np.array([.62,.030,.010]),V.shape).copy(); k=np.abs(y)<.014; 
        for sx,sy,q in((.02,.30,.13),(-.28,.36,.12),(-.42,.15,.10),(.30,.24,.11),(.0,.62,.10),(.36,0,.13)):
            for g in(1,-1): k|=((x-sx)**2+(y-sy*g)**2*1.2)<q*q
        c[k]=(.012,.010,.010); return c
    m=Mesh(); lump(m,(0,0,0),.62,.50,.46,shell,240,120,0.); lump(m,(.50,0,.02),.24,.34,.26,(.013,.011,.011)); lump(m,(.70,0,-.02),.13,.17,.15,(.013,.011,.011)); lump(m,(0,0,0),.60,.47,-.08,(.02,.015,.012),40,8,0.)
    for g in(1,-1): lump(m,(.55,-.21*g,.13),.085,.075,.06,(.80,.76,.66),20,10); lump(m,(.745,-.10*g,.05),.030,.030,.030,(.8,.78,.7),16,8)
    mm,n,l=nodemat('shell'); at=n.new('ShaderNodeAttribute'); at.attribute_name='col'; b=n['Principled BSDF']; l.new(at.outputs['Color'],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.16; b.inputs['Coat Weight'].default_value=.6; b.inputs['Coat Roughness'].default_value=.05; o1=m.make('bug',mm); lg=Mesh()
    for x,a in((.38,.5),(.08,0.),(-.25,-.45)):
        for g in(1,-1): tube(lg,np.array([[x,.30*g,.0],[x+a*.16,.52*g,.06],[x+a*.34,.66*g,-.12],[x+a*.42,.70*g,-.15]]),np.array([.030,.026,.018,.012]),(.015,.012,.011),6)
    for g in(1,-1): tube(lg,np.array([[.78,-.08*g,.02],[.90,-.17*g,.07],[.99,-.22*g,.05]]),np.array([.012,.010,.018]),(.03,.02,.015),6)
    o2=lg.make('legs',mm); q=Vector((0,0,0))
    for o in(o1,o2): o.rotation_euler=(math.radians(48),0,0)
    shot(.04,0,2.15,1.65,260)
if WHAT=='fence':    # two old rails between two posts, sunk in the grass
    from math import sin
    def rail(x0,x1,z,h,sag,seed_):
        m=Mesh(); global r; r=np.random.default_rng(seed_); nu,nv=260,40; U,Vv=np.meshgrid(np.linspace(0,1,nu),np.linspace(0,1,nv),indexing='ij'); X_=x0+U*(x1-x0); edge=.05*(fb(U*26+seed_,U*0+Vv.round()*9,3)-.5)*2+.035*(fb(U*90,Vv.round()*5,4)-.5); Z_=z-sag*np.sin(U*math.pi)+(Vv-.5)*h+edge*np.abs(Vv-.5)*2; d=np.minimum(Vv,1-Vv)*h; rr=np.sqrt(np.clip(1-(1-np.clip(d/.07,0,1))**2,0,1)); y=.10*rr+.02*fb(U*40,Vv*6,5)
        grid(m,np.stack([X_,-y,Z_],-1),(1,1,1)); grid(m,np.stack([X_,y,Z_],-1),(1,1,1),True); mt=woodmat(); [setattr(q,'default_value',(.55,9.,10.)) for nd in mt.node_tree.nodes if nd.type=='MAPPING' for q in [nd.inputs['Scale']]]; m.make('rail',mt)
    rail(-5.2,5.2,1.02,1.02,.05,3); rail(-5.05,5.1,-.42,.80,.04,8)
    for x,t in((-4.55,.03),(4.6,-.04)):
        m=Mesh(); board(m,-.30,.30,-4.2,1.95,.50,.05,.10); mt=woodmat(True); [setattr(q,'default_value',(9.,9.,.6)) for nd in mt.node_tree.nodes if nd.type=='MAPPING' for q in [nd.inputs['Scale']]]; o_=m.make('post',mt); o_.location=(x,.28,0); o_.rotation_euler=(0,t,0)
        for z in(1.05,-.40): bpy.ops.mesh.primitive_uv_sphere_add(radius=.055,location=(x,-.10,z),segments=16,ring_count=8); q=bpy.context.object; q.scale=(1,.5,1); mm,n,l=nodemat('n'); n['Principled BSDF'].inputs['Base Color'].default_value=(.08,.05,.04,1); n['Principled BSDF'].inputs['Metallic'].default_value=.7; q.data.materials.append(mm)
    shot(0,-.55,10.9,5.2,1300)
if WHAT=='leaf':    # a dry leaf lying across the air, wide enough for a name. args: which
    q_=int(ARG[0]); KIN=[((.66,.46,.20),(.44,.22,.08)),((.62,.52,.19),(.46,.27,.09)),((.66,.38,.14),(.40,.15,.06)),((.70,.52,.27),(.50,.30,.13)),((.52,.50,.16),(.52,.33,.10)),((.68,.42,.17),(.36,.17,.07))][q_%6]
    nu,nv=900,320; u,v=np.meshgrid(np.linspace(-1,1,nu),np.linspace(-1,1,nv),indexing='ij'); sk=r.normal()*.10; pw=1.9+.7*r.random(); us=np.where(u<sk,(u-sk)/(1+sk),(u-sk)/(1-sk)); H_=.315*np.clip(1-np.abs(us)**pw,0,1)**(.70+.12*r.random())
    side=v<0; H_=H_*(1+.10*(np.where(side,1,-1))*r.normal()*np.sin(u*2+1)); tooth=(np.abs(((u*13+np.where(side,.3,.0)+.15*np.sin(u*9))%1)-.25)); edge=.014*(fb(u*7,np.where(side,3.,8.),q_)-.5)*2-.009*tooth+.006*(fb(u*40,np.where(side,1.,5.),q_+3)-.5); bend=.035*np.sin(u*1.9+r.random()*6)
    y0=v*(H_+edge*np.clip(H_*9,0,1)*np.abs(v)**3); X_=u*.99; Zc=bend+y0
    # the ribs: they leave the middle at a slant and bow toward the tip
    av=np.abs(y0); nr=9.+r.random()*1.5; w=(u*1.02-av*1.05-av*av*1.1+.012*np.sin(av*40+u*7))*nr/2+np.where(side,.0,.42)+r.random(); f=np.abs((w+.5)%1-.5)*2/nr*2; rib=np.exp(-(f/.0135)**2)*(1-.55*np.clip(av/.32,0,1)); mid=np.exp(-(y0/(.0085-.0045*(u+1)/2))**2); quilt=np.clip(f*nr/2,0,1); quilt=np.sin(quilt*math.pi/2)
    cup=(.10+.10*r.random())*(1 if q_%2 else -1); curl=r.normal(size=4)
    Y_=-cup*np.abs(v)**1.6*H_*2.2-.10*(curl[0]*u**2*.6+curl[1]*.5*u**3)-.015*quilt*np.clip(H_*5,0,1)*np.clip((1-np.abs(v))*6,0,1)+.05*np.sin(u*(6+2*r.random())+np.where(side,0,2.)+curl[2])*np.abs(v)**2.5*H_*3-.010*mid
    Zc=Zc*(1-.05*np.abs(v)**3)
    n1=fb(u*3+q_*3,y0*7,q_); n2=fb(u*11,y0*26+q_,q_+5); n3=fb(u*34,y0*80,q_+7); a_=np.array(KIN[0]); b_=np.array(KIN[1]); ed=np.clip(np.abs(v)**7*.9+np.clip(np.abs(u)-.72,0,1)*2.2,0,1); t=np.clip(ed*(.45+1.1*n1)+np.clip(n1-.60,0,1)*2.2*np.clip(ed+.35,0,1),0,1)[...,None]; c=a_*(1-t)+b_*t; c=c*(.80+.24*n2+.16*n3)[...,None]; c=c*(1-.50*np.clip(rib+mid,0,1))[...,None]+np.array([.36,.21,.09])*(.42*np.clip(rib+mid,0,1))[...,None]
    sp=np.clip((fb(u*24+q_*7,y0*24,q_+11)-.70)*9,0,1)*np.clip(ed+.12,0,1); c=c*(1-.6*sp[...,None]); m=Mesh(); grid(m,np.stack([X_,Y_,Zc],-1),np.clip(c,0,1)); mt,n,l=nodemat('leaf'); n.clear(); at=n.new('ShaderNodeAttribute'); at.attribute_name='col'; tc=n.new('ShaderNodeTexCoord'); vo=n.new('ShaderNodeTexVoronoi'); vo.feature='DISTANCE_TO_EDGE'; vo.inputs['Scale'].default_value=34; vo.inputs['Randomness'].default_value=.9; l.new(tc.outputs['Object'],vo.inputs['Vector']); ra=n.new('ShaderNodeMapRange'); ra.inputs['From Max'].default_value=.10; ra.inputs['To Min'].default_value=.74; l.new(vo.outputs['Distance'],ra.inputs['Value'])
    mu=n.new('ShaderNodeVectorMath'); mu.operation='SCALE'; l.new(at.outputs['Color'],mu.inputs[0]); l.new(ra.outputs[0],mu.inputs[3]); bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.35; bp.inputs['Distance'].default_value=.006; l.new(ra.outputs[0],bp.inputs['Height']); sa=n.new('ShaderNodeHueSaturation'); sa.inputs['Saturation'].default_value=.86; sa.inputs['Value'].default_value=.62; l.new(mu.outputs[0],sa.inputs['Color'])
    d_=n.new('ShaderNodeBsdfDiffuse'); t_=n.new('ShaderNodeBsdfTranslucent'); g_=n.new('ShaderNodeBsdfGlossy'); g_.inputs['Roughness'].default_value=.42; l.new(mu.outputs[0],d_.inputs[0]); l.new(sa.outputs[0],t_.inputs[0]); [l.new(bp.outputs[0],q.inputs['Normal']) for q in(d_,t_,g_)]; a1=n.new('ShaderNodeMixShader'); a1.inputs[0].default_value=.50; l.new(d_.outputs[0],a1.inputs[1]); l.new(t_.outputs[0],a1.inputs[2]); a2=n.new('ShaderNodeMixShader'); a2.inputs[0].default_value=.045; l.new(a1.outputs[0],a2.inputs[1]); l.new(g_.outputs[0],a2.inputs[2]); o_=n.new('ShaderNodeOutputMaterial'); l.new(a2.outputs[0],o_.inputs[0]); m.make('leaf',mt)
    i0=np.argmin(np.abs(u[:,0]+.96)); p0=np.array([X_[i0,nv//2],Y_[i0,nv//2],Zc[i0,nv//2]]); t=np.linspace(0,1,14)[:,None]; st=Mesh(); tube(st,p0+np.array([-.17,-.02,0])*t+np.array([0,0,.07*(1 if q_%3 else -1)])*t**2,np.linspace(.011,.0085,14),(.30,.16,.07),8); st.make('stalk',leafmat('grass',.35,.4,.10)); shot(-.07,0,2.24,.76,int(ARG[1]) if len(ARG)>1 else 780)
S.render.filepath=OUT_; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; bpy.ops.render.render(write_still=True)

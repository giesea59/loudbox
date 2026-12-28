# the meadow, seen by somebody who lies in it: grass.py all|far|mid|near|fore spp width out [samples of dirt]
import bpy,sys,math,random,time
import numpy as np
A=sys.argv; MODE=A[1]; SPP=int(A[2]); WID=int(A[3]); OUT=A[4]; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=8; S.cycles.transparent_max_bounces=16; S.cycles.sample_clamp_indirect=6
S.render.threads_mode='FIXED'; S.render.threads=4; S.view_settings.view_transform='Standard'
FW,FH=2160.,900.; F0=1650.   # the picture in window units (900 high), the lens in the same
HOR=.60; CZ=.215             # where the horizon stands, how high the eye is
S.render.resolution_x=WID; S.render.resolution_y=round(WID*FH/FW/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.rotation_euler=(math.pi/2,0,0); co.location=(0,0,CZ); cam.sensor_fit='HORIZONTAL'; cam.lens=F0/FW*cam.sensor_width; cam.shift_y=-(.5-HOR)*FH/FW*1.
cam.clip_start=.01; cam.clip_end=3000; cam.dof.use_dof=True; cam.dof.focus_distance=.56; cam.dof.aperture_fstop=1.5; cam.dof.aperture_blades=0
rng=np.random.default_rng(5)
def X(u,y): return (u-FW/2)/F0*y        # window place -> metres at a distance
def Z(v,y): return CZ+(HOR*FH-v)/F0*y
# ---------- light: the sun stands low behind everything
SUN=(math.radians(9.5),math.radians(6.2))   # to the right, up
sd=np.array([math.sin(SUN[0])*math.cos(SUN[1]),math.cos(SUN[0])*math.cos(SUN[1]),math.sin(SUN[1])])
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; n.clear()
def N(t,**k):
    a=n.new(t)
    for q,v in k.items(): setattr(a,q,v)
    return a
def M(op,a,b=None,c=None):
    m=n.new('ShaderNodeMath'); m.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: l.new(v,m.inputs[i])
    return m.outputs[0]
g=N('ShaderNodeNewGeometry'); sx=N('ShaderNodeSeparateXYZ'); neg=N('ShaderNodeVectorMath',operation='SCALE'); neg.inputs[3].default_value=-1; l.new(g.outputs['Incoming'],neg.inputs[0]); l.new(neg.outputs[0],sx.inputs[0])
dt=N('ShaderNodeVectorMath',operation='DOT_PRODUCT'); l.new(neg.outputs[0],dt.inputs[0]); dt.inputs[1].default_value=sd
cr=N('ShaderNodeValToRGB'); l.new(M('MULTIPLY_ADD',sx.outputs[2],1.6,.12),cr.inputs[0]); e=cr.color_ramp.elements; e[0].position=0; e[0].color=(.30,.25,.16,1); e[1].position=1; e[1].color=(.045,.085,.19,1)
for p,c in((.10,(.42,.27,.13,1)),(.13,(.95,.47,.17,1)),(.22,(.80,.40,.20,1)),(.36,(.42,.30,.30,1)),(.60,(.12,.16,.29,1))): q=e.new(p); q.color=c
# clouds: thin long veils, lit from below
mp=N('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1.3,1.3,9.); l.new(neg.outputs[0],mp.inputs[0]); nz=N('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=2.4; nz.inputs['Detail'].default_value=8; nz.inputs['Roughness'].default_value=.6; nz.inputs['Distortion'].default_value=.6; l.new(mp.outputs[0],nz.inputs[0])
cl=M('MULTIPLY',M('SMOOTH_MIN',M('MAXIMUM',M('MULTIPLY',M('SUBTRACT',nz.outputs[0],.50),4.5),0.),1.,.1),M('MINIMUM',M('MAXIMUM',M('MULTIPLY',sx.outputs[2],6.),0.),1.))
mx=N('ShaderNodeMix',data_type='RGBA'); l.new(M('MULTIPLY',cl,.75),mx.inputs[0]); l.new(cr.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.95,.42,.25,1)
lp=N('ShaderNodeLightPath'); d=M('MAXIMUM',dt.outputs['Value'],0.)
glow=M('ADD',M('ADD',M('MULTIPLY',M('POWER',d,1400.),7.),M('MULTIPLY',M('POWER',d,110.),1.5)),M('MULTIPLY',M('POWER',d,12.),.62)); disc=M('MULTIPLY',M('GREATER_THAN',d,math.cos(math.radians(.85))),34.)
add=N('ShaderNodeMix',data_type='RGBA',blend_type='ADD'); add.inputs[0].default_value=1; l.new(mx.outputs[2],add.inputs[6]); gc=N('ShaderNodeVectorMath',operation='SCALE'); gc.inputs[0].default_value=(1.,.56,.20); l.new(M('ADD',glow,M('MULTIPLY',disc,lp.outputs['Is Camera Ray'])),gc.inputs[3]); l.new(gc.outputs[0],add.inputs[7])
bg=N('ShaderNodeBackground'); l.new(add.outputs[2],bg.inputs[0]); bg.inputs[1].default_value=.62; o=N('ShaderNodeOutputWorld'); l.new(bg.outputs[0],o.inputs[0])
from mathutils import Vector
sl=bpy.data.lights.new('sun','SUN'); sl.energy=8.5 if MODE=='far' else 13.; sl.color=(1.,.55,.22); sl.angle=math.radians(1.6); so=bpy.data.objects.new('sun',sl); S.collection.objects.link(so); LE=math.radians(6.2 if MODE=='far' else 12.5); so.rotation_euler=Vector((math.sin(SUN[0])*math.cos(LE),math.cos(SUN[0])*math.cos(LE),math.sin(LE))).to_track_quat('Z','Y').to_euler()
fl=bpy.data.lights.new('fill','AREA'); fl.energy=1.0; fl.size=1.6; fl.color=(.62,.78,1.); fo=bpy.data.objects.new('fill',fl); S.collection.objects.link(fo); fo.location=(-.5,-.9,1.5); fo.rotation_euler=(Vector((-.5,-.9,1.5))-Vector((0,.6,.15))).to_track_quat('Z','Y').to_euler()
# ---------- meshes out of many small strips
class Mesh:
    def __init__(s): s.v=[];s.f=[];s.c=[];s.u=[];s.n=0
    def add(s,v,f,c,u=None): v=np.asarray(v,np.float32).reshape(-1,3); s.v.append(v); s.f.append(np.asarray(f,np.int32).reshape(-1,4)+s.n); s.c.append(np.broadcast_to(np.asarray(c,np.float32),(len(v),3))); s.u.append(np.zeros((len(v),2),np.float32) if u is None else np.asarray(u,np.float32).reshape(-1,2)); s.n+=len(v)
    def make(s,name,mat,smooth=True):
        if not s.n: return
        v=np.concatenate(s.v); f=np.concatenate(s.f); c=np.concatenate(s.c); u=np.concatenate(s.u); me=bpy.data.meshes.new(name); me.vertices.add(len(v)); me.vertices.foreach_set('co',v.ravel()); me.loops.add(len(f)*4); me.loops.foreach_set('vertex_index',f.ravel()); me.polygons.add(len(f)); me.polygons.foreach_set('loop_start',np.arange(len(f))*4)
        if smooth: me.polygons.foreach_set('use_smooth',np.ones(len(f),bool))
        me.update(calc_edges=True); a=me.color_attributes.new('col','FLOAT_COLOR','POINT'); a.data.foreach_set('color',np.concatenate([c,np.ones((len(c),1),np.float32)],1).ravel()); q=me.attributes.new('st','FLOAT2','POINT'); q.data.foreach_set('vector',u.ravel()); me.materials.append(mat); ob=bpy.data.objects.new(name,me); S.collection.objects.link(ob); return ob
def path(root,yaw,lean,L,curl,n=14,wob=0.):
    """a blade's middle line: it starts almost upright and falls over"""
    t=np.linspace(0,1,n+1); a=lean+curl*t**1.7+wob*np.sin(t*5+yaw*3)*t; ds=L/n; h=np.cumsum(np.sin(a))*ds; z=np.cumsum(np.cos(a))*ds; h-=h[0]; z-=z[0]; return np.stack([root[0]+np.cos(yaw)*h,root[1]+np.sin(yaw)*h,root[2]+z],1),t
def blade(m,root,yaw,lean,L,wd,curl,col,tip,tw=0.,n=14,fold=.35):
    p,t=path(root,yaw,lean,L,curl,n,.08); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; s0=np.array([-math.sin(yaw),math.cos(yaw),0.]); up=np.cross(d,s0); ang=tw*t+(yaw*7%1-.5)*1.; s=s0*np.cos(ang)[:,None]+up*np.sin(ang)[:,None]; nr=np.cross(s,d); w=wd*.5*np.minimum(1,.35+t*3)*np.clip(1-t**3.2,0,1)**.8
    V=np.stack([p-s*w[:,None]+nr*(w*fold)[:,None],p,p+s*w[:,None]+nr*(w*fold)[:,None]],1); i=np.arange(n)*3; f=np.concatenate([np.stack([i,i+1,i+4,i+3],1),np.stack([i+1,i+2,i+5,i+4],1)]); tt=np.repeat(t,3)[:,None]; c=np.asarray(col)*(1-tt**2)+np.asarray(tip)*tt**2; c=c*(1+.5*(1-np.minimum(1,tt*4)))
    m.add(V,f,c,np.stack([np.tile([-1,0,1],n+1),np.repeat(t*L*100,3)],1)); return p,d
def tube(m,p,r,col,k=5):
    p=np.asarray(p); n=len(p); r=np.broadcast_to(r,(n,)); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]+1e-9; a=np.cross(d,[.31,.2,.93]); a/=np.linalg.norm(a,axis=1)[:,None]+1e-9; b=np.cross(d,a); th=np.arange(k)/k*2*math.pi; V=p[:,None]+(a[:,None]*np.cos(th)[None,:,None]+b[:,None]*np.sin(th)[None,:,None])*r[:,None,None]; i,j=np.meshgrid(np.arange(n-1),np.arange(k),indexing='ij'); j2=(j+1)%k; f=np.stack([i*k+j,i*k+j2,(i+1)*k+j2,(i+1)*k+j],-1); m.add(V,f,col if np.ndim(col)<2 else np.repeat(col,k,0))
def rot(ax,an):
    ax=np.asarray(ax,float); ax=ax/np.linalg.norm(ax); K=np.array([[0,-ax[2],ax[1]],[ax[2],0,-ax[0]],[-ax[1],ax[0],0]]); return np.eye(3)+math.sin(an)*K+(1-math.cos(an))*K@K
def frame(d):
    d=np.asarray(d,float); d=d/np.linalg.norm(d); a=np.cross(d,[.2,.1,.97] if abs(d[2])<.9 else [1,0,0]); a/=np.linalg.norm(a); return np.stack([a,np.cross(d,a),d],1)
def seed(m,o,d,L,W,col,k=6,n=5):
    """a small husk: an ellipsoid with a pointed end"""
    t=np.linspace(0,1,n+1); r=np.sin(np.pi*np.clip(t,0.02,.985)**.75)*W; Fm=frame(d); th=np.arange(k)/k*2*math.pi; V=np.stack([np.cos(th)[None]*r[:,None],np.sin(th)[None]*r[:,None],np.broadcast_to(t[:,None]*L,(n+1,k))],-1)@Fm.T+o; i,j=np.meshgrid(np.arange(n),np.arange(k),indexing='ij'); j2=(j+1)%k; m.add(V,np.stack([i*k+j,i*k+j2,(i+1)*k+j2,(i+1)*k+j],-1),col)
def petal(m,o,F,L,W,cup,col,tip,n=6,k=4,crink=0.,sharp=.5):
    """a petal: F maps (across, out of the face, outward) into the world"""
    t=np.linspace(0,1,n+1); s=np.linspace(-1,1,k+1); T,Q=np.meshgrid(t,s,indexing='ij'); w=W*np.sin(np.pi*np.clip(T,0.,1)**sharp*.96+.02)**.75; a=cup*T; r=L*T; V=np.stack([Q*w,np.sin(a)*r*.5+cup*.10*L*Q**2+crink*L*np.sin(Q*7+T*9)*T*.10+crink*L*.05*np.sin(Q*17+T*5)*T,r*np.cos(a*.6)],-1)@np.asarray(F).T+o; i,j=np.meshgrid(np.arange(n),np.arange(k),indexing='ij'); K=k+1; m.add(V,np.stack([i*K+j,i*K+j+1,(i+1)*K+j+1,(i+1)*K+j],-1),(np.asarray(col)*(1-T[...,None])+np.asarray(tip)*T[...,None]).reshape(-1,3),np.stack([Q,T*L*100],-1))
def leafmat(name,trans=.5,rough=.42,gloss=.10,veins=.25,vs=9.):
    m=bpy.data.materials.new(name); m.use_nodes=True; n,l=m.node_tree.nodes,m.node_tree.links; n.clear(); at=n.new('ShaderNodeAttribute'); at.attribute_name='col'; st=n.new('ShaderNodeAttribute'); st.attribute_name='st'; sp=n.new('ShaderNodeSeparateXYZ'); l.new(st.outputs['Vector'],sp.inputs[0])
    wv=n.new('ShaderNodeMath'); wv.operation='SINE'; mu=n.new('ShaderNodeMath'); mu.operation='MULTIPLY'; mu.inputs[1].default_value=vs*3.14; l.new(sp.outputs[0],mu.inputs[0]); l.new(mu.outputs[0],wv.inputs[0]); ob=n.new('ShaderNodeTexCoord'); no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=160; no.inputs['Detail'].default_value=3; l.new(ob.outputs['Object'],no.inputs[0])
    k=n.new('ShaderNodeMath'); k.operation='MULTIPLY_ADD'; k.inputs[1].default_value=veins*.5; k.inputs[2].default_value=.72; l.new(wv.outputs[0],k.inputs[0]); k2=n.new('ShaderNodeMath'); k2.operation='MULTIPLY_ADD'; k2.inputs[1].default_value=.55; l.new(no.outputs[0],k2.inputs[0]); l.new(k.outputs[0],k2.inputs[2]); sc=n.new('ShaderNodeVectorMath'); sc.operation='SCALE'; l.new(at.outputs['Color'],sc.inputs[0]); l.new(k2.outputs[0],sc.inputs[3])
    d=n.new('ShaderNodeBsdfDiffuse'); t=n.new('ShaderNodeBsdfTranslucent'); g=n.new('ShaderNodeBsdfGlossy'); g.inputs['Roughness'].default_value=rough; l.new(sc.outputs[0],d.inputs[0]); 
    tc=n.new('ShaderNodeGamma'); tc.inputs[1].default_value=.82; l.new(sc.outputs[0],tc.inputs[0]); l.new(tc.outputs[0],t.inputs[0]); a=n.new('ShaderNodeMixShader'); a.inputs[0].default_value=trans; l.new(d.outputs[0],a.inputs[1]); l.new(t.outputs[0],a.inputs[2]); fr=n.new('ShaderNodeFresnel'); fr.inputs[0].default_value=1.38; b=n.new('ShaderNodeMixShader'); mm=n.new('ShaderNodeMath'); mm.operation='MULTIPLY'; mm.inputs[1].default_value=gloss*2.6; l.new(fr.outputs[0],mm.inputs[0]); l.new(mm.outputs[0],b.inputs[0]); l.new(a.outputs[0],b.inputs[1]); l.new(g.outputs[0],b.inputs[2]); o=n.new('ShaderNodeOutputMaterial'); l.new(b.outputs[0],o.inputs[0]); return m
GR=[((.050,.115,.018),(.17,.22,.035)),((.035,.090,.020),(.10,.17,.030)),((.075,.120,.020),(.26,.23,.05)),((.10,.115,.030),(.36,.27,.085)),((.055,.130,.012),(.13,.20,.02))]
STRAW=(.42,.30,.13)
def gcol(r): a,b=GR[r.choice(5,p=[.3,.25,.2,.1,.15])]; k=.75+.6*r.random(); return np.array(a)*k,np.array(b)*k
grass=Mesh(); husk=Mesh(); pet=Mesh(); hair=Mesh(); core=Mesh()
def stalk(r,x,y,h,kind,lean=None,yaw=None):
    """a flowering grass: foxtail, a loose panicle, or timothy"""
    yaw=r.random()*6.28 if yaw is None else yaw; lean=r.random()*.16 if lean is None else lean; p,t=path((x,y,0),yaw,lean,h,.35+.5*r.random() if kind!='tim' else .2,22,.03); mix=r.random(); c=np.array([.17,.17,.05])*(1-mix)+np.array(STRAW)*.8*mix; tube(grass,p,.00085*(1-t*.55),c,5); d=np.gradient(p,axis=0); d/=np.linalg.norm(d,axis=1)[:,None]
    if kind=='fox':     # a soft brush of long awns
        k0=15 if h>.2 else 14; q=np.linspace(k0,22,64); idx=np.clip(q.astype(int),0,21); fr=(q-idx)[:,None]; o=p[idx]*(1-fr)+p[np.minimum(idx+1,22)]*fr; dd=d[idx]; ln=.5*(1-np.abs(np.linspace(-1,1,64))**3)+.5
        for i in range(64):
            Fm=frame(dd[i])
            for j in range(4):
                a=r.random()*6.283; out=Fm@np.array([math.cos(a)*.62,math.sin(a)*.62,.80]); base=o[i]+out*.0006; seed(husk,base,out,.0034,.00062,np.array([.34,.27,.12])*(.8+.5*r.random()),4,3)
                L=(.011+.007*r.random())*ln[i]; e=base+out*.003; s=np.linspace(0,1,4)[:,None]; bow=Fm@np.array([0,0,1.])*.0035; tube(hair,e+out*L*s+bow*s**2,np.array([.00013,.00011,.00008,.00004]),(.72,.55,.30),3)
    elif kind=='pan':   # a loose panicle: thin arms with small hanging husks
        for i in range(12,23):
            for j in range(2 if i<21 else 1):
                Fm=frame(d[i]); a=r.random()*6.283; ln=(.006+.040*(22-i)/10+.006*r.random())*(.8+h); out=Fm@np.array([math.cos(a)*.75,math.sin(a)*.75,.62]); s=np.linspace(0,1,7)[:,None]; q=p[i]+out*ln*s+np.array([0,0,-1])*ln*.30*s**2; tube(grass,q,.00026,c*1.1,3)
                for k in range(2,7):
                    for _ in range(1+(k>3)): v=np.array([r.normal()*.5,r.normal()*.5,-.35+r.random()*.9]); seed(husk,q[k],v/np.linalg.norm(v),.0036+.0012*r.random(),.00085,np.array([.40,.25,.17]) if r.random()<.45 else np.array([.40,.32,.15]),5,4)
    else:               # timothy: a tight cylinder
        for i in range(520):
            s=r.random(); q=16+s*6; k=min(int(q),21); f=q-k; o=p[k]*(1-f)+p[k+1]*f; Fm=frame(d[k]); a=r.random()*6.283; R=.0030*(1-abs(s*2-1)**4*.6); out=Fm@np.array([math.cos(a),math.sin(a),.75]); out/=np.linalg.norm(out); seed(husk,o+Fm@np.array([math.cos(a),math.sin(a),0])*R*.45,out,.0030,.00055,np.array([.23,.24,.10])*(.8+.5*r.random()),4,2)
    return p,d
def buttercup(r,x,y,h,face=None,big=1.):
    p,t=path((x,y,0),r.random()*6.28,.05+.12*r.random(),h,.25,16,.05); tube(grass,p,.0009,(.10,.15,.03),5); d=p[-1]-p[-2]; f=np.array([r.normal()*.3,-.55+r.normal()*.2,.8]) if face is None else np.array(face); f/=np.linalg.norm(f); B=frame(f); o=p[-1]
    for i in range(5): R=B@rot([0,0,1],i*2*math.pi/5+.2*r.random()); F=np.stack([R[:,0],R[:,2],R[:,1]],1); petal(pet,o,F,.0115*big,.0072*big,.95,(.78,.50,.008),(.90,.62,.012),6,6,.06,.62)
    for i in range(46): a=i*2.399; s=math.sqrt(i/46); v=B@np.array([math.cos(a)*s*.55,math.sin(a)*s*.55,.9]); q=np.linspace(0,1,3)[:,None]; tube(hair,o+B@np.array([math.cos(a),math.sin(a),0])*s*.0018+v*.0042*q,np.array([.00016,.00014,.00030]),(.80,.55,.03),3)
def daisy(r,x,y,h,face=None,big=1.):
    p,t=path((x,y,0),r.random()*6.28,.04+.1*r.random(),h,.2,16,.05); tube(grass,p,.0011,(.10,.15,.04),5); f=np.array([r.normal()*.25,-.6,.7]) if face is None else np.array(face,float); f/=np.linalg.norm(f); B=frame(f); o=p[-1]; N_=21
    for i in range(N_*2): R=B@rot([0,0,1],i*2*math.pi/N_+(.15 if i>=N_ else 0)+r.normal()*.05); F=np.stack([R[:,0],R[:,2],R[:,1]],1); petal(pet,o+B[:,2]*(-.0006 if i>=N_ else 0)+F[:,2]*.003,F,(.0135+.002*r.random())*big,.0019*big,.25+r.normal()*.12,(.72,.72,.62),(.86,.82,.80),6,2,.03,.55)
    for i in range(260): a=i*2.399; s=math.sqrt(i/260); seed(core,o+B@np.array([math.cos(a)*s*.0045*big,math.sin(a)*s*.0045*big,.0016*(1-s*s)]),B@np.array([math.cos(a)*s*.4,math.sin(a)*s*.4,1]),.0011*big,.00034*big,np.array([.80,.48,.02])*(.75+.4*r.random()),4,2)
def poppy(r,x,y,h,face=None,big=1.):
    p,t=path((x,y,0),r.random()*6.28,.05+.1*r.random(),h,.3,18,.10); tube(grass,p,.0012,(.11,.15,.05),5); f=np.array([r.normal()*.3,-.35,.85]) if face is None else np.array(face,float); f/=np.linalg.norm(f); B=frame(f); o=p[-1]
    for i in range(4): R=B@rot([0,0,1],i*math.pi/2+.1*r.normal()); F=np.stack([R[:,0],R[:,2],R[:,1]],1); petal(pet,o+B[:,2]*(.0006*(i%2)),F,(.034 if i%2 else .031)*big,.027*big,1.0 if i%2 else .82,(.42,.015,.008),(.80,.055,.018),14,16,.55,.62)
    for i in range(110): a=r.random()*6.283; v=B@np.array([math.cos(a)*.8,math.sin(a)*.8,.6+.6*r.random()]); q=np.linspace(0,1,3)[:,None]; tube(hair,o+v*.0085*q,np.array([.00016,.00016,.0005]),(.03,.02,.035),3)
    seed(core,o,B[:,2],.009,.0036,(.17,.20,.07),10,6)
def clover(r,x,y,h):
    p,t=path((x,y,0),r.random()*6.28,.05,h,.2,14,.05); tube(grass,p,.0010,(.12,.15,.05),5); o=p[-1]
    for i in range(130): z=1-1.7*(i+.5)/130; a=i*2.399; s=math.sqrt(max(0,1-z*z)); v=np.array([math.cos(a)*s,math.sin(a)*s,z]); seed(pet,o+v*.0035+np.array([0,0,.004]),v+np.array([0,0,.45]),.0085,.0009,np.array([.55,.16,.36])*(.7+.6*r.random()) if z>-.35 else np.array([.60,.42,.45]),4,4)
def herb(r,x,y,n=5):
    """low broad leaves between the grass"""
    for i in range(n):
        a=r.random()*6.28; f=np.array([math.cos(a),math.sin(a),.5+r.random()*.6]); B=frame(f); F=np.stack([B[:,0],np.cross(f/np.linalg.norm(f),B[:,0]),f/np.linalg.norm(f)],1); c,tp=gcol(r); petal(grass,np.array([x,y,.0+.05*r.random()]),F,.05+.05*r.random(),.010+.008*r.random(),.6,c,tp,8,4,.12,.7)
# ---------- who stands where
r=rng
def turf(n,y0,y1,h0,h1,w0,w1,umax=1.12,seg=14,keep=None,pw=1.):
    for i in range(n):
        y=(y0**-1.+(y1**-1.-y0**-1.)*r.random())**-1. if pw else y0+(y1-y0)*r.random(); u=FW/2+(r.random()*2-1)*FW/2*umax; h=h0+(h1-h0)*r.random()**1.6
        if keep is not None: h*=keep(u,r)
        if h<.02: continue
        c,t=gcol(r)
        if r.random()<.06: c,t=np.array(STRAW)*.7,np.array(STRAW)
        blade(grass,(X(u,y),y,0),r.random()*6.283,.03+.25*r.random()**2,h,w0+(w1-w0)*r.random(),.3+1.9*r.random()**1.5,c,t,(r.random()-.5)*2.4,seg)
if MODE in('all','near'):
    r=np.random.default_rng(11); dip=lambda u,r:.80+.20*math.cos(u*.0061+1.)+.12*math.sin(u*.021)
    turf(2300,.44,.80,.07,.235,.0022,.0052,1.15,16,dip); turf(240,.50,.80,.20,.34,.0020,.0040,1.15,18)
    for u,y,h,k in((96,.56,.262,'fox'),(150,.62,.30,'pan'),(40,.60,.31,'tim'),(700,.60,.245,'pan'),(905,.66,.262,'fox'),(1240,.63,.25,'tim'),(1330,.58,.235,'fox'),(1905,.60,.285,'pan'),(1985,.55,.27,'fox'),(2050,.60,.31,'fox'),(2120,.62,.33,'pan'),(1720,.66,.262,'tim'),(1770,.64,.27,'pan'),(420,.66,.27,'tim'),(-20,.55,.29,'fox'),(1530,.66,.25,'pan'),(1075,.62,.225,'pan')): stalk(r,X(u,y),y,h,k)
    for u,y,h in((210,.60,.205),(1455,.62,.200),(1850,.56,.215),(560,.62,.185)): buttercup(r,X(u,y),y,h)
    for u,y,h in((1150,.60,.17),(1940,.62,.20),(20,.52,.17)): clover(r,X(u,y),y,h)
    for i in range(60): u=r.random()*FW; y=.48+.3*r.random(); herb(r,X(u,y),y)
if MODE in('all','mid'):
    r=np.random.default_rng(12); turf(9000,.95,4.2,.10,.34,.003,.0062,1.2,9); turf(700,1.0,3.,.28,.46,.0025,.004,1.2,9)
    for i in range(70): u=r.random()*FW*1.1-FW*.05; y=1.0+r.random()**1.5*2.4; stalk(r,X(u,y),y,.26+.16*r.random(),['pan','tim','fox'][int(r.random()*2.4)])
    for i in range(46): u=r.random()*FW*1.1-FW*.05; y=.95+r.random()*2.6; buttercup(r,X(u,y),y,.20+.12*r.random(),None,1.15)
    for u,y,h in((330,1.15,.29),(255,1.5,.33),(1640,1.25,.27),(1995,1.05,.265),(1890,1.7,.33),(850,2.2,.34),(1210,2.0,.32),(60,1.9,.35),(560,2.6,.36),(1480,2.4,.35)): poppy(r,X(u,y),y,h,None,1.1)
    for i in range(34): u=r.random()*FW*1.1-FW*.05; y=1.0+r.random()*2.4; daisy(r,X(u,y),y,.19+.13*r.random(),None,1.1)
if MODE in('all','fore'):
    r=np.random.default_rng(13)
    for i in range(120):
        s=-1 if r.random()<.5 else 1; u=FW/2+s*(FW/2*(1.02-.34*r.random()**1.7)); y=.13+.12*r.random(); c,t=gcol(r); h=(Z(900-(430 if abs(u-FW/2)>900 else 200)*r.random(),y)); blade(grass,(X(u,y),y,-.02),r.random()*6.28,.05+.2*r.random(),max(.05,h+.03),.003+.0025*r.random(),.3+1.0*r.random(),c,t,1.,14)
if MODE in('all','far'):
    # the ground, hills and the edge of the wood
    r=np.random.default_rng(14)
    gx,gy=np.meshgrid(np.linspace(-1,1,160),np.linspace(0,1,120)); Y=3.2*(420/3.2)**gy; XX=gx*Y*.95; ZZ=.05*np.sin(XX*.7+Y*.3)*np.clip(Y/12,0,1)+np.clip((Y-50)/370,0,1)**1.3*(6.+5*np.sin(XX*.012+1.)); nz_=r.random(gx.shape); c=np.stack([.115+.09*nz_,.130+.055*nz_,.030+.015*nz_],-1); m=Mesh(); i,j=np.meshgrid(np.arange(119),np.arange(159),indexing='ij'); m.add(np.stack([XX,Y,ZZ],-1),np.stack([i*160+j,i*160+j+1,(i+1)*160+j+1,(i+1)*160+j],-1),c.reshape(-1,3)); m.make('ground',leafmat('g',.25,.6,.02,0,1))
    turf(9000,4.,16.,.25,.5,.008,.018,1.25,4)
    for i in range(90): u=r.random()*FW*1.1-FW*.05; y=4+r.random()*8; petal(pet,np.array([X(u,y),y,.30+.12*r.random()]),frame([0,-.3,1]),.05,.03,.8,(.55,.03,.01),(.8,.06,.02),4,4)
    # the wood's edge: crowns of loose leaves, through which the sky shines in small holes; low where the sun stands
    tr=Mesh(); us=FW/2+math.tan(SUN[0])*F0
    for i in range(150):
        u=(i+r.random())/150*FW*1.16-FW*.08; y=46+38*r.random(); gap=math.exp(-((u-us)/210)**2); H=(9.5+6.5*r.random()+3*math.sin(u*.0052+.6))*(1-.80*gap)*(y/60)**.8
        if H<1: continue
        x=X(u,y); R=H*(.27+.10*r.random()); nb=9; cs=[]
        for k in range(nb): a=r.random()*6.283; q=.25+.72*(k/nb); cs.append((x+math.cos(a)*R*.62*math.sin(math.pi*q**.8),y+math.sin(a)*R*.6,H*q+.1*H,R*(.36+.30*r.random())*(1.12-q*.45)))
        tube(tr,np.array([[x,y,0],[x+.1,y,H*.4],[x-.1,y,H*.8]]),np.array([.022,.016,.006])*H,(.030,.022,.014),6)
        cs=np.array(cs); n_=int(820*(H/12)**1.6); w_=cs[:,3]**2; pick=r.choice(nb,n_,p=w_/w_.sum()); v=r.normal(size=(n_,3)); v/=np.linalg.norm(v,axis=1)[:,None]; P=cs[pick,:3]+v*(cs[pick,3]*r.random(n_)**.42)[:,None]*np.array([1,1,.85]); a=r.normal(size=(n_,3)); a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(a,r.normal(size=(n_,3))); b/=np.linalg.norm(b,axis=1)[:,None]; z=(.13+.16*r.random(n_))[:,None]*(H/12)**.4; V=np.stack([P-a*z,P-b*z*.7,P+a*z,P+b*z*.7],1); c=np.array([.055,.095,.018])*(.6+.9*r.random((n_,1)))+np.array([.05,.03,0])*r.random((n_,1))**3; tr.add(V,np.arange(n_*4).reshape(-1,4),np.repeat(c,4,0))
    for i in range(420): u=r.random()*FW*1.16-FW*.08; y=30+16*r.random(); q=np.array([X(u,y),y,0]); s=.5+1.1*r.random()*(1-.6*math.exp(-((u-us)/210)**2)); seed(tr,q,(0,0,1),s*1.6,s,np.array([.050,.075,.018])*(.6+.8*r.random()),8,5)
    tr.make('trees',leafmat('t',.55,.6,.02,0,1),False)
    # one oak on the hill
grass.make('grass',leafmat('grass')); husk.make('husk',leafmat('husk',.45,.5,.05,0)); pet.make('pet',leafmat('pet',.55,.35,.07,.10,14)); hair.make('hair',leafmat('hair',.6,.3,.12,0)); core.make('core',leafmat('core',.3,.5,.05,0))
if MODE in('near','mid','all'):
    m=Mesh(); m.add([[-6,.2,-.005],[6,.2,-.005],[6,5,-.005],[-6,5,-.005]],[[0,1,2,3]],(.030,.030,.012)); so_=m.make('soil',leafmat('soil',0,.9,0,0)); so_.visible_camera=MODE!='near'
if MODE!='all': S.render.film_transparent=MODE!='far'
if MODE in('all','far'):
    # haze over the far ground
    pass
print('built',round(time.time()-t0,1),flush=True)
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('shot',round(time.time()-t0,1))

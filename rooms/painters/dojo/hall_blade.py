# the hall: hall.py day|night spp width out        hall.py mask 32 width out (where the paper of the doors is)
import bpy,sys,math,random,time
import numpy as np
from mathutils import Vector as V
MODE,SPP,WID,OUT=sys.argv[1],int(sys.argv[2]),int(sys.argv[3]),sys.argv[4]; t0=time.time(); r=random.Random(3); rg=np.random.default_rng(4)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=SPP; S.cycles.use_denoising=True; S.cycles.max_bounces=9; S.cycles.diffuse_bounces=6; S.cycles.sample_clamp_indirect=8; S.render.threads_mode='FIXED'; S.render.threads=4; S.view_settings.view_transform='Standard'
FO=.5/math.tan(math.radians(20)); PH=math.radians(6); EH=1.15; YW=6.0; HW=4.7; HT=3.15     # lens, how far it looks down, the eye's height; the back wall, half the hall's breadth, its height. Floor at z=0
S.render.resolution_x=WID; S.render.resolution_y=round(WID/2.4/2)*2
cam=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',cam); S.collection.objects.link(co); S.camera=co; co.location=(0,0,EH); co.rotation_euler=(math.pi/2-PH,0,0); cam.sensor_fit='HORIZONTAL'; cam.lens=FO/2.4*cam.sensor_width; cam.dof.use_dof=True; cam.dof.focus_distance=5.2; cam.dof.aperture_fstop=1.0
BLADE=MODE.startswith('blade'); NIGHT=MODE.endswith('night'); MASK=MODE=='mask'
def mat(n): m=bpy.data.materials.new(n); m.use_nodes=True; return m,m.node_tree.nodes,m.node_tree.links
def math_(n,l,op,a,b=None,c=None):
    m=n.new('ShaderNodeMath'); m.operation=op
    for i,v in enumerate((a,b,c)):
        if v is None: continue
        if isinstance(v,(int,float)): m.inputs[i].default_value=v
        else: l.new(v,m.inputs[i])
    return m.outputs[0]
def wood(name,c0,c1,rough=.5,axis=0,scale=1.,planks=0,coat=0.,bump=.25):
    """wood with its grain along x, y or z (0, 1, 2); planks: how broad the boards are"""
    m,n,l=mat(name); b=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); g=n.new('ShaderNodeNewGeometry'); ob=n.new('ShaderNodeObjectInfo'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sx.inputs[0]); P=[sx.outputs[i] for i in range(3)]; s=[14*scale]*3; s[axis]=.9*scale; cb=n.new('ShaderNodeCombineXYZ'); idx=None
    if planks: across=P[0] if axis==1 else P[1]; q=math_(n,l,'DIVIDE',across,planks); idx=math_(n,l,'FLOOR',q)
    for i in range(3): v=math_(n,l,'MULTIPLY',P[i],s[i]); v=math_(n,l,'MULTIPLY_ADD',ob.outputs['Random'],7.3+i,v); v=v if idx is None else math_(n,l,'MULTIPLY_ADD',idx,3.77+i*1.31,v); l.new(v,cb.inputs[i])
    nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=1.; nz.inputs['Detail'].default_value=9; nz.inputs['Roughness'].default_value=.62; nz.inputs['Distortion'].default_value=1.1; l.new(cb.outputs[0],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); e=cr.color_ramp.elements; e[0].position=.32; e[0].color=(*c0,1); e[1].position=.68; e[1].color=(*c1,1); l.new(nz.outputs[0],cr.inputs[0]); col=cr.outputs[0]; h=nz.outputs[0]
    if planks:
        wn=n.new('ShaderNodeTexWhiteNoise'); wn.noise_dimensions='1D'; l.new(idx,wn.inputs['W']); hs=n.new('ShaderNodeHueSaturation'); hs.inputs['Value'].default_value=1; l.new(math_(n,l,'MULTIPLY_ADD',wn.outputs[0],.42,.78),hs.inputs['Value']); l.new(col,hs.inputs['Color']); fr=math_(n,l,'ABSOLUTE',math_(n,l,'SUBTRACT',math_(n,l,'FRACT',q),.5)); gap=math_(n,l,'GREATER_THAN',fr,.4915); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(gap,mx.inputs[0]); l.new(hs.outputs[0],mx.inputs[6]); mx.inputs[7].default_value=(.012,.007,.004,1); col=mx.outputs[2]; edge=math_(n,l,'MULTIPLY',math_(n,l,'POWER',math_(n,l,'MULTIPLY',fr,2.),14.),-1.6); h=math_(n,l,'ADD',math_(n,l,'MULTIPLY',h,.35),edge)
    l.new(col,b.inputs['Base Color']); n2=n.new('ShaderNodeTexNoise'); n2.inputs['Scale'].default_value=3.1; n2.inputs['Detail'].default_value=6; l.new(tc.outputs['Object'],n2.inputs[0]); l.new(math_(n,l,'MULTIPLY_ADD',n2.outputs[0],.26,rough-.13),b.inputs['Roughness']); b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.10; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=bump; bp.inputs['Distance'].default_value=.004; l.new(h,bp.inputs['Height']); l.new(bp.outputs[0],b.inputs['Normal']); return m
DARK=[wood('post%d'%a,(.060,.030,.015),(.19,.105,.052),.46,a,1.) for a in range(3)]; FLOOR=wood('floor',(.17,.085,.036),(.42,.235,.105),.25,1,1.,.155,.55,.22); PALE=[wood('pale%d'%a,(.30,.19,.095),(.55,.38,.20),.5,a,1.6) for a in range(3)]
def box(x0,x1,y0,y1,z0,z1,m,bev=.006):
    bpy.ops.mesh.primitive_cube_add(size=1,location=((x0+x1)/2,(y0+y1)/2,(z0+z1)/2)); o=bpy.context.object; o.scale=(x1-x0,y1-y0,z1-z0); bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); o.data.materials.append(m)
    if bev: b=o.modifiers.new('b','BEVEL'); b.width=min(bev,min(x1-x0,y1-y0,z1-z0)*.3); b.segments=2
    return o
# paper of the doors: light comes through it
pm,n,l=mat('paper'); n.clear(); tc=n.new('ShaderNodeTexCoord'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=34; nz.inputs['Detail'].default_value=8; mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(1,1,.35); l.new(tc.outputs['Object'],mp.inputs[0]); l.new(mp.outputs[0],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[0].color=(.70,.66,.57,1); cr.color_ramp.elements[1].position=.62; cr.color_ramp.elements[1].color=(.90,.87,.80,1); l.new(nz.outputs[0],cr.inputs[0]); d=n.new('ShaderNodeBsdfDiffuse'); t=n.new('ShaderNodeBsdfTranslucent'); l.new(cr.outputs[0],d.inputs[0]); l.new(cr.outputs[0],t.inputs[0]); a=n.new('ShaderNodeMixShader'); a.inputs[0].default_value=.62; l.new(d.outputs[0],a.inputs[1]); l.new(t.outputs[0],a.inputs[2]); o=n.new('ShaderNodeOutputMaterial'); l.new(a.outputs[0],o.inputs[0])
if MASK: e=n.new('ShaderNodeEmission'); l.new(e.outputs[0],o.inputs[0])
wm,n,l=mat('wall'); n['Principled BSDF'].inputs['Base Color'].default_value=(.56,.47,.34,1); n['Principled BSDF'].inputs['Roughness'].default_value=.95; nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=120; bp=n.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.25; bp.inputs['Distance'].default_value=.004; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],n['Principled BSDF'].inputs['Normal'])
# the floor, the walls, the roof beams
box(-HW-.3,HW+.3,-1.5,YW+.1,-.08,0,FLOOR,0)
OPEN=1.42   # half the opening in the middle
for x in(-HW,-OPEN-.02,OPEN+.02,HW): box(x-.07,x+.07,YW-.07,YW+.07,0,HT,DARK[2])
box(-HW,HW,YW-.055,YW+.055,2.02,2.13,DARK[0]); box(-HW,HW,YW-.075,YW-.045,2.16,2.27,DARK[0]); box(-HW,HW,YW-.06,YW+.06,-.005,.045,DARK[0]); box(-HW,HW,YW-.02,YW+.03,2.10,HT,wm,0)
for s in(-1,1): box(s*HW-.06,s*HW+.06,-1.5,YW,-.01,.05,DARK[1])
# transoms with thin bars
for x0,x1 in((-HW+.15,-OPEN-.15),(-OPEN+.12,OPEN-.12),(OPEN+.15,HW-.15)):
    box(x0,x1,YW-.035,YW-.015,2.40,2.44,DARK[0]); box(x0,x1,YW-.035,YW-.015,2.80,2.84,DARK[0]); box(x0,x1,YW-.028,YW-.024,2.44,2.80,pm,0)
    k=int((x1-x0)/.075)
    for i in range(k+1): x=x0+(x1-x0)*i/k; box(x-.006,x+.006,YW-.040,YW-.026,2.44,2.80,DARK[2],0)
def door(x0,x1,y):
    """a sliding door of paper"""
    z0,z1=.045,2.02; f=.034; box(x0,x0+f,y-.015,y+.015,z0,z1,PALE[2]); box(x1-f,x1,y-.015,y+.015,z0,z1,PALE[2]); box(x0,x1,y-.015,y+.015,z1-f,z1,PALE[0]); box(x0,x1,y-.015,y+.015,z0,z0+.05,PALE[0]); box(x0+f,x1-f,y-.008,y+.008,z0+.05,z0+.36,PALE[0]); box(x0,x1,y-.015,y+.015,z0+.36,z0+.40,PALE[0]); box(x0+f,x1-f,y+.004,y+.006,z0+.40,z1-f,pm,0)
    for i in range(1,4): x=x0+(x1-x0)*i/4; box(x-.0055,x+.0055,y-.010,y+.004,z0+.40,z1-f,PALE[2],0)
    for i in range(1,7): z=z0+.40+(z1-f-z0-.40)*i/7; box(x0+f,x1-f,y-.010,y+.004,z-.0055,z+.0055,PALE[0],0)
for s in(-1,1):
    w=(HW-.07-OPEN-.09)/3; 
    for i in range(3): a0=OPEN+.09+w*i; x0,x1=(a0-.01,a0+w+.01) if s>0 else (-a0-w-.01,-a0+.01); door(x0,x1,YW+(.02 if i%2 else -.02))
    # side walls: paper doors too, seen from the side
    for i in range(6):
        y1=YW-.1-i*1.0; y0=y1-1.0; bpy.ops.object.select_all(action='DESELECT'); before=set(bpy.data.objects); door(-.5,.5,0); new=[q for q in bpy.data.objects if q not in before]
        for q in new: p=q.location.copy(); q.location=(s*(HW)+(-p.y if s>0 else p.y),(y0+y1)/2+p.x,p.z); q.rotation_euler=(0,0,math.pi/2)
    box(s*HW-.055,s*HW+.055,-1.5,YW,2.02,2.13,DARK[1]); box(s*HW-.03,s*HW+.03,-1.5,YW,2.13,HT,wm,0)
    for y in(3.9,1.9): box(s*HW-.09,s*HW+.09,y-.07,y+.07,0,HT,DARK[2])
for y in(1.2,2.6,4.0,5.4): box(-HW,HW,y-.09,y+.09,HT-.10,HT+.14,DARK[0])
box(-HW-.1,HW+.1,-1.5,YW+1.6,HT+.14,HT+.18,DARK[1],0)
for i in range(24): x=-HW+HW*2*i/23; box(x-.02,x+.02,-1.5,YW,HT+.10,HT+.14,DARK[1],0)
# outside: a veranda, sand, stones, a red maple, a fence of bamboo
box(-7,7,YW+.1,YW+1.35,-.10,-.03,wood('ver',(.13,.085,.05),(.30,.21,.13),.6,0,1.,.14,0,.3),0)
def flat(n_,c,ro=.9): m,n,l=mat(n_); n['Principled BSDF'].inputs['Base Color'].default_value=(*c,1); n['Principled BSDF'].inputs['Roughness'].default_value=ro; return m
def ground(n_,x0,x1,y0,y1,f,nx,ny,m):
    X,Y=np.meshgrid(np.linspace(x0,x1,nx),np.linspace(y0,y1,ny),indexing='ij'); Z=f(X,Y); Vv=np.stack([X,Y,Z],-1).reshape(-1,3); i,j=np.meshgrid(np.arange(nx-1),np.arange(ny-1),indexing='ij'); F=np.stack([i*ny+j,(i+1)*ny+j,(i+1)*ny+j+1,i*ny+j+1],-1).reshape(-1,4); me=bpy.data.meshes.new(n_); me.from_pydata(Vv.tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.materials.append(m); o=bpy.data.objects.new(n_,me); S.collection.objects.link(o)
ROCK=((-1.5,9.2,.55),(-.9,9.8,.32),(1.15,10.4,.42),(1.7,9.7,.26),(.1,11.6,.5))
def rake(X,Y):
    d=np.min([np.hypot(X-x,(Y-y))-q*1.35 for x,y,q in ROCK],0); a=np.where(d<.55,d,Y*1.0); return -.38+.014*np.sin(a*2*math.pi/.105)*(d>.02)
sand=flat('sand',(.60,.55,.46)); ground('sand',-6,6,YW+1.35,YW+6.4,rake,900,700,sand)
moss=flat('moss',(.09,.16,.03)); n,l=moss.node_tree.nodes,moss.node_tree.links; nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=7; nz.inputs['Detail'].default_value=9; cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[0].color=(.035,.065,.012,1); cr.color_ramp.elements[1].position=.7; cr.color_ramp.elements[1].color=(.20,.25,.05,1); l.new(nz.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],n['Principled BSDF'].inputs['Base Color']); bp=n.new('ShaderNodeBump'); bp.inputs['Distance'].default_value=.05; l.new(nz.outputs[0],bp.inputs['Height']); l.new(bp.outputs[0],n['Principled BSDF'].inputs['Normal'])
ground('moss',-16,16,YW+5.2,YW+30,lambda X,Y: -.62+.42*np.clip((Y-(YW+5.9)-.35*np.sin(X*1.3))/.6,0,1)**.6+.16*np.sin(X*.9+1)*np.sin(Y*.7)+.05*np.sin(X*3.1)*np.sin(Y*2.7+X),400,300,moss)
stm=flat('stone',(.20,.19,.17)); nz=stm.node_tree.nodes.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=9; nz.inputs['Detail'].default_value=8; cr=stm.node_tree.nodes.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.07,.085,.045,1); cr.color_ramp.elements[1].color=(.36,.34,.30,1); stm.node_tree.links.new(nz.outputs[0],cr.inputs[0]); stm.node_tree.links.new(cr.outputs[0],stm.node_tree.nodes['Principled BSDF'].inputs['Base Color'])
for x,y,s in ROCK:
    bpy.ops.mesh.primitive_ico_sphere_add(subdivisions=5,radius=s,location=(x,y,-.38+s*.35)); o=bpy.context.object; o.scale=(1.25,1,.8); tx=bpy.data.textures.new('t','CLOUDS'); tx.noise_scale=.5*s+.1; md=o.modifiers.new('d','DISPLACE'); md.texture=tx; md.strength=s*.5; bpy.ops.object.shade_smooth(); o.data.materials.append(stm)
fb=flat('fence',(.34,.25,.12),.5); r2=random.Random(8)
def leafmat(n_,tr):
    m,n,l=mat(n_); n.clear(); at=n.new('ShaderNodeAttribute'); at.attribute_name='col'; d=n.new('ShaderNodeBsdfDiffuse'); t=n.new('ShaderNodeBsdfTranslucent'); l.new(at.outputs['Color'],d.inputs[0]); l.new(at.outputs['Color'],t.inputs[0]); a=n.new('ShaderNodeMixShader'); a.inputs[0].default_value=tr; l.new(d.outputs[0],a.inputs[1]); l.new(t.outputs[0],a.inputs[2]); o=n.new('ShaderNodeOutputMaterial'); l.new(a.outputs[0],o.inputs[0]); return m
def leaves(P,size,col,m):
    k=len(P); a=rg.normal(size=(k,3)); a[:,2]*=.6; a/=np.linalg.norm(a,axis=1)[:,None]; b=np.cross(a,rg.normal(size=(k,3))); b/=np.linalg.norm(b,axis=1)[:,None]; s=(size*(.6+.8*rg.random(k)))[:,None]; Vv=np.stack([P-a*s,P-b*s*.8,P+a*s,P+b*s*.8],1).reshape(-1,3); me=bpy.data.meshes.new('l'); me.vertices.add(k*4); me.vertices.foreach_set('co',Vv.astype(np.float32).ravel()); me.loops.add(k*4); me.loops.foreach_set('vertex_index',np.arange(k*4)); me.polygons.add(k); me.polygons.foreach_set('loop_start',np.arange(k)*4); me.update(calc_edges=True); at=me.color_attributes.new('col','FLOAT_COLOR','POINT'); at.data.foreach_set('color',np.concatenate([np.repeat(col,4,0),np.ones((k*4,1))],1).astype(np.float32).ravel()); me.materials.append(m); o=bpy.data.objects.new('l',me); S.collection.objects.link(o)
lm=leafmat('leaf',.55); bark=flat('bark',(.055,.038,.028))
LV,LF=[],[]
def limb(p,q,r0,r1):
    p=np.array(p); q=np.array(q); d=(q-p)/np.linalg.norm(q-p); a=np.cross(d,(0,1,0) if abs(d[1])<.9 else (1,0,0)); a/=np.linalg.norm(a); b=np.cross(d,a); t=np.arange(8)*math.pi/4; c=np.cos(t)[:,None]*a+np.sin(t)[:,None]*b; k=len(LV)*16; LV.append(np.concatenate([p+c*r0,q+c*r1])); LF.extend([(k+i,k+(i+1)%8,k+8+(i+1)%8,k+8+i) for i in range(8)])
def limbs(m,n_='limbs'):
    me=bpy.data.meshes.new(n_); me.from_pydata(np.concatenate(LV).tolist(),[],LF); me.polygons.foreach_set('use_smooth',np.ones(len(LF),bool)); me.materials.append(m); S.collection.objects.link(bpy.data.objects.new(n_,me)); LV.clear(); LF.clear()
T0=V((.95,10.9,-.4)); tips=[]
def grow(p,d,L,R,k):
    q=p+d*L; limb(p,q,R,R*.68)
    if k==0: tips.append(q); return
    for i in range(3 if k>1 else 2):
        a=V((r.gauss(0,.62),r.gauss(0,.5),r.uniform(.02,.5))); e=(d*.75+a).normalized(); grow(q,e,L*r.uniform(.62,.86),R*.62,k-1)
    tips.append(q)
def crown(k,size,c0,c1,sp=(.26,.26,.11),lo=.9):
    tp=np.array([tuple(q) for q in tips if q.z>lo]); pk=tp[rg.integers(0,len(tp),k)]+rg.normal(size=(k,3))*np.array(sp); t_=rg.random((k,1)); leaves(pk,size,np.array(c0)*(1-t_)+np.array(c1)*t_,lm)
grow(T0,V((-.22,-.05,1)).normalized(),1.15,.11,5); crown(46000,.026,(.60,.035,.012),(.88,.20,.03))
for p,d,L,R,k,size,c0,c1 in(((-2.6,15.8,-.4),(.1,0,1),1.7,.13,30000,.045,(.80,.42,.04),(.62,.20,.02)),((3.0,16.6,-.4),(-.1,0,1),1.9,.14,30000,.045,(.50,.42,.05),(.80,.52,.06)),((.6,18.5,-.4),(.05,0,1),2.2,.15,30000,.05,(.20,.27,.05),(.42,.36,.06)),((-6.2,17.5,-.4),(.1,0,1),2.0,.15,20000,.05,(.62,.10,.02),(.80,.30,.03)),((6.6,18,-.4),(0,0,1),2.0,.15,20000,.05,(.70,.22,.02),(.62,.40,.05))):
    tips.clear(); grow(V(p),V(d).normalized(),L,R,4); crown(k,size,c0,c1,(.55,.55,.28),1.2)
limbs(bark)
for i in range(170): x=-7+14*i/169; q=.036+.008*r2.random(); z=.18+.05*r2.random(); limb((x,YW+8.6,z-.675),(x+.02*(r2.random()-.5),YW+8.6,z+.675),q,q*.95)
for z in(.05,.62): limb((-7.5,YW+8.52,z),(7.5,YW+8.52,z),.045,.045)
limbs(fb,'fence')
k=5200; leaves(np.stack([rg.normal(.6,1.6,k),rg.normal(10.4,1.2,k),np.full(k,-.355)+rg.random(k)*.02],1),.028,np.repeat([[.62,.05,.02]],k,0)*(.6+.8*rg.random((k,1))),lm)
k=90; leaves(np.stack([rg.uniform(-2.2,2.4,k),rg.uniform(YW+.2,YW+1.3,k),np.full(k,-.02)],1),.028,np.repeat([[.62,.05,.02]],k,0)*(.6+.8*rg.random((k,1))),lm)
k=60000; P=np.stack([rg.uniform(-14,14,k),rg.uniform(20,26,k),0*rg.random(k)],1); P[:,2]=rg.random(k)**.8*(3.6+1.5*np.sin(P[:,0]*.9)+1.0*np.sin(P[:,0]*2.3+1)); leaves(P,.12,np.array([.060,.105,.028])*(.5+rg.random((k,1))),lm)
# paper lanterns on the floor by the posts, lit at night
def lantern(x,y):
    w,h=.15,.62; box(x-w,x+w,y-w,y+w,0,.05,DARK[0])
    for a in(-1,1):
        for b in(-1,1): box(x+a*w-.012,x+a*w+.012,y+b*w-.012,y+b*w+.012,.05,h,DARK[2],.002)
    for z in(.06,h-.02): 
        for a in(-1,1): box(x-w,x+w,y+a*w-.008,y+a*w+.008,z,z+.02,DARK[0],0); box(x+a*w-.008,x+a*w+.008,y-w,y+w,z,z+.02,DARK[1],0)
    for a in(-1,1): box(x-w+.01,x+w-.01,y+a*(w-.012)-.001,y+a*(w-.012)+.001,.07,h-.02,pl,0); box(x+a*(w-.012)-.001,x+a*(w-.012)+.001,y-w+.01,y+w-.01,.07,h-.02,pl,0)
    if NIGHT: li=bpy.data.lights.new('l','POINT'); li.energy=17; li.color=(1,.52,.20); li.shadow_soft_size=.05; o=bpy.data.objects.new('l',li); o.location=(x,y,.30); S.collection.objects.link(o)
pl=pm.copy(); pl.name='lanternpaper'
if MASK: pl.node_tree.nodes['Emission'].inputs[0].default_value=(0,0,0,1)
for x in(-.985,.985): lantern(x,4.78)
for x in(-HW+.45,HW-.45): lantern(x,3.3)
# ---------- what stands on the floor before us
HALL=set(bpy.data.objects)
def surf(name,V_,m,cx=False,cy=False,flip=False):
    a,b=V_.shape[:2]; i,j=np.meshgrid(np.arange(a if cx else a-1),np.arange(b if cy else b-1),indexing='ij'); i2=(i+1)%a; j2=(j+1)%b; F=np.stack([i*b+j,i2*b+j,i2*b+j2,i*b+j2],-1).reshape(-1,4); F=F[:,::-1] if flip else F; me=bpy.data.meshes.new(name); me.from_pydata(V_.reshape(-1,3).tolist(),[],F.tolist()); me.polygons.foreach_set('use_smooth',np.ones(len(F),bool)); me.materials.append(m); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
def gloss(n_,c,ro=.2,metal=0,coat=0.): m=flat(n_,c,ro); b=m.node_tree.nodes['Principled BSDF']; b.inputs['Metallic'].default_value=metal; b.inputs['Coat Weight'].default_value=coat; b.inputs['Coat Roughness'].default_value=.06; return m
def turned(name,prof,m,n_=96):
    """a turned thing: prof = [(along, radius)…], its axis along y"""
    p=np.array(prof,float); t=np.arange(n_)*2*math.pi/n_; return surf(name,np.stack([np.cos(t)[:,None]*p[None,:,1],np.broadcast_to(p[None,:,0],(n_,len(p))),np.sin(t)[:,None]*p[None,:,1]],-1),m,cx=True)
LACQ=gloss('lacquer',(.010,.008,.008),.22,0,1.); GOLD=gloss('gold',(.85,.55,.20),.28,1); IRON=gloss('iron',(.030,.027,.025),.45,.9); BRASS=gloss('brass',(.62,.42,.16),.3,1)
# the drum
DR=(0,4.35,.43); DRR=.34; DTILT=math.radians(7)
hide,n,l=mat('hide'); b=n['Principled BSDF']; tc=n.new('ShaderNodeTexCoord'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=5; nz.inputs['Detail'].default_value=9; l.new(tc.outputs['Object'],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.30; cr.color_ramp.elements[0].color=(.50,.36,.20,1); cr.color_ramp.elements[1].position=.66; cr.color_ramp.elements[1].color=(.80,.68,.49,1); l.new(nz.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],b.inputs['Base Color']); b.inputs['Roughness'].default_value=.55; b.inputs['Subsurface Weight'].default_value=.1
body=wood('drumbody',(.115,.018,.008),(.40,.085,.030),.28,1,1.3,0,.9,.12); L_=.78; prof=[(L_*i/40,DRR*(1.0+.20*math.sin(math.pi*i/40))) for i in range(41)]; ps=[turned('body',prof,body),turned('head',[(-.004,0.0001),(-.004,DRR*.5),(-.003,DRR*.90),(.004,DRR*.985),(.020,DRR*1.012),(.085,DRR*1.045),(.088,DRR*1.03)],hide)]
for row,(yy,q) in enumerate(((.034,1.024),(.066,1.040))):
    for i in range(56): an=(i+.5*row)*2*math.pi/56; bpy.ops.mesh.primitive_uv_sphere_add(segments=10,ring_count=6,radius=.0115,location=(math.cos(an)*DRR*q,yy,math.sin(an)*DRR*q)); o=bpy.context.object; bpy.ops.object.shade_smooth(); o.data.materials.append(IRON); ps.append(o)
for sx in(-1,1): bpy.ops.mesh.primitive_torus_add(major_radius=.055,minor_radius=.008,location=(sx*DRR*1.225,L_*.42,-.02),rotation=(math.pi/2,0,0)); o=bpy.context.object; o.data.materials.append(IRON); ps.append(o)
e_=bpy.data.objects.new('drum',None); S.collection.objects.link(e_); [setattr(o,'parent',e_) for o in ps]; e_.location=DR; e_.rotation_euler=(-DTILT,0,0)
for sx in(-1,1):
    box(sx*.30-.030,sx*.30+.030,4.30,5.15,0,.050,DARK[1]); 
    for yy in(4.42,5.0): o=box(-.026,.026,yy-.04,yy+.04,-.19,.19,DARK[2]); o.location=(sx*.315,yy,.225); o.rotation_euler=(0,sx*.30,0)
for yy in(4.42,5.0): box(-.34,.34,yy-.025,yy+.025,.055,.115,DARK[0])
# the box of black lacquer the incense burns on
IX0,IX1,IY,IZ=-1.55,-.45,3.30,.245
box(IX0,IX1,IY,IY+.17,.030,IZ,LACQ,.010)
for x in(IX0+.05,IX1-.05): box(x-.03,x+.03,IY+.01,IY+.16,0,.034,LACQ,.004)
for z0,z1 in((.036,.0385),(IZ-.0085,IZ-.006)): box(IX0+.012,IX1-.012,IY-.0008,IY+.001,z0,z1,GOLD,0)
box(IX0+.03,IX1-.03,IY+.028,IY+.142,IZ-.002,IZ+.010,GOLD,.003); ash=flat('ash',(.46,.44,.41),1.); ground('ash',IX0+.038,IX1-.038,IY+.036,IY+.134,lambda X,Y: IZ+.010+.0012*np.sin(X*37)*np.sin(Y*90+X*8)+.0008*np.sin(X*141+1)*np.sin(Y*200)+.005*np.sin((Y-IY-.036)/.098*math.pi),500,50,ash)
for x in(IX0+.045,IX1-.045): bpy.ops.mesh.primitive_cylinder_add(vertices=24,radius=.0085,depth=.055,location=(x,IY+.085,IZ+.030)); bpy.context.object.data.materials.append(BRASS); bpy.ops.mesh.primitive_uv_sphere_add(radius=.013,location=(x,IY+.085,IZ+.060)); bpy.ops.object.shade_smooth(); bpy.context.object.data.materials.append(BRASS)
# the short sword on its stand. Its sheath stays here; what is drawn from it is a picture of its own (blade, bladenight)
SX,SY,SZ,SL=.40,3.36,.215,.60     # where the sheath ends, how high it lies, how long it is
box(SX+.02,SX+1.12,SY-.09,SY+.09,0,.034,LACQ,.010); box(SX+.04,SX+1.10,SY-.092,SY-.0895,.013,.0155,GOLD,0)
for x in(SX+.14,SX+.52): box(x-.022,x+.022,SY-.035,SY+.035,.03,SZ-.032,LACQ,.008); box(x-.022,x+.022,SY-.055,SY-.030,.12,SZ+.012,LACQ,.006); box(x-.022,x+.022,SY+.030,SY+.055,.12,SZ+.012,LACQ,.006)
def tube_(name,xs,rz,ry,m,n_=40,dz=None):
    t=np.arange(n_)*2*math.pi/n_; X=np.repeat(np.array(xs)[:,None],n_,1); q=lambda c,p: np.sign(c)*np.abs(c)**p; Z=np.array(rz)[:,None]*q(np.sin(t),.85)+(0 if dz is None else np.array(dz)[:,None]); Y=np.array(ry)[:,None]*q(np.cos(t),.85); return surf(name,np.stack([X,SY+Y,SZ+Z],-1),m,cy=True)
k=np.linspace(0,1,40); e1=np.sqrt(np.clip(1-(1-np.clip(k/.05,0,1))**2,0,1)); tube_('saya',SX+k*SL,.0225*e1+.0002,.0150*e1+.0002,LACQ); tube_('mouth',SX+SL+np.array([-.030,-.029,.0,.001,.001]),[.0225,.0245,.0245,.0225,.0001],[.015,.0168,.0168,.015,.0001],gloss('horn',(.05,.035,.025),.3,0,.6))
cord=flat('cord',(.42,.018,.014),.8)
for i in range(5): bpy.ops.mesh.primitive_torus_add(major_radius=.0215,minor_radius=.0042,location=(SX+SL-.13+i*.0085,SY,SZ),rotation=(0,math.pi/2,0)); o=bpy.context.object; o.scale=(1.08,.78,1); o.data.materials.append(cord)
cv=bpy.data.curves.new('c','CURVE'); cv.dimensions='3D'; cv.bevel_depth=.0042; sp=cv.splines.new('BEZIER'); pts=[(SX+SL-.112,SY-.02,SZ-.01),(SX+SL-.10,SY-.075,SZ-.075),(SX+SL-.17,SY-.11,.042),(SX+SL-.27,SY-.075,.040),(SX+SL-.20,SY-.045,.041)]; sp.bezier_points.add(len(pts)-1)
for p,q in zip(sp.bezier_points,pts): p.co=q; p.handle_left_type=p.handle_right_type='AUTO'
o=bpy.data.objects.new('cord',cv); S.collection.objects.link(o); cv.materials.append(cord)
# a letter scroll on a low sloping board, nearest to us
QX,QY0,QY1,QZ=1.12,2.46,2.90,.115
def slope(y): return .018+(y-QY0)/(QY1-QY0)*(QZ-.018)
o=box(-QX-.02,QX+.02,QY0-.03,QY1+.03,-.012,.0,DARK[0]); o.rotation_euler=(math.atan2(QZ-.018,QY1-QY0),0,0); o.location=(0,(QY0+QY1)/2,(slope(QY0)+slope(QY1))/2-.004); box(-QX+.1,QX-.1,QY1-.03,QY1,0,QZ-.02,DARK[0])
wp=flat('washi',(.80,.735,.60),.9); n,l=wp.node_tree.nodes,wp.node_tree.links; tc=n.new('ShaderNodeTexCoord'); nz=n.new('ShaderNodeTexNoise'); nz.inputs['Scale'].default_value=7; nz.inputs['Detail'].default_value=10; nz.inputs['Roughness'].default_value=.7; l.new(tc.outputs['Object'],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].position=.3; cr.color_ramp.elements[0].color=(.66,.57,.42,1); cr.color_ramp.elements[1].position=.62; cr.color_ramp.elements[1].color=(.86,.80,.67,1); l.new(nz.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],n['Principled BSDF'].inputs['Base Color'])
X,Y=np.meshgrid(np.linspace(-QX,QX,260),np.linspace(QY0,QY1,40),indexing='ij'); surf('scroll',np.stack([X,Y,slope(Y)+.014+.0030*np.sin(X*5.1+1)+.0020*np.sin(X*13+Y*9)+.05*np.clip((np.abs(X)-QX+.10)/.10,0,1)**2.4],-1),wp)
for sx in(-1,1):
    d=np.array([0,QY1-QY0,slope(QY1)-slope(QY0)]); L2=np.linalg.norm(d); q=[turned('roll',[(0,.0001),(0,.012),(.001,.036),(L2-.001,.036),(L2,.012),(L2,.0001)],wp),turned('knob',[(-.055,.0001),(-.055,.013),(-.048,.017),(-.006,.017),(0,.012),(L2,.012),(L2+.006,.017),(L2+.048,.017),(L2+.055,.0001)],LACQ)]
    for o in q: o.location=(sx*(QX+.012),QY0,slope(QY0)+.040); o.rotation_euler=(math.atan2(d[2],d[1]),0,0)
# the bamboo poles the songs hang on, and their ropes
bam,n,l=mat('bamboo'); g=n.new('ShaderNodeNewGeometry'); sx_=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sx_.inputs[0]); nz=n.new('ShaderNodeTexNoise'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(3,60,60); l.new(g.outputs['Position'],mp.inputs[0]); l.new(mp.outputs[0],nz.inputs[0]); cr=n.new('ShaderNodeValToRGB'); cr.color_ramp.elements[0].color=(.30,.20,.07,1); cr.color_ramp.elements[1].color=(.66,.50,.23,1); l.new(nz.outputs[0],cr.inputs[0]); l.new(cr.outputs[0],n['Principled BSDF'].inputs['Base Color']); n['Principled BSDF'].inputs['Roughness'].default_value=.32
PY=4.45; PZ=(2.135,1.215); rope=flat('rope',(.50,.38,.20),.95)
for s_ in(-1,1):
    for z in PZ:
        xs=[];rs=[]; x=1.02
        while x<4.6:
            xs+=[x,x+.006,x+.012,x+.022,x+.028,x+.034]; rs+=[.0225,.0225,.0258,.0258,.0225,.0225]; x+=.40+.05*r2.random()
        t=np.arange(20)*math.pi/10; X=np.array(xs)*s_; surf('pole',np.stack([np.repeat(X[:,None],20,1),PY+np.array(rs)[:,None]*np.cos(t),z+np.array(rs)[:,None]*np.sin(t)],-1),bam,cy=True)
    for x in(1.09,2.93,4.4):
        bpy.ops.mesh.primitive_cylinder_add(vertices=8,radius=.0055,depth=HT-PZ[1],location=(s_*x,PY+.012,(HT+PZ[1])/2)); bpy.context.object.data.materials.append(rope)
        for z in PZ:
            for i in(-1,0,1): bpy.ops.mesh.primitive_torus_add(major_radius=.0265,minor_radius=.0055,location=(s_*x+i*.0100,PY,z),rotation=(0,math.pi/2,0)); bpy.context.object.data.materials.append(rope)
if BLADE:   # the drawn sword alone: guard at the mouth of the sheath, the blade to the left of it, the handle to the right. The hall lights it, and isn't seen
    [bpy.data.objects.remove(o) for o in list(bpy.data.objects) if o.name.split('.')[0] in('saya','mouth','cord') or o not in HALL and 3.2<o.location.y<3.5 and .38<o.location.x<1.7]; cam.dof.use_dof=False
    before=set(bpy.data.objects); GX=SX+SL+.004; BL=.46
    st,n,l=mat('steel'); b=n['Principled BSDF']; b.inputs['Metallic'].default_value=1; b.inputs['Roughness'].default_value=.16; g=n.new('ShaderNodeNewGeometry'); sx_=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sx_.inputs[0]); wv=n.new('ShaderNodeTexNoise'); wv.inputs['Scale'].default_value=38; wv.inputs['Detail'].default_value=3; l.new(g.outputs['Position'],wv.inputs[0]); ed=math_(n,l,'ADD',sx_.outputs[2],math_(n,l,'MULTIPLY',wv.outputs[0],.010)); mr=n.new('ShaderNodeMapRange'); mr.inputs['From Min'].default_value=SZ-.0010; mr.inputs['From Max'].default_value=SZ-.0035; l.new(ed,mr.inputs['Value']); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; l.new(mr.outputs[0],mx.inputs[0]); mx.inputs[6].default_value=(.42,.44,.47,1); mx.inputs[7].default_value=(.93,.93,.92,1); l.new(mx.outputs[2],b.inputs['Base Color']); l.new(math_(n,l,'MULTIPLY_ADD',mr.outputs[0],.22,.12),b.inputs['Roughness'])
    xs=np.linspace(GX-BL,GX,60); prof=np.array([(-.0004,-.0165),(-.0030,.004),(-.0033,.0055),(-.0016,.0155),(.0016,.0155),(.0033,.0055),(.0030,.004),(.0004,-.0165)]); tp=np.clip((xs-xs[0])/.035,0,1)**.6; bo=surf('blade',np.stack([np.repeat(xs[:,None],8,1),SY+prof[None,:,0]*np.ones((60,1)),SZ+.0155+(prof[None,:,1]-.0155)*tp[:,None]],-1),st,cy=True); bo.data.polygons.foreach_set('use_smooth',np.zeros(len(bo.data.polygons),bool)); bpy.context.view_layer.objects.active=bo; bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.mesh.normals_make_consistent(inside=False); bpy.ops.object.mode_set(mode='OBJECT')
    box(GX-.026,GX,SY-.0055,SY+.0055,SZ-.0185,SZ+.0165,GOLD,.0015); o=turned('guard',[(0,.0001),(0,.036),(.0015,.0385),(.0045,.0385),(.006,.036),(.006,.0001)],IRON,64); o.rotation_euler=(0,0,-math.pi/2); o.location=(GX,SY,SZ); 
    for a_ in range(4): bpy.ops.mesh.primitive_uv_sphere_add(radius=.0042,location=(GX+.001,SY-.004,SZ),segments=12,ring_count=8); o=bpy.context.object; o.scale=(.5,1,1); an=a_*math.pi/2+.78; o.location=(GX+.0062,SY+math.cos(an)*.028,SZ+math.sin(an)*.028); o.data.materials.append(GOLD)
    hx=np.linspace(GX+.006,GX+.196,120); rz=.0185-.0022*np.sin((hx-hx[0])/.19*math.pi); ry=.0125*np.ones(120); ray=flat('ray',(.86,.83,.75),.6); nz=ray.node_tree.nodes.new('ShaderNodeTexVoronoi'); nz.inputs['Scale'].default_value=620; bp=ray.node_tree.nodes.new('ShaderNodeBump'); bp.inputs['Strength'].default_value=.8; bp.inputs['Distance'].default_value=.0012; ray.node_tree.links.new(nz.outputs['Distance'],bp.inputs['Height']); ray.node_tree.links.new(bp.outputs[0],ray.node_tree.nodes['Principled BSDF'].inputs['Normal']); tube_('hilt',hx,rz,ry,ray)
    silk=flat('silk',(.020,.018,.024),.55); nW=9
    for sg in(1,-1):    # the wrap: two flat bands that cross and leave the diamonds free
        u=np.linspace(0,1,700); th=sg*u*math.pi*2*nW/2+math.pi/2*0; w_=.0062; rows=[]
        for kk in np.linspace(-1,1,5): X=GX+.010+u*.180+kk*w_*.9; c_,s_=np.cos(th),np.sin(th); q=lambda c,p: np.sign(c)*np.abs(c)**p; f=1.075+.03*(1-kk*kk)+.03*(sg*np.sin(th*2)>0); rows.append(np.stack([X,SY-q(c_,.85)*.0125*f*1.05,SZ+q(s_,.85)*np.interp(X,hx,rz)*f],-1))
        surf('wrap',np.stack(rows,1),silk)
    tube_('cap',GX+np.array([.186,.187,.198,.204,.2045]),[.0185,.0205,.0205,.015,.0001],[.0125,.0145,.0145,.010,.0001],IRON); tube_('collar',GX+np.array([.006,.0062,.014,.0142]),[.018,.0205,.0205,.018],[.0125,.0145,.0145,.0125],IRON)
    new=set(bpy.data.objects)-before
    for o in bpy.data.objects:
        if o not in new and o.type=='MESH' or o.type=='CURVE': o.visible_camera=False
    S.render.film_transparent=True; S.render.use_border=True; S.render.use_crop_to_border=True; f=lambda x,y,z: (lambda d: (.5+FO*x/d/2.4,.5+FO*((z-EH)*math.cos(PH)+y*math.sin(PH))/d))(y*math.cos(PH)-(z-EH)*math.sin(PH)); a_=f(GX-BL-.01,SY,SZ-.05); b_=f(GX+.215,SY,SZ+.05); S.render.border_min_x,S.render.border_min_y,S.render.border_max_x,S.render.border_max_y=a_[0],a_[1],b_[0],b_[1]; print('border',a_,b_)
# ---------- light
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']
if MASK: bg.inputs[1].default_value=0
else:
    g=n.new('ShaderNodeNewGeometry'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Incoming'],sx.inputs[0]); cr=n.new('ShaderNodeValToRGB'); l.new(math_(n,l,'MULTIPLY_ADD',sx.outputs[2],-.9,.08),cr.inputs[0]); e=cr.color_ramp.elements
    e[0].color=((.10,.11,.13,1) if NIGHT else (.80,.72,.55,1)); e[1].color=((.018,.035,.10,1) if NIGHT else (.32,.52,.90,1)); e[1].position=.7; l.new(cr.outputs[0],bg.inputs[0]); bg.inputs[1].default_value=.95 if NIGHT else 1.9
    sl=bpy.data.lights.new('s','SUN'); sl.angle=math.radians(.8); so=bpy.data.objects.new('s',sl); S.collection.objects.link(so)
    if NIGHT: sl.energy=2.6; sl.color=(.55,.70,1.); d=V((-.42,1,.62))
    else: sl.energy=9.5; sl.color=(1.,.80,.54); d=V((.50,1,.50))
    so.rotation_euler=d.to_track_quat('Z','Y').to_euler()
    fl=bpy.data.lights.new('f','AREA'); fl.energy=16 if not NIGHT else 1.6; fl.size=5; fl.color=(1,.95,.86) if not NIGHT else (.6,.7,1); fo=bpy.data.objects.new('f',fl); S.collection.objects.link(fo); fo.location=(0,-1.2,2.6); fo.rotation_euler=(math.radians(70),0,0)
if NIGHT:   # two more lamps, behind whoever looks
    for (x,y,z),e_n in(((-1.55,1.55,.95),17.),((1.75,1.35,1.05),11.)): li=bpy.data.lights.new('near','POINT'); li.energy=e_n; li.color=(1,.56,.24); li.shadow_soft_size=.16; o=bpy.data.objects.new('near',li); o.location=(x,y,z); S.collection.objects.link(o)
if MASK:
    for m in bpy.data.materials:
        if m.name not in('paper','lanternpaper') and m.use_nodes: n=m.node_tree.nodes; l=m.node_tree.links; e=n.new('ShaderNodeEmission'); e.inputs[0].default_value=(0,0,0,1); [l.new(e.outputs[0],q.inputs[0]) for q in n if q.type=='OUTPUT_MATERIAL']
    cam.dof.use_dof=False
if not MASK and not BLADE:
    bpy.ops.mesh.primitive_cube_add(size=1,location=(0,YW+15,4)); q=bpy.context.object; q.scale=(40,16,10); m,n,l=mat('air'); n.clear(); vs=n.new('ShaderNodeVolumeScatter'); vs.inputs['Density'].default_value=.018 if not NIGHT else .012; vs.inputs['Anisotropy'].default_value=.45; o_=n.new('ShaderNodeOutputMaterial'); l.new(vs.outputs[0],o_.inputs['Volume']); q.data.materials.append(m); S.cycles.volume_bounces=1; S.cycles.volume_step_rate=4
print('built',round(time.time()-t0,1),flush=True)
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('shot',round(time.time()-t0,1))

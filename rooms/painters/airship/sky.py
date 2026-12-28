# the sea of clouds at evening: python3 sky.py spp width out
import bpy,sys,math,time
from mathutils import Vector as V
SPP,WID,OUT=int(sys.argv[1]),int(sys.argv[2]),sys.argv[3]; t0=time.time()
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; c=S.cycles; c.device='CPU'; c.samples=SPP; c.use_denoising=True; c.max_bounces=14; c.volume_bounces=14; c.sample_clamp_indirect=8; c.sample_clamp_direct=0
for k,v in (('volume_step_rate',1.),('volume_max_steps',400),('volume_biased',True)):
    try: setattr(c,k,v)
    except Exception as e: print(k,e)
S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_depth='16'; S.view_settings.view_transform='Raw'
AS,TALL,FO=2.4,1.34,1.05
cd=bpy.data.cameras.new('c'); cam=bpy.data.objects.new('c',cd); S.collection.objects.link(cam); S.camera=cam; cd.sensor_width=36; cd.lens=FO/AS*36; cd.clip_end=5000; cam.rotation_euler=(math.radians(90-7),0,0)
S.render.resolution_x=WID; S.render.resolution_y=round(WID*TALL/AS/2)*2
AZ,EL=math.radians(-17),math.radians(5.5); sd=V((math.sin(AZ)*math.cos(EL),math.cos(AZ)*math.cos(EL),math.sin(EL)))
w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; n,l=w.node_tree.nodes,w.node_tree.links; bg=n['Background']
tc=n.new('ShaderNodeTexCoord'); sx=n.new('ShaderNodeSeparateXYZ'); l.new(tc.outputs['Generated'],sx.inputs[0]); rp=n.new('ShaderNodeValToRGB'); l.new(sx.outputs[2],rp.inputs[0]); e=rp.color_ramp.elements
e[0].position=0; e[0].color=(1.05,.47,.20,1); e[1].position=1; e[1].color=(.055,.10,.25,1)
for p,q in((.05,(.98,.50,.27,1)),(.13,(.66,.44,.38,1)),(.26,(.32,.33,.43,1)),(.48,(.13,.20,.38,1))): x=e.new(p); x.color=q
dp=n.new('ShaderNodeVectorMath'); dp.operation='DOT_PRODUCT'; l.new(tc.outputs['Generated'],dp.inputs[0]); dp.inputs[1].default_value=sd
def pw(ex,col):
    m=n.new('ShaderNodeMath'); m.operation='POWER'; m.use_clamp=True; l.new(dp.outputs['Value'],m.inputs[0]); m.inputs[1].default_value=ex; k=n.new('ShaderNodeVectorMath'); k.operation='SCALE'; k.inputs[0].default_value=col; l.new(m.outputs[0],k.inputs['Scale']); return k.outputs[0]
s=rp.outputs[0]
for q in(pw(9,(.55,.26,.09)),pw(90,(1.3,.72,.28)),pw(2600,(9,6,3))): a=n.new('ShaderNodeVectorMath'); l.new(s,a.inputs[0]); l.new(q,a.inputs[1]); s=a.outputs[0]
l.new(s,bg.inputs[0]); bg.inputs[1].default_value=.62
sl=bpy.data.lights.new('s','SUN'); so=bpy.data.objects.new('s',sl); S.collection.objects.link(so); sl.energy=5.5; sl.color=(1,.60,.30); sl.angle=.03; so.rotation_euler=(-sd).to_track_quat('-Z','Y').to_euler()
# the clouds: a slab of air, thick where hills of noise stand in it
Z0,Z1=-16.,5.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,150,(Z0+Z1)/2),scale=(420,300,Z1-Z0)); o=bpy.context.object; m=bpy.data.materials.new('v'); m.use_nodes=True; o.data.materials.append(m); n,l=m.node_tree.nodes,m.node_tree.links; n.clear(); out=n.new('ShaderNodeOutputMaterial'); vo=n.new('ShaderNodeVolumePrincipled'); l.new(vo.outputs[0],out.inputs['Volume']); vo.inputs['Color'].default_value=(.995,.99,.985,1); vo.inputs['Anisotropy'].default_value=.35
g=n.new('ShaderNodeNewGeometry'); sz=n.new('ShaderNodeSeparateXYZ'); l.new(g.outputs['Position'],sz.inputs[0])
def math_(op,a,b=None,cl=False):
    k=n.new('ShaderNodeMath'); k.operation=op; k.use_clamp=cl
    for i,x in enumerate((a,b)):
        if x is None: continue
        if isinstance(x,(int,float)): k.inputs[i].default_value=x
        else: l.new(x,k.inputs[i])
    return k.outputs[0]
def noise(sc,det,ro,vec=None,flat=1.):
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(sc,sc,sc*flat); l.new(g.outputs['Position'],mp.inputs[0]); q=n.new('ShaderNodeTexNoise'); q.inputs['Scale'].default_value=1; q.inputs['Detail'].default_value=det; q.inputs['Roughness'].default_value=ro; l.new(mp.outputs[0],q.inputs[0]); return q.outputs[0]
def cells(sc):
    mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=(sc,sc,sc); l.new(g.outputs['Position'],mp.inputs[0]); q=n.new('ShaderNodeTexVoronoi'); q.feature='SMOOTH_F1'; q.inputs['Scale'].default_value=1; q.inputs['Smoothness'].default_value=.35; l.new(mp.outputs[0],q.inputs[0]); return q.outputs['Distance']
hill=noise(.034,3,.52,flat=.15); big=cells(.17); mid=cells(.46); small=cells(1.15); fine=noise(2.2,5,.62)
h=math_('MULTIPLY',math_('SUBTRACT',hill,.5),58.); h=math_('SUBTRACT',h,math_('MULTIPLY',big,6.5)); h=math_('SUBTRACT',h,math_('MULTIPLY',mid,2.6)); h=math_('SUBTRACT',h,math_('MULTIPLY',small,1.1)); h=math_('ADD',h,math_('MULTIPLY',math_('SUBTRACT',fine,.5),1.1)); h=math_('ADD',h,-5.6)
d=math_('MULTIPLY',math_('SUBTRACT',h,sz.outputs[2]),5.,True); d=math_('ADD',math_('MULTIPLY',d,22.),.0005); l.new(d,vo.inputs['Density'])
bpy.ops.mesh.primitive_plane_add(size=900,location=(0,300,-15.95)); q=bpy.data.materials.new('g'); q.use_nodes=True; b=q.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(.10,.13,.22,1); b.inputs['Roughness'].default_value=1; bpy.context.object.data.materials.append(q)
S.render.threads_mode='FIXED'; S.render.threads=4; S.render.filepath=OUT; bpy.ops.render.render(write_still=True); print('sky',round(time.time()-t0,1))

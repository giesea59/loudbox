# the pennants on the line: cloth in five faded colours, three widths; each its own render, light from everywhere and a little from the front
import bpy,math,random,sys
from mathutils import Vector as V, noise as N
OUT='/home/user/lab/nl/out/'
def go(name,w,col,seed):
    bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=40; S.cycles.use_denoising=True; S.render.film_transparent=True; S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; S.render.resolution_x=round(200*(w+.12)); S.render.resolution_y=236
    c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o; c.type='ORTHO'; c.ortho_scale=max(w+.12,1.18); c.sensor_fit='HORIZONTAL' if w+.12>1.18 else 'VERTICAL'; o.location=(0,-4,0); o.rotation_euler=(math.pi/2,0,0)
    nu,nv=int(70*w)+30,90; vs=[]
    for j in range(nv+1):
        for i in range(nu+1):
            u=i/nu; v=j/nv; x=(u-.5)*w; fr=.018*N.noise(V((u*w*22,seed,1)))*(v>.985); z=.53-1.02*v-fr; fold=.020*math.sin(u*w*7+seed+1.6*v)*v+.045*N.noise(V((u*w*1.8+seed,v*1.2,0)))*(.3+v)+.012*N.noise(V((u*w*7,v*2.5,seed)))*(1.2-v*.5); pin=min(u,1-u)*w; sag=.020*(1-math.exp(-pin*6)); vs.append((x+.012*N.noise(V((v*5,seed,3)))*(1 if u>.5 else -1)*2*abs(u-.5),fold,z-sag*(1-v)))
    fs=[(j*(nu+1)+i,j*(nu+1)+i+1,(j+1)*(nu+1)+i+1,(j+1)*(nu+1)+i) for j in range(nv) for i in range(nu)]; me=bpy.data.meshes.new('f'); me.from_pydata(vs,[],fs); me.polygons.foreach_set('use_smooth',[True]*len(fs)); me.update()
    m=bpy.data.materials.new('m'); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=.95; b.inputs['Specular IOR Level'].default_value=.1; tc=n.new('ShaderNodeTexCoord'); t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=5; t.inputs['Detail'].default_value=9; l.new(tc.outputs['Object'],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.32; r.color_ramp.elements[1].position=.70; r.color_ramp.elements[0].color=(*[q*.62 for q in col],1); r.color_ramp.elements[1].color=(*[min(1,q*1.12+.02) for q in col],1); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    wv=n.new('ShaderNodeTexWave'); wv.inputs['Scale'].default_value=60; wv.bands_direction='Z'; l.new(tc.outputs['Object'],wv.inputs[0]); w2=n.new('ShaderNodeTexWave'); w2.inputs['Scale'].default_value=60; l.new(tc.outputs['Object'],w2.inputs[0]); a=n.new('ShaderNodeMath'); l.new(wv.outputs[0],a.inputs[0]) if 0 else None; l.new(wv.outputs[1],a.inputs[0]); l.new(w2.outputs[1],a.inputs[1]); bu=n.new('ShaderNodeBump'); bu.inputs['Distance'].default_value=.003; bu.inputs['Strength'].default_value=.5; l.new(a.outputs[0],bu.inputs['Height']); l.new(bu.outputs[0],b.inputs['Normal'])
    me.materials.append(m); f=bpy.data.objects.new('f',me); S.collection.objects.link(f); so=f.modifiers.new('s','SOLIDIFY'); so.thickness=.006
    W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[0].default_value=(1,1,1,1); W.node_tree.nodes['Background'].inputs[1].default_value=.55
    L=bpy.data.lights.new('l','SUN'); L.energy=2.2; L.angle=.15; q=bpy.data.objects.new('l',L); q.rotation_euler=(math.radians(58),0,math.radians(-52)); S.collection.objects.link(q); S.render.filepath=OUT+name; bpy.ops.render.render(write_still=True)
COL=[(.34,.045,.035),(.62,.57,.46),(.035,.10,.24),(.50,.27,.04),(.05,.17,.09)]
for i,c in enumerate(COL): go(f'fS{i}',.86,c,i*3.7+1)
for i,k in enumerate((0,2,4)): go(f'fM{i}',2.7,COL[k],i*5.1+20)
go('fL',10,COL[1],50)

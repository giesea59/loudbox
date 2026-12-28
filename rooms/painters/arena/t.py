import sys,time,bpy,math,random; sys.path.insert(0,'/home/user/lab/ar'); from people import *
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; S.render.engine='CYCLES'; S.cycles.device='CPU'; S.cycles.samples=16; S.cycles.use_denoising=True; S.render.resolution_x=1500; S.render.resolution_y=620
cols=[(.45,.27,.19),(.03,.018,.012),(.10,.16,.30),(.03,.035,.06),(.02,.02,.02),(.35,.10,.09)]; M=[]
for i,c in enumerate(cols): m=bpy.data.materials.new(str(i)); m.use_nodes=True; m.node_tree.nodes['Principled BSDF'].inputs['Base Color'].default_value=(*c,1); m.node_tree.nodes['Principled BSDF'].inputs['Roughness'].default_value=.6; M.append(m)
M.append(M[5])
t=time.time()
for i,p in enumerate(('up2','up1','sign','phone','clap','low','idle')):
    v,f,mt,inf=person(i*7+3,p,1.72,.010); me=bpy.data.meshes.new('p'); me.from_pydata(v.tolist(),[],f.tolist()); [me.materials.append(m) for m in M]; me.polygons.foreach_set('material_index',mt.tolist()); me.polygons.foreach_set('use_smooth',[True]*len(f)); o=bpy.data.objects.new('p',me); S.collection.objects.link(o); o.location=((i-3)*.86,0,0); print(p,len(f),round(time.time()-t,1),flush=True)
    for e in inf['eyes']: bpy.ops.mesh.primitive_uv_sphere_add(radius=.0115,location=(e[0]+(i-3)*.86,e[1]+.004,e[2])); bpy.context.object.data.materials.append(M[4])
c=bpy.data.cameras.new('c'); o=bpy.data.objects.new('c',c); S.collection.objects.link(o); S.camera=o; o.location=(0,-7,2.6); o.rotation_euler=(math.radians(82),0,0); c.lens=42
W=bpy.data.worlds.new('w'); S.world=W; W.use_nodes=True; W.node_tree.nodes['Background'].inputs[1].default_value=.25
for loc,e,col in(((-3,4,5),700,(.5,.7,1)),((3,4,5),700,(1,.5,.8)),((0,-6,4),260,(1,.85,.7))): L=bpy.data.lights.new('l','AREA'); L.energy=e; L.size=1; L.color=col; q=bpy.data.objects.new('l',L); q.location=loc; q.rotation_euler=(V((0,0,1.4))-V(loc)).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(q)
S.view_settings.view_transform='AgX'; S.render.filepath='/home/user/lab/out/ar.png'; bpy.ops.render.render(write_still=True)

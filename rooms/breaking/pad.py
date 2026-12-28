# pad.py: the controller you throw. Our own shape. -> pad.npz (pos, normal, material, triangles), metres; mats: 0 shell, 1 black rubber, 2 grey, 3-6 buttons, 7 light
import bpy,math,numpy as np,sys
from mathutils import Vector as V, Matrix
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene
def ob(name,vs,fs): me=bpy.data.meshes.new(name); me.from_pydata(vs,[],fs); o=bpy.data.objects.new(name,me); S.collection.objects.link(o); return o
def sel(o): bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o
def ell(c,r,rot=(0,0,0)): bpy.ops.mesh.primitive_uv_sphere_add(segments=48,ring_count=32,radius=1,location=c,rotation=rot); o=bpy.context.object; o.scale=r; return o
def rbox(c,s,b,rot=(0,0,0),seg=4): bpy.ops.mesh.primitive_cube_add(size=1,location=c,rotation=rot); o=bpy.context.object; o.scale=s; bpy.ops.object.transform_apply(location=False,rotation=False,scale=True); m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=seg; return o
def cyl(c,r,h,b,rot=(0,0,0),n=28): bpy.ops.mesh.primitive_cylinder_add(vertices=n,radius=r,depth=h,location=c,rotation=rot); o=bpy.context.object; m=o.modifiers.new('b','BEVEL'); m.width=b; m.segments=2; m.limit_method='ANGLE'; return o
# the shell: z up is the face with the buttons, y away from the hands. All one soft body
parts=[]
for s in(-1,1):
    parts+=[ell((s*.045,.004,0),(.0300,.0285,.0150)),ell((s*.0525,-.022,-.002),(.0200,.034,.0140),(0,0,s*.36)),ell((s*.0585,-.042,-.0045),(.0145,.0195,.0118),(0,0,s*.45))]
parts+=[rbox((0,.006,0),(.080,.038,.0225),.0095,seg=6),rbox((0,.020,.001),(.105,.016,.019),.0075,seg=5)]
for p in parts:
    sel(p)
    for m in list(p.modifiers): bpy.ops.object.modifier_apply(modifier=m.name)
bpy.ops.object.select_all(action='DESELECT'); [p.select_set(True) for p in parts]; bpy.context.view_layer.objects.active=parts[0]; bpy.ops.object.join(); sh=bpy.context.object
sel(sh); bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
r=sh.modifiers.new('r','REMESH'); r.mode='VOXEL'; r.voxel_size=.0011; bpy.ops.object.modifier_apply(modifier='r')
sm=sh.modifiers.new('s','SMOOTH'); sm.factor=.5; sm.iterations=26; bpy.ops.object.modifier_apply(modifier='s')
# a shallow round dish under the cross and under the four buttons, and a seam where its two halves meet
me=sh.data; P=np.empty(len(me.vertices)*3); me.vertices.foreach_get('co',P); P=P.reshape(-1,3)
for s in(-1,1): d=np.hypot(P[:,0]-s*.0435,P[:,1]-.0035); up=P[:,2]>0; f=np.clip((.0205-d)/.0035,0,1); f=f*f*(3-2*f); top=.0131; P[up,2]=np.where(f[up]>0,P[up,2]*(1-f[up])+np.minimum(P[up,2],top)*f[up],P[up,2])
f=np.clip(1-np.abs(P[:,2]+.001)/.0009,0,1); c=np.hypot(P[:,0],P[:,1]); n=np.empty(len(P)*3); me.vertices.foreach_get('normal',n); n=n.reshape(-1,3); P-=n*(f*.0007)[:,None]
me.vertices.foreach_set('co',P.ravel()); me.update()
dc=sh.modifiers.new('d','DECIMATE'); dc.ratio=min(1,5200/ (len(me.polygons)*2)); bpy.ops.object.modifier_apply(modifier='d'); bpy.ops.object.shade_smooth()
G=[(sh,0)]; T=.0134
# the cross
bm=[(-.0040,-.0125),(.0040,-.0125),(.0040,-.0040),(.0125,-.0040),(.0125,.0040),(.0040,.0040),(.0040,.0125),(-.0040,.0125),(-.0040,.0040),(-.0125,.0040),(-.0125,-.0040),(-.0040,-.0040)]
x0,y0=-.0435,.0035; vs=[(x0+a,y0+b,T-.002) for a,b in bm]+[(x0+a,y0+b,T+.0030-.0010*(1-min(1,math.hypot(a,b)/.010))) for a,b in bm]; o=ob('cross',vs,[tuple(range(12,24))]+[(i,(i+1)%12,12+(i+1)%12,12+i) for i in range(12)]); m=o.modifiers.new('b','BEVEL'); m.width=.0009; m.segments=2; m.limit_method='ANGLE'; G.append((o,1))
for a,b,k in((1,0,3),(-1,0,4),(0,1,5),(0,-1,6)): G.append((cyl((.0435+a*.0098,.0035+b*.0098,T+.0005),.0050,.0050,.0012),k))
for s in(-1,1): G.append((rbox((s*.0085,-.0015,.0112),(.0095,.0036,.0030),.0012,(0,0,.45),2),1))
G.append((cyl((0,.0135,.0112),.0014,.0016,.0003,n=14),7))
for s in(-1,1): G.append((rbox((s*.0435,.0290,.0010),(.0300,.0060,.0090),.0028,(0,0,-s*.12),3),2))
G.append((cyl((0,.0300,.0010),.0035,.0100,.0008,(math.pi/2,0,0),16),1)); 
for i in range(3): G.append((cyl((0,.0360+i*.0028,.0010),.0030-.0003*i,.0014,.0003,(math.pi/2,0,0),14),1))
dg=bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); PP=[];NN=[];KK=[];II=[]
for o,k in G:
    if o is not sh: sel(o); bpy.ops.object.shade_smooth_by_angle(angle=math.radians(40))
    e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()); me=e.to_mesh(); me.calc_loop_triangles(); W=o.matrix_world; R=W.to_3x3().inverted().transposed(); seen={}; cn=me.corner_normals
    for t in me.loop_triangles:
        for l in t.loops:
            v=me.loops[l].vertex_index; n=(R@cn[l].vector).normalized(); q=(v,round(n.x,2),round(n.y,2),round(n.z,2))
            if q not in seen: seen[q]=len(PP); PP.append((W@me.vertices[v].co)[:]); NN.append(n[:]); KK.append(k)
            II.append(seen[q])
np.savez('pad.npz',p=np.array(PP,np.float32),n=np.array(NN,np.float32),k=np.array(KK,np.uint8),i=np.array(II,np.uint32)); P=np.array(PP); print(len(PP),len(II)//3,P.min(0),P.max(0))
if len(sys.argv)>1:   # a look at it
    C=[(.30,.31,.34),(.02,.02,.022),(.10,.10,.11),(.6,.05,.04),(.05,.2,.6),(.75,.5,.05),(.05,.45,.15),(1,.1,.1)]
    for o,k in G:
        m=bpy.data.materials.new('m'); m.use_nodes=True; b=m.node_tree.nodes['Principled BSDF']; b.inputs['Base Color'].default_value=(*C[k],1); b.inputs['Roughness'].default_value=.35; o.data.materials.clear(); o.data.materials.append(m)
    S.render.engine='CYCLES'; S.cycles.samples=48; S.cycles.use_denoising=True; S.render.resolution_x=900; S.render.resolution_y=420; w=bpy.data.worlds.new('w'); S.world=w; w.use_nodes=True; w.node_tree.nodes['Background'].inputs[0].default_value=(.3,.35,.5,1); w.node_tree.nodes['Background'].inputs[1].default_value=.4
    l=bpy.data.lights.new('a','AREA'); l.energy=2; l.size=.2; lo=bpy.data.objects.new('a',l); lo.location=(-.2,.1,.4); lo.rotation_euler=(V((0,0,0))-lo.location).to_track_quat('-Z','Y').to_euler(); S.collection.objects.link(lo)
    c=bpy.data.cameras.new('c'); co=bpy.data.objects.new('c',c); co.location=(.05,-.22,.20); co.rotation_euler=(V((0,-.005,0))-co.location).to_track_quat('-Z','Y').to_euler(); c.lens=50; S.collection.objects.link(co); S.camera=co; S.render.filepath=sys.argv[1]; S.render.image_settings.file_format='JPEG'; S.view_settings.view_transform='AgX'; bpy.ops.render.render(write_still=True)

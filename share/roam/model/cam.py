import bpy,sys,math,json,time
from mathutils import Vector
a=json.loads(sys.argv[-1]);bpy.ops.wm.open_mainfile(filepath='/tmp/vesper-model/town.blend');sc=bpy.context.scene;c=sc.camera
for m in bpy.data.materials:m.cycles.emission_sampling='NONE'
for s in a:
    t=time.time();c.location=s['eye'];c.rotation_euler=(Vector(s['at'])-c.location).to_track_quat('-Z','Y').to_euler();c.data.lens_unit='FOV';c.data.angle=math.radians(s['fov']);sc.render.resolution_x,sc.render.resolution_y=s['size'];sc.cycles.samples=s.get('n',32);sc.view_settings.exposure=s.get('ev',.9)
    if s.get('tram'):
        def M_(n,col,r):
            m=bpy.data.materials.new(n);m.use_nodes=True;b=m.node_tree.nodes['Principled BSDF'];b.inputs['Base Color'].default_value=(*col,1);b.inputs['Roughness'].default_value=r;return m
        paint=M_('tp',(.10,.012,.01),.3);wood=M_('tw',(.16,.075,.03),.35);brass=M_('tb',(.6,.38,.12),.25);cloth=M_('tc',(.02,.022,.03),.9);skin=M_('ts',(.35,.2,.13),.6);hair=M_('th',(.02,.012,.008),.7)
        mw=c.matrix_world if False else __import__('mathutils').Matrix.Translation(c.location)@c.rotation_euler.to_matrix().to_4x4()
        def bx(x,y,z,a,b,d,m,bev=.012):
            import bmesh;q=bmesh.new();bmesh.ops.create_cube(q,size=1);bmesh.ops.scale(q,vec=(a,b,d),verts=q.verts);bmesh.ops.bevel(q,geom=q.edges[:],offset=bev,segments=2,affect='EDGES');me=bpy.data.meshes.new('f');q.to_mesh(me);q.free();me.materials.append(m);o=bpy.data.objects.new('frame',me);sc.collection.objects.link(o);o.matrix_world=mw@__import__('mathutils').Matrix.Translation((x,y,z));return o
        def sp(x,y,z,r,m,sc_=(1,1,1)):
            import bmesh;q=bmesh.new();bmesh.ops.create_uvsphere(q,u_segments=24,v_segments=16,radius=r);me=bpy.data.meshes.new('f');q.to_mesh(me);q.free();me.materials.append(m);me.polygons.foreach_set('use_smooth',[True]*len(me.polygons));o=bpy.data.objects.new('frame',me);sc.collection.objects.link(o);o.matrix_world=mw@__import__('mathutils').Matrix.Translation((x,y,z))@__import__('mathutils').Matrix.Diagonal((*sc_,1));return o
        D=-1.6
        bx(0,.80,D,3.2,.50,.10,paint);bx(0,.545,D+.05,3.2,.035,.05,brass);bx(0,-.80,D,3.2,.46,.10,paint);bx(0,-.56,D+.08,3.2,.05,.20,wood)
        for x in(-1.03,.33):bx(x,0,D,.075,1.3,.10,paint);bx(x,0,D+.06,.03,1.3,.03,wood)
        bx(0,.50,-1.15,3.2,.022,.022,brass,.005)
        def hoop(x,y,z):
            cu=bpy.data.curves.new('h','CURVE');cu.dimensions='3D';cu.bevel_depth=.0075;cu.bevel_resolution=4;sp_=cu.splines.new('NURBS');P=[(0,.055),(-.022,.03),(-.05,-.02),(-.045,-.04),(0,-.043),(.045,-.04),(.05,-.02),(.022,.03)];sp_.points.add(len(P)-1)
            for i,(u,v) in enumerate(P):sp_.points[i].co=(u,v,0,1)
            sp_.use_cyclic_u=True;sp_.order_u=3;cu.resolution_u=12;cu.materials.append(wood);o=bpy.data.objects.new('frame',cu);sc.collection.objects.link(o);o.matrix_world=mw@__import__('mathutils').Matrix.Translation((x,y,z))
        for x in(-.62,-.15,.62):bx(x,.45,-1.15,.024,.10,.005,cloth,.002);hoop(x,.345,-1.15)
        l=bpy.data.lights.new('in','POINT');l.color=(1,.62,.3);l.energy=5;l.shadow_soft_size=.15;o=bpy.data.objects.new('in',l);sc.collection.objects.link(o);o.matrix_world=mw@__import__('mathutils').Matrix.Translation((.2,.75,-.2))
        c.data.clip_start=.05
    sc.render.image_settings.file_format='JPEG';sc.render.image_settings.quality=93;sc.render.filepath='/tmp/vesper-model/'+s['name']+'.jpg';bpy.ops.render.render(write_still=True);print(s['name'],round(time.time()-t))
    # how far everything is, for the air between
    vl=bpy.context.view_layer
    if 'DEPTH' not in bpy.data.materials:
        m=bpy.data.materials.new('DEPTH');m.use_nodes=True;n=m.node_tree;n.nodes.clear();cd=n.nodes.new('ShaderNodeCameraData');d=n.nodes.new('ShaderNodeMath');d.operation='DIVIDE';d.inputs[1].default_value=6000;e=n.nodes.new('ShaderNodeEmission');o=n.nodes.new('ShaderNodeOutputMaterial');n.links.new(cd.outputs['View Distance'],d.inputs[0]);n.links.new(d.outputs[0],e.inputs[0]);n.links.new(e.outputs[0],o.inputs[0])
    vl.material_override=bpy.data.materials['DEPTH'];v=sc.view_settings;keep=(v.view_transform,v.look,v.exposure);v.view_transform='Raw';v.look='None';v.exposure=0;sc.render.film_transparent=True;sc.render.image_settings.file_format='PNG';sc.render.image_settings.color_mode='RGBA';sc.render.image_settings.color_depth='16';sc.cycles.use_denoising=False;sc.cycles.samples=4
    L=[o for o in bpy.data.objects if o.type=='LIGHT' or o.name.startswith(('ray','beam'))]
    for o in L:o.hide_render=True
    sc.render.filepath='/tmp/vesper-model/'+s['name']+'-z.png';bpy.ops.render.render(write_still=True)
    for o in L:o.hide_render=False
    vl.material_override=None;v.view_transform,v.look,v.exposure=keep;sc.render.film_transparent=False;sc.render.image_settings.color_mode='RGB';sc.render.image_settings.color_depth='8';sc.cycles.use_denoising=True
    print('with depth',round(time.time()-t))

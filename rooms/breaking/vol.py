# vol.py <room|screen|lamp> <spp>: how much light comes from each of six sides at many places over the desk (tiny white dice baked by Cycles) -> r/vol-<mode>.npy [z,y,x,6,3]
import sys; MODE_,SPP_=sys.argv[1],sys.argv[2]; sys.argv=['desk.py',MODE_,SPP_,'64','none','clean']
SRC=open('desk.py').read(); exec(SRC[:SRC.index("if len(sys.argv)>4")]); src=src[:src.index("S.render.image_settings.file_format")].replace('EXTRA()','')
exec(compile(src,'room.py','exec'))
NX,NY,NZ=20,11,10; X0,X1,Y0,Y1,Z0,Z1=-.95,.95,.22,1.05,-.163,.42; h=.0012
xs,ys,zs=np.linspace(X0,X1,NX),np.linspace(Y0,Y1,NY),np.linspace(Z0,Z1,NZ); vs=[];fs=[]
F=[((1,0,0),[(1,-1,-1),(1,1,-1),(1,1,1),(1,-1,1)]),((-1,0,0),[(-1,1,-1),(-1,-1,-1),(-1,-1,1),(-1,1,1)]),((0,1,0),[(1,1,-1),(-1,1,-1),(-1,1,1),(1,1,1)]),((0,-1,0),[(-1,-1,-1),(1,-1,-1),(1,-1,1),(-1,-1,1)]),((0,0,1),[(-1,-1,1),(1,-1,1),(1,1,1),(-1,1,1)]),((0,0,-1),[(-1,1,-1),(1,1,-1),(1,-1,-1),(-1,-1,-1)])]
for z in zs:
    for y in ys:
        for x in xs:
            for _,q in F: k=len(vs); vs+=[(x+a*h,y+b*h,z+c*h) for a,b,c in q]; fs.append((k,k+1,k+2,k+3))
me=bpy.data.meshes.new('dice'); me.from_pydata(vs,[],fs); m,n,l=mat('white'); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(1,1,1,1); b.inputs['Specular IOR Level'].default_value=0; me.materials.append(m)
at=me.color_attributes.new('L','FLOAT_COLOR','POINT'); me.color_attributes.active_color=at; o=bpy.data.objects.new('dice',me); S.collection.objects.link(o)
bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.context.view_layer.objects.active=o; o.visible_diffuse=o.visible_glossy=o.visible_shadow=False
S.render.bake.target='VERTEX_COLORS'; S.render.bake.use_pass_direct=S.render.bake.use_pass_indirect=True; S.render.bake.use_pass_color=False; S.cycles.use_denoising=False
bpy.ops.object.bake(type='DIFFUSE',pass_filter={'DIRECT','INDIRECT'},target='VERTEX_COLORS'); a=np.empty(len(vs)*4,np.float32); at=o.data.color_attributes['L']; at.data.foreach_get('color',a); a=a.reshape(NZ,NY,NX,6,4,4)[...,:3].mean(4); np.save(f'r/vol-{MODE}.npy',a); print(MODE,a.shape,a.mean((0,1,2)),round(time.time()-t0,1))

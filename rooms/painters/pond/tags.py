# the little wooden boards that hang from the cord, seen straight on; and the koi's skins
import sys; WH=sys.argv[1]; src=open('/home/user/lab/pd/pond.py').read(); sys.argv=['x','none','96']; exec(src[:src.rindex('\ndict(pads=pads')]); OUT='/home/user/lab/pd/pool/'
def tag(name,w,h,seed,px=170):
    fresh(int((w+.3)*px),int((h+.5)*px),max(w+.3,h+.5),sun=0,fill=.55); S.render.image_settings.file_format='OPEN_EXR'; S.render.image_settings.color_mode='RGBA'; S.render.image_settings.color_depth='16'; r=random.Random(seed)
    l=bpy.data.lights.new('s','SUN'); l.energy=2.6; l.angle=.03; l.color=(1,.86,.66); o=bpy.data.objects.new('s',l); o.rotation_mode='QUATERNION'; o.rotation_quaternion=V((.62,-.45,-.60)).normalized().to_track_quat('-Z','Y'); C.objects.link(o)
    a,hh=woodpic(1024,512,seed,(.26,.165,.085),(.52,.37,.22),rings=20); m=mat('w',.6,im=img('a',a),bump=img('h',np.repeat(hh[...,None],3,2),True),bs=.006); me=bpy.data.meshes.new('t'); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); bmesh.ops.scale(b,vec=(w,h,.09),verts=b.verts); bmesh.ops.bevel(b,geom=b.edges[:],offset=.018,segments=3,profile=.6,affect='EDGES'); bmesh.ops.subdivide_edges(b,edges=b.edges[:],cuts=3); u=b.loops.layers.uv.new('u')
    for v in b.verts: v.co.x+=.010*N.noise(v.co*3+V((seed,0,0))); v.co.y+=.010*N.noise(v.co*3+V((0,seed,0)))
    ox=r.random()*.3
    for f in b.faces:
        for q in f.loops: q[u].uv=(ox+q.vert.co.x*.20+.3,q.vert.co.y*.5+.5)
    b.to_mesh(me); b.free(); [setattr(p,'use_smooth',True) for p in me.polygons]; me.materials.append(m); me2=put(me,Matrix()); me2.modifiers.new('e','EDGE_SPLIT').split_angle=.7
    dk=mat('hole',.9,(.012,.008,.005)); rp=mat('rope',.9,(.30,.21,.12))
    for x in ((0,) if w<1.5 else (-w*.5+.22,w*.5-.22)):
        put(ico('h',3,dk),T((x,h*.5-.13,.047))@Matrix.Diagonal((.040,.040,.004,1)))
        for s in(-1,1): cu=bpy.data.curves.new('c','CURVE'); cu.dimensions='3D'; cu.bevel_depth=.014; sp=cu.splines.new('POLY'); sp.points.add(1); sp.points[0].co=(x,h*.5-.12,.052,1); sp.points[1].co=(x+s*.045,h*.5+.24,.03,1); o=bpy.data.objects.new('c',cu); C.objects.link(o); cu.materials.append(rp)
    S.render.filepath=OUT+name; bpy.ops.render.render(write_still=True)
if WH=='tags':
    for i in range(3): tag(f'tagS{i}',.78,1.0,50+i)
    tag('tagM0',2.5,.92,61,130); tag('tagM1',2.5,.92,62,130); tag('tagL',6.2,.92,64,130)
else:
    from PIL import Image
    A=np.zeros((512*3,2048,3))
    for k,kind in enumerate(KINDS):
        a,h=koipic(kind,(11,23,37,5,8,3)[k],1024,512); gy,gx=np.gradient(h); sh=np.clip(1+(-gx*5+gy*3),.6,1.45); a=a*sh[...,None]; A[(k//2)*512:(k//2+1)*512,(k%2)*1024:(k%2+1)*1024]=a
    Image.fromarray((np.clip(A,0,1)*255).astype('uint8')).save('/home/claude/loudbox/rooms/pond-koi.webp',quality=74,method=6); print('koi',os.path.getsize('/home/claude/loudbox/rooms/pond-koi.webp'))

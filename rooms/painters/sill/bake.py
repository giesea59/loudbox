import numpy as np,time
t0=time.time(); say=lambda *a:print(round(time.time()-t0),*a,flush=True)
for o in list(C.objects):
    if '_-1' in o.name or o.name.endswith('_1'): bpy.data.objects.remove(o)
dg=bpy.context.evaluated_depsgraph_get(); mats=[]; bm=bmesh.new(); art=bm.loops.layers.uv.new('art'); GL=bm.faces.layers.int.new('glow')
for o in OBJ:
    e=o.evaluated_get(dg); me=e.to_mesh(); n0=len(bm.verts); b=bmesh.new(); b.from_mesh(me); b.transform(o.matrix_world); ua=b.loops.layers.uv.get('art'); V=[bm.verts.new(v.co) for v in b.verts]
    for f in b.faces:
        try: q=bm.faces.new([V[v.index] for v in f.verts])
        except ValueError: continue
        m=o.data.materials[min(f.material_index,len(o.data.materials)-1)]
        if m not in mats: mats.append(m)
        q.material_index=mats.index(m); q.smooth=f.smooth; q[GL]=o.get('glow',0)
        if ua:
            for a,c in zip(q.loops,f.loops): a[art].uv=c[ua].uv
    b.free(); e.to_mesh_clear(); bpy.data.objects.remove(o)
for x in (1.0,2.0):
    g=[v for v in bm.verts]+bm.edges[:]+bm.faces[:]; long_=[f for f in bm.faces if max(v.co.x for v in f.verts)-min(v.co.x for v in f.verts)>1.2 or max(v.co.x for v in f.verts)-min(v.co.x for v in f.verts)>.9 and False]
    es=set(e for f in long_ for e in f.edges); vs=set(v for f in long_ for v in f.verts); r=bmesh.ops.bisect_plane(bm,geom=list(long_)+list(es)+list(vs),plane_co=(x,0,0),plane_no=(1,0,0)); bmesh.ops.split_edges(bm,edges=[e for e in r['geom_cut'] if isinstance(e,bmesh.types.BMEdge)])
me=bpy.data.meshes.new('all'); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; J=bpy.data.objects.new('all',me); C.objects.link(J); at=me.uv_layers.new(name='atlas'); me.uv_layers.active=at; at.active_render=False; me.uv_layers['art'].active_render=True
bpy.context.view_layer.objects.active=J; J.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0016,area_weight=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.uv.pack_islands(margin=.0018,rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); say('uv',len(me.polygons))
for k in (-1,1): q=bpy.data.objects.new(f'n{k}',me); q.location=(k*L,0,0); C.objects.link(q)
S.render.bake.margin=6; S.render.bake.use_selected_to_active=False; S.cycles.max_bounces=5; S.cycles.use_denoising=False
def bake(name,kind,filt,spp,size):
    im=bpy.data.images.new(name,size,size,float_buffer=True); im.colorspace_settings.name='Linear Rec.709' if kind!='x' else im.colorspace_settings.name
    for m in mats:
        n=m.node_tree.nodes; t=n.get('BK') or n.new('ShaderNodeTexImage'); t.name='BK'; t.image=im; n.active=t
    S.cycles.samples=spp; bpy.ops.object.bake(type=kind,pass_filter=filt,use_clear=True); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(size,size,4)[::-1]; np.save(f'/home/user/lab/bl/{name}.npy',a[:,:,:3]); say(name,a[:,:,:3].mean(),a[:,:,:3].max())
bake('albedo','DIFFUSE',{'COLOR'},8,SIZE)
def only(*k):
    win.hide_render='win' not in k; room.hide_render='room' not in k; dial.hide_render='dial' not in k
    for c in cands: c.hide_render='cand' not in k
SP=int(os.environ.get('SPP','48'))
only('win'); bake('lwin','DIFFUSE',{'DIRECT','INDIRECT'},SP,SIZE); only('cand'); bake('lcand','DIFFUSE',{'DIRECT','INDIRECT'},SP,SIZE); only('dial'); bake('ldial','DIFFUSE',{'DIRECT','INDIRECT'},SP//2,SIZE)
# the mesh for gl3d: triangles, corners put together where they agree
import struct,json
me.calc_loop_triangles(); nl=len(me.loops); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); vi=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',vi); no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(nl*2,np.float32); me.uv_layers['atlas'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
tri=np.array([list(t.loops) for t in me.loop_triangles],np.int32); pm=np.array([t.material_index for t in me.loop_triangles]); gl=[d.value for d in me.attributes['glow'].data]; pg=np.array([gl[t.polygon_index] for t in me.loop_triangles]); col=np.zeros((nl,4),np.uint8); rm=np.array([list(m['p']) for m in mats])
for t,m,g in zip(tri,pm,pg): col[t]=[int(rm[m][0]*255),int(rm[m][1]*255),g*32,255]
lo=co.min(0);hi=co.max(0);half=np.maximum((hi-lo)/2,1e-6);mid=(hi+lo)/2; q=np.zeros(nl,np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',2),('c','u1',4)])); q['p'][:,:3]=np.round((co[vi]-mid)/half*32767); q['n'][:,:3]=np.round(no*127); q['u']=np.round(np.clip(uv,0,1)*65535); q['c']=col
un,inv=np.unique(q,return_inverse=True); ix=inv.reshape(-1)[tri].astype(np.uint16 if len(un)<65536 else np.uint32); vb=un.tobytes(); vb+=b'\0'*(-len(vb)%4); ib=ix.tobytes(); h=dict(mesh=[dict(name='sill',v=0,vn=len(un),i=len(vb),stride=20,uv1=True,col=True,lo=lo.tolist(),hi=hi.tolist(),i32=bool(ix.dtype==np.uint32),mat='sill')]); h['mesh'][0]['in']=int(ix.size); h['data']=dict(len=L,candle=list(CAND),mug=[MX,MY,.0719],radio=[list(r) for r in RT], front=[-RD/2,.006,RW,RH], sleeve=[list(r) for r in ST], sw=SW)
j=json.dumps(h).encode(); open('/home/claude/loudbox/rooms/rain-sill.bin','wb').write(struct.pack('<II',0x3144334C,len(j))+j+b'\0'*(-len(j)%4)+vb+ib); say('mesh',len(un),ix.size//3)

import numpy as np,time
t0=time.time(); say=lambda *a:print(round(time.time()-t0),*a,flush=True)
dg=bpy.context.evaluated_depsgraph_get(); mats=[]; bm=bmesh.new(); art=bm.loops.layers.uv.new('art'); GL=bm.faces.layers.int.new('glow'); SM_=bm.faces.layers.int.new('small')
for o in OBJ:
    e=o.evaluated_get(dg); me=e.to_mesh(); n0=len(bm.verts); b=bmesh.new(); b.from_mesh(me); b.transform(o.matrix_world); ua=b.loops.layers.uv.get('art'); V=[bm.verts.new(v.co) for v in b.verts]
    for f in b.faces:
        try: q=bm.faces.new([V[v.index] for v in f.verts])
        except ValueError: continue
        m=o.data.materials[min(f.material_index,len(o.data.materials)-1)]
        if m not in mats: mats.append(m)
        q.material_index=mats.index(m); q.smooth=f.smooth; q[GL]=o.get('glow',0); q[SM_]=1 if o.get('small') else 2 if o.name.startswith(('plate','ckface','tag_','card','vu','note','log','air','sticker')) or o.name=='deck' else 0
        if ua:
            for a,c in zip(q.loops,f.loops): a[art].uv=c[ua].uv
    b.free(); e.to_mesh_clear(); bpy.data.objects.remove(o)
me=bpy.data.meshes.new('all'); bm.to_mesh(me); bm.free(); [me.materials.append(m) for m in mats]; J=bpy.data.objects.new('all',me); C.objects.link(J); at=me.uv_layers.new(name='atlas'); me.uv_layers.active=at; at.active_render=False; me.uv_layers['art'].active_render=True
bpy.context.view_layer.objects.active=J; J.select_set(True); bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.smart_project(angle_limit=math.radians(62),island_margin=.0016,area_weight=0,correct_aspect=True,scale_to_bounds=False); bpy.ops.uv.average_islands_scale(); bpy.ops.object.mode_set(mode='OBJECT')
uvd=me.uv_layers['atlas'].data; sm=me.attributes['small'].data
for p in me.polygons:
    k={1:.42,2:1.55,0:1.}[sm[p.index].value]
    if k!=1.:
        for l in p.loop_indices: uvd[l].uv=uvd[l].uv*k
bpy.ops.object.mode_set(mode='EDIT'); bpy.ops.mesh.select_all(action='SELECT'); bpy.ops.uv.select_all(action='SELECT'); bpy.ops.uv.pack_islands(margin=.0012,rotate=True); bpy.ops.object.mode_set(mode='OBJECT'); say('uv',len(me.polygons))
S.render.bake.margin=6; S.render.bake.use_selected_to_active=False; S.cycles.max_bounces=5; S.cycles.use_denoising=False
def bake(name,kind,filt,spp,size):
    im=bpy.data.images.new(name,size,size,float_buffer=True); im.colorspace_settings.name='Linear Rec.709' if kind!='x' else im.colorspace_settings.name
    for m in mats:
        n=m.node_tree.nodes; t=n.get('BK') or n.new('ShaderNodeTexImage'); t.name='BK'; t.image=im; n.active=t
    S.cycles.samples=spp; bpy.ops.object.bake(type=kind,pass_filter=filt,use_clear=True); a=np.empty(size*size*4,np.float32); im.pixels.foreach_get(a); a=a.reshape(size,size,4)[::-1]; np.save(f'/home/user/lab/nr/{name}.npy',a[:,:,:3]); say(name,a[:,:,:3].mean(),a[:,:,:3].max())
bake('albedo','DIFFUSE',{'COLOR'},8,SIZE*2)
if os.environ.get('ONLY'): LL_=1
LL=dict(l1=[L1],l2=[L2],l3=L3)
def only(k): [setattr(o,'hide_render',n!=k) for n,g in LL.items() for o in g]
SP=int(os.environ.get('SPP','48'))
for n,k in () if os.environ.get('ONLY') else (('l1',1),('l2',.6),('l3',1)): only(n); bake(n,'DIFFUSE',{'DIRECT','INDIRECT'},int(SP*k),SIZE)
# the mesh for gl3d: triangles, corners put together where they agree
import struct,json
me.calc_loop_triangles(); nl=len(me.loops); co=np.empty(len(me.vertices)*3,np.float32); me.vertices.foreach_get('co',co); co=co.reshape(-1,3); vi=np.empty(nl,np.int32); me.loops.foreach_get('vertex_index',vi); no=np.empty(nl*3,np.float32); me.corner_normals.foreach_get('vector',no); no=no.reshape(-1,3); uv=np.empty(nl*2,np.float32); me.uv_layers['atlas'].data.foreach_get('uv',uv); uv=uv.reshape(-1,2)
tri=np.array([list(t.loops) for t in me.loop_triangles],np.int32); pm=np.array([t.material_index for t in me.loop_triangles]); gl=[d.value for d in me.attributes['glow'].data]; pg=np.array([gl[t.polygon_index] for t in me.loop_triangles]); col=np.zeros((nl,4),np.uint8); rm=np.array([list(m['p']) for m in mats])
for t,m,g in zip(tri,pm,pg): col[t]=[int(rm[m][0]*255),int(rm[m][1]*255),g*16,255]
lo=co.min(0);hi=co.max(0);half=np.maximum((hi-lo)/2,1e-6);mid=(hi+lo)/2; q=np.zeros(nl,np.dtype([('p','<i2',4),('n','i1',4),('u','<u2',2),('c','u1',4)])); q['p'][:,:3]=np.round((co[vi]-mid)/half*32767); q['n'][:,:3]=np.round(no*127); q['u']=np.round(np.clip(uv,0,1)*65535); q['c']=col
un,inv=np.unique(q,return_inverse=True); ix=inv.reshape(-1)[tri].astype(np.uint16 if len(un)<65536 else np.uint32); vb=un.tobytes(); vb+=b'\0'*(-len(vb)%4); ib=ix.tobytes(); MB=[dict(name='set',v=0,vn=len(un),i=len(vb),stride=20,uv1=True,col=True,lo=lo.tolist(),hi=hi.tolist(),i32=bool(ix.dtype==np.uint32),mat='set')]; MB[0]['in']=int(ix.size); blob=vb+ib+b'\0'*(-(len(vb)+len(ib))%4)
def solo(name,lo,hi,bev,seg):   # a small thing that moves: only its shape
    global blob
    o=box(name,lo,hi,[mats[0],mats[0]],bev,seg=seg); e=o.evaluated_get(bpy.context.evaluated_depsgraph_get()).data; e.calc_loop_triangles(); n=len(e.loops); c=np.empty(len(e.vertices)*3,np.float32); e.vertices.foreach_get('co',c); c=c.reshape(-1,3); v=np.empty(n,np.int32); e.loops.foreach_get('vertex_index',v); nn=np.empty(n*3,np.float32); e.corner_normals.foreach_get('vector',nn); nn=nn.reshape(-1,3); t=np.array([list(t.loops) for t in e.loop_triangles],np.int32); lo_,hi_=c.min(0),c.max(0); hf=np.maximum((hi_-lo_)/2,1e-6); md=(hi_+lo_)/2
    q=np.zeros(n,np.dtype([('p','<i2',4),('n','i1',4)])); q['p'][:,:3]=np.round((c[v]-md)/hf*32767); q['n'][:,:3]=np.round(nn*127); u,iv=np.unique(q,return_inverse=True); x=iv.reshape(-1)[t].astype(np.uint16); a=u.tobytes(); d=x.tobytes(); m=dict(name=name,v=len(blob),vn=len(u),i=len(blob)+len(a),stride=12,lo=lo_.tolist(),hi=hi_.tolist(),i32=False,mat=name); m['in']=int(x.size); MB.append(m); blob+=a+d+b'\0'*(-len(d)%4)
solo('cart',(0,0,0),(CW,CD,CH),.0028,2); solo('slider',(-.0125,-.0185,-.0095),(.0125,0,.0095),.0036,3)
h=dict(mesh=MB,data=D); j=json.dumps(h).encode(); open('/home/claude/loudbox/rooms/nightradio.bin','wb').write(struct.pack('<II',0x3144334C,len(j))+j+b'\0'*(-len(j)%4)+blob); say('mesh',len(un),ix.size//3,[m['name'] for m in MB])

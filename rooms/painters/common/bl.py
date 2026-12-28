# helpers for the scenes, run with exec in the scene's own names: needs bpy, random, math, Matrix, V, N, MODE and C
rnd=random.Random(5); lerp=lambda a,b,t:a+(b-a)*t; T=Matrix.Translation; RZ=lambda a:Matrix.Rotation(a,4,'Z'); RX=lambda a:Matrix.Rotation(a,4,'X'); RY=lambda a:Matrix.Rotation(a,4,'Y'); SC=lambda s:Matrix.Scale(s,4)
GREY=MODE not in('col','look'); HUE=MODE=='col'   # the light is baked with everything as grey as it is bright; what colour a thing has is on a second plate
shade=lambda c:tuple([max(c)]*3) if GREY else tuple(q/max(max(c),1e-4) for q in c) if HUE else tuple(c)
def glow(m,col=None):
    n=m.node_tree.nodes; l=m.node_tree.links; n.clear(); e=n.new('ShaderNodeEmission'); o=n.new('ShaderNodeOutputMaterial'); l.new(e.outputs[0],o.inputs[0])
    if col: e.inputs[0].default_value=(*col,1)
    else: q=n.new('ShaderNodeObjectInfo'); l.new(q.outputs['Color'],e.inputs[0])
    return m
def mat(name,col,rough=.6,obj=False,spec=.4,bump=0,scale=30,metal=0):
    m=bpy.data.materials.new(name); m.use_nodes=True; col=shade(col)
    if HUE: return glow(m,None if obj else col)
    n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Roughness'].default_value=rough; b.inputs['Specular IOR Level'].default_value=spec; b.inputs['Base Color'].default_value=(*col,1)
    if obj: o=n.new('ShaderNodeObjectInfo'); l.new(o.outputs['Color'],b.inputs['Base Color'])
    if metal: b.inputs['Metallic'].default_value=metal
    if bump: t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=scale; t.inputs['Detail'].default_value=6; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); u=n.new('ShaderNodeBump'); u.inputs['Distance'].default_value=bump; l.new(t.outputs[0],u.inputs['Height']); l.new(u.outputs[0],b.inputs['Normal'])
    return m
def put(me,M=Matrix(),g='bg',col=None): o=bpy.data.objects.new('o',me); o.matrix_world=M; C.objects.link(o); o['g']=g; o.color=(*shade(col or (.5,.5,.5)),1); return o
def mesh(vs,fs,m,smooth=False): me=bpy.data.meshes.new('m'); me.from_pydata([tuple(v) for v in vs],[],fs); [me.materials.append(q) for q in(m if isinstance(m,list) else [m])]; me.polygons.foreach_set('use_smooth',[smooth]*len(me.polygons)); me.update(); return me
def box(b,m,g='bg',bev=0,M=Matrix(),col=None):
    x0,x1,y0,y1,z0,z1=b; o=put(mesh([(x,y,z) for z in(z0,z1) for y in(y0,y1) for x in(x0,x1)],[(0,2,3,1),(4,5,7,6),(0,1,5,4),(2,6,7,3),(0,4,6,2),(1,3,7,5)],m),M,g,col)
    if bev: q=o.modifiers.new('b','BEVEL'); q.width=bev; q.segments=3
    return o
def tube(a,b,r,m,g='bg',n=10,r2=None,M=Matrix(),caps=True):
    a,b=V(a),V(b); r2=r if r2 is None else r2; d=(b-a).normalized(); s=d.orthogonal().normalized(); t=d.cross(s); vs=[p+(s*math.cos(q*2*math.pi/n)+t*math.sin(q*2*math.pi/n))*rr for p,rr in((a,r),(b,r2)) for q in range(n)]; me=mesh(vs,[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)]+([tuple(range(n))[::-1],tuple(range(n,2*n))] if caps else []),m,True)
    for p in me.polygons: p.use_smooth=len(p.vertices)==4
    return put(me,M,g)

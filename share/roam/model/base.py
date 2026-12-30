import bpy,bmesh,numpy as np,json,math,re,random
from mathutils import Vector,Matrix
o='/tmp/vesper-model/';A=np.fromfile(o+'A.bin','f4').reshape(-1,4,3).copy();C=np.fromfile(o+'C.bin','f4').reshape(-1,3);E=np.fromfile(o+'E.bin','f4').reshape(-1,3)[:,0];U=np.fromfile(o+'U.bin','f4').reshape(-1,4,2);M=np.fromfile(o+'M.bin','u1');IDX=json.load(open(o+'idx.json'));LAY=json.load(open(o+'lay.json'))
R=random.Random(7)
bpy.ops.wm.read_factory_settings(use_empty=True);sc=bpy.context.scene;COL=sc.collection
def node_mat(name,build):
    m=bpy.data.materials.new(name);m.use_nodes=True;t=m.node_tree;t.nodes.clear();out=t.nodes.new('ShaderNodeOutputMaterial');s=build(t);t.links.new(s,out.inputs[0]);return m
def N(t,k,**kw):
    n=t.nodes.new(k)
    for a,b in kw.items():setattr(n,a,b)
    return n
def bsdf(t,col=None,rough=.7,metal=0,emit=None,es=0,spec=.5):
    b=N(t,'ShaderNodeBsdfPrincipled');b.inputs['Roughness'].default_value=rough;b.inputs['Metallic'].default_value=metal;b.inputs['Specular IOR Level'].default_value=spec
    if col is not None:
        if isinstance(col,tuple):b.inputs['Base Color'].default_value=(*col,1)
        else:t.links.new(col,b.inputs['Base Color'])
    if emit:b.inputs['Emission Color'].default_value=(*emit,1);b.inputs['Emission Strength'].default_value=es
    return b
WIN=5.5
def m_matte(t):
    a=N(t,'ShaderNodeAttribute',attribute_name='Col');n=N(t,'ShaderNodeTexNoise');n.inputs['Scale'].default_value=.35;n.inputs['Detail'].default_value=6;g=N(t,'ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],n.inputs['Vector']);r=N(t,'ShaderNodeMapRange');r.inputs[1].default_value=.3;r.inputs[2].default_value=.7;r.inputs[3].default_value=.55;r.inputs[4].default_value=1.05;t.links.new(n.outputs[0],r.inputs[0]);mx=N(t,'ShaderNodeVectorMath',operation='SCALE');t.links.new(a.outputs['Color'],mx.inputs[0]);t.links.new(r.outputs[0],mx.inputs['Scale']);return bsdf(t,mx.outputs[0],.62).outputs[0]
IMG=bpy.data.images.load('../../../town/roam/crown-pics.webp')
def m_pic(t):
    im=N(t,'ShaderNodeTexImage',image=IMG,interpolation='Linear');a=N(t,'ShaderNodeAttribute',attribute_name='Glow');b=bsdf(t,im.outputs['Color'],.25);m=N(t,'ShaderNodeMath',operation='MULTIPLY');m.inputs[1].default_value=WIN;t.links.new(a.outputs['Fac'],m.inputs[0]);t.links.new(im.outputs['Color'],b.inputs['Emission Color']);t.links.new(m.outputs[0],b.inputs['Emission Strength']);return b.outputs[0]
def m_glow(t):
    a=N(t,'ShaderNodeAttribute',attribute_name='Col');e=N(t,'ShaderNodeEmission');t.links.new(a.outputs['Color'],e.inputs[0]);e.inputs[1].default_value=9;return e.outputs[0]
MATTE=node_mat('matte',m_matte);PIC=node_mat('pic',m_pic);GLOW=node_mat('glow',m_glow)
def plain(name,col,rough=.7,metal=0,emit=None,es=0):return node_mat(name,lambda t:bsdf(t,col,rough,metal,emit,es).outputs[0])
_cache={}
def mat(col,rough=.65,metal=0,es=0):
    k=(col,rough,metal,es)
    if k not in _cache:_cache[k]=plain('m%d'%len(_cache),col,rough,metal,col if es else None,es)
    return _cache[k]
def quads(name,P,col,glow,uv,mi):
    n=len(P);me=bpy.data.meshes.new(name);me.vertices.add(n*4);me.vertices.foreach_set('co',P.reshape(-1).astype('f4'));me.loops.add(n*4);me.loops.foreach_set('vertex_index',np.arange(n*4,dtype='i4'));me.polygons.add(n);me.polygons.foreach_set('loop_start',np.arange(0,n*4,4,dtype='i4'));me.update(calc_edges=True)
    a=me.attributes.new('Col','FLOAT_COLOR','FACE');a.data.foreach_set('color',np.concatenate([col,np.ones((n,1))],1).astype('f4').reshape(-1));g=me.attributes.new('Glow','FLOAT','FACE');g.data.foreach_set('value',glow.astype('f4'))
    u=me.uv_layers.new(name='UVMap');u.data.foreach_set('uv',uv.astype('f4').reshape(-1));me.polygons.foreach_set('material_index',mi.astype('i4'))
    for m in (MATTE,PIC,GLOW):me.materials.append(m)
    me.validate();return me
def sel(ix):
    ix=np.asarray(ix);m=M[ix];mi=np.where(m==12,1,np.where(m==11,2,0));return A[ix],C[ix],E[ix],U[ix],mi
def obj(me,name=None,loc=(0,0,0),rot=0,scale=None,col=None):
    ob=bpy.data.objects.new(name or me.name,me);ob.location=loc;ob.rotation_euler[2]=rot
    if scale:ob.scale=scale
    (col or COL).objects.link(ob);return ob

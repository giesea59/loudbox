# the sill of the Rainy Window: 3 metres of it, with what stands on it. Bakes its colors and two lights (the candle's, the window's), writes rooms/rain-sill.bin + pictures
import bpy,bmesh,math,random,sys,os
from mathutils import Vector,Matrix
mode="look"; random.seed(5)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; C=S.collection; S.render.engine='CYCLES'; S.cycles.device='CPU'
def mat(name,col,rough=.6,img=None,noise=None,metal=0,wood=None):
    m=bpy.data.materials.new(name); m.use_nodes=True; n=m.node_tree.nodes; l=m.node_tree.links; b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(*col,1); b.inputs['Roughness'].default_value=rough; b.inputs['Metallic'].default_value=metal; m['p']=(rough,metal)
    if img: t=n.new('ShaderNodeTexImage'); t.image=bpy.data.images.load(os.path.abspath('nr/'+img)); u=n.new('ShaderNodeUVMap'); u.uv_map='art'; l.new(u.outputs[0],t.inputs[0]); l.new(t.outputs[0],b.inputs['Base Color'])
    if wood:
        tc=n.new('ShaderNodeTexCoord'); mp=n.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value=wood; l.new(tc.outputs['Object'],mp.inputs[0])
        a=n.new('ShaderNodeTexNoise'); a.inputs['Scale'].default_value=6; a.inputs['Detail'].default_value=9; a.inputs['Roughness'].default_value=.62; a.inputs['Distortion'].default_value=.5; l.new(mp.outputs[0],a.inputs[0])
        r=n.new('ShaderNodeValToRGB'); e=r.color_ramp.elements; e[0].position=.30; e[0].color=(*[c*.38 for c in col],1); e[1].position=.68; e[1].color=(*[min(1,c*1.35) for c in col],1); q=r.color_ramp.elements.new(.47); q.color=(*[c*.85 for c in col],1); l.new(a.outputs[0],r.inputs[0])
        w=n.new('ShaderNodeTexNoise'); w.inputs['Scale'].default_value=3.2; w.inputs['Detail'].default_value=6; l.new(tc.outputs['Object'],w.inputs[0]); mr=n.new('ShaderNodeMapRange'); mr.inputs[1].default_value=.35; mr.inputs[2].default_value=.7; mr.inputs[3].default_value=.72; mr.inputs[4].default_value=1.12; l.new(w.outputs[0],mr.inputs[0]); mx=n.new('ShaderNodeMix'); mx.data_type='RGBA'; mx.blend_type='MULTIPLY'; mx.inputs[0].default_value=1; l.new(r.outputs[0],mx.inputs[6]); l.new(mr.outputs[0],mx.inputs[7]); l.new(mx.outputs[2],b.inputs['Base Color'])
    if noise:
        t=n.new('ShaderNodeTexNoise'); t.inputs['Scale'].default_value=noise[0]; t.inputs['Detail'].default_value=7; tc=n.new('ShaderNodeTexCoord'); l.new(tc.outputs['Object'],t.inputs[0]); r=n.new('ShaderNodeValToRGB'); r.color_ramp.elements[0].position=.35; r.color_ramp.elements[1].position=.66; r.color_ramp.elements[0].color=(*[c*(1-noise[1]) for c in col],1); r.color_ramp.elements[1].color=(*[min(1,c*(1+noise[1])) for c in col],1); l.new(t.outputs[0],r.inputs[0]); l.new(r.outputs[0],b.inputs['Base Color'])
    return m
OBJ=[]
def add(me,name,m,art=None,smooth=True,glow=0):
    o=bpy.data.objects.new(name,me); C.objects.link(o); [me.materials.append(x) for x in (m if isinstance(m,list) else [m])]; o['glow']=glow; OBJ.append(o)
    for p in me.polygons: p.use_smooth=smooth
    return o
def box(name,lo,hi,m,bev=.002,rot=0,seg=3,at=None):
    me=bpy.data.meshes.new(name); b=bmesh.new(); bmesh.ops.create_cube(b,size=1); s=[h-l for l,h in zip(lo,hi)]; c=[(h+l)/2 for l,h in zip(lo,hi)]
    bmesh.ops.scale(b,vec=s,verts=b.verts); uv=b.loops.layers.uv.new('art')
    for f in b.faces:
        for lp in f.loops:
            p=lp.vert.co; n=f.normal; lp[uv].uv=(p.x/s[0]+.5,p.z/s[2]+.5) if abs(n.y)>.5 else (p.x/s[0]+.5,p.y/s[1]+.5) if abs(n.z)>.5 else (.01,.01)
        f.material_index=1 if f.normal.y<-.5 else 0
    if bev: bmesh.ops.bevel(b,geom=b.edges[:],offset=bev,segments=seg,profile=.6,affect='EDGES',material=0)
    M=Matrix.Translation(c)@Matrix.Rotation(rot,4,'Z') if at is None else at@Matrix.Translation(c)
    b.transform(M); b.to_mesh(me); b.free(); return add(me,name,m if isinstance(m,list) else [m,m])
def lathe(name,prof,m,x,y,z=0,n=48,wob=0):
    me=bpy.data.meshes.new(name); v=[];f=[]
    for i,(r,h) in enumerate(prof):
        for j in range(n): a=j/n*math.tau; q=r*(1+wob*math.sin(a*2+h*30)); v.append((x+math.cos(a)*q,y+math.sin(a)*q,z+h))
    for i in range(len(prof)-1):
        for j in range(n): f.append((i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j))
    me.from_pydata(v,[],f); b=bmesh.new(); b.from_mesh(me); bmesh.ops.remove_doubles(b,verts=b.verts,dist=1e-5); bmesh.ops.recalc_face_normals(b,faces=b.faces); b.to_mesh(me); b.free(); me.uv_layers.new(name='art'); return add(me,name,m)

# geo.py: the shapes of everything that can come off, and of what stays (only for depth), as small numbers -> geo.npz / geo.json
import sys,json; sys.argv=['desk.py','room','1','64','none','all']; 
SRC=open('desk.py').read(); exec(SRC[:SRC.index("if len(sys.argv)>4")]); src=src[:src.index("S.render.image_settings.file_format")].replace('EXTRA()','')
exec(compile(src,'room.py','exec'))
from mathutils import Matrix
dg=bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update()
MATS={}; def_=lambda m:MATS.setdefault(m.name,len(MATS))
def grab(obs,at,rot=None,split=35):   # the triangles of some things, seen from their own middle
    M=(Matrix.Translation(at)@(rot or Matrix())).inverted(); P=[];N=[];K=[];I=[]
    for o in obs:
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); W=M@o.matrix_world; R=W.to_3x3().inverted().transposed(); seen={}
        cn=me.corner_normals
        for t in me.loop_triangles:
            for l in t.loops:
                v=me.loops[l].vertex_index; n=(R@cn[l].vector).normalized(); p=W@me.vertices[v].co; k=(v,round(n.x,2),round(n.y,2),round(n.z,2),t.material_index)
                if k not in seen: seen[k]=len(P); P.append(p[:]); N.append(n[:]); K.append(def_(me.materials[t.material_index]) if me.materials else 0)
                I.append(seen[k])
        e.to_mesh_clear()
    return np.array(P,np.float32),np.array(N,np.float32),np.array(K,np.uint8),np.array(I,np.uint32)
OUT={}; HOMES=[]   # OUT: shape -> arrays; HOMES: [name, shape, place, turn (quaternion wxyz)]
def piece(name,obs,at,rot=None,shape=None):
    shape=shape or name
    if shape not in OUT: OUT[shape]=grab(obs,at,rot)
    q=(rot or Matrix()).to_quaternion(); HOMES.append([name,shape,[round(v,5) for v in at],[round(v,5) for v in q]])
O=list(S.collection.objects); mn=lambda o:o.data.materials[0].name if o.data and getattr(o.data,'materials',None) and len(o.data.materials) else ''
wd=lambda o:o.evaluated_get(dg).matrix_world
used=set()
# keys
ks=[o for o in O if o.parent==kb and mn(o).startswith('key')]
for i,o in enumerate(ks):
    w=round(max(v.co.x for v in o.data.vertices)*2+.002,4); at=o.matrix_world@V((0,u/2,.0046)); R=o.matrix_world.to_3x3().to_4x4(); m=mn(o); piece(f'key{i}',[o],at,R,f'key-{w}-{m}'); used.add(o)
# the right speaker
sp=[o for o in O if o.name.startswith('sp') and o.data is None and o.location.x>0][0]; ch=[o for o in O if o.parent==sp]; R=sp.matrix_world.to_3x3().to_4x4(); c0=lambda p:sp.matrix_world@V(p)
print([mn(o) for o in ch]); used|=set(ch)
piece('speaker',[ch[0],ch[1],ch[9]],c0((0,.075,.118)),R)
for n,k,z in(('woofer',2,.070),('tweeter',5,.158)): piece(n+'-cone',[ch[k]],c0((0,0,z)),R); piece(n+'-cap',[ch[k+1]],c0((0,0,z)),R); piece(n+'-ring',[ch[k+2]],c0((0,-.004,z)),R)
piece('knob',[ch[8]],c0((.036,-.003,.205)),R)
# the lamp's metal
lm=[o for o in O if mn(o)=='lampmetal']; used|=set(lm); lm.sort(key=lambda o:min(v.co.z for v in o.data.vertices)); piece('foot',[lm[0]],V((LX,LY,DZ+.066))); piece('cap',[lm[1]],V((LX,LY,DZ+.335))); used.add(lo)
# robot
X,Y,Z=.335,.775,DZ+.236; rb_=[o for o in O if mn(o) in('robot','robot2','eye') or (mn(o)=='chrome' and abs(o.location.x-X)<.002 and o.location.z>Z+.08 and o.parent is None) or (mn(o)=='beige2' and abs(o.location.x-X)<.001 and abs(o.location.y-(Y-.0119))<.002 and o.parent is None)]; used|=set(rb_)
sel=lambda f:[o for o in rb_ if f(o.matrix_world.translation-V((X,Y,Z)))]
piece('r-head',sel(lambda p:p.z>.060),V((X,Y,Z+.074))); piece('r-body',sel(lambda p:.030<p.z<.060 and abs(p.x)<.02),V((X,Y,Z+.042)))
for s,n in((-1,'l'),(1,'r')): piece('r-leg'+n,sel(lambda p:p.z<.02 and p.x*s>0),V((X+s*.0095,Y-.001,Z+.0135))); piece('r-arm'+n,sel(lambda p:.030<p.z<.060 and p.x*s>.02),V((X+s*.0255,Y-.004,Z+.040)))
used.add(ms); piece('mouse',[ms],ms.location,ms.matrix_world.to_3x3().normalized().to_4x4())
mg=[o for o in O if mn(o) in('ceramic','coffee')]; used|=set(mg); tor=[o for o in mg if len(o.data.vertices)==576 or 'Torus' in o.name][0]; piece('handle',[tor],tor.location)
# what stays: only its shape counts
skip=lambda o:o in used or o.type!='MESH' and o.type!='CURVE' or mn(o) in('bulb','sock','night','p1','pale','stain','stk','led','coffee') or o.name.startswith('w')
st=[o for o in O if not skip(o) and o.type=='MESH']; big=[]
for o in st:
    if mn(o) in('switch','stem','badge','rubber') or max(o.dimensions)<.02: continue
    for m in list(o.modifiers):
        if m.type=='BEVEL': m.segments=1
    big.append(o)
dg=bpy.context.evaluated_depsgraph_get(); bpy.context.view_layer.update(); OUT['still']=grab(big,V((0,0,0))); print('stays',len(big),[len(x) for x in OUT['still']])
def info(n):
    m=bpy.data.materials[n]; b=m.node_tree.nodes.get('Principled BSDF')
    if not b: e=[q for q in m.node_tree.nodes if q.type=='EMISSION'][0]; return dict(n=n,c=list(e.inputs[0].default_value)[:3],r=.4,m=0,e=1)
    g=lambda k:b.inputs[k].default_value
    return dict(n=n,c=[round(q,4) for q in list(g('Base Color'))[:3]],r=round(g('Roughness'),3),m=round(g('Metallic'),2),k=round(g('Coat Weight'),2))
json.dump(dict(homes=HOMES,mats=[info(n) for n in MATS]),open('geo.json','w')); np.savez('geo.npz',**{f'{k}|{i}':a for k,v in OUT.items() for i,a in enumerate(v)})
for k,v in OUT.items(): print(k,len(v[0]),len(v[3])//3)
print(list(MATS))

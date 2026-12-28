# Dragon's Hoard: the heap falls into place once, in Blender, with real physics; written down: where every coin lies. x right, y away, z up, metres, the eye at 0.
# sim.py N frames out.npz
import bpy,sys,math,random,time
import numpy as np
from mathutils import Vector as V,Matrix,Quaternion
exec(open('/home/user/lab/dh/place.py').read())
NC=int(sys.argv[1]); FR=int(sys.argv[2]); OUT=sys.argv[3]; t0=time.time(); r=random.Random(3)
bpy.ops.wm.read_factory_settings(use_empty=True); S=bpy.context.scene; bpy.ops.rigidbody.world_add(); W=S.rigidbody_world; W.substeps_per_frame=int(sys.argv[4]) if len(sys.argv)>4 else 8; W.solver_iterations=int(sys.argv[5]) if len(sys.argv)>5 else 12; W.point_cache.frame_end=FR+5; S.gravity=(0,0,-9.81); S.render.fps=30
def link(me,n,M=Matrix()): o=bpy.data.objects.new(n,me); o.matrix_world=M; S.collection.objects.link(o); return o
def meshof(vs,fs,n='m'): me=bpy.data.meshes.new(n); me.from_pydata(vs,[],fs); me.update(); return me
def disc(R,h,n=20): vs=[(R*math.cos(2*math.pi*i/n),R*math.sin(2*math.pi*i/n),z) for z in(-h/2,h/2) for i in range(n)]; return meshof(vs,[tuple(range(n))[::-1],tuple(range(n,2*n))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)])
PAS=[]
# the ground under the gold
X=np.linspace(-2.1,2.1,85); Y=np.linspace(.30,1.95,40); vs=[(x,y,Hz(x,y)-DEEP) for y in Y for x in X]; fs=[(j*85+i,j*85+i+1,j*85+86+i,j*85+85+i) for j in range(39) for i in range(84)]; PAS.append((link(meshof(vs,fs),'ground'),'MESH'))
for M,sx,sy,sz in [(Matrix.Translation((0,.42,-1)),4.4,.1,1.2),(Matrix.Translation((-2.1,1,-.6)),.1,2.4,1.8),(Matrix.Translation((2.1,1,-.6)),.1,2.4,1.8),(Matrix.Translation((0,1.9,-.8)),4.4,.1,1.2)]:
    b=meshof([(x*sx/2,y*sy/2,z*sz/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); PAS.append((link(b,'wall',M),'BOX'))
for (c,q,R,h,guard) in fixed():   # what stays where it is: the big coins, the sword's blade, the buttons. Over their faces hangs a guard, so that no coin comes to lie on the writing
    M=Matrix.Translation(c)@Quaternion(q).to_matrix().to_4x4()
    if isinstance(R,tuple): b=meshof([(x*R[0]/2,y*R[1]/2,z*h/2) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)]); g=meshof([(x*R[0]*guard/2,y*R[1]*.86/2,h/2+(z+1)*.03) for x in(-1,1) for y in(-1,1) for z in(-1,1)],[(0,1,3,2),(4,6,7,5),(0,4,5,1),(2,3,7,6),(0,2,6,4),(1,5,7,3)])
    else: b=disc(R,h,28); n=24; g=meshof([(R*guard*math.cos(2*math.pi*i/n),R*guard*math.sin(2*math.pi*i/n),h/2) for i in range(n)]+[(0,-R*.25,h/2+R*.75)],[tuple(range(n))[::-1]]+[(i,(i+1)%n,n) for i in range(n)])
    PAS.append((link(b,'fix',M),'CONVEX_HULL')); PAS.append((link(g,'guard',M),'CONVEX_HULL'))
for o,k in PAS:
    bpy.context.view_layer.objects.active=o; bpy.ops.object.select_all(action='DESELECT'); o.select_set(True); bpy.ops.rigidbody.object_add(type='PASSIVE'); b=o.rigid_body; b.collision_shape=k; b.friction=0. if o.name.startswith('guard') else 1.6; b.restitution=.05; b.use_margin=True; b.collision_margin=.0006
RS=[]; CO=[]; ME={k:disc(k,TH*k/.026,14) for k in(.0225,.026,.0295)}
for i in range(NC):
    k=r.choices([.0225,.026,.0295],[2,5,2])[0]; x=r.uniform(-1.98,1.98); y=.50+1.32*r.random()**.85; z=Hz(x,y)+.03+.8*(i/NC)+r.uniform(0,.05); o=link(ME[k],'c',Matrix.Translation((x,y,z))@Quaternion((r.gauss(0,1),r.gauss(0,1),r.gauss(0,1),r.gauss(0,1))).normalized().to_matrix().to_4x4()); CO.append(o); RS.append(k)
bpy.ops.object.select_all(action='DESELECT')
for o in CO: o.select_set(True)
bpy.context.view_layer.objects.active=CO[0]; bpy.ops.rigidbody.objects_add(type='ACTIVE')
for o in CO: b=o.rigid_body; b.collision_shape='CYLINDER'; b.mass=.05; b.friction=.95; b.restitution=.12; b.linear_damping=.08; b.angular_damping=.25; b.use_margin=True; b.collision_margin=.0004; b.use_deactivation=True; b.deactivate_linear_velocity=.03; b.deactivate_angular_velocity=.4
print('made',round(time.time()-t0,1),flush=True)
for f in range(1,FR+1):
    S.frame_set(f)
    if f%20==0: print(f,round(time.time()-t0,1),flush=True)
dg=bpy.context.evaluated_depsgraph_get(); P=[]
for o,k in zip(CO,RS): m=o.evaluated_get(dg).matrix_world; q=m.to_quaternion(); t=m.translation; P.append((t.x,t.y,t.z,q.x,q.y,q.z,q.w,k))
np.savez(OUT,P=np.array(P,np.float32)); print('done',round(time.time()-t0,1))

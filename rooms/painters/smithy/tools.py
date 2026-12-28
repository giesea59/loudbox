# the things that move in the smithy, as shapes with their own shadow in every corner: python3 tools.py  -> r/things.npz-like dict in things.bin, things.json
import sys; sys.argv=['x','json','x','1','960','/dev/null']; src=open('/home/user/lab/sm/smithy.py').read(); exec(src[:src.index("if LAYER=='json': json.dump")])
from mathutils.bvhtree import BVHTree
MATS={'steel':1,'iron':0,'blki':0,'brass':2,'oak':3,'lea':4,'stb':5,'stn':5,'big':5}; TINT={'blki':.62,'iron':1.,'steel':1.}
ALL={}; 
def item(n,f,ao_r=.25,sharp=35):
    for o in list(bpy.data.objects): bpy.data.objects.remove(o)
    f(); bpy.context.view_layer.update(); dg=bpy.context.evaluated_depsgraph_get(); P=[];N=[];M=[];F_=[]
    for o in bpy.data.objects:
        if o.type!='MESH': continue
        e=o.evaluated_get(dg); me=e.to_mesh(); me.calc_loop_triangles(); mw=np.array(o.matrix_world); co=np.array([v.co for v in me.vertices]); co=co@mw[:3,:3].T+mw[:3,3]; nm=np.linalg.inv(mw[:3,:3]).T; b=len(P) if not P else sum(len(p) for p in P)
        lt=np.array([t.loops for t in me.loop_triangles]); vi=np.array([l.vertex_index for l in me.loops]); ln=np.array([c.vector for c in me.corner_normals])@nm.T; ln/=np.maximum(np.linalg.norm(ln,axis=1),1e-9)[:,None]
        if np.linalg.det(mw[:3,:3])<0: lt=lt[:,::-1]
        k=o.data.materials[0].name.split('.')[0]; P.append(co[vi]); N.append(ln); M.append(np.full(len(vi),MATS.get(k,0)+(16 if k=='blki' else 0))); F_.append(lt+b); e.to_mesh_clear()
    P=np.concatenate(P); N=np.concatenate(N); M=np.concatenate(M); F_=np.concatenate(F_); key=np.concatenate([np.round(P*2e4),np.round(N*40),M[:,None]],1).astype(np.int64); _,ix,inv=np.unique(key,axis=0,return_index=True,return_inverse=True); inv=inv.ravel(); P,N,M,F_=P[ix],N[ix],M[ix],inv[F_]
    bvh=BVHTree.FromPolygons([tuple(p) for p in P],[tuple(t) for t in F_]); q=np.random.default_rng(1); dirs=q.normal(size=(56,3)); dirs/=np.linalg.norm(dirs,axis=1)[:,None]; ao=np.zeros(len(P))
    for i in range(len(P)):
        nn=N[i]; h=0.; w=0.; p=V(P[i]+nn*.0012)
        for d in dirs:
            c=d@nn
            if c<=.05: continue
            w+=c; hit=bvh.ray_cast(p,V(d),ao_r)
            if hit[0] is not None: h+=c*(1-(hit[3]/ao_r)**.7)
        ao[i]=1-h/max(w,1e-6)
    ALL[n]=(P,N,M,ao,F_); print(n,len(P),len(F_),'ao',ao.mean().round(2))
def hammer():   # yours: origin where the hand holds it, the head at y=.40, it strikes toward -z
    prism(8,.0205,-.82,.40,OAK,R_(-90,'X'),.004); tube([(.0,-.82,0),(0,-.835,0)],.026,BRASS,12)
    for k in range(11): y=-.085+k*.0165; lathe([(.0222,-.0075),(.0250,0),(.0222,.0075)],LEA,T(0,y,0)@R_(-90,'X')@R_(9*(1 if k%2 else -1),'X'),16,True)
    M=T(0,.40,0); mesh('h',boxm(.040,.040,.045),BF,BLKI,bev=.010,seg=3,mw=M)
    for s in(-1,1): prism(8,.047,0,.030,IRON,M@T(0,0,s*.038)@R_(0 if s>0 else 180,'X'),.006); prism(8,.040,.030,.052,STEEL,M@T(0,0,s*.038)@R_(0 if s>0 else 180,'X'),.007,0,.043); prism(8,.0495,.006,.014,BRASS,M@T(0,0,s*.038)@R_(0 if s>0 else 180,'X'),.002)
    for sx in(-1,1):
        mesh('i',boxm(.002,.026,.024),BF,BRASS,bev=.001,mw=M@T(sx*.0405,0,0)); mesh('i',boxm(.002,.021,.019),BF,BLKI,bev=.0,mw=M@T(sx*.0412,0,0))
        for a in(-45,45): mesh('i',boxm(.0015,.003,.018),BF,BRASS,mw=M@T(sx*.0428,.0,0)@R_(a,'X'))
    prism(6,.021,.445-.4,.462-.4,BRASS,M@R_(-90,'X'),.003)
def trip():   # the one the water drives: the axle at the origin, its head at x=-.66
    mesh('b',boxm(.352,.036,.042),BF,OAK,bev=.008,mw=T(-.333,0,0)); 
    for x in(-.10,-.24,-.40,-.54): mesh('s',boxm(.014,.040,.046),BF,BLKI,bev=.003,mw=T(x,0,0)); rivets([(x,-.041,z) for z in(-.022,.022)],IRON,.007)
    lathe([(0,-.07),(.030,-.07),(.034,-.05),(.034,.05),(.030,.07),(0,.07)],BLKI,FACE,20); M=T(-.66,0,-.03); mesh('h',boxm(.062,.062,.085),BF,BLKI,bev=.012,seg=3,mw=M); mesh('h',boxm(.052,.052,.030),BF,STEEL,bev=.008,seg=3,mw=M@T(0,0,-.108))
    for z in(-.055,.055): mesh('h',boxm(.0655,.0655,.008),BF,BRASS,bev=.002,mw=M@T(0,0,z))
def ladle():   # hangs by its pins at the origin; it pours to +x
    lathe([(0,-1.05),(.50,-1.02),(.78,-.80),(.92,-.2),(.98,.52),(1.03,.56),(1.03,.66),(.92,.66),(.88,.50),(.80,-.2),(.66,-.72),(0,-.86)],BLKI,Matrix(),36)
    for z in(-.45,.12): lathe([(.93 if z>0 else .885,-.06),(1.0 if z>0 else .95,-.05),(1.0 if z>0 else .95,.05),(.93 if z>0 else .89,.06)],IRON,T(0,0,z),36)
    loft([[(1.0+t*.30,s*(.17-.05*t),z+t*.10) for s,z in((-1,.62),(1,.62),(.6,.38),(-.6,.38))] for t in(0,.5,1)],IRON,smooth=False)
    for s in(-1,1): lathe([(0,0),(.13,0),(.13,.32),(0,.32)],IRON,T(0,s*.92,0)@R_(-90*s,'X'),20)
def yoke():
    for s in(-1,1): mesh('y',boxm(.07,.05,1.1),BF,BLKI,bev=.02,mw=T(0,s*1.19,1.0))
    mesh('y',boxm(.10,1.30,.09),BF,BLKI,bev=.02,mw=T(0,0,2.1)); 
    for k in range(9): a=[(math.cos(t)*.09,0,math.sin(t)*.09+(.06 if math.sin(t)>0 else -.06)) for t in np.linspace(0,2*math.pi,15)]; tube([T(0,0,2.35+k*.24)@R_(90*(k%2),'Z')@V(q) for q in a],.028,IRON,7,False)
def wheel():
    for z in(-.55,.55):
        lathe([(2.72,-.06),(3.05,-.06),(3.05,.06),(2.72,.06)],OAK,FACE@T(0,0,z),56,False); lathe([(3.02,-.075),(3.08,-.075),(3.08,.075),(3.02,.075)],BLKI,FACE@T(0,0,z),56)
        for k in range(10): mesh('s',boxm(1.36,.09,.05),BF,OAK,bev=.01,mw=FACE@R_(36*k,'Z')@T(1.42,0,z))
    for k in range(28): mesh('p',boxm(.36,.03,.55),BF,OAK,bev=.0,mw=FACE@R_(360/28*k,'Z')@T(2.92,0,0)@R_(24,'Z'))
    lathe([(0,-.75),(.30,-.75),(.30,.75),(0,.75)],BLKI,FACE,20)
def gear():
    N=20; R0=1.; out=[]
    for k in range(N):
        for f,rr in((0,1.),(.20,1.),(.28,1.13),(.60,1.13),(.68,1.)): a=(k+f)*2*math.pi/N; out.append((rr*math.cos(a),rr*math.sin(a)))
    n_=len(out); inn=[(.80*math.cos(2*math.pi*i/n_),.80*math.sin(2*math.pi*i/n_)) for i in range(n_)]; d=.09; vs=[(x,y,z) for z in(-d,d) for x,y in out]+[(x,y,z) for z in(-d,d) for x,y in inn]; mesh('g',vs,[(k,(k+1)%n_,n_+(k+1)%n_,n_+k) for k in range(n_)]+[(2*n_+k,3*n_+k,3*n_+(k+1)%n_,2*n_+(k+1)%n_) for k in range(n_)]+[(n_+k,n_+(k+1)%n_,3*n_+(k+1)%n_,3*n_+k) for k in range(n_)]+[(k,2*n_+k,2*n_+(k+1)%n_,(k+1)%n_) for k in range(n_)],BRASS,mw=FACE)
    for k in range(6): mesh('s',boxm(.36,.055,.06),BF,BRASS,bev=.01,mw=FACE@R_(60*k,'Z')@T(.46,0,0))
    lathe([(0,-.16),(.17,-.16),(.17,.16),(0,.16)],BLKI,FACE,24)
def sprocket():   # over which the lift's chain runs
    N=12; out=[]
    for k in range(N):
        for f,rr in((0,.086),(.22,.086),(.34,.104),(.52,.104),(.64,.086)): a=(k+f)*2*math.pi/N; out.append((rr*math.cos(a),rr*math.sin(a)))
    n_=len(out); mesh('g',[(x,y,z) for z in(-.006,.006) for x,y in out],[tuple(range(n_-1,-1,-1)),tuple(range(n_,2*n_))]+[(k,(k+1)%n_,n_+(k+1)%n_,n_+k) for k in range(n_)],IRON,mw=R_(90,'Y')); lathe([(0,-.02),(.030,-.02),(.030,.02),(0,.02)],BRASS,R_(90,'Y'),20)
def link():   # one link of the lift's chain, 0.0605 high: two plates and a pin
    for x in(-.010,.010): loft([[(x+dx,.011*math.cos(a),(.030 if math.sin(a)>=0 else -.030)+.011*math.sin(a)) for a in np.linspace(0,2*math.pi,13)[:-1]] for dx in(-.0018,.0018)],IRON,smooth=False)
    lathe([(0,-.016),(.0055,-.016),(.0055,.016),(0,.016)],STEEL,T(0,0,.030)@R_(90,'Y'),10)
def bar():   # a rough bar of iron, a unit long at each side of the middle: x -.5 to .5, 0.088 high, hammered by hand
    o=mesh('b',boxm(.5,.013,.044),BF,IRON,bev=.006,seg=3); q=o.modifiers.new('s','SUBSURF'); q.subdivision_type='SIMPLE'; q.levels=2
    for k,(am,sc) in enumerate(((.007,.05),(.0022,.014))): t=bpy.data.textures.new('b%d'%k,'CLOUDS'); t.noise_scale=sc; d=o.modifiers.new('d','DISPLACE'); d.texture=t; d.strength=am; d.mid_level=.5; d.texture_coords='GLOBAL'
def valve():
    ring=[[((.074+.0085*math.cos(b))*math.cos(a),(.074+.0085*math.cos(b))*math.sin(a),.0085*math.sin(b)) for b in np.linspace(0,2*math.pi,11)[:-1]] for a in np.linspace(0,2*math.pi,49)]; loft([[FACE@V(p) for p in q] for q in ring],BRASS,closed=False)
    for k in range(5): tube([FACE@V((0,0,0)),FACE@R_(72*k,'Z')@V((.040,0,-.006)),FACE@R_(72*k,'Z')@V((.072,0,0))],.006,BRASS,8)
    lathe([(0,-.012),(.017,-.012),(.017,.010),(.010,.016),(0,.016)],STEEL,FACE,18)
def tongs():   # one half; the page draws the other as its mirror. The pin at the origin, jaws toward -y
    tube([(.008,-.17,0),(.017,-.13,0),(.020,-.08,0),(.004,-.02,0),(-.004,.02,0),(-.018,.10,0),(-.040,.30,0),(-.046,.52,0)],lambda t:.0085-.002*t,IRON,9); lathe([(0,-.012),(.012,-.012),(.012,.012),(0,.012)],STEEL,Matrix(),12)
def bed():   # the sloping bed on which the work lies, so that you see it: its near edge at the origin, it climbs away at 26 degrees
    a=math.radians(26); c,s_=math.cos(a),math.sin(a); L=.34; f=[(0,0),(L*c,L*s_),(L*c+.02,L*s_-.03),(L*c+.02,0)]; w=.415
    mesh('w',[(x,y,z) for x in(-w,w) for y,z in f],[(3,2,1,0),(4,5,6,7),(0,1,5,4),(1,2,6,5),(2,3,7,6),(3,0,4,7)],BLKI,bev=.006,seg=2)
    for x in(-w+.012,w-.012): mesh('r',boxm(.010,.172,.007),BF,BRASS,bev=.003,mw=T(x,.17*c,.17*s_+.004)@Matrix.Rotation(a,4,'X'))
    mesh('r',boxm(w,.007,.008),BF,BRASS,bev=.003,mw=T(0,.004,.006)); rivets([(x,-.004,.006) for x in(-.3,0,.3)],STEEL,.006)
def chip(): 
    import bmesh; bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=1,radius=1); q=np.random.default_rng(5); [setattr(v,'co',v.co*float(q.uniform(.55,1.1))) for v in bm.verts]; me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); o=bpy.data.objects.new('c',me); S.collection.objects.link(o); me.materials.append(STB)
for n,f,a in(('hammer',hammer,.06),('trip',trip,.12),('ladle',ladle,1.2),('yoke',yoke,.5),('wheel',wheel,1.2),('gear',gear,.5),('sprocket',sprocket,.05),('link',link,.03),('bar',bar,.05),('valve',valve,.04),('tongs',tongs,.05),('bed',bed,.10),('chip',chip,1.)): item(n,f,a)
buf=b''; D={}
for n,(P,N,M,ao,F_) in ALL.items():
    lo=P.min(0); sz=float(np.maximum(P.max(0)-lo,1e-4).max()); v=np.zeros(len(P),dtype=[('p','<u2',3),('m','<u2'),('n','i1',4),('a','u1',4)]); v['p']=np.clip((P-lo)/sz*65535+.5,0,65535); v['m']=M; v['n'][:,:3]=np.round(N*127); v['a'][:,0]=np.clip(ao*255,0,255); assert len(P)<65536; b=v.tobytes(); i=F_.astype(np.uint16).tobytes(); i+=b'\0'*(-len(i)%4); D[n]=dict(v=len(buf),i=len(buf)+len(b),k=int(F_.size),lo=[round(float(x),5) for x in lo],sz=round(sz,5)); buf+=b+i
open('r/things.bin','wb').write(buf); json.dump(D,open('r/things.json','w')); print('things',len(buf)//1024,'KB')

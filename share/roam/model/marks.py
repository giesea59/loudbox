# the things that are not houses: drawn from the painted town
def bm_obj(f,name,material,loc=(0,0,0),rot=0,smoothit=False,scale=None):
    b=bmesh.new();f(b);me=bpy.data.meshes.new(name);b.to_mesh(me);b.free();me.materials.append(material)
    if smoothit:me.polygons.foreach_set('use_smooth',[True]*len(me.polygons))
    return obj(me,name,loc,rot,scale)
def box(x,y,z,a,b,h,material,rot=0,bev=0):
    def f(m):
        bmesh.ops.create_cube(m,size=1);bmesh.ops.scale(m,vec=(a,b,h),verts=m.verts);bmesh.ops.translate(m,vec=(0,0,h/2),verts=m.verts)
        if bev:bmesh.ops.bevel(m,geom=m.edges[:],offset=bev,segments=2,affect='EDGES')
    return bm_obj(f,'box',material,(x,y,z),math.radians(rot))
def cyl(x,y,z,r,h,material,r2=None,n=24,sm=True,rot=None):
    ob=bm_obj(lambda m:bmesh.ops.create_cone(m,cap_ends=True,segments=n,radius1=r,radius2=r if r2 is None else r2,depth=h),'cyl',material,(x,y,z+h/2),0,False)
    if rot:ob.rotation_euler=rot
    return ob
def ball(x,y,z,r,material,sq=1):return bm_obj(lambda m:bmesh.ops.create_uvsphere(m,u_segments=24,v_segments=14,radius=r),'ball',material,(x,y,z),0,True,(1,1,sq))
def beam(p,q,r,material,n=6):
    p=Vector(p);q=Vector(q);d=q-p;ob=bm_obj(lambda m:bmesh.ops.create_cone(m,cap_ends=True,segments=n,radius1=r,radius2=r,depth=d.length),'beam',material,(p+q)/2);ob.rotation_euler=d.to_track_quat('Z','Y').to_euler();return ob
def tube(P,r,material,closed=False):
    c=bpy.data.curves.new('t','CURVE');c.dimensions='3D';c.bevel_depth=r;c.bevel_resolution=1;s=c.splines.new('POLY');s.points.add(len(P)-1)
    for i,p in enumerate(P):s.points[i].co=(*p,1)
    s.use_cyclic_u=closed;c.materials.append(material);return obj(c,'tube')
def lamp(x,y,z,col,w,r=.6):
    l=bpy.data.lights.new('l','POINT');l.color=col;l.energy=w;l.shadow_soft_size=r;return obj(l,'l',(x,y,z))
def ring(cx,cy,z,prof,material,rx=1,ry=1,n=64,rot=0,a0=0,a1=360):
    # prof: [(radius, height)…] turned round, stretched
    def f(m):
        V=[];cl=a1-a0>=360;k=n if cl else n+1
        for i in range(k):
            t=math.radians(a0+(a1-a0)*i/n);V.append([m.verts.new((r*math.cos(t)*rx,r*math.sin(t)*ry,h)) for r,h in prof])
        for i in range(n if cl else n):
            A_=V[i];B_=V[(i+1)%k]
            for j in range(len(prof)-1):m.faces.new((A_[j],B_[j],B_[j+1],A_[j+1]))
        bmesh.ops.recalc_face_normals(m,faces=m.faces)
    return bm_obj(f,'ring',material,(cx,cy,z),math.radians(rot))
def gable(x,y,z,a,b,h,rh,wall,roof,rot=0,over=.6):
    box(x,y,z,a,b,h,wall,rot)
    def f(m):
        A_,B_=a/2+over,b/2+over;v=[m.verts.new(p) for p in((-A_,-B_,0),(A_,-B_,0),(A_,B_,0),(-A_,B_,0),(-A_,0,rh),(A_,0,rh))]
        for q in((0,1,5,4),(2,3,4,5),(1,2,5),(3,0,4),(0,3,2,1)):m.faces.new([v[i] for i in q])
    bm_obj(f,'roof',roof,(x,y,z+h),math.radians(rot))
warm=(1,.56,.22);pink=(1,.12,.5);teal=(.05,.9,.8);white=(1,.95,.88)
STONE=mat((.42,.38,.32));DARK=mat((.05,.055,.065));WOOD=mat((.16,.085,.045));PLANK=mat((.24,.15,.09));STEEL=mat((.32,.36,.42),.4,.7);CONC=mat((.36,.36,.36));BRICK=mat((.24,.09,.06));SLATE=mat((.07,.08,.105));RED=mat((.42,.05,.035));WHITE=mat((.75,.74,.7));GRASSL=mat((.10,.33,.07));ICE=mat((.75,.87,.95),.12);GLASSL=mat((.35,.75,1),.2,0,1.6);LW=mat(warm,.5,0,9);LP=mat(pink,.5,0,9);LT=mat(teal,.5,0,8);LWH=mat(white,.5,0,14);LG=mat((.15,1,.3),.5,0,6);LO=mat((1,.25,.03),.5,0,12);LV=mat((.45,.15,1),.5,0,8);GOLD=mat((.9,.55,.12),.3,.9,.7)
def windows(x,y,z,a,b,h,rot,m=LW,step=4,fl=4,p=.6):
    t=math.radians(rot);c,s=math.cos(t),math.sin(t);V=[];F=[]
    def q(u,v,zz,du,dv,hh):
        i=len(V)
        for k,l in((-1,0),(1,0),(1,1),(-1,1)):uu=u+du*k;vv=v+dv*k;V.append((x+uu*c-vv*s,y+uu*s+vv*c,zz+hh*l))
        F.append((i,i+1,i+2,i+3))
    for j in range(int((h-1.5)//fl)):
        zz=z+1.4+j*fl
        for side in(1,-1):
            n=int(a//step)
            for i in range(n):
                if R.random()<p:q(-a/2+(i+.5)*a/n,side*(b/2+.07),zz,step*.27,0,fl*.5)
            n=int(b//step)
            for i in range(n):
                if R.random()<p:q(side*(a/2+.07),-b/2+(i+.5)*b/n,zz,0,step*.27,fl*.5)
    me=bpy.data.meshes.new('w');me.from_pydata(V,[],F);me.materials.append(m);obj(me)
WL=[mat(c,.5,0,e) for c,e in(((1,.56,.22),5),((1,.70,.42),3.2),((.80,.88,1),3),((1,.45,.15),2),((.35,.20,.10),.6),((.10,.12,.18),.2))]
def panes(x,y,z,a,b,h,rot,sx=1.5,fl=3.4,lit=.5,kind=None):
    # rows of panes, floors lit together here and there, every pane a little different
    t=math.radians(rot);c,s_=math.cos(t),math.sin(t);V=[];F=[];Mi=[];rr=random.Random(int(x*7+y*13));base=kind if kind is not None else rr.choice((0,1,2,1))
    for j in range(int((h-3)//fl)):
        zz=z+2+j*fl;row=rr.random();f=lit*(1.5 if row<.18 else .25 if row>.8 else 1)
        for side in(1,-1):
            for L_,D_,ax in((a,b,0),(b,a,1)):
                n=int(L_//(sx*1.75))
                for i in range(n):
                    u=-L_/2+(i+.5)*L_/n;v=side*(D_/2+.08);k=len(V);w=sx*.5
                    for q,l in((-w,0),(w,0),(w,1),(-w,1)):
                        uu,vv=(u+q,v) if ax==0 else (v,u+q);V.append((x+uu*c-vv*s_,y+uu*s_+vv*c,zz+1.9*l))
                    F.append((k,k+1,k+2,k+3));Mi.append(base if rr.random()<f*.75 else rr.choice((0,1,2,3)) if rr.random()<f*.4 else rr.choice((4,5,5)))
    me=bpy.data.meshes.new('panes');me.from_pydata(V,[],F);[me.materials.append(m) for m in WL];me.polygons.foreach_set('material_index',Mi);obj(me)
TWALL=[mat(c,.6) for c in((.20,.17,.14),(.26,.24,.22),(.16,.09,.065),(.10,.11,.13),(.30,.26,.20))]
def block(x,y,a,b,h,rot,wall=None,z=None):
    z=float(zat(x,y)) if z is None else z;w=wall or R.choice(TWALL);k=R.choice((0,1,1));lit=R.uniform(.35,.6)
    if k and h>40:
        h1=h*R.uniform(.55,.7);box(x,y,z,a,b,h1,w,rot);panes(x,y,z,a,b,h1,rot,1.5,3.4,lit);box(x,y,z+h1,a*.74,b*.74,h-h1,w,rot);panes(x,y,z+h1-1,a*.74,b*.74,h-h1+1,rot,1.5,3.4,lit);box(x,y,z+h1,a+.5,b+.5,.9,CONC,rot);top=(a*.74,b*.74)
    else:box(x,y,z,a,b,h,w,rot);panes(x,y,z,a,b,h,rot,1.5,3.4,lit);top=(a,b)
    box(x,y,z+h,top[0]+.6,top[1]+.6,1,CONC,rot);box(x+2,y-1,z+h,top[0]*.4,top[1]*.45,4,DARK,rot);cyl(x-top[0]*.28,y+top[1]*.2,z+h+1,1.6,3.4,WOOD,n=10)
    if h>55:beam((x,y,z+h+3),(x,y,z+h+17),.18,STEEL);ball(x,y,z+h+17,.5,mat((1,.04,.02),.5,0,20))
def seats(cx,cy,z,r0,r1,h,rx,ry,rot,n=96,crowd=2600,a0=0,a1=360):
    ring(cx,cy,z,[(r0,1.5),(r1,h),(r1+2,h),(r1+3,0)],CONC,rx,ry,n,rot,a0,a1);V=[];F=[];t0=math.radians(rot)
    for i in range(crowd):
        a=math.radians(R.uniform(a0,a1));k=R.random();r=r0+(r1-r0)*k;x=r*math.cos(a)*rx;y=r*math.sin(a)*ry;zz=1.7+(h-1.5)*k;j=len(V)
        for u,v,w in((-.4,0,0),(.4,0,0),(.4,0,1.3),(-.4,0,1.3)):V.append((x-u*math.sin(a),y+u*math.cos(a),zz+w))
        F.append((j,j+1,j+2,j+3))
    me=bpy.data.meshes.new('crowd');me.from_pydata(V,[],F)
    for c in((.5,.09,.07),(.08,.13,.4),(.6,.55,.45),(.05,.05,.06)):me.materials.append(mat(c))
    for p in me.polygons:p.material_index=R.randrange(4)
    obj(me,'crowd',(cx,cy,z),t0)
def mast(x,y,z,h,tx,ty,w=9000):
    beam((x,y,z),(x,y,z+h),.45,STEEL);box(x,y,z+h,5,1.2,3,LWH,math.degrees(math.atan2(ty-y,tx-x))+90)
    l=bpy.data.lights.new('s','SPOT');l.energy=w*14;l.spot_size=1.25;l.color=(1,.97,.9);l.shadow_soft_size=1;ob=obj(l,'s',(x,y,z+h-1));ob.rotation_euler=(Vector((tx,ty,z))-ob.location).to_track_quat('-Z','Y').to_euler()
def pitch(x,y,a,b,rot,z=.2,lines=((.5,0),)):
    box(x,y,z,a,b,.15,GRASSL,rot);t=math.radians(rot);c,s=math.cos(t),math.sin(t);W_=mat((.85,.85,.85),.6,0,.25)
    def ln(u,v,du,dv):box(x+u*c-v*s,y+u*s+v*c,z+.16,du,dv,.06,W_,rot)
    for v in(-1,1):ln(0,v*b*.46,a*.92,.5);ln(v*a*.46,0,.5,b*.92)
    return ln
# ---------- downtown: the arena with its lights
x,y=482,92;box(x,y,.1,70,46,.2,DARK);seats(x,y,0,30,52,17,1.05,.82,0,96,4200);ring(x,y,17,[(44,3),(56,1),(57,-1),(45,0)],mat((.55,.55,.6),.35,.5),1.05,.82,96);ring(x,y,17,[(56.6,0),(57.2,0),(57.2,1),(56.6,1)],LV,1.05,.82,96)
box(x+20,y,.3,14,26,2.4,DARK);box(x+27,y,2,1.5,24,11,LP);lamp(x+16,y,9,(1,.25,.75),60000,2);lamp(x+16,y-10,9,(.3,.4,1),50000,2);lamp(x-5,y,14,(1,.7,.9),30000,3)
for i,(c,a) in enumerate(((LV,-.35),(LP,-.18),(LWH,0),(LV,.17),(LP,.34))):
    me=node_mat('ray%d'%i,lambda t,c=c,i=i:ray(t,((.55,.3,1),(1,.3,.75),(1,.9,.95),(.45,.4,1),(1,.35,.6))[i]));ob=bm_obj(lambda m:bmesh.ops.create_cone(m,cap_ends=False,segments=20,radius1=1.2,radius2=9,depth=190),'ray',me,(x+18,y,3));ob.data.transform(Matrix.Translation((0,0,95)));ob.rotation_euler=(-.25+.1*i,a*1.5,0);ob.visible_shadow=False;ob.visible_glossy=False;ob.visible_diffuse=False
# towers round Crown Street, as in the painting
for a in((452,362,26,24,62,8),(300,300,22,24,44,6),(340,430,24,22,70,2),(446,470,30,20,86,0),(338,560,26,26,58,0),(520,430,22,26,52,20),(450,590,20,24,74,0),(590,330,24,28,48,0),(640,560,24,22,66,0),(280,560,20,20,40,0),(660,120,26,22,46,-30),(590,95,22,26,38,-10),(500,560,18,30,94,4),(760,350,28,20,42,0),(480,700,24,24,48,0),(330,700,26,20,38,0),(612,696,28,22,44,0),(1100,480,24,24,40,0),(1220,480,26,22,52,0),(1100,590,24,26,44,0),(1230,590,22,22,36,0),(1360,480,24,24,34,0)):block(*a)
# ---------- the harbour
QUAY=mat((.17,.165,.16),.35)
for bx,w_,c in((30,40,BRICK),(76,34,STONE)):gable(bx,-133,.3,w_,18,7,4,DARK,SLATE);windows(bx,-133,.3,w_,18,6,0,LW,6,5,.5)
def crane(x,y,r):
    for u in(-4,4):
        for v in(-4,4):beam((x+u,y+v,0),(x+u*.7,y+v*.7,14),.4,DARK)
    box(x,y,14,8,8,1,DARK);box(x,y,15,6,6,6,STEEL,r);t=math.radians(r);e=(x+30*math.cos(t),y+30*math.sin(t),38);beam((x,y,18),e,.55,STEEL);beam((x,y,24),e,.2,DARK);beam(e,(e[0],e[1],14),.1,DARK);ball(e[0],e[1],e[2],.6,LO);lamp(x,y,13,warm,2500)
crane(108,-141,-70);crane(222,-141,-120);crane(-20,-140,-60)
def ship(x,y,L,rot,sails,lit=True):
    t=math.radians(rot);n=14
    def f(m):
        V=[]
        for i in range(n+1):
            k=i/n;kk=min(1,L/50);w=.17*L*math.sin(math.pi*min(1,.12+k*.98))**.55*(.95 if k<.8 else 1);zz=(2.2+3.4*(2*k-1)**2+ (1.6 if k<.22 else 0))*(.35+.65*kk);u=(k-.5)*L;V.append([m.verts.new(p) for p in((u,-w*.55,zz),(u*.93,-w*.38,-.6),(u*.93,w*.38,-.6),(u,w*.55,zz))])
        for a_,b_ in zip(V,V[1:]):
            for j in range(3):m.faces.new((a_[j],b_[j],b_[j+1],a_[j+1]))
            m.faces.new((a_[3],b_[3],b_[0],a_[0]))
        m.faces.new(V[0]);m.faces.new(V[-1][::-1]);bmesh.ops.recalc_face_normals(m,faces=m.faces)
    bm_obj(f,'hull',WOOD,(x,y,-1),t);c,s=math.cos(t),math.sin(t);S_=mat((.72,.66,.54),.8)
    for k,h in(((-.28,.62),(.02,.78),(.3,.66)) if L>20 else ((.05,.95),)):
        mx,my=x+k*L*c,y+k*L*s;beam((mx,my,2),(mx,my,h*L),.35,WOOD)
        for q,wd in(((.35,.36),(.6,.28),(.82,.2)) if L>20 else ()):
            zz=q*h*L;beam((mx-s*wd*L/2,my+c*wd*L/2,zz),(mx+s*wd*L/2,my-c*wd*L/2,zz),.2,WOOD)
            if sails:
                hh=h*L*.21;P=[];nn=6
                for i in range(nn+1):
                    a_=i/nn-.5
                    for j in range(4):b_=j/3;bulge=2.2*math.cos(a_*math.pi)*math.sin(b_*math.pi);P.append((mx-s*a_*wd*L+c*bulge,my+c*a_*wd*L+s*bulge,zz-b_*hh))
                me=bpy.data.meshes.new('sail');me.from_pydata(P,[],[(i*4+j,i*4+j+1,i*4+j+5,i*4+j+4) for i in range(nn) for j in range(3)]);me.materials.append(S_);obj(me)
        (ball(mx,my,6,.45,LW),lamp(mx,my,7,warm,900,.5)) if L>20 else None
    for q in((-.45,.48) if L>20 else ()):lamp(x+q*L*c,y+q*L*s,6,warm,700,.4);ball(x+q*L*c,y+q*L*s,6,.5,LW)
ship(215,-172,60,4,False);ship(-330,-150,74,28,True);ship(80,-300,30,-20,True)
for bx,by in((320,-166),(334,-164),(350,-168),(20,-168),(-40,-172)):ship(bx,by,11,R.uniform(-20,20),False)
box(290,-168,0,5,34,1,PLANK)
# ---------- the fair on its pier
PM=[]
def flat(P,z,material,th=1):
    def f(m):
        a=[m.verts.new((p[0],p[1],z)) for p in P];g=m.faces.new(a);bmesh.ops.recalc_face_normals(m,faces=[g]);r=bmesh.ops.extrude_face_region(m,geom=[g]);bmesh.ops.translate(m,vec=(0,0,-th),verts=[v for v in r['geom'] if isinstance(v,bmesh.types.BMVert)]);bmesh.ops.recalc_face_normals(m,faces=m.faces)
    return bm_obj(f,'flat',material)
flat(PIER,.6,PLANK,1.4)
for px_ in range(606,812,12):
    for py_ in range(-326,-120,14):
        if (px_<700 or py_<-236) and (px_>650 or py_>-236):beam((px_,py_,-4),(px_,py_,0),.45,WOOD,5)
def tent(x,y,r,h,c1,c2,l=warm):
    n=16
    def f(m,k):
        t=m.verts.new((0,0,h))
        for i in range(n):
            if i%2!=k:continue
            a,b=2*math.pi*i/n,2*math.pi*(i+1)/n;p=[m.verts.new((r*math.cos(q),r*math.sin(q),h*.55)) for q in(a,b)];g=[m.verts.new((r*.96*math.cos(q),r*.96*math.sin(q),0)) for q in(a,b)];m.faces.new((p[0],p[1],t));m.faces.new((g[0],g[1],p[1],p[0]))
    bm_obj(lambda m:f(m,0),'tent',c1,(x,y,.7));bm_obj(lambda m:f(m,1),'tent',c2,(x,y,.7));lamp(x,y-r-1.5,3,l,600)
TR=mat((.55,.05,.04),.7,0,.25);TW=mat((.8,.75,.65),.7,0,.25);TB=mat((.05,.12,.42),.7,0,.3);TY=mat((.8,.5,.08),.7,0,.3)
for q in((620,-134,6,8,TR,TW),(640,-150,5,7,TB,TW),(664,-130,5,7,TY,TW),(676,-160,6,8,TR,TW),(618,-176,5,7,TB,TW),(648,-186,5,7,TY,TR),(676,-200,5,7,TR,TW),(612,-214,6,8,TR,TW),(560,-150,7,10,TB,TW),(520,-206,7,10,TR,TW),(470,-196,6,8,TY,TW)):tent(*q)
gable(740,-288,.6,112,40,9,7,DARK,SLATE);windows(740,-292,.6,112,40,9,0,LV,5,8,1);windows(740,-292,1.2,112,40,9,0,LT,10,8,.6)
for u in range(-50,55,12):lamp(740+u,-314,5,R.choice(((.6,.2,1),(.1,.8,1),(1,.2,.7))),2600,1)
def wheel(x,y,r,z=0):
    for q in(-1.5,1.5):
        P=[(x+r*math.cos(a),y+q,z+r+5+r*math.sin(a)) for a in np.linspace(0,2*math.pi,48,endpoint=False)];tube(P,.28,LWH,True)
    for i in range(24):
        a=2*math.pi*i/24;e=(x+r*math.cos(a),y,z+r+5+r*math.sin(a));beam((x,y,z+r+5),e,.12,(LP,LT,LW)[i%3],4);box(e[0],e[1],e[2]-3,2.6,2.6,2.6,(TR,TB,TY)[i%3])
    for q in(-1,1):beam((x+q*r*.5,y+5,z),(x,y+2,z+r+5),.7,WHITE);beam((x+q*r*.5,y-5,z),(x,y-2,z+r+5),.7,WHITE)
    lamp(x,y-8,z+r,(1,.75,.6),18000,4)
wheel(722,-204,34,.6)
beam((652,-206,0),(652,-206,24),.8,LW)
P=[];
for i in range(121):
    a=2*math.pi*i/120;P.append((520+66*math.cos(a)*(1+.12*math.sin(3*a)),-176+30*math.sin(a),5+9*(1+math.sin(3*a+1))*(.6+.4*math.sin(a*2))))
tube(P,.5,LP,True)
for p in P[::4]:beam((p[0],p[1],0),p,.18,WHITE,4)
for i in range(12):
    a,b=(606+i*7,-122-(i%2)*4),(613+i*7,-122-((i+1)%2)*4)
STR=[((604,-120),(690,-124)),((606,-150),(692,-150)),((606,-196),(696,-196)),((656,-240),(800,-242)),((604,-230),(650,-120)),((440,-120),(600,-126)),((440,-214),(600,-214))]
for a,b in STR:
    n=int(math.dist(a,b)//3)
    for i in range(n+1):k=i/n;ball(a[0]+(b[0]-a[0])*k,a[1]+(b[1]-a[1])*k,8-3.2*abs(math.sin(k*math.pi*math.dist(a,b)/22)),.33,LW)
# ---------- sports
x,y=1062,-2;ln=pitch(x,y,96,48,0)
for u in range(-40,41,8):ln(u,0,.4,44)
seats(x,y,0,33,56,20,1.38,1.02,0,120,6500);ring(x,y,20,[(44,5),(59,2),(60,0),(45,3)],mat((.5,.55,.62),.3,.6),1.38,1.02,120,0,200,340)
for a in(35,145,215,325):mast(x+84*math.cos(math.radians(a)),y+66*math.sin(math.radians(a)),0,44,x,y)
x,y=1392,180;ring(x,y,.15,[(0,.05),(54,.05)],GRASSL);ring(x,y-22,.32,[(0,0),(19,0)],mat((.36,.17,.08)));ring(x,y-22,.36,[(0,0),(12,0)],GRASSL);seats(x,y,0,55,72,15,1,1,0,96,3200,170,370);box(x,y+58,2,38,2,14,LT)
for a in(20,70,110,160,235,305):mast(x+74*math.cos(math.radians(a)),y+74*math.sin(math.radians(a)),0,38,x,y,7000)
pitch(1062,184,88,56,0);mast(1014,152,0,24,1062,184,5000);mast(1110,216,0,24,1062,184,5000)
def hall(x,y,a,b,h,rot,m):
    n=16
    def f(q):
        V=[[q.verts.new((s*a/2,-b/2+b*i/n,h*.45+h*.55*math.sin(math.pi*i/n))) for i in range(n+1)] for s in(-1,1)]
        for i in range(n):q.faces.new((V[0][i],V[1][i],V[1][i+1],V[0][i+1]))
    bm_obj(f,'hall',m,(x,y,0),math.radians(rot));box(x,y,0,a,b,h*.45,CONC,rot);windows(x,y,0,a,b,h*.45+1.5,rot,LWH,4,h*.4,.9)
hall(1232,184,84,48,20,0,mat((.45,.5,.56),.3,.6))
for u in(-20,20):box(1232+u,20,.15,32,66,.2,mat((.05,.18,.42)));box(1232+u,20,.4,.4,60,.05,WHITE);box(1232+u,20,.4,24,.3,1.2,WHITE)
mast(1200,-20,0,18,1232,20,3500);mast(1264,60,0,18,1232,20,3500);pitch(1400,-10,120,80,0);[ring(1400+u,-10+v,.5,[(0,0),(4,0)],WHITE,1,1,20) for u,v in((-30,10),(0,-14),(26,12),(44,-6))];mast(1344,-50,0,26,1400,-10,5000);mast(1456,30,0,26,1400,-10,5000)
# ---------- the river: power station, lantern bridge, drum hall, cherry walk
x,y=985,486;box(x,y,0,44,34,16,BRICK);windows(x,y,0,44,34,16,0,LW,6,13,1);cyl(x,y,16,12,4,BRICK);ball(x,y,20,11,GLASSL,.9);lamp(x,y,30,(.4,.7,1),9000,3)
for u in(-15,-6):cyl(x+u,y+22,0,2.4,46,BRICK,1.7);ball(x+u,y+22,47,.8,LO)
flat([(944,478),(955,478),(955,494),(930,496),(926,480)],1.2,LG,2);lamp(934,487,5,(.1,1,.25),14000,3)
def arch(x0,x1,y,w,h,m,z=1):
    n=24;V=[];F=[]
    for i in range(n+1):
        k=i/n;zz=z+h*math.sin(math.pi*k)
        for v in(-w/2,w/2):V+= [(x0+(x1-x0)*k,y+v,zz),(x0+(x1-x0)*k,y+v,zz-1.4)]
    for i in range(n):a=i*4;b=a+4;F+=[(a,b,b+2,a+2),(a+1,a+3,b+3,b+1),(a,a+1,b+1,b),(a+2,b+2,b+3,a+3)]
    me=bpy.data.meshes.new('arch');me.from_pydata(V,[],F);me.materials.append(m);obj(me)
    return [(x0+(x1-x0)*i/n,z+h*math.sin(math.pi*i/n)) for i in range(n+1)]
for q,zz in arch(818,948,716,7,9,RED):
    for v in(-3.4,3.4):beam((q,716+v,zz),(q,716+v,zz+3),.2,RED,4);ball(q,716+v,zz+3.6,.75,mat((1,.16,.05),.5,0,9));
for q in(840,870,900,926):lamp(q,712,9,(1,.25,.08),3500,1)
def pagoda(x,y,z,a,fl,h):
    for i in range(fl):
        s=a*(1-.11*i);box(x,y,z+i*h,s*.7,s*.7,h,mat((.5,.12,.06),.6,0,.35));windows(x,y,z+i*h-.6,s*.7,s*.7,h+1,0,LW,3,h*.8,.9)
        def f(m,s=s):
            A_=[m.verts.new((u*s*.62,v*s*.62,0)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))];B_=[m.verts.new((u*s*.28,v*s*.28,h*.42)) for u,v in((-1,-1),(1,-1),(1,1),(-1,1))]
            for j in range(4):m.faces.new((A_[j],A_[(j+1)%4],B_[(j+1)%4],B_[j]))
            m.faces.new(B_);m.faces.new(A_[::-1])
        bm_obj(f,'pag',SLATE,(x,y,z+(i+1)*h-1))
    beam((x,y,z+fl*h),(x,y,z+fl*h+9),.3,GOLD);lamp(x,y-a,z+4,warm,3500)
pagoda(985,712,0,26,2,7);pagoda(1012,742,0,13,5,5.5)
# steel bridges and the railway over the harbour front
RAILP=[(-85,-62),(60,-64),(200,-61),(288,-49),(350,-55),(411,-62),(560,-68),(700,-68),(930,-68),(1100,-66),(1290,-62),(1460,-34),(1580,60),(1700,110),(2300,140)]
def viaduct(P,z,w):
    L_=length(P);n=int(L_/4);A_=[line_at(P,i*L_/n) for i in range(n+1)];V=[];F=[]
    for i,(p,t) in enumerate(A_):
        nx,ny=-t[1],t[0]
        for v,zz in((-w/2,z),(w/2,z),(w/2,z+1.6),(-w/2,z+1.6)):V.append((p[0]+nx*v,p[1]+ny*v,zz))
    for i in range(n):
        a=i*4;b=a+4;F+=[(a+k,b+k,b+(k+1)%4,a+(k+1)%4) for k in range(4)]
    me=bpy.data.meshes.new('via');me.from_pydata(V,[],F);me.materials.append(CONC);obj(me)
    for off in(-1.9,-.5,1,2.4):tube([(p[0]-t[1]*off,p[1]+t[0]*off,z+1.75) for p,t in A_[::2]],.12,STEEL)
    for i in range(0,n+1,5):
        p,t=A_[i]
        if 822<p[0]<930:continue
        if WATER[int((p[1]-Y0)*G),int((p[0]-X0)*G)]:continue
        r=math.degrees(math.atan2(t[1],t[0]));box(p[0],p[1],-1,2.2,w*.8,z+1,CONC,r)
    return A_
VA=viaduct([p for p in RAILP],8.2,8)
def truss(x0,x1,y,z,h,w=8):
    n=12
    for v in(-w/2,w/2):
        P=[(x0+(x1-x0)*i/n,y+v,z+h*math.sin(math.pi*i/n)**.7) for i in range(n+1)];tube(P,.55,STEEL);
        for i in range(1,n):beam((P[i][0],y+v,z),P[i],.25,STEEL,4)
        for i in range(1,n-1):beam((P[i][0],y+v,z),P[i+1],.18,STEEL,4)
truss(818,934,-68,9.5,19)
def train(P,s0,cars,z,L=17,col=mat((.12,.2,.3),.3,.4),w=3,h=3.3):
    for i in range(cars):
        p,t=line_at(P,s0+i*(L+1));r=math.degrees(math.atan2(t[1],t[0]));zz=z if z is not None else float(zat(*p))+.45
        box(p[0],p[1],zz,L,w,h,col,r,.35);windows(p[0],p[1],zz-.2,L-.8,w,h+1.3,r,LW,1.7,3.2,1);lamp(p[0],p[1],zz+h+1.5,warm,300,1)
train(RAILP,560,6,10.1);train(RAILP,1500,5,10.1)
# ---------- the woods on the hill
def z_(x,y):return float(zat(x,y))
x,y=1120,935;z=z_(x,y);SP=mat((.09,.08,.11))
box(x,y,z-1,24,18,15,SP,15);gable(x,y,z+13,24,18,1,10,SP,SLATE,15);windows(x,y,z,24,18,14,15,LG,4,4.5,.6)
for u,v,h in((-13,-9,24),(12,8,19)):cyl(x+u,y+v,z-1,4,h,SP,n=10);cyl(x+u,y+v,z+h-1,5.4,12,SLATE,.1,n=10);windows(x+u,y+v,z+6,5.6,5.6,h-6,15,LG,4,5,.8)
lamp(x,y-16,z+6,(.25,1,.45),5000,2)
x,y=1350,905;z=z_(x,y);cyl(x,y,z-2,11,10,WHITE);ball(x,y,z+8,11,WHITE);box(x,y-7,z+9,4,10,9,LW);lamp(x,y-14,z+8,warm,4000)
x,y=1245,1000;z=z_(x,y);cyl(x,y,z-3,7,30,STONE,5.6,n=14);cyl(x,y,z+27,8,3,STONE,8,n=14);cyl(x,y,z+30,7.6,17,SLATE,.1,n=14);windows(x,y,z+16,9.4,9.4,14,0,LV,5,5,1);lamp(x,y-9,z+26,(.5,.2,1),4000)
x,y,z=1175,860,150
ob=ball(x,y,z,1,mat((.5,.36,.2),.6),1);ob.scale=(46,13,13);ob.rotation_euler[2]=.25;ob=box(x-4,y-1,z-19,26,5,4,WOOD,14);windows(x-4,y-1,z-19.6,26,5,5,14,LW,2.4,3.6,1);lamp(x,y,z-22,warm,5000,3)
for a in(0,1,2,3):box(x+42*math.cos(.25)*-1,y+42*math.sin(.25)*-1,z,9,.6,9,mat((.35,.12,.07)),14+90*(a%2))
# manor road lamps come with the streets
# ---------- the coast
x,y=-196,440;
for bx,by,a,b,r in((-206,470,62,11,0),(-174,440,11,52,0)):box(bx,by,1,a,b,7,WHITE,r);windows(bx,by,1,a,b,7,r,LW,4,3.2,.55);[tube([(bx-a/2-.4,by-b/2-.5,q),(bx+a/2+.4,by-b/2-.5,q),(bx+a/2+.4,by+b/2+.5,q),(bx-a/2-.4,by+b/2+.5,q)],.32,c,True) for q,c in((8.2,LP),(4.8,LT))]
box(-208,442,.8,26,14,.3,mat((.02,.75,.7),.15,0,3.5));lamp(-208,442,5,(.05,1,.9),8000,4);lamp(-196,456,6,pink,6000,3);beam((-168,404,0),(-168,404,20),.5,STEEL);box(-168,404,14,1.5,12,9,LP)
ball(-262,424,1.5,1.8,LO);lamp(-262,424,4,(1,.35,.07),16000,1.5)
x,y=-20,800;box(x,y+38,z_(x,y)+5,58,2,28,mat((.62,.72,1),.5,0,7));box(x,y,z_(x,y)-1,100,80,1.3,mat((.05,.05,.055),.4));l=lamp(x,y+30,z_(x,y)+20,(.6,.72,1),18000,8)
for i in range(6):
    for j in range(11):
        if R.random()<.85:box(x-42+j*8.2,y-26+i*10,z_(x,y)+.4,2,4.4,1.4,mat(R.choice(((.3,.03,.03),(.03,.05,.15),(.4,.4,.4),(.04,.04,.05))),.25,.4))
x,y=-398,706;z=z_(x,y);cyl(x,y,z-2,4.6,34,WHITE,3.1);cyl(x,y,z+32,4.6,1,DARK);cyl(x,y,z+33,2.6,4,LWH);cyl(x,y,z+37,3.4,4,RED,.2);gable(x+14,y+2,z-1,14,8,5,4,WHITE,RED);lamp(x,y,z+42,(1,.9,.7),20000,2)
for sgn in(1,-1):
    me=node_mat('beam%d'%sgn,lambda t:ray(t,(1,.85,.55)));ob=bm_obj(lambda m:bmesh.ops.create_cone(m,cap_ends=False,segments=20,radius1=1,radius2=16,depth=260),'beam',me,(x,y,z+35));ob.data.transform(Matrix.Translation((0,0,130)));ob.rotation_euler=(math.pi/2,0,.9+(math.pi if sgn<0 else 0));ob.visible_shadow=False;ob.visible_diffuse=False;ob.visible_glossy=False
x,y=-310,830;z=z_(x,y);box(x,y,z-2,64,50,2.6,CONC,20);cyl(x,y,z+4,4,42,WHITE);cyl(x,y,z+46,4,12,WHITE,.3);cyl(x,y,z+18,4.1,4,DARK);[beam((x+12+a,y+b,z),(x+12+a,y+b,z+56),.5,RED) for a in(0,7) for b in(-3,4)];[box(x+15.5,y,z+q,8,8,.5,RED) for q in range(6,58,7)];lamp(x-16,y-18,z+3,white,40000,2);lamp(x+18,y+16,z+3,white,20000,2)
# ---------- Red Rock
for i,(bx,sd) in enumerate([(1628+k*17,s_) for k in range(9) for s_ in(1,-1)]):
    by=476+(bx-1610)*.035+sd*15;z=z_(bx,by);c=mat(R.choice(((.22,.12,.07),(.28,.17,.1),(.17,.1,.06),(.32,.24,.17))));a=R.uniform(10,15);h=R.uniform(6,10);box(bx,by,z-1,a,12,h,c,2);box(bx,by-sd*6.3,z+h-1,a+.6,.6,3.4,c,2);windows(bx,by,z-.4,a,12,h,2,LW,3.4,3.6,.6);box(bx,by-sd*8,z+2.8,a,4,.3,c,2)
    if i%3==0:lamp(bx,by-sd*9,z+4,warm,900)
beam((1600,500,z_(1600,500)),(1600,500,z_(1600,500)+18),.4,WOOD);cyl(1600,500,z_(1600,500)+13,4.4,8,WOOD)
x,y=1880,480;z=z_(x,y-30);box(x,y+8,z-2,46,20,38,mat((.36,.17,.09)));box(x,y-3,z,10,2,20,DARK);[(cyl(x+u,y-6,z-1,4,18,mat((.42,.21,.11)),3),ball(x+u,y-6,z+20,3.6,mat((.42,.21,.11))),ball(x+u*1.7,y-12,z+4,1.2,LO),lamp(x+u*1.7,y-14,z+6,(1,.4,.1),9000,1)) for u in(-13,13)]
gable(1560,560,z_(1560,560)-1,22,15,9,8,RED,SLATE,10);lamp(1560,548,z_(1560,548)+7,warm,1500)
# ---------- the mountain: the gate in the rock, the falls, the cabin, the run
x,y=1330,1235;z=z_(x,y)
box(x,y+6,z-4,26,10,36,mat((.06,.055,.06)),-8);box(x,y,z-2,12,2,24,LO,-8);lamp(x,y-9,z+10,(1,.3,.05),60000,3)
tube([(x+a*3*math.sin(a*1.3),y-4-a*13,z_(x+a*3*math.sin(a*1.3),y-4-a*13)+.6) for a in np.linspace(0,7,30)],1.6,LO)
x,y=1100,1262;flat([(x-9,y),(x+9,y),(x+9,y-2),(x-9,y-2)],z_(x,y)+34,mat((.7,.82,.95),.2,0,.5),36);lamp(x-14,y-6,z_(x,y)+5,(1,.7,.15),14000,2)
x,y=985,1210;z=z_(x,y);gable(x,y,z-1,18,13,7,7,WOOD,WHITE,20);windows(x,y,z,18,13,6,20,LW,4,5,1);lamp(x,y-10,z+4,warm,3000)
run=[(1010,1290),(1040,1350),(1005,1400),(1060,1450),(1040,1510),(1100,1560),(1090,1620),(1140,1670)]
Lr=length(run)
for i in range(int(Lr/16)):
    p,t=line_at(smooth(run,30),i*16.0);z=z_(p[0],p[1]);beam((p[0],p[1],z-2),(p[0],p[1],z+9),.3,STEEL,4);ball(p[0],p[1],z+9,1.5,LWH);lamp(p[0],p[1],z+12,white,9000,2)

# ---------- the harbour square: the painted houses, west to east, their fronts to the quay
F0=-84.5
LWS=mat((1,.55,.24),.5,0,2.6);LWT=mat((1,.62,.32),.5,0,3.4)
def front(x0,x1,d,h,wall,roof,rh,lit=LWS,shop=None,rows=2,arched=False):
    x=(x0+x1)/2;w=x1-x0;gable(x,F0+d/2,0,w-.3,d,h,rh,wall,roof,0,.4);n=max(2,int(w//3.4))
    for j in range(rows):
        for i in range(n):
            u=x0+(i+.5)*w/n;zz=4.6+j*(h-4.6)/max(1,rows);m=lit if R.random()<.75 else mat((.02,.02,.03),.2);box(u,F0-.06,zz,1.5 if not arched else 2.3,.14,2.1 if not arched else 3.2,m);box(u,F0-.1,zz-.25,1.9,.3,.22,STONE)
    if shop:box(x,F0-.08,.5,w*.62,.16,2.7,shop[0]);box(x,F0-.7,3.4,w*.8,1.5,.18,shop[1]);lamp(x,F0-2.2,3.1,shop[2],700,.5)
GREEN_=mat((.25,.8,.35),.5,0,1.6);REDW=mat((1,.16,.07),.5,0,2.2);VIO=mat((.55,.2,1),.5,0,7)
front(64,90,14,12,BRICK,SLATE,4,GREEN_,(LWT,DARK,(.5,1,.5)),2,True)
front(90,102,13,6,mat((.10,.13,.16)),STEEL,3,LW,(LWT,STEEL,warm),0)
front(102,124,14,12,mat((.20,.11,.06)),SLATE,5,LWS,(LWT,mat((.09,.035,.02)),warm),2)
front(124,147,14,13,mat((.45,.42,.36)),mat((.12,.22,.20),.4,.3),2.5,REDW,(REDW,STONE,(1,.3,.15)),1,True)
for i in range(5):cyl(127+i*4.3,F0-1.6,0,.75,11.5,mat((.5,.47,.4)),n=16)
front(147,159,13,9,mat((.33,.27,.2)),mat((.24,.08,.05)),4.5,LWS,(VIO,WOOD,(.5,.2,1)),1)
front(159,170,13,13,mat((.42,.37,.28)),mat((.26,.09,.05)),5,LWS,(mat((.3,.75,1),.5,0,4),mat((.03,.07,.22)),(.9,.5,.8)),2)
front(170,184,13,12,mat((.22,.08,.055)),SLATE,5,LWS,(mat((.25,1,.5),.5,0,2.5),DARK,(.6,1,.6)),2)
front(184,202,14,14,mat((.40,.38,.33)),SLATE,4,LWS,(LW,mat((.12,.07,.04)),warm),2,True)
front(202,221,14,11,mat((.28,.2,.13)),mat((.2,.07,.05)),5,LWS,(LWT,mat((.12,.02,.02)),warm),2)
front(246,270,16,11,mat((.33,.35,.38)),SLATE,3,mat((.55,.72,1),.5,0,1.5),(mat((.55,.72,1),.5,0,2),mat((.03,.08,.25)),(.5,.7,1)),2)
for u in(251,257):ball(u,F0-1.2,3.4,.5,mat((.1,.3,1),.5,0,22))
for u,c_ in((69,GREEN_),(108,LO),(136,LP),(153,VIO),(165,LT),(193,LW)):box(u,F0-1.4,6.2,.25,2.4,3.2,c_)
# what lies about on the quay: crates, barrels, nets, tables with people, bollards, puddles
for _ in range(46):
    x,y=R.uniform(-60,330),R.uniform(-146,-116)
    if 112<x<185 and y<-118 or 10<x<96 and y<-120:continue
    for k in range(R.randrange(1,5)):s_=R.uniform(1.1,1.9);box(x+R.uniform(-2,2),y+R.uniform(-2,2),.35+(1.4 if k>2 else 0),s_,s_,s_,WOOD,R.uniform(0,90),.05)
for x in range(-70,428,9):cyl(x,-149,.3,.35,.9,DARK,n=8)
PEO=[mat(c,.8) for c in((.3,.05,.04),(.05,.08,.2),(.35,.3,.22),(.04,.04,.05),(.12,.2,.1),(.45,.4,.35))];SK=mat((.45,.27,.18),.6)
def person(x,y,z=.35):
    h=R.uniform(.92,1.08);c=R.choice(PEO);cyl(x,y,z,.24,.85*h,R.choice(PEO),.2,n=7);cyl(x,y,z+.85*h,.3,.6*h,c,.2,n=8);ball(x,y,z+1.62*h,.15,SK)
for x0,n in((113,16),(76,9),(135,10),(193,8),(164,7),(212,6),(258,4)):
    for _ in range(n):person(x0+R.gauss(0,6),F0-R.uniform(1.2,4.2))
for _ in range(60):person(R.uniform(-60,420),R.uniform(-147,-113))
for _ in range(110):
    x,y=R.uniform(604,804),R.uniform(-324,-116)
    if (x<694 or y<-240) and (x>655 or y>-232):person(x,y,.6)
for x in(104,108,118,122,128,140):cyl(x,F0-3,.3,.55,.75,WOOD,n=10);box(x,F0-3,1.05,.3,.3,.35,LW)
# the walled yard and its welder
for bx,by,a,b in((150,-121,34,.5),(150,-139,34,.5),(133,-130,.5,18),(167,-126,.5,10)):box(bx,by,.3,a,b,3.2,CONC)
ball(158,-134,1.4,.35,mat((.6,.8,1),.5,0,300));lamp(158,-134,2,(.6,.8,1),7000,.2)

# the golden tower in its own light
for a in range(4):
    for zz,e,r in((14,26000,24),(82,16000,17)):
        t=math.radians(45+90*a);lamp(396+r*math.cos(t),640+r*math.sin(t),zz,(1,.62,.22),e,1)
panes(396,640,8,26.6,24.6,66,0,1.5,3.6,.55,0)
cyl(396,640,101,7.2,18,mat((1,.55,.12),.35,.6,1.6),.3,n=8);ball(396,640,120,.8,LWH)

# squares round the big houses: light and trees where it was only dark
for (cx,cy,a,b) in((482,92,68,54),(700,238,92,30),(985,486,34,32),(1062,-2,92,70),(1392,180,80,80),(985,712,24,22),(760,560,26,50)):
    for i in range(22):
        t=2*math.pi*i/22;x=cx+a*max(-1,min(1,1.25*math.cos(t)));y=cy+b*max(-1,min(1,1.25*math.sin(t)));lamp(x,y,5,(1,.62,.3),1500,.5);ball(x,y,5.6,.42,mat(warm,.5,0,30))
# rail yard before the station
for k in range(5):
    tube([(610,222+k*7,.6),(795,214+k*8,.6)],.2,STEEL)
    if k in(1,3):train([(612,222+k*7+1),(795,214+k*8+1)],12,7,.9)
# the pier's hall gets glass in its roof
for u in range(-50,54,8):box(740+u,-300,17-5.1,3.5,.4,.4,LV)
box(740,-288,17.6,104,2.4,.8,LT)
# the tram on the hill, seen from inside: a window with its frame

# the quay is a market in the evening
for i in range(15):
    x=246+i*12.5;y=-128+(i%2)*7
    if 284<x<298:continue
    c=(TR,TB,TY,TW)[i%4];box(x,y,.35,5,3.4,1.1,WOOD);[beam((x+u,y+v,.3),(x+u,y+v,3),.07,STEEL,4) for u in(-2.6,2.6) for v in(-1.8,1.8)];gable(x,y,2.9,5.6,4,.12,1.1,c,c);lamp(x,y,2.7,warm,500,.3);ball(x,y-1.2,2.6,.22,LW)
    for _ in range(6):person(x+R.uniform(-4,4),y-3+R.uniform(-1.5,1))
for a,b in(((244,-134),(425,-134)),((244,-120),(425,-120)),((-60,-118),(12,-118))):
    n=int(math.dist(a,b)//2.6)
    for i in range(n+1):k=i/n;ball(a[0]+(b[0]-a[0])*k,a[1],6.2-1.6*abs(math.sin(k*math.pi*n/6)),.2,LW)

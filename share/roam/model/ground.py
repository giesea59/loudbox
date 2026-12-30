# ground, water, streets, lamps, trees, cars, trams
gx,gy=np.meshgrid(np.arange(X0-1500,X1+1400,8.),np.arange(-420,Y1+900,8.));
def inm(M_,x,y):
    i=((x-X0)*G).astype(int);j=((y-Y0)*G).astype(int);ok=(i>=0)&(j>=0)&(i<W)&(j<H);r=np.zeros(x.shape,bool);r[ok]=M_[j[ok],i[ok]];return r
fx,fy=np.meshgrid(np.arange(X0,X1-4,4.),np.arange(Y0,Y1-4,4.));Z=height(fx,fy)
from PIL import ImageFilter
def soft(m,r):return np.array(Image.fromarray((m*255).astype('u1')).filter(ImageFilter.BoxBlur(r)),'f4')/255
sh=soft(LANDM,8);st=((fx-X0)*G).astype(int);sj=((fy-Y0)*G).astype(int);LN=sh[sj,st];rv=soft(RIV,5)[sj,st]
Z=np.where(LN<.5,-7,Z+0);edge=(LN>=.5)&(LN<.92);
Z=np.where(edge&(fx<-100)&(fy>150),Z*smst(.5,.95,LN)-1.5*(1-smst(.5,.95,LN)),Z);Z=np.where(rv>.5,-5,Z)
city=soft(ROADM|(OCC&~WATER),44)[sj,st];cityness=smst(.10,.34,city)
n1=fbm(fx,fy,60,61);n2=fbm(fx,fy,14,71,3);gyv,gxv=np.gradient(Z,4.);sl=np.hypot(gxv,gyv)
def mixc(a,b,k):return a*(1-k[...,None])+np.array(b)*k[...,None]
c=np.zeros(fx.shape+(3,))+np.array((.030,.058,.022));c=mixc(c,(.055,.085,.028),n1);pave=np.zeros(fx.shape+(3,))+np.array((.10,.095,.09));c=c*(1-cityness[...,None])+(pave*(.55+.7*n2[...,None]))*cityness[...,None]
yard=(cityness>.4)&(n1>.55)&(fx<350);c[yard]=np.array((.035,.06,.025))
dryk=smst(1500,1620,fx+60*(n1-.5))*smst(1330,1150,fy);c=mixc(c,(.20,.095,.045),dryk*(.75+.25*n2));rock=smst(.45,.9,sl)*(1-cityness);c=mixc(c,(.075,.07,.072),rock*(1-dryk));c=mixc(c,(.26,.095,.04),rock*dryk)
snow=smst(105,190,Z+60*(n1-.5))*smst(1.7,.9,sl);c=mixc(c,(.62,.70,.82),snow);snl=smst(1130,1250,fy+40*n1)*smst(820,900,fx)*smst(1500,1380,fx)*.55*smst(1.1,.6,sl);c=mixc(c,(.55,.62,.74),snl)
beach=edge&(fx<-150)&(fy>340)&(fy<460)|((LN>=.5)&(LN<.97)&(fx>935)&(fy<-100));c[beach]=(.42,.33,.21)
nx_,ny_=fx.shape[1],fx.shape[0];V=np.stack([fx,fy,Z],2).reshape(-1,3);i=np.arange(ny_*nx_).reshape(ny_,nx_);F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],2).reshape(-1,4)
me=bpy.data.meshes.new('ground');me.vertices.add(len(V));me.vertices.foreach_set('co',V.reshape(-1).astype('f4'));me.loops.add(len(F)*4);me.loops.foreach_set('vertex_index',F.reshape(-1).astype('i4'));me.polygons.add(len(F));me.polygons.foreach_set('loop_start',np.arange(0,len(F)*4,4,dtype='i4'));me.polygons.foreach_set('use_smooth',np.ones(len(F),bool));me.update(calc_edges=True);a=me.attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([c.reshape(-1,3),np.ones((len(V),1))],1).astype('f4').reshape(-1));me.materials.append(MATTE);obj(me)
# far mountains and shore behind, out of the same dice
bx,by=np.meshgrid(np.arange(-2600,5200,40.),np.arange(1980,5200,40.));bz=smst(1980,2700,by)*(30+210*ridge(bx,by,900,91)*smst(-900,900,bx))*smst(-1500,-300,bx)-6
V=np.stack([bx,by,bz],2).reshape(-1,3);nx_,ny_=bx.shape[1],bx.shape[0];i=np.arange(ny_*nx_).reshape(ny_,nx_);F=np.stack([i[:-1,:-1],i[:-1,1:],i[1:,1:],i[1:,:-1]],2).reshape(-1,4);me=bpy.data.meshes.new('far');me.from_pydata(V.tolist(),[],F.tolist());cc=mixc(np.zeros(bz.shape+(3,))+np.array((.05,.06,.075)),(.5,.58,.7),smst(110,190,bz));a=me.attributes.new('Col','FLOAT_COLOR','POINT');a.data.foreach_set('color',np.concatenate([cc.reshape(-1,3),np.ones((len(V),1))],1).astype('f4').reshape(-1));me.materials.append(MATTE);obj(me)
def m_water(t):
    n=N(t,'ShaderNodeTexNoise');n.inputs['Scale'].default_value=.16;n.inputs['Detail'].default_value=5;g=N(t,'ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],n.inputs['Vector']);b=N(t,'ShaderNodeBump');b.inputs['Strength'].default_value=.5;b.inputs['Distance'].default_value=1.6;t.links.new(n.outputs[0],b.inputs['Height']);s=bsdf(t,(.006,.022,.034),.09);s.inputs['IOR'].default_value=1.33;t.links.new(b.outputs[0],s.inputs['Normal']);return s.outputs[0]
flat([(-6000,-3000),(7000,-3000),(7000,6000),(-6000,6000)],-1.2,node_mat('water',m_water),.1)
def m_road(t):
    n=N(t,'ShaderNodeTexNoise');n.inputs['Scale'].default_value=.12;n.inputs['Detail'].default_value=6;g=N(t,'ShaderNodeNewGeometry');t.links.new(g.outputs['Position'],n.inputs['Vector']);r=N(t,'ShaderNodeMapRange');r.inputs[1].default_value=.35;r.inputs[2].default_value=.65;r.inputs[3].default_value=.10;r.inputs[4].default_value=.42;t.links.new(n.outputs[0],r.inputs[0]);s=bsdf(t,(.022,.023,.027),.3);t.links.new(r.outputs[0],s.inputs['Roughness']);return s.outputs[0]
ROADMAT=node_mat('road',m_road);WALK=mat((.15,.145,.14),.55);LINE=mat((.6,.6,.55),.6,0,.12);RAILM=mat((.5,.5,.52),.25,.9)
BR=[(818,934)]
def rz(x,y):
    z=float(zat(x,y))
    return z
def ribbon(P,w,dz,material,off=0,dash=None,step=5):
    L=length(P);n=max(2,int(L/step));V=[];F=[];last=False
    for i in range(n+1):
        s=i*L/n;p,t=line_at(P,min(s,L-.01));nx,ny=-t[1],t[0];
        for v in(off-w/2,off+w/2):x,y=p[0]+nx*v,p[1]+ny*v;V.append((x,y,max(rz(p[0],p[1]),rz(x,y) if w<9 else rz(p[0],p[1]))+dz))
    F=[(2*i,2*i+2,2*i+3,2*i+1) for i in range(n) if not dash or i%dash==0]
    me=bpy.data.meshes.new('rib');me.from_pydata(V,[],F);me.materials.append(material);me.update();ob=obj(me);return ob
for k,(n,w,r_,p,own,kk) in enumerate(ALL):
    e=.0015*k;ribbon(p,w-.6,.16+e,WALK);ribbon(p,r_+(1 if kk==3 else 0),.30+e,ROADMAT)
    if kk>=1:ribbon(p,.22,.46,LINE,0 if kk<3 else 5.2,2,4)
    if kk==3:ribbon(p,.22,.46,LINE,-5.2,2,4)
for n,w,r_,p,own,kk in OL:
    if n in('Neon Alley','the gate'):continue
    ribbon(p,r_,.22,ROADMAT);ribbon(p,.2,.42,LINE,0,2,4)
# bridges over the river: piers and railings
for (n,w,r_,p,own,kk) in ALL:
    if n in('Quay Street','Mill Bridge','Lantern Bridge Road','North Bridge'):
        L=length(p)
        for i in range(int(L/3)):
            q,t=line_at(p,i*3.);x,y=q
            if RIV[int((y-Y0)*G),int((x-X0)*G)]:
                nx,ny=-t[1],t[0]
                for v in(-w/2,w/2):box(x+nx*v,y+ny*v,rz(x,y)-1.6,3.1,.6,3,STONE,math.degrees(math.atan2(t[1],t[0])))
                if i%9==0:box(x,y,-6,4,w,6,STONE,math.degrees(math.atan2(t[1],t[0])))
flat([(-75,-111),(430,-111),(430,-150),(-75,-150)],.35,node_mat('quay',m_road),3)
flat([(430,-111),(600,-111),(600,-222),(430,-222)],.3,mat((.06,.12,.04)),3)
# tracks and trams
nine=smooth(LAY['line9']+[LAY['line9'][0]],22);four=smooth([(700,-98),(697,32),(520,9),(430,-20),(408,-36),(352,-34),(379,185),(384,230),(395,330),(400,440),(396,606)],14)
for P_ in(nine,four,smooth([(384,230),(496,214),(660,191),(816,156)],14)):
    for o_ in(-2.35,-.9,.9,2.35):ribbon(P_,.16,.50,RAILM,o_,None,5)
TRAMC=mat((.52,.06,.035),.3);LT_=length(nine)
def off(P,d):
    o_=[]
    for i in range(int(length(P)/8)):
        p,t=line_at(P,i*8.);o_.append((p[0]-t[1]*d,p[1]+t[0]*d))
    return o_
for i in range(13):train(off(nine,1.6 if i%2 else -1.6),i*LT_/13+60,2,None,13,TRAMC,2.6,3.1)
for i in range(4):train(off(four,-1.6),i*length(four)/4+40,2,None,13,mat((.05,.25,.22),.3),2.6,3.1)
# street lamps
lampc=0;LB=mat(warm,.5,0,40)
def lampset(P,w,gap,cw=900):
    global lampc;L=length(P);s=8
    while s<L:
        p,t=line_at(P,s);
        for sd in((1,-1) if w>12 else ((1,) if int(s)%2 else (-1,))):
            x,y=p[0]-t[1]*sd*(w/2-2),p[1]+t[0]*sd*(w/2-2);z=rz(p[0],p[1]);V_.append((x,y,z+5.6));lampc+=1
        s+=gap
V_=[]
for n,w,r_,p,own,kk in ALL:lampset(p,w,{0:30,1:32,2:34,3:36}[kk])
for n,w,r_,p,own,kk in OL:lampset(p,w,34)
for x in range(-70,430,22):V_.append((x,-148,5))
for i in range(-10,60):V_.append((-460+0*i,-999,-50)) if False else None
print('lamps',lampc)
bm=bpy.data.meshes.new('bulb');b=bmesh.new();bmesh.ops.create_icosphere(b,subdivisions=1,radius=.36);r_=bmesh.ops.create_cone(b,cap_ends=True,segments=6,radius1=.13,radius2=.07,depth=5.4);bmesh.ops.translate(b,vec=(0,0,-2.9),verts=r_['verts']);[setattr(f,'material_index',1) for f in {f for v in r_['verts'] for f in v.link_faces}];b.to_mesh(bm);b.free();bm.materials.append(LB);bm.materials.append(DARK);LC=bpy.data.collections.new('lamps');COL.children.link(LC)
pl=bpy.data.lights.new('street','POINT');pl.color=(1,.60,.27);pl.energy=1500;pl.shadow_soft_size=.5
for x,y,z in V_:obj(bm,'b',(x,y,z),col=LC);obj(pl,'p',(x,y,z-.7),col=LC)
# cars
cars=0;CB=[mat(c_,.2,.3) for c_ in((.35,.03,.03),(.03,.06,.2),(.45,.45,.45),(.03,.03,.035),(.5,.35,.05),(.04,.14,.1),(.6,.58,.52))];HL=mat((1,.95,.8),.5,0,30);TL=mat((1,.03,.02),.5,0,16);CP=[]
for i,m_ in enumerate(CB):
    b=bmesh.new();mats=[m_,DARK,HL,TL]
    for (cx,cz,a,bb,hh,mi) in((0,.35,4.3,1.8,.75,0),(-.2,1.1,2.3,1.6,.6,1)):
        r_=bmesh.ops.create_cube(b,size=1);bmesh.ops.scale(b,vec=(a,bb,hh),verts=r_['verts']);bmesh.ops.translate(b,vec=(cx,0,cz+hh/2),verts=r_['verts'])
        for f in{f for v in r_['verts'] for f in v.link_faces}:f.material_index=mi
    for (cx,mi) in((2.2,2),(-2.2,3)):
        for v in(-.6,.6):
            r_=bmesh.ops.create_cube(b,size=1);bmesh.ops.scale(b,vec=(.1,.42,.24),verts=r_['verts']);bmesh.ops.translate(b,vec=(cx,v,.75),verts=r_['verts'])
            for f in{f for v_ in r_['verts'] for f in v_.link_faces}:f.material_index=mi
    me=bpy.data.meshes.new('car%d'%i);b.to_mesh(me);b.free();[me.materials.append(q) for q in mats];CP.append(me)
def carsOn(P,w,kk,r_):
    global cars;L=length(P)
    if kk==0:return
    lane={1:1.9,2:2.8,3:5.4,9:2.4}[kk]
    for sd in(1,-1):
        s=R.uniform(4,40)
        while s<L-6:
            p,t=line_at(P,s);a=math.atan2(t[1],t[0])+(0 if sd<0 else math.pi);x,y=p[0]-t[1]*sd*lane,p[1]+t[0]*sd*lane;obj(R.choice(CP),'car',(x,y,rz(*p)+.4),a);cars+=1;s+=R.choice((9,14,26,50,80))
        if r_>7:
            s=5
            while s<L-6:
                p,t=line_at(P,s);
                if R.random()<.5:x,y=p[0]-t[1]*sd*(r_/2-1.1),p[1]+t[0]*sd*(r_/2-1.1);ob=obj(R.choice(CP),'car',(x,y,rz(*p)+.4),math.atan2(t[1],t[0]));[setattr(sl_,'link','OBJECT') or setattr(sl_,'material',DARK) for sl_ in ob.material_slots[2:]];cars+=1
                s+=6.2
for n,w,r_,p,own,kk in ALL+OL:
    if n!='Neon Alley' and n!='the gate':carsOn(p,w,kk,r_)
print('cars',cars)
# trees
TP=[]
def treemesh(cols,sq,seed,conif=False):
    b=bmesh.new();rr=random.Random(seed)
    if conif:
        for k in range(4):r_=bmesh.ops.create_cone(b,cap_ends=True,segments=9,radius1=2.3-.5*k,radius2=.15,depth=3.4);bmesh.ops.translate(b,vec=(0,0,2.6+1.9*k),verts=r_['verts'])
    else:
        for k in range(7):
            r_=bmesh.ops.create_icosphere(b,subdivisions=2,radius=rr.uniform(1.3,2.2));o_=Vector((rr.uniform(-1.7,1.7),rr.uniform(-1.7,1.7),rr.uniform(3.6,6.4)))
            for v in r_['verts']:v.co=v.co*(1+rr.uniform(-.13,.13))+o_
    r_=bmesh.ops.create_cone(b,cap_ends=False,segments=5,radius1=.3,radius2=.2,depth=4);bmesh.ops.translate(b,vec=(0,0,2),verts=r_['verts']);me=bpy.data.meshes.new('tree');b.to_mesh(me);b.free();me.materials.append(mat(cols,.85));return me
GREEN=[treemesh(c_,1,i) for i,c_ in enumerate(((.035,.075,.02),(.05,.085,.022),(.028,.06,.022),(.10,.075,.02)))];FIR=[treemesh(c_,1,i+9,True) for i,c_ in enumerate(((.016,.045,.028),(.02,.055,.03)))];CH=[treemesh((.62,.27,.36),1,30+i) for i in range(2)]
TC=bpy.data.collections.new('trees');COL.children.link(TC);tn=0;TAK=OCC.copy()
def plant(x,y,pool,k=1.,force=False):
    global tn;i,j=int((x-X0)*G),int((y-Y0)*G)
    if not(0<=i<W and 0<=j<H) or WATER[j,i] or ROADM[j,i] or (TAK[j,i] and not force):return
    s_=k*R.uniform(.7,1.35);obj(R.choice(pool),'t',(x,y,float(zat(x,y))-.2),R.uniform(0,6.3),(s_,s_,s_*R.uniform(.85,1.2)),TC);tn+=1
for _ in range(9000):
    x,y=R.uniform(960,1560),R.uniform(690,1230);d=float(fbm(np.array(x),np.array(y),90,81))
    if d>.40+(.12 if y<800 else 0) and math.hypot(x-1210,y-880)>34 and math.hypot(x-1350,y-895)>34:plant(x,y,FIR if y>980 or R.random()<.4 else GREEN)
for _ in range(9000):
    x,y=R.uniform(-150,900),R.uniform(1020,1650)
    if float(fbm(np.array(x),np.array(y),130,82))>.46 and float(zat(x,y))<150:plant(x,y,FIR if R.random()<.55 else GREEN,1.1)
for _ in range(2600):
    x,y=R.uniform(850,1700),R.uniform(1160,1500)
    if float(zat(x,y))<150:plant(x,y,FIR)
for _ in range(2600):plant(R.uniform(-60,900),R.uniform(700,1040),GREEN,.8)
for _ in range(2200):plant(R.uniform(-60,1480),R.uniform(-30,700),GREEN,.75)
for _ in range(700):plant(R.uniform(-430,-150),R.uniform(500,1000),GREEN+FIR,.8)
for _ in range(170):plant(R.uniform(735,792),R.uniform(662,736),CH,1.05,True)
for y in range(170,760,11):
    for q in(-1,1):plant(806+ (12 if q>0 else -12)*.9+(6 if y>640 else 0),y+R.uniform(-2,2),CH if y>540 else GREEN,.8,True)
for _ in range(150):plant(R.uniform(634,702),R.uniform(400,632),GREEN,.9,True)
for _ in range(60):plant(R.uniform(440,590),R.uniform(-216,-120),GREEN,.7,True)
print('trees',tn)

for x in range(-66,428,13):
    if not(60<x<100 or 126<x<172):plant(x,-114.5,GREEN,.95,True)

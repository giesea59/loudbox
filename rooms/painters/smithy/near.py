# all that is within reach: the anvil on its block, the furnace, the rails, the lift for the iron, the wall it stands before
HK=(-.545,-.235,.075,.385); AX0,AX1,AY0,AY1,AZ=-.52,.42,1.25,1.66,1.06; LX0,LX1,LY,LZ0,LZ1=.665,1.525,1.76,.60,2.00; RA,RB=V((.60,2.12,1.345)),V((-.78,2.12,1.175)); FX0,FX1,FY=-1.72,-.80,1.78; MX0,MX1,MZ0,MZ1=-1.52,-.96,1.00,1.52
Q=lambda x0,x1,z0,z1,y: [[round(v,5) for v in eye(p)] for p in((x0,y,z1),(x1,y,z1),(x1,y,z0),(x0,y,z0))]; E=lambda *p: [round(v,5) for v in eye(p)]
TAGS=[(FX0+.045+i*.172,FX0+.045+i*.172+.154) for i in range(5)]; STUDS=[-.555,-.435,-.315]; GAU,VAL=(-1.115,1.45,.875),(-.885,1.44,.815)
J={'FO':FO,'PI':round(PI,6),'EZ':EZ,'face':[AX0,AX1,AY0,AY1,AZ],'plaque':Q(-.225,.455,.800,.975,1.196),'studs':[Q(x-.046,x+.046,.842,.934,1.180) for x in STUDS],'tags':[Q(a,b,1.665,1.762,FY-.034) for a,b in TAGS],'lift':[LX0,LX1,LY,LZ0,LZ1],'rail':[list(RA),list(RB)],'mouth':Q(MX0,MX1,MZ0,MZ1,FY),'coals':[MX0,MX1,FY,MZ0],'gauge':Q(GAU[0]-.082,GAU[0]+.082,GAU[2]-.082,GAU[2]+.082,GAU[1]-.022),'valve':list(VAL),'letters':Q(1.602,1.672,.66,1.99,LY-.030),'hooks':[E(x,2.02,1.985) for x in HK],'names':[Q(x-.145,x+.145,2.045,2.135,1.990) for x in HK],'band':Q(-.66,.56,1.055,1.165,2.31)}
def near():
    # --- the block and the anvil's face
    hew(blk(-.70,.52,1.215,1.72,.02,.985,STB,.022),.6,6); hew(blk(-.74,.56,1.19,1.74,.0,.70,STN,.03),1.,6); blk(-.72,.54,1.20,1.73,.985,1.012,BLKI,.006)
    blk(AX0,AX1,AY0,AY1,1.0,AZ,STEEL,.010,0,3); blk(AX0+.02,AX1-.02,AY0-.006,AY1+.006,1.0,1.034,IRON,.008)
    HY=(AY0+AY1)/2; loft([[(x,HY+w*math.cos(a),AZ-h+h*math.sin(a)*.98) for a in np.linspace(0,2*math.pi,25)[:-1]] for x,w,h in((AX0+.02,.120,.028),(AX0-.05,.118,.030),(AX0-.13,.092,.026),(AX0-.20,.058,.020),(AX0-.255,.022,.012),(AX0-.27,.006,.005))],STEEL)
    for s in(AX0+.05,AX1-.05): blk(s-.022,s+.022,AY0-.022,AY1+.022,.99,AZ+.006,BLKI,.004); rivets([(s,AY0-.024,1.03)],STEEL,.012)
    # plaque for the name, brass round it; three studs
    blk(-.235,.465,1.200,1.225,.790,.985,BLKI,.004)
    for a in((-.245,.475,.783,.795),(-.245,.475,.980,.992)): blk(a[0],a[1],1.188,1.21,a[2],a[3],BRASS,.004)
    for x in(-.240,.470): blk(x-.007,x+.007,1.188,1.21,.783,.992,BRASS,.004)
    rivets([(x,1.186,z) for x in(-.240,.470) for z in(.789,.986)],BRASS,.012)
    blk(-.625,-.248,1.200,1.225,.822,.955,BLKI,.004)
    for x in STUDS: lathe([(.060,.0),(.060,.010),(.052,.014),(.050,.006)],BRASS,T(x,1.200,.888)@FACE,40); lathe([(0,.018),(.044,.018),(.049,.013),(.049,.0)],IRON,T(x,1.200,.888)@FACE,40)
    # tools that lie about: tongs, punches, a rag of leather, scale
    for k,(x0,y0,x1,y1) in enumerate(((.30,1.70,.50,1.52),(.315,1.72,.50,1.545))): tube([(x0,y0,1.02),((x0+x1)/2+.01*k,(y0+y1)/2,1.024),(x1,y1,1.022)],.006,IRON,8)
    # --- the furnace: hewn blocks round an arched mouth, iron bands, a hood that goes up into the dark
    mx,mw_=(MX0+MX1)/2,(MX1-MX0)/2; hz=MZ0+.24
    def hole(a,b,w,h): x=FX0+a-mx; z=b; return abs(x)<mw_+w*.55 and MZ0-.02<z<MZ1+.05 and not(z>hz and (abs(x)/(mw_+.02))**2+((z-hz)/(MZ1-hz+.03))**2>1.35)
    wall((FX0,FY,0),(1,0,0),(0,0,1),FX1-FX0,1.64,.16,.17,.27,STN,3,hole=hole); wall((FX1,FY,0),(0,1,0),(0,0,1),1.1,1.64,.14,.17,.30,STN,4,hole=lambda a,b,w,h: abs(a-.34)<.16+w*.4 and abs(b-1.25)<.13)
    na=13
    for k in range(na):   # the stones of the arch
        a0=math.pi*(k+.04)/na; a1=math.pi*(k+.96)/na; rx,rz=mw_,MZ1-hz; f=lambda a,o: (mx-math.cos(a)*(rx+o),hz+math.sin(a)*(rz+o)); o1=.105+(.03 if k==na//2 else 0); p=[f(a0,0),f(a1,0),f(a1,o1),f(a0,o1)]; mesh('ar',[(x,y,z) for y in(FY-.035-(.02 if k==na//2 else 0),FY+.20) for x,z in p],[(0,1,2,3),(7,6,5,4),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],STB,bev=.010)
    for s in(-1,1):
        for z0,z1 in((MZ0-.02,MZ0+.11),(MZ0+.115,hz-.004)): blk(mx+s*mw_,mx+s*(mw_+.115),FY-.034,FY+.20,z0,z1,STB,.010,.004)
    blk(MX0-.13,MX1+.13,FY-.10,FY+.12,MZ0-.075,MZ0-.012,BLKI,.008); rivets([(x,FY-.102,MZ0-.044) for x in np.linspace(MX0-.09,MX1+.09,8)],IRON,.012)
    mesh('in',boxm(.52,.42,.62),BF,STD,mw=T(mx,FY+.62,MZ0+.36)) if 0 else None
    for a in((FX0+.02,FX1-.02,FY+.95,FY+1.0,.8,1.7),(FX0+.02,FX0+.12,FY+.1,FY+1.0,.8,1.7),(FX0,FX1,FY+.1,FY+1.0,1.62,1.70),(FX0,FX1,FY+.1,FY+1.0,.80,.90)): blk(*a,STD,.01)
    # coals: chunks in a heap that climbs to the back; they give the light
    m,n,l=mat('coal'); b=n['Principled BSDF']; b.inputs['Base Color'].default_value=(.02,.017,.016,1); b.inputs['Roughness'].default_value=.6; ge=n.new('ShaderNodeNewGeometry'); no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=11; no.inputs['Detail'].default_value=7; l.new(ge.outputs['Position'],no.inputs[0]); rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements; e[0].position=.50; e[0].color=(.05,.002,0,1); e[1].position=.76; e[1].color=(1,.46,.10,1); x=e.new(.60); x.color=(.9,.10,.01,1); l.new(no.outputs[0],rp.inputs[0]); l.new(rp.outputs[0],b.inputs['Emission Color']); b.inputs['Emission Strength'].default_value=5 if F else 0
    import bmesh; ms=[]
    for sd in range(8):
        bm=bmesh.new(); bmesh.ops.create_icosphere(bm,subdivisions=2,radius=1); q=np.random.default_rng(sd); pl=[(V(q.normal(size=3)).normalized(),q.uniform(.55,.9)) for _ in range(11)]
        for v in bm.verts:
            for nn,hh in pl:
                d=v.co.dot(nn)
                if d>hh: v.co-=nn*(d-hh)*.95
        me=bpy.data.meshes.new('c'); bm.to_mesh(me); bm.free(); me.materials.append(m); ms.append(me)
    for k in range(2300): x,y=r.uniform(MX0-.03,MX1+.03),r.uniform(FY+.02,FY+.90); o=bpy.data.objects.new('co',ms[r.randrange(8)]); S.collection.objects.link(o); q=r.uniform(.012,.027)*(1.5 if r.random()<.12 else 1); o.matrix_world=T(x,y,MZ0-.01+.17*ss_((y-FY)/.8)+r.uniform(-.03,.02))@Euler([r.uniform(0,6.3) for _ in range(3)]).to_matrix().to_4x4()@Matrix.Scale(q,4)
    # bands, tags, hood
    blk(FX0-.02,FX1+.02,FY-.035,FY+1.0,1.640,1.660,BLKI,.004); blk(FX0-.03,FX1+.03,FY-.030,FY+1.0,1.655,1.772,BLKI,.006); blk(FX0-.045,FX1+.045,FY-.052,FY+1.02,1.768,1.795,IRON,.006)
    for a,b in TAGS: blk(a-.004,b+.004,FY-.044,FY-.02,1.660,1.767,BRASS,.005); blk(a,b,FY-.050,FY-.02,1.665,1.762,IRON,.005)
    loft([[(cx+sx*w,cy+sy*d,z) for sx,sy in((-1,-1),(1,-1),(1,1),(-1,1))] for cx,cy,w,d,z in((-1.26,FY+.48,.48,.50,1.795),(-1.26,FY+.48,.45,.47,1.84),(-1.34,FY+.56,.23,.28,2.12),(-1.34,FY+.56,.21,.25,3.6))],BLKI,smooth=False,bev=.012)
    blk(-1.34-.235,-1.34+.235,FY+.56-.285,FY+.56+.285,2.10,2.135,IRON,.005)
    # the chute: from the mouth down to the anvil, on rollers
    for s in(-.055,.055): tube([(-.90,FY-.10+s,MZ0-.01),(-.66,1.60+s,1.045),(-.55,1.52+s,1.066)],.010,IRON,8)
    # gauge and valve: pipes of the bellows
    x,y,z=GAU; lathe([(0,0),(.094,0),(.098,.006),(.098,.030),(.092,.036),(.084,.030),(.084,.022),(0,.022)],BRASS,T(x,y+.01,z)@FACE,56); tube([(x,y+.02,z-.09),(x,y+.03,z-.22),(x,y+.05,.2)],.016,BRASS,12); tube([(x+.09,y+.03,z-.02),(x+.16,y+.03,z-.05),(VAL[0],y+.03,VAL[2]),(VAL[0]+.02,y+.10,VAL[2]+.06),(-.80,FY-.02,.98)],.014,BRASS,12); lathe([(0,-.03),(.026,-.03),(.026,.02),(.012,.03),(.012,.045),(0,.045)],BRASS,T(VAL[0],y+.02,VAL[2])@FACE,24)
    blk(-1.35,-.76,1.47,1.62,.05,.74,STN,.02); blk(-1.33,-.78,1.50,1.60,.74,.77,BLKI,.004)
    # --- the rails, on brackets, a low wall under them with a band of runes, and a stop
    wall((-1.0,2.36,0),(1,0,0),(0,0,1),1.75,1.02,.2,.17,.34,STN,7); blk(-1.0,.70,2.44,2.5,0,1.02,STD,.0); blk(-1.0,.72,2.30,2.62,1.02,1.055,STB,.01); blk(-.90,.66,2.33,2.60,1.050,1.170,STB,.012); blk(-1.0,.72,2.29,2.62,1.168,1.20,STB,.012)
    d=RB-RA; up=V((0,-.62,.78))
    for h,w_ in((-.030,.011),(.034,.011)): tube([RA+up*h+V((0,.022,0)),RB+up*h+V((0,.022,0))],w_,IRON,10)
    for t in(.04,.27,.50,.73,.96): p=RA+d*t; tube([p+up*-.05+V((0,.03,0)),p+up*.055+V((0,.03,0))],.009,BLKI,8); tube([p+up*-.02+V((0,.035,0)),p+V((0,.12,-.03)),V((p.x,2.34,1.12))],.010,BLKI,8)
    # --- the wall on the right, with a niche for the lift
    wall((.62,2.36,0),(1,0,0),(0,0,1),1.6,.62,.2,.17,.34,STN,11); hew(blk(.60,2.3,2.30,2.62,.62,.70,STB,.012))
    M=T(1.98,2.2,0); [hew(prism(8,ra,a,b,STB,M,.012),1.,3) for ra,a,b in((.36,0,.30),(.31,.30,.52),(.24,.52,2.6),(.285,1.28,1.60))]; [prism(8,.295,z-.012,z+.012,BRASS,M,.004) for z in(1.30,1.58)]
    for x in(LX0-.062,LX1+.052):
        blk(x-.022,x+.022,LY+.005,LY+.018,.0,2.6,BLKI,.003); blk(x-.022,x+.022,LY+.075,LY+.088,.0,2.6,BLKI,.003); blk(x-.006,x+.006,LY+.01,LY+.08,.0,2.6,BLKI,.002); rivets([(x+dx,LY+.003,z) for z in np.arange(.55,2.3,.16) for dx in(-.013,.013)],IRON,.0065)
    blk(LX0-.10,LX1+.10,LY-.02,LY+.12,2.13,2.20,BLKI,.008); blk(LX0-.10,LX1+.10,LY-.03,LY+.13,.44,.50,BLKI,.008); blk(1.594,1.680,LY-.026,LY+.0,.65,2.0,BLKI,.004)
    for z in(.36,): blk(.60,1.72,1.62,2.02,0,z,STN,.03)
    # quench: a barrel with hoops
    bx,by,bz=.80,1.40,.22; hew(prism(8,.235,0,.20,STN,T(bx,by,0),.02),.6,4); lathe([(.150,0),(.176,.20),(.186,.38),(.180,.60),(.162,.66),(.146,.66),(.160,.58),(.150,.0)],OAK,T(bx,by,bz),20,False); lathe([(0,.60),(.158,.60)],stuff('oil',(.006,.007,.008),.05,0,.08,4,.2,None,.002),T(bx,by,bz),40)
    for z,w_ in((.16,.176),(.42,.190),(.60,.183)): lathe([(w_-.004,-.016),(w_+.004,-.016),(w_+.004,.016),(w_-.004,.016)],IRON,T(bx,by,bz+z),40)
    # beam with hooks for finished work; chains
    blk(-.74,.60,2.00,2.04,2.030,2.150,BLKI,.006); blk(-.75,.61,1.994,2.046,2.143,2.156,BRASS,.003); blk(-.75,.61,1.994,2.046,2.024,2.037,BRASS,.003); [blk(x-.004,x+.004,1.994,2.0,2.03,2.15,BRASS,.002) for x in(-.39,-.08,.23)]; rivets([(x,1.999,2.09) for x in(-.722,.582)],IRON,.012)
    for x in HK: tube([(x,2.02,2.030),(x,2.02,2.015),(x+.014,2.02,1.995),(x,2.02,1.980),(x-.014,2.02,1.990)],.0045,STEEL,8)
    for x in(-.62,.56): chain((x,2.02,3.4),1.26,.038,IRON)
    # floor
    wall((-3,.0,0),(1,0,0),(0,1,0),6,2.4,.1,.5,.7,FLO,21,rough=.012)
    # --- lights
    if F: light('POINT',(mx,FY+.10,MZ0+.26),(0,0,0),26,(1,.38,.10),.10); light('AREA',(mx,FY-.03,MZ0+.24),(-.1,1.1,1.0),20,(1,.42,.12),.42); light('POINT',(mx,FY+.5,MZ1+.02),(0,0,0),10,(1,.40,.10),.1); light('AREA',(FX1+.05,2.10,1.24),(.6,2.0,1.2),1.6,(1,.40,.10),.14)
    if I: light('AREA',(-.05,1.45,AZ+.05),(-.05,1.45,3),7.5,(1,.42,.11),.34,shape='RECTANGLE',size_y=.14); light('AREA',(-.05,1.45,AZ+.055),(-.05,.8,.7),3.0,(1,.42,.11),.34)
    if H:
        light('AREA',(0,9,6.5),(0,1.6,1.1),620,(.42,.64,1.),5); light('AREA',(0,7,-.5),(0,1.8,1.3),150,(1,.36,.08),2.6)
        light('AREA',(1.0,.45,2.75),(1.12,1.76,1.25),13,(1,.80,.58),.7); light('AREA',(-.4,-.5,2.9),(-.3,1.6,1.0),9,(1,.82,.64),1.3); light('POINT',(.45,1.92,1.92),(0,0,0),2.2,(1,.55,.20),.05)
    if P_: light('AREA',(-2.6,8.5,1.5),(0,1.6,1.1),1100,(1,.46,.12),1.5)
def ss_(x): x=min(1,max(0,x)); return x*x*(3-2*x)

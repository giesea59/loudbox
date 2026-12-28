# the great hall: pillars as thick as towers, a river of fire down its middle, bridges, galleries with lit windows, wheels that turn (the page turns them), daylight far away
def far():
    was=set(bpy.data.objects); FZ=-6.0; TOP=19.
    mesh('f',boxm(40,60,.5),BF,FLO,mw=T(0,64,FZ-.5)); GOLD=em('gold',(1,.46,.13),.75,H)
    # the river of fire in its bed
    m,n,l=mat('lava'); n.clear(); o_=n.new('ShaderNodeOutputMaterial'); q=n.new('ShaderNodeEmission'); tc=n.new('ShaderNodeTexCoord'); no=n.new('ShaderNodeTexNoise'); no.inputs['Scale'].default_value=.55; no.inputs['Detail'].default_value=9; no.inputs['Distortion'].default_value=1.6; l.new(tc.outputs['Object'],no.inputs[0]); rp=n.new('ShaderNodeValToRGB'); e=rp.color_ramp.elements; e[0].position=.42; e[0].color=(.35,.035,.004,1); e[1].position=.64; e[1].color=(1,.42,.07,1); l.new(no.outputs[0],rp.inputs[0]); l.new(rp.outputs[0],q.inputs[0]); q.inputs[1].default_value=4.5 if H else 0; l.new(q.outputs[0],o_.inputs[0])
    mesh('lv',boxm(2.1,52,.05),BF,m,mw=T(0,62,FZ+.12))
    for s in(-1,1):
        for y in np.arange(9,112,2.2): blk(s*2.15,s*3.2,y,y+2.12,FZ-.2,FZ+.62+r.uniform(-.05,.06),STN if y<40 else BIG,.07,.006)
    # the pillars: stepped foot, eight sides, bands of brass inlay, stepped head, ribs that spring from them
    for i,y in enumerate((13,23,34,46,59,73,88)):
        for s in(-1,1):
            M=T(s*8.6,y,0); rot=0
            for k,(ra,a,b) in enumerate(((2.35,FZ,FZ+.8),(2.05,FZ+.8,FZ+1.5),(1.78,FZ+1.5,FZ+2.0))): prism(8,ra,a,b,BIG,M,.10)
            prism(8,1.38,FZ+2,TOP-6.2,BIG,M,.12)
            for k in range(8): a=k*math.pi/4; mesh('fl',boxm(.10,.30,7.2),BF,BIG,bev=.05,mw=M@Matrix.Rotation(a,4,'Z')@T(1.34,0,4.2))
            for z in(-1.2,3.4,8.6):
                prism(8,1.62,z-.62,z+.62,BIG,M,.09); [prism(8,1.70,z+d-.05,z+d+.05,BRASS,M,.02) for d in(-.60,.60)]
                for k in range(8):
                    a=k*math.pi/4; B=M@Matrix.Rotation(a,4,'Z')@T(1.51,0,z)
                    for dy in(-.44,-.22,0,.22,.44):
                        mesh('in',boxm(.03,.014,.20),BF,GOLD,mw=B@T(0,dy,0))
                        for q_ in range(r.choice((1,1,2))): sg=r.choice((-1,1)); mesh('in',boxm(.03,.013,.075),BF,GOLD,mw=B@T(0,dy+sg*.050,r.choice((-.10,.0,.11)))@Matrix.Rotation(sg*math.radians(r.choice((50,-50))),4,'X'))
            for k,(ra,a,b) in enumerate(((1.7,TOP-6.2,TOP-5.6),(2.1,TOP-5.6,TOP-4.9),(2.6,TOP-4.9,TOP-4.1))): prism(8,ra,a,b,BIG,M,.10)
            # ribs across and along
            pts=[(s*8.6-s*t*8.6,y,TOP-4.2+4.6*math.sin(t*math.pi/2)**.8) for t in np.linspace(0,1,12)]
            for a_,b_ in zip(pts,pts[1:]): a_,b_=V(a_),V(b_); d=b_-a_; mesh('ri',boxm(d.length/2+.06,.62,.55),BF,BIG,bev=.08,mw=Matrix.Translation((a_+b_)/2)@d.to_track_quat('X','Z').to_matrix().to_4x4())
            # walls behind with galleries and lit windows
            blk(s*13.2,s*14.6,y-6.6,y+6.6,FZ,TOP,BIG,.1)
            for z in(-1.8,3.6,9.0):
                blk(s*10.9,s*13.4,y-6.5,y+6.5,z-.42,z,BIG,.06); [blk(s*10.95,s*11.15,yy-.09,yy+.09,z,z+.85,BIG,.02) for yy in np.arange(y-6,y+6.2,1.0)]; blk(s*10.9,s*11.2,y-6.5,y+6.5,z+.85,z+1.02,BIG,.03)
                for yy in(y-3.4,y,y+3.4):
                    lit=r.random()<.62; mesh('wi',boxm(.05,.62,1.15),BF,em('wl%d'%int(lit)+str(z)+str(y)+str(yy)+str(s),(1,r.uniform(.36,.50),.13),r.uniform(.9,2.0) if lit else .05,H),mw=T(s*13.17,yy,z+1.75)); prism(6,.62,-.05,.05,em('wt'+str(z)+str(y)+str(yy)+str(s),(1,.42,.13),1.1 if lit else .05,H),T(s*13.17,yy,z+2.9)@R_(90,'Y'),0)
                    for d in(-.75,.75): blk(s*12.95,s*13.25,yy+d-.13,yy+d+.13,z,z+3.1,BIG,.04)
        blk(-14,14,y-.7,y+.7,TOP+.3,TOP+1.6,BIG,.1)
    mesh('ce',boxm(16,60,.4),BF,BIG,mw=T(0,62,TOP+2))
    # bridges over the river, one low and near, one high and far
    for y,z,w_ in((28.5,-1.4,2.2),(53,4.6,2.6)):
        n_=30; ring=[(-9.2+18.4*k/n_,z-.5-3.0*abs(2*k/n_-1)**2.4) for k in range(n_+1)]; pts=[(x,y,zz) for x,zz in ring]+[(9.2,y,z+.25),(-9.2,y,z+.25)]; m_=len(pts); mesh('br',pts+[(x,y+w_,zz) for x,_,zz in pts],[tuple(range(m_)),tuple(range(2*m_-1,m_-1,-1))]+[(k,k+m_,(k+1)%m_+m_,(k+1)%m_) for k in range(m_)],BIG,bev=.05)
        for x in np.arange(-8.6,8.8,1.15): blk(x-.14,x+.14,y-.02,y+.24,z+.2,z+1.0,BIG,.03)
        blk(-9.2,9.2,y-.05,y+.28,z+1.0,z+1.18,BIG,.04)
        for x in(-6.0,0,6.0): prism(6,.26,z+1.18,z+1.7,BRASS,T(x,y+.1,0),.03); mesh('la',boxm(.15,.15,.20),BF,em('lan'+str(x)+str(y),(1,.50,.15),9,H),mw=T(x,y+.02,z+1.45))
    # far end: a gate as high as the hall, open, and the day behind it; water falls through the light
    for s in(-1,1): blk(s*4.8,s*15,99,103,FZ,TOP+2,BIG,.2); prism(8,2.0,FZ,TOP-3,BIG,T(s*5.2,98.4,0),.2)
    blk(-15,15,99,103,12.0,TOP+2,BIG,.3); mesh('da',boxm(6,.1,11),BF,em('day',(.40,.66,1.),3.2,H),mw=T(0,112,4))
    # the great wheels on the left wall and what they drive: only their bearings here, the page turns the wheels
    for (x,y,z) in((-10.6,20.4,1.2),(10.4,30.5,4.6)): lathe([(0,-.8),(.35,-.8),(.35,.6),(0,.6)],BLKI,T(x,y,z)@FACE,20)
    # the ladle's crane
    tube([(-3.9,16.6,TOP),(-3.9,16.6,6.0)],.10,BLKI,8); blk(-8,1.0,16.3,16.9,6.0,6.5,BLKI,.05)
    if P_: mesh('po',boxm(.13,.13,3.4),BF,glow('po',(1,.50,.12),30),mw=T(-3.05,16.6,-1.6)); light('POINT',(-3.0,15.8,.4),(0,0,0),5200,(1,.48,.13),.5); light('POINT',(-2.6,15.4,-4.8),(0,0,0),5200,(1,.42,.10),1.)
    # air you can see
    if H:
        light('SPOT',(3.5,126,34),(-1.5,30,-6),5.5e7,(.50,.74,1.),2.,spot_size=math.radians(26),spot_blend=.6)
        for y in(16,32,50,70): light('AREA',(-2,y,TOP-1.),(1.5,y+3,FZ),2600,(.34,.55,1.),5)
        for y in(18,40,66): light('POINT',(0,y,FZ+2.2),(0,0,0),420,(1,.36,.08),1.4)
        for s in(-1,1): light('POINT',(s*4.8,9.5,3.2),(0,0,0),45,(1,.46,.16),.6); light('POINT',(s*5.6,28,5),(0,0,0),220,(1,.46,.16),.6)
    m,n,l=mat('fog'); n.clear(); o_=n.new('ShaderNodeOutputMaterial'); v=n.new('ShaderNodeVolumeScatter'); v.inputs['Color'].default_value=(.80,.86,1,1); v.inputs['Density'].default_value=.0042; v.inputs['Anisotropy'].default_value=.5; l.new(v.outputs[0],o_.inputs['Volume']); PASS!='depth' and mesh('fog',boxm(13,52,14),BF,m,mw=T(0,58,7))
    for o in bpy.data.objects:
        if o not in was and o.type=='MESH': o.name='H_'+o.name
    if 0:   # from within reach only its light matters
        for o in list(bpy.data.objects):
            if o.name.startswith('H_') and o.location.y>45: bpy.data.objects.remove(o)

# people for the crowd: each is a soft sum of round shapes (skull, jaw, nose, neck, chest, arms, fingers, clothes, hair), cut into triangles
import numpy as np, math, random
from skimage.measure import marching_cubes
from mathutils import Vector as V
SKIN,HAIR,SHIRT,PANTS,DARK,LIGHT=range(6)
def person(seed,pose,h=1.72,res=.012,build=None,long=None,hat=None):
    r=random.Random(seed); fem=r.random()<.5 if build is None else build; k=h/1.75; P=[]   # P: (kind, a, b, ra, rb, part, soft)
    A=lambda *p:np.array(p,float)*k
    lean=r.uniform(-.05,.05); tw=r.uniform(-.06,.06); hz=1.50; sh=.185 if fem else .215; hd=A(lean+r.uniform(-.03,.03),-.035+r.uniform(-.03,.02),1.625); tilt=r.uniform(-.22,.22); up=r.uniform(-.25,.18)
    def cap(a,b,ra,rb,part,s=.02): P.append(('c',a,b,ra*k,rb*k,part,s*k))
    def ell(c,rad,part,s=.02,rot=None): P.append(('e',c,np.array(rad)*k,rot,0,part,s*k))
    # torso in a shirt, a little loose
    w=.145 if fem else .165; wa=r.uniform(.092,.128); cap(A(lean*.2-.062,0,.985),A(lean*.2+.062,0,.985),.118,.118,SHIRT,.05); cap(A(lean*.4-.062,0,1.12),A(lean*.4+.062,0,1.12),wa+.006,wa+.006,SHIRT,.05); cap(A(lean*.6-.075,-.005,1.24),A(lean*.6+.075,-.005,1.24),.118 if fem else .13,.118 if fem else .13,SHIRT,.06); cap(A(lean-.10,0,1.395),A(lean+.10,0,1.395),.098,.098,SHIRT,.05)
    if fem: ell(A(lean*.8-.07,-.10,1.29),(.066,.06,.066),SHIRT,.04); ell(A(lean*.8+.07,-.10,1.29),(.066,.06,.066),SHIRT,.04)
    cap(A(-.075,0,.90),A(-.10,0,.45),.10,.07,PANTS,.03); cap(A(.075,0,.90),A(.10,0,.45),.10,.07,PANTS,.03)
    cap(A(lean,.012,1.42),(hd+A(0,.02,-.05)),.056,.050,SKIN,.02)
    # head: turned by tilt (sideways) and up (nod)
    ct,st=math.cos(tilt),math.sin(tilt); cu,su=math.cos(up),math.sin(up); RT=np.array([[ct,0,st],[0,1,0],[-st,0,ct]])@np.array([[1,0,0],[0,cu,-su],[0,su,cu]]); H=lambda x,y,z:hd+RT@(np.array([x,y,z])*k); S0=.93 if fem else 1.
    ell(H(0,.012,.035),(.074*S0,.092*S0,.092),SKIN,.02,RT); ell(H(0,-.030,-.040),(.054*S0,.062,.072),SKIN,.03,RT); ell(H(0,-.066,-.088),(.026*S0,.022,.020),SKIN,.025,RT)
    cap(H(0,-.084,.018),H(0,-.106,-.022),.0085,.0135,SKIN,.012); [ell(H(s*.011,-.094,-.026),(.009,.010,.007),SKIN,.008,RT) for s in(-1,1)]; [ell(H(s*.034,-.066,-.018),(.024,.022,.020),SKIN,.02,RT) for s in(-1,1)]
    cap(H(-.040,-.078,.036),H(.040,-.078,.036),.010,.010,SKIN,.016); [ell(H(s*.077*S0,.010,.0),(.010,.020,.030),SKIN,.008,RT) for s in(-1,1)]
    mouth=r.random(); [cap(H(-.021,-.083,-.052+o),H(.021,-.083,-.052+o),.0055,.0055,LIGHT+1,.006) for o in((-.002,) if mouth<.35 else (.006,-.013))]
    eyes=[H(s*.031,-.081,.012) for s in(-1,1)]
    # hair
    lg=(fem and r.random()<.75) if long is None else long; hair=r.random()
    if hat=='cap' or (hat is None and hair<.14): ell(H(0,.008,.075),(.084,.100,.066),HAIR,.01,RT); cap(H(-.035,-.10,.070),H(.035,-.10,.070),.030,.030,HAIR,.02); P.append(('flat',H(0,-.13,.066),RT,None,None,HAIR,.0))
    elif hat=='beanie' or (hat is None and hair<.22): ell(H(0,.012,.075),(.086,.102,.082),HAIR,.01,RT); cap(H(-.05,-.055,.055),H(.05,-.055,.055),.030,.030,HAIR,.03); ell(H(0,.02,.165),(.022,.022,.022),HAIR,.01,RT)
    elif hair<.27 and not fem: pass
    else:
        ell(H(0,.026,.056),(.086*S0,.096*S0,.094),HAIR,.015,RT); cap(H(-.045,-.050,.094),H(.050,-.046,.098),.028,.026,HAIR,.03); 
        if lg:
            for s in(-1,1): cap(H(s*.070,.01,.02),H(s*.085,.00,-.17),.034,.026,HAIR,.03)
            cap(H(-.03,.07,.0),H(-.05,.085,-.24),.055,.045,HAIR,.03); cap(H(.03,.07,.0),H(.05,.085,-.24),.055,.045,HAIR,.03)
        elif r.random()<.4: ell(H(0,.04,.150),(.045,.045,.040),HAIR,.01,RT)
        else: [ell(H(s*.066,.02,.030),(.024,.045,.045),HAIR,.02,RT) for s in(-1,1)]
        if not fem and r.random()<.45: ell(H(0,-.052,-.078),(.048,.040,.036),HAIR,.012,RT)
    # arms: shoulder, elbow, hand
    HANDS={}
    def arm(s,el,ha,grip='open',dirn=(0,0,1)):
        a=A(lean+s*sh,.0,1.40); el=A(*el)+A(lean,0,0); ha=A(*ha)+A(lean,0,0); mid=a+(el-a)*.62; cap(a,mid,.060,.055,SHIRT,.05); cap(a+(el-a)*.45,el,.040,.036,SKIN,.012); cap(el,ha,.036,.024,SKIN,.012); d=np.array(dirn,float); d/=np.linalg.norm(d); f=(ha-el)/np.linalg.norm(ha-el); up_=d if grip!='fist' else f; x=np.cross(up_,[0,1,0]); x/=np.linalg.norm(x)+1e-6
        pc=ha+up_*.045*k; 
        if grip=='open':
            cap(ha+up_*.02*k-x*.018*k,pc+up_*.03*k-x*.02*k,.018,.017,SKIN,.012); cap(ha+up_*.02*k+x*.018*k,pc+up_*.03*k+x*.02*k,.018,.017,SKIN,.012)
            for i in range(4): o=(i-1.5)*.0185*k; sp=(i-1.5)*.012*k; b=pc+up_*.038*k+x*o; cap(b,b+up_*(.066-.008*abs(i-1.3))*k+x*sp-np.array([0,.008*k,0]),.0088,.0075,SKIN,.006)
            cap(ha+up_*.03*k+x*s*-.025*k,ha+up_*.075*k+x*s*-.062*k,.011,.009,SKIN,.01)
        else:
            ell(pc,(.036,.034,.042),SKIN,.012); [cap(pc+x*((i-1.5)*.017)*k+up_*.012*k-np.array([0,.028*k,0]),pc+x*((i-1.5)*.017)*k-up_*.018*k-np.array([0,.030*k,0]),.010,.010,SKIN,.006) for i in range(4)]
            if grip=='horns': [cap(pc+x*o*k+up_*.03*k,pc+x*o*1.15*k+up_*.10*k,.0095,.008,SKIN,.006) for o in(-.027,.027)]
        HANDS[s]=(pc,up_)
    j=lambda q=.03:r.uniform(-q,q)
    if pose=='up2': [arm(s,(s*(.34+j()),-.05+j(),1.62+j()),(s*(.27+j(.06)),-.10+j(),1.96+j(.05)),r.choice(('open','open','fist')),(s*.1,-.1,1)) for s in(-1,1)]
    elif pose=='up1': q=r.choice((-1,1)); arm(q,(q*.31,-.08,1.60+j()),(q*(.24+j(.05)),-.16,1.98+j()),r.choice(('fist','horns','open')),(0,-.1,1)); arm(-q,(-q*.29,.02,1.14),(-q*.20,-.18,1.10),'fist',(0,-1,0))
    elif pose=='sign': [arm(s,(s*(.36),-.10,1.55),(s*.30,-.20,1.86),'fist',(0,0,1)) for s in(-1,1)]
    elif pose=='low': [arm(s,(s*(.37),-.10,1.36),(s*.29,-.27,1.52),'fist',(0,0,1)) for s in(-1,1)]
    elif pose=='phone': q=r.choice((-1,1)); arm(q,(q*.27,-.17,1.50),(q*.08,-.30,1.74),'fist',(0,0,1)); arm(-q,(-q*.29,-.05,1.16),(-q*.14,-.26,1.25),'open',(q*.6,-.4,.6))
    elif pose=='film': q=r.choice((-1,1)); arm(q,(q*(.30+j()),-.10,1.60+j()),(q*(.13+j(.05)),-.20,1.93+j(.05)),'fist',(0,0,1)); (arm(-q,(-q*.29,.0,1.16),(-q*.17,-.2,1.12),'fist',(0,-1,0)) if r.random()<.6 else arm(-q,(-q*.35,-.05,1.60+j()),(-q*.30,-.10,1.93+j()),'open',(0,-.1,1)))
    elif pose=='v': [arm(s,(s*(.38+j()),-.02+j(),1.56+j()),(s*(.46+j(.05)),-.04+j(),1.86+j(.05)),r.choice(('open','fist')),(s*.3,-.1,1)) for s in(-1,1)]
    elif pose=='over': [arm(s,(s*(.33+j()),-.02+j(),1.63+j()),(s*(.10+j()),-.05,1.90+j()),'open',(s*-.5,-.1,1)) for s in(-1,1)]
    elif pose=='clap': [arm(s,(s*.33,-.12,1.46),(s*.055,-.30,1.72),'open',(s*-.15,-.1,1)) for s in(-1,1)]
    else: [arm(s,(s*(.28+j()),.02,1.13),(s*(.24+j()),-.12,.92),'fist',(0,-.4,-1)) for s in(-1,1)]
    # the field
    lo=np.array([-.62,-.48,.86])*k; hi=np.array([.62,.24,2.16])*k; g=[np.arange(lo[i],hi[i],res) for i in range(3)]; X,Y,Z=np.meshgrid(*g,indexing='ij'); D=np.full(X.shape,1.,np.float32); parts=np.zeros(X.shape,np.int8); near=np.full(X.shape,9.,np.float32); Q=np.stack([X,Y,Z],-1).astype(np.float32)
    for kind,a,b,ra,rb,part,s in P:
        if kind=='c':
            ba=(b-a).astype(np.float32); L=max(1e-9,float(ba@ba)); t=np.clip(((Q-a.astype(np.float32))@ba)/L,0,1); d=np.sqrt(((Q-a.astype(np.float32)-t[...,None]*ba)**2).sum(-1))-(ra+(rb-ra)*t)
        elif kind=='e':
            q=(Q-a.astype(np.float32)); q=q@(rb if False else (ra if ra is not None else np.eye(3))).astype(np.float32) if ra is not None else q; rad=b.astype(np.float32); u=np.sqrt(((q/rad)**2).sum(-1)); d=(u-1)*float(rad.min())*1.0
        else:
            q=(Q-a.astype(np.float32))@b.astype(np.float32); rad=np.array([.058,.055,.007],np.float32)*k; u=np.sqrt(((q/rad)**2).sum(-1)); d=(u-1)*float(rad[2])
        m=d<near; near=np.where(m,d,near); parts=np.where(m,part,parts); hh=np.clip(.5+.5*(D-d)/max(s,1e-4),0,1); D=D*(1-hh)+d*hh-s*hh*(1-hh)
    # cloth folds, hair strands
    n=np.sin(X*38/k+4*np.sin(Z*17/k+seed))*np.sin(Z*29/k+3*np.sin(X*13/k+seed*2)+Y*20); D=D-np.where((parts==SHIRT)|(parts==PANTS),.0045*n,0)*k; st_=np.sin((X*1.0+Y*.6)*210/k+6*np.sin(Z*11/k)); D=D-np.where(parts==HAIR,.0028*st_+.006*np.sin(X*60/k+Z*24/k+seed),0)*k
    ve,fa,_,_=marching_cubes(D,0.,spacing=(res,)*3); ve=ve+lo; idx=np.clip(((ve[fa].mean(1)-lo)/res).round().astype(int),0,np.array(X.shape)-1); mt=parts[idx[:,0],idx[:,1],idx[:,2]]; fa=fa[:,::-1]
    return ve,fa,mt.astype(int),dict(hat=bool(hat or hair<.22),lg=bool(lg),bald=bool(hair<.27 and not fem),eyes=eyes,hands=HANDS,R=RT,k=k,head=hd)

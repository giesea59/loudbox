def flower(o_,M,sd=9):
    pw,ph=256,512; yy,xx=np.mgrid[0:ph,0:pw]; pu=(xx+.5)/pw; pv=1-(yy+.5)/ph; vein=.5+.5*np.cos((pu-.5)*math.tau*9*(1.2-.5*pv)); c=mix((.97,.93,.86),(.95,.52,.66),ss(.25,1.02,pv)**1.2); c=mix(c,(.86,.28,.48),ss(.84,1.,pv)*.55); c=c*(1-.07*vein[...,None]*ss(.1,.5,pv)[...,None]); pic=np.clip(c,0,1)
    r=random.Random(sd); b0=set(C.objects); pm=mat('petal',.42,im=img('p',pic),trans=.38,spec=.35); cen=mat('cen',.5,(.62,.62,.10)); st=mat('st',.5,(.95,.70,.12))
    for w,(cnt,L,wd,o0,o1,ph0) in enumerate(((9,.47,.165,.10,1.42,0),(9,.45,.165,.06,1.16,.35),(8,.41,.15,.04,.90,.1),(7,.35,.13,.02,.62,.5),(5,.27,.10,.01,.36,.2))):
        op=o0+(o1-o0)*max(0,min(1,(o_*1.35-.07*w)))**1.15
        for i in range(cnt):
            a=ph0+i*math.tau/cnt+r.uniform(-.09,.09); t=op+r.uniform(-.07,.07)*(.3+o_); l=L*r.uniform(.93,1.05); base=.018+.010*(4-w)
            def f(u,v):
                s=(u-.5)*2; prof=math.sin(min(1,v*1.02)**.72*math.pi)**.75 if v<1 else 0; hw=wd*.5*(prof*.96+.05*(1-v)); cup=.42*(1-.45*o_); y=s*hw; bend=t*(.42+.75*v)-.18*v*v*o_*2; # the way out along the petal, bent
                n_=10; rr=base; z=0
                for q in range(int(v*n_)): b=t*(.55+.62*q/n_)-.34*(q/n_)**2*(.4+.6*o_)-(1-o_)*.55*(q/n_)**1.5; rr+=math.sin(b)*l/n_; z+=math.cos(b)*l/n_
                fr=v*n_-int(v*n_); b=t*(.55+.62*v)-.34*v*v*(.4+.6*o_)-(1-o_)*.55*v**1.5; rr+=math.sin(b)*l/n_*fr; z+=math.cos(b)*l/n_*fr; c2=cup*(s*s)*hw*1.5; rr-=c2*math.cos(b); z+=c2*math.sin(b); return (rr*math.cos(a)-y*math.sin(a),rr*math.sin(a)+y*math.cos(a),z+.02*(4-w))
            grid('p',10,20,f,pm)
    if o_>.25:
        put(ico('c',3,cen,lambda c:V((c.x,c.y,min(c.z,.35)))),T((0,0,.10))@Matrix.Diagonal((.050,.050,.10,1)))
        for i in range(11): q=0 if i==0 else .030; t=i*math.tau/10; put(ico('s',2,mat('sd',.5,(.35,.40,.06))),T((q*math.cos(t),q*math.sin(t),.136))@Matrix.Diagonal((.0055,.0055,.004,1)))
        for i in range(90): t=r.random()*math.tau; q=.058+.045*r.random()*o_; h=.10+.05*r.random(); put(ico('s',1,st),T((q*math.cos(t),q*math.sin(t),h))@R(t,4,'Z')@R(.5,4,'Y')@Matrix.Diagonal((.0045,.0045,.020,1)))

    for o in set(C.objects)-b0: o.matrix_world=M@o.matrix_world
    return set(C.objects)-b0

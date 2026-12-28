s=open('sky.frag').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a[:60],s.count(a)); s=s.replace(a,b)
i=s.index("float foot(float r){"); j=s.index("\n",i)
s=s[:i]+"float foot(float r){ return 1.42 + .05*r + .26*smoothstep(.74, .92, r) + .34*smoothstep(1.45, 1.66, r) + .42*smoothstep(2.20, 2.48, r) + .60*smoothstep(3.0, 3.4, r) + 1.9*smoothstep(3.7, 4.6, r); }"+s[j:]
r("D = 3.1, CB = 1.32","D = 4.1"); r("r > 6.5","r > 7."); r(".8/d.z",".95/d.z"); r("zmax = 5.5","zmax = 7.")
r("min(14.,","min(17.,")
open('sky.frag','w').write(s)

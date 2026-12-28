s=open('sky.frag').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a[:60],s.count(a)); s=s.replace(a,b)
i=s.index("float foot(float r){"); j=s.index("\n",i)
s=s[:i]+"float foot(float r){ return 1.10 + .06*r + .20*smoothstep(.50, .62, r) + .30*smoothstep(.98, 1.14, r) + .36*smoothstep(1.52, 1.74, r) + .46*smoothstep(2.10, 2.40, r) + 1.3*smoothstep(2.75, 3.5, r); }"+s[j:]
r("float zb = foot(r + big*.55) + big*.20;","float zb = foot(max(0., r + big*.42 + mid*.16)) + big*.16;")
r("zmax = 4.5","zmax = 5.5"); r("d.z > .001 ? zmin/d.z","d.z > .001 ? .8/d.z")
r("vec3(.62, .66, .60), vec3(.20, .29, .38), smoothstep(.0, .34, e)","vec3(.40, .47, .47), vec3(.10, .19, .30), smoothstep(.0, .42, e)")
r("vec3(.55, .40, .20)*exp","vec3(.62, .40, .17)*exp")
r("mix(vec3(.20, .245, .235), vec3(.085, .125, .165), smoothstep(0., 2.4, r))*1.0 + vec3(.012, .019, .028)","mix(vec3(.105, .135, .140), vec3(.040, .066, .096), smoothstep(.2, 2.2, r))*1.0 + vec3(.004, .008, .014)")
r("vec3(3.0, 2.25, 1.45)*1.0","vec3(3.0, 2.1, 1.28)*.62")
r("vec3(.30, .36, .38) : vec3(0.)","vec3(.16, .21, .24) : vec3(0.)")
r("vec3(.17, .225, .25), vec3(.30, .34, .33)","vec3(.075, .115, .15), vec3(.19, .225, .23)")
open('sky.frag','w').write(s)

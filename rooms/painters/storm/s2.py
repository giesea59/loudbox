s=open('sky.frag').read()
def r(a,b):
    global s
    assert s.count(a)==1,(a[:60],s.count(a)); s=s.replace(a,b)
r("vec3(-.62, -.74, .20)","vec3(-.90, -.36, .19)")
r("d += band*.13*smoothstep(3.6, .5, r);","d += band*.20*smoothstep(4.4, .5, r); float pl = n3(vec3(b.x*.35, b.y*.35, q.z*2.6 + r*.9), 3) - .5; d += pl*.17;")
r("d += f*.115 + g*.050 + h*.026;","d += f*.085 + g*.046 + h*.028;")
i=s.index("vec3 sky(vec3 d){"); j=s.index("\n",i)
s=s[:i]+"""vec3 sky(vec3 d){ float e = d.z, a = d.x/d.y; vec3 c = mix(vec3(.150, .205, .235), vec3(.030, .060, .098), smoothstep(.02, .50, e)); float w = n3(vec3(a*.28, e*1.5, .2), 0) - .5, w2 = n3(vec3(a*.7, e*4.2, .7), 3) - .5; c *= 1. + w*.75 + w2*.30;
  float gap = .085 + .035*w*2. + .012*w2*2. + .020*a; float g = smoothstep(gap + .035, gap - .045, e); vec3 lit = mix(vec3(.95, .58, .27), vec3(.62, .60, .50), smoothstep(.0, .09, e)); lit = mix(lit, vec3(.42, .50, .50), smoothstep(-.2, 1.1, a)); return mix(c, lit*.78, g); }"""+s[j:]
r("float str = n3(vec3(az*1.9, .1, uv.y*.05), 3)*.6 + n3(vec3(az*.7 + .04*uv.y, .6, uv.y*.03), 0)*.5;","float str = n3(vec3(az*.62 + .05*uv.y, .1, uv.y*.10), 3)*.22 + n3(vec3(az*.26 + .10*uv.y, .6, uv.y*.12), 0)*.85;")
r("mix(vec3(.105, .135, .140), vec3(.040, .066, .096), smoothstep(.2, 2.2, r))","mix(vec3(.060, .083, .092), vec3(.022, .038, .058), smoothstep(.2, 2.2, r))")
r("vec3(.075, .115, .15), vec3(.19, .225, .23)","vec3(.040, .066, .092), vec3(.105, .130, .140)")
r("vec3(.16, .21, .24) : vec3(0.)","vec3(.075, .105, .13) : vec3(0.)")
open('sky.frag','w').write(s)

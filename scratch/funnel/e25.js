module.exports = [
["q.r = .92 + .10 * Math.sin(q.b * .9);", "q.r = 1.08 + .42 * S.k.skirt + .10 * Math.sin(q.b * .9);"],
["bite = 1. + 1.5*smoothstep(34., 9., z);", "bite = 1. + .7*smoothstep(34., 9., z);"],
["float h = m.r*.45 + m.g*.35 + m.a*.3, h1_", "{ vec4 v = carried(A, 1., 1.6, 0.), u = carried(A, 2., 5., 0.); bite *= .20 + 1.15*smoothstep(.36, .64, v.g*.55 + u.r*.45); s.rgb *= 1. + (v.r*.6 + u.g*.4 - .5)*.9*own_*smoothstep(26., 8., z); }   /* (not everywhere alike: bands of torn threads, bands of smooth dust) */ float h = m.r*.45 + m.g*.35 + m.a*.3, h1_"],
["vec3 c = vec3(h1(vec2(f, sd*31.))*2.3 - .95, h1(vec2(f, sd*17. + 3.)) - .5, h1(vec2(f, sd*23. + 7.))*.8 - .35); sp = min(sp, length((pw_ - c)*vec3(1., .8, 1.1)) - .12 - .20*h1(vec2(f, 5.))); }", "vec3 c = vec3(f*.23 - .95 + .25*h1(vec2(f + 1.7, sd*31. + 2.)), ((j & 1) == 0 ? .33 : -.33) + .2*(h1(vec2(f + 4.1, sd*7. + 1.)) - .5), h1(vec2(f + 2.3, sd*23. + 7.))*.75 - .30); sp = min(sp, length((pw_ - c)*vec3(1., .7, 1.05)) - .17 - .15*h1(vec2(f + 6.1, 5.3))); }"],
];

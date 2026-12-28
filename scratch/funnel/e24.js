module.exports = [
// the small whirls: ropes of their own that wind round the foot, just outside the wall
["float wh = 0.; if (fc.w > .02 && z < fg.x*2.2)", "float wh = 0., col = 9.; if (fc.w > .02 && z < fg.x*2.2)"],
["float t = z*.045, cs = cos(t), sn = sin(t); vec2 c = q.xy - fa.xy; c = A.v - vec2(cs*c.x - sn*c.y, sn*c.x + cs*c.y); wh += exp(-dot(c, c)/(q.z*q.z*(.8 + z/q.w)))*smoothstep(q.w, q.w*.35, z); }", "float t = z*.022, cs = cos(t), sn = sin(t), f = z/q.w; if (f > 1.) continue; vec2 c = q.xy - fa.xy; c = A.v - vec2(cs*c.x - sn*c.y, sn*c.x + cs*c.y)*(1. - .16*f); float l = length(c), b = q.z*(.34 + .55*f + .5*exp(-z/(q.z*.35 + .5))); wh += .6*exp(-l*l/(q.z*q.z*(1. + 2.*f)))*smoothstep(1., .35, f); col = min(col, (l - b*(.72 + .75*n.g + .5*(n.r - .5)))/A.R + .9*smoothstep(.55, 1., f)); }"],
["  return A.x - 1. - A.sk*(.55 + .9*n.r) - wh*.50 -", "  float s = A.x - 1. - A.sk*(.55 + .9*n.r) - wh*.50 -"],
["((n.r - .5)*1.55 + (n.g - .5)*.55)*fk.x*(.55 + .6*A.foot); }\nfloat thick", "((n.r - .5)*1.55 + (n.g - .5)*.55)*fk.x*(.55 + .6*A.foot); float k = max(.10 - abs(s - col), 0.)*10.; return min(s, col) - k*k*.025; }\nfloat thick"],
// the wide look: only what is nearer than the storm may forbid it
["e = max(e, abs(texture(volz, q).z - g.a)/max(g.a, .1)); }", "float Z = (z/max(own_, 1e-4)*step(1e-3, own_) + 6e4*step(own_, 1e-3))*1.15 + fg.x*.6; e = max(e, abs(min(texture(volz, q).z, Z) - min(g.a, Z))/max(min(g.a, Z), .1)); }"],
// wires up to four dots thick, bright ones too
["min(farAt(Q + e, d), farAt(Q - e, d))), f = min(farAt(Q + e*3., d), farAt(Q - e*3., d));", "min(farAt(Q + e*2., d), farAt(Q - e*2., d))), f = min(farAt(Q + e*5., d), farAt(Q - e*5., d));"],
["(textureLod(farl, Q + e*3., 0.).rgb + textureLod(farl, Q - e*3., 0.).rgb)*.5; vec3 r = clamp(c0/max(m, vec3(.002)), .12, 1.);", "(textureLod(farl, Q + e*5., 0.).rgb + textureLod(farl, Q - e*5., 0.).rgb)*.5; vec3 r = clamp(c0/max(m, vec3(.002)), .12, 1.6);"],
["vec2 e = vec2(0., 3./float(textureSize(farl, 0).y)); c0 =", "vec2 e = vec2(0., 5./float(textureSize(farl, 0).y)); c0 ="],
// close by: the threads stand between the eye and the wall, finer ones come in, and all of it has more bite
["float a_ = dot(d.xy, d.xy), t = z, limb = 0.;", "float a_ = dot(d.xy, d.xy), t = z, limb = 0., re = length(fromMid(vec3(cam.xy, clamp(cam.z, 0., fg.w))))*.86, bite = 1. + 1.5*smoothstep(34., 9., z);"],
["float R = A.R*(1.04 + A.sk*.8), b = dot(A.v, d.xy)", "float R = min(A.R*(1.04 + A.sk*.8), max(re, A.R*.8)), b = dot(A.v, d.xy)"],
["n = carried(B, 6., 5., max(l, 0.));", "n = carried(B, 6., 5., max(l, 0.)); if (l < -.6) { float f = smoothstep(-.6, -2.4, l)*.85; m += (carried(A, 23., 4., max(l + 1.94, 0.)) - .5)*f; n += (carried(B, 23., 4., max(l + 1.94, 0.)) - .5)*f; }"],
["f = 1. + ((h - .55)*.40 + (h - h1_)*.75)*k,", "f = 1. + ((h - .55)*.40 + (h - h1_)*.75)*k*bite,"],
// leaves that end in rags
["q = p*vec3(17., 23., 23.) + float(i)*3.7, g = floor(q); q = fract(q) - .5; float h = h1(g.xy + g.z*7.31 + k_.y*9.); if (h < .52 || dot(q, q) > .30) continue;", "q = p*vec3(15., 21., 21.) + float(i)*3.7, g = floor(q); q = fract(q) - .5; float h = h1(g.xy + g.z*7.31 + k_.y*9.), ed = dot(a + b*t, a + b*t); if (h < .34 + .56*ed*ed || dot(q, q) > .32) continue;"],
["for (int i = 0; i < 3; i++) { float t = (-B + D*(float(i) - 1.)*(i == 1 ? 0. : 1.))/A;", "for (int i = 0; i < 7; i++) { float t = (-B + D*(float(i)/3. - 1.)*.97)/A;"],
// a cow's coat: blots, each its own
["float sp = sin(bu.x*4.1 + sd*20.) + sin(bu.z*5.3 + bu.x*1.7 + sd*33.) + sin(bu.y*4.6 + bu.x*2.9 + sd*11.);", "float sp = .5; vec3 pw_ = bu + .06*vec3(sin(bu.z*17. + sd*9.), sin(bu.x*13.), sin(bu.x*19. + bu.y*11.)); for (int j = 0; j < 9; j++) { float f = float(j); vec3 c = vec3(h1(vec2(f, sd*31.))*2.3 - .95, h1(vec2(f, sd*17. + 3.)) - .5, h1(vec2(f, sd*23. + 7.))*.8 - .35); sp = min(sp, length((pw_ - c)*vec3(1., .8, 1.1)) - .12 - .20*h1(vec2(f, 5.))); }"],
["smoothstep(-.10, .06, sp + (bu.z < -.45 ? 1.5 : 0.))", "smoothstep(-.012, .012, bu.x > 1.0 && abs(bu.y) > .035 ? -1. : bu.z < -.45 ? 1. : sp)"],
];

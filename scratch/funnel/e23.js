module.exports = [
["vec4 laidOver(vec2 Q, vec4 g){ vec3 d = rayAt(Q); g.a = farAt(Q, d); vec2 sz", `vec4 laidOver(vec2 Q, vec4 g, inout vec3 c0){ vec3 d = rayAt(Q); g.a = farAt(Q, d);
  // a wire is thinner than a dot: before the storm it would fall into dashes. So the storm is laid behind it, and what the wire takes from the light of the land there it takes from the storm too
  float wire = 1e9; vec3 dim = vec3(1.); if (fine > .5) { vec2 e = vec2(0., 1./float(textureSize(farl, 0).y)); float n = min(g.a, min(farAt(Q + e, d), farAt(Q - e, d))), f = min(farAt(Q + e*3., d), farAt(Q - e*3., d)); if (n < f*.8 && n < 400.) { vec3 m = (textureLod(farl, Q + e*3., 0.).rgb + textureLod(farl, Q - e*3., 0.).rgb)*.5; vec3 r = clamp(c0/max(m, vec3(.002)), .12, 1.); wire = n; dim = r; g.a = f; } }
  vec2 sz`],
["for (int k = 0; k < 4; k++) { vec2 q = vec2(k & 1, k >> 1); ivec2 c = ivec2(clamp(i + q, vec2(0.), sz - 1.)); vec3 y", "for (int k = 0; k < 4; k++) { vec2 q = vec2(k & 1, k >> 1); ivec2 c = ivec2(clamp(i + q, vec2(0.), sz - 1.)); vec3 y"],
["s /= w; if (s.a > .004) {", "s /= w; if (quick < .5 && s.a > .004) {"],
["own_ = clamp(own_/w/max(s.a, .001), 0., 1.);", "own_ = clamp(own_/w/max(s.a, .001), 0., 1.); if (wire < 1e8 && s.a > .02 && wire < z) { vec2 e = vec2(0., 3./float(textureSize(farl, 0).y)); c0 = (textureLod(farl, Q + e, 0.).rgb + textureLod(farl, Q - e, 0.).rgb)*.5*dim; s.rgb *= dim; }"],
["'vec4 s = laidOver(Q, g);\\n'", "'vec4 s = laidOver(Q, g, c);\\n'"],
// how many looks while the shutter is open
["fn: [Math.round(Lv.chips[0] * s.up), Math.round(Lv.chips[1] * blow), more.shutter ?? .010, 1]", "fn: [Math.round(Lv.chips[0] * s.up), Math.round(Lv.chips[1] * blow), more.shutter ?? .010, Lv.quick ? 4 : 8]"],
["how long the shutter is open, how much there is", "how long the shutter is open, how often a thing is looked at meanwhile"],
["int k = int(k_.x + .5); const int N = 8;\n", "int k = int(k_.x + .5), N = k == 5 ? 4 : int(fn.w);\n"],
// a cow: one smooth body, the legs kicking
["void body(vec3 o_, vec3 r){", `float cap(vec3 p, vec3 a, vec3 b, float r, float s){ vec3 q = p - a, e = b - a; float h = clamp(dot(q, e)/dot(e, e), 0., 1.); return length(q - e*h) - mix(r, s, h); } float melt(float a, float b, float k){ float h = max(k - abs(a - b), 0.)/k; return min(a, b) - h*h*k*.25; }
float cow(vec3 p){ vec3 q = vec3(p.x, abs(p.y), p.z); float w = (p.y > 0. ? 0. : 2.1) + time*3.4, d = cap(vec3(p.x, p.y*1.12, p.z), vec3(-.62, 0., .04), vec3(.50, 0., .02), .375, .345); d = melt(d, cap(p, vec3(-.22, 0., -.12), vec3(.25, 0., -.12), .34, .31), .22); d = melt(d, cap(q, vec3(-.70, .12, .16), vec3(-.60, .13, -.20), .19, .17), .14); d = melt(d, cap(q, vec3(.50, .12, .12), vec3(.52, .14, -.22), .19, .15), .14); d = melt(d, cap(p, vec3(.60, 0., .12), vec3(1.02, 0., .32), .225, .135), .16); d = melt(d, cap(p, vec3(1.05, 0., .35), vec3(1.40, 0., .08), .125, .082), .07); d = melt(d, cap(q, vec3(1.03, .09, .43), vec3(.99, .27, .40), .045, .028), .03);
  for (int i = 0; i < 2; i++) { float x = i == 0 ? .52 : -.62, s = sin(w + float(i)*1.7), t = sin(w*1.3 + float(i)*2.6 + 1.); vec3 k = vec3(x + .20*s + (i == 0 ? .05 : -.06), .16, -.64), f = k + vec3((i == 0 ? -.14 : -.10) + .20*t, 0., -.34); d = melt(d, cap(q, vec3(x, .15, -.25), k, .115, .058), .07); d = min(d, cap(q, k, f, .054, .042)); d = min(d, cap(q, f, f + vec3(.05, 0., -.05), .055, .052)); }
  vec3 e = vec3(-1.16, .12*sin(time*5.), -.14); d = min(d, cap(p, vec3(-.96, 0., .26), e, .028, .018)); return min(d, cap(p, e, e + vec3(-.05, .03, -.16), .045, .030)); }
void kine(vec3 ro, vec3 rd){ vec3 c = ro - vec3(.12, 0., -.2); float b = dot(c, rd), D = b*b - dot(c, c) + 1.62*1.62; if (D < 0.) return; float t = max(-b - sqrt(D), .05), e = -b + sqrt(D); for (int i = 0; i < 30; i++) { float d = cow(ro + rd*t); if (d < .008) { if (t > bt) return; vec3 p = ro + rd*t; vec2 h = vec2(1., -1.)*.012; bt = t; bu = p; bn = normalize(h.xyy*cow(p + h.xyy) + h.yyx*cow(p + h.yyx) + h.yxy*cow(p + h.yxy) + h.xxx*cow(p + h.xxx)); return; } t += d*.92; if (t > e) return; } }
/* a bunch of leaves: a cloud cut into leaves, one sees through it */
void bunch(vec3 ro, vec3 rd, vec3 c, vec3 r){ vec3 a = (ro - c)/r, b = rd/r; float A = dot(b, b), B = dot(a, b), D = B*B - A*(dot(a, a) - 1.); if (D < 0.) return; D = sqrt(D); for (int i = 0; i < 3; i++) { float t = (-B + D*(float(i) - 1.)*(i == 1 ? 0. : 1.))/A; if (t < .05 || t > bt) continue; vec3 p = ro + rd*t, q = p*vec3(17., 23., 23.) + float(i)*3.7, g = floor(q); q = fract(q) - .5; float h = h1(g.xy + g.z*7.31 + k_.y*9.); if (h < .52 || dot(q, q) > .30) continue; bt = t; bn = normalize(vec3(h - .75, fract(h*7.) - .5, fract(h*31.) - .4)); bu = vec3(h, 0., 2.); return; } }
void body(vec3 o_, vec3 r){`],
["egg(q1, r1, vec3(l*1.75, 0., .02), vec3(l*.42, .10 + .08*h1(vec2(f, 9.)), .05), 2.); } }", "bunch(q1, r1, vec3(l*1.55, 0., .02), vec3(l*.75, .20 + .14*h1(vec2(f, 9.)), .15)); } }"],
["al = vec3(.075, .095, .030)*(.6 + .8*h1(floor(bu.xy*30.)));", "al = mix(vec3(.034, .046, .015), vec3(.13, .15, .062), fract(bu.x*13.)*fract(bu.x*13.));"],
["{ float sp = textureLod(nz, bu.xy*.055 + sd, 1.).r; al = bu.z > 8.5 ? vec3(.055, .045, .040) : mix(vec3(.030, .026, .024), vec3(.66, .62, .56), smoothstep(.50, .54, sp + (bu.z > 7.5 ? .06 : 0.))); }", "{ float sp = sin(bu.x*4.1 + sd*20.) + sin(bu.z*5.3 + bu.x*1.7 + sd*33.) + sin(bu.y*4.6 + bu.x*2.9 + sd*11.); al = mix(vec3(.026, .022, .020), vec3(.46, .42, .365), smoothstep(-.10, .06, sp + (bu.z < -.45 ? 1.5 : 0.)))*(.78 + .22*smoothstep(-.5, .2, bu.z)); if (bu.x > 1.36) al = vec3(.30, .17, .14); if (bu.z < -.96) al = vec3(.05, .042, .036); }"],
// tin: dull, its rust in runs along the ribs and not in blots
["al = mix(tin*(.75 + .5*q.r), vec3(.17, .075, .036), smoothstep(k == 4 ? .42 : .50, .66, q.g + (q.r - .5)*.5)*.85);", "float ru = textureLod(nz, bu.xy*vec2(.09, 1.1) + sd*3., 1.).r*.6 + textureLod(nz, bu.xy*vec2(.45, 1.7) + sd*5., 0.).a*.4; al = mix(tin*(.62 + .5*q.r), vec3(.135, .068, .038)*(.7 + .6*q.g), smoothstep(k == 4 ? .40 : .46, .74, ru)*.8);"],
["vec3 tin = sd < .55 ? vec3(.40, .42, .44) : sd < .8 ? vec3(.30, .07, .045) : vec3(.12, .22, .17);", "vec3 tin = sd < .62 ? vec3(.27, .28, .29) : sd < .85 ? vec3(.17, .055, .040) : vec3(.085, .135, .105);"],
["vec3 pa = sd < .25 ? vec3(.30, .050, .034) : sd < .45 ? vec3(.58, .56, .52) : al;", "vec3 pa = sd < .25 ? vec3(.165, .042, .032) : sd < .40 ? vec3(.40, .385, .355) : al;"],
// chips: smaller, narrower, pointed
["size = (.035 + .30*pow(h.z, 9.))", "size = (.030 + .20*pow(h.z, 9.))"],
["wd = size*(b.x < .7 ? .20 : .62)*", "wd = size*(b.x < .7 ? .20 : .40)*"],
["vec2 p = abs(q_); p.y /= max(1. - .82*p.x*p.x*p.x, .05);", "vec2 p = abs(q_); p.y /= max((1. - p.x*p.x)*(1. + .45*q_.x), .04);"],
];

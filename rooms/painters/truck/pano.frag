// the storm: a turning thunderhead with its foot over the plain, seen from the road. fragment (x right, y down from the top)
uniform float mode, steps_, front;   // 0 daylight, 1 2 3 lightning inside the cloud
uniform float D; const float FO = 1.0, HOR = .66; const vec3 SUN = normalize(vec3(-.90, -.36, .19));
float n3(vec3 p, int c){ return textureLod(nz, p, 0.)[c]; }
float hash(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233)))*43758.5453); }
// the under side of the cloud: how high it hangs, by the distance from the middle
float foot(float r){ return 1.42 + .05*r + .26*smoothstep(.74, .92, r) + .34*smoothstep(1.45, 1.66, r) + .42*smoothstep(2.20, 2.48, r) + .60*smoothstep(3.0, 3.4, r) + 1.9*smoothstep(3.7, 4.6, r); }
float dens(vec3 p, bool fine){
  vec3 q = p - vec3(0., D, 0.); float r = length(q.xy), a = atan(q.y, q.x), tw = 1.35*log(r + .16) ; float c = cos(tw), s = sin(tw); vec3 t = vec3(mat2(c, -s, s, c)*q.xy, q.z);
  float big = n3(vec3(t.xy*.16, q.z*.22) + .31, 0) - .5, mid = n3(vec3(t.xy*.42, q.z*.62) + .13, 1) - .5; float zb = foot(max(0., r + big*.42 + mid*.16)) + big*.16;
  float d = q.z - zb + mid*.20; if (d < -.22) return 0.;
  // bands that run round the storm: drawn out along the turn
  vec3 b = vec3(cos(a - tw*.0 + 1.1*log(r + .2))*.9, sin(a + 1.1*log(r + .2))*.9, 0.)*.55 + vec3(0., 0., r*1.5); float band = n3(vec3(b.xy, r*.85 + q.z*1.1), 3) - .5; d += band*.20*smoothstep(4.4, .5, r); float pl = n3(vec3(b.x*.35, b.y*.35, q.z*2.6 + r*.9), 3) - .5; d += pl*.17;
  if (fine) { float f = n3(t*vec3(1.35, 1.35, 1.7) + .5, 2) - .5, g = n3(t*3.4, 1) - .5, h = n3(t*7.7, 2) - .5; d += f*.085 + g*.046 + h*.028; }
  return clamp(d*9., 0., 1.);
}
float shade(vec3 p, vec3 l, float len){ float s = 0., t = len*.04; for (int i = 0; i < 9; i++) { float dt = len*(.05 + .035*float(i)); s += dens(p + l*(t + dt*.5), i < 4)*dt; t += dt; } return s; }
vec3 sky(vec3 d){ float e = d.z/max(length(d.xy), .02), th = atan(d.x, d.y); vec2 cy = vec2(sin(th), cos(th)); e = min(e, 6.); float el = atan(e); vec3 c = mix(vec3(.150, .205, .235), vec3(.030, .060, .098), smoothstep(.02, .50, el)); float w = n3(vec3(cy*.30, el*1.5 + .2), 0) - .5, w2 = n3(vec3(cy*.75, el*4.2 + .7), 3) - .5; c *= 1. + w*.75 + w2*.30;
  float open_ = smoothstep(-.3, 1.4, -th)*smoothstep(-3.6, -1.8, -abs(th + 1.5) - 1.); float gap = .085 + .035*w*2. + .012*w2*2. + .10*open_; float g = smoothstep(gap + .035, gap - .045, el); vec3 lit = mix(vec3(1.05, .47, .17), vec3(.60, .47, .36), smoothstep(.0, .12, el)); lit = mix(lit, vec3(.42, .50, .50), smoothstep(.72, .12, .5 + .5*cos(th + 1.15))); lit *= mix(1., .72, smoothstep(1.4, 2.8, abs(th))); lit *= vec3(1., .90, .80); return mix(c, lit*.66, g); }
void main(){
  vec2 px = vec2(gl_FragCoord.x, gl_FragCoord.y) + at, q = px/res; vec3 d; vec2 uv;
  if (front > .5) { uv = vec2(q.x*3.1 - 1.55, q.y*.75 - .06); d = normalize(vec3(uv.x/FO, 1., max((HOR - uv.y)/FO, -.02))); } else { float th = (q.x*2. - 1.)*3.14159265, el = (1. - q.y)*1.62 - .05; d = vec3(sin(th)*cos(el), cos(th)*cos(el), max(sin(el), -.02)); d = normalize(d); }
  uv = vec2(atan(d.x, d.y), .66 - atan(d.z, length(d.xy))); vec3 O = vec3(0., 0., .004);
  vec3 bg = sky(d), L = vec3(0.); float T = 1., K = 26.; float zmin = .72, zmax = 7.; float t0 = d.z > .001 ? .95/d.z : 1e3, t1 = min(17., d.z > .001 ? zmax/d.z : 14.); t0 = max(t0, .05); int N = int(steps_);
  float t = t0 + (hash(px) )*.02; float dep = 0.;
  vec3 SC = vec3(3.0, 2.1, 1.28)*.62;
  for (int i = 0; i < N && t < t1 && T > .008; i++) { vec3 p = O + d*t; float r = length(p.xy - vec2(0., D)); float dt = max(.012, .0075*t); float e = foot(r) - p.z; if (e > .35) dt = max(dt, min(.25, (e - .3)*.7/max(d.z, .15)));
    float s = r > 7. ? 0. : dens(p, true); if (s > .004) { float k = s*K*dt, a = 1. - exp(-k); vec3 c;
      if (mode < .5) { float od = shade(p, SUN, 1.5)*K; float mu = dot(d, SUN); float ph = .30 + .34*pow(.5 + .5*mu, 3.); float lit = exp(-od*.9)*.62 + exp(-od*.24)*.26 + exp(-od*.06)*.075; float up = clamp((p.z - .7)/2.4, 0., 1.);
        float ao = shade(p, vec3(0., -.35, -.94), .55)*K; float g = exp(-ao*.55)*.7 + exp(-ao*.12)*.3;   // light from the plain and the bright gap under the cloud
        c = SC*lit*ph*1.25 + g*mix(vec3(.060, .083, .092), vec3(.022, .038, .058), smoothstep(.2, 2.2, r))*1.0 + vec3(.004, .008, .014); }
      else { vec3 S = mode < 1.5 ? vec3(-1.15, D - .55, 1.95) : mode < 2.5 ? vec3(1.35, D + .1, 2.05) : vec3(.10, D + 1.2, 1.55); vec3 v = S - p; float l = length(v); float od = 0.; for (int j = 0; j < 7; j++) od += dens(p + v*(float(j) + .5)/7., j < 3)*l/7.; od *= K; c = vec3(.72, .80, 1.)*(exp(-od*.35)*.5 + exp(-od*.09)*.35 + exp(-od*.025)*.15)/(.05 + l*l)*.55; }
      L += T*a*c; dep += T*a*t; T *= 1. - a; }
    t += dt; }
  // the air between: rain and haze
  float dist = dep + T*14.; vec3 hz = mode < .5 ? vec3(.075, .105, .13) : vec3(0.); float haze = 1. - exp(-(dep/(max(1. - T, .001)))*.055); L = mix(L, hz*(1. - T), haze); if (mode > .5) bg = vec3(0.);
  // curtains of rain, far off on the right and the left
  float az = clamp(uv.x, -1.4, 1.4); if (abs(uv.x) > 1.4) az *= smoothstep(3.1, 1.5, abs(uv.x)); float rain = smoothstep(.34, 1.0, az)*.90 + smoothstep(-.62, -1.25, az)*.55; float str = n3(vec3(az*.62 + .05*uv.y, .1, uv.y*.10), 3)*.22 + n3(vec3(az*.26 + .10*uv.y, .6, uv.y*.12), 0)*.85; float rk = clamp(rain*(.45 + .9*str), 0., .95); vec3 rc = mode < .5 ? mix(vec3(.040, .066, .092), vec3(.105, .130, .140), smoothstep(.40, .66, uv.y)) : vec3(0.);
  bg = mix(bg, rc, rk); o = vec4(L + T*bg, T);
}

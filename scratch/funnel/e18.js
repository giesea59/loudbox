module.exports = [
["o2 = vec4(zt/zw*al, 0., 0., 0.);", "o2 = vec4(zt, zw, 0., 0.);   // how far the funnel itself stands, times how much of it one sees; that much"],
["z = tex2(vw, vh, gl.R16F, true);", "z = tex2(vw, vh, gl.RG16F, true);"],
["float w = 0., z = 0.;", "float w = 0., z = 0., own_ = 0.;"],
["z += texture(volz, q).r; za += texture(vol, q).a; } z /= max(za, .001); }", "vec2 y = texture(volz, q).rg; z += y.r; za += y.g; } z /= max(za, .001); own_ = clamp(za*.25/max(s.a, .001), 0., 1.); }"],
["if (fine > .5 && s.a > .02 && z < 900.) { float a_ = dot(d.xy, d.xy), t = z;", "if (fine > .5 && s.a > .02 && own_ > .02 && z < 900.) { float a_ = dot(d.xy, d.xy), t = z, limb = 0.;"],
["t = max(t + (-b - sqrt(max(D, 0.)))/a_, .5); }", "limb = D/(R*R*a_); t = max(t + (-b - sqrt(max(D, 0.)))/a_, .5); }"],
["k = smoothstep(5., 0., l), f = 1. + ((h - .55)*.55 + (h - h1_)*1.1)*k,", "k = smoothstep(5., 0., l)*own_*smoothstep(.02, .55, limb), f = 1. + ((h - .55)*.40 + (h - h1_)*.75)*k,"],
["cc += al*vec3(.62, .74, 1.)*((fl.x + fl.y + fl.z)*.30*smoothstep(0., 1., p.z/fg.w + .25) + fl.w*.55);", "{ vec3 e1 = p - vec3(fb.zw + vec2(-34., 20.), fg.w*.86), e2 = p - vec3(fb.xy + vec2(18., -8.), fg.w*.60), e3 = p - vec3(axis(fg.w*.33) + vec2(-6., 9.), fg.w*.33); cc += al*vec3(.62, .74, 1.)*(fl.x*3.4*exp(-length(e1)/52.) + fl.y*3.*exp(-length(e2)/34.) + fl.z*2.6*exp(-length(e3)/26.) + (fl.x + fl.y + fl.z)*.05 + fl.w*(.30*max(dot(n, normalize(vec3(bolt.xy - p.xy, 30.))), 0.) + .06)); }   /* lightning inside it: from three places, brightest where it is near */"],
["uniform sampler2D land; uniform vec4 fq;", "uniform sampler2D land; uniform vec4 fq, bolt;"],
["use(P.fnMarch, { ...U, land,", "use(P.fnMarch, { ...U, bolt: more.bolt || [0, 0, 0, 9], land,"],
];

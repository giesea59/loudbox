// Embers on a phone: the full fire is too much for a phone's graphics, so the bed is a still of it (phone-scenes/embers-bed.jpg,
// made from the full scene by build/emstill.js) brought to life: the hot cracks breathe coal by coal and flare on the kicks,
// the air over the bed shimmers, the view drifts slowly, and the same rising sparks as the full scene float up in front
void main(){
  vec2 uv = gl_FragCoord.xy/R; float asp = R.x/R.y, k = exp(-kickT*2.2), dk = drop*exp(-dropT*1.2);
  stoke = .22*bass + .3*k + .4*drop;
  vec2 q = V.xy + (vec2(uv.x, 1. - uv.y) - .5)*V.zw;                                            // where in the still this pixel is (0 to 1, down)
  float air = smoothstep(.45, .1, q.y);                                                         // the air over the bed: the top of the picture
  float sh = noise(vec2(q.x*26., q.y*18. + T*1.5)) + .5*noise(vec2(q.x*60., q.y*40. + T*2.6)) - .75;
  q += vec2(sh, sh*.5)*(.0012 + .0035*air + .006*dk)/max(V.zw.x, .01)*V.zw.x;                    // heat over a fire is never still
  vec3 c = texture(img, vec2(q.x, 1. - q.y)).rgb;
  float mx = max(c.r, max(c.g, c.b)), sat = mx - min(c.r, min(c.g, c.b));
  float hot = smoothstep(.18, .5, sat)*smoothstep(.2, .7, mx);                                  // the cracks and the glowing gaps: bright and orange
  float br = noise(vec2(q.x*9., q.y*20.) + vec2(T*.07, -T*.05)), br2 = noise(vec2(q.x*23., q.y*47.) - T*.13);   // coal by coal, the heat comes and goes
  c *= 1. + hot*(.32*(br - .45) + .14*(br2 - .5) + .55*k + .45*dk + .2*bass);
  c += hot*hot*vec3(1., .55, .2)*(.1*k + .12*dk);                                               // a hard kick lifts the brightest cracks toward yellow
  c *= .9 + .22*level + .06*k;
  // the sparks: the full scene's three nearer layers
  vec2 sq = uv*vec2(asp, 1.); float rise = smoothstep(1.15, .25, uv.y);
  vec3 s = sparks(sq, 17., 1.1, 2., .042, 0.) + sparks(sq, 5.5, 2., 4., .026, 0.)*1.3 + sparks(sq, 2.7, 2.9, 5., .11, 1.);
  s *= rise*(.55 + .4*level + .7*k);
  vec3 col = c + (1. - exp(-s*1.3))*.85;                                                        // the sparks roll off instead of burning out white
  col = mix(col, vec3(1.) - (vec3(1.) - col)*.5, light*.5);
  col += (hash(gl_FragCoord.xy + T) - .5)*.02;
  O = vec4(col, 1.);
}

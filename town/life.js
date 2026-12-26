/* life.js: what moves by itself in the land of the town menu (the water, the clouds, the stars and the lamps are in draw.js). THIS IS THE PLACE FOR EVERYTHING ELSE THAT MOVES.

   One entry for each moving thing: { id, view, layer, make(kit) }. `layer` says when it is drawn: 0 with the land itself, 1, 2, 3 with the first, second, third silhouette of that view; it
   stands before everything of its own layer and behind everything nearer. make() may be async and gives back { draw(c, off), free() }. It is made when its view is read and given back with it.
     c    the camera and the moment: c.t seconds, c.dt, c.beat { bass, kick, level, … } or null, c.night 0..1, c.pale 0..1, c.calm (nothing moves by itself then), c.u, c.v, c.z, c.T, c.w, c.h, c.dpr
     off  where this view begins, seen from the camera (hand it on)
   How a thing gets out of the picture: lab/town/cuts.cjs (1-town: 1-town.mk.cjs), pieces: { name: { poly: [[x, y], …] } }, then takeall.sh. It is cut out into town/<view>-<name>.webp and
   what was behind it is filled in; "keep": true leaves it in the picture as well. A picture made elsewhere is just put into town/ as <view>-<name>.webp (see-through, not multiplied).
   kit: load(name) reads such a piece, J.pieces[name] is its place [x, y, w, h], near(x, y, layer) how near that spot is, drop(t) gives a piece back;
     put(c, off, t, at, { x, y, turn, size, pivot: [x, y], near, lamp 0..1, id 0..1, light, alpha }) draws it: in the light of the hour, lit up with its place, moved by x and y pixels;
     gl, prog(vertex, fragment), HEAD, SHARED (finish(), nz(), litAt(), grain()) are there for shaders of its own (a beam of light, smoke). Leave blending as put() does: colors already
     multiplied by their alpha (and by D.w), gl.ONE and gl.ONE_MINUS_SRC_ALPHA. Take nothing from texture units 6, 7 and 8 */
window.TOWN_LIFE = [
  { id: 'airship', view: '1-town', layer: 1, async make(kit) {   // moored at its nose: the wind turns it a little round the mast
    const t = await kit.load('airship'), at = kit.J.pieces.airship, n = kit.near(1990, 455, 1);
    return { draw(c, off) { const s = c.calm ? 0 : 1, a = c.t * .23, b = c.t * .41 + 1.3; kit.put(c, off, t, at, { near: n, pivot: [1990, 452], turn: s * (Math.sin(a) * .016 + Math.sin(b) * .007), y: s * Math.sin(a * 1.3 + .6) * .7, lamp: .8, id: .3 }); }, free() { kit.drop(t); } };
  } },
  { id: 'starship', view: '2a-sports', layer: 0, async make(kit) {   // it lies in the evening sky over the sports park and drifts so slowly that you only see it when you look away and back
    const t = await kit.load('starship');
    return { draw(c, off) { const s = c.calm ? 0 : 1; kit.put(c, off, t, [1030, 208, 300, 84], { near: 0, x: s * Math.sin(c.t * .031) * 11, y: s * Math.sin(c.t * .083) * 2.2, turn: s * Math.sin(c.t * .057 + 1) * .006, lamp: .9, id: .62 }); }, free() { kit.drop(t); } };
  } },
];

/* life.js: what moves by itself in the land of the town menu (the water, the clouds, the stars and the lamps are in draw.js).

   One entry for each moving thing: { id, view, layer, make(kit) }. `layer` says when it is drawn: 0 with the far land, 1 with the hills, 2 with the city, 3 with the front; it stands before
   everything of its own layer and behind everything nearer. make() may be async and gives back { draw(c, off), free() }:
     c    the camera and the moment: c.t seconds, c.dt, c.beat { bass, kick, level, … }, c.night 0..1, c.pale 0..1, c.calm (nothing moves by itself then), c.u, c.v, c.z, c.T, c.w, c.h, c.dpr
     off  where this view begins, seen from the camera (hand it on)
   How a thing gets out of the picture: lab/town/<view>.json, "pieces": { name: { poly } } . take.py cuts it out into town/<view>-<name>.webp and fills in what was behind it.
   kit: load(name) reads such a piece, J.pieces[name] is its place [x, y, w, h], near(x, y, layer) how near that spot is, drop(t) gives a piece back;
     put(c, off, t, at, { x, y, turn, size, pivot: [x, y], near, lamp 0..1, id 0..1, light, alpha }) draws it: in the light of the hour, lit up with its place, moved by x and y pixels;
     gl, prog(vertex, fragment), HEAD, SHARED (finish(), nz(), litAt(), grain()) are there for shaders of its own (a beam of light, smoke). Leave blending as put() does: colors already
     multiplied by their alpha, gl.ONE and gl.ONE_MINUS_SRC_ALPHA. */
window.TOWN_LIFE = [
  { id: 'airship', view: '1-town', layer: 1, async make(kit) {   // moored at its nose: the wind turns it a little round the mast
    const t = await kit.load('airship'), at = kit.J.pieces.airship, n = kit.near(1990, 455, 1);
    return { draw(c, off) { const s = c.calm ? 0 : 1, a = c.t * .23, b = c.t * .41 + 1.3; kit.put(c, off, t, at, { near: n, pivot: [1990, 452], turn: s * (Math.sin(a) * .016 + Math.sin(b) * .007), y: s * Math.sin(a * 1.3 + .6) * .7, lamp: .8, id: .3 }); }, free() { kit.drop(t); } };
  } },
];

'use strict';
/* The claw machine in a night arcade, for the Games tab. games/claw-base.jpg is the rendered arcade, -glow.jpg its lights alone, -near.jpg
   the pit behind the glass close up and sharp, -refl.jpg only what the glass reflects (laid over the live plush, so they sit behind it),
   -mask.jpg where the colors you pick go. Steer the claw over the heap (its shadow on the plush shows where it will come down), press
   Drop: it falls, closes, lifts and swings back to the chute on its cable, and the grip is never certain. A prize dropped down the chute
   is yours and goes on your shelf. On a drop in the song the claw turns gold for a moment: drop then, and it grips much harder.
   Five machines, picked in the menu (saved on this phone; a friend at a party plays the host's): the plush in a night arcade, and,
   as games/claw-<theme>-base.jpg and so on, loaded only once picked, toys in a chrome diner, sea creatures in an aquarium, friendly
   monsters at a spooky carnival, aliens and robots on a space station, each with its own prizes and a twist (THEMES). The first
   try on a phone shows what to do on the machine itself.
   Five tries each: alone, against the computer, two people taking turns on this phone, or a friend at the party on theirs.
   Needs games/parlor.js. x right, y away from you, z up; meters, as in loudbox-2/games3d/claw.py. The heap is worked out in fixed
   steps from a seed, so two phones that start from the same heap and the same drop see the same thing. */
const Claw = (() => {
const { clamp, mix, ease, pose, qMul, qTurn, qAxis, qRot, globe, lathe, crate, join, table, room } = Parlor;
const CAM = { eye: [0, -1.45, 1.55], at: [0, .4, 1.2], up: [0, 0, 1], tx: .95, ty: .95 }, NEAR = [.30512, .24176, .38976, .38394];
const XW = .43, Y0 = .03, Y1 = .77, ZF = .95, XC = -.21, YC = .25, ZC = 1.11, ZG = 1.80, HX = (-XW + XC) / 2, HY = (Y0 + YC) / 2;
const L0 = .16, TIP = .112, STEP = 1 / 240, GZ = 9.8, CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
let TRIES = 5;
/* the challenge, for everyone at the machine: how hard the claw grips (grip), how much the cable swings it (sway) and how quickly
   that dies down (damp), how readily a swinging prize slips (slip), seconds to steer (time), how many prizes are in the pit (n) */
const CHL = [{ grip: 1.3, sway: .55, damp: 2.6, slip: .6, time: 30, n: 30, ring: 1 }, { grip: 1, sway: 1, damp: 1.3, slip: 1, time: 25, n: 30, ring: 0 }, { grip: .8, sway: 1.5, damp: .7, slip: 1.3, time: 20, n: 32, ring: 0 }, { grip: .8, sway: 1.5, damp: .7, slip: 1.3, time: 12, n: 40, ring: 0 }];
/* the machines, each in a room of its own with its own prizes (loudbox-2/games3d/clawrooms.py), and each with a small twist:
   gz: how hard things fall, pg: how hard the cable pulls the claw back (less, and it swings slower), drag: the air (or water),
   bnc: how much a prize bounces, bob: prizes at rest sway in the water, flick: the lights flicker */
const THEMES = [
  { id: 'plush', name: 'Plush Catch', short: 'Plush', room: 'a night arcade', pic: 'claw', twist: '' },
  { id: 'diner', name: 'Toy Rocket', short: 'Diner', room: 'a chrome diner', pic: 'claw-diner', bnc: .32, rg: .45, twist: 'The toys are hard and bounce about.' },
  { id: 'sea', name: 'Reef Catch', short: 'Reef', room: 'an aquarium arcade', pic: 'claw-sea', gz: .7, drag: 3, bob: 1, twist: 'Underwater: everything sinks slowly and sways.' },
  { id: 'spooky', name: 'Boo Catch', short: 'Spooky', room: 'a spooky carnival', pic: 'claw-spooky', flick: 1, twist: 'The lights flicker.' },
  { id: 'space', name: 'Star Grab', short: 'Space', room: 'a space station', pic: 'claw-space', gz: .5, pg: .35, twist: 'Low gravity: the claw swings slowly and prizes float down.' }];
const THI = id => Math.max(0, THEMES.findIndex(t => t.id === id)), CHK = ['easy', 'normal', 'hard', 'pro'];
/** what a try plays by: the challenge, and the machine's twist */
const rules = (ch, th) => { const t = THEMES[THI(th)]; return Object.assign({ ch, md: 'five' }, CHL[ch], { th: t.id, gz: t.gz || 1, pg: t.pg || 1, drag: t.drag || .5, bnc: t.bnc || .08 }); };
/* the odd games. tries: how many each (magnet: turns), time: seconds for a magnet turn or for two claws */
const MODES = [['five', 'Five tries', 'Steer, drop and hope'], ['fight', 'They fight back', 'Toys in boxing gloves. Steer against their kicks to hold on'], ['magnet', 'Magnet', 'Hold to pull up a whole bunch, let go over the chute'], ['pop', 'Popcorn', 'The floor kicks on the beat. Close the claw when they jump'], ['duel', 'Two claws', 'Both in one pit for a minute. Bump the other one', 'here']];
const TR = { five: 5, fight: 5, magnet: 2, pop: 5, duel: 1 }, MAGT = [45, 40, 35, 30], DUEL = 60, ZM = 1.5, PULL = [1.9, 1.55, 1.3, 1.15];
/* the fighting toys. brawl: seconds between hops and punches while the claw falls, mercy: how long you have before a kick loosens the grip, loose: how fast it goes */
const FI = [{ brawl: .95, mercy: .6, loose: .6 }, { brawl: .62, mercy: .4, loose: 1 }, { brawl: .44, mercy: .26, loose: 1.5 }, { brawl: .34, mercy: .2, loose: 1.9 }];
const LV = { easy: { err: .04, wait: .2, pick: .5 }, normal: { err: .026, wait: .6, pick: .8 }, hard: { err: .014, wait: 1, pick: 1 } };   /* the computer: how far off it aims, how much it lets the swing settle, how well it picks */
const rng = s => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const gauss = r => (r() + r() + r() + r() - 2) * .87;
// ---- small mesh tools (the painter's shapes are made at the origin; these bend, size and place them)
const each = (m, f) => { for (let i = 0; i < m.a.length; i += 3) { const p = f([m.a[i], m.a[i + 1], m.a[i + 2]], [m.n[i], m.n[i + 1], m.n[i + 2]]); m.a[i] = p[0][0]; m.a[i + 1] = p[0][1]; m.a[i + 2] = p[0][2]; const l = Math.hypot(...p[1]) || 1; m.n[i] = p[1][0] / l; m.n[i + 1] = p[1][1] / l; m.n[i + 2] = p[1][2] / l; } return m; };
const size = (m, s) => each(m, (p, n) => [[p[0] * s[0], p[1] * s[1], p[2] * s[2]], [n[0] / s[0], n[1] / s[1], n[2] / s[2]]]);
const spin = (m, q) => each(m, (p, n) => [qRot(q, p), qRot(q, n)]);
const at = (m, o) => each(m, (p, n) => [[p[0] + o[0], p[1] + o[1], p[2] + o[2]], n]);
const blob = (r, col, s = [1, 1, 1], o = [0, 0, 0], q = null, sub = 2) => { const m = size(globe(sub, col), [r * s[0], r * s[1], r * s[2]]); if (q) spin(m, q); return at(m, o); };
const cone = (r, h, col, o, q) => { const m = lathe([[0, 0, col], [r, 0, col], [r * .55, h * .6, col], [r * .12, h * .97, col], [0, h]], 18); if (q) spin(m, q); return at(m, o); };
/** a box from p to q in the x–z plane, w wide and d deep: the fingers of the claw */
const strut = (p, q, w, d, col) => { const dx = q[0] - p[0], dz = q[2] - p[2], l = Math.hypot(dx, dz); return at(spin(crate(w, d, l / 2, col), qAxis(0, 1, 0, Math.atan2(dx, dz))), [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2]); };
const dir = (x, y, z) => { const l = Math.hypot(x, y, z) || 1; return [x / l, y / l, z / l]; };
/* ---- the plush: round animals, each one ball with a face on the front (-y). A body radius of 1; the game sizes them.
   fur: the parts drawn soft (the painter's speckle gives them their nap), face: the eyes and nose, glossy */
const C = (r, g, b, ro = .85) => [r, g, b, ro], EYE = C(.02, .015, .015, .12), SHINE = C(1, 1, 1, .1), NOSE = C(.10, .05, .05, .3), BLUSH = C(.98, .50, .55, .9);
const belly = (main, light, k = .55) => (x, y, z) => -y > k && z < .45 && z > -.75 ? light : main;
function face(eyeY = .16, gap = .34, big = .13) {
  return join(...[-1, 1].flatMap(s => [blob(big, EYE, [1, .55, 1.15], [s * gap, -.9, eyeY]), blob(big * .32, SHINE, [1, .5, 1], [s * gap + .04, -.97, eyeY + .05])]));
}
const cheeks = (y = -.08) => join(...[-1, 1].map(s => blob(.13, BLUSH, [1, .3, .8], [s * .55, -.8, y])));
const KINDS = [
  { name: 'Toffee the bear', short: 'bear', pts: 10, r: .075, w: 6, make() { const B = C(.46, .27, .14), L = C(.86, .72, .55); return { fur: join(blob(1, belly(B, L, .7), [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [blob(.3, B, [1, .7, 1], [s * .62, .05, .78]), blob(.17, L, [1, .4, 1], [s * .62, -.12, .78])]), blob(.36, L, [1, .55, .8], [0, -.84, -.1]), cheeks(-.12)), face: join(face(.2), blob(.11, NOSE, [1.2, .7, .9], [0, -1.02, -.02])) }; } },
  { name: 'Puff the bunny', short: 'bunny', pts: 10, r: .07, w: 6, make() { const B = C(.95, .90, .88), P = C(.98, .66, .72); return { fur: join(blob(1, B, [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [blob(.26, B, [1, .7, 2.3], [s * .32, .08, 1.25], qAxis(0, 1, 0, s * .28)), blob(.15, P, [1, .35, 1.8], [s * .32, -.07, 1.25], qAxis(0, 1, 0, s * .28))]), cheeks()), face: join(face(.14, .3), blob(.08, C(.9, .45, .55, .3), [1.2, .7, .9], [0, -1, -.06])) }; } },
  { name: 'Bloop the frog', short: 'frog', pts: 10, r: .072, w: 5, make() { const B = C(.36, .62, .22), L = C(.78, .86, .52); return { fur: join(blob(1, belly(B, L, .6), [1.08, 1, .86], [0, 0, 0], null, 3), ...[-1, 1].map(s => blob(.34, B, [1, 1, 1], [s * .45, -.35, .78])), cheeks(-.25), blob(.2, C(.3, .55, .18), [1, .8, .5], [0, -.3, -.86])), face: join(...[-1, 1].flatMap(s => [blob(.24, C(.97, .97, .93, .3), [1, 1, 1], [s * .45, -.55, .86]), blob(.13, EYE, [1, .6, 1.1], [s * .45, -.77, .86]), blob(.04, SHINE, [1, .5, 1], [s * .45 + .04, -.84, .91])]), strut([-.2, -.88, -.18], [.2, -.88, -.18], .02, .02, C(.12, .2, .06, .5))) }; } },
  { name: 'Pip the chick', short: 'chick', pts: 10, r: .065, w: 5, make() { const B = C(.98, .80, .26), O = C(.98, .52, .14, .5); return { fur: join(blob(1, B, [1, 1, .96], [0, 0, 0], null, 3), ...[-1, 1].map(s => blob(.3, C(.95, .72, .2), [.45, .9, .7], [s * .95, .05, -.15], qAxis(0, 1, 0, s * .4))), blob(.18, B, [1, 1, 1.6], [.05, .1, 1.08], qAxis(0, 1, 0, .4)), cheeks(-.1)), face: join(face(.18, .32, .12), cone(.13, .26, O, [0, -.94, .0], qAxis(1, 0, 0, Math.PI / 2))) }; } },
  { name: 'Miso the cat', short: 'cat', pts: 10, r: .072, w: 5, make() { const B = C(.92, .55, .24), L = C(.98, .90, .80), P = C(.98, .62, .66); return { fur: join(blob(1, belly(B, L, .62), [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [cone(.32, .5, B, [s * .52, 0, .68], qAxis(0, 1, 0, s * .32)), cone(.17, .3, P, [s * .52, -.1, .72], qAxis(0, 1, 0, s * .32))]), ...[0, 1, 2].map(k => strut([-.25 + k * .25, -.55, .97], [-.2 + k * .25, -.85, .62], .045, .02, C(.75, .38, .14))), cheeks()), face: join(face(.16, .34, .12), cone(.07, .08, P, [0, -1.0, -.02], qAxis(1, 0, 0, -Math.PI / 2)), ...[-1, 1].flatMap(s => [strut([s * .45, -.9, -.08], [s * .95, -.75, -.02], .008, .008, C(.3, .2, .15, .5)), strut([s * .45, -.9, -.16], [s * .95, -.75, -.2], .008, .008, C(.3, .2, .15, .5))])) }; } },
  { name: 'Dumpling the panda', short: 'panda', pts: 25, r: .078, w: 3, make() { const W = C(.96, .95, .92), K = C(.07, .07, .08); return { fur: join(blob(1, W, [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [blob(.3, K, [1, .7, 1], [s * .62, .05, .78]), blob(.22, K, [1.1, .45, 1.3], [s * .34, -.86, .12], qAxis(0, 1, 0, s * .5)), blob(.3, K, [.6, .8, .7], [s * .86, -.1, -.5])]), cheeks(-.15)), face: join(face(.17, .34, .09), blob(.1, NOSE, [1.2, .7, .9], [0, -1.0, -.06])) }; } },
  { name: 'Inky the octopus', short: 'octopus', pts: 25, r: .074, w: 3, make() { const B = C(.58, .32, .78), L = C(.78, .58, .90); return { fur: join(blob(1, B, [1, 1, 1.02], [0, .0, .08], null, 3), ...[0, 1, 2, 3, 4, 5].map(k => { const a = k / 6 * Math.PI * 2 + .5; return blob(.3, B, [1, 1, .55], [Math.cos(a) * .7, Math.sin(a) * .7, -.82]); }), ...[[-.4, .5], [.3, .65], [.55, .2]].map(([x, z]) => blob(.09, L, [1, .4, 1], [x, -.9, z])), cheeks()), face: join(face(.12, .3, .13), strut([-.12, -.98, -.2], [.12, -.98, -.2], .05, .02, C(.3, .1, .2, .5))) }; } },
  { name: 'Comet the gold bear', short: 'gold bear', pts: 50, r: .074, w: 1.4, gold: 1, make() { const G = C(.92, .68, .22, .38), L = C(.98, .88, .60, .45); return { fur: join(blob(1, belly(G, L, .7), [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [blob(.3, G, [1, .7, 1], [s * .62, .05, .78]), blob(.17, L, [1, .4, 1], [s * .62, -.12, .78])]), blob(.36, L, [1, .55, .8], [0, -.84, -.1]), ...[0, 1, 2, 3, 4].map(k => cone(.1, .24, C(1, .93, .6, .25), [0, -.86, -.52], qAxis(0, 1, 0, k / 5 * Math.PI * 2)))), face: join(face(.2), blob(.11, NOSE, [1.2, .7, .9], [0, -1.02, -.02])) }; } },
  { name: 'Moonbeam the whale', short: 'moon whale', pts: 100, r: .085, w: .5, make() { const B = C(.18, .30, .62), L = C(.86, .90, .96); return { fur: join(blob(1, belly(B, L, .45), [1.12, 1, .86], [0, 0, 0], null, 3), blob(.42, B, [.3, 1, .75], [0, .9, .35], qAxis(1, 0, 0, -.5)), ...[-1, 1].map(s => blob(.32, B, [1, .35, .55], [s * .98, -.1, -.35], qAxis(0, 1, 0, s * .6))), ...[[-.3, .62], [.25, .75], [.5, .48], [-.55, .35]].map(([x, z]) => blob(.06, C(1, .95, .7, .3), [1, 1, 1], [x, -.55, z])), cheeks(-.2)), face: join(face(.12, .38, .12), cone(.1, .7, C(1, .93, .62, .3), [0, -.15, .82], qAxis(1, 0, 0, -.35))) }; } },
];
/* ---- the other machines' prizes, added after the plush so that what is on anyone's shelf keeps its meaning. th: whose machine;
   toy: hard and glossy, not furry (the diner's candy and toys) */
const ring = (n, f) => Array.from({ length: n }, (_, i) => f(i / n * Math.PI * 2, i));
const disc = (r, h, col, o, q) => { const m = lathe([[0, 0, col], [r, 0, col], [r, h, col], [0, h]], 32); if (q) spin(m, q); return at(m, o); };
const torus = (R, r, colf, o, q) => { const m = lathe(Array.from({ length: 19 }, (_, i) => { const t = i / 18 * Math.PI * 2 - Math.PI / 2; return [R + r * Math.cos(t), r * Math.sin(t), colf(t)]; }), 36); if (q) spin(m, q); return at(m, o); };
const duck = (Y, O) => ({ fur: join(blob(1, Y, [1, 1.15, .78], [0, .1, -.2]), blob(.62, Y, [1, 1, 1], [0, -.42, .5]), blob(.32, Y, [.7, 1, .5], [0, 1.05, .12], qAxis(1, 0, 0, .6)), ...[-1, 1].map(s => blob(.42, Y, [.35, .9, .55], [s * .9, .15, -.1]))),
  face: join(blob(.3, O, [1, .95, .4], [0, -1.02, .42]), ...[-1, 1].flatMap(s => [blob(.1, EYE, [1, .6, 1.1], [s * .24, -.96, .7]), blob(.035, SHINE, [1, .5, 1], [s * .24 + .03, -1.01, .74])])) });
KINDS.push(
  { th: 'diner', name: 'Quackers the rubber duck', short: 'duck', pts: 10, r: .07, w: 6, toy: 1, make: () => duck(C(.98, .80, .10, .22), C(.98, .42, .06, .3)) },
  { th: 'diner', name: 'A tin of gumballs', short: 'gumball tin', pts: 10, r: .068, w: 5, toy: 1, make() { const R = C(.82, .08, .1, .25), W = C(.95, .93, .86, .35), S = C(.78, .78, .8, .12); return { fur: lathe([[0, -.78, S], [.9, -.78, S], [.95, -.72, R], [.95, -.22, R], [.96, -.18, W], [.96, .22, W], [.95, .26, R], [.95, .6, R], [.99, .63, S], [.99, .8, S], [.7, .86, S], [0, .86]], 40), face: join(...ring(8, (a, i) => blob(.13, [C(.95, .2, .3, .2), C(.2, .6, .95, .2), C(.98, .8, .1, .2), C(.3, .8, .3, .2)][i % 4], [.5, 1, 1], [Math.cos(a) * .93, Math.sin(a) * .93, 0], qAxis(0, 0, 1, a)))) }; } },
  { th: 'diner', name: 'A sprinkle donut', short: 'donut', pts: 10, r: .072, w: 5, toy: 1, make() { const D = C(.78, .5, .24, .7), P = C(.98, .52, .7, .3); return { fur: torus(.6, .4, t => Math.sin(t) > -.1 ? P : D, [0, 0, 0], qAxis(1, 0, 0, .25)), face: join(...ring(14, (a, i) => { const p = [Math.cos(a) * (.45 + (i % 3) * .14), Math.sin(a) * (.45 + (i % 3) * .14), .36]; return at(spin(crate(.08, .025, .025, [C(1, 1, 1, .3), C(.3, .7, 1, .3), C(1, .85, .2, .3), C(.5, .9, .4, .3)][i % 4]), qMul(qAxis(1, 0, 0, .25), qAxis(0, 0, 1, a * 3 + i))), qRot(qAxis(1, 0, 0, .25), p)); })) }; } },
  { th: 'diner', name: 'A swirl lollipop', short: 'lollipop', pts: 10, r: .066, w: 5, toy: 1, make() { const cols = [C(.98, .25, .45, .2), C(.98, .95, .9, .2), C(.3, .75, .98, .2)]; return { fur: spin(lathe([[0, -.22, cols[0]], [1, -.22, cols[1]], [1, .22, cols[1]], [0, .22]], 40), qAxis(1, 0, 0, Math.PI / 2)), face: join(...ring(9, (a, i) => blob(.1, cols[i % 3], [1, .3, 1], [Math.cos(a) * (.2 + i * .08), -.23, Math.sin(a) * (.2 + i * .08)])), strut([0, 0, -.9], [0, 0, -1.9], .07, .07, C(.95, .95, .92, .5))) }; } },
  { th: 'diner', name: 'A gumball capsule', short: 'capsule', pts: 10, r: .064, w: 4, toy: 1, make() { const T = C(.55, .85, .98, .08), B = C(.95, .3, .55, .2); return { fur: globe(3, (x, y, z) => z > 0 ? T : B), face: join(blob(.6, C(.98, .85, .2, .3), [1, 1, 1], [0, 0, .25]), disc(1.01, .06, C(.95, .95, .95, .3), [0, 0, -.03])) }; } },
  { th: 'diner', name: 'Zoom the toy rocket', short: 'rocket', pts: 25, r: .078, w: 3, toy: 1, make() { const W = C(.94, .94, .92, .25), R = C(.88, .1, .12, .25); const body = lathe([[0, -1.2, R], [.32, -1.2, R], [.42, -1.05, W], [.45, -.2, W], [.4, .5, W], [.28, .9, R], [.12, 1.12, R], [0, 1.2]], 36); return { fur: spin(join(body, ...[0, 1, 2].map(k => spin(at(crate(.04, .3, .3, R), [0, .55, -.85]), qAxis(0, 0, 1, k / 3 * Math.PI * 2)))), qAxis(1, 0, 0, -1.1)), face: spin(join(blob(.2, C(.25, .65, .95, .06), [1, .4, 1], [0, -.42, .2]), disc(.24, .04, C(.8, .8, .82, .15), [0, -.41, .2], qAxis(1, 0, 0, Math.PI / 2))), qAxis(1, 0, 0, -1.1)) }; } },
  { th: 'diner', name: 'The golden duck', short: 'gold duck', pts: 50, r: .072, w: 1.4, toy: 1, gold: 1, make: () => duck(C(.92, .68, .2, .3), C(.98, .5, .1, .3)) },
  { th: 'diner', name: 'The jumbo gumball machine', short: 'gumball machine', pts: 100, r: .085, w: .5, toy: 1, make() { const R = C(.82, .08, .1, .25), S = C(.82, .82, .85, .12); return { fur: join(lathe([[0, -1, R], [.7, -1, R], [.62, -.55, R], [.5, -.45, S], [.5, -.35, R], [0, -.35]], 36), blob(.66, C(.75, .9, 1, .03), [1, 1, 1], [0, 0, .25]), disc(.22, .2, R, [0, 0, .86])), face: join(...ring(14, (a, i) => blob(.14, [C(.95, .2, .3, .2), C(.2, .6, .95, .2), C(.98, .8, .1, .2), C(.3, .8, .3, .2), C(.98, .98, .98, .2)][i % 5], [1, 1, 1], (e => [Math.cos(a) * Math.cos(e) * .6, Math.sin(a) * Math.cos(e) * .6, .25 + Math.sin(e) * .6])([-.2, .35, .8][i % 3]))), disc(.1, .06, S, [0, -.66, -.75], qAxis(1, 0, 0, Math.PI / 2))) }; } });
const fin = (col, o, s, q) => blob(.3, col, s, o, q);
KINDS.push(
  { th: 'sea', name: 'Puff the pufferfish', short: 'pufferfish', pts: 10, r: .072, w: 6, make() { const Y = C(.96, .8, .3), L = C(.98, .94, .78); return { fur: join(blob(1, belly(Y, L, .5), [1, 1, .95], [0, 0, 0], null, 3), ...ring(14, (a, i) => cone(.12, .28, C(.9, .7, .25), [Math.cos(a) * .95 * (i % 2 ? .8 : 1), Math.sin(a) * .95 * (i % 2 ? .8 : 1) + .05, (i % 2 ? .55 : -.1)], qMul(qAxis(0, 0, 1, a - Math.PI / 2), qAxis(1, 0, 0, i % 2 ? -.9 : -1.4)))), fin(C(.9, .6, .2), [0, 1, .1], [.2, .7, .8]), ...[-1, 1].map(s => fin(C(.9, .65, .25), [s * .95, -.2, -.1], [.25, .5, .7], qAxis(0, 0, 1, s * .4))), cheeks(-.15)), face: join(face(.18, .36, .14), blob(.13, C(.6, .2, .2, .3), [1, .5, .8], [0, -.97, -.15])) }; } },
  { th: 'sea', name: 'Pinch the crab', short: 'crab', pts: 10, r: .07, w: 6, make() { const R = C(.88, .26, .18), L = C(.98, .6, .45); return { fur: join(blob(1, belly(R, L, .6), [1.2, 1, .72], [0, 0, -.1], null, 3), ...[-1, 1].flatMap(s => [blob(.34, R, [1, .8, .8], [s * 1.05, -.55, .25]), blob(.22, R, [.8, 1, .6], [s * 1.25, -.82, .42], qAxis(0, 0, 1, s * .5)), ...[0, 1, 2].map(k => blob(.13, R, [1, .4, .4], [s * 1.15, -.1 + k * .32, -.55], qAxis(0, 1, 0, s * .6)))]), ...[-1, 1].map(s => blob(.1, R, [1, 1, 2.4], [s * .3, -.62, .7])), cheeks(-.2)), face: join(...[-1, 1].flatMap(s => [blob(.17, C(.97, .97, .95, .3), [1, 1, 1], [s * .3, -.62, .98]), blob(.09, EYE, [1, .7, 1], [s * .3, -.76, .98])]), blob(.14, NOSE, [1.6, .4, .5], [0, -.95, -.05])) }; } },
  { th: 'sea', name: 'Shelly the turtle', short: 'turtle', pts: 10, r: .074, w: 5, make() { const G = C(.45, .72, .38), S = C(.36, .26, .14), L = C(.62, .48, .26); return { fur: join(blob(1, (x, y, z) => z > -.15 ? ((Math.round(x * 2.2) + Math.round(y * 2.2)) % 2 ? S : L) : G, [1.1, 1.1, .72], [0, .15, 0], null, 3), blob(.5, G, [1, 1, .9], [0, -.92, .1]), ...[-1, 1].flatMap(s => [blob(.3, G, [1.2, .6, .4], [s * 1, -.5, -.4], qAxis(0, 0, 1, s * .5)), blob(.26, G, [1, .6, .4], [s * .85, .8, -.4])])), face: join(...[-1, 1].flatMap(s => [blob(.09, EYE, [1, .6, 1.1], [s * .2, -1.36, .22]), blob(.03, SHINE, [1, .5, 1], [s * .2 + .03, -1.41, .26])]), blob(.1, BLUSH, [1, .3, .6], [0, -1.4, .0])) }; } },
  { th: 'sea', name: 'Wobble the jellyfish', short: 'jellyfish', pts: 10, r: .068, w: 5, make() { const P = C(.92, .58, .86), L = C(.98, .8, .95); return { fur: join(blob(1, belly(P, L, .6), [1, 1, .78], [0, 0, .15], null, 3), ...ring(7, a => blob(.15, P, [1, 1, 3], [Math.cos(a) * .6, Math.sin(a) * .6, -.75])), cheeks(0)), face: face(.28, .32, .13) }; } },
  { th: 'sea', name: 'Pebble the seal', short: 'seal', pts: 10, r: .072, w: 5, make() { const G = C(.62, .66, .72), L = C(.86, .88, .9); return { fur: join(blob(1, belly(G, L, .55), [.95, 1.12, .9], [0, .05, 0], null, 3), blob(.45, L, [1.1, .6, .7], [0, -.9, -.12]), ...[-1, 1].map(s => blob(.32, G, [.4, .9, .9], [s * .95, -.2, -.45], qAxis(0, 0, 1, s * .3))), blob(.35, G, [1.4, .6, .4], [0, 1.1, -.6])), face: join(face(.2, .36, .14), blob(.11, NOSE, [1.3, .6, .8], [0, -1.18, -.02]), ...[-1, 1].flatMap(s => [0, 1].map(k => blob(.035, EYE, [1, 1, 1], [s * (.2 + k * .13), -1.15, -.16 - k * .05])))) }; } },
  { th: 'sea', name: 'Glim the anglerfish', short: 'anglerfish', pts: 25, r: .076, w: 3, make() { const B = C(.18, .2, .42), L = C(.36, .4, .62); return { fur: join(blob(1, belly(B, L, .55), [1, 1.05, .95], [0, 0, 0], null, 3), fin(B, [0, .95, .3], [.2, .8, .9]), ...[-1, 1].map(s => fin(B, [s * .95, .1, -.2], [.25, .5, .7], qAxis(0, 0, 1, s * .4))), strut([0, -.2, .9], [0, -.2, 1.35], .04, .04, B)), face: join(face(.32, .34, .15), blob(.42, C(.08, .03, .05, .5), [1.3, .3, .5], [0, -.86, -.32]), ...[-.32, -.12, .12, .32].map(x => cone(.06, .16, C(.98, .98, .95, .3), [x, -.92, -.18], qAxis(1, 0, 0, Math.PI))), blob(.16, C(1, .92, .45, .1), [1, 1, 1], [0, -.22, 1.42])) }; } },
  { th: 'sea', name: 'Spire the narwhal', short: 'narwhal', pts: 50, r: .08, w: 1.4, make() { const B = C(.62, .72, .86), L = C(.92, .95, .98); return { fur: join(blob(1, belly(B, L, .5), [1, 1.15, .88], [0, .05, 0], null, 3), blob(.4, B, [1.3, .4, .5], [0, 1.15, .25], qAxis(1, 0, 0, -.5)), ...[-1, 1].map(s => blob(.3, B, [1, .35, .55], [s * .95, -.15, -.35], qAxis(0, 1, 0, s * .6))), cheeks(-.1)), face: join(face(.12, .34, .13), cone(.14, 1.1, C(.95, .84, .45, .3), [0, -.55, .62], qAxis(1, 0, 0, -.9))) }; } },
  { th: 'sea', name: 'Pearl the clam', short: 'clam', pts: 100, r: .08, w: .5, make() { const P = C(.92, .66, .74), L = C(.98, .86, .88); return { fur: join(blob(1, (x, y, z) => (Math.round(Math.atan2(y, x) * 3) % 2 ? P : L), [1.15, 1, .42], [0, 0, -.35], null, 3), blob(1, (x, y, z) => (Math.round(Math.atan2(y, x) * 3) % 2 ? P : L), [1.15, 1, .42], [0, .25, .35], qAxis(1, 0, 0, .55), 3)), face: join(blob(.36, C(.97, .96, .94, .05), [1, 1, 1], [0, -.45, .08]), ...[-1, 1].flatMap(s => [blob(.1, EYE, [1, .6, 1.1], [s * .4, -.96, -.18]), blob(.035, SHINE, [1, .5, 1], [s * .4 + .03, -1.01, -.14])])) }; } });
const ghost = (W, extra) => ({ fur: join(blob(1, W, [1, 1, 1.05], [0, 0, .12], null, 3), ...ring(6, a => blob(.3, W, [1, 1, .9], [Math.cos(a) * .72, Math.sin(a) * .72, -.7])), ...[-1, 1].map(s => blob(.28, W, [1, .6, .5], [s * .95, -.2, .0], qAxis(0, 1, 0, s * -.5))), cheeks(-.1), ...(extra || [])), face: join(...[-1, 1].map(s => blob(.17, EYE, [1, .5, 1.4], [s * .3, -.88, .32])), ...[-1, 1].map(s => blob(.05, SHINE, [1, .5, 1], [s * .3 + .05, -.97, .42])), blob(.13, C(.2, .03, .06, .4), [1, .4, 1.2], [0, -.94, .0])) });
const pump = (O, S) => ({ fur: join(...ring(8, a => blob(.55, O, [1, 1, 1.15], [Math.cos(a) * .45, Math.sin(a) * .45, 0])), blob(.7, O, [1, 1, 1.05], [0, 0, 0]), strut([0, 0, .8], [.12, 0, 1.15], .1, .1, S), blob(.2, C(.3, .55, .2), [1.4, .3, .7], [.3, 0, .92], qAxis(0, 1, 0, .4)), cheeks(-.25)), face: join(...[-1, 1].map(s => blob(.16, EYE, [1, .5, 1], [s * .32, -.95, .25])), ...[-1, 1].map(s => blob(.05, SHINE, [1, .5, 1], [s * .32 + .05, -1.02, .32])), blob(.22, C(.2, .05, .02, .4), [1.5, .4, .5], [0, -.98, -.15])) });
KINDS.push(
  { th: 'spooky', name: 'Boo the ghost', short: 'ghost', pts: 10, r: .07, w: 6, make: () => ghost(C(.96, .96, .98)) },
  { th: 'spooky', name: 'Patch the pumpkin', short: 'pumpkin', pts: 10, r: .07, w: 6, make: () => pump(C(.95, .5, .12), C(.25, .3, .12)) },
  { th: 'spooky', name: 'Blink the cyclops', short: 'cyclops', pts: 10, r: .07, w: 5, make() { const G = C(.52, .78, .36), L = C(.78, .92, .62); return { fur: join(blob(1, belly(G, L, .6), [1, 1, .96], [0, 0, 0], null, 3), ...[-1, 1].map(s => cone(.18, .36, C(.96, .92, .8), [s * .45, 0, .82], qAxis(0, 1, 0, s * .4))), cheeks(-.2)), face: join(blob(.36, C(.97, .97, .95, .2), [1, .5, 1], [0, -.78, .3]), blob(.2, EYE, [1, .5, 1.1], [0, -.94, .3]), blob(.07, SHINE, [1, .5, 1], [.07, -1.03, .38]), blob(.2, C(.2, .05, .06, .4), [1.4, .4, .4], [0, -.92, -.25])) }; } },
  { th: 'spooky', name: 'Flap the bat', short: 'bat', pts: 10, r: .066, w: 5, make() { const B = C(.25, .16, .32), L = C(.48, .36, .55); return { fur: join(blob(1, belly(B, L, .6), [1, 1, .96], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [cone(.3, .5, B, [s * .5, 0, .72], qAxis(0, 1, 0, s * .35)), blob(.75, B, [1, .12, .6], [s * 1.25, .2, .1], qAxis(0, 0, 1, s * .3)), ...[0, 1, 2].map(k => blob(.22, B, [1, .14, .9], [s * (.9 + k * .32), .2, -.32], qAxis(0, 0, 1, s * .3)))]), cheeks(-.15)), face: join(face(.2, .34, .13), ...[-1, 1].map(s => cone(.06, .14, C(.98, .98, .95, .3), [s * .12, -.95, -.08], qAxis(1, 0, 0, Math.PI)))) }; } },
  { th: 'spooky', name: 'Wrap the mummy', short: 'mummy', pts: 10, r: .07, w: 5, make() { const W = C(.9, .86, .74), D = C(.72, .66, .54); return { fur: join(blob(1, (x, y, z) => Math.sin(z * 11 + x * 2.5) > .55 ? D : W, [1, 1, .97], [0, 0, 0], null, 3), cheeks(-.15)), face: join(blob(.5, C(.12, .08, .06, .5), [1.6, .3, .5], [0, -.82, .28]), ...[-1, 1].flatMap(s => [blob(.12, C(.95, .9, .5, .3), [1, .5, 1], [s * .3, -.95, .28]), blob(.06, EYE, [1, .5, 1], [s * .3, -1.0, .28])])) }; } },
  { th: 'spooky', name: 'Hex the witch cat', short: 'witch cat', pts: 25, r: .074, w: 3, make() { const K = C(.12, .1, .14), P = C(.98, .62, .66); return { fur: join(blob(1, K, [1, 1, .94], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [cone(.32, .5, K, [s * .52, 0, .68], qAxis(0, 1, 0, s * .32)), cone(.17, .3, P, [s * .52, -.1, .72], qAxis(0, 1, 0, s * .32))]), at(spin(join(disc(.7, .05, C(.32, .14, .48), [0, 0, 0]), cone(.42, 1.0, C(.32, .14, .48), [0, 0, .04]), disc(.43, .12, C(.95, .7, .2, .3), [0, 0, .05])), qAxis(0, 1, 0, .25)), [.1, .05, .82]), cheeks(-.12)), face: join(...[-1, 1].flatMap(s => [blob(.16, C(.95, .8, .2, .15), [1, .5, 1.1], [s * .34, -.88, .16]), blob(.07, EYE, [.6, .5, 1.3], [s * .34, -.95, .16])]), blob(.07, P, [1.3, .6, .8], [0, -.98, -.05])) }; } },
  { th: 'spooky', name: 'The golden pumpkin', short: 'gold pumpkin', pts: 50, r: .072, w: 1.4, gold: 1, make: () => pump(C(.92, .68, .2, .35), C(.55, .4, .1, .4)) },
  { th: 'spooky', name: 'Count Fluff the vampire', short: 'vampire', pts: 100, r: .08, w: .5, make() { const S = C(.86, .88, .96), K = C(.08, .06, .1), R = C(.7, .06, .12); return { fur: join(blob(1, (x, y, z) => -y > .25 && z > -.35 ? S : (z > .45 ? K : (y > -.3 ? R : K)), [1, 1, .96], [0, 0, 0], null, 3), ...[-1, 1].map(s => blob(.55, R, [.3, 1, 1.1], [s * .88, .2, .55], qAxis(0, 0, 1, s * .5))), cheeks(-.1)), face: join(face(.18, .32, .13), ...[-1, 1].map(s => cone(.05, .14, C(.98, .98, .95, .3), [s * .1, -.97, -.12], qAxis(1, 0, 0, Math.PI)))) }; } });
const bot = (M, V) => ({ fur: join(blob(1, M, [1, 1, .95], [0, 0, 0], null, 3), strut([0, 0, .9], [0, 0, 1.3], .05, .05, M), ...[-1, 1].flatMap(s => [disc(.26, .14, M, [s * .98, 0, .1], qAxis(0, 1, 0, s * Math.PI / 2)), blob(.24, M, [.5, .5, 1], [s * .8, -.2, -.65])])), face: join(blob(.72, V, [1, .35, .5], [0, -.8, .2]), ...[-1, 1].map(s => blob(.12, C(.45, .95, 1, .1), [1, .4, 1], [s * .26, -1.04, .24])), blob(.13, C(1, .4, .35, .1), [1, 1, 1], [0, 0, 1.38]), blob(.09, BLUSH, [1, .3, .6], [0, -.98, -.25])) });
KINDS.push(
  { th: 'space', name: 'Zib the alien', short: 'alien', pts: 10, r: .07, w: 6, make() { const G = C(.5, .86, .4), L = C(.75, .95, .6); return { fur: join(blob(1, belly(G, L, .6), [1, 1, .98], [0, 0, 0], null, 3), ...[-1, 1].flatMap(s => [strut([s * .3, 0, .85], [s * .5, 0, 1.3], .05, .05, G), blob(.15, C(.95, .45, .8), [1, 1, 1], [s * .5, 0, 1.34])]), cheeks(-.18)), face: join(...[-.36, 0, .36].flatMap((x, i) => [blob(i === 1 ? .17 : .13, EYE, [1, .5, 1.2], [x, -.9, i === 1 ? .38 : .18]), blob(.04, SHINE, [1, .5, 1], [x + .04, -.98, i === 1 ? .45 : .24])]), blob(.12, C(.2, .05, .1, .4), [1.6, .4, .5], [0, -.96, -.15])) }; } },
  { th: 'space', name: 'Bolt the robot', short: 'robot', pts: 10, r: .07, w: 6, make: () => bot(C(.72, .76, .82, .35), C(.06, .08, .12, .1)) },
  { th: 'space', name: 'Ringo the planet', short: 'planet', pts: 10, r: .07, w: 5, make() { const O = C(.95, .58, .32), L = C(.98, .8, .55); return { fur: join(blob(1, (x, y, z) => Math.sin(z * 7) > .3 ? L : O, [1, 1, 1], [0, 0, 0], null, 3), torus(1.35, .1, () => C(.7, .6, .95), [0, 0, 0], qAxis(1, 0, 0, .35)), cheeks(-.15)), face: face(.18, .34, .13) }; } },
  { th: 'space', name: 'Saucer the UFO', short: 'saucer', pts: 10, r: .074, w: 5, make() { const S = C(.62, .66, .74), D = C(.55, .85, .95, .1); return { fur: join(lathe([[0, -.42, S], [.7, -.38, S], [1.15, -.08, S], [1.15, .02, S], [.75, .22, S], [0, .25]], 40), blob(.62, D, [1, 1, .9], [0, 0, .28])), face: join(...ring(8, (a, i) => blob(.09, [C(1, .45, .4, .1), C(.95, .9, .35, .1)][i % 2], [1, 1, 1], [Math.cos(a) * 1.05, Math.sin(a) * 1.05, -.04])), ...[-1, 1].map(s => blob(.1, EYE, [1, .6, 1.1], [s * .22, -.55, .46])), blob(.07, BLUSH, [1.4, .4, .6], [0, -.6, .3])) }; } },
  { th: 'space', name: 'Luna the moon', short: 'moon', pts: 10, r: .07, w: 5, make() { const G = C(.82, .82, .78), D = C(.62, .62, .6); return { fur: join(blob(1, G, [1, 1, 1], [0, 0, 0], null, 3), ...[[.5, -.1, .7, .2], [-.6, .3, .6, .18], [.2, .7, .6, .24], [-.3, .5, -.75, .16], [.75, .3, -.5, .2]].map(([x, y, z, r]) => { const d = dir(x, y, z); return blob(r, D, [1, 1, .3], [d[0] * .97, d[1] * .97, d[2] * .97], qAxis(-d[1], d[0], 0, Math.acos(d[2]))); }), cheeks(-.15)), face: join(...[-1, 1].map(s => blob(.15, EYE, [1.1, .5, .35], [s * .32, -.92, .18])), blob(.1, C(.3, .1, .1, .4), [1.2, .4, .5], [0, -.97, -.12])) }; } },
  { th: 'space', name: 'Cosmo the astronaut bear', short: 'astronaut', pts: 25, r: .076, w: 3, make() { const W = C(.95, .95, .96), B = C(.46, .27, .14), V = C(.1, .14, .25, .05); return { fur: join(blob(1, W, [1, 1, .96], [0, 0, 0], null, 3), ...[-1, 1].map(s => blob(.3, W, [1, .7, 1], [s * .62, .05, .78])), blob(.36, C(.85, .3, .2), [1.2, .6, 1.1], [0, .9, -.05]), disc(.3, .12, C(.3, .55, .95), [0, -.4, -.7], qAxis(1, 0, 0, -.6))), face: join(blob(.74, V, [1, .35, .72], [0, -.82, .12]), blob(.12, SHINE, [1.6, .4, .6], [.3, -1.06, .35])) }; } },
  { th: 'space', name: 'The golden robot', short: 'gold robot', pts: 50, r: .072, w: 1.4, gold: 1, make: () => bot(C(.92, .68, .2, .3), C(.08, .06, .04, .1)) },
  { th: 'space', name: 'Nova the star', short: 'star', pts: 100, r: .085, w: .5, make() { const Y = C(.98, .86, .3), L = C(.99, .95, .7); return { fur: join(blob(.8, Y, [1, .7, 1], [0, 0, 0], null, 3), ...ring(5, a => spin(cone(.55, 1.05, Y, [0, 0, 0]), qAxis(0, 1, 0, a))), cheeks(-.15)), face: face(.12, .3, .13) }; } });
for (const K of KINDS) K.th = K.th || 'plush';
const TAG = crate(.12, .02, .16, [.96, .96, .94, .6], [0, .92, -.55]);   /* the paper tag on every plush, at the back */

/* ---------- the pit: plush as soft balls in fixed steps; the claw on its cable ---------- */
/** a pit full of plush, from a seed: the same seed and challenge give the same heap on every phone */
function heap(seed, L) {
  const r = rng(seed), ks = KINDS.map((K, i) => i).filter(i => KINDS[i].th === (L.th || 'plush')), wsum = ks.reduce((s, i) => s + KINDS[i].w, 0), B = [];
  for (let i = 0; i < L.n; i++) {
    let u = r() * wsum, j = 0; while (u > KINDS[ks[j]].w && j < ks.length - 1) u -= KINDS[ks[j++]].w; const k = ks[j], K = KINDS[k], rad = K.r * (.96 + .08 * r()); let p = null;
    for (let t = 0; t < 60 && !p; t++) { const q = [mix(-XW + rad, XW - rad, r()), mix(Y0 + rad, Y1 - rad, r()), ZF + rad + r() * .3 + Math.floor(i / 22) * .14]; if (q[0] < XC + rad + .02 && q[1] < YC + rad + .02) continue; if (B.every(b => Math.hypot(b.p[0] - q[0], b.p[1] - q[1], b.p[2] - q[2]) > b.r + rad)) p = q; }
    if (!p) p = [mix(XC + rad, XW - rad, r()), mix(YC + rad, Y1 - rad, r()), ZF + .45 + i * .02];
    B.push({ k, r: rad, m: rad * rad * rad * 2000, p, v: [0, 0, 0], q: qMul(qAxis(0, 0, 1, (r() - .5) * 1.6), qAxis(1, 0, 0, (r() - .5) * .3)), w: [0, 0, 0], st: 0, sl: false, held: false, gone: false, seed: r() * 40 });
  }
  const S = sim(B, seed ^ 0x5bd1e995, Object.assign({}, L, { md: 'five' })); for (let i = 0; i < 1100; i++) step(S); calm(S); return B;
}
/** the simulation of one pit: the plush, the claw and what happens to them */
const claw0 = (x = HX, y = HY) => ({ x, y, vx: 0, vy: 0, ox: 0, oy: 0, ovx: 0, ovy: 0, z: ZG - L0, open: 0, ph: 'move', t: 0, held: -1, H: 0, tag: false, gold: false, jx: 0, jy: 0, slipZ: null, hv: [0, 0, 0], hp: [x, y, ZG - L0], on: false, f: null, pu: 0 });
function sim(B, seed, L, ev) { const c = claw0(); return { b: B, r: rng(seed), L, ev: ev || (() => {}), won: [], wk: [], t: 0, fid: 1, c, cs: [c] }; }
/** prizes that are gone come back as new ones, falling in from above */
function rain(S, n) { const ks = KINDS.map((K, i) => i).filter(i => KINDS[i].th === (S.L.th || 'plush')), ws = ks.reduce((s, i) => s + KINDS[i].w, 0); for (const b of S.b) { if (n <= 0) return; if (!b.gone || b.held) continue; let u = S.r() * ws, j = 0; while (u > KINDS[ks[j]].w && j < ks.length - 1) u -= KINDS[ks[j++]].w; const r = KINDS[ks[j]].r; Object.assign(b, { k: ks[j], r, m: r * r * r * 2000, gone: false, sl: false, st: 0, by: -1, v: [0, 0, 0], w: [S.r() * 4 - 2, S.r() * 4 - 2, 0], p: [mix(XC + r + .03, XW - r, S.r()), mix(Y0 + r, Y1 - r, S.r()), 1.7 + n * .16] }); n--; } }
/** a toy that won't come along: it kicks one way for a moment, then the other. Steering against a kick holds it; not doing so loosens the claw */
function tussle(S, h) {
  const c = S.c, F = FI[S.L.ch] || FI[1], f = c.f; if (!f || c.held < 0) return; f.t -= h;
  if (f.t <= 0) { f.on = !f.on; f.k = 0; if (f.on) { const u = S.r(); f.d = u < .37 ? [1, 0] : u < .74 ? [-1, 0] : u < .87 ? [0, 1] : [0, -1]; f.t = .6 + .35 * S.r(); S.ev('kick', c.held); } else f.t = .28 + .4 * S.r(); }
  if (!f.on) return; f.k += h; const ag = -(c.jx * f.d[0] + c.jy * f.d[1]), hold = ag > .35, p = hold ? .5 : 2.6; c.ovx += f.d[0] * p * h; c.ovy += f.d[1] * p * h; f.ok = hold; if (hold) f.grip = Math.min(1, f.grip + .25 * h); else if (f.k > F.mercy) f.grip -= F.loose * h; if (f.grip <= 0) { c.f = null; slip(S, 'free'); }
}
/** while the claw falls the toys under it hop out of the way, and the ones it gets close to hit it */
function brawl(S, h) {
  const c = S.c, F = FI[S.L.ch] || FI[1]; c.pu -= h; if (c.pu > 0) return; c.pu = F.brawl * (.6 + .8 * S.r()); const [hx, hy, hz] = hub(c); let best = -1, bv = 0;
  S.b.forEach((b, i) => { if (b.gone || b.held) return; const d = Math.hypot(b.p[0] - hx, b.p[1] - hy); if (d > .2) return; const v = b.p[2] - d * .6; if (v > bv) { bv = v; best = i; } }); if (best < 0) return;
  const b = S.b[best], dx = hx - b.p[0], dy = hy - b.p[1], d = Math.hypot(dx, dy) || 1, near = hz - TIP - b.p[2] - b.r < .16; b.sl = false; b.st = 0; b.pn = 1; if (near) { c.ovx += (dx / d * .7 + (S.r() - .5) * .5) * .55; c.ovy += (dy / d * .7 + (S.r() - .5) * .5) * .55; b.v[2] += .5; S.ev('punch', best); } else { b.v = [-dx / d * .5, -dy / d * .5, .95]; S.ev('hop', best); }
}
/** two claws in one pit knock each other, and may knock a prize out */
function bump(S, h) {
  const [a, b] = S.cs; S.bt = Math.max(0, (S.bt || 0) - h); const p = hub(a), q = hub(b), dx = q[0] - p[0], dy = q[1] - p[1], d = Math.hypot(dx, dy) || 1e-6; if (d > .135 || Math.abs(p[2] - q[2]) > .17) return;
  const nx = dx / d, ny = dy / d, hit = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny + (a.ovx - b.ovx) * nx + (a.ovy - b.ovy) * ny, pen = .135 - d; for (const [c, s] of [[a, -1], [b, 1]]) { c.ovx += s * nx * (pen * 26 * h * 10); c.ovy += s * ny * (pen * 26 * h * 10); if (c.ph === 'move') { c.x += s * nx * pen * .12; c.y += s * ny * pen * .12; } }
  if (hit > .1 && S.bt <= 0) { S.bt = .5; for (const [c, s] of [[a, -1], [b, 1]]) { c.ovx += s * nx * hit * 1.1; c.ovy += s * ny * hit * 1.1; if (c.held >= 0 && S.r() < .6) { S.c = c; slip(S, 'knock'); } } S.ev('bump'); }
}
/** the floor of the popcorn pit: everything jumps, some higher than others */
function kick(S, k) { const g = Math.sqrt(S.L.gz); for (const b of S.b) { if (b.gone || b.held) continue; b.sl = false; b.st = 0; const u = S.r(); b.v[2] = Math.max(b.v[2], 0) + (1.25 + 1.25 * u) * k * g; b.v[0] += (S.r() - .5) * .3; b.v[1] += (S.r() - .5) * .3; b.w = [(S.r() - .5) * 5, (S.r() - .5) * 5, (S.r() - .5) * 3]; } S.ev('kickup'); }
const slerpish = (a, b, t) => { const d = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3], s = d < 0 ? -1 : 1, q = a.map((v, i) => mix(v, b[i] * s, t)), l = Math.hypot(...q) || 1; return q.map(v => v / l); };
const hub = c => [c.x + c.ox, c.y + c.oy, c.z];
/** put everything to sleep where it is, rounded, so that what one phone sends the other has exactly */
function calm(S) { for (const b of S.b) { b.v = [0, 0, 0]; b.w = [0, 0, 0]; b.sl = true; b.st = 0; b.gr = false; b.p = b.p.map(v => Math.round(v * 1e4) / 1e4); const l = Math.hypot(...b.q); b.q = b.q.map(v => Math.round(v / l * 1e4) / 1e4); } }
const wake = S => { for (const b of S.b) { b.sl = false; b.st = 0; } };
/** the top of the heap under a point, for where the claw stops and where its shadow falls */
function surf(B, x, y, skip = -1, wide = 0) {
  if (x < XC && y < YC) return ZF - .05; let z = ZF;
  for (let i = 0; i < B.length; i++) { const b = B[i]; if (b.gone || b.held || i === skip) continue; const d = Math.hypot(b.p[0] - x, b.p[1] - y), R = b.r + wide; if (d < R) z = Math.max(z, b.p[2] + Math.sqrt(R * R - d * d) - wide); }
  return z;
}
function grab(S) {
  const c = S.c, L = S.L, [hx, hy, hz] = hub(c), tz = hz - TIP, r = S.r; let best = -1, bc = 9;
  S.b.forEach((b, i) => { if (b.gone || b.held) return; const d = Math.hypot(b.p[0] - hx, b.p[1] - hy); if (d > b.r + .02 || b.p[2] + b.r < tz + .01 || b.p[2] > hz) return; if (d / b.r < bc) { bc = d / b.r; best = i; } });
  if (best < 0) { S.ev('miss'); return; }
  const b = S.b[best], dz = b.p[2] - tz; let dq = clamp((dz + .5 * b.r) / (.8 * b.r), 0, 1), n = 0;
  S.b.forEach((o, i) => { if (i !== best && !o.gone && Math.hypot(o.p[0] - hx, o.p[1] - hy) < o.r + .06 && o.p[2] + o.r > tz + .01) n++; }); dq *= Math.pow(.86, n);
  const g = clamp(1 - bc * bc, 0, 1) * (.35 + .65 * dq); let H = g * L.grip * (c.gold ? 1.45 : 1) * (L.md === 'pop' || L.md === 'fight' ? 1.35 : 1) * (.92 + .16 * r()), tag = false;
  if (g < .32 && bc < 1.25 && r() < .2) { tag = true; H = (.45 + .3 * r()) * L.grip * (c.gold ? 1.3 : 1); }
  if (H < .2 + .15 * r()) { const k = Math.hypot(b.p[0] - hx, b.p[1] - hy) || 1; b.v = [(b.p[0] - hx) / k * .3, (b.p[1] - hy) / k * .3, .35]; wake(S); S.ev('miss', best); return; }
  if (L.md === 'fight') { c.f = { grip: 1, on: false, t: .3, d: [1, 0], k: 0, ok: false }; tag = false; } b.by = S.cs.indexOf(c);
  c.held = best; c.H = H; c.tag = tag; b.held = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; c.go0 = [b.p[0] - hx, b.p[1] - hy, b.p[2] - hz]; c.gq0 = b.q; c.gt = 0; c.go = tag ? [.03 * Math.sign(b.p[0] - hx || 1), 0, -(TIP + b.r * 1.05)] : [clamp(b.p[0] - hx, -.02, .02), clamp(b.p[1] - hy, -.02, .02), -(TIP * .62 + b.r * .78)];
  c.gq = tag ? qMul(qAxis(1, 0, 0, -1.15), b.q) : b.q; c.slipZ = L.md !== 'fight' && r() > clamp(H * .85 - .1, 0, .97) ? hz + .02 + .1 * r() : null; wake(S); S.ev('grab', best, tag);
}
function slip(S, why) { const c = S.c, b = S.b[c.held]; c.f = null; if (!b) return; b.held = false; b.v = c.hv.slice(); b.w = [(S.r() - .5) * 6, (S.r() - .5) * 6, (S.r() - .5) * 3]; c.held = -1; wake(S); S.ev(why || 'slip', S.b.indexOf(b)); }
/** the claw, one step: steered, falling, closing, rising, carried home, letting go */
function clawStep(S, h) {
  const c = S.c, L = S.L; c.t += h; let ax = 0, ay = 0; const was = hub(c);
  const drive = (tx, ty, vmax, amax) => { const dvx = clamp(tx - c.vx, -amax * h, amax * h), dvy = clamp(ty - c.vy, -amax * h, amax * h); c.vx += dvx; c.vy += dvy; ax = dvx / h; ay = dvy / h; c.x += c.vx * h; c.y += c.vy * h; const x = clamp(c.x, -XW + .06, XW - .06), y = clamp(c.y, Y0 + .06, Y1 - .06); if (x !== c.x) { ax -= c.vx / h; c.vx = 0; c.x = x; } if (y !== c.y) { ay -= c.vy / h; c.vy = 0; c.y = y; } };
  if (L.md === 'fight') { if (c.ph === 'drop') brawl(S, h); else if (c.held >= 0 && (c.ph === 'lift' || c.ph === 'top' || c.ph === 'carry')) tussle(S, h); }
  if (c.ph === 'mag') { const l = Math.hypot(c.jx, c.jy), k = l > 1 ? 1 / l : 1; drive(c.jx * k * .36, c.jy * k * .36, .36, 1.5); const zt = c.on && !c.cl ? Math.max(ZF + .2, surf(S.b, c.x + c.ox, c.y + c.oy, -1, .02) + .15) : ZM; c.z += clamp(zt - c.z, -.45 * h, .4 * h); c.open = 0; }   /* on, it goes down for them; with something on it, up again */
  else if (c.ph === 'drop' && L.md === 'fight') { const l = Math.hypot(c.jx, c.jy), k = l > 1 ? 1 / l : 1; drive(c.jx * k * .2, c.jy * k * .2, .2, 1.4); }
  else if (c.ph === 'move') { const l = Math.hypot(c.jx, c.jy), k = l > 1 ? 1 / l : 1; drive(c.jx * k * .3, c.jy * k * .3, .3, 1.4); }
  else if (c.ph === 'carry') { const dx = HX - c.x, dy = HY - c.y, d = Math.hypot(dx, dy), V = L.md === 'duel' ? .42 : .28, sp = Math.min(V, d * 2.4); drive(d > 1e-4 ? dx / d * sp : 0, d > 1e-4 ? dy / d * sp : 0, V, L.md === 'duel' ? 1.4 : 1.1); if (d < (L.md === 'duel' ? .03 : .004) && Math.hypot(c.vx, c.vy) < (L.md === 'duel' ? .12 : .02)) { c.ph = 'over'; c.t = 0; } }
  else drive(0, 0, 0, 2);
  // the cable swings: the claw lags behind the carriage when it starts and stops
  const Lc = Math.max(.1, ZG - c.z), w2 = GZ * L.pg / Lc; c.ovx += (-w2 * c.ox - ax * L.sway - L.damp * c.ovx) * h; c.ovy += (-w2 * c.oy - ay * L.sway - L.damp * c.ovy) * h; c.ox += c.ovx * h; c.oy += c.ovy * h;
  const lim = Lc * .35; c.ox = clamp(c.ox, -lim, lim); c.oy = clamp(c.oy, -lim, lim);
  const [hx, hy] = hub(c);
  const Q = L.md === 'duel' ? 1.6 : 1; if (c.ph === 'wait') { if (c.t > 7) { c.ph = 'close'; c.t = 0; } }
  else if (c.ph === 'drop') { c.open = Math.min(1, c.open + h / .25); c.z -= .42 * Q * h; if (L.md === 'pop' && c.z - TIP <= Math.max(ZF + .22, surf(S.b, hx, hy, -1, .03) + .06)) { c.ph = 'wait'; c.t = 0; S.ev('stop'); } else if (c.z - .025 <= surf(S.b, hx, hy, -1, .012) || c.z - TIP <= ZF + .006 || (hx < XC + .04 && hy < YC + .04 && c.z - TIP <= ZC + .02)) { c.ph = 'close'; c.t = 0; S.ev('stop'); } }
  else if (c.ph === 'close') { const CT = L.md === 'pop' ? .2 : .55 / Q; c.open = Math.max(0, 1 - c.t / CT); const [gx, gy, gz] = hub(c), jump = L.md === 'pop' && S.b.some(b => !b.gone && !b.held && Math.hypot(b.p[0] - gx, b.p[1] - gy) < b.r * .85 && b.p[2] > gz - TIP - .03 && b.p[2] < gz - .02); if (c.t >= CT || jump) { grab(S); c.ph = 'lift'; c.t = 0; S.ev('lift'); } }
  else if (c.ph === 'lift') { c.z = Math.min(ZG - L0, c.z + .3 * Q * h); if (c.held >= 0 && c.slipZ != null && c.z >= c.slipZ) slip(S); if (c.z >= ZG - L0) { c.ph = 'top'; c.t = 0; if (c.held >= 0 && L.md !== 'fight' && S.r() > clamp(c.H * .6 + .5 - (L.sway - 1) * .1, 0, .985)) c.slipT = .1 + .1 * S.r(); else c.slipT = null; } }
  else if (c.ph === 'top') { if (c.slipT != null && c.t >= c.slipT && c.held >= 0) { slip(S); c.slipT = null; } if (c.t >= .3) { c.ph = 'carry'; c.t = 0; } }
  else if (c.ph === 'over') { if (c.t >= .35) { c.ph = 'release'; c.t = 0; } }
  else if (c.ph === 'release') { c.open = Math.min(1, c.t / .25); if (c.held >= 0 && c.t >= .12) slip(S, 'let'); if (c.t >= .7) { c.ph = 'home'; c.t = 0; } }
  else if (c.ph === 'home') { c.open = Math.max(0, 1 - c.t / .4); if (c.t >= .4) { c.ph = 'rest'; c.t = 0; } }
  if (c.ph === 'carry' && c.held >= 0 && L.md !== 'fight') { const a = Math.hypot(c.ox, c.oy) / Lc, rate = Math.max(0, a * 1.2 * L.slip - c.H * .4) * 4 + (c.tag ? .15 : 0); if (S.r() < rate * h) slip(S); }
  const now = hub(c); c.hv = [(now[0] - was[0]) / h, (now[1] - was[1]) / h, (now[2] - was[2]) / h]; c.hp = now;
  if (c.held >= 0) { c.gt += h; const e = ease(Math.min(1, c.gt / .6)), go = [0, 1, 2].map(k => mix(c.go0[k], c.go[k], e)), b = S.b[c.held], tilt = qAxis(1, 0, 0, clamp(-c.oy / Lc, -.6, .6) * .8), roll = qAxis(0, 1, 0, clamp(c.ox / Lc, -.6, .6) * .8); b.p = [now[0] + go[0], now[1] + go[1], now[2] + go[2]]; b.q = qMul(qMul(roll, tilt), e < 1 ? slerpish(c.gq0, c.gq, e) : c.gq); }
}
/** one step of everything */
function step(S) {
  const h = STEP, B = S.b, n = B.length, tips = []; S.t += h; for (const q of S.cs) { S.c = q; clawStep(S, h); } S.c = S.cs[0]; if (S.cs.length > 1) { bump(S, h); S.c = S.cs[0]; }
  if (S.L.md === 'fight' && S.c.ph === 'move' && (S.fid -= h) <= 0) { S.fid = .5 + S.r(); const b = B[S.r() * n | 0]; if (b && !b.gone && b.sl && b.p[2] > ZF + b.r * 1.4) { b.sl = false; b.st = 0; b.v[2] = .7; b.pn = 1; } }
  for (const c of S.cs) if (c.on) { const X = c.hp[0], Y = c.hp[1], Z = c.hp[2] - .085, K = (PULL[S.L.ch] || 1.5) / (1 + .45 * Math.max(0, (c.cl || 0) - 3)), dm = 1 - Math.exp(-9 * h); let cl = 0; for (const b of B) { if (b.gone) continue; const dx = X - b.p[0], dy = Y - b.p[1], dz = Z - b.p[2], d2 = dx * dx + dy * dy + dz * dz; if (d2 > .085) continue; if (d2 < .022) cl++; b.sl = false; b.st = 0; const d = Math.sqrt(d2) || 1e-6, a = Math.min(70, K / (d2 + .012)) * (S.L.gz < 1 ? .8 : 1) * h / d; b.v[0] += dx * a; b.v[1] += dy * a; b.v[2] += dz * a; if (d < .27) for (let k = 0; k < 3; k++) b.v[k] += (c.hv[k] - b.v[k]) * dm; } c.cl = cl; } else c.cl = 0;
  for (const b of B) { if (b.gone || b.held || b.sl) continue; b.v[2] -= GZ * S.L.gz * h; const dr = 1 - (b.gr ? 7 : S.L.drag) * h; b.v[0] *= dr; b.v[1] *= dr; b.v[2] *= 1 - (S.L.drag - .2) * h; for (let k = 0; k < 3; k++) b.p[k] += b.v[k] * h; const u = qRot(b.q, [0, 0, 1]); b.w[0] += -u[1] * 9 * h * (b.gr ? 1 : .3); b.w[1] += u[0] * 9 * h * (b.gr ? 1 : .3); const wd = 1 - 5 * h; for (let k = 0; k < 3; k++) b.w[k] *= wd; b.q = qTurn(b.q, b.w, h); b.gr = false; }
  for (const c of S.cs) { const [hx, hy, hz] = c.hp; if (c.ph === 'mag') { tips.push([hx, hy, hz - .03, .05]); continue; } const low = hz < ZC + .4 && (c.ph === 'drop' || (c.ph === 'lift' && c.held < 0) || c.ph === 'carry' || c.ph === 'move');
  if (low) for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5, rr = .022 + .075 * c.open; tips.push([hx + Math.cos(a) * rr, hy + Math.sin(a) * rr, hz - TIP + .02 * c.open, .014]); }
  if (low && c.ph !== 'drop') tips.push([hx, hy, hz - .035, .03]); }
  for (let it = 0; it < 2; it++) {
    for (let i = 0; i < n; i++) {
      const b = B[i]; if (b.gone || b.held) continue; const p = b.p, v = b.v, R = b.r;
      if (!b.sl) {
        if (p[2] - R < ZF) { p[2] = ZF + R; if (v[2] < 0) { if (v[2] < -.6) S.ev('thud', i, -v[2]); v[2] *= -S.L.bnc; } b.gr = true; }
        if (p[0] - R < -XW) { p[0] = -XW + R; v[0] = Math.abs(v[0]) * .1; } else if (p[0] + R > XW) { p[0] = XW - R; v[0] = -Math.abs(v[0]) * .1; }
        if (p[1] - R < Y0) { p[1] = Y0 + R; v[1] = Math.abs(v[1]) * .1; } else if (p[1] + R > Y1) { p[1] = Y1 - R; v[1] = -Math.abs(v[1]) * .1; }
        if (!(p[0] < XC && p[1] < YC)) {   /* the chute's walls, and its rim, where a prize can teeter */
          const cx = clamp(p[0], -XW, XC), cy = clamp(p[1], Y0, YC), dx = p[0] - cx, dy = p[1] - cy, dxy = Math.hypot(dx, dy) || 1e-6;
          if (p[2] <= ZC) { if (dxy < R) { const nx = dx / dxy, ny = dy / dxy, vn = v[0] * nx + v[1] * ny; p[0] += nx * (R - dxy); p[1] += ny * (R - dxy); if (vn < 0) { v[0] -= nx * vn * 1.1; v[1] -= ny * vn * 1.1; } } }
          else { const dz = p[2] - ZC, d3 = Math.hypot(dxy, dz); if (d3 < R) { const nn = [dx / d3, dy / d3, dz / d3], vn = v[0] * nn[0] + v[1] * nn[1] + v[2] * nn[2]; for (let k = 0; k < 3; k++) p[k] += nn[k] * (R - d3); if (vn < 0) for (let k = 0; k < 3; k++) v[k] -= nn[k] * vn * 1.08; if (nn[2] > .5) b.gr = true; } }
        } else if (p[2] < ZC - .01) { b.gone = true; S.won.push(i); S.wk.push(b.k); S.ev('win', i); continue; }
      }
      for (const t of tips) { const d = [p[0] - t[0], p[1] - t[1], p[2] - t[2]], l = Math.hypot(...d), rr = R + t[3]; if (l < rr && l > 1e-6) { if (b.sl) { b.sl = false; b.st = 0; } const nn = d.map(x => x / l), pen = rr - l; for (let k = 0; k < 3; k++) p[k] += nn[k] * pen * .5; const vn = v[0] * nn[0] + v[1] * nn[1] + v[2] * nn[2]; if (vn < pen * 6) for (let k = 0; k < 3; k++) v[k] += nn[k] * (pen * 6 - vn) * .5; } }
    }
    for (let i = 0; i < n; i++) {
      const a = B[i]; if (a.gone) continue;
      for (let j = i + 1; j < n; j++) {
        const b = B[j]; if (b.gone || (a.sl && b.sl) || (a.held && b.held)) continue; const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], dz = a.p[2] - b.p[2], rr = a.r + b.r; if (dx * dx + dy * dy + dz * dz >= rr * rr) continue;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz) || 1e-6, nn = [dx / d, dy / d, dz / d], pen = rr - d, rv = [a.v[0] - b.v[0], a.v[1] - b.v[1], a.v[2] - b.v[2]], vn = rv[0] * nn[0] + rv[1] * nn[1] + rv[2] * nn[2];
        if (a.sl && !a.held && (Math.abs(vn) > .08 || pen > .004 || b.held)) { a.sl = false; a.st = 0; } if (b.sl && !b.held && (Math.abs(vn) > .08 || pen > .004 || a.held)) { b.sl = false; b.st = 0; }
        const wa = a.held || a.sl ? 0 : 1 / a.m, wb = b.held || b.sl ? 0 : 1 / b.m, ws = wa + wb; if (!ws) continue;
        for (let k = 0; k < 3; k++) { a.p[k] += nn[k] * pen * wa / ws * .8; b.p[k] -= nn[k] * pen * wb / ws * .8; }
        if (nn[2] > .45) a.gr = true; else if (nn[2] < -.45) b.gr = true;
        if (vn < 0) { const J = -(1 + S.L.bnc) * vn / ws; for (let k = 0; k < 3; k++) { const t = rv[k] - nn[k] * vn; a.v[k] += nn[k] * J * wa - t * .25 * wa / ws; b.v[k] -= nn[k] * J * wb - t * .25 * wb / ws; } if (-vn > .7) S.ev('thud', i, -vn); }
      }
    }
  }
  for (const b of B) { if (b.gone || b.held || b.sl) continue; if (b.v[0] * b.v[0] + b.v[1] * b.v[1] + b.v[2] * b.v[2] < .0016 && b.w[0] * b.w[0] + b.w[1] * b.w[1] + b.w[2] * b.w[2] < .4) { b.st += h; if (b.st > .35) { b.sl = true; b.v = [0, 0, 0]; b.w = [0, 0, 0]; } } else b.st = 0; }
}
/** the try is over when the claw is home with nothing in it and the heap has stopped */
const still = S => S.c.ph === 'rest' && (S.c.t > 2.5 || S.b.every(b => b.gone || b.sl));

const HOW = { goal: 'Steer the claw over a prize and drop it. Whatever falls down the chute is yours.',
  keys: [['W A S D', 'Steer the claw. The arrow keys too'], ['Space', 'Drop it'], ['Space', 'Popcorn: once to lower it, again to close it'], ['Hold Space', 'Magnet: pull prizes up. Let go over the chute']],
  mouse: [['Point', 'The claw follows'], ['Click', 'Drop it. Popcorn: click again to close it'], ['Hold the button', 'Magnet: pull prizes up. Let go over the chute']],
  touch: [['Drag anywhere', 'Steer the claw', 'drag'], ['The Drop button', 'Let it down', 'tap'], ['The same button', 'Popcorn: close the claw. Magnet: on, then off', 'tap']],
  two: { keys: [['W A S D and Space', 'Two claws: player 1'], ['← ↑ ↓ → and Enter', 'Two claws: player 2. Or the mouse'], ['Take turns', 'In the other games']], touch: [['Your own half', 'Two claws: drag on your side, with your own Drop button', 'drag'], ['Take turns', 'In the other games', 'tap']] },
  tips: ['The dark oval under the claw is where it lands.', 'Wait until the claw stops swinging, then drop.', 'Go for a prize on top, with nothing leaning on it.', 'On a drop in the song the claw turns gold for a moment and grips much harder.'] };
function create(o) {
  let S = null, M = null, acc = 0, TH = 'plush', pend = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const shelf = () => { try { const a = JSON.parse(keep.get('claw-shelf') || '[]'); return Array.isArray(a) ? a.filter(k => KINDS[k]) : []; } catch (e) { return []; } };
  const shelfLine = () => { const a = shelf(); if (!a.length) return ''; const n = {}; a.forEach(k => { n[k] = (n[k] || 0) + 1; }); return `<p>On your shelf: ${Object.keys(n).sort((x, y) => KINDS[y].pts - KINDS[x].pts).map(k => `${n[k]} ${KINDS[k].short}${n[k] > 1 && !/s$/.test(KINDS[k].short) ? 's' : ''}`).join(', ')}.</p>`; };
  const U = table(o, { id: 'claw', short: q => { TRIES = q ? 3 : 5; }, name: 'Claw machine', modes: MODES, how: HOW, practice: 'Practice, no limit', get pad() { return duo() ? { 12: 'w', 13: 's', 14: 'a', 15: 'd', 0: ' ', 1: ' ' } : {}; }, pad2: { 12: 'ArrowUp', 13: 'ArrowDown', 14: 'ArrowLeft', 15: 'ArrowRight', 0: 'Enter', 1: 'Enter' }, challenge: 'Easy grips hard and barely swings; Hard grips weakly and swings more, so prizes slip; Pro also gives you twelve seconds a try and a tightly packed pit.',
    onChallenge: () => { if (S && (S.phase === 'free' || !U.on())) { S.cl = rl(U.ch()); } bar(); },
    get extra() { return U && U.guest ? '' : `<p>Machine: ${THEMES[THI(TH)].name}, in ${THEMES[THI(TH)].room}. ${THEMES[THI(TH)].twist}</p><div class="lv th">${THEMES.map(t => `<button type="button" data-do="th:${t.id}"${t.id === TH ? ' class="on"' : ''}>${t.short}</button>`).join('')}</div>`; },
    press(k) { const m = /^th:(\w+)$/.exec(k); if (!m || !THEMES.some(t => t.id === m[1])) return; theme(m[1], true); U.menu(S && S.phase === 'over' ? 'again' : ''); },
    looksTitle: 'Machine colors', looks: [['Cherry', '#A3182A', '#D9A441', '#FF6FB0'], ['Mint', '#2F9A80', '#E8E2D0', '#7FF5D8'], ['Grape', '#55247E', '#E0B84A', '#C98BFF'], ['Sky', '#2C68B0', '#E6E8EE', '#8FD8FF'], ['Lemon', '#E0B83A', '#2A2A2E', '#FFF08A'], ['Midnight', '#1A2140', '#C0C4D0', '#FF7AA8'], ['Peach', '#E0845E', '#F3E6D8', '#FFB38A']],
    motion: 'Tilt the phone to steer the claw, then flick it down to drop.', swing: s => { if (mine()) press(0, true); }, cpu: 'Against the computer:', solo: 'By yourself, for your best haul', two: 'Two players here', friend: true,
    colors: { pt1: '#FFF2F6', pt2: '#E2C4D2', pbg: '22,10,24', pac: '#FF7AB0', pon: '#2A0716' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key,
    note: why => { if (why !== 'again' || !S) return shelfLine(); const t = S.score; return (U.who.length < 2 ? `<p>${t[0]} points from ${S.prizes[0].length} ${S.prizes[0].length === 1 ? 'prize' : 'prizes'}${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`) + shelfLine(); } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = '.claw .pl small{font-variant-numeric:tabular-nums}.claw .cd{position:absolute;right:calc(var(--ir,0px) + 14px);bottom:calc(var(--ib,0px) + 14px);min-width:96px;min-height:64px;padding:0 22px;border-radius:32px;border:0;background:rgba(var(--pbg),.88);box-shadow:inset 0 0 0 2px var(--pac);color:var(--pt1);font:inherit;font-size:19px;font-weight:700;letter-spacing:.02em}.claw .cd.gold{background:#C9971E;color:#241402;box-shadow:inset 0 0 0 2px #FFE7A0}.claw.up .ht{bottom:calc(var(--ib,0px) + 96px);max-width:calc(100% - 40px)}.claw:not(.up) .ht{left:calc(var(--il,0px) + 14px);translate:none;bottom:auto;top:calc(var(--it,0px) + 84px);max-width:min(230px,26%);text-align:left}'; st.textContent += '.claw .lv.th{flex-wrap:wrap}.claw .lv.th button{flex:1 0 28%}.claw .lv.th button.on{background:var(--pt2);color:#111;font-weight:700}.claw .gd span{position:absolute;translate:-50% -100%;padding:6px 11px;border-radius:14px;background:rgba(var(--pbg),.9);box-shadow:inset 0 0 0 1.5px var(--pac);color:var(--pt1);font-size:13.5px;font-weight:600;white-space:nowrap;pointer-events:none}.claw .cd.c2{display:none}.claw.duo .cd{right:auto;left:calc(var(--il,0px) + 14px);bottom:calc(var(--ib,0px) + 74px)}.claw.duo .cd.c2{display:block;left:auto;right:calc(var(--ir,0px) + 14px);box-shadow:inset 0 0 0 2px #7FC4FF}.claw .cd[hidden]{display:none!important}.claw .gd .g2{translate:-50% 0}.claw .gd .g3{left:auto;top:auto;right:calc(var(--ir,0px) + 12px);bottom:calc(var(--ib,0px) + 88px);translate:none}'; U.root.append(st);
  /* the first try on this phone: what to do, shown on the machine itself. 0: steer (with arrows round the claw), 1: now Drop; -1: done */
  const gd = document.createElement('div'); gd.className = 'gd'; gd.hidden = true; gd.innerHTML = '<span class="g1"></span><span class="g2">Its shadow: where it lands</span><span class="g3">Then press Drop</span>'; U.root.append(gd);
  let guide = keep.get('claw-guided') ? -1 : 0, gFrom = null; const guiding = () => guide >= 0 && mine() && S.phase === 'move';
  const cd = document.createElement('button'); cd.type = 'button'; cd.className = 'cd'; cd.textContent = 'Drop'; cd.hidden = true; U.root.append(cd);
  const cd2 = cd.cloneNode(true); cd2.classList.add('c2'); U.root.append(cd2); [cd, cd2].forEach((b, i) => { b.addEventListener('pointerdown', e => { e.stopPropagation(); }); b.addEventListener('click', e => { e.stopPropagation(); if (md() === 'magnet') { if (mine()) S.mag = !S.mag; } else press(i, true); }); });
  const { G, snd } = U, RM = room(G, CAM), B = o.base || 'games/', TX = {};
  /** a machine's pictures, loaded only when it is first picked */
  const tex = id => TX[id] || (TX[id] = Object.fromEntries(['base', 'glow', 'near', 'mask', 'refl'].map(k => [k, G.texture(B + THEMES[THI(id)].pic + '-' + k + '.jpg')])));
  /** change machines: its room, its prizes and its twist; saved on this phone unless it is only a friend's (party) */
  function theme(id, save) { if (!THEMES.some(t => t.id === id)) id = 'plush'; if (save) keep.set('claw-theme', id); if (id === TH && M) return; if (save && U.on() && U.net && S.phase !== 'over') { pend = id; U.say('That machine is next game', 1400); return; } TH = id; pend = null; tex(TH); S.cl = rl(Math.max(0, CHK.indexOf(S.ck))); if (!U.on() || !['sim', 'show', 'wait'].includes(S.phase)) fill((Math.random() * 1e9) | 0); }
  const flicker = () => { const a = Math.sin(time * 17.3) * Math.sin(time * 5.1 + 1) * Math.sin(time * 2.3); return a > .5 ? .3 : a > .4 ? .65 : 1; };
  const rl = ch => Object.assign(rules(ch, TH), { md: md() }), bk = () => 'claw-best-' + (odd() ? md() + '-' : '') + (on() ? U.challenge : 'normal');
  const fresh = () => ({ turn: 0, score: [0, 0], tries: [0, 0], prizes: [[], []], phase: 'free', t: 0, timer: 0, pow: 0, auto: 2, far: null, cpu: null, best: +keep.get(bk()) || 0, cl: rl(on() ? U.ch() : 1), ck: on() ? U.challenge : 'normal', last: null, mag: false, live: 0, dn: false, pk: 0 }), on = () => U && U.on(), md = () => on() ? U.run : 'five', duo = () => on() && md() === 'duel' && U.mode === 'two', odd = () => md() !== 'five', tries = () => U.free ? 1e9 : md() === 'five' ? TRIES : TR[md()] || 5;
  TH = (v => THEMES.some(t => t.id === v) ? v : 'plush')(keep.get('claw-theme'));
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'move' && !me().cpu && !me().far && !U.open(), hands = () => U.on() && !me().cpu && !me().far && !U.open(), watch = () => on() && odd() && !!me().far;   /* a friend's odd game isn't worked out here: their phone says where everything is */
  const J = [null, null]; let tg = null, seen = null, sentI = [];
  let time = 0, flash = 0, shake = 0, chase = 0, thudT = 0, sent = 0, newOn = -1, newT = 0;
  // ---- the heap: made from a seed, sent whole between phones after every try
  const ev = (k, i, v) => {
    if (k === 'thud') { if (time - thudT > .05) { thudT = time; snd.noise(clamp(v * .03, .01, .05), 240, .08, { type: 'lowpass', to: 120 }); } }
    else if (k === 'stop') snd.noise(.05, 320, .08, { type: 'lowpass', to: 140 });
    else if (k === 'lift') { snd.noise(.07, 2600, .04, { type: 'highpass' }); snd.tone(.03, 180, .5, { to: 330, type: 'triangle' }); }
    else if (k === 'grab') { snd.noise(.06, 600, .14, { type: 'lowpass', to: 220 }); if (S.phase === 'sim' && on() && v) setTimeout(() => { if (U.on()) U.say('Caught it by the tag!', 1200); }, 200); }
    else if (k === 'miss') { snd.tone(.035, 300, .22, { to: 190 }); if (S.phase === 'sim' && on()) U.say(i == null ? 'Nothing but air' : 'Just fluff', 1100); }
    else if (k === 'hop' || k === 'kickup') snd.tone(k === 'hop' ? .03 : .05, k === 'hop' ? 260 : 120, .12, { to: k === 'hop' ? 420 : 60, type: 'triangle' });
    else if (k === 'punch') { snd.noise(.10, 420, .09, { type: 'lowpass', to: 180 }); shake = Math.max(shake, .35); if (U.on()) U.say(['Pow', 'Biff', 'Bonk'][Math.random() * 3 | 0], 500); }
    else if (k === 'kick') snd.tone(.045, 320, .14, { to: 520, type: 'square' });
    else if (k === 'free') { snd.tone(.05, 560, .3, { to: 170, type: 'triangle' }); if (U.on()) U.say('It fought its way out!', 1300); }
    else if (k === 'bump' || k === 'knock') { snd.noise(.12, 900, .1, { to: 300 }); snd.tone(.05, 1300, .2, { to: 900 }); shake = Math.max(shake, .4); if (k === 'knock') U.say('Knocked loose!', 900); }
    else if (k === 'slip') { snd.tone(.05, 560, .3, { to: 170, type: 'triangle' }); if (S.phase === 'sim' && on()) U.say('It slipped!', 1100); }
    else if (k === 'win') { flash = 1; shake = .5; if (U.on() && md() === 'magnet') { const kk = M.b[i].k; if (U.free) { S.score[0] += KINDS[kk].pts; S.prizes[0].push(kk); } else S.live += KINDS[kk].pts; bar(); } else if (S.phase === 'duel') scored(i); [[784, .09, .5], [988, .08, .5], [1175, .08, .6], [1568, .07, .9]].forEach(([f, vv, l], j) => snd.tone(vv, f, l, { type: 'sine', atk: .004, at: j * .07 })); }
  };
  const pack = () => M.b.map(b => [b.k, b.r, ...b.p, ...b.q, b.gone ? 1 : 0]);
  function adopt(H) { if (!Array.isArray(H)) return; const b = H.filter(x => Array.isArray(x) && x.length >= 10 && KINDS[x[0] | 0]).slice(0, 60).map(x => ({ k: x[0] | 0, r: clamp(+x[1] || .07, .05, .1), m: 1, p: [clamp(+x[2], -XW, XW), clamp(+x[3], Y0, Y1), clamp(+x[4], ZF - .1, ZG)], q: [+x[5] || 0, +x[6] || 0, +x[7] || 0, +x[8] || 1], v: [0, 0, 0], w: [0, 0, 0], st: 0, sl: true, gr: false, held: false, gone: !!x[9], seed: 0, by: -1 })); b.forEach((x, i) => { x.m = x.r * x.r * x.r * 2000; x.seed = (i * 7.31) % 40; }); M = sim(b, 1, S.cl, ev); }
  const fill = seed => { M = sim(heap(seed, S.cl), seed + 1, S.cl, ev); acc = 0; if (md() === 'duel' && U.who.length > 1) { M.cs[0].x = -.05; M.cs.push(claw0(.25, .5)); } };
  function bar() {
    if (!U.on()) return; const m = md(), N = tries(), sec = `${Math.ceil(Math.max(0, S.timer))} s left`, pz = i => `${S.prizes[i].length} ${S.prizes[i].length === 1 ? 'prize' : 'prizes'}`;
    U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i] + (m === 'magnet' && i === S.turn ? S.live : 0), small: S.phase === 'over' ? pz(i) : U.free ? `Practice · ${pz(i)}` : S.phase === 'duel' ? (i ? pz(i) : sec) : i === S.turn && S.phase === 'move' && !w.far ? sec + (S.pow > 0 ? ' · gold!' : '') : U.who.length < 2 || i === S.turn ? `${m === 'magnet' ? 'Turn' : 'Try'} ${Math.min(N, S.tries[i] + (S.phase === 'show' || S.phase === 'sim' ? 0 : 1))} of ${N}` + (S.prizes[i].length ? ` · ${S.prizes[i].length} won` : '') + (U.who.length < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHK.indexOf(S.ck)] : '') : S.tries[i] >= N ? 'Done' : 'Next', on: U.who.length > 1 && i === S.turn && S.phase !== 'over' && S.phase !== 'duel' })));
    const T = U.touch, tip = { five: T ? 'Drag anywhere to steer the claw: up the screen sends it to the back. Its shadow shows where it lands. Then press Drop.' : 'Point, or W A S D, to steer the claw. Its shadow shows where it lands. Click or Space drops it.', fight: 'They hit back. You can steer on the way down too, and once you have one, push the way the arrows point.', magnet: T ? 'Drag to steer. The button turns the magnet on and off.' : 'Hold Space or the button to pull prizes up. Carry them to the chute and let go.', pop: 'Drop once to lower the claw. When the toys jump up into it, press again.', duel: duo() ? (T ? 'Drag on your own side.' : 'Player 1: W A S D and Space. Player 2: arrows and Enter, or the mouse.') : 'Most points in a minute. Bump the other claw to shake its prize loose.' }[m];
    U.hint(S.phase === 'duel' ? (S.timer > DUEL - 7 && !U.free ? tip : '') : S.phase !== 'move' || S.tries[S.turn] > 0 || guiding() && m === 'five' ? '' : me().far ? `${me().name} is steering.` : me().cpu ? '' : tip); btns();
  }
  /** the Drop buttons: yours while there is something to press */
  const btns = () => { const m = md(), c = M && M.c, w8 = hands() && S.phase === 'sim' && c.ph === 'wait', d = S.phase === 'duel' && !U.open(), tx = m === 'magnet' ? (S.mag ? 'Let go' : 'Magnet on') : w8 ? 'Close' : 'Drop'; U.root.classList.toggle('duo', duo() && d && U.touch); const h = !(mine() || w8 || d); if (cd.hidden !== h) cd.hidden = h; if (cd2.hidden === (duo() && d && U.touch)) cd2.hidden = !cd2.hidden; if (cd.textContent !== tx) cd.textContent = tx; cd.classList.toggle('gold', S.pow > 0 || m === 'magnet' && S.mag); cd2.classList.toggle('gold', S.pow > 0); };
  const state = () => ({ who: U.who.map(w => w.name), turn: S.turn, score: S.score.slice(), tries: S.tries.slice(), prizes: S.prizes.map(p => p.slice()), phase: S.phase === 'over' ? 'over' : 'ready', th: TH, heap: pack(), ch: U.challenge, md: U.run });
  function load(m) { S.turn = m.turn ? 1 : 0; S.score = (m.score || [0, 0]).map(v => clamp(v | 0, 0, 99999)); S.tries = (m.tries || [0, 0]).map(v => clamp(v | 0, 0, 9)); S.live = 0; S.best = +keep.get(bk()) || 0; S.prizes = (m.prizes || [[], []]).map(p => (Array.isArray(p) ? p : []).filter(k => KINDS[k]).slice(0, 90)); S.phase = m.phase === 'over' ? 'over' : 'ready'; S.ck = U.challenge; if (typeof m.th === 'string' && m.th !== TH) theme(m.th, false); S.cl = rl(U.ch()); S.t = 0; if (m.heap) adopt(m.heap); bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your try' : me().name, 1000); }
  /** two claws at once: whose prize that was */
  function scored(i) { const b = M.b[i], K = KINDS[b.k], w = U.who.length < 2 ? 0 : b.by >= 0 ? b.by : Math.hypot(M.cs[0].x - HX, M.cs[0].y - HY) < Math.hypot(M.cs[1].x - HX, M.cs[1].y - HY) ? 0 : 1; S.score[w] += K.pts; S.prizes[w].push(b.k); bar(); U.say(`${U.who.length > 1 ? U.who[w].name + ': ' : ''}${K.short}, +${K.pts}`, 1100); }
  const keepWon = w => { if (!w.length) return; const a = shelf(); a.push(...w); keep.set('claw-shelf', JSON.stringify(a.slice(-60))); newOn = a.length - 1; newT = 0; shelfNow = a.slice(-60); };
  function start() { if (pend) { TH = pend; pend = null; tex(TH); } S = fresh(); fill((Math.random() * 1e9) | 0); S.phase = 'ready'; J[0] = J[1] = tg = seen = null; held.clear(); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net && md() !== 'duel' ? U.who[0].name : 'Ready', 900); }
  function stop() { S = fresh(); J[0] = J[1] = tg = seen = null; held.clear(); cd.hidden = cd2.hidden = true; fill((Math.random() * 1e9) | 0); }
  // ---- a try: steer, drop, and the pit does the rest
  /** the button, whatever it does in this game. who: which player's (two claws), dn: pressed, or let go again */
  function press(who, dn) {
    if (S.phase === 'duel') { const c = M.cs[who] || M.cs[0]; if (dn && !U.open() && c.ph === 'move') { c.ph = 'drop'; c.t = 0; c.held = -1; c.H = 0; c.jx = c.jy = 0; c.gold = S.pow > 0; snd.wake(); snd.tone(.05, 430 + who * 90, .55, { to: 230, type: 'triangle' }); } return; }
    if (md() === 'magnet') { S.dn = dn && mine(); return; } if (!dn) return; if (mine()) drop(); else if (hands() && S.phase === 'sim' && M.c.ph === 'wait') { M.c.ph = 'close'; M.c.t = 0; snd.noise(.10, 1800, .06, { type: 'highpass' }); btns(); }
  }
  function drop() {
    if (guide >= 0 && mine()) { guide = -1; gd.hidden = true; keep.set('claw-guided', '1'); }
    if (S.phase !== 'move') return; const c = M.c, d = { x: c.x, y: c.y, vx: c.vx, vy: c.vy, ox: c.ox, oy: c.oy, ovx: c.ovx, ovy: c.ovy, seed: (Math.random() * 1e9) | 0, gold: S.pow > 0 };
    if (U.net && o.send && !me().cpu) o.send({ k: 'drop', d }); begin(d);
  }
  function begin(d) {
    const c = M.c; for (const k of ['x', 'y', 'vx', 'vy', 'ox', 'oy', 'ovx', 'ovy']) c[k] = +d[k] || 0; c.x = clamp(c.x, -XW + .06, XW - .06); c.y = clamp(c.y, Y0 + .06, Y1 - .06); c.jx = c.jy = 0;
    M.r = rng(d.seed | 0); c.gold = !!d.gold; c.ph = 'drop'; c.t = 0; c.held = -1; c.H = 0; c.f = null; c.pu = .3; M.won = []; M.wk = []; S.phase = 'sim'; S.t = 0; S.pow = 0; if (md() !== 'fight') J[0] = null; acc = 0; if (U.on()) S.tries[S.turn]++; bar(); snd.wake();
    snd.tone(.05, 430, .55, { to: 230, type: 'triangle' }); if (c.gold && U.on()) U.say('Power grip!', 900); if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate(14);
  }
  function settled() {   /* the claw is home and the heap is still: whoever ran this try says how it went */
    calm(M); const w = M.wk.slice(); if (!U.on()) { S.phase = 'free'; S.auto = 2 + Math.random() * 2; if (M.b.filter(b => !b.gone).length < 20) fill((Math.random() * 1e9) | 0); return; }
    if (U.net && o.send && !me().far) o.send({ k: 'rest', heap: pack(), won: w }); if (!me().far) result(w); else { S.phase = 'wait'; S.t = 0; }
  }
  function result(w) {
    S.phase = 'show'; S.t = 0; const pts = w.reduce((s, k) => s + KINDS[k].pts, 0); S.score[S.turn] += pts; S.live = 0; S.prizes[S.turn].push(...w); bar();
    if (!me().cpu && !me().far) keepWon(w);
    U.say(w.length > 1 ? `${w.length} prizes, +${pts}` : w.length ? `${KINDS[w[0]].name}! +${pts}` : md() === 'magnet' ? 'Nothing down the chute' : M.c.H > 0 ? 'So close' : 'No prize this time', 1600, true);
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length, N = tries(); if (S.tries.slice(0, n).every(v => v >= N)) return over(); if (M.b.filter(b => !b.gone).length < 16) rain(M, 10);
    let t = S.turn; do t = (t + 1) % n; while (S.tries[t] >= N); S.turn = t; S.phase = 'ready'; S.t = 0; S.cpu = null; bar(); if (n > 1) U.say(me().you && U.net ? 'Your try' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    S.phase = 'over'; cd.hidden = cd2.hidden = true; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set(bk(), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 ? 1600 : 600);
  }
  // ---- the computer: picks a prize it likes the look of, steers over it, lets the swing settle, drops
  function plan(lv, not) {
    const L = LV[lv] || LV.normal, c = M.c; let best = null, bs = -1;
    M.b.forEach((b, i) => { if (b.gone || b.held || (b.p[0] < XC + .04 && b.p[1] < YC + .04) || not && Math.hypot(b.p[0] - not.x, b.p[1] - not.y) < .16) return; let crowd = 0; M.b.forEach((o2, j) => { if (j !== i && !o2.gone && Math.hypot(o2.p[0] - b.p[0], o2.p[1] - b.p[1]) < b.r + o2.r - .01 && o2.p[2] + o2.r > b.p[2] + b.r * .2) crowd++; });
      const s = Math.pow(KINDS[b.k].pts, .5) * Math.pow(.7, crowd) * (1 + (b.p[2] - ZF) * 3) * (1.2 - Math.hypot(b.p[0] - HX, b.p[1] - HY) * .5) * (1 - L.pick + L.pick * Math.random() * .3 + (1 - L.pick) * Math.random()); if (s > bs) { bs = s; best = b; } });
    const g = () => (Math.random() + Math.random() + Math.random() - 1.5) * 1.4; return { x: best ? clamp(best.p[0] + g() * L.err, -XW + .062, XW - .062) : 0, y: best ? clamp(best.p[1] + g() * L.err, Y0 + .062, Y1 - .062) : .4, t: 0, settle: 0, L };
  }
  function steer(tx, ty, dt, c = M.c) {
    const dx = tx - c.x, dy = ty - c.y; c.jx = clamp(dx * 9 - c.vx * 2.2, -1, 1); c.jy = clamp(dy * 9 - c.vy * 2.2, -1, 1); if (Math.abs(dx) < .002) c.jx *= .3; if (Math.abs(dy) < .002) c.jy *= .3;
    return Math.hypot(dx, dy) < .005 && Math.hypot(c.vx, c.vy) < .02;
  }
  function cpuTick(dt, lv, q = M.c, st = S, go = null) {
    if (!st.cpu) st.cpu = plan(lv, go && M.cs.length > 1 ? M.cs[M.cs[0] === q ? 1 : 0] : null); const p = st.cpu; p.t += dt; if (p.t < .6) return; const there = steer(p.x, p.y, dt, q);
    if (there || go && p.t > 5) { p.settle += dt; const sway = Math.hypot(q.ox, q.oy); if ((p.settle > .3 && sway < .004 + (1 - p.L.wait) * .02) || p.settle > (go ? .9 : 2.5) || (S.pow > 0 && p.L.wait > .5) || S.timer < 1.2) { q.jx = q.jy = 0; st.cpu = null; if (go) go(); else if (U.on()) drop(); else begin({ x: q.x, y: q.y, vx: q.vx, vy: q.vy, ox: q.ox, oy: q.oy, ovx: q.ovx, ovy: q.ovy, seed: (Math.random() * 1e9) | 0, gold: false }); } }
  }
  /** the computer with a magnet: over the richest corner, on, wait, home, off */
  function cpuMag(dt, lv) {
    const c = M.c, L = { easy: [.05, 1.2, .8], normal: [.03, 1, 1], hard: [.015, .85, 1.2] }[lv] || [.03, 1, 1]; let p = S.cpu;
    if (!p) { let best = null, bv = 0; for (const b of M.b) { if (b.gone || b.p[0] < XC + .06 && b.p[1] < YC + .06) continue; let v = 0; for (const q of M.b) { if (q.gone) continue; const d = Math.hypot(q.p[0] - b.p[0], q.p[1] - b.p[1]); if (d < .16) v += Math.sqrt(KINDS[q.k].pts) * (1 + 2 * (q.p[2] - ZF)); } v *= .7 + .6 * Math.random(); if (v > bv) { bv = v; best = b; } } p = S.cpu = { st: 'go', t: 0, x: best ? best.p[0] + (Math.random() - .5) * L[0] * 3 : .1, y: best ? best.p[1] + (Math.random() - .5) * L[0] * 3 : .4 }; }
    p.t += dt; if (p.st === 'go') { steer(p.x, p.y, dt); if (Math.hypot(p.x - c.x, p.y - c.y) < .03 && p.t > .5) { p.st = 'up'; p.t = 0; S.mag = true; } } else if (p.st === 'up') { steer(p.x, p.y, dt); if (p.t > L[1]) { p.st = 'home'; p.t = 0; } }
    else if (p.st === 'home') { steer(HX, HY, dt); if (Math.hypot(HX - c.x, HY - c.y) < .02 && Math.hypot(c.ox, c.oy) < .015 || p.t > 7) { p.st = 'let'; p.t = 0; S.mag = false; } } else { c.jx = c.jy = 0; if (p.t > .8) S.cpu = null; }
  }
  /** the computer in the other odd pits: leaning against the kicks, and closing the claw on something that jumps into it. It is as slow to see it as its level says */
  function cpuHand(dt, lv) {
    const c = M.c, slow = { easy: .5, normal: .34, hard: .2 }[lv] || .34; if (md() === 'fight') { if (c.f && c.f.on && c.f.k > slow) { c.jx = -c.f.d[0]; c.jy = -c.f.d[1]; } else if (c.ph === 'drop' && S.aimAt) steer(S.aimAt[0], S.aimAt[1], dt); else c.jx = c.jy = 0; }
    else if (md() === 'pop' && c.ph === 'wait') { const [hx, hy, hz] = hub(c), tz = hz - TIP, b = M.b.find(b => !b.gone && Math.hypot(b.p[0] - hx, b.p[1] - hy) < b.r * (lv === 'easy' ? .95 : lv === 'hard' ? .55 : .75) && b.p[2] + b.r * .4 > tz && b.p[2] < hz - .02 && b.v[2] < 1); S.pk = b ? S.pk + dt : 0; if (S.pk > (lv === 'hard' ? .01 : lv === 'easy' ? .06 : .03) && c.t > .6) { S.pk = 0; c.ph = 'close'; c.t = 0; } }
  }
  // ---- the live things, made of the painter's shapes
  const CHR = [.82, .82, .86, .14], DK = [.05, .05, .06, .4], RUB = [.08, .08, .09, .8], RED = [.85, .08, .1, .22];
  const KM = [], km = k => KM[k] || (KM[k] = (m => ({ fur: G.mesh(KINDS[k].toy ? m.fur : join(m.fur, TAG)), face: G.mesh(m.face) }))(KINDS[k].make()));   /* each prize's shapes, made the first time it is seen */
  const look_ = (K, seed) => K.gold ? { shine: 1.4 } : K.toy ? { shine: 1.15, rock: .015, seed } : { rock: .2, seed, shine: .3 };
  const hubM = G.mesh(lathe([[0, -.024, CHR], [.024, -.024, CHR], [.03, -.016, CHR], [.03, .026, CHR], [.024, .04, CHR], [.009, .046, DK], [.009, .062, DK], [0, .064]], 32));
  const prongM = G.mesh(join(strut([0, 0, 0], [.018, 0, -.05], .0055, .0042, CHR), strut([.018, 0, -.05], [-.002, 0, -.088], .005, .004, CHR), blob(.0075, RUB, [1, 1, 1], [-.004, 0, -.09])));
  /* the fighting toys' boxing gloves, and the magnet: a bar bent into a horseshoe */
  const GLV = [.80, .06, .08, .25], gloveM = G.mesh(join(blob(.36, GLV, [.95, 1.1, .95], [0, 0, 0], null, 3), blob(.17, GLV, [.8, 1.2, .9], [-.27, -.08, .16]), torus(.20, .075, () => C(.95, .94, .90, .7), [0, .36, 0], qAxis(1, 0, 0, Math.PI / 2))));
  const horse = () => { const o = { a: [], n: [], c: [], i: [] }, path = [], R = .042, hx = .013, hy = .020; for (let i = 0; i <= 6; i++) path.push([-R, -.052 + i / 6 * .052, 0]); for (let i = 1; i < 20; i++) { const a = Math.PI - i / 20 * Math.PI; path.push([Math.cos(a) * R, Math.sin(a) * R, 0]); } for (let i = 0; i <= 6; i++) path.push([R, -i / 6 * .052, 0]);
    const n = path.length, m = 20; path.forEach((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(n - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / l, (b[1] - a[1]) / l], N = [-t[1], t[0]], tip = i < 3 || i > n - 4, col = tip ? [.80, .81, .84, .2] : [.78, .05, .07, .22]; for (let j = 0; j <= m; j++) { const u = j / m * Math.PI * 2, cu = Math.cos(u), su = Math.sin(u), e = .5, X = Math.sign(cu) * Math.pow(Math.abs(cu), e) * hx, Y = Math.sign(su) * Math.pow(Math.abs(su), e) * hy; o.a.push(p[0] + N[0] * X, Y, p[1] + N[1] * X); const nx = Math.sign(cu) * Math.pow(Math.abs(cu), 1.5) / hx, ny = Math.sign(su) * Math.pow(Math.abs(su), 1.5) / hy, q = Math.hypot(nx, ny) || 1; o.n.push(N[0] * nx / q, ny / q, N[1] * nx / q); o.c.push(...col); } });
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < m; j++) { const a = i * (m + 1) + j, b = a + m + 1; o.i.push(a, a + 1, b, b, a + 1, b + 1, a, b, a + 1, b, b + 1, a + 1); } for (const i of [0, n - 1]) { const s = o.a.length / 3, p = path[i]; o.a.push(p[0], 0, p[1]); o.n.push(0, 0, -1); o.c.push(.8, .81, .84, .2); for (let j = 0; j <= m; j++) { const q = (i * (m + 1) + j) * 3; o.a.push(o.a[q], o.a[q + 1], o.a[q + 2]); o.n.push(0, 0, -1); o.c.push(.8, .81, .84, .2); } for (let j = 1; j <= m; j++) o.i.push(s, s + j, s + j + 1, s, s + j + 1, s + j); } return o; };
  const magM = G.mesh(at(horse(), [0, 0, -.052]));
  const gloves = (b, i, held) => { const f = held && M.c.f, u = f && f.on ? 1 : 0, s = b.seed + time * (u ? 23 : 3), pn = b.pn || 0; for (const e of [-1, 1]) { const up = pn * (e < 0 ? 1.15 : .6) + (u ? .5 + .5 * Math.sin(s + e * 1.6) : 0), off = [e * (1.0 - .2 * up), -.42 - .28 * (u ? Math.sin(s * 1.1 + e) : 0), -.12 + .06 * Math.sin(s + e) + up * 1.05], q = qRot(b.q, off); G.draw(gloveM, pose([b.p[0] + q[0] * b.r, b.p[1] + q[1] * b.r, b.p[2] + q[2] * b.r], qMul(b.q, qMul(qAxis(0, 1, 0, e * .25), qAxis(1, 0, 0, -.5 - up * .8))), b.r * (e < 0 ? 1 : 1)), { shine: .8 }); } };
  const carM = G.mesh(join(crate(.032, .03, .018, DK), crate(.012, .012, .006, CHR, [0, 0, -.022]))), rodM = G.mesh(spin(lathe([[.0065, 0, CHR], [.0065, .74, CHR], [0, .74]], 14), qAxis(1, 0, 0, -Math.PI / 2)));
  const cableM = G.mesh(lathe([[.0016, 0, DK], [.0016, 1, DK], [0, 1]], 6)), stickM = G.mesh(join(lathe([[.007, 0, DK], [.006, .07, DK], [0, .07]], 14), blob(.021, RED, [1, 1, 1], [0, 0, .085]))), btnM = G.mesh(lathe([[0, 0, RED], [.034, 0, RED], [.034, .01, RED], [.028, .018, RED], [.014, .022, RED], [0, .023]], 36));
  const SL = Math.atan2(.07, .22), QP = qAxis(1, 0, 0, SL), STK = [-.18, -.11, .94], BTN = [.14, -.11, .94], SHX = [.10, .22, .34], SHZ = [.266, .506];
  let shelfNow = shelf();
  /* the lights the glow picture holds, chasing round the machine on the kick, and the glass's own reflections laid over the plush: both added
     onto the picture by a small program of the game's own, with the room's corners where the painter's plate puts them */
  const gl = G.gl, OV = (() => { const p = gl.createProgram(); for (const [t, s] of [[gl.VERTEX_SHADER, '#version 300 es\nin vec2 p; uniform vec4 A, B; out vec2 U; void main(){ U = vec2(p.x*.5 + .5, .5 - p.y*.5); gl_Position = vec4(A.x*p.x + A.y*p.y + B.x, A.z*p.x + A.w*p.y + B.y, 0., 1.); }'], [gl.FRAGMENT_SHADER, '#version 300 es\nprecision mediump float; in vec2 U; out vec4 o; uniform sampler2D T; uniform float mode, ph, k, gain; uniform vec2 Cc; void main(){ vec3 c = texture(T, U).rgb; if (mode < .5){ vec2 d = U - Cc; float a = atan(d.y, d.x), w = pow(.5 + .5*cos(a*9. - ph), 3.); float L = max(c.r, max(c.g, c.b)), b = smoothstep(.35, .8, L); c *= mix(.75 + .25*k, .3 + 1.4*w*(.6 + .4*k), b); } o = vec4(c*gain, 1.); }']]) { const x = gl.createShader(t); gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS) && !gl.isContextLost()) console.warn('Claw: ' + gl.getShaderInfoLog(x)); gl.attachShader(p, x); } gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
    const u = {}; for (const n of ['A', 'B', 'T', 'mode', 'ph', 'k', 'gain', 'Cc']) u[n] = gl.getUniformLocation(p, n); const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0); gl.bindVertexArray(null); return { p, u, v }; })();
  const cc = (() => { const q = RM.pic(0, 0, 1.45); return [.5 + q[0] / (2 * CAM.tx), .5 - q[1] / (2 * CAM.ty)]; })();
  function over_(tex, mode, gain, k) {
    if (!tex.ok) return; gl.useProgram(OV.p); gl.disable(gl.DEPTH_TEST); gl.depthMask(false); gl.enable(gl.BLEND); gl.blendFunc(gl.ONE, gl.ONE); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, tex.t); gl.uniform1i(OV.u.T, 0);
    gl.uniform4fv(OV.u.A, RM.A); gl.uniform4f(OV.u.B, RM.B[0], RM.B[1], 0, 0); gl.uniform1f(OV.u.mode, mode); gl.uniform1f(OV.u.ph, chase * 1.1 + time * .6); gl.uniform1f(OV.u.k, k); gl.uniform1f(OV.u.gain, gain); gl.uniform2f(OV.u.Cc, cc[0], cc[1]); gl.bindVertexArray(OV.v); gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4); gl.bindVertexArray(null); gl.depthMask(true);
  }
  /** the hand on a claw: keys, a finger's drag, the tilt of the phone, or the pointer it goes to */
  function hand(i, c, dt) {
    const two = duo(), k = [0, 0]; for (const h of held) if (KX[h] && (!two || h.startsWith('Arrow') === (i === 1))) { k[0] += KX[h][0]; k[1] += KX[h][1]; } const j = J[two ? i : 0];
    if (j) { const R = 55; k[0] = (j.x - j.x0) / R; k[1] = -(j.y - j.y0) / R; if (Math.hypot(...k) < .12) k[0] = k[1] = 0; } else if (U.motion && U.motion.on && !two) { k[0] = clamp(U.motion.tilt[0] / 15, -1, 1); k[1] = clamp(-U.motion.tilt[1] / 15, -1, 1); }
    if (tg && !k[0] && !k[1] && i === (two ? 1 : 0)) { if (S.phase === 'sim') { const dx = tg[0] - c.x, dy = tg[1] - c.y, l = Math.hypot(dx, dy); c.jx = l > .05 ? dx / l : 0; c.jy = l > .05 ? dy / l : 0; } else steer(tg[0], tg[1], dt, c); return; } c.jx = clamp(k[0], -1, 1); c.jy = clamp(k[1], -1, 1);
  }
  function magEnd() { S.mag = S.dn = M.c.on = false; M.c.ph = 'rest'; M.c.t = 0; M.c.jx = M.c.jy = 0; S.phase = 'sim'; S.t = 0; S.tries[S.turn]++; U.say('Time', 900); bar(); }
  /** the floor of the popcorn pit goes off on the kick of the song, or by itself about once a second */
  function popped(dt, m) { S.pt = (S.pt || 0) + dt; if (m.onKick && S.pt > .55 || S.pt > 1.05) { S.pt = 0; kick(M, 1); shake = Math.max(shake, .25); } }
  function duelTick(dt) {
    const s0 = Math.ceil(S.timer); if (!U.free) S.timer -= dt;
    U.who.forEach((w, i) => { const q = M.cs[i]; if (!q) return; if (q.ph === 'rest' && q.t > .08) { q.ph = 'move'; q.t = 0; q.cpu = null; } if (q.ph !== 'move') { q.jx = q.jy = 0; return; } if (w.cpu) cpuTick(dt, w.cpu, q, q, () => press(i, true)); else hand(i, q, dt); });
    if (M.b.filter(b => !b.gone).length < 18) rain(M, 10); if (Math.ceil(S.timer) !== s0) bar(); if (S.timer <= 0) { U.say('Time', 900); if (!(U.who[0] || {}).cpu && U.who.length) keepWon(S.prizes[0]); over(); }
  }
  /** an odd game on a friend's phone: they send where the claw and every moving prize is, and here it is only shown */
  const see = () => { const c = M.c, r = v => Math.round(v * 1000) / 1000, b = []; M.b.forEach((q, i) => { const a = q.gone ? -1 : q.sl ? 0 : 1; if (a === 1 || sentI[i] !== a) b.push([i, q.k, ...q.p.map(r), ...q.q.map(r), q.gone ? 1 : 0, r(q.r), r(q.pn || 0)]); sentI[i] = a; }); return { k: 'see', c: [r(c.x), r(c.y), r(c.ox), r(c.oy), r(c.z), r(c.open), c.held, c.on ? 1 : 0, ['mag', 'drop', 'wait'].indexOf(c.ph)], b, t: Math.ceil(S.timer), l: S.live }; };
  function follow(dt) {
    const s = seen, c = M.c, k = 1 - Math.exp(-dt * 16); if (!s) return; const [x, y, ox, oy, z, open, held, on, ph] = s.c.map(v => +v || 0); c.x += (x - c.x) * k; c.y += (y - c.y) * k; c.ox += (ox - c.ox) * k; c.oy += (oy - c.oy) * k; c.z += (z - c.z) * k; c.open += (open - c.open) * k; c.held = held; c.on = !!on; c.ph = ['mag', 'drop', 'wait'][ph] || 'show'; c.hp = hub(c);
    for (const i in s.b) { const b = M.b[i], t = s.b[i]; if (!b) continue; const far = Math.hypot(b.p[0] - t[2], b.p[1] - t[3], b.p[2] - t[4]) > .5 || b.gone !== !!t[9]; if (b.gone !== !!t[9] && t[9]) { flash = 1; snd.tone(.08, 988, .6, { type: 'sine' }); } b.gone = !!t[9]; b.k = KINDS[t[1]] ? t[1] : b.k; b.r = clamp(+t[10] || .07, .05, .1); b.pn = +t[11] || 0; b.p = b.p.map((v, j) => far ? t[2 + j] : v + (t[2 + j] - v) * k); b.q = far ? t.slice(5, 9) : slerpish(b.q, t.slice(5, 9), k); }
  }
  // ---- every frame
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.3); shake = Math.max(0, shake - dt * 2.4); newT += dt; if (m.onKick) chase += 1;
    if (U.open() && U.on()) return; S.t += dt; const was = S.pow; S.pow = Math.max(0, S.pow - dt);
    if (m.onDrop && ['move', 'ready', 'duel'].includes(S.phase) && md() !== 'magnet') { S.pow = 1.6; if (S.phase === 'duel' || mine()) U.say('Power grip! Drop now', 1300); }
    if ((was > 0) !== (S.pow > 0)) bar();
    const c = M.c;
    btns(); for (const b of M.b) if (b.pn) b.pn = Math.max(0, b.pn - dt * 3);
    if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0) { S.phase = 'move'; S.timer = 99; S.cpu = null; c.ph = 'move'; c.t = 0; } }
    else if (S.phase === 'ready') { if (S.t > 1) { S.phase = md() === 'duel' ? 'duel' : 'move'; S.t = 0; S.timer = md() === 'magnet' ? MAGT[S.cl.ch] || 40 : md() === 'duel' ? DUEL : S.cl.time; S.cpu = null; S.far = null; S.mag = S.dn = false; S.live = 0; M.won = []; M.wk = []; c.ph = md() === 'magnet' ? 'mag' : 'move'; c.t = 0; bar(); } }
    else if (S.phase === 'duel') duelTick(dt, m);
    else if (S.phase === 'move') {
      const sec = Math.ceil(S.timer);
      if (mine() && guide === 0) { if (!gFrom) gFrom = [c.x, c.y]; else if (Math.hypot(c.x - gFrom[0], c.y - gFrom[1]) > .06) guide = 1; }
      if (mine()) { hand(0, c, dt); if (!U.free) S.timer -= dt; if (md() === 'magnet') c.on = S.mag || S.dn; if (S.timer <= 0) md() === 'magnet' ? magEnd() : drop(); else if (U.net && o.send && !odd() && time - sent > .1) { sent = time; o.send({ k: 'claw', x: +c.x.toFixed(4), y: +c.y.toFixed(4) }); } }
      else if (me().cpu) { S.timer -= dt; if (md() === 'magnet') { cpuMag(dt, me().cpu); c.on = S.mag; if (S.timer <= 0) magEnd(); } else { cpuTick(dt, me().cpu); if (S.cpu) S.aimAt = [S.cpu.x, S.cpu.y]; } }
      else if (watch()) { /* told where it all is */ }
      else if (me().far) { if (S.far) steer(S.far[0], S.far[1], dt); else c.jx = c.jy = 0; }
      else if (!U.on()) cpuTick(dt, 'normal');
      if (md() === 'magnet' && M.b.filter(b => !b.gone).length < 16 && !watch()) rain(M, 12);
      if (Math.ceil(S.timer) !== sec) bar();
    }
    else if (S.phase === 'sim' && odd() && !watch()) { if (hands()) hand(0, c, dt); else if (me().cpu) cpuHand(dt, me().cpu); if (md() === 'pop' && c.ph !== 'rest' && c.ph !== 'home') popped(dt, m); }
    else if (S.phase === 'show') { if (S.t > 1.7 && U.on()) next(); }
    else if (S.phase === 'wait') { if (S.t > 8) result(M.wk.slice()); }
    if (watch() && S.phase !== 'ready') return follow(dt); if (U.net && odd() && hands() && o.send && time - sent > .07 && (S.phase === 'move' || S.phase === 'sim')) { sent = time; o.send(see()); }
    acc = Math.min(acc + dt, .1); let n = 0; while (acc >= STEP && n < 30) { step(M); acc -= STEP; n++; }
    if (S.phase === 'sim' && still(M)) settled();
  }
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, t = I.t + (on ? 66 : 4), b = I.b + (on ? 10 : 4), w = W - I.l - I.r, h = H - t - b; let s, cy;
    if (U.up) { const pl = RM.pic(-.52, 0, 1.4), pr = RM.pic(.52, 0, 1.4), pt = RM.pic(0, -.03, 2.25), pb = RM.pic(0, -.22, .2); s = Math.min((w - 8) / (pr[0] - pl[0]), h / (pt[1] - pb[1])); s = Math.max(s, W / (2 * CAM.tx), H / (2 * CAM.ty)); cy = (t + H - b) / 2 + s * (pt[1] + pb[1]) / 2; }
    else { const pt = RM.pic(0, 0, 1.93), pb = RM.pic(0, 0, .9); s = Math.max(h / (pt[1] - pb[1]), W / (2 * CAM.tx), H / (2 * CAM.ty)); cy = (t + H - b) / 2 + s * (pt[1] + pb[1]) / 2; }
    s *= 1 + .003 * (m.kick || 0); const j = 3 * shake * shake; cy = clamp(cy + Math.cos(time * 57) * j, H - s * CAM.ty, s * CAM.ty); const cx = clamp(I.l + w / 2 + Math.sin(time * 71) * j, W - s * CAM.tx, s * CAM.tx); RM.look(s, cx, cy, 0);
  }
  /** the claw's shadow where it would land: an oval on the plush below, kept in front of that plush's own face by a few centimetres of depth */
  const shade = (x, y, z, r, al, kind = 'shade', col = [0, 0, 0]) => { const p = G.at(x, y, z), e = G.at(x + r, y, z), rx = Math.abs(e[0] - p[0]), ry = rx * .55, d = G.at(x, y - .07, z)[2]; G.spot(p[0], p[1] + ry * .45, rx, ry, col, al, kind, 0, d); };
  function draw(m) {
    if (!U.layout()) return; look(m, 0); const k = m.kick || 0, c = M.c;
    const X = tex(TH), TW = THEMES[THI(TH)]; G.begin(); G.plate(X.base, RM.A, RM.B, { maskTex: X.mask, team: U.looks(), nearTex: X.near, near: 1, X: NEAR });
    over_(X.glow, 0, (.55 + .2 * (m.bass || 0)) * (TW.flick ? flicker() : 1) + 1.2 * flash, k);
    G.lights = [[0, .4, 1.83, .25, [1.6, 1.7, 1.9]], [0, -1.6, 3.0, 2, [7.5, 6.6, 5.4]], [-2.2, 1, 2.6, 1, [2.6, .9, 1.7]], [2.2, 1, 2.6, 1, [.9, 2.0, 2.8]], [0, -1.2, 1.3, 1, [1.2, 1.1, 1.0]]]; G.sky = [.16, .16, .22]; G.gnd = [.06, .045, .07];
    for (const b of M.b) if (!b.gone && b.p[2] - b.r < ZF + .03) G.flat(b.p[0], b.p[1], ZF + .002, b.r * 1.08, b.r * 1.08, [0, 0, 0], .55);
    G.flush(); G.solid();
    const fi = md() === 'fight'; for (let bi = 0; bi < M.b.length; bi++) { const b = M.b[bi]; if (b.gone) continue; if (fi) gloves(b, bi, M.c.held === bi); const K = KINDS[b.k], bob = TW.bob && b.sl ? Math.sin(time * 1.3 + b.seed) * .004 : 0, P = pose(bob ? [b.p[0], b.p[1], b.p[2] + bob] : b.p, bob ? qMul(qAxis(0, 1, 0, bob * 9), b.q) : b.q, b.r); G.draw(km(b.k).fur, P, look_(K, b.seed)); G.draw(km(b.k).face, P, { shine: 1.2 }); }
    shelfNow.slice(-6).forEach((kk, i) => { const sc = .05 * (i === Math.min(5, shelfNow.length - 1) && newOn === shelfNow.length - 1 ? clamp(ease(Math.min(1, newT / .35)) * (1 + .25 * Math.sin(Math.min(1, newT / .5) * Math.PI)), 0, 1.3) : 1); if (sc <= .001) return; const P = pose([SHX[i % 3], .1, SHZ[i < 3 ? 0 : 1] + sc * .94], qAxis(0, 0, 1, (i % 3 - 1) * .25), sc); G.draw(km(kk).fur, P, look_(KINDS[kk], i * 3.7)); G.draw(km(kk).face, P, { shine: 1.2 }); });
    const [hx, hy, hz] = c.hp, sz = surf(M.b, hx, hy); G.flush();
    for (let ci = 0; ci < M.cs.length; ci++) { const [hx, hy, hz] = M.cs[ci].hp, sz = surf(M.b, hx, hy), lowk = clamp((hz - TIP - sz) / .6, 0, 1), two = M.cs.length > 1; if (!(hx < XC + .02 && hy < YC + .02)) { shade(hx, hy, sz + .003, .045 + .03 * lowk, .8 - .3 * lowk); if (two && M.cs[ci].ph === 'move' || S.cl.ring && (S.phase === 'move' || !U.on())) shade(hx, hy, sz + .004, .05, two ? .8 : .35, 'ring', two ? [[1, .45, .68], [.45, .75, 1]][ci] : [1, .95, .85]); } } G.flush(true);
    G.solid(); M.cs.forEach((c, ci) => { const [hx, hy, hz] = c.hp, TT = M.cs.length > 1 ? [[1.25, .42, .66], [.38, .72, 1.3]][ci] : [1, 1, 1], gold = c.gold || S.pow > 0, gt = gold ? [1.25, .95, .45] : TT, ge = gold ? [.18, .12, .02].map(v => v * (.7 + .3 * Math.sin(time * 9))) : [0, 0, 0];
    G.draw(rodM, pose([c.x, .06, ZG + .02], [0, 0, 0, 1]), { shine: 1 }); G.draw(carM, pose([c.x, c.y, ZG], [0, 0, 0, 1]), { shine: .8 });
    const top = [hx, hy, hz + .062], cd2 = [c.x - top[0], c.y - top[1], ZG - .02 - top[2]], cl = Math.hypot(...cd2), dn = cd2.map(v => v / (cl || 1)), ax = Math.hypot(dn[0], dn[1]), qc = ax < 1e-6 ? [0, 0, 0, 1] : qAxis(-dn[1] / ax, dn[0] / ax, 0, Math.atan2(ax, dn[2])), PC = pose(top, qc); PC[8] *= cl; PC[9] *= cl; PC[10] *= cl; G.draw(cableM, PC, { shine: .3 });
    G.draw(hubM, pose([hx, hy, hz], [0, 0, 0, 1]), { shine: 1.3, tint: gt, emis: ge });
    if (md() === 'magnet') { const j = c.on ? .0012 : 0; G.draw(magM, pose([hx + j * Math.sin(time * 130), hy, hz - .018 + j * Math.sin(time * 97)], qAxis(0, 0, 1, .35)), { shine: 1.2, emis: c.on ? [.16 + .06 * Math.sin(time * 40), .015, .015] : [0, 0, 0] }); return; }
    const th = c.held >= 0 ? mix(c.f ? mix(-.56, -.3, clamp(c.f.grip, 0, 1)) : -.3, -.62, c.open) : mix(.14, -.62, c.open); for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2 + .5; G.draw(prongM, pose([hx + Math.cos(a) * .024, hy + Math.sin(a) * .024, hz - .022], qMul(qAxis(0, 0, 1, a), qAxis(0, 1, 0, th))), { shine: 1.3, tint: gt, emis: ge }); } });
    const gold = c.gold || S.pow > 0, jx = mine() ? c.jx : me().cpu || me().far || !U.on() ? c.jx * .6 : 0, jy = mine() ? c.jy : me().cpu || me().far || !U.on() ? c.jy * .6 : 0;
    G.draw(stickM, pose(STK, qMul(QP, qMul(qAxis(0, 1, 0, clamp(jx, -1, 1) * .35), qAxis(1, 0, 0, -clamp(jy, -1, 1) * .35)))), { shine: 1 });
    const press = c.ph === 'drop' && c.t < .25 ? .007 : 0, nz = [0, -Math.sin(SL), Math.cos(SL)]; G.draw(btnM, pose([BTN[0] - nz[0] * press, BTN[1] - nz[1] * press + .0, BTN[2] - nz[2] * press + .004], QP), { shine: 1.1, emis: gold ? [.25, .16, .02] : [.04 * k, 0, 0] });
    if (c.f && c.f.on && hands()) {   /* a kick: push the way these point */
      const c0 = G.at(hx, hy, hz - .06), ux = -c.f.d[0], uy = c.f.d[1], col = c.f.ok ? [.45, 1, .62] : [1, .55, .74], n = (time * 2.4) % 1; for (let i = 0; i < 3; i++) { const d = 58 + i * 17 + n * 9, x = c0[0] + ux * d, y = c0[1] + uy * d, px = -uy * 13, py = ux * 13, al = .95 - .22 * Math.abs(i - 1); G.line(x - ux * 12 + px, y - uy * 12 + py, x, y, 4, 4, col, al, 'line', 0); G.line(x - ux * 12 - px, y - uy * 12 - py, x, y, 4, 4, col, al, 'line', 0); } G.flush(); }
    if (guiding()) {   /* the guide: arrows round the claw while you learn to steer, labels on the claw, its shadow and the Drop button */
      const c0 = G.at(hx, hy, hz), tp = G.at(hx, hy, hz + .07), sh = G.at(hx, hy, sz), d = 44 + 5 * Math.sin(time * 4), w = [1, .95, .97];
      if (guide === 0) for (const [ux, uy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const x = c0[0] + ux * d, y = c0[1] + uy * d, px = -uy * 9, py = ux * 9; G.line(x - ux * 9 + px, y - uy * 9 + py, x, y, 2.2, 2.2, w, .85, 'line', 0); G.line(x - ux * 9 - px, y - uy * 9 - py, x, y, 2.2, 2.2, w, .85, 'line', 0); }
      G.flush(); gd.hidden = false; const [g1, g2, g3] = gd.children; g1.hidden = guide !== 0; g3.hidden = guide !== 1; g1.textContent = U.touch ? 'Drag anywhere to steer' : 'Point, or W A S D, to steer'; g3.textContent = md() === 'magnet' ? 'Then switch it on' : U.touch ? 'Then press Drop' : 'Then click, or press Space';
      g2.hidden = hx < XC + .02 && hy < YC + .02; g1.style.left = clamp(tp[0], 100, G.W - 100) + 'px'; g1.style.top = (tp[1] - 14) + 'px'; g2.style.left = clamp(sh[0], 110, G.W - 110) + 'px'; g2.style.top = (sh[1] + 14) + 'px';
    } else if (!gd.hidden) gd.hidden = true;
    for (const joy of J) if (joy && U.touch && (mine() || S.phase === 'duel' || S.phase === 'sim' && md() === 'fight' && hands())) { const R = 55, dx = joy.x - joy.x0, dy = joy.y - joy.y0, l = Math.hypot(dx, dy), f = l > R ? R / l : 1; G.spot(joy.x0, joy.y0, R, R, [1, .92, .96], .32, 'ring', 0); G.spot(joy.x0 + dx * f, joy.y0 + dy * f, 15, 15, [1, .92, .96], .4, 'disc', 0); }
    G.flush(); over_(X.refl, 1, TW.rg || .9, 0);
  }
  // ---- your hand: a finger drags anywhere to steer; the mouse only points, and its button (or Space, or the one on the screen) drops
  const cv = U.cv, can = () => mine() || S.phase === 'duel' && !U.open() || S.phase === 'sim' && odd() && hands(), who1 = () => duo() ? 1 : 0;
  const point = e => { const [x, y] = U.spot(e); if (!RM.hit || !G.VP) return; const p = RM.hit(x, y, [0, 0, 1], ZF + .16); tg = [clamp(p[0], -XW + .06, XW - .06), clamp(p[1], Y0 + .06, Y1 - .06)]; };
  cv.addEventListener('pointerdown', e => {
    if (!can() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); e.preventDefault(); try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ }
    if (!U.touch) { const first = !tg; point(e); if (!first || md() === 'magnet') press(who1(), true); return; } tg = null; const [x, y] = U.spot(e); J[duo() && x > G.W / 2 ? 1 : 0] = { id: e.pointerId, x0: x, y0: y, x, y };
  });
  cv.addEventListener('pointermove', e => { if (e.pointerType === 'mouse') { if (can()) point(e); return; } const [x, y] = U.spot(e); for (const j of J) if (j && j.id === e.pointerId) { j.x = x; j.y = y; } });
  const let_go = e => { if (e.pointerType === 'mouse') { if (md() === 'magnet') press(0, false); return; } J.forEach((j, i) => { if (j && j.id === e.pointerId) J[i] = null; }); }; cv.addEventListener('pointerup', let_go); cv.addEventListener('pointercancel', let_go);
  const KX = { ArrowLeft: [-1, 0], a: [-1, 0], ArrowRight: [1, 0], d: [1, 0], ArrowUp: [0, 1], w: [0, 1], ArrowDown: [0, -1], s: [0, -1] }, held = new Set(), low = k => k.length === 1 ? k.toLowerCase() : k;
  function key(e) { if (!can()) return false; const k = low(e.key); if (KX[k]) { held.add(k); if (!duo() || k.startsWith('Arrow')) tg = null; return true; } if (k === ' ' || k === 'Enter') { if (!e.repeat) press(k === 'Enter' ? who1() : 0, true); return true; } return false; }
  const onUp = e => { if (!U.root.isConnected) { removeEventListener('keyup', onUp, true); return; } held.delete(low(e.key)); if (e.key === ' ' || e.key === 'Enter') press(0, false); }; addEventListener('keyup', onUp, true);
  fill((Math.random() * 1e9) | 0);
  return U.api({ T: { get S() { return S; }, get M() { return M; }, get tg() { return tg; }, set tg(v) { tg = v; }, press, drop, begin, G, surf: (x, y) => surf(M.b, x, y), step: n => { for (let i = 0; i < n; i++) step(M); }, plan, KINDS }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); tick(dt, m); draw(m); }, ready: () => tex(TH).base.ok && tex(TH).glow.ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) {
      if (m.k === 'claw' && me().far && S.phase === 'move') S.far = [clamp(+m.x || 0, -XW, XW), clamp(+m.y || 0, Y0, Y1)];
      else if (m.k === 'drop' && m.d && me().far && (S.phase === 'move' || S.phase === 'ready')) { if (S.phase === 'ready') { S.phase = 'move'; M.c.ph = 'move'; } begin(m.d); }
      else if (m.k === 'rest' && me().far && (S.phase === 'sim' || S.phase === 'wait' || odd() && S.phase === 'move')) { if (md() === 'magnet') S.tries[S.turn]++; seen = null; adopt(m.heap); result((Array.isArray(m.won) ? m.won : []).filter(k => KINDS[k]).slice(0, 60)); }
      else if (m.k === 'see' && watch() && Array.isArray(m.c) && Array.isArray(m.b)) { if (!seen) seen = { b: {} }; seen.c = m.c; for (const t of m.b) if (Array.isArray(t) && t.length > 9) seen.b[t[0] | 0] = t; S.timer = +m.t || 0; if (S.live !== (m.l | 0)) S.live = m.l | 0; bar(); }
      else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
}
return { create, KINDS };
})();
if (typeof module !== 'undefined') module.exports = Claw;

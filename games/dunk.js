'use strict';
/* The dunk tank at the night fair, for the Games tab. games/dunk-base.jpg is the rendered booth, -glow.jpg its bulbs and sign alone,
   -mask.jpg where the colors you pick go. Throw a softball at the round target on the arm beside the tank; a hit trips the seat and the
   sitter goes into the water. The water, the seat, the target, the clear shield and the balls are live shapes; the sitter is one of seven
   people drawn in ten poses each (games/dunk-<who>.webp, 5 x 2), standing in the tank as a sheet that bends, bobs and gets wet.
   Ten balls each: alone, against the computer (a ball each in turn), two people taking turns on this screen (five balls at a time, and
   each has their own one in the tank), or a friend at the party on theirs. Needs games/parlor.js.
   x right, y away from you, z up; meters, as in loudbox-2/games3d/dunk.py. */
const Dunk = (() => {
const { clamp, mix, ease, V, mul, pose, qMul, qAxis, qTurn, lathe, globe, crate, join, table, room } = Parlor, R = Math.random;
const CAM = { eye: [0, -6.4, 1.6], at: [0, 0, 1.75], up: [0, 0, 1], tx: 1.05, ty: .85 };
const XL = -1.15, XR = .55, YF = -.55, YB = .55, ZD = .15, ZR = 1.35, ZW = 1.10, YW = .74, ZC = 3.05;   /* the tank, the water at rest, the back net, the cage top */
const XS = -.30, SY = .48, SZ = 1.74, PIV = [1.06, -.38, 2.08], RODL = .56, PX = 1.32, PY = -.30, YS = -.585, ZS = 2.62;   /* seat hinge, target pivot, post, shield */
const HAND = [.16, -5.95, 1.32], D0 = -.38 - HAND[1], GR = 9.81, LOFT = .14, TOWN = 14;
let BALLS = 10;
/* the challenge, for everyone throwing: the target's radius, how far it swings (on the beat), the throw line (meters; the view and the
   flight are scaled to it), how forgiving a soft or hard throw is, the zoom of the view, and how steady your hand is */
const CHL = [{ r: .29, sway: 0, d: 4.3, give: .30, zoom: 1.22, hand: .02 }, { r: .21, sway: 0, d: 5.6, give: .42, zoom: 1, hand: .05 }, { r: .18, sway: .20, d: 6.2, give: .46, zoom: .93, hand: .06 }, { r: .15, sway: .36, d: 7.4, give: .5, zoom: .86, hand: .07 }], CHN = ['Easy', 'Normal', 'Hard', 'Pro'];
const LV = { easy: { x: .30, v: .10 }, normal: { x: .19, v: .065 }, hard: { x: .11, v: .035 }, auto: { x: .2, v: .06 } };
const MODES = [['classic', 'Ten balls', 'A dunk is 10, and more for every one in a row'], ['town', 'The whole town', 'Dunk one and the next one climbs up. Seven of them, fourteen balls', 'here'], ['laugh', 'Caught laughing', 'They grip the seat. A hit only counts while their hands are up', 'here'], ['moon', 'On the moon', 'Everything falls slowly: the ball, them, and the water'], ['beach', 'Beach ball', 'Huge, light, and the wind has it. Read the windsock', 'here']];
const HOW = { goal: 'Hit the round target beside the tank and whoever is on the seat goes in.',
  keys: [['← →', 'Aim'], ['Hold Space', 'Wind up. Let go while the bar is in the gold']],
  mouse: [['Point', 'Aim'], ['Hold and let go', 'Wind up, then throw when the bar is in the gold']],
  touch: [['Flick at the target', 'Throw. Where you flick is where it goes, and a harder flick flies flatter', 'flick']],
  tips: ['Every dunk in a row is worth more: 10, then 15, 20, 25, 30.', 'Dead center on the target is 5 more.', 'When the song drops they start dancing. Dunk them mid-dance for double.'] };
const gauss = () => Math.sqrt(-2 * Math.log(1 - R())) * Math.cos(6.2832 * R());
const PC = ['#D8452B', '#2F86D8'];   /* the colors of player 1 and 2: the tag over the one sitting for the other */
/* ---- shapes, bent at build time */
const xf = (m, f, nf) => { for (let i = 0; i < m.a.length; i += 3) { const p = f(m.a[i], m.a[i + 1], m.a[i + 2]); m.a[i] = p[0]; m.a[i + 1] = p[1]; m.a[i + 2] = p[2]; if (nf) { const n = V.norm(nf(m.n[i], m.n[i + 1], m.n[i + 2])); m.n[i] = n[0]; m.n[i + 1] = n[1]; m.n[i + 2] = n[2]; } } return m; };
const sq = (m, sx, sy, sz, o = [0, 0, 0]) => xf(m, (x, y, z) => [x * sx + o[0], y * sy + o[1], z * sz + o[2]], (x, y, z) => [x / sx, y / sy, z / sz]);
const rotX = (m, a) => { const c = Math.cos(a), s = Math.sin(a); return xf(m, (x, y, z) => [x, y * c - z * s, y * s + z * c], (x, y, z) => [x, y * c - z * s, y * s + z * c]); };
const egg = (rx, ry, rz, c, o, sub = 3) => sq(globe(sub, c), rx, ry, rz, o);
/** a capsule hanging down from its joint: radius r0 at the top, r1 at the bottom, length l */
const limb = (r0, r1, l, c, seg = 14) => { const p = []; for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + Math.PI / 2 * i / 6; p.push([r1 * Math.cos(a), -l + r1 * Math.sin(a), c]); } for (let i = 1; i <= 6; i++) { const a = Math.PI / 2 * i / 6; p.push([r0 * Math.cos(a), r0 * Math.sin(a), c]); } p[p.length - 1] = [0, r0]; return lathe(p, seg); };
/* ---- who sits over the water. pitch: how they sound; ax: where their seat is on the drawings that differ from the others; prop: what
   flies off (its part of the sheet, its width in meters, and the pose it is back for); the lines: hi when they sit down, idle while you
   take your time, miss, close, fear (you keep hitting), wet */
const WHO = [
  { k: 'barnaby', name: 'Barnaby', title: 'The ringmaster', hex: '#A3201A', pitch: 150, prop: { uv: [.205, .8962, .2582, .996], w: .36, back: 'bit' },
    hi: ['Step right up! Ten balls, zero talent!', 'Ladies and gentlemen, a truly terrible arm!', 'This hat has never been wet. Not once.'], idle: ['The crowd is leaving.', 'Somewhere a clown is weeping for you.', 'I have trained seals with better aim.', 'Shall I hold the target for you?', 'Drumroll… still waiting.'],
    miss: ['The greatest miss on earth!', 'And the crowd goes… home.', 'Bravo! Do it worse!', 'The bear throws harder.', 'Applause for the wall, everyone!'], close: ['My mustache felt that one.', 'A near thing! Still dry!', 'You almost had a career.'], fear: ['Now, now. Let’s discuss this.', 'Not the hat. Anything but the hat.', 'Free popcorn! For life!'], wet: ['My HAT!', 'There were fish in there. Were there fish?', 'The show… glub… must go on.', 'This is dry clean only!'] },
  { k: 'mayor', name: 'Mayor Bigsby', title: 'Runs the town', hex: '#1E3A6E', pitch: 128,
    hi: ['Vote Bigsby! Dry since the last election!', 'I approve this seat.', 'My friends, that arm will never reach me.'], idle: ['I could raise your taxes while I wait.', 'I’ve cut ribbons faster than this.', 'No further questions.', 'I’ve shaken hands stronger than that.'],
    miss: ['The people have spoken. You missed.', 'I’ll have a plaque put on that wall.', 'Let’s form a committee about your aim.', 'Money for lessons: denied.', 'That throw needs a permit.'], close: ['That was a narrow vote.', 'I demand a recount!', 'Security?'], fear: ['We can make a deal!', 'I’ll name a bridge after you!', 'Let’s put this to a vote!'], wet: ['You’ll hear from my office!', 'This sash is silk!', 'I resign. From this seat.', 'No comment. Blub.'] },
  { k: 'dot', name: 'Grandma Dot', title: 'Eighty four, no mercy', hex: '#C2557F', pitch: 285,
    hi: ['Go easy, dearie. Or don’t. You’ll miss.', 'I outlasted three of you already.', 'Grandma’s dry and staying dry.'], idle: ['Take your time. I’m only eighty four.', 'I’ve had naps shorter than this.', 'Is that your throwing arm or a noodle?', 'My bridge club throws better.'],
    miss: ['Bless your heart.', 'Your cousin got it first try.', 'Have you eaten? You throw hungry.', 'I’ve seen soup with better aim.', 'That’s coming out of your birthday money.'], close: ['Ooh, that blew my bun sideways!', 'Almost, sweetie. Almost is for losers.', 'Warm! Not wet, but warm.'], fear: ['You wouldn’t. I made you cookies!', 'I’m calling your mother.', 'Think about the will, dear!'], wet: ['My slippers!', 'You’re out of the will.', 'I just had my hair set!', 'Wait until I find my cane.'] },
  { k: 'zara', name: 'Madame Zara', title: 'Knows how this ends', hex: '#6A2E86', pitch: 225, ax: { 0: [106, 176], 1: [98, 176], 2: [96, 176], 3: [98, 170], 4: [82, 176], 5: [104, 160], 6: [96, 210], 7: [100, 210], 8: [88, 176], 9: [94, 176] },
    hi: ['I foresee… a miss.', 'The cards say bring a towel. For your tears.', 'I knew you’d pick that ball.'], idle: ['The spirits are bored.', 'I already know how this ends.', 'Your palm has a very short aim line.', 'I see a dark stranger. Also missing.'],
    miss: ['Just as I foresaw.', 'The stars did warn you.', 'I see a wall in your future. Oh, there it was.', 'Mercury is in retrograde. So is your arm.', 'That will be ten dollars.'], close: ['The veil trembled!', 'Hm. The cards were vague on that one.', 'A disturbance! Nothing more.'], fear: ['This was not in the cards!', 'Water. Why do I see water?', 'Wait, let me shuffle again!'], wet: ['I did NOT see that coming.', 'A curse on your left shoe!', 'Waterproof makeup, they said.', 'The spirits are laughing at me.'] },
  { k: 'brick', name: 'Coach Brick', title: 'Never off duty', hex: '#C23A22', pitch: 112,
    hi: ['Show me what you got, rookie!', 'I’ve benched better arms than that!', 'Let’s go! Today! Move it!'], idle: ['Clock’s running, champ!', 'Are you stretching or sleeping?', 'My whistle throws harder!', 'Do I need to draw you a play?'],
    miss: ['Take a lap!', 'That’s ten push-ups!', 'Walk it off! ALL the way off!', 'You throw like a wet sock!', 'Back to the minors, kid!'], close: ['That’s hustle! Bad, but hustle!', 'Closer! Don’t get proud!', 'Almost made the team!'], fear: ['Time out! TIME OUT!', 'Easy, champ! Same team!', 'Ref? Ref!'], wet: ['That’s a foul! FOUL!', 'Good arm. I hate it.', 'My whistle’s full of water!', 'Okay. You made the team.'] },
  { k: 'volt', name: 'DJ Volt', title: 'Too cool to swim', hex: '#D9661E', pitch: 178, prop: { uv: [.205, .9358, .2518, .996], w: .30, back: 'climb' },
    hi: ['Drop the beat, not me!', 'These headphones cost more than your arm.', 'Crowd’s warm, water’s cold. I’m staying up here.'], idle: ['I could’ve played a whole set by now.', 'You’re buffering.', 'Skip. Next thrower.', 'Is this the extended mix?'],
    miss: ['Off beat!', 'That throw needs a remix.', 'Zero drops tonight!', 'Boo. Play something else.', 'Autotune can’t fix that.'], close: ['Whoa, that had bass!', 'Nearly a drop!', 'Felt that one in the subs.'], fear: ['Nah nah nah, turn it down!', 'Don’t you dare drop it!', 'Not the headphones!'], wet: ['Worst. Drop. Ever.', 'My set is underwater. Literally.', 'They said waterproof. They lied.', 'Unfollowing you.'] },
  { k: 'finn', name: 'Finn', title: 'From the gift shop', hex: '#3F6E93', pitch: 160,
    hi: ['I’m a shark. What are you going to do, get me wet?', 'They pay me extra to sit here.', 'Fear me! I can’t see much in this, but fear me!'], idle: ['It’s really hot in this suit.', 'Sharks don’t wait this long. Fun fact.', 'I can hear my own breathing in here.', 'Take your time. I’m paid by the hour.'],
    miss: ['Something smells fishy. It’s your aim.', 'Nice throw, minnow!', 'Chomp! That’s the sound of me winning.', 'Sardines travel straighter!', 'That one’s with the seagulls now.'], close: ['Ow, my fin! Kidding. You missed.', 'Circling closer, I see.', 'That one had teeth!'], fear: ['Okay, confession: I can’t swim.', 'This suit holds forty pounds of water!', 'Sharks are endangered, you know!'], wet: ['Why is it always the fish guy?', 'The zipper’s stuck. The ZIPPER is STUCK.', 'I’ll be drying this till March.', 'Great. Now I’m tuna.'] }];
/* the ten drawings, and where each one's seat, middle or water line is, in 192nds and 270ths of its cell */
const SMUG = 0, POINT = 1, TONGUE = 2, SCARED = 3, DANCE = 4, FALL = 5, SPIT = 6, BIT = 7, CLIMB = 8, SOAKED = 9, U1 = .0064;
const AX = [[96, 192], [97, 192], [96, 192], [81, 192], [85, 192], [100, 152], [91, 194], [70, 194], [89, 180], [96, 180]], BUST = .84;

function create(o) {
  let S = null; const keep = o.keep || { get: k => { try { return localStorage.getItem('loudbox-' + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem('loudbox-' + k, v); } catch (e) { /* a private window */ } } };
  let who = clamp(+keep.get('dunk-who') || 0, 0, WHO.length - 1); const N = WHO.length, B = o.base || 'games/';
  const won = t => t[0] === t[1] ? 'A draw' : U.who[t[0] > t[1] ? 0 : 1].you ? 'You won' : `${U.who[t[0] > t[1] ? 0 : 1].name} won`;
  const seatRow = d => { const el = document.createElement('div'); el.className = 'wh'; el.innerHTML = `<p>Who’s in the tank</p><div class="cast">${WHO.map((w, i) => `<button type="button" data-do="sit:${i}"${i === who ? ' class="on"' : ''} aria-label="${w.name}. ${w.title}"><i style="background-image:url('${B}dunk-cast.webp');background-position:${[0, 1, 2, 3, 4, 5, 6][i] / (N - 1) * 100}% 0"></i><span>${w.name}</span></button>`).join('')}</div>`; const c = d.querySelector('.lv.ch'), at = c && c.previousElementSibling || d.querySelector('button'); if (at) at.before(el); else d.append(el); };
  const U = table(o, { id: 'dunk', short: q => { BALLS = q ? 5 : 10; }, side: true, modes: MODES, how: HOW, practice: 'Practice, no limit', lesson: () => lesson(), challenge: 'Easy has a big, still target and a short throw; Hard sets it swinging to the beat; Pro makes it small, swings it wider and moves the throw line back.', onChallenge: () => bar(), looksTitle: 'Booth colors', looks: [['Fairground', '#9A1E16', '#14284A', '#FFB547'], ['Seaside', '#1F6E8A', '#E8DCC0', '#9FE8FF'], ['Circus gold', '#B8861E', '#6A1E1E', '#FFE07A'], ['Mint', '#2E8A6A', '#2E2440', '#A8FFD8'], ['Plum', '#5B2A5E', '#C9A14A', '#FF9BD0'], ['Midnight', '#1E2E5E', '#8E2A1C', '#FFD27A'], ['Lemon', '#D8B020', '#1E3A5E', '#FFF07A']],
    motion: 'Throw the phone forward like a ball: harder flies flatter. Lean it left or right to aim.', swing: s => swing(s), name: 'Dunk tank', cpu: 'Against the computer, a ball each in turn:', solo: 'By yourself, for your best', two: 'Two players, taking turns', friend: true, colors: { pt1: '#F4F7FF', pt2: '#B8C6DA', pbg: '8,16,30', pac: '#4FC3F7', pon: '#04131E' }, start, stop, over: () => S && S.phase === 'over', back: () => bar(), key: () => false,
    menu: d => seatRow(d), press: (k, b) => { if (!k.startsWith('sit:')) return; who = clamp(+k.slice(4) || 0, 0, N - 1); keep.set('dunk-who', who); b.parentNode.querySelectorAll('.on').forEach(e => e.classList.remove('on')); b.classList.add('on'); if (!U.on()) swapTo(sitter(), true); },
    note: why => { if (why !== 'again' || !S) return ''; const t = S.score; return U.who.length < 2 ? `<p>${t[0]} points, ${S.hits[0]} ${S.hits[0] === 1 ? 'dunk' : 'dunks'} from ${S.thrown[0]} balls${t[0] >= S.best && t[0] ? '. Your best yet' : `. Your best is ${S.best}`}.</p>` : `<p>${won(t)}, ${Math.max(...t)} to ${Math.min(...t)}.</p>`; } }); if (!U) return null;
  const st = document.createElement('style'); st.textContent = `.dunk .pl small{font-variant-numeric:tabular-nums}.dunk.up .ht{left:142px;right:10px;translate:none;width:auto;max-width:none}.dunk .wh p{margin:6px 0 6px;font-weight:600}
.dunk .cast{display:grid;grid-template-columns:repeat(4,1fr);gap:7px}.dunk .mn .cast button{min-height:0;padding:0 2px 7px;border-radius:15px;display:block;text-align:center;font-size:12.5px;line-height:1.15;overflow:hidden}.dunk .cast i{display:block;width:100%;aspect-ratio:1;max-height:92px;background-size:auto 100%;background-repeat:no-repeat;margin:0 auto 4px;max-width:92px}.dunk .cast span{display:block;min-height:2.3em}.dunk .mn .cast button.on{background:var(--pac);color:var(--pon);box-shadow:none}
.dunk .tag{position:absolute;left:0;top:0;padding:3px 10px 4px;border-radius:7px;font:700 13px/1.2 system-ui,sans-serif;color:#fff;white-space:nowrap;pointer-events:none;box-shadow:0 2px 6px rgba(0,0,0,.45),inset 0 0 0 1px rgba(255,255,255,.25);text-shadow:0 1px 1px rgba(0,0,0,.4);will-change:transform}
.dunk .bub{position:absolute;left:0;top:0;max-width:min(236px,48vw);padding:9px 14px 10px;border-radius:17px;background:#FFFCF3;color:#1C1A22;font:650 15.5px/1.24 system-ui,sans-serif;pointer-events:none;box-shadow:0 5px 16px rgba(0,0,0,.42);opacity:0;transition:opacity .14s;will-change:transform}.dunk .bub.on{opacity:1}.dunk .bub::after{content:"";position:absolute;right:20px;bottom:-9px;width:20px;height:20px;background:inherit;clip-path:polygon(0 30%,100% 30%,100% 100%);transform:none}.dunk .bub>span{display:block}.dunk .bub.on>span{animation:bubin .22s cubic-bezier(.2,1.6,.4,1)}@keyframes bubin{from{transform:scale(.86)}}@media(prefers-reduced-motion:reduce){.dunk .bub.on>span{animation:none}}`; U.root.append(st);
  const pb = U.root.querySelector('.pb'), el = c => { const d = document.createElement('div'); d.className = c; U.root.insertBefore(d, pb); return d; }, tag = el('tag'), bub = el('bub'); tag.hidden = true; bub.innerHTML = '<span></span>';
  const { G, snd } = U, RM = room(G, CAM), base = G.texture(B + 'dunk-base.jpg'), glow = G.texture(B + 'dunk-glow.jpg'), mask = G.texture(B + 'dunk-mask.jpg');
  const sheets = {}, sheet = i => sheets[i] || (sheets[i] = G.texture(`${B}dunk-${WHO[i].k}.webp`, null, true));   /* fetched when that one first sits down */
  let time = 0, T = .55, lastK = -9, drag = null, shake = 0, flash = 0, Zm = 1, hurry = 1;
  const on = () => U && U.on(), md = () => on() ? U.run : 'classic', mk = () => (md() === 'classic' ? '' : md() + '-') + (on() ? U.challenge : 'normal'), best = () => +keep.get('dunk-best-' + mk()) || 0;
  const fresh = () => ({ turn: 0, score: [0, 0], thrown: [0, 0], hits: [0, 0], streak: [0, 0], run: 0, down: 0, wind: 0, ax: PIV[0], phase: 'free', t: 0, auto: 2 + R() * 2, cpu: null, res: null, best: best(), cl: CHL[on() ? U.ch() : 1], ck: on() ? U.challenge : 'normal' });
  S = fresh();
  const me = () => U.who[S.turn] || {}, mine = () => U.on() && S.phase === 'aim' && !me().cpu && !me().far && !U.open(), lim = () => U.free ? 1e9 : md() === 'town' ? (U.who.length > 1 ? 10 : TOWN) : BALLS, sets = () => U.mode === 'cpu' || md() === 'town' ? 1 : 5;
  const gk = () => md() === 'moon' ? .17 : 1, swayA = () => md() === 'moon' ? Math.max(.12, S.cl.sway) : S.cl.sway;
  /** who sits: in a game of two people each has their own, and yours is up while the other throws; in the whole town it's the next in line */
  const sitter = () => { const two = U.on() && U.mode === 'two' && U.who.length > 1, i = (who + (md() === 'town' ? S.down : two ? 1 - S.turn : 0)) % N; return { i, tag: two && md() !== 'town' ? U.who[1 - S.turn].you ? 'You' : U.who[1 - S.turn].name : '', hex: PC[1 - S.turn] }; };
  function bar() {
    if (!U.on()) return; const L = S.cl, n = U.who.length, m = lim(); U.bar(U.who.map((w, i) => ({ name: w.name, big: S.score[i], small: S.phase === 'over' ? `${S.hits[i]} ${S.hits[i] === 1 ? 'dunk' : 'dunks'}` : U.free ? `${S.hits[i]} of ${S.thrown[i]}` + (S.run > 1 ? ` · longest run ${S.run}` : '') : n < 2 || i === S.turn ? `Ball ${Math.min(m, S.thrown[i] + (S.phase === 'aim' || S.phase === 'ready' ? 1 : 0))} of ${m}` + (md() === 'town' ? ` · ${S.down} of ${N} dunked` : S.streak[i] > 1 ? ` · ${S.streak[i]} in a row` : '') + (n < 2 && S.best ? ` · best ${S.best}` : '') + (i === 0 && S.ck !== 'normal' ? ' · ' + CHN[CHL.indexOf(L)] : '') : S.thrown[i] >= m ? 'Done' : 'Next', on: n > 1 && i === S.turn && S.phase !== 'over' })));
    const w = md() === 'beach' && Math.abs(S.wind) > .2 && S.thrown[S.turn] < 3 && S.phase === 'aim' && !me().cpu ? `The wind pushes it ${S.wind < 0 ? 'left' : 'right'}. Aim ${Math.abs(S.wind) > .6 ? 'well' : 'a little'} ${S.wind < 0 ? 'right' : 'left'}.` : '';
    U.hint(w || (S.phase !== 'aim' || S.thrown[S.turn] > 1 ? '' : me().far ? `${me().name} is throwing.` : me().cpu ? '' : md() === 'laugh' ? 'Hands on the seat: they hold on. Hands up: now.' : U.touch ? 'Flick a ball at the round target. A harder flick flies flatter.' : U.hm ? 'Point at the target, hold the button or Space, and let go in the gold.' : 'Flick at the target with the mouse: harder flies flatter.'));
  }
  const state = () => ({ who: U.who.map(w => w.name), md: U.run, turn: S.turn, score: S.score.slice(), thrown: S.thrown.slice(), hits: S.hits.slice(), streak: S.streak.slice(), phase: S.phase === 'over' ? 'over' : 'ready', sit: who });
  function load(m) { S.turn = m.turn ? 1 : 0; const g = (a, hi) => (a || [0, 0]).slice(0, 2).map(v => clamp(v | 0, 0, hi)); S.score = g(m.score, 99999); S.thrown = g(m.thrown, BALLS); S.hits = g(m.hits, BALLS); S.streak = g(m.streak, BALLS); if (m.sit != null) who = clamp(m.sit | 0, 0, N - 1); S.phase = m.phase === 'over' ? 'over' : 'ready'; S.cl = CHL[U.ch()]; S.ck = U.challenge; S.t = 0; swapTo(sitter()); bar(); if (S.phase === 'over') U.say(won(S.score), 3000, true); else U.say(me().you ? 'Your throw' : me().name, 1000); }
  function start() { S = fresh(); S.phase = 'ready'; drag = null; balls.length = 0; hurry = 1; hush(); blow(); swapTo(sitter(), true); bar(); if (U.net && o.send) o.send({ k: 'state', st: state() }); U.say(U.who.length > 1 && !U.net ? U.who[0].you ? 'You throw first' : `${U.who[0].name} throws first` : U.free ? 'Throw as long as you like' : md() === 'classic' ? 'Ten balls' : U.modeName(), 1100); }
  function stop() { S = fresh(); drag = null; hush(); swapTo(sitter(), true); tag.hidden = true; }
  const blow = () => { S.wind = md() === 'beach' ? (R() < .5 ? -1 : 1) * (.25 + .75 * R()) * [.55, .8, 1, 1.15][CHL.indexOf(S.cl)] : 0; };
  // ---- the target on its arm: it swings on the beat at Hard and Pro, and a hit knocks it back
  const Tg = { ph: 0, k: 0, kv: 0 }, tgt = (ahead = 0) => { const a = swayA() * Math.sin(Tg.ph + ahead / T * Math.PI), k = Tg.k; return [PIV[0] + RODL * Math.sin(a) * Math.cos(k), PIV[1] + RODL * Math.sin(k), PIV[2] - RODL * Math.cos(a) * Math.cos(k)]; };
  // ---- a throw: where it was aimed across, and how hard; the flight is the same on both phones of a party
  const BRN = .048, BRB = .15, br = () => md() === 'beach' ? BRB : BRN, gg = () => GR * (md() === 'moon' ? .2 : md() === 'beach' ? .5 : 1);
  const scale = () => D0 / S.cl.d;   /* the booth is where it is; a farther throw line is the same throw, scaled down to it */
  function ideal(x) { const c = scale(), d = Math.hypot(x - HAND[0], PIV[1] - HAND[1]) / c, dz = (PIV[2] - RODL - HAND[2]) / c, k = Math.cos(LOFT); return Math.sqrt(gg() * d * d / (2 * k * k * Math.max(.05, d * Math.tan(LOFT) - dz))); }
  function launchOf(x, v) { const c = scale(), u = [x - HAND[0], PIV[1] - HAND[1]], l = Math.hypot(u[0], u[1]), vh = v * c * Math.cos(LOFT); return { v: [vh * u[0] / l, vh * u[1] / l, v * c * Math.sin(LOFT)], g: gg() * c, w: S.wind * 1.1 * c, r: br() }; }
  /** how high it goes past the target, thrown at x this hard, and how long it takes */
  const past = (x, v) => { const s = launchOf(x, v), t = (PIV[1] - HAND[1]) / s.v[1]; return [HAND[2] + s.v[2] * t - s.g * t * t / 2, t]; }, powV = p => .5 + p;
  const zone = () => { const x = S.ax, v0 = ideal(x), ok = (S.cl.r + br() * .5) * .8, z = PIV[2] - RODL; let a = .5, b = .5; while (a > .01 && Math.abs(past(x, v0 * powV(a - .01))[0] - z) < ok) a -= .01; while (b < .99 && Math.abs(past(x, v0 * powV(b + .01))[0] - z) < ok) b += .01; return [a, b]; };
  const balls = [];
  function toss(x, v) { if (S.phase !== 'aim') return; const s = launchOf(clamp(x, -2.5, 3), clamp(v, 2, 45)); if (U.net && o.send) o.send({ k: 'throw', s }); fly(s); }
  function fly(s, far) {
    S.phase = 'fly'; S.t = 0; drag = null; S.cpu = null; if (U.on()) S.thrown[S.turn]++; while (balls.length > 6) balls.shift(); const r = s.r > .1 ? BRB : BRN;
    const b = { p: HAND.slice(), o: HAND.slice(), v: s.v.map(x => clamp(+x || 0, -60, 60)), g: clamp(+s.g || GR, .8, 20), w2: clamp(+s.w || 0, -6, 6), r, q: [0, 0, 0, 1], w: r > .1 ? [-5, 2, 1] : [-22, 3, 0], t: 0, mode: 'fly', done: false, al: 1 };
    b.local = !far; balls.push(b); bar(); snd.wake(); snd.noise(.09, 700, .16, { to: 2200, q: 1.1, atk: .02 }); if (U.touch && navigator.vibrate && !far && !me().cpu && U.on()) navigator.vibrate(12); U.hint('');
  }
  function clunk(k, hi) { if (k < .3) return; const g = clamp(k / 6, .1, 1); if (hi) { snd.tone(.16 * g, 300, .09, { type: 'triangle', to: 220 }); snd.noise(.10 * g, 1600, .05); } else { snd.noise(.22 * g, 260, .12, { type: 'lowpass', to: 90 }); snd.tone(.14 * g, 130, .1, { to: 70 }); } }
  function step(b, h) {
    const p = b.p, v = b.v, y0 = p[1], r = b.r; v[2] -= b.g * h; if (b.w2 && !b.done) v[0] += b.w2 * h; for (let i = 0; i < 3; i++) p[i] += v[i] * h; b.t += h;
    if (b.mode === 'float') return;
    if (!b.done) { const c = tgt(), R0 = S.cl.r; if (y0 < c[1] && p[1] >= c[1]) { const d = Math.hypot(p[0] - c[0], p[2] - c[2]); b.miss = d / R0; if (d < R0 + r * .5) { b.done = true; v[1] = -Math.abs(v[1]) * .22; v[0] *= .4; v[2] = Math.abs(v[2]) * .3 + .5; Tg.kv += 7 + Math.abs(v[1]) * 2; if (b.local) decide(true, d < R0 * .34); } } }
    if (y0 < YS && p[1] >= YS && p[0] > XL + .03 && p[0] < XR - .03 && p[2] > ZR + .03 && p[2] < ZS) { p[1] = YS - .001; clunk(v[1], true); v[1] *= -.3; v[0] *= .6; Q.flinch = 1; poke(p[0], YF + .1, -.02, .2); }
    if (y0 < YF && p[1] >= YF && p[0] > XL - .03 && p[0] < XR + .03 && p[2] < ZR + .03 && p[2] > ZD) { p[1] = YF - .001; clunk(v[1], false); v[1] *= -.25; poke(p[0], YF + .05, -.03, .25); }
    const dx = p[0] - PX, dy = p[1] - PY, dp = Math.hypot(dx, dy); if (dp < .05 + r && p[2] < 2.18) { const n = [dx / dp, dy / dp], vn = v[0] * n[0] + v[1] * n[1]; if (vn < 0) { v[0] -= 1.6 * vn * n[0]; v[1] -= 1.6 * vn * n[1]; snd.tone(.10, 1180, .18, { type: 'triangle' }); } p[0] = PX + n[0] * (.05 + r); p[1] = PY + n[1] * (.05 + r); }
    if (p[1] > YW - .04 - r) { p[1] = YW - .04 - r; if (v[1] > 0) { snd.noise(.05 * clamp(v[1] / 5, 0, 1), 500, .14, { type: 'lowpass' }); v[1] *= -.12; v[0] *= .4; v[2] *= .4; } }
    const wet = p[0] > XL + .04 && p[0] < XR - .04 && p[1] > YF + .03 && p[1] < YB - .03;
    if (wet && p[2] < ZW + r * .3 && v[2] < 0 && p[2] > ZW - .4) { b.mode = 'float'; v[0] *= .2; v[1] *= .2; v[2] = 0; p[2] = ZW; splash(p[0], p[1], .25, 10); }
    const gz = Math.abs(p[0]) < 1.75 && p[1] > -.86 && p[1] < .85 ? ZD : 0; if (!wet && p[2] < gz + r) { p[2] = gz + r; if (v[2] < 0) { if (v[2] < -1) clunk(-v[2], false); v[2] *= r > .1 ? -.62 : -.32; } const f = Math.exp(-h * 2.5); v[0] *= f; v[1] *= f; b.w = [-v[1] / r, v[0] / r, 0]; }
    if (!b.done && (p[1] > PIV[1] + .35 || v[1] < 0 && b.t > .1 || b.t > 4)) { b.done = true; if (b.local) decide(false, false, b.miss); }
  }
  function decide(hit, bull, miss) {   /* the thrower's phone says how it went; the other phone hears it */
    if (!U.on()) return apply({ hit, bull, pts: 0, dbl: false }); const i = S.turn, held = hit && md() === 'laugh' && !Q.open; if (held) hit = bull = false;
    const k = hit ? S.streak[i] : 0, dbl = hit && Q.dance > 0 && md() !== 'laugh', one = md() === 'town' ? 10 + 5 * S.down : 10 + 5 * Math.min(k, 4);
    const r = { hit, bull: !!bull, pts: hit ? (one + (bull ? 5 : 0)) * (dbl ? 2 : 1) : 0, dbl, held, near: !hit && !held && miss < 1.9 }; if (U.net && o.send) o.send({ k: 'res', r }); apply(r);
  }
  const ding = () => { [[1046, .16, .9], [1568, .08, .7], [2093, .05, .5]].forEach(([f, v, l]) => snd.tone(v, f, l, { type: 'sine', atk: .003 })); snd.noise(.14, 900, .06); };
  function apply(r) {
    S.res = r; S.t = 0; const i = S.turn;
    if (U.on()) { if (r.hit) { S.score[i] += r.pts; S.hits[i]++; S.streak[i]++; S.run = Math.max(S.run, S.streak[i]); if (md() === 'town') S.down++; } else S.streak[i] = 0; bar(); }
    if (r.hit) { ding(); flash = 1; dunk(); S.phase = 'dunk'; if (U.on()) { U.say(r.dbl ? `Double! +${r.pts}` : r.bull ? `Dead center! +${r.pts}` : `Splash! +${r.pts}`, 1700, true); if (S.streak[i] > 1 && md() !== 'town') setTimeout(() => { if (U.on()) U.say(`${S.streak[i]} in a row`, 900); }, 1500); } if (U.touch && navigator.vibrate && U.on() && !me().cpu && !me().far) navigator.vibrate([20, 30, 40]); }
    else if (r.held) { S.phase = 'show'; ding(); Q.flinch = 1; Q.sv += 2; U.say('They held on', 1100); speak('close', .5); }
    else { S.phase = 'show'; const c = r.near; Q.tp = c ? POINT : R() < .55 ? TONGUE : POINT; Q.taunt = 1.7; if (Q.tp === POINT) laugh(.15); speak(c ? 'close' : 'miss', .22); snd.tone(.06, 880, .35, { to: 440, type: 'sine', at: .2 }); }
  }
  function next() {
    if (U.net && U.guest) return; const n = U.who.length, m = lim(), town = md() === 'town'; if (U.free && town && S.down >= N) S.down = 0; if (!U.free && (town && S.down >= N || S.thrown.slice(0, n).every(v => v >= m))) return over();
    let t = S.turn; if (n > 1 && (S.thrown[t] >= m || S.thrown[t] % sets() === 0) && S.thrown[1 - t] < m) t = 1 - t; S.turn = t; S.phase = 'ready'; S.t = 0; hurry = 1; blow();
    swapTo(sitter()); bar(); if (n > 1) U.say(me().you && U.net ? 'Your throw' : me().name, 900); if (U.net && o.send) o.send({ k: 'state', st: state() });
  }
  function over() {
    const left = md() === 'town' && U.who.length < 2 && S.down >= N ? lim() - S.thrown[0] : 0; if (left > 0) { S.score[0] += left * 10; U.say(`${left} to spare, +${left * 10}`, 1800, true); }
    S.phase = 'over'; if (U.who.length < 2 && S.score[0] > S.best) { S.best = S.score[0]; keep.set('dunk-best-' + mk(), S.best); } bar(); if (U.net && o.send) o.send({ k: 'state', st: state() });
    if (U.who.length > 1) U.say(won(S.score), 2600, true); setTimeout(() => { if (U.on() && S.phase === 'over' && !U.guest) U.menu('again'); }, U.who.length > 1 || left ? 1800 : 900);
  }
  function cpuTick(dt) {
    if (!S.cpu) { const L = LV[U.on() ? U.level : 'auto'] || LV.normal; S.cpu = { t: 0, wind: 1.1 + R() * .7, ex: gauss() * L.x, ev: gauss() * L.v * (md() === 'moon' ? .5 : 1), see: L.x < .15 ? 1 : L.x < .25 ? .85 : .6 }; }
    const c = S.cpu; c.t += dt; if (c.t < c.wind) return; const fl = past(PIV[0], ideal(PIV[0]))[1];
    if (md() === 'laugh') { if (c.t < c.wind + 6 && !(Q.lk && Q.lt > fl + .1 - c.ev && Q.u >= 1) && R() < c.see) return; }   /* it waits for their hands to go up */
    const s = scale(), x = tgt(fl)[0] + c.ex - S.wind * 1.1 * s * fl * fl / 2 * c.see; toss(x, ideal(x) * (1 + c.ev));
  }
  // ---- what they say, and how it sounds
  const said = {}, sayQ = { t: 0, n: 0 }; let voice = 0;
  function speak(kind, wait = 0, chance = 1) {
    if (!U.on() || S.phase === 'over' || R() > chance) return; clearTimeout(voice);
    voice = setTimeout(() => { if (!U.on() || Q.st === 'leave') return; const w = WHO[Q.who], L = w[kind], k = w.k + kind; let q = said[k]; if (!q || !q.length) q = said[k] = L.map((_, i) => i).sort(() => R() - .5); const s = L[q.pop()]; bub.firstChild.textContent = s; bub.classList.remove('on'); void bub.offsetWidth; bub.classList.add('on'); sayQ.t = 1.5 + s.length * .042; sayQ.w = bub.offsetWidth; sayQ.h = bub.offsetHeight;
      const n = clamp(Math.round(s.length / 4.2), 2, 11), up = /[?]$/.test(s); for (let i = 0; i < n; i++) snd.tone(.022, w.pitch * (.88 + R() * .36) * (up && i > n - 3 ? 1.3 : 1), .06, { type: 'triangle', to: w.pitch * (.8 + R() * .3), at: i * .078, atk: .008 }); }, wait * 1000);
  }
  const hush = () => { clearTimeout(voice); sayQ.t = 0; bub.classList.remove('on'); }, laugh = at => { const p = WHO[Q.who].pitch * 1.5; for (let i = 0; i < 6; i++) snd.tone(.026 * (1 - i * .1), p * (1.1 - i * .05), .085, { type: 'triangle', to: p * .72, at: at + i * .135, atk: .01 }); };
  // ---- the sitter: where they are, what they are doing, and which drawing that is
  const FY = -.06, Q = { st: 'sit', t: 0, who, tag: '', hex: '#fff', p: [XS, FY, SZ], v: [0, 0, 0], seat: 0, nerve: 0, flinch: 0, taunt: 0, tp: TONGUE, dance: 0, soak: 0, wet: 0, next: null, i: SMUG, was: SMUG, u: 1, f: 1, wf: 1, sq: 1, sv: 0, roll: 0, al: 1, beck: 3, lk: 0, lt: 1.5, open: false, prop: { on: 0, p: [0, 0, 0], v: [0, 0, 0], a: 0 }, T: { x: 0, z: 0, r: 0, sx: 1, sz: 1, b: 0 } };
  const draws = (i, f = 1) => { if (Q.i === i && Q.f === f) return; Q.was = Q.i; Q.wf = Q.f; Q.i = i; Q.f = f; Q.u = 0; Q.sv += i === SCARED ? 1.6 : 1; };
  function take(w) { Q.who = w.i; Q.tag = w.tag; Q.hex = w.hex; Q.prop.on = 0; Q.soak = Q.dance = Q.taunt = Q.nerve = 0; Q.roll = 0; Q.al = 1; sheet(w.i); }
  function swapTo(w, now) {
    if (now || !U.on()) { take(w); Q.next = null; Q.st = 'sit'; Q.t = 0; Q.p = [XS, FY, SZ]; Q.seat = 0; Q.i = Q.was = SMUG; Q.u = Q.f = 1; Q.beck = 2 + R() * 2; if (U.on()) speak('hi', .9); return; }
    if (w.i === Q.who && w.tag === Q.tag || Q.next) return; sheet(w.i); Q.next = w; Q.st = 'leave'; Q.t = 0; hush();
  }
  function dunk() { hush(); Q.st = 'drop'; Q.t = 0; Q.p[2] += .14; Q.v = [0, 0, .5]; Q.wet = Q.spat = 0; Q.taunt = Q.dance = Q.soak = Q.nerve = 0; Q.dip = 0; shake = .6; draws(FALL); Q.was = FALL; Q.wf = Q.u = 1; Q.sv = 2.2; snd.noise(.22, 220, .14, { type: 'lowpass', to: 80 }); snd.tone(.1, 90, .2, { to: 50 }); const p = WHO[Q.who].pitch; snd.tone(.05, p * 2.6, .5, { type: 'triangle', to: p * 1.5, atk: .02 });
    const w = WHO[Q.who].prop, H = Q.prop; if (w) { H.on = 1; H.p = [Q.p[0] - .06, FY - .01, Q.p[2] + .88]; H.v = [-.35, 0, 1.7]; H.a = 0; } }
  const goTo = (q, r) => { for (let i = 0; i < 3; i++) Q.p[i] = mix(Q.p[i], q[i], r); };
  /** a point of the figure as it stands now, from its place on the drawing (192nds, 270ths) */
  function spotOf(ux, uy) { const a = axOf(Q.i), k = U1 * (Q.i === SPIT || Q.i === BIT ? BUST : 1), t = Q.T, x = (ux - a[0]) * k * Q.f * t.sx, z = (a[1] - uy) * k * t.sz, c = Math.cos(t.r), s = Math.sin(t.r); return [Q.p[0] + t.x + x * c + z * s, FY, Q.p[2] + t.z - x * s + z * c]; }
  const axOf = i => (WHO[Q.who].ax || {})[i] || AX[i], HEADS = [[96, 62], [97, 62], [96, 62], [78, 62], [92, 62], [92, 88], [100, 74], [74, 74], [80, 52], [96, 72]], headAt = () => spotOf(...HEADS[Q.i]);
  function grab() { if (!Q.prop.on) return; Q.prop.on = 0; snd.noise(.05, 1500, .1, { type: 'bandpass' }); }
  function sitTick(dt, m) {
    const e = r => 1 - Math.exp(-dt * r), k = m.kick || 0, g = GR * gk(), laughs = md() === 'laugh', T0 = Q.T; Q.t += dt * (Q.st === 'sit' ? 1 : hurry); Q.flinch = Math.max(0, Q.flinch - dt * 3); Q.taunt -= dt; Q.dance -= dt;
    Q.u = Math.min(1, Q.u + dt / (Q.i === DANCE ? .07 : .11)); Q.sv += (-300 * (Q.sq - 1) - 17 * Q.sv) * dt; Q.sq = clamp(Q.sq + Q.sv * dt, .7, 1.35);
    const was = Q.soak; Q.soak = Math.max(0, Q.soak - dt); if (was >= .55 && Q.soak < .55) { const hd = headAt(); for (let i = 0; i < 30; i++) { const a = R() * 6.2832; drops.push({ p: [hd[0] + Math.cos(a) * .2, hd[1] - .02, hd[2] - .2 + (R() - .3) * .5], v: [Math.cos(a) * (1.4 + R() * 1.6), Math.sin(a) * (.6 + R()), .6 + R() * 1.4], r: .006 + R() * .008 }); } snd.noise(.05, 2600, .4, { type: 'highpass' }); }
    Q.nerve = Math.max(0, Q.nerve - dt * 2.4); if (U.on() && (S.streak[S.turn] > 1 && (U.holding() || drag) || Q.flinch > .4)) Q.nerve = 1;
    const T = { x: 0, z: 0, r: 0, sx: 1, sz: 1, b: 0 }, t = time; let snap = 14;
    if (Q.st === 'sit') {
      goTo([XS, FY, SZ], e(9)); Q.seat = mix(Q.seat, 0, e(8)); Q.roll = 0; Q.al = Math.min(1, Q.al + dt * 6);
      if (m.onDrop && (U.on() || R() < .5) && !laughs) { Q.dance = 6.5; if (U.on() && S.phase !== 'over') U.say('Double points while they dance', 1600); }
      const air = balls.some(b => b.mode === 'fly' && !b.done);
      if (laughs && !Q.soak) { Q.lt -= dt; if (Q.lt <= 0) { Q.lk = Q.lk ? 0 : 1 + (R() * 3 | 0); const c = 1 + .35 * (1 - CHL.indexOf(S.cl)) * (Q.lk ? 1 : -.4); Q.lt = Q.lk ? (1.05 + R() * .55) * c : (1 + R() * 1.6) * c; if (Q.lk === 1) laugh(0); if (Q.lk && S.phase === 'aim' && sayQ.t <= 0) speak('idle', .1, .5); } }
      else if (U.on() && S.phase === 'aim' && !air) { Q.beck -= dt; if (Q.beck < 0) { Q.beck = 4.2 + R() * 2.6; Q.taunt = 1.7; Q.tp = R() < .5 ? POINT : TONGUE; if (Q.tp === POINT) laugh(0); speak(S.streak[S.turn] > 1 && R() < .5 ? 'fear' : 'idle', .15); } }
      else if (!U.on()) { Q.beck -= dt; if (Q.beck < 0) { Q.beck = 3 + R() * 4; Q.taunt = 1.7; Q.tp = R() < .5 ? POINT : TONGUE; } }
      let i = SMUG, f = 1; if (Q.soak > 0) i = SOAKED; else if (laughs) i = Q.lk ? [SMUG, POINT, TONGUE, DANCE][Q.lk] : SMUG; else if (Q.dance > 0) { i = DANCE; f = Math.floor(Tg.ph / Math.PI) & 1 ? 1 : -1; } else if (air && Q.t > .1 || Q.nerve > .3) i = SCARED; else if (Q.taunt > 0) i = Q.tp;
      draws(i, f); Q.open = !!(laughs && Q.lk && !Q.soak);
      if (i === SMUG) { T.b = .012 * Math.sin(t * 1.35) + .008 * k; T.sz = 1 + .009 * Math.sin(t * 2.1); T.r = .008 * Math.sin(t * .9); }
      else if (i === POINT) { T.z = .016 * Math.abs(Math.sin(t * 10)); T.r = .022 * Math.sin(t * 10); T.sz = 1 + .014 * Math.sin(t * 20); T.b = .02 * Math.sin(t * 5); }
      else if (i === TONGUE) { T.r = .055 * Math.sin(t * 9); T.b = .035 * Math.sin(t * 9 + .6); snap = 40; }
      else if (i === SCARED) { T.x = .006 * Math.sin(t * 57); T.z = .004 * Math.sin(t * 49); T.b = -.02; snap = 60; }
      else if (i === DANCE) { const b = Tg.ph; T.sz = 1 + .045 * Math.cos(b * 2); T.sx = 1 - .02 * Math.cos(b * 2); T.r = .05 * Math.sin(b); T.b = .05 * Math.sin(b); T.z = .03 * Math.abs(Math.sin(b)); snap = 50; }
      else { T.sz = 1 - .02 * Math.sin(t * 1.6); if (Q.soak < .55) { T.r = .085 * Math.sin(t * 44); T.b = .05 * Math.sin(t * 44 + 1); snap = 90; } }
      if (Q.flinch > 0) T.b -= .05 * Q.flinch;
    } else if (Q.st === 'leave') { draws(SMUG); T.sz = 1 + .3 * Q.t; Q.p[2] = SZ + 2.6 * Q.t * Q.t + .3 * Q.t; Q.al = clamp(1.15 - Q.t / .28, 0, 1); if (Q.t > .3) { const w = Q.next; Q.next = null; take(w); Q.st = 'enter'; Q.t = 0; Q.p = [XS, FY, SZ + .95]; Q.v = [0, 0, -1]; Q.al = 0; Q.i = Q.was = DANCE; Q.u = 1; } }
    else if (Q.st === 'enter') { Q.seat = mix(Q.seat, 0, e(12)); Q.al = Math.min(1, Q.al + dt * 7); Q.v[2] -= GR * dt * 1.2; Q.p[2] += Q.v[2] * dt; T.sz = 1.05; if (Q.p[2] <= SZ) { Q.p[2] = SZ; Q.st = 'sit'; Q.t = 0; Q.sv = -4.5; Q.beck = 3 + R() * 2; draws(SMUG); snd.noise(.12, 240, .1, { type: 'lowpass' }); snd.tone(.08, 120, .1, { to: 70 }); speak('hi', .3); } }
    else if (Q.st === 'drop') { Q.seat = Math.min(1.4, Q.seat + dt * 9); Q.v[2] -= g * dt; Q.p[2] += Q.v[2] * dt; Q.roll += dt * .35; T.sz = 1 + clamp(-Q.v[2] * .025, -.05, .12); T.sx = 2 - T.sz; T.b = .03 * Math.sin(t * 19); snap = 30;
      if (!Q.wet && Q.p[2] < ZW + .42) { Q.wet = 1; splash(Q.p[0], .02, 1, 74); }
      if (Q.wet) { Q.v[2] *= Math.exp(-dt * 6); if (Q.p[2] < ZW - .12 || Q.t > 3) { Q.st = 'under'; Q.t = 0; } } }
    else if (Q.st === 'under') { const lo = ZW - .62; Q.p[2] = mix(Q.p[2], Q.t < .45 ? lo : lo - .5, e(5)); Q.roll = mix(Q.roll, 0, e(3)); T.r = .07 * Math.sin(t * 7); T.b = .06 * Math.sin(t * 8.3); if (R() < dt * 45) bubble(Q.p[0] + (R() - .5) * .3, (R() - .5) * .2 - .15, Q.p[2] + .1 + R() * .5, .006 + R() * .016); if (Q.t > .8) { Q.st = 'up'; Q.t = 0; Q.p[2] = ZW - .95; Q.i = Q.was = SPIT; Q.u = Q.f = 1; Q.roll = 0; Q.sv = 3; } }
    else if (Q.st === 'up') { const D = .34, a = .95, b = 2.35, dip = Math.max(0, 1 - Math.abs(Q.t - a - D / 2) / (D / 2), 1 - Math.abs(Q.t - b - D / 2) / (D / 2)), town = md() === 'town' && U.on();
      Q.p[2] = mix(Q.p[2], ZW + .012 * Math.sin(t * 3.2) - 1.02 * ease(clamp(dip, 0, 1)), e(dip > 0 ? 30 : 9)); T.r = .02 * Math.sin(t * 2.1); T.b = .012 * Math.sin(t * 2.7); T.sz = 1 + .01 * Math.sin(t * 5);
      if (Q.t < .5 && R() < dt * 30) poke(Q.p[0] + (R() - .5) * .5, (R() - .5) * .3, -.25, .12); if (!Q.spat && Q.t > .3) { Q.spat = 1; spit(); poke(Q.p[0], 0, .3, .25); snd.noise(.10, 1200, .3, { type: 'lowpass', to: 400 }); }
      if (Q.spat === 1 && Q.t < .9 && R() < dt * 34) spit(1);
      if (Q.t > a + D / 2 && Q.spat < 2) { Q.spat = 2; splash(Q.p[0], -.05, .28, 8); Q.i = Q.was = BIT; Q.u = 1; if ((WHO[Q.who].prop || {}).back === 'bit') grab(); speak('wet', .25); }
      if (Q.t > b + D / 2) { splash(Q.p[0], -.05, .28, 8); if ((WHO[Q.who].prop || {}).back === 'climb') grab(); if (town) { S.phase === 'dunk' && next(); if (Q.st === 'up') { Q.st = 'climb'; Q.t = 0; } else { Q.p[2] = -9; Q.t = .3; } } else { Q.st = 'climb'; Q.t = 0; Q.p = [.02, FY, ZW - .75]; Q.i = Q.was = CLIMB; Q.u = 1; } } }
    else if (Q.st === 'climb') { if (Q.t > .2) Q.seat = mix(Q.seat, 0, e(5)); const L = .02, A = .8, B2 = A + .34;
      if (Q.t < A) { const u = Q.t / A, n = 3, s = Math.min(n - 1, Math.floor(u * n)), w = (s + ease(clamp((u * n - s) * 1.35, 0, 1))) / n; Q.p[0] = L; Q.p[2] = mix(ZW - .75, SZ + .34, w); T.r = (s & 1 ? .05 : -.05) * Math.sin(Math.PI * clamp(u * n - s, 0, 1)); T.sz = 1 + .03 * Math.sin(Math.PI * clamp(u * n - s, 0, 1)); if (s !== Q.step) { Q.step = s; snd.tone(.03, 210 + s * 40, .07, { type: 'triangle' }); } if (Q.p[2] < ZW + .5 && R() < dt * 30) poke(L + (R() - .5) * .3, 0, -.18, .14); }
      else if (Q.t < B2) { const u = (Q.t - A) / .34; if (u > .35) draws(SOAKED); Q.p[0] = mix(L, XS, ease(u)); Q.p[2] = mix(SZ + .34, SZ, u) + .2 * Math.sin(Math.PI * u); }
      else { Q.p = [XS, FY, SZ]; Q.st = 'sit'; Q.t = 0; Q.step = -1; Q.soak = 2.3; Q.sv = -3.5; Q.beck = 3.4; draws(SOAKED); for (let i = 0; i < 12; i++) drops.push({ p: [XS + (R() - .5) * .5, -.1, SZ], v: [(R() - .5) * 1.4, -.4 * R(), .5 + R()], r: .005 + R() * .007 }); snd.noise(.10, 500, .12, { type: 'lowpass' }); } }
    for (const j in T) T0[j] = mix(T0[j], j === 'r' ? T[j] + Q.roll : T[j], e(snap));
    const H = Q.prop, pw = WHO[Q.who].prop; if (H.on && pw) { H.v[2] -= g * .8 * dt; for (let i = 0; i < 3; i++) H.p[i] += H.v[i] * dt; const wz = ZW + hAt(H.p[0], 0) + pw.w * .24; if (H.p[2] < wz && H.v[2] < 0) { if (H.v[2] < -1) splash(H.p[0], -.05, .18, 7); H.p[2] = wz; H.v = [H.v[0] * Math.exp(-dt * 2) + (Q.p[0] - .42 - H.p[0]) * dt * .8, 0, 0]; } else H.a += dt * 2.2; if (H.v[2] === 0) H.a = mix(H.a, .10 * Math.sin(t * 1.9), e(5)); H.p[0] = clamp(H.p[0], XL + .2, XR - .2); }
    if ((Q.soak > .55 || Q.st === 'up' || Q.st === 'climb') && R() < dt * 11) { const hd = headAt(); if (hd[2] > ZW + .2) drops.push({ p: [hd[0] + (R() - .5) * .5, hd[1] - .03, hd[2] - .15 - R() * .5], v: [0, 0, -.2], r: .005 + R() * .005 }); }
    sayQ.t -= dt; if (sayQ.t <= 0 && bub.classList.contains('on')) bub.classList.remove('on');
  }
  function spit(one) { const a = Q.i === SPIT ? spotOf(136, 86) : headAt(); for (let i = 0; i < (one ? 1 : 12); i++) drops.push({ p: [a[0], a[1] - .02, a[2]], v: [1 + R() * .9, -.3 - R() * .5, .5 + R() * .7], r: .006 + R() * .007 }); if (!one) snd.noise(.06, 1800, .5, { type: 'bandpass', q: 2 }); }
  // ---- the water: a sheet of heights that ripples (the wave equation, coarse), the drops in the air and the bubbles under it
  const NX = 34, NY = 12, WX0 = XL + .02, WX1 = XR - .02, WY0 = YF + .012, WY1 = YB - .015, dX = (WX1 - WX0) / (NX - 1), dY = (WY1 - WY0) / (NY - 1);
  const hh = new Float32Array(NX * NY), hv = new Float32Array(NX * NY), drops = [], bubs = [], crowns = [], foam = [], marks = [];
  function hAt(x, y) { const fx = clamp((x - WX0) / dX, 0, NX - 1.001), fy = clamp((y - WY0) / dY, 0, NY - 1.001), i = fx | 0, j = fy | 0, u = fx - i, v = fy - j, k = j * NX + i; return mix(mix(hh[k], hh[k + 1], u), mix(hh[k + NX], hh[k + NX + 1], u), v); }
  function poke(x, y, amt, rad) { const r2 = rad * rad; for (let j = 0; j < NY; j++) { const yy = WY0 + j * dY - y; if (yy * yy > r2 * 6) continue; for (let i = 0; i < NX; i++) { const xx = WX0 + i * dX - x, d2 = xx * xx + yy * yy; if (d2 < r2 * 6) hv[j * NX + i] += amt * Math.exp(-d2 / r2); } } }
  function waterStep(dt) {
    const n = Math.max(1, Math.ceil(dt * 120)), h = dt / n, c2 = 1.3 * 1.3, ix = 1 / (dX * dX), iy = 1 / (dY * dY);
    for (let s = 0; s < n; s++) { for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = hh[k], l = i ? hh[k - 1] : c, r = i < NX - 1 ? hh[k + 1] : c, u = j ? hh[k - NX] : c, d = j < NY - 1 ? hh[k + NX] : c; hv[k] = (hv[k] + c2 * ((l + r - 2 * c) * ix + (u + d - 2 * c) * iy) * h) * (1 - 1.1 * h) - c * .25 * h; } for (let k = 0; k < hh.length; k++) hh[k] = clamp(hh[k] + hv[k] * h, -.14, .14); }
  }
  const inTank = (x, y) => x > WX0 && x < WX1 && y > WY0 && y < WY1;
  function splash(x, y, k, n) {
    poke(x, y, -1.6 * k, .16 + .14 * k); crowns.push({ x, y, t: 0, k }); for (let i = 0; i < 3 * k + 1; i++) foam.push({ x: x + (R() - .5) * .4 * k, y: y + (R() - .5) * .25 * k, r: .08 + R() * .14 * k, t: 0, life: 1.4 + R() * 1.6 });
    for (let i = 0; i < n; i++) { const a = R() * 6.2832, u = (.6 + R()) * (1 + k * 1.3), up = (2.2 + R() * 2.8) * (.45 + .55 * k); drops.push({ p: [x + Math.cos(a) * .15 * k, y + Math.sin(a) * .1 * k, ZW + .02], v: [Math.cos(a) * u * .55, Math.sin(a) * u * .45 - .25 * k, up], r: (.007 + R() * .014) * (.6 + .4 * k) }); }
    if (k > .5) { snd.noise(.34, 900, .7, { type: 'lowpass', to: 160, atk: .01 }); snd.noise(.16, 3200, .55, { type: 'highpass', atk: .01 }); snd.tone(.12, 140, .3, { to: 60 }); for (let i = 0; i < 6; i++) snd.tone(.03, 420 + R() * 500, .07, { to: 900 + R() * 600, at: .35 + i * .09 }); }
    else { snd.noise(.10, 1400, .25, { type: 'lowpass', to: 300 }); snd.tone(.04, 500, .08, { to: 900, at: .05 }); }
  }
  function bubble(x, y, z, r) { if (bubs.length < 70) bubs.push({ p: [x, y, z], r, w: R() * 6, t: 0 }); }
  function fxTick(dt, m) {
    waterStep(dt); if (m.onKick && (m.bass || 0) > .4) poke(WX0 + R() * (WX1 - WX0), WY0 + R() * (WY1 - WY0), -.06 * (m.bass || 0), .1);
    if (R() < dt * .6) bubble(WX0 + .1 + R() * (WX1 - WX0 - .2), WY0 + .1 + R() * (WY1 - WY0 - .2), ZD + .04, .004 + R() * .006);
    for (let i = drops.length - 1; i >= 0; i--) { const d = drops[i]; d.v[2] -= GR * gk() * dt; for (let k = 0; k < 3; k++) d.p[k] += d.v[k] * dt; const wet = inTank(d.p[0], d.p[1]); if (wet && d.p[2] < ZW + hAt(d.p[0], d.p[1]) && d.v[2] < 0) { poke(d.p[0], d.p[1], -d.r * 9, .07); drops.splice(i, 1); } else if (!wet && d.p[2] < (Math.abs(d.p[0]) < 1.75 && d.p[1] > -.86 ? ZD : 0) + .003) { if (marks.length < 40 && d.r > .008) marks.push({ x: d.p[0], y: d.p[1], z: Math.abs(d.p[0]) < 1.75 && d.p[1] > -.86 ? ZD : 0, r: d.r * 5, t: 0 }); drops.splice(i, 1); } }
    while (drops.length > 160) drops.shift();
    for (let i = bubs.length - 1; i >= 0; i--) { const b = bubs[i]; b.t += dt; b.p[2] += (.25 + b.r * 14) * dt; b.p[0] += Math.sin(b.t * 9 + b.w) * .05 * dt; if (b.p[2] > ZW + hAt(b.p[0], b.p[1]) - b.r) { poke(b.p[0], b.p[1], -.05 - b.r * 4, .06); if (b.r > .01) snd.tone(.012, 700 + R() * 500, .05, { to: 1400 }); bubs.splice(i, 1); } }
    for (const c of crowns) c.t += dt; while (crowns.length && crowns[0].t > .7) crowns.shift(); for (const f of foam) f.t += dt; for (let i = foam.length - 1; i >= 0; i--) if (foam[i].t > foam[i].life) foam.splice(i, 1); for (const k of marks) k.t += dt; while (marks.length && marks[0].t > 9) marks.shift();
  }
  // ---- the live shapes
  const T3 = p => pose(p, [0, 0, 0, 1]), Rx = a => pose([0, 0, 0], qAxis(1, 0, 0, a)), Ry = a => pose([0, 0, 0], qAxis(0, 1, 0, a)), Mx = (...m) => m.reduce((a, b) => mul(a, b)), Sc = (x, y, z) => new Float32Array([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1]), I4 = T3([0, 0, 0]);
  const SBC = [.88, .85, .72, .6], SEAMC = [.72, .1, .08, .6];
  const ballM = G.mesh(globe(3, (x, y, z) => { const d = Math.abs(z - .55 * (x * x - y * y)), k = clamp((d - .03) / .03, 0, 1); return [0, 1, 2, 3].map(i => mix(SEAMC[i], SBC[i], k)); }));
  const PAN = [[.82, .05, .05], [.93, .93, .90], [.95, .62, .04], [.93, .93, .90], [.05, .28, .70], [.93, .93, .90]], beachM = G.mesh(globe(4, (x, y, z) => { const a = (Math.atan2(y, x) / 6.2832 + 1) % 1 * 6, i = Math.floor(a) % 6, c = Math.abs(z) > .95 ? PAN[1] : PAN[i], s = 1 - .22 * Math.exp(-Math.pow((a - Math.round(a)) * 14, 2)); return [c[0] * s, c[1] * s, c[2] * s, .16]; }));
  const RD = [.72, .07, .05, .4], WT = [.92, .9, .84, .4], RIM = [.6, .62, .64, .25];
  const discM = G.mesh(join(rotX(lathe([[0, -.13, [.1, .1, .11, .5]], [1, -.13, RIM], [1, .04, RD], [.80, .04, WT], [.60, .04, RD], [.40, .04, WT], [.20, .04, RD], [0, .04]], 48), Math.PI / 2), sq(globe(2, [.85, .62, .22, .25]), .06, .06, .06, [0, .02, 0])));
  const rodM = G.mesh(join(limb(.014, .014, RODL - .05, [.6, .62, .64, .3], 10), egg(.035, .05, .035, [.08, .08, .09, .4], [0, 0, 0]))), seatM = G.mesh(join(crate(.34, .25, .028, [.30, .17, .08, .6], [0, -.25, 0]), crate(.33, .02, .012, [.16, .09, .04, .6], [0, -.1, -.036]), crate(.33, .02, .012, [.16, .09, .04, .6], [0, -.38, -.036]), crate(.345, .012, .03, [.55, .08, .05, .4], [0, -.505, 0])));
  const dropM = G.mesh(globe(1, [.82, .93, .97, .04])), panelM = G.mesh(crate(.5, .5, .5, [.85, .92, .95, .05])), crownM = G.mesh(lathe([[.55, 0, [.85, .94, .97, .05]], [.75, .45, [.85, .94, .97, .05]], [1, 1, [.85, .94, .97, .05]], [1.04, 1]], 28));
  /* the windsock: four striped cuffs, each hung on the one before */
  const SOCK = [XR + .07, YS - .02, 3.02], cuffM = [0, 1, 2, 3].map(i => { const c = i & 1 ? [.92, .9, .84, .8] : [.80, .16, .05, .8], r0 = .078 - i * .011, r1 = r0 - .011, k = c.map((v, j) => j < 3 ? v * .35 : v); return G.mesh(lathe([[r0 * .93, .002, k], [r0, 0, c], [r1, .112, c], [r1 * .9, .11, k], [r0 * .9, .004, k]], 20)); }), mastM = G.mesh(join(limb(.011, .011, .46, RIM, 10), egg(.02, .02, .02, [.85, .62, .22, .25], [0, 0, .012])));
  function drawSock() {
    G.draw(mastM, T3(SOCK), { shine: 1 }); const w = S.wind, a = Math.abs(w), s = w < 0 ? -1 : 1; let p = [SOCK[0], SOCK[1], SOCK[2] - .05];
    for (let i = 0; i < 4; i++) { const lift = clamp(a * 1.25, 0, 1), ang = s * (Math.PI - (Math.PI / 2 - .06) * lift * (1 - .05 * i) + .12 * (1 - .4 * a) * Math.sin(time * (3.2 + a * 5) - i * 1.1)); G.draw(cuffM[i], Mx(T3(p), Ry(ang)), { shine: .3 }); p = [p[0] + Math.sin(ang) * .108, p[1], p[2] + Math.cos(ang) * .108]; }
  }
  // ---- the sitter's picture, bent and turned about the seat (or the middle, or the water line)
  function figure(i, f, al, dy, sh) {
    const X = sheet(Q.who); if (!X.ok || al <= .01) return; const a = axOf(i), bust = i === SPIT || i === BIT, k = U1 * (bust ? BUST : 1), t = Q.T, sz = t.sz * Q.sq, sx = t.sx * (2 - Q.sq), H = i === SPIT && WHO[Q.who].prop ? 232 : 270, c = Math.cos(t.r), s = Math.sin(t.r), col = i % 5, row = i / 5 | 0;
    const P = (ux, uy) => { const x = (ux - a[0]) * k * f * sx, z = (a[1] - uy) * k * sz; return [Q.p[0] + t.x + x * c + z * s + (sh ? .10 : 0), dy, Q.p[2] + t.z - x * s + z * c - (sh ? .05 : 0)]; };
    const L = 1 + .05 * lit; G.sprite(X, [col / 5, row / 2, (col + 1) / 5, row / 2 + H / 540], [P(-4, 0), P(196, 0), P(-4, H), P(196, H)], { al, tint: sh ? [0, 0, 0] : [L, L * .985, L * .96], bend: t.b * f, zw: ZW, t: time, lo: bust ? ZW - .08 : ZD + .17 });
  }
  let lit = 0;
  function drawProp(p, w, a, dy) { const X = sheet(Q.who), pr = WHO[Q.who].prop; if (!X.ok || !pr) return; const [u0, v0, u1, v1] = pr.uv, h = w * (v1 - v0) * 1080 / ((u1 - u0) * 2000), c = Math.cos(a), s = Math.sin(a), P = (x, z) => [p[0] + x * c + z * s, dy, p[2] - x * s + z * c]; G.sprite(X, pr.uv, [P(-w / 2, h / 2), P(w / 2, h / 2), P(-w / 2, -h / 2), P(w / 2, -h / 2)], { zw: ZW, t: time, al: Q.al }); }
  function drawSitter() {
    const u = Q.u; if (Q.p[2] < -5) return; if (u < 1 && Q.was !== Q.i || u < 1 && Q.wf !== Q.f) figure(Q.was, Q.wf, Q.al * (u < .5 ? 1 : 2 - 2 * u), FY + .004); figure(Q.i, Q.f, Q.al * (u < .5 ? u * 2 : 1), FY);
    const w = WHO[Q.who].prop; if (Q.prop.on) drawProp(Q.prop.p, w.w, Q.prop.a, FY - .02); else if (w && w.back === 'bit' && Q.i === CLIMB) drawProp(spotOf(71, 24), w.w * 1.04, .16 + Q.T.r, FY - .01);
  }
  // ---- the water's own mesh: the surface, and the faces you see through the glass, moved every frame
  const gl = G.gl, NV = NX * NY + NX * 2 + NY * 4, wpos = new Float32Array(NV * 3), wnor = new Float32Array(NV * 3), wcol = new Float32Array(NV * 4), wix = [];
  const FB = NX * NY, SL = FB + NX * 2, SR = SL + NY * 2, ZB = ZD + .065;
  for (let j = 0; j < NY - 1; j++) for (let i = 0; i < NX - 1; i++) { const k = j * NX + i; wix.push(k, k + 1, k + NX, k + NX, k + 1, k + NX + 1); }
  for (let i = 0; i < NX - 1; i++) { const a = FB + i * 2; wix.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); }
  for (let v = 0; v < NV; v++) { const top = v < FB || (v - FB) % 2 === 0; wcol.set(v < FB ? [.10, .34, .40, .03] : top ? [.035, .22, .27, .03] : [.008, .07, .11, .03], v * 4); }
  const wm = { v: gl.createVertexArray(), n: wix.length }, wbuf = []; gl.bindVertexArray(wm.v); [[wpos, 3], [wnor, 3], [wcol, 4]].forEach(([d, k], j) => { const b = gl.createBuffer(); gl.bindBuffer(gl.ARRAY_BUFFER, b); gl.bufferData(gl.ARRAY_BUFFER, d, j < 2 ? gl.DYNAMIC_DRAW : gl.STATIC_DRAW); gl.enableVertexAttribArray(j); gl.vertexAttribPointer(j, k, gl.FLOAT, false, 0, 0); wbuf.push(b); }); gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint16Array(wix), gl.STATIC_DRAW); gl.bindVertexArray(null);
  function waterMesh() {
    for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) { const k = j * NX + i, c = hh[k], gx = ((i < NX - 1 ? hh[k + 1] : c) - (i ? hh[k - 1] : c)) / (2 * dX), gy = ((j < NY - 1 ? hh[k + NX] : c) - (j ? hh[k - NX] : c)) / (2 * dY), l = Math.hypot(gx, gy, 1); wpos.set([WX0 + i * dX, WY0 + j * dY, ZW + c], k * 3); wnor.set([-gx / l, -gy / l, 1 / l], k * 3); }
    for (let i = 0; i < NX; i++) { const a = FB + i * 2, x = WX0 + i * dX; wpos.set([x, WY0, ZW + hh[i], x, WY0, ZB], a * 3); wnor.set([0, -1, 0, 0, -1, 0], a * 3); }
    for (let j = 0; j < NY; j++) { const y = WY0 + j * dY; wpos.set([WX0, y, ZW + hh[j * NX], WX0, y, ZB], (SL + j * 2) * 3); wnor.set([1, 0, 0, 1, 0, 0], (SL + j * 2) * 3); wpos.set([WX1, y, ZW + hh[j * NX + NX - 1], WX1, y, ZB], (SR + j * 2) * 3); wnor.set([-1, 0, 0, -1, 0, 0], (SR + j * 2) * 3); }
    gl.bindBuffer(gl.ARRAY_BUFFER, wbuf[0]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, wpos); gl.bindBuffer(gl.ARRAY_BUFFER, wbuf[1]); gl.bufferSubData(gl.ARRAY_BUFFER, 0, wnor);
  }
  // ---- the picture: the booth framed for the screen, and the farther the throw line the smaller it looks
  const pL = RM.pic(-1.42, -.9, 1.5), pR = RM.pic(1.55, -.9, 1.5), pK = [RM.pic(-1.22, -.6, 1.5), RM.pic(1.45, -.4, 1.5)], pT = RM.pic(0, -1, 4.15), pB = RM.pic(0, -.86, 0), pA = RM.pic(-.1, -.5, 1.75);
  function look(m, dt) {
    const I = U.ins, on = U.on(), W = G.W, H = G.H, side = U.side ? 136 : 0, top = I.t + (on && !U.side ? 66 : 6), bot = I.b + (on && U.up ? 64 : 6), w = W - I.l - I.r - 2 * side, h = H - top - bot;
    Zm = mix(Zm, (on ? S.cl : CHL[1]).zoom, 1 - Math.exp(-(dt || .016) * 3));
    const s0 = Math.min(w / (pR[0] - pL[0]), h / (pT[1] - pB[1])); let s = Math.max(Zm > 1 ? Math.max(s0, Math.min(s0 * Zm, w / (pK[1][0] - pK[0][0]))) : s0 * Zm, W / (2 * CAM.tx), H / (2 * CAM.ty)) * (1 + .004 * (m.kick || 0));
    const over = clamp((s * (pT[1] - pB[1]) - h) / (s * (pT[1] - pB[1]) * .35), 0, 1), fa = mix((pL[0] + pR[0]) / 2, (pK[0][0] + pK[1][0]) / 2, clamp(s / s0 - 1, 0, 1) * 3), fb = mix((pT[1] + pB[1]) / 2, pA[1], over);
    const j = 5 * shake * shake; let cx = I.l + side + w / 2 - s * fa + Math.sin(time * 61) * j, cy = top + h / 2 + s * fb + Math.cos(time * 53) * j;
    RM.look(s, clamp(cx, W - s * CAM.tx, s * CAM.tx), clamp(cy, H - s * CAM.ty, s * CAM.ty), 0);
  }
  function draw(m, dt) {
    if (!U.layout()) return; U.root.style.setProperty('--sy', '17%'); look(m, dt); const k = m.kick || 0, g = .3 + .4 * k + .2 * (m.bass || 0) + .8 * flash + (Q.dance > 0 ? .3 + .3 * Math.sin(time * 8) : 0); lit = k + 2 * flash;
    G.begin(); G.plate(base, RM.A, RM.B, { glowTex: glow, glow: g, lamp: .03 * k + .06 * flash, maskTex: mask, team: U.looks() });
    G.lights = [[0, -3.6, 5.2, 2, [11.5, 10, 8.4]], [-2.6, -1.8, 2.4, 1, [3, 2, 1.2]], [2.8, -1.4, 2.2, 1, [1.2, 1.5, 2.2]], [-.3, -.2, 2.95, .4, [1.6, 1.7, 1.9]], [PX + .5, -2.2, 3.8, 1, [3, 2.6, 2]]]; G.sky = [.12, .13, .2]; G.gnd = [.10, .07, .05];
    for (const b of balls) { const gz = Math.abs(b.p[0]) < 1.75 && b.p[1] > -.86 && b.p[1] < .85 ? ZD : 0, u = clamp(1 - (b.p[2] - gz - b.r) / 1.5, 0, 1); if (b.mode !== 'float' && b.p[1] > -2) G.flat(b.p[0], b.p[1], gz + .002, b.r * (1.3 + (1 - u)), b.r * (1.1 + (1 - u)), [0, 0, 0], .5 * u * u * b.al); }
    for (const q of marks) G.flat(q.x, q.y, q.z + .002, q.r, q.r * .8, [0, 0, 0], .22 * (1 - q.t / 9));
    G.flush(); G.solid();
    G.draw(seatM, Mx(T3([XS, SY, SZ - .028]), Rx(Q.seat)), { shine: .4 });
    const a = swayA() * Math.sin(Tg.ph), Mr = Mx(T3(PIV), Ry(-a), Rx(Tg.k)); G.draw(rodM, Mr, { shine: 1 }); G.draw(discM, Mx(Mr, pose([0, -.02, -RODL], [0, 0, 0, 1], S.cl.r)), { shine: .5, emis: flash > .5 ? [.25 * flash, .12 * flash, .05 * flash] : [0, 0, 0] });
    if (md() === 'beach') drawSock(); drawSitter(); G.solid();
    const bm = b => G.draw(b.r > .1 ? beachM : ballM, pose(b.p, b.q, b.r), { shine: b.r > .1 ? 1.2 : .4, al: b.al < 1 ? b.al : undefined });
    for (const b of bubs) G.draw(dropM, pose(b.p, [0, 0, 0, 1], b.r), { al: .55, shine: 2 });
    for (const b of balls) if (b.mode === 'float') { b.p[2] = ZW + hAt(b.p[0], b.p[1]) + b.r * .35; bm(b); }
    waterMesh(); G.draw(wm, I4, { al: .56, shine: 1.6 });
    for (const b of balls) if (b.mode !== 'float') bm(b);
    for (const d of drops) G.draw(dropM, pose(d.p, [0, 0, 0, 1], d.r), { al: .8, shine: 1.8 });
    for (const c of crowns) { const u = c.t / .7, r = (.18 + .5 * u) * c.k, hgt = .55 * c.k * Math.sin(Math.PI * Math.min(1, u * 1.2)); if (hgt > .01) G.draw(crownM, Mx(T3([c.x, c.y, ZW - .02]), Sc(r, r * .75, hgt)), { al: .5 * (1 - u), shine: 1.6 }); }
    G.draw(panelM, Mx(T3([(XL + XR) / 2, YS, (ZR + .03 + ZS) / 2]), Sc(XR - XL - .06, .006, ZS - ZR - .03)), { al: .06, shine: 2.2 });
    for (const [x, z, y, ww, hh2] of [[-.62, 2.1, YS - .006, .05, 1.1], [-.45, 2.05, YS - .006, .018, .9], [-.75, .8, YF - .02, .06, .9], [.1, .75, YF - .02, .025, .7]]) G.draw(panelM, Mx(T3([x, y, z]), Ry(.6), Sc(ww, .002, hh2)), { al: .07, emis: [.5, .55, .6], shine: 0 });
    G.flush(true);
    for (let i = 0; i < NX - 1; i++) { const p0 = G.at(WX0 + i * dX, WY0 - .004, ZW + hh[i]), p1 = G.at(WX0 + (i + 1) * dX, WY0 - .004, ZW + hh[i + 1]); G.line(p0[0], p0[1], p1[0], p1[1], 1.1, 1.1, [.75, .92, .98], .55, 'line', 1); }
    for (const f of foam) { const z = ZW + hAt(f.x, f.y) + .003, u = f.t / f.life; G.flat(f.x, f.y, z, f.r * (1 + u * .6), f.r * (1 + u * .6) * .7, [.85, .95, 1], .32 * (1 - u) * Math.min(1, f.t * 6), 'disc', 0); }
    G.flush();
    // the name over their head when two are playing, and what they are saying
    const top = Q.i === SPIT || Q.i === BIT ? 30 : Q.i === CLIMB ? 22 : 24, hd = spotOf(HEADS[Q.i][0], top), q = G.at(hd[0], hd[1], hd[2] + .05), show = U.on() && S.phase !== 'over' && !U.open() && hd[2] > ZW + .15 && Q.st !== 'leave' && Q.st !== 'enter';
    tag.hidden = !show || !Q.tag; if (show && Q.tag) { tag.textContent = Q.tag; tag.style.background = Q.hex; tag.style.transform = `translate(${Math.round(q[0] - tag.offsetWidth / 2)}px,${Math.round(q[1] - tag.offsetHeight)}px)`; }
    bub.style.visibility = show ? '' : 'hidden'; if (sayQ.t > -.3 && show) { const f = G.at(...spotOf(HEADS[Q.i][0] - 26, HEADS[Q.i][1] - 6)), x = clamp(f[0] - sayQ.w + 6, 8 + U.ins.l, G.W - sayQ.w - 8), y = Math.max(U.ins.t + (U.side ? 12 : 74), f[1] - sayQ.h - 20); bub.style.transform = `translate(${Math.round(x)}px,${Math.round(y)}px)`; }
  }
  // ---- the game going on: the beat, the target, the sitter, the balls, whose turn it is
  const handX = () => S.ax + S.cl.hand * (Math.sin(time * 1.9) + .5 * Math.sin(time * 3.7 + 1));
  function tick(dt, m) {
    time += dt; flash = Math.max(0, flash - dt * 1.5); shake = Math.max(0, shake - dt * 1.8);
    if (m.onKick) { const d = time - lastK; if (d > .25 && d < 1.5) T = mix(T, d, .3); lastK = time; const q = Math.round((Tg.ph - Math.PI / 2) / Math.PI) * Math.PI + Math.PI / 2; Tg.ph += (q - Tg.ph) * .5; } if (time - lastK > 2.5) T = mix(T, .55, dt);
    Tg.ph += dt / T * Math.PI; Tg.kv += (-70 * Tg.k - 6 * Tg.kv) * dt; Tg.k = clamp(Tg.k + Tg.kv * dt, -.2, 1.2);
    const open = U.open() && U.on(); sitTick(dt, m); fxTick(dt, m);
    const n = Math.max(2, Math.ceil(dt * 240)), h = dt / n; for (const b of balls) { if (b.mode === 'float') { b.p[0] = clamp(b.p[0] + b.v[0] * dt, WX0 + b.r + .01, WX1 - b.r - .01); b.p[1] = clamp(b.p[1] + b.v[1] * dt, WY0 + b.r + .01, WY1 - b.r - .01); b.v[0] *= Math.exp(-dt); b.v[1] *= Math.exp(-dt); b.q = qTurn(b.q, [.3, .2, 0], dt); continue; } for (let i = 0; i < n; i++) step(b, h); b.q = qTurn(b.q, b.w, dt); if (b.t > (b.g < 5 ? 6 : 3.2)) b.al -= dt * 1.5; }
    for (let i = balls.length - 1; i >= 0; i--) if (balls[i].al <= 0) balls.splice(i, 1); const fl = balls.filter(b => b.mode === 'float'); if (fl.length > (fl.some(b => b.r > .1) ? 1 : 3)) balls.splice(balls.indexOf(fl[0]), 1);
    if (open) return; S.t += dt;
    if (S.phase === 'ready' && S.t > (U.free || U.who.length < 2 ? .55 : 1) && Q.st === 'sit' && !Q.next) { S.phase = 'aim'; S.t = 0; S.cpu = null; bar(); }
    else if (S.phase === 'aim' && (!U.on() || me().cpu)) cpuTick(dt);
    else if (S.phase === 'show' && S.t > 1.5 || S.phase === 'dunk' && Q.st === 'sit' && S.t > 2) { if (U.on()) next(); else { S.phase = 'free'; S.auto = 2.5 + R() * 3; } }
    else if (S.phase === 'free') { S.auto -= dt; if (S.auto <= 0 && Q.st === 'sit') { S.phase = 'aim'; S.t = 0; S.cpu = null; } }
  }
  // ---- your hand: a flick from the bottom toward the target; where it points is where it goes, how fast is how flat
  const rush = () => { if (S.phase === 'dunk' && S.t > 1.2) hurry = 2.6; }, cv = U.cv;
  cv.addEventListener('pointerdown', rush, true); U.root.addEventListener('keydown', rush); const rushKey = e => { if (U.on() && (e.key === ' ' || e.key === 'Enter')) rush(); }; addEventListener('keydown', rushKey, true);   /* in a hurry: press anything and they climb out faster */
  U.hold({ can: mine, rate: 1.05, point: (X, Y) => { S.ax = clamp(RM.hit(X, Y, [0, 1, 0], PIV[1])[0], -1.6, 2.2); }, nudge: x => { S.ax = clamp(S.ax + x * 1.1, -1.6, 2.2); }, zone, at: () => { const q = G.at(S.cl.r + PIV[0] + .12, PIV[1], .78); return [clamp(q[0], 96, G.W - 96), Math.min(q[1], G.H - 90 - U.ins.b)]; }, go: p => { const x = handX(); toss(x, ideal(x) * powV(p)); } });
  cv.addEventListener('pointerdown', e => { if (!mine() || e.button) return; const was = U.touch; U.touch = e.pointerType !== 'mouse'; if (was !== U.touch) bar(); snd.wake(); const [x, y] = U.spot(e); drag = { id: e.pointerId, pts: [[x, y, performance.now()]] }; try { cv.setPointerCapture(e.pointerId); } catch (x2) { /* a made-up pointer */ } e.preventDefault(); });
  cv.addEventListener('pointermove', e => { if (!drag || e.pointerId !== drag.id) { if (e.pointerType === 'mouse') cv.style.cursor = mine() ? 'grab' : ''; return; } const [x, y] = U.spot(e); drag.pts.push([x, y, performance.now()]); if (drag.pts.length > 60) drag.pts.shift(); });
  cv.addEventListener('pointerup', e => {
    if (!drag || e.pointerId !== drag.id) return; const P = drag.pts, now = performance.now(); drag = null; if (!mine()) return; const [x, y] = U.spot(e); P.push([x, y, now]); const i = P.length - 1, E = P[i]; let lo = i; while (lo > 0 && now - P[lo - 1][2] < 280) lo--; const s0 = P[lo], dx = E[0] - s0[0], dy = E[1] - s0[1]; if (-dy < Math.max(28, G.H * .04)) return;
    let j = i; while (j > 0 && now - P[j - 1][2] < 90) j--; const f = Math.max(16, now - P[j][2]), sp = Math.hypot(E[0] - P[j][0], E[1] - P[j][1]) / f * 1000, Tp = G.at(...tgt()), xs = E[0] + dx * (Tp[1] - E[1]) / dy, ax = RM.hit(xs, Tp[1], [0, 1, 0], PIV[1])[0];
    toss(ax, ideal(ax) * (1 + (clamp(sp / (2.4 * Math.min(G.H, 900)), .3, 2.6) - 1) * S.cl.give));
  }); cv.addEventListener('pointercancel', () => { drag = null; });
  function drawAim() { if (U.touch || !mine() || !U.hm && !U.aiming()) return; const x = handX(), q = G.at(x, PIV[1] - .05, PIV[2] - RODL), rr = Math.max(9, RM.s * .062 / q[3]), hot = U.holding(); G.spot(q[0], q[1], rr + 2, rr + 2, [0, 0, 0], .5, 'ring', 0); G.spot(q[0], q[1], rr, rr, hot ? [1, .8, .35] : [1, .97, .9], .95, 'ring', 0); G.spot(q[0], q[1], 3, 3, hot ? [1, .8, .35] : [1, .97, .9], 1, 'disc', 0); G.flush(); }
  // ---- motion: throw the phone forward
  function swing(s) { if (!mine()) return; const x = tgt()[0] + clamp(s.tilt[0] / 20, -1.5, 1.5) * .6 + s.side * .06; toss(x, ideal(x) * (.66 + .68 * s.power)); }
  const lesson = () => [
    { say: { pc: 'Point at the round target, or move the ring there with the arrow keys.', touch: 'The round target is on the right. Flick a ball up at it.' }, done: c => U.touch ? S.thrown[0] > (c.n = c.n == null ? S.thrown[0] : c.n) && S.phase !== 'fly' : c.t > .8 && Math.abs(S.ax - PIV[0]) < S.cl.r * .7 && S.phase === 'aim' },
    { say: { pc: 'Hold the mouse button or Space, and let go while the bar is in the gold. Dunk them.', touch: 'Too soft falls short, too hard sails over. Dunk them.' }, done: c => { c.h = c.h == null ? S.hits[0] : c.h; return S.hits[0] > c.h && Q.st !== 'drop'; } },
    { say: { pc: 'Now two in a row. Each one in a row is worth more.', touch: 'Now two in a row. Each one in a row is worth more.' }, done: () => S.streak[0] > 1 && Q.st !== 'drop' }];
  swapTo(sitter(), true);
  const A = U.api({ T: { get S() { return S; }, get Q() { return Q; }, sit(i) { who = i; swapTo(sitter(), true); }, toss, ideal, tgt, balls, dunk, splash, speak, zone, past, blow }, state, frame(dt, m) { if (!G.size()) return; if (!G.VP) look(m, dt); tick(dt, m); draw(m, dt); drawAim(); }, ready: () => base.ok && glow.ok && sheet(Q.who).ok,
    join(m, i) { U.seat(m, i); S = fresh(); load(m); },
    hear(m) { if (m.k === 'throw' && m.s && me().far && (S.phase === 'aim' || S.phase === 'ready')) { S.phase = 'aim'; fly({ v: (m.s.v || []).slice(0, 3).map(x => +x || 0), g: +m.s.g || GR, w: m.s.w, r: +m.s.r || 0 }, true); } else if (m.k === 'res' && m.r && me().far && (S.phase === 'fly' || S.phase === 'aim')) apply({ hit: !!m.r.hit, bull: !!m.r.bull, near: !!m.r.near, pts: clamp(m.r.pts | 0, 0, 200), dbl: !!m.r.dbl }); else if (m.k === 'state' && U.guest && m.st) { U.seat(m.st, 1); load(m.st); } } });
  const bye = A.destroy; A.destroy = () => { removeEventListener('keydown', rushKey, true); hush(); bye(); }; return A;
}
return { create };
})();
if (typeof module !== 'undefined') module.exports = Dunk;

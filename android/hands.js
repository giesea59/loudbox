// hands.js: lets the scene reach into the app. On the PC the sets' tools (the dragon's fire, the katana) and what spills out of them
// (snow light, ripples, lava) work on the player's own page. In the app the player is another page, in front of the scene, so
// here that code is pointed at it: UI is the app's document, UW its window. What the app has to answer is in app.js ("hands").
module.exports = s => {
  const part = (from, to, after) => { const i = s.indexOf(from), j = s.indexOf(to, i); if (i < 0 || j < 0 || s.indexOf(from, i + 1) >= 0) throw new Error('hands: ' + from); return [i, j + (after ? to.length : 0)]; };
  const edit = (t, list) => { for (const [a, b, n = 1] of list) { const k = t.split(a).length - 1; if (k !== n) throw new Error(`hands: ${k}x (not ${n}) ${a.slice(0, 90)}`); t = t.split(a).join(b); } return t; };
  const aim = t => t.replace(/(?<![\w.])document\./g, 'UI.').replace(/(?<![\w.$])\$\('/g, "U$('").replace(/(?<![\w.])(add|remove)EventListener\(/g, 'UW.$1EventListener(').replace(/\blistEl\b/g, 'UL');
  // ---- what spills over the music
  let [i, j] = part('const SPILL = {', '/* ---------- the art layer ----------'); let t = aim(s.slice(i, j));
  t = edit(t, [["UI.querySelector('.now')", "UI.getElementById('nowBox')", 3], ["'#list .row.current'", "'#list .row.on'"], ["U$('disc')", 'UW.toyCover()'], ['new IntersectionObserver(', 'new UW.IntersectionObserver(']]);
  s = s.slice(0, i) + t + s.slice(j);
  // ---- the tools
  [i, j] = part('const smash = { on: false,', 'setTimeout(smashCheck, 0);', true); t = aim(s.slice(i, j));
  t = t.replace(/const SMASH_PARTS = '[^\n]*';/, "const SMASH_PARTS = '#tabs button, #q, #playAll, #shuffleAll, #sort, #count, #bar, #nav button, #plate, #song .art, #nArtist, #nLike, #seekRow, #keys button, #from, #nowTop .xb, #playPool';");
  t = edit(t, [
    ["const smashAway = () => UI.documentElement.classList.contains('showcase');", 'const smashAway = () => UW.toyAway();'],
    ["const h1 = U$('plName')", 'const h1 = UW.toyTitle(), hr = h1.getBoundingClientRect()'], ['if (!vis(r)) continue; const s = UI', 'if (!vis(r) || r.left > hr.right - 3) continue; const s = UI'],
    ["for (const row of UL.querySelectorAll('.row')) {", 'for (const row of UW.toyRows()) {'], ["row.querySelector('img.art')", "row.querySelector('.art img')"], ["row.querySelector('.t')", "row.querySelector('.what b')"], ["row.querySelector('.a')", "row.querySelector('.what small')"],
    ['`.row[data-i="${D.b.row.dataset.i}"]`', '`.row[data-k="${CSS.escape(D.b.row.dataset.k)}"]`'], ['if (r) r.click();', "if (r) r.querySelector('.tapme').click();"], ['dataset.i)', 'dataset.k)', 3],
    ["'#lookBtn, dialog, #ctx, .vplayer'", "'#toyBar, [data-toy], #toast, .page, #menu'"], ["'#lookBtn, #toyBtn, #phoneBtn, #clipBtn, dialog, #ctx, .vplayer'", "'#toyBar, [data-toy], #toast, .page, #menu'"],
    ["el.id === 'lookBtn' || el.id === 'toyBtn'", 'false'], ["U$('lookBtn').getBoundingClientRect()", "U$('toyBar').getBoundingClientRect()"], ["for (const k of [keep, U$('toyBtn').getBoundingClientRect()])", 'for (const k of [keep])'],
    ["if (!smash.on || e.button || smashAway()", "if (!smash.on || !smash.toy && !window.smashArm || e.button || smashAway()"],
    ["U$('toyBtn').setAttribute('aria-pressed', on);", 'UW.toyState(on);'], ['toast(`${T.name}: ${T.say} X to stop.`);', "UW.toySay(T.say.replace(/\\bClick\\b/g, 'Tap').replace(/\\bclick\\b/g, 'tap'));"],
    ["U$('toyBtn').addEventListener('click', () => toyArm(!toy.armed));", ''], ["U$('lookDlg').close(); ", ''],
    ["const want = look.pattern === 'smash' && ", "const want = look.pattern === 'smash' && (window.smashArm || smash.loose > 0) && "], ['new MutationObserver(smashCheck).observe(UI.documentElement', 'new MutationObserver(smashCheck).observe(document.documentElement'],
    ['.observe(UL, { childList: true })', ".observe(U$('list'), { childList: true })"],
    ["const row = b.row.isConnected ? b.row : rowFor(tracks[+b.row.dataset.i]);", 'const row = b.row.isConnected ? b.row : UL.querySelector(`.row[data-k="${CSS.escape(b.row.dataset.k)}"]`);'],
    ["if (toy.armed && (!toy.room || toy.over) && !UI.querySelector('dialog[open]')) T.cursor(", 'if (toy.armed && toy.m.at && (toy.m.down || now - toy.m.at < 700)) T.cursor('],
    ['if (smash.toy) smashSet(false); else if (smash.on && !smash.loose) smashCollect();', 'if (smash.toy || !window.smashArm) smashSet(false); else if (smash.on && !smash.loose) smashCollect();'],
    // a button the app shows larger (zoom) counts its own pixels: what moves it has to as well
    ['const s = (b.sc != null && b.sc < 1 ?', 'const z = b.part ? b.el.currentCSSZoom || 1 : 1, s = (b.sc != null && b.sc < 1 ?'], ["`translate(${t[0].toFixed(1)}px, ${t[1].toFixed(1)}px) rotate(${b.a.toFixed(4)}rad)${s}`", "`translate(${(t[0] / z).toFixed(1)}px, ${(t[1] / z).toFixed(1)}px) rotate(${b.a.toFixed(4)}rad)${s}`"],
    ["visibility: 'visible', width: w + 'px' }); return c; }", "visibility: 'visible', width: w / (el.currentCSSZoom || 1) + 'px' }); const z = el.currentCSSZoom || 1; if (z === 1) return c; c.style.zoom = z; const o = UI.createElement('div'); Object.assign(o.style, { position: 'absolute', left: 0, top: 0, height: el.getBoundingClientRect().height + 'px' }); o.append(c); return o; }"],
    ['font: cs.font, color:', "font: cs.font, zoom: 1, fontSize: parseFloat(cs.fontSize) * (h1.currentCSSZoom || 1) + 'px', color:"],
  ]);
  t = t.replace(/function toySync\(\) \{[^\n]*\n/, "function toySync() { const T = toyNow(); const M = GAMES[look.pattern]; UW.toyName(M && !M.over ? M.play : look.pattern === 'smash' ? 'Smash it up' : T ? T.name : ''); if (toy.kind && toy.kind !== look.pattern) { toyArm(false); toy.kind = ''; toy.fx = []; toy.p = []; toy.marks = []; toy.st = {}; toyWipe(); } }\n").replace(/if \(GAMES\[look\.pattern\] && !GAMES\[look\.pattern\]\.over\) \{ if \(on !== !!toy\.armed \|\| on\) poolPlay\(\); return; \}/, () => "if (look.pattern === 'smash') { if (window.smashArm === !!on) return; window.smashArm = !!on; UW.toyState(on); if (on) UW.toySay('Drag things off the wall and throw them.'); smashCheck(); return; }");
  if (!t.includes('window.smashArm = !!on;')) throw new Error('hands: toyArm has changed');
  t += `
const hands = { arm: toyArm, reset: smashReset, leave() { toyArm(false); window.smashArm = false; toyReset(); if (smash.on) smashSet(false); U$('smashReset').hidden = true; toyWipe(); }, see: () => ({ name: toySync() || '', on: smash.on, loose: smash.loose, armed: toy.armed, kind: toy.kind }) };
window.hands = hands;`;
  s = s.slice(0, i) + t + s.slice(j);
  // the app's document, as soon as the scene starts
  const head = '<script>\n\'use strict\';', k = s.indexOf(head); const line = "const UW = window.parent, UI = UW.document, U$ = id => UI.getElementById(id), UL = U$('roll');\n"; const at = s.indexOf('const WALL = true;'); if (at < 0) throw new Error('hands: start'); return s.slice(0, at) + line + s.slice(at);
};
// what these need of the PC's styling
module.exports.css = src => { const css = src.slice(src.indexOf('<style>') + 7, src.indexOf('</style>')).split('\n').filter(l => /^(\.sm-|#smashLayer|@keyframes sm|html\.spill-|#toyCv|html\.sm-|html\.smash )|^html\.smash /.test(l) && !/\.head|#lookBtn|\.now\b(?!,)|^html\.showcase/.test(l.replace(/html\.spill-wob \.row.*/, 'x'))); return css.join('\n').replace('html.spill-wob .now', 'html.spill-wob #nowBox').replace('.row .t ', '.row b ').replace('* 12px) var(--accent)', '* 7px) var(--accent)').replace('position: relative; z-index: 40;', 'z-index: 40;'); };

'use strict';
/* Skins: what a skin may be. A skin is a folder that somebody's AI agent wrote for a song (see SKINS.md): skin.json, skin.css, drawings (art.svg, front.svg),
   pictures and fonts. Nobody has read it, so nothing in it is trusted: this file takes it apart and gives back only what is known to be harmless.
   - CSS is read sign by sign: only known functions and @-rules, addresses only of the skin's own files, no way out of the skin's own corner of the page.
   - Drawings are read as XML into plain lists ([tag, attributes, children]) with known tags and attributes. The page builds them from those lists, never from text.
   The helper (door.js), the commands (loudbox.js) and the page use the same file. It needs nothing but JavaScript. */
globalThis.SkinCheck = (() => {
const LIMITS = { css: 80_000, svg: 500_000, nodes: 4000, drawn: 24_000, json: 40_000, pics: 16, pic: 8_000_000, fonts: 5, font: 4_000_000, all: 30_000_000, moments: 60, rows: 40, bars: 160 };
const PIC = /^[a-z0-9][a-z0-9_-]{0,60}\.(png|jpg|jpeg|webp|gif)$/i, FONT = /^[a-z0-9][a-z0-9_-]{0,60}\.(woff2|woff|ttf|otf)$/i, HERE = '@@skin/';
/* the typefaces that come with Loudbox: "loudbox:<name>" in skin.json. Any Windows font works by its own name too. */
const FACES = { __proto__: null,
  anybody: ['classic-anybody.woff2', 'wide or narrow, thin or fat (font-stretch 50% to 150%, font-weight 100 to 900)', { weight: '100 900', stretch: '50% 150%' }],
  abril: ['casino-abril.woff2', 'fat, high contrast, a poster serif'], league: ['casino-league.woff2', 'narrow heavy capitals'], cinzel: ['deepsea-cinzel.woff2', 'Roman capitals cut in stone'],
  brush: ['dojo-brush.woff2', 'a loaded brush; no accents'], book: ['dojo-book.woff2', 'a quiet book face'], fell: ['wizard-fell.woff2', 'an old press, worn metal type; it has no figures'], fellitalic: ['wizard-fell-i.woff2', 'the same, slanted; no figures either'],
  goudy: ['meadow-goudy.woff2', 'a warm old book face'], goudyitalic: ['meadow-goudy-i.woff2', 'the same, slanted'], chakra: ['stardeck-chakra.woff2', 'square, technical'], fondamento: ['haunt-fondamento.woff2', 'a broad pen'], metamorphous: ['haunt-metamorphous.woff2', 'carved, a little strange'],
};
const words = s => new Set(s.split(/\s+/).filter(Boolean));
const FUNCS = words(`calc var min max clamp abs sign round mod rem sin cos tan asin acos atan atan2 pow sqrt hypot log exp env
  rgb rgba hsl hsla hwb lab lch oklab oklch color color-mix light-dark linear-gradient radial-gradient conic-gradient repeating-linear-gradient repeating-radial-gradient repeating-conic-gradient url
  translate translatex translatey translatez translate3d rotate rotatex rotatey rotatez rotate3d scale scalex scaley scalez scale3d skew skewx skewy matrix matrix3d perspective
  blur brightness contrast drop-shadow grayscale hue-rotate invert opacity saturate sepia circle ellipse inset polygon path rect xywh shape ray cubic-bezier steps linear minmax repeat fit-content counter counters
  not is where has nth-child nth-last-child nth-of-type nth-last-of-type lang dir selector style stylistic styleset character-variant swash ornaments annotation`);
const ATS = words('media supports container keyframes -webkit-keyframes layer starting-style');
const NO_PROPS = { __proto__: null, 'view-transition-name': 1, 'view-transition-class': 1, '-webkit-app-region': 1, 'app-region': 1, behavior: 1, '-moz-binding': 1, '-webkit-user-modify': 1 };

/* ---------- CSS ---------- */
/** Reads CSS. Gives the text back without comments and with the addresses of the skin's own files, or fills `bad` with what is wrong and where. */
function css(text, files, bad, warn, where = 'skin.css', bare = false) {
  text = String(text).replace(/\r\n?/g, '\n').replace(/\0/g, ''); let out = '', i = 0, line = 1; const n = text.length, stack = [], used = new Set(), urls = [];
  const no = (m, l = line) => { if (bad.length < 40) bad.push(`${where}, line ${l}: ${m}`); };
  const word = /[-_a-zA-Z0-9\u0080-\uffff]/;
  while (i < n) { const c = text[i];
    if (c === '\n') { line++; out += c; i++; continue; }
    if (c === '/' && text[i + 1] === '*') { const e = text.indexOf('*/', i + 2); if (e < 0) { no('a comment never ends'); return { css: '', used, urls }; } line += text.slice(i, e).split('\n').length - 1; out += ' '; i = e + 2; continue; }
    if (c === '"' || c === "'") { let j = i + 1; while (j < n && text[j] !== c) { if (text[j] === '\n') { no('a text in quotes must end on its own line'); return { css: '', used, urls }; } if (text[j] === '\\') { if (!/[0-9a-fA-F"'\\]/.test(text[j + 1] || '')) no('a backslash in quotes may only stand before a quote or a character’s number'); j++; } j++; } if (j >= n) { no('a quote never ends'); return { css: '', used, urls }; } out += text.slice(i, j + 1); i = j + 1; continue; }
    if (c === '\\') { no('backslashes are only allowed inside quotes'); return { css: '', used, urls }; }
    if (c === '<' && /^<(!--|\/|[a-z])/i.test(text.slice(i, i + 4))) { no('this is not CSS'); return { css: '', used, urls }; }
    if (c === '@') { const m = /^@([-\w]*)/.exec(text.slice(i, i + 60)), w = m[1].toLowerCase(); if (bare || !ATS.has(w)) no(w === 'import' ? '@import is not allowed: everything a skin needs lies in its own folder' : w === 'font-face' ? '@font-face is not needed: name your fonts in skin.json ("fonts") and use var(--font-…)' : `@${w} is not allowed`); out += m[0]; i += m[0].length; continue; }
    if (word.test(c)) { let j = i; while (j < n && word.test(text[j])) j++; const w = text.slice(i, j), low = w.toLowerCase();
      if (text[j] === '(') {
        if (low === 'url') { const e = text.indexOf(')', j), raw = e < 0 ? '' : text.slice(j + 1, e), m = /^\s*(["']?)\s*([^"'()\s]*)\s*\1\s*$/.exec(raw), u = m && m[2]; if (e < 0) { no('url( never ends'); return { css: '', used, urls }; }
          if (u && /^#[A-Za-z_][\w-]*$/.test(u)) { out += `url("${u}")`; urls.push(u); } else if (u && PIC.test(u)) { if (files && !files.has(u)) no(`url(${u}): there is no such file in the skin’s folder`); used.add(u); out += `url("${HERE}${u}")`; }
          else no(`url(${String(raw).trim().slice(0, 60)}): only a picture from the skin’s own folder, by its name (url(paper.webp)), or a part of its drawing (url(#id))`); i = e + 1; continue; }
        if (!FUNCS.has(low) && !/^(and|or|not|only|screen|from|to|in)$/.test(low)) no(`${w}() is not allowed in a skin`);
        out += w; i = j; continue; }
      out += w; i = j; continue; }
    if ('({['.includes(c)) stack.push([c, line]); else if (')}]'.includes(c)) { const o = stack.pop(); if (!o || '({['.indexOf(o[0]) !== ')}]'.indexOf(c)) { no(`a “${c}” too many, or one missing before it`); return { css: '', used, urls }; } if (bare && c === '}') no('no braces here'); }
    out += c; i++; }
  if (stack.length) no(`“${stack[0][0]}” is never closed`, stack[0][1]);
  const flat = out.replace(/"[^"]*"|'[^']*'/g, '""'), at = k => flat.slice(0, k).split('\n').length;
  for (const m of flat.matchAll(/:(host|host-context|root|scope|defined|-webkit-any)\b|::(part|slotted|view-transition[\w-]*|backdrop)\b/gi)) no(m[1] === 'root' ? ':root is outside the skin: use .skin' : `${m[0]} is not allowed`, at(m.index));
  for (const m of flat.matchAll(/(^|[;{]\s*)([-a-zA-Z]+)\s*:\s*([^;}{]*)/g)) { const p = m[2].toLowerCase(), v = m[3].trim().toLowerCase(), l = at(m.index + m[1].length);
    if (NO_PROPS[p]) no(`${p} is not allowed`, l); if (p === 'cursor' && /\bnone\b/.test(v)) no('cursor: none is not allowed, people have to find their way out', l);
    if (/^animation(-duration)?$/.test(p) && /infinite/.test(p === 'animation' ? v : 'infinite')) for (const t of v.matchAll(/(^|[\s,])(\d*\.?\d+)(ms|s)\b/g)) { const s = +t[2] / (t[3] === 'ms' ? 1000 : 1); if (s > 0 && s < .34 && warn) { warn.push(`${where}, line ${l}: something repeats every ${s} s. More than three flashes a second can make people ill: slow it down unless it is tiny.`); break; } } }
  return { css: out, used, urls };
}

/* ---------- drawings ---------- */
const TAGS = words(`svg g defs symbol use path rect circle ellipse line polyline polygon text tspan textPath linearGradient radialGradient stop clipPath mask pattern marker image title desc filter
  feGaussianBlur feTurbulence feDisplacementMap feColorMatrix feComponentTransfer feFuncR feFuncG feFuncB feFuncA feOffset feMerge feMergeNode feBlend feComposite feFlood feMorphology feDiffuseLighting feSpecularLighting fePointLight feDistantLight feSpotLight feTile feConvolveMatrix feDropShadow`);
const ATTRS = words(`id class style transform transform-origin d x y x1 y1 x2 y2 cx cy r rx ry fx fy fr dx dy width height points viewBox preserveAspectRatio pathLength rotate textLength lengthAdjust startOffset method spacing side
  fill fill-opacity fill-rule stroke stroke-width stroke-opacity stroke-linecap stroke-linejoin stroke-miterlimit stroke-dasharray stroke-dashoffset opacity color display visibility overflow vector-effect paint-order shape-rendering text-rendering image-rendering mix-blend-mode isolation pointer-events
  font-family font-size font-weight font-style font-stretch font-variant font-feature-settings font-variation-settings letter-spacing word-spacing text-anchor dominant-baseline alignment-baseline baseline-shift text-decoration writing-mode xml:space
  offset stop-color stop-opacity gradientUnits gradientTransform spreadMethod clip-path clip-rule clipPathUnits mask maskUnits maskContentUnits mask-type patternUnits patternContentUnits patternTransform marker-start marker-mid marker-end markerWidth markerHeight markerUnits orient refX refY
  filter filterUnits primitiveUnits in in2 result stdDeviation edgeMode baseFrequency numOctaves seed stitchTiles type values scale xChannelSelector yChannelSelector tableValues slope intercept amplitude exponent mode operator k1 k2 k3 k4 flood-color flood-opacity radius order kernelMatrix divisor bias targetX targetY preserveAlpha kernelUnitLength
  surfaceScale diffuseConstant specularConstant specularExponent lighting-color azimuth elevation z pointsAtX pointsAtY pointsAtZ limitingConeAngle data-text data-do data-way data-say data-curve`);
const TEXTS = words('title artist album year time left length line next-title next-artist'), DOES = words('play next back like shuffle repeat menus find seek volume artist album mute');
const ENT = { __proto__: null, amp: '&', lt: '<', gt: '>', quot: '"', apos: "'" };
/** Reads a drawing. Gives back [tag, attributes, children] (a text is a plain string), or null with what is wrong in `bad`. */
function svg(text, files, bad, warn, where) {
  text = String(text).replace(/^\uFEFF/, ''); let i = 0, count = 0; const was = bad.length, used = new Set(), ids = new Map(), uses = [], refs = [], dropped = new Set(), info = { does: new Set(), texts: new Set() }, line = () => text.slice(0, i).split('\n').length;
  const stop = m => { bad.push(`${where}, line ${line()}: ${m}`); throw stop; }, ent = s => s.replace(/&([^;&\s]*);?/g, (a, e) => { if (ENT[e]) return ENT[e]; const m = /^#(?:x([0-9a-f]{1,6})|(\d{1,7}))$/i.exec(e), c = m ? parseInt(m[1] || m[2], m[1] ? 16 : 10) : 0; if (!m || !c || c > 0x10ffff) stop(`“${a.slice(0, 12)}” is not known here (write &amp; for a plain &)`); return String.fromCodePoint(c); });
  const value = (tag, name, v) => {
    if (name === 'href') { if (tag === 'image') { if (!PIC.test(v)) stop(`<image href="${v.slice(0, 50)}">: only a picture from the skin’s own folder, by its name`); if (files && !files.has(v)) bad.push(`${where}, line ${line()}: there is no ${v} in the skin’s folder`); used.add(v); return HERE + v; }
      if (!/^#[\w-]+$/.test(v) || !/^(use|textPath|linearGradient|radialGradient|pattern)$/.test(tag)) stop(`href="${v.slice(0, 50)}" is not allowed on <${tag}>`); refs.push(v.slice(1)); return v; }
    if (name === 'style') { const r = css(v, files, bad, warn, `${where}, line ${line()}, style`, true); for (const u of r.used) used.add(u); for (const u of r.urls) refs.push(u.slice(1)); return r.css; }
    if (v.includes('\\')) stop(`a backslash in ${name}`);
    if (v.includes('(')) { for (const m of v.matchAll(/([-\w]*)\s*\(/g)) { const f = m[1].toLowerCase(); if (f && !FUNCS.has(f)) stop(`${m[1]}() is not allowed in ${name}`); } for (const m of v.matchAll(/url\s*\(([^)]*)\)?/gi)) { const u = m[1].trim().replace(/^["']|["']$/g, ''); if (!/^#[\w-]+$/.test(u)) stop(`${name}="${v.slice(0, 50)}": only url(#id), a part of this drawing`); refs.push(u.slice(1)); } }
    if (name === 'data-text') { if (!TEXTS.has(v)) stop(`data-text="${v.slice(0, 30)}" is not known. There are: ${[...TEXTS].join(', ')}`); info.texts.add(v); } if (name === 'data-do') { if (!DOES.has(v)) stop(`data-do="${v.slice(0, 30)}" is not known. There are: ${[...DOES].join(', ')}`); info.does.add(v); }
    if (name === 'data-curve' && (tag !== 'path' || !/^(area|line)(\s+-?\d+(\.\d+)?){4}$/.test(v.trim()))) stop('data-curve belongs on a <path>: data-curve="area 0 500 1600 300" (or line): x, y, width, height');
    if (name === 'numOctaves' && +v > 5) return '5'; return v; };
  const node = () => { const m = /^<([A-Za-z][\w:-]*)/.exec(text.slice(i, i + 80)); if (!m) stop('a tag that can’t be read'); const tag = m[1]; if (!TAGS.has(tag)) stop(tag === 'style' ? '<style> belongs in skin.css: classes and ids of the drawing can be used there' : /^(animate|set)/.test(tag) ? `<${tag}> is not allowed: move things in skin.css` : `<${tag}> is not allowed in a skin`);
    if (++count > LIMITS.nodes) stop(`more than ${LIMITS.nodes} shapes: join paths, or use <use> or a picture`); i += m[0].length; const at = {}, kids = [];
    for (;;) { const s = /^\s+/.exec(text.slice(i, i + 2000)); if (s) { i += s[0].length; if (s[0].length === 2000) continue; } if (text.startsWith('/>', i)) { i += 2; return done(tag, at, kids); } if (text[i] === '>') { i++; break; }
      const a = /^([A-Za-z_][\w:.-]*)\s*=\s*(["'])/.exec(text.slice(i, i + 200)); if (!a) stop('an attribute that can’t be read'); i += a[0].length; const e = text.indexOf(a[2], i); if (e < 0) stop('a quote never ends'); const raw = text.slice(i, e); if (raw.includes('<')) stop(`a < inside ${a[1]}`);
      const name = a[1] === 'xlink:href' ? 'href' : a[1], v = ent(raw); if (name === 'href' || ATTRS.has(name)) at[name] = value(tag, name, v); else if (/^on/i.test(name)) stop(`${name} is not allowed: a skin has no code`); else if (!/^(xmlns(:\w+)?|version|xml:lang|role|aria-[\w-]+|enable-background|baseProfile)$/.test(name)) dropped.add(name); i = e + 1; }
    for (;;) { const e = text.indexOf('<', i); if (e < 0) stop(`<${tag}> is never closed`); if (e > i) { const t = text.slice(i, e); if (/^(text|tspan|textPath|title|desc)$/.test(tag)) kids.push(ent(t)); else if (t.trim()) stop(`text outside <text>: “${t.trim().slice(0, 30)}”`); i = e; }
      if (text.startsWith('<!--', i)) { const c = text.indexOf('-->', i); if (c < 0) stop('a comment never ends'); i = c + 3; continue; }
      if (text.startsWith('</', i)) { const c = /^<\/([\w:-]+)\s*>/.exec(text.slice(i, i + 80)); if (!c || c[1] !== tag) stop(`</${tag}> was expected here`); i += c[0].length; return done(tag, at, kids); }
      kids.push(node()); } };
  const done = (tag, at, kids) => { const el = [tag, at, kids]; if (at.id) { if (ids.has(at.id)) warn.push(`${where}: two things are called ${at.id}`); ids.set(at.id, el); } if (tag === 'use') { if (!at.href) stop('<use> needs href="#id"'); uses.push(el); } return el; };
  try { for (;;) { const m = /^\s*(<\?xml[^>]*\?>|<!--[\s\S]*?-->)?/.exec(text.slice(i)); if (!m[0]) break; i += m[0].length; if (!m[1]) break; } if (/^<!/.test(text.slice(i, i + 3))) stop('<!DOCTYPE> is not allowed'); if (!/^<svg[\s>]/.test(text.slice(i, i + 5))) stop('this must begin with <svg'); const root = node(); if (text.slice(i).replace(/<!--[\s\S]*?-->/g, '').trim()) stop('something stands after </svg>');
    // <use> in <use> in <use> could draw millions of shapes, or itself: count what would be drawn
    const seen = new Map(), size = el => { if (typeof el === 'string') return 0; if (seen.has(el)) { const s = seen.get(el); if (s < 0) { bad.push(`${where}: <use> draws itself`); throw stop; } return s; } seen.set(el, -1); let s = 1; for (const k of el[2]) s += size(k); if (el[0] === 'use') { const t = ids.get(el[1].href.slice(1)); if (t) s += size(t); else warn.push(`${where}: <use href="${el[1].href}"> points to nothing`); } if (s > LIMITS.drawn) { bad.push(`${where}: more than ${LIMITS.drawn} shapes to draw`); throw stop; } seen.set(el, s); return s; }; const drawn = size(root);
    for (const r of new Set(refs)) if (!ids.has(r)) warn.push(`${where}: #${r} is used but isn’t there`); if (dropped.size) warn.push(`${where}: left out, not known here: ${[...dropped].slice(0, 12).join(', ')}`);
    if (!root[1].viewBox) warn.push(`${where}: give <svg> a viewBox, or it won’t grow with the window`); return bad.length > was ? null : { tree: root, used, ids, drawn, info };
  } catch (e) { if (e !== stop) throw e; return null; }
}

/* ---------- the whole folder ---------- */
const sniff = b => { const h = [...b.slice(0, 12)], s = String.fromCharCode(...h); return s.startsWith('\x89PNG') ? 'png' : h[0] === 0xff && h[1] === 0xd8 ? 'jpg' : s.startsWith('GIF8') ? 'gif' : s.startsWith('RIFF') && s.slice(8, 12) === 'WEBP' ? 'webp' : s.startsWith('wOF2') ? 'woff2' : s.startsWith('wOFF') ? 'woff' : s.startsWith('OTTO') ? 'otf' : h[0] === 0 && h[1] === 1 && h[2] === 0 && h[3] === 0 || s.startsWith('true') ? 'ttf' : ''; };
const clip = (s, n) => String(s ?? '').replace(/[\u0000-\u001f\u007f\u2028\u2029\u202a-\u202e\u2066-\u2069]/g, ' ').trim().slice(0, n);
const secs = v => { if (typeof v === 'number') return v; const m = /^(\d+):(\d{1,2}(?:\.\d+)?)$/.exec(String(v ?? '').trim()); return m ? +m[1] * 60 + +m[2] : parseFloat(v); };
/** files: { name: Uint8Array }. Gives { ok, bad: [...], warn: [...], skin } — skin holds only what was checked. */
function skin(files) {
  const bad = [], warn = [], names = Object.keys(files), text = n => new TextDecoder().decode(files[n]), have = new Set(names); let total = 0, pics = 0, fonts = 0;
  for (const n of names) { const b = files[n]; total += b.length; if (/^(skin\.json|skin\.css|art\.svg|front\.svg)$/.test(n)) { const max = n.endsWith('json') ? LIMITS.json : n.endsWith('css') ? LIMITS.css : LIMITS.svg; if (b.length > max) bad.push(`${n} is too big (${Math.round(b.length / 1000)} KB, ${max / 1000} at most)`); continue; }
    if (PIC.test(n)) { pics++; const k = sniff(b), e = n.split('.').pop().toLowerCase().replace('jpeg', 'jpg'); if (k !== e) bad.push(`${n} isn’t a ${e.toUpperCase()} picture`); if (b.length > LIMITS.pic) bad.push(`${n} is too big (8 MB at most)`); } else if (FONT.test(n)) { fonts++; if (!/^(ttf|otf|woff2?)$/.test(sniff(b))) bad.push(`${n} isn’t a font file`); if (b.length > LIMITS.font) bad.push(`${n} is too big (4 MB at most)`); } else { bad.push(`${n} can’t be part of a skin (skin.json, skin.css, art.svg, front.svg, pictures and fonts, with plain names)`); } }
  if (pics > LIMITS.pics) bad.push(`${pics} pictures, ${LIMITS.pics} at most`); if (fonts > LIMITS.fonts) bad.push(`${fonts} fonts, ${LIMITS.fonts} at most`); if (total > LIMITS.all) bad.push('the skin is bigger than 30 MB');
  if (!have.has('skin.json')) bad.push('skin.json is missing'); if (!have.has('skin.css')) bad.push('skin.css is missing'); if (bad.length) return { ok: false, bad, warn, skin: null };
  let j; try { j = JSON.parse(text('skin.json')); if (!j || typeof j !== 'object' || Array.isArray(j)) throw new Error('it must be { … }'); } catch (e) { return { ok: false, bad: [`skin.json can’t be read: ${e.message}`], warn, skin: null }; }
  const s = { name: clip(j.name, 60), idea: clip(j.idea, 300), by: clip(j.by, 60), fonts: {}, moments: [], rows: Math.max(0, Math.min(LIMITS.rows, j.rows | 0)), bars: Math.max(0, Math.min(LIMITS.bars, j.bars | 0)), files: [] };
  if (!s.name) bad.push('skin.json: "name" is missing'); if (s.idea.length < 12) bad.push('skin.json: "idea" is missing: say in one sentence what of this song the skin is made of');
  for (const k of Object.keys(j)) if (!/^(name|idea|by|fonts|moments|rows|bars|about|for)$/.test(k)) warn.push(`skin.json: "${k.slice(0, 30)}" is not known`);
  const used = new Set();
  for (const [k, v] of Object.entries(j.fonts && typeof j.fonts === 'object' ? j.fonts : {}).slice(0, 8)) { if (!/^[a-z][a-z0-9-]{0,20}$/.test(k)) { bad.push(`skin.json, fonts: “${k.slice(0, 30)}” must be small letters`); continue; } const m = /^loudbox:([a-z]+)$/.exec(v); if (m) { if (!FACES[m[1]]) bad.push(`skin.json, fonts: Loudbox has no ${m[1]}. There are: ${Object.keys(FACES).join(', ')}`); else s.fonts[k] = v; } else if (FONT.test(v || '') && have.has(v)) { s.fonts[k] = v; used.add(v); } else bad.push(`skin.json, fonts: ${k} must be a font file in the folder, or "loudbox:<name>"`); }
  for (const m of (Array.isArray(j.moments) ? j.moments : []).slice(0, LIMITS.moments)) { const n = m && String(m.name || ''), a = m && secs(m.from), b = m && (m.to == null ? 1e6 : secs(m.to)); if (!/^[a-z][a-z0-9-]{0,30}$/.test(n) || !(a >= 0) || !(b > a)) { bad.push('skin.json, moments: each one is { "name": "chorus", "from": 61.5, "to": 84 } (small letters; seconds or "1:01")'); break; } s.moments.push({ name: n, from: a, to: b }); }
  const c = css(text('skin.css'), have, bad, warn); s.css = c.css; for (const u of c.used) used.add(u); const does = new Set(), texts = new Set(), ids = new Set();
  for (const w of ['art', 'front']) if (have.has(w + '.svg')) { const r = svg(text(w + '.svg'), have, bad, warn, w + '.svg'); if (r) { s[w] = r.tree; for (const u of r.used) used.add(u); for (const d of r.info.does) does.add(d); for (const t of r.info.texts) texts.add(t); for (const d of r.ids.keys()) ids.add(d); } }
  for (const u of c.urls) if (!ids.has(u.slice(1))) warn.push(`skin.css: ${u} is used but isn’t in a drawing`);
  for (const m of c.css.matchAll(/var\(\s*--font-([a-z0-9-]+)/g)) if (!s.fonts[m[1]]) warn.push(`skin.css: --font-${m[1]} isn’t named in skin.json`);
  s.does = [...does]; s.files = names.filter(n => used.has(n)); for (const n of names) if ((PIC.test(n) || FONT.test(n)) && !used.has(n)) warn.push(`${n} isn’t used`);
  if (/infinite/.test(c.css) && !/\.calm\b/.test(c.css)) warn.push('skin.css: with reduced motion Loudbox takes every animation straight to its end. If that isn’t a good picture, say what it should be with .skin.calm');
  return { ok: !bad.length, bad, warn, skin: bad.length ? null : s };
}
return { skin, css, svg, LIMITS, PIC, FONT, FACES, HERE, TEXTS, DOES, clip };
})();
if (typeof module !== 'undefined' && module.exports) module.exports = globalThis.SkinCheck;

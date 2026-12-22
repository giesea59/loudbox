/* Loudbox games: our own league. Twelve teams with their emblems (teams.webp, four across and three down), for the sports games.
   rows: [name, main, second, light, letters] like the city colors the games already have; a row with .em is one of ours.
   League.join(cities) puts the twelve after the cities, so a color picked before stays picked. */
const League = (() => {
const T = [   /* town, name, main, second, light, letters, shirt */
  ['Ember Falls', 'Foxes', '#DB5A17', '#F4E8D2', '#FF9A4A', 'EF', 'sash'], ['Port Merrow', 'Squids', '#0F6F75', '#F1E8D4', '#4FE0D8', 'PM', 'hoops'],
  ['Lantern City', 'Moths', '#4B2E8C', '#C9CBE4', '#B08CFF', 'LC', 'yoke'], ['Anvil City', 'Rhinos', '#6E7883', '#C8232B', '#FF5A52', 'AC', 'chest'],
  ['Frostholm', 'Yaks', '#A9D3EA', '#142A4C', '#9FE2FF', 'FR', 'chev'], ['Mudwick', 'Toads', '#4F6A1F', '#E3C46A', '#C6E05A', 'MW', 'split'],
  ['Dry Gulch', 'Scorpions', '#1B1712', '#D6A23E', '#FFC95A', 'DG', 'pins'], ['Back Alley', 'Raccoons', '#2C2F33', '#8CCB2E', '#B4FF4A', 'BA', 'chest'],
  ['Daybreak', 'Roosters', '#CF2222', '#F6B21F', '#FFD04A', 'DB', 'sash'], ['Ringwater', 'Axolotls', '#E9588F', '#1C2452', '#FF9CC8', 'RW', 'hoops'],
  ['Mount Cinder', 'Goats', '#6E1420', '#F0701E', '#FF8A3A', 'MC', 'chev'], ['Hollow Hill', 'Crows', '#17131F', '#7B5BA6', '#B79AE8', 'HH', 'split']];
const rows = T.map((t, i) => { const r = [t[0] + ' ' + t[1], t[2], t[3], t[4], t[5]]; r.em = i; r.town = t[0]; r.nick = t[1]; r.style = t[6]; return r; });
let base = 'games/', im = null;
const art = b => { if (b) base = b; if (!im) { im = new Image(); im.src = base + 'teams.webp'; } return im; };
const cell = i => [i % 4 * 384, (i / 4 | 0) * 384, 384, 384];
/** an emblem as a CSS background */
const css = i => `url("${new URL(base + 'teams.webp', document.baseURI).href}") ${i % 4 / 3 * 100}% ${(i / 4 | 0) / 2 * 100}% / 400% 300% no-repeat`;
const emblem = t => t && t.em != null ? { im: art(), r: cell(t.em) } : null;
const hex = h => /^#[0-9a-f]{6}$/i.test(h), lum = h => [.2126, .7152, .0722].reduce((s, k, i) => s + k * Math.pow(parseInt(h.slice(1 + i * 2, 3 + i * 2), 16) / 255, 2.2), 0);
/** the team a saved choice stands for: a number in the list, or two colors of your own */
const pick = (list, v) => { v = String(v == null ? '' : v); if (v.includes(',')) { const [a, b] = v.split(','); if (hex(a) && hex(b)) return ['Your own', a, b, b, '']; } return list[+v] || list[0]; };
/** the away side's colors against the home side's: turned round when the two would look alike, white if that doesn't help */
const gap = (p, q) => Math.hypot(...[1, 3, 5].map(i => parseInt(p.slice(i, i + 2), 16) - parseInt(q.slice(i, i + 2), 16)));
const apart = (t, o) => { if (gap(t[1], o[1]) > 95) return t; const r = Object.assign(t.slice(), { em: t.em, town: t.town, nick: t.nick, style: t.style }); r[1] = t[2]; r[2] = t[1]; if (gap(r[1], o[1]) < 95) { r[1] = lum(o[1]) > .45 ? '#1B1F27' : '#F1EFE8'; r[2] = gap(t[1], r[1]) > 95 ? t[1] : t[2]; } return r; };
/** what a team prints on its shirt, for Parlor.people's P.shirt. x: { name, num } */
const shirt = (t, x = {}) => { const e = emblem(t), dark = lum(t[1]) < .22, d2 = Math.abs(lum(t[1]) - lum(t[2])) > .12; return { ...x, style: t.style || x.style || 'plain', a: t[2], b: t[3], ink: d2 && !t.style ? t[2] : dark ? '#FFFFFF' : '#14161C', edge: t.style ? dark ? '#14161C' : '#FFFFFF' : null, emblem: e || undefined, small: e ? undefined : t[4] || undefined }; };
let css1 = false; const STYLE = `.lgb{display:grid;gap:8px}.parlor .mn .lgb button{display:grid;grid-template-columns:54px minmax(0,1fr) auto;align-items:center;gap:0 12px;min-height:62px;padding:4px 18px 4px 10px;border-radius:16px;text-align:left;font-weight:650;line-height:1.2}.lgb small{font-weight:500}.lgb .em{width:54px;height:54px}.lgb .sw,.lgp .sw{border-radius:50%;background:linear-gradient(135deg,var(--a) 50%,var(--b) 50%);box-shadow:0 0 0 1px rgba(255,255,255,.35)}.lgb .sw{width:38px;height:38px;margin:8px}.lgb u{text-decoration:none;font-size:13.5px;font-weight:600;opacity:.75}
.parlor .mn>div.lgp{width:min(760px,100%)}.lgp .tg{display:grid;grid-template-columns:repeat(4,1fr);gap:10px}@media (max-width:560px){.lgp .tg{grid-template-columns:repeat(3,1fr);gap:8px}}.parlor .mn .lgp .tg button,.parlor .mn>div.lgp .tg button{position:relative;display:block;height:auto;min-height:0;padding:0 0 10px;border-radius:14px;overflow:hidden;background:linear-gradient(168deg,var(--a) 0 61%,var(--b) 61.4% 67%,rgba(0,0,0,.42) 67.4%),var(--a);box-shadow:none;line-height:1.15;font-size:15px;font-weight:700;color:#fff;transition:transform .16s}.lgp .tg button:hover{transform:translateY(-3px)}.lgp .tg i{display:block;width:78%;aspect-ratio:1;margin:8px auto 4px}.lgp .tg small{display:block;font-size:12.5px;font-weight:500;opacity:.85;padding:0 6px}.parlor .mn>div.lgp .tg button.on{box-shadow:0 0 0 3px rgb(var(--pbg)),0 0 0 6px var(--pac)}
.lgp details{margin-top:4px}.lgp summary{cursor:pointer;padding:10px 0;font-weight:600}.lgp .ct{display:grid;grid-template-columns:repeat(auto-fill,minmax(168px,1fr));gap:6px}.parlor .mn>div.lgp .ct button{min-height:40px;font-size:13.5px;display:flex;align-items:center;gap:8px;padding:0 10px;text-align:left}.lgp .ct .sw{width:20px;height:20px;flex:none}.parlor .mn>div.lgp .ct button.on{box-shadow:inset 0 0 0 2px var(--pac)}.lgp label{display:flex;align-items:center;gap:8px;margin:10px 0 2px;font-size:14px}.lgp label input{width:44px;height:34px;border:0;padding:0;background:none}`;
/** the teams in a game's menu: one button a side, and a page to pick from.
    sides: [{ label, title, get() → the saved choice, set(v), own: may be two colors of its own }]; list: the game's rows; more: called with the page, for what a game adds */
function menu(d, U, list, sides, more) {
  art(); if (!css1) { css1 = true; const s = document.createElement('style'); s.textContent = STYLE; document.head.append(s); } const why = U.why, el = document.createElement('div'), old = d.querySelector('.lgb'); el.className = 'lgb'; if (old) old.remove();
  const face = t => t.em != null ? `<span class="em" style="background:${css(t.em).replace(/"/g, "'")}"></span>` : `<span class="sw" style="--a:${t[1]};--b:${t[2]}"></span>`;
  el.innerHTML = sides.map((s, i) => { const t = pick(list, s.get()); return `<button type="button" data-lg="${i}">${face(t)}<span><small>${s.label}</small>${t[0]}</span><u>Change</u></button>`; }).join(''); const at = d.querySelector('[data-do=sound]'); d.insertBefore(el, at || null);
  el.addEventListener('click', e => { const b = e.target.closest('[data-lg]'); if (!b) return; e.stopPropagation(); page(sides[+b.dataset.lg]); });
  function page(s) {
    const now = String(s.get()), t0 = pick(list, now), ours = list.map((t, i) => [t, i]).filter(x => x[0].em != null), city = list.map((t, i) => [t, i]).filter(x => x[0].em == null), own = now.includes(',') ? now.split(',') : [t0[1], t0[2]];
    const p = U.page(`<h2>${s.title || s.label}</h2><div class="tg">${ours.map(([t, i]) => `<button type="button" data-t="${i}"${String(i) === now ? ' class="on"' : ''} style="--a:${t[1]};--b:${t[2]}"><i style="background:${css(t.em).replace(/"/g, "'")}"></i>${t.nick}<small>${t.town}</small></button>`).join('')}</div>${city.length ? `<details${t0.em == null ? ' open' : ''}><summary>City colors${s.own ? ' and your own' : ''}</summary><div class="ct">${city.map(([t, i]) => `<button type="button" data-t="${i}"${String(i) === now ? ' class="on"' : ''} style="--a:${t[1]};--b:${t[2]}"><span class="sw"></span>${t[0]}</button>`).join('')}</div>${s.own ? `<label>Your own: <input type="color" value="${own[0]}" aria-label="First color"><input type="color" value="${own[1]}" aria-label="Second color"></label>` : ''}</details>` : ''}<button type="button" class="go" data-t="done">Done</button>`, 'lgp');
    const mark = b => { p.querySelectorAll('.on').forEach(e => e.classList.remove('on')); if (b) b.classList.add('on'); }; if (more) more(p, s);
    p.onclick = e => { const b = e.target.closest('[data-t]'); if (!b) return; e.stopPropagation(); p.onclick = b.dataset.t === 'done' ? null : p.onclick; if (b.dataset.t === 'done') return U.menu(why); s.set(b.dataset.t); mark(b); };
    const c = p.querySelectorAll('input[type=color]'); if (s.own) for (const x of [c[0], c[1]]) x.addEventListener('input', () => { s.set(c[0].value + ',' + c[1].value); mark(null); });
  }
}
return { T, rows, art, css, emblem, pick, apart, shirt, menu, lum, cell, join: list => list.concat(rows), first: (list, nick) => String(list.length + rows.findIndex(r => r.nick === nick)) };
})();
if (typeof window !== 'undefined') window.League = League;
if (typeof module !== 'undefined') module.exports = League;

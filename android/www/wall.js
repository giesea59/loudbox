'use strict';
/* The wallpaper's page (Wall.java): the set you picked in the app, moving to the song that plays, behind the home screen and the lock
   screen. At thirty pictures a second, and only while it can be seen; with the music paused it comes to rest after a moment. */
const $ = id => document.getElementById(id), ask = m => Native.send(JSON.stringify(m)), FPS = 30; for (const k of ['toyAway', 'toyName', 'toyState', 'toySay', 'toyTitle', 'toyCover', 'toyRows']) window[k] = () => null;   // what the scene page asks of the app's window: there are no songs to reach here
let mem = {}, kept = '', st = { playing: false }, stAt = 0, frame = null, up = false, seen = false, resting = null, sentK = '', restT = 0, drawn = false;
const pos = () => Math.min(st.dur || 1e9, (st.at || 0) + (st.playing ? (performance.now() - stAt) / 1000 : 0)), own = () => !!(mem.picOn && mem.pic), tell = m => { if (up) frame.contentWindow.postMessage({ loudbox: m }, location.origin); };
const clock = () => tell({ clock: { at: performance.timeOrigin + performance.now(), pos: pos(), rate: 1, paused: !st.playing, dur: st.dur || 0 } });

function read() {   // what you chose in the app
  const t = Native.kept() || '{}'; if (t === kept) return; kept = t; const was = JSON.stringify([mem.set, mem.accent, mem.mix, mem.arcade, mem.picOn, mem.pic, mem.detail]); try { mem = Object.assign({ set: 'northern', accent: 'set', detail: 'auto', scale: {} }, JSON.parse(t)); } catch (e) { mem = { set: 'northern', accent: 'set', detail: 'auto', scale: {} }; }
  if (!SETS[mem.set]) mem.set = 'northern'; if (JSON.stringify([mem.set, mem.accent, mem.mix, mem.arcade, mem.picOn, mem.pic, mem.detail]) !== was) show();
}
function show() {
  const s = SETS[mem.set]; $('poster').className = own() ? 'own' : ''; $('poster').style.backgroundImage = own() ? `url(mine.jpg?${mem.pic})` : `url(thumbs/${mem.set}.webp)`; ask({ do: 'colors', a: accentOf(mem, st.song), b: s.c.raise2, c: s.c.night });
  if (own() || s.still) { if (frame) { frame.remove(); frame = null; up = drawn = false; } return; } drawn = false;
  if (!frame) { frame = document.createElement('iframe'); frame.src = 'scene.html'; document.body.append(frame); return; } frame.classList.remove('in'); if (up) set();
}
function set() { const a = accentOf(mem, st.song), k = mem.set, sharp = (mem.detail === 'low' ? .45 : mem.detail === 'high' ? 1 : mem.scale && mem.scale[k] || SETS[k].scale || 1) * .9; resting = null; tell({ set: k, scale: sharp, fixed: true, look: { ...lookOf(mem, a), spill: false } }); rest(); }
function rest() {   // moving: while it's seen and a song plays; after that, or when there's no music, a few seconds more
  clearTimeout(restT); const r = !seen && drawn, set = v => { if (v !== resting) tell({ rest: resting = v }); }; set(r); if (seen && !st.playing) restT = setTimeout(() => { if (drawn) set(true); else rest(); }, 14e3);
}
function song() { if (!st.song || !up || sentK === st.song.k || !seen) return; sentK = st.song.k; tell({ song: songOf(st.song) }); clock(); }

// thirty a second is plenty behind icons, and half the work: the scene's own "next picture, please" waits its turn
function slower(w) { const raf = w.requestAnimationFrame.bind(w), stop = w.cancelAnimationFrame.bind(w), ids = new Map(); let turn = 0, n = 1; w.requestAnimationFrame = f => { const id = n++, go = t => { if (t !== turn) { if (t - turn < 1000 / FPS - 5) { ids.set(id, raf(go)); return; } turn = t; } ids.delete(id); f(t); }; ids.set(id, raf(go)); return id; }; w.cancelAnimationFrame = id => { if (ids.has(id)) { stop(ids.get(id)); ids.delete(id); } }; }
addEventListener('message', e => { if (!frame || e.source !== frame.contentWindow || !e.data || !e.data.scene) return; const m = e.data.scene; if (m.up) { slower(frame.contentWindow); up = true; sentK = ''; set(); song(); clock(); } else if (m.shown) { drawn = true; frame.classList.add('in'); setTimeout(rest, 1300); } });
setInterval(() => { if (st.playing && seen) clock(); }, 2000);

window.onWall = (type, d) => {
  if (type === 'state') { const k = st.song && st.song.k; st = d; stAt = performance.now(); song(); clock(); rest(); if (mem.accent === 'cover' && d.song && d.song.k !== k) ask({ do: 'colors', a: accentOf(mem, d.song), b: SETS[mem.set].c.raise2, c: SETS[mem.set].c.night }); }
  else if (type === 'seen') { seen = d; if (seen) { read(); song(); clock(); } rest(); } else if (type === 'kept') read();
}; read(); ask({ do: 'hello' });

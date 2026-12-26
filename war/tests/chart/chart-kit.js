// chart-kit.js: what the tests of the map's way back share. Lies in <war>/tools or beside it: LOUDBOX_TOOLS or <war>/tools is where room-kit.js is.
// const K = await require('./chart-kit.js').open({ port, set, songs, W, H }); K.state() says everything that has to be the same again after a way back.
const path = require('path'), fs = require('fs'), TOOLS = process.env.LOUDBOX_TOOLS || (process.env.W ? process.env.W + '/tools' : path.join(__dirname, '../../../../tools')), kit = require(path.join(TOOLS, 'room-kit.js'));
exports.fill = require(path.join(TOOLS, 'room-shot.js')).fill;
exports.open = async o => { const K = await kit.open({ songs: 600, W: 1100, H: 700, wait: 1200, ...o }), p = K.p; K.bad = 0; K.n = 0; K.log = [];
  K.say = (name, ok, more) => { K.n++; if (!ok) K.bad++; const s = (ok ? 'ok   ' : 'FAIL ') + name + (more === undefined ? '' : '  ' + JSON.stringify(more).slice(0, 700)); K.log.push(s); console.log(K.sec() + ' ' + s); return ok; };
  await p.js(`window.V9=()=>Rooms.now&&Rooms.now.room&&Rooms.now.room.voyage9?Rooms.now.room.voyage9():null;
    window.S9=()=>{const w=room.on&&window.Rooms&&Rooms.where?Rooms.where():null,b=listEl.querySelector('.detail .back'),r=document.activeElement&&document.activeElement.closest&&document.activeElement.closest('#list .row');
      return{view:ui.view,detail:ui.detail?ui.detail.type+':'+ui.detail.key:'',query,q:$('q').value,liked:likedOnly,pl,sort:store.sort,scroll:Math.round(listEl.scrollTop),n:vlOn()&&vl.list?vl.list.length:shown.length,room:room.on,pos:w&&+(+w.pos).toFixed(3),cam:w&&w.own&&w.own.cam?w.own.cam.map(v=>+v.toFixed(3)):null,word:b?b.innerText.trim():'',cur:current&&current.title,row:r?+r.dataset.k:-1}};
    window.P9=()=>JSON.stringify({base:base.slice(),order:order.slice(),pos,queue:queue.slice()})`);
  for (let i = 0; i < 200 && !await p.js(`return !!(Rooms.now&&Rooms.now.first&&listEl.classList.contains('inroom'))`); i++) await p.sleep(200);
  K.state = () => p.js('return S9()'); K.v = () => p.js('return V9()'); K.queue = () => p.js('return P9()');
  // waits until the map lies still: nothing is coming, no voyage, no ship under sail
  K.still = async (ms = 20000, ship = true) => { const t = Date.now(); while (Date.now() - t < ms) { const v = await K.v(); if (v && !v.coming && !v.on && !v.old && !(ship && (v.ship[2] || v.away))) return v; await p.sleep(120); } return { late: true, ...(await K.v()) }; };
  K.until = async (code, ms = 20000) => { const t = Date.now(); while (Date.now() - t < ms) { const r = await p.js('return ' + code); if (r) return r; await p.sleep(100); } return null; };
  K.same = (a, b, but = []) => { const d = {}; for (const k in a) { if (but.includes(k)) continue; const x = JSON.stringify(a[k]), y = JSON.stringify(b[k]); if (x !== y && !(k === 'cam' && a[k] && b[k] && a[k].every((v, i) => Math.abs(v - b[k][i]) < .004)) && !(k === 'pos' && Math.abs(a[k] - b[k]) < .01)) d[k] = [a[k], b[k]]; } return Object.keys(d).length ? d : null; };
  // a place where a finger hits an artist's (album's) name; with a voice of the room's own hit(), as the hand has it
  K.name = (part = 'artist', not = '') => p.js(`const R=Rooms.now,o=[];for(let y=150;y<innerHeight-120;y+=7)for(let x=16;x<innerWidth-16;x+=9){const e=document.elementFromPoint(x,y);if(e!==listEl)continue;const h=R.room.hit(x,y);if(h&&h.part==='${part}'&&h.k>=0){const t=R.list[h.k],key='${part}'==='artist'?t.akeys[0]:albumKeyOf(t);if(key!==${JSON.stringify(not)}){let ok=1;for(const[a,b]of[[5,0],[-5,0],[0,3],[0,-3]]){const g=R.room.hit(x+a,y+b);if(!g||g.part!=='${part}')ok=0}if(ok)return{x,y,key,say:h.say,title:t.title}}}}return null`);
  K.sea = () => p.js(`const R=Rooms.now;for(let y=innerHeight-150;y>160;y-=11)for(let x=innerWidth-30;x>20;x-=13){const e=document.elementFromPoint(x,y);if(e!==listEl)continue;if([[0,0],[12,0],[-12,0],[0,9],[0,-9]].every(([a,b])=>!R.room.hit(x+a,y+b)))return[x,y]}return null`);
  K.back4 = async (x = 600, y = 400) => { await p.move(x, y); for (const [type, buttons] of [['mousePressed', 8], ['mouseReleased', 0]]) { await p.send('Input.dispatchMouseEvent', { type, x, y, button: 'back', buttons, clickCount: 1 }); await p.sleep(40); } };
  K.away = () => p.send('Input.dispatchMouseEvent', { type: 'mouseMoved', x: 2, y: 2, button: 'none', buttons: 0 });
  K.end = async () => { K.say('no errors in the page', !p.errors.length, [...new Set(p.errors.map(e => e.replace(/^[\d.]+ s /, '')))].slice(0, 4)); await K.close(); console.log(K.bad ? `FAIL ${K.bad} of ${K.n}` : `PASS ${K.n}`, K.sec() + ' s'); };
  return K; };

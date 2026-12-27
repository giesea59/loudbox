// sets.js: opens every set in the scene page at a phone's size, keeps a small picture of each (thumbs/) and its colors (sets.js). node sets.js [only,these]
const { open } = require('./cdp.js'), fs = require('fs'), path = require('path'), cp = require('child_process'); const A = path.join(__dirname, '..'), only = (process.argv[2] || '').split(',').filter(Boolean);
(async () => {
  fs.mkdirSync(A + '/thumbs', { recursive: true }); fs.mkdirSync(A + '/build/shots', { recursive: true }); const b = await open('http://127.0.0.1:43170/holder.html', 412, 830);
  const list = await b.js(`const w=document.querySelector('iframe').contentWindow;return w.eval('Object.keys(SETS).filter(k=>k!=="sky").map(k=>[k,SETS[k].name,SETS[k].group])')`); const col = {}, bad = []; const file = A + '/sets.json'; const all = fs.existsSync(file) ? JSON.parse(fs.readFileSync(file)) : {};
  for (const [k, name, group] of list) { if (only.length && !only.includes(k)) continue;
    await b.js(`window.SHOWN=0;tell({set:${JSON.stringify(k)},scale:1})`); let s = 0; for (let i = 0; i < 80 && !s; i++) { await b.sleep(100); s = await b.js('return window.SHOWN'); } await b.sleep(2600);
    const c = await b.js(`const w=document.querySelector('iframe').contentWindow;return w.eval("(()=>{const c=lookColors(),a=look.accentMode==='fixed'&&look.accent||c.accent||'#86E3D6',q=h=>{const n=parseInt(h.slice(1),16),l=x=>{x/=255;return x<=.03928?x/12.92:((x+.055)/1.055)**2.4};return .2126*l(n>>16)+.7152*l(n>>8&255)+.0722*l(n&255)};return {night:c.night,deep:c.deep,raise:c.raise,raise2:c.raise2,line:c.line,text:c.text,muted:c.muted,accent:a,on:q(a)>.2?'#12101C':'#FFFFFF'}})()")`);
    all[k] = { name, group, c, moves: !!s }; if (!s) bad.push(k); await b.shot(`${A}/build/shots/${k}.jpg`); }
  fs.writeFileSync(file, JSON.stringify(all)); console.log(Object.keys(all).length, 'sets; nothing moving in:', bad.join(' ') || 'none'); console.log('errors', b.errs.slice(0, 6)); await b.close();
})().catch(e => { console.error(e); process.exit(1); });

// serve.js: the app's pages on this computer, with songs and covers read (never written) from the player's library. node serve.js [port]
const http = require('http'), fs = require('fs'), path = require('path'), W = path.join(__dirname, '..', 'build', 'www'), P = path.join(__dirname, '..', '..');
const L = JSON.parse(/=\s*([\s\S]*?);?\s*$/.exec(fs.readFileSync(P + '/library.js', 'utf8'))[1]).tracks, by = new Map(L.map(t => [t.id || t.f, t]));
const mock = { tracks: L.map(t => ({ k: t.id || t.f, t: t.t, a: t.a, al: t.al, d: t.d, p: t.p, n: t.n, c: !!t.c, col: t.col, at: t.added, s: Math.round(t.d * 20000) })), lists: [{ name: 'Evening list', keys: L.slice(40, 70).map(t => t.id || t.f) }], likes: L.slice(3, 9).map(t => t.id || t.f) };
const TYPE = { html: 'text/html', js: 'text/javascript', css: 'text/css', jpg: 'image/jpeg', png: 'image/png', webp: 'image/webp', txt: 'text/plain', mp3: 'audio/mpeg', opus: 'audio/ogg', m4a: 'audio/mp4' };
http.createServer((q, r) => {
  const u = decodeURIComponent(q.url.split('?')[0]); let f;
  if (u === '/mockdata.js') { r.writeHead(200, { 'Content-Type': 'text/javascript' }); return r.end('window.MOCK = ' + JSON.stringify(/few/.test(q.url) ? { ...mock, tracks: mock.tracks.slice(0, 60) } : mock) + ';window.MOCKPC=window.MOCK;'); }
  if (u.startsWith('/song/')) { const t = by.get(u.slice(6)); f = t && path.join(P, decodeURIComponent(t.f)); } else if (u.startsWith('/cover/')) { const t = by.get(u.slice(7)); f = t && t.c && path.join(P, decodeURIComponent(t.c)); } else f = path.join(W, u === '/' ? 'index.html' : u.includes('..') ? 'x' : u);
  if (!f || !fs.existsSync(f)) { r.writeHead(404); return r.end(); }
  const n = fs.statSync(f).size, h = { 'Content-Type': TYPE[f.split('.').pop()] || 'application/octet-stream', 'Cache-Control': 'no-store', 'Accept-Ranges': 'bytes' }, m = /bytes=(\d+)-(\d*)/.exec(q.headers.range || '');
  if (m) { const a = +m[1], b = m[2] ? Math.min(+m[2], n - 1) : n - 1; r.writeHead(206, { ...h, 'Content-Range': `bytes ${a}-${b}/${n}`, 'Content-Length': b - a + 1 }); return fs.createReadStream(f, { start: a, end: b }).pipe(r); }
  if (f.endsWith('index.html') && W === path.dirname(f)) { r.writeHead(200, h); return r.end(fs.readFileSync(f, 'utf8').replace('<script src="mock.js">', '<script src="mockdata.js"></script><script src="mock.js">')); }
  r.writeHead(200, { ...h, 'Content-Length': n }); fs.createReadStream(f).pipe(r);
}).listen(+process.argv[2] || 43170, '127.0.0.1', () => console.log('on', +process.argv[2] || 43170));

// links-lib.js: takes what the app needs to update playlists from their links out of youtubedl-android's library (an .aar from Maven
// Central, ../loudbox-2/links/dl): Python, its library and QuickJS for 64-bit phones (lib/arm64-v8a), and yt-dlp (lib/ytdlp).
// Checks the file against the checksum Maven publishes first. node dev/links-lib.js [the .aar]
const fs = require('fs'), path = require('path'), zlib = require('zlib'), crypto = require('crypto'), https = require('https');
const AAR = process.argv[2] || path.join(__dirname, '../../loudbox-2/links/dl/library-0.18.1.aar'), OUT = path.join(__dirname, '../lib'), SUM = 'https://repo1.maven.org/maven2/io/github/junkfood02/youtubedl-android/library/0.18.1/library-0.18.1.aar.sha1';
const get = u => new Promise((ok, no) => https.get(u, r => { let d = ''; r.on('data', x => d += x); r.on('end', () => r.statusCode === 200 ? ok(d.trim()) : no(Error('HTTP ' + r.statusCode))); }).on('error', no));
(async () => {
  const b = fs.readFileSync(AAR), have = crypto.createHash('sha1').update(b).digest('hex'), want = (await get(SUM)).slice(0, 40); if (have !== want) throw Error(`checksum: ${have}, Maven says ${want}`);
  const end = b.lastIndexOf(Buffer.from([0x50, 0x4b, 5, 6])), n = b.readUInt16LE(end + 10); let at = b.readUInt32LE(end + 16); const files = {};
  for (let i = 0; i < n; i++) { const m = b.readUInt16LE(at + 10), cs = b.readUInt32LE(at + 20), nl = b.readUInt16LE(at + 28), el = b.readUInt16LE(at + 30), cl = b.readUInt16LE(at + 32), lo = b.readUInt32LE(at + 42), name = b.slice(at + 46, at + 46 + nl).toString(); at += 46 + nl + el + cl; const start = lo + 30 + b.readUInt16LE(lo + 26) + b.readUInt16LE(lo + 28), raw = b.slice(start, start + cs); files[name] = () => m === 8 ? zlib.inflateRawSync(raw) : raw; }
  fs.rmSync(OUT, { recursive: true, force: true }); fs.mkdirSync(OUT + '/arm64-v8a', { recursive: true });
  for (const f of ['libpython.so', 'libpython.zip.so', 'libqjs.so']) { const d = files['jni/arm64-v8a/' + f]; if (!d) throw Error('missing ' + f); fs.writeFileSync(`${OUT}/arm64-v8a/${f}`, d()); }
  fs.writeFileSync(OUT + '/ytdlp', files['res/raw/ytdlp']()); fs.writeFileSync(OUT + '/FROM.txt', `youtubedl-android 0.18.1 (GPL-3.0), ${path.basename(AAR)}, sha1 ${have}: Python 3.12 and its library (PSF), QuickJS (MIT), yt-dlp (Unlicense).\n`);
  for (const f of fs.readdirSync(OUT + '/arm64-v8a')) console.log(f, (fs.statSync(`${OUT}/arm64-v8a/${f}`).size / 1e6).toFixed(1), 'MB'); console.log('ytdlp', (fs.statSync(OUT + '/ytdlp').size / 1e6).toFixed(1), 'MB');
})().catch(e => { console.error('STOPPED', e.message); process.exit(1); });

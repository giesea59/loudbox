// node mkfilms.cjs <Videos folder> [counted|painted|long|all] : films for testing the editor. Never the owner's; everything here is made up.
// counted (Videos/Studio test/): every picture carries its own number as two rows of light and dark fields (the second row is the first one turned over), readable by
//   code.cjs after any scaling. The sound has a click of 1 ms exactly at every full second. The kinds that go wrong in editors: long key distance, 23.976, MKV, AVI, upright phone, uneven times, no sound, HEVC, a file that isn't one.
// painted (Videos/Painted/): slow camera moves over Loudbox's own painted scenes, several shots each: for looking at the editor and for pictures.
// long: two hours, 320x180.
const fs = require('fs'), path = require('path'), cp = require('child_process'); const [, , OUT, what = 'all'] = process.argv, code = require('./code.cjs');
const PLAYER = path.join(OUT, '../Music/Player'), sh = a => cp.execFileSync('nice', ['-n', '10', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', ...a]);
function wav(file, secs, SR = 48000) { const N = Math.round(secs * SR), b = Buffer.alloc(44 + N * 2); b.write('RIFF', 0); b.writeUInt32LE(36 + N * 2, 4); b.write('WAVEfmt ', 8); b.writeUInt32LE(16, 16); b.writeUInt16LE(1, 20); b.writeUInt16LE(1, 22); b.writeUInt32LE(SR, 24); b.writeUInt32LE(SR * 2, 28); b.writeUInt16LE(2, 32); b.writeUInt16LE(16, 34); b.write('data', 36); b.writeUInt32LE(N * 2, 40);
  for (let s = 0; s < secs; s++) for (let i = 0; i < 48; i++) { const n = s * SR + i; if (n < N) b.writeInt16LE(Math.round(26000 * Math.cos(Math.PI * i / 6) * (1 - i / 48)), 44 + n * 2); } fs.writeFileSync(file, b); }
async function film(name, o) {   // { id, w, h, rate: [n, d], secs, args, turn, sound, uneven }
  const out = path.join(OUT, 'Studio test', name); if (fs.existsSync(out)) return; fs.mkdirSync(path.dirname(out), { recursive: true }); const w = o.w || 1280, h = o.h || 720, [rn, rd] = o.rate || [25, 1], N = Math.round(o.secs * rn / rd), tmp = out + '.wav', raw = out + '.raw.mkv'; if (o.sound !== false) wav(tmp, o.secs);
  const first = o.uneven || o.turn, dst = first ? raw : out, c = cp.spawn('nice', ['-n', '10', 'ffmpeg', '-hide_banner', '-loglevel', 'error', '-y', '-f', 'rawvideo', '-pix_fmt', 'yuv420p', '-s', `${w}x${h}`, '-r', `${rn}/${rd}`, '-i', 'pipe:0', ...(o.sound !== false ? ['-i', tmp] : []), ...o.args, '-pix_fmt', 'yuv420p', '-colorspace', 'bt709', '-color_primaries', 'bt709', '-color_trc', 'bt709', '-color_range', 'tv', dst], { stdio: ['pipe', 'inherit', 'inherit'] });
  const pic = Buffer.alloc(w * h * 3 / 2); for (let i = 0; i < N; i++) { code.paint(pic, w, h, i, o.id, o.turn); if (!c.stdin.write(Buffer.from(pic))) await new Promise(r => c.stdin.once('drain', r)); } c.stdin.end(); await new Promise((r, x) => c.on('close', k => k ? x(Error(name + ' ' + k)) : r()));
  // a phone writes its film lying down and says how to turn it
  if (o.turn) sh(['-display_rotation', String(-90 * o.turn), '-i', raw, '-c', 'copy', out]);
  // times that jump about, as phones and screen recorders make them: every picture up to 20 ms off its place
  if (o.uneven) sh(['-i', raw, '-c', 'copy', '-bsf:v', `setts=ts=TS+floor(18*sin(N*1.7)+0.5)/TB/1000*lt(N\\,${N - 1})*gt(N\\,0)`, '-video_track_timescale', '90000', out]);
  for (const f of [tmp, raw]) fs.rmSync(f, { force: true }); console.log(name, (fs.statSync(out).size / 1e6).toFixed(1) + ' MB');
}
const x264 = (g, bf = 3) => ['-c:v', 'libx264', '-preset', 'veryfast', '-crf', '20', '-g', String(g), '-keyint_min', String(Math.min(g, 25)), '-sc_threshold', '0', '-bf', String(bf), '-c:a', 'aac', '-b:a', '160k'];
async function counted() {
  await film('Long keys.mp4', { id: 1, secs: 40, rate: [25, 1], args: x264(250) });
  await film('Cinema 23976.mp4', { id: 2, secs: 30, rate: [24000, 1001], args: x264(48) });
  await film('In a box.mkv', { id: 3, secs: 30, rate: [30, 1], args: x264(90) });
  await film('Old camera.avi', { id: 4, secs: 25, rate: [25, 1], w: 640, h: 480, args: ['-c:v', 'mpeg4', '-q:v', '3', '-g', '25', '-c:a', 'libmp3lame', '-b:a', '160k'] });
  await film('Held upright.mp4', { id: 5, secs: 20, rate: [30, 1], turn: 1, args: x264(30, 0) });
  await film('Uneven.mp4', { id: 6, secs: 25, rate: [30, 1], uneven: true, args: x264(60, 0) });
  await film('Silent.mp4', { id: 7, secs: 20, rate: [60, 1], sound: false, args: x264(120).slice(0, -4) });
  await film('New phone.mp4', { id: 8, secs: 16, rate: [30, 1], args: ['-c:v', 'libx265', '-preset', 'veryfast', '-crf', '22', '-x265-params', 'log-level=error:keyint=60', '-tag:v', 'hvc1', '-c:a', 'aac'] });
  const bad = path.join(OUT, 'Studio test', 'Broken.mp4'); if (!fs.existsSync(bad)) fs.writeFileSync(bad, Buffer.from(Array.from({ length: 60000 }, (_, i) => i * 7919 % 251)));
}
// [picture, seconds, from [zoom, x, y], to [zoom, x, y]] (x y: middle, 0 to 1)
const FILMS = {
  'Sky Harbor.mp4': [['airship', 5, [1.05, .5, .5], [1.35, .62, .42]], ['coast', 4, [1.3, .5, .62], [1.05, .5, .5]], ['lantern', 5, [1.5, .7, .55], [1.15, .5, .45]], ['airship', 4, [1.9, .3, .7], [1.6, .36, .62]], ['bridge', 6, [1.1, .4, .5], [1.4, .66, .55]]],
  'Night Shift.mp4': [['alley', 5, [1.05, .5, .5], [1.45, .5, .45]], ['rain', 4, [1.25, .4, .5], [1.1, .55, .5]], ['nightradio', 5, [1.1, .45, .5], [1.5, .62, .4]], ['alley', 4, [1.9, .2, .6], [1.6, .35, .55]], ['arena', 6, [1.5, .5, .4], [1.08, .5, .5]]],
  'North.mp4': [['aurora', 6, [1.4, .7, .6], [1.05, .5, .5]], ['northern', 5, [1.1, .5, .5], [1.6, .3, .62]], ['snow', 4, [1.2, .5, .5], [1.05, .5, .5]], ['meadow', 5, [1.05, .5, .5], [1.35, .68, .5]]],
  'Storm Season.mp4': [['pirate', 5, [1.1, .5, .5], [1.4, .62, .55]], ['storm', 4, [1.05, .5, .5], [1.3, .5, .45]], ['anime-sky', 4, [1.3, .5, .35], [1.05, .5, .5]], ['volcano', 5, [1.1, .5, .5], [1.45, .5, .4]], ['pirate-calm', 4, [1.3, .4, .5], [1.05, .5, .5]]],
};
function painted() {
  const dir = path.join(OUT, 'Painted'); fs.mkdirSync(dir, { recursive: true });
  for (const [name, shots] of Object.entries(FILMS)) { const out = path.join(dir, name); if (fs.existsSync(out)) continue; const parts = shots.map(([p, s, a, b], i) => { const n = s * 24, k = `(0.5-0.5*cos(PI*on/${n}))`, m = j => `(${a[j]}+(${b[j]}-${a[j]})*${k})`, o = path.join(dir, `.${i}.mp4`); sh(['-loop', '1', '-framerate', '24', '-t', String(s), '-i', path.join(PLAYER, 'scenes', p + '.jpg'), '-vf', `scale=3840:2160:force_original_aspect_ratio=increase:flags=lanczos,crop=3840:2160,zoompan=z='${m(0)}':x='min(max(0,iw*${m(1)}-iw/zoom/2),iw-iw/zoom)':y='min(max(0,ih*${m(2)}-ih/zoom/2),ih-ih/zoom)':d=1:s=1280x720:fps=24,noise=c0s=5:c0f=t,format=yuv420p`, '-frames:v', String(n), '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '17', '-g', '48', o]); return o; }), secs = shots.reduce((x, y) => x + y[1], 0);
    const list = path.join(dir, '.list.txt'); fs.writeFileSync(list, parts.map(p => `file '${path.basename(p)}'`).join('\n')); sh(['-f', 'concat', '-safe', '0', '-i', list, '-f', 'lavfi', '-t', String(secs), '-i', `anoisesrc=color=brown:r=48000:a=.5,tremolo=f=.13:d=.7,lowpass=900,volume=.35`, '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', out]); for (const p of [...parts, list]) fs.rmSync(p); console.log(name); }
  const up = path.join(dir, 'From the balcony.mp4'); if (!fs.existsSync(up)) { const tmp = up + '.x.mp4'; sh(['-loop', '1', '-framerate', '30', '-t', '12', '-i', path.join(PLAYER, 'android/tall/alley.jpg'), '-vf', `scale=2160:3840:force_original_aspect_ratio=increase:flags=lanczos,crop=2160:3840,zoompan=z='1.05+.3*on/360':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)*(.6-.3*on/360)':d=1:s=1080x1920:fps=30,transpose=2,format=yuv420p`, '-frames:v', '360', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '19', '-bf', '0', '-g', '30', tmp]); sh(['-display_rotation', '-90', '-i', tmp, '-f', 'lavfi', '-t', '12', '-i', 'anoisesrc=color=pink:r=48000:a=.2,lowpass=1400,volume=.3', '-map', '0:v', '-map', '1:a', '-c:v', 'copy', '-c:a', 'aac', '-shortest', up]); fs.rmSync(tmp); console.log('From the balcony.mp4'); }
}
function long() { const out = path.join(OUT, 'Studio test', 'Two hours.mp4'); if (fs.existsSync(out)) return; const a = out + '.a.mp4'; sh(['-i', path.join(OUT, 'Studio test', 'Long keys.mp4'), '-vf', 'scale=320:180', '-c:v', 'libx264', '-preset', 'ultrafast', '-crf', '24', '-g', '250', '-bf', '2', '-c:a', 'aac', '-b:a', '64k', a]); sh(['-stream_loop', '179', '-i', a, '-c', 'copy', out]); fs.rmSync(a); console.log('Two hours.mp4', (fs.statSync(out).size / 1e6).toFixed(0) + ' MB'); }
(async () => { if (what === 'counted' || what === 'all') await counted(); if (what === 'painted' || what === 'all') painted(); if (what === 'long' || what === 'all') long(); })().catch(e => { console.error('STOPPED', e.message); process.exit(1); });

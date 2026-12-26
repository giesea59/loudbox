// Shared by the engine's tests: opens the player, builds the editor's engine without its window, and knows from ffprobe which picture a film shows when.
const path = require('path'), cp = require('child_process'), fs = require('fs'), W = process.env.W, { launch } = require(W + '/tools/drive.js'), code = require('./code.cjs');
exports.W = W; exports.VID = W + '/wt/studio/Videos/'; exports.PORT = 43840; // (waiting for a free browser doesn't count: the time runs from its start on)
exports.launch = async (o = {}) => { const p = await launch({ port: 43840, out: W + '/wt/studio/scratch/shots', ...o }); setTimeout(() => { console.log('STOPPED: took longer than', o.most || 150, 's'); p.close().finally(() => process.exit(3)); }, (o.most || 150) * 1000).unref(); return p; };
exports.FILMS = { long: ['Studio test/Long keys.mp4', 1], cinema: ['Studio test/Cinema 23976.mp4', 2], mkv: ['Studio test/In a box.mkv', 3], avi: ['Studio test/Old camera.avi', 4], up: ['Studio test/Held upright.mp4', 5], uneven: ['Studio test/Uneven.mp4', 6], silent: ['Studio test/Silent.mp4', 7], hevc: ['Studio test/New phone.mp4', 8], hours: ['Studio test/Two hours.mp4', 1] };
// when each picture of a film is shown, in seconds from the file's beginning, sorted: asked of ffprobe, not of the editor
exports.times = f => { const file = exports.VID + f, st = +cp.execFileSync('ffprobe', ['-v', 'error', '-show_entries', 'format=start_time', '-of', 'csv=p=0', file], { encoding: 'utf8' }) || 0; return cp.execFileSync('ffprobe', ['-v', 'error', '-select_streams', 'v', '-show_entries', 'packet=pts_time,dts_time', '-of', 'csv=p=0', file], { encoding: 'utf8', maxBuffer: 1e8 }).trim().split('\n').map(l => { const [p, d] = l.split(','); return +(p === 'N/A' ? d : p) - st; }).sort((a, b) => a - b); };
exports.at = (T, t) => { let r = 0; for (let i = 0; i < T.length; i++) if (T[i] <= t + 1e-5) r = i; else break; return r; };
exports.code = code;
// put into the page: the engine, a way to read the number in a picture
exports.PAGE = `
  const M = await import('/Player/studio/model.js'), D = await import('/Player/studio/media.js'), P = await import('/Player/studio/play.js'), S = await import('/Player/studio/sound.js'), O = await import('/Player/studio/out.js');
  const module = { exports: {} }; const exports = module.exports; ${fs.readFileSync(__dirname + '/code.cjs', 'utf8').replace(/^const /gm, 'var ')}
  const read = module.exports.read, nap = ms => new Promise(r => setTimeout(r, ms));
  const media = async (at, id, song) => { const i = await D.ask('media?' + D.where({ at, id })); return { kind: i.n ? 'video' : 'sound', src: { at, id }, name: id.split('/').pop(), dur: M.ticks(i.dur), w: i.w, h: i.h, sound: i.sound, song: !!song, info: i }; };
  window.L = { M, D, P, S, O, read, nap, media };`;

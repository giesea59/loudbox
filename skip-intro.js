// skip-intro.js: finds a show's title sequence and end credits by ear. Episodes of a show share their theme and nothing else, so the
// stretch of sound two episodes have in common is the title sequence, and near the end it's the credits. No internet, no list of shows.
// Each 64 ms of sound becomes 32 bits (which of 33 bands got louder against its neighbour since the last one, after Haitsma and Kalker);
// two recordings of the same music agree on most of the bits whatever their volume or format, and any other two on half.
export const RATE = 5512, HOP = 352, SIZE = 2048, FPS = RATE / HOP;
const cos = new Float32Array(SIZE / 2), sin = new Float32Array(SIZE / 2), win = new Float32Array(SIZE), rev = new Uint16Array(SIZE);
for (let i = 0; i < SIZE / 2; i++) { cos[i] = Math.cos(2 * Math.PI * i / SIZE); sin[i] = Math.sin(2 * Math.PI * i / SIZE); }
for (let i = 0; i < SIZE; i++) { win[i] = .5 - .5 * Math.cos(2 * Math.PI * i / SIZE); let r = 0; for (let b = 1, x = i; b < SIZE; b <<= 1, x >>= 1) r = r << 1 | x & 1; rev[i] = r; }
const EDGE = Array.from({ length: 34 }, (_, i) => Math.round(300 * (2000 / 300) ** (i / 33) * SIZE / RATE));

// Takes 16-bit mono samples at RATE as they come: push(samples) as often as you like, then end() gives the print, 32 bits for every HOP
// samples; 0 where there's nothing to hear. Two moments go through each transform, one as its real part and one as its imaginary part.
export function printer() {
  const re = new Float32Array(SIZE), im = new Float32Array(SIZE); let was = new Float32Array(33), now = new Float32Array(33), out = new Uint32Array(1 << 15), n = 0, buf = new Int16Array(1 << 17), have = 0;
  const bits = (sign, loud) => {   // sign: 1 the first moment, -1 the second
    for (let b = 0; b < 33; b++) {
      let e = 1e-9;
      for (let k = EDGE[b]; k < Math.max(EDGE[b] + 1, EDGE[b + 1]); k++) { const m = SIZE - k, r = sign > 0 ? re[k] + re[m] : im[k] + im[m], q = sign > 0 ? im[k] - im[m] : re[m] - re[k]; e += r * r + q * q; }
      now[b] = Math.log(e);
    }
    let v = 0; for (let b = 0; b < 32; b++) v = v << 1 | (now[b] - now[b + 1] - (was[b] - was[b + 1]) > 0 ? 1 : 0);
    [was, now] = [now, was]; if (n === out.length) { const o = new Uint32Array(n * 2); o.set(out); out = o; }
    out[n++] = Math.sqrt(loud / SIZE) > .0015 ? v >>> 0 || 1 : 0;
  };
  const two = o => {
    let la = 0, lb = 0;
    for (let i = 0; i < SIZE; i++) { const x = buf[o + i] / 32768, y = buf[o + HOP + i] / 32768, r = rev[i]; la += x * x; lb += y * y; re[r] = x * win[i]; im[r] = y * win[i]; }
    for (let len = 2; len <= SIZE; len <<= 1) {
      const half = len >> 1, step = SIZE / len;
      for (let i = 0; i < SIZE; i += len) for (let k = 0, t = 0; k < half; k++, t += step) {
        const a = i + k, b = a + half, c = cos[t], s = sin[t], xr = re[b] * c + im[b] * s, xi = im[b] * c - re[b] * s;
        re[b] = re[a] - xr; im[b] = im[a] - xi; re[a] += xr; im[a] += xi;
      }
    }
    bits(1, la); bits(-1, lb);
  };
  return {
    push(s) {
      let from = 0;
      while (from < s.length) {
        const take = Math.min(s.length - from, buf.length - have); buf.set(s.subarray(from, from + take), have); have += take; from += take;
        let o = 0; while (o + SIZE + HOP <= have) { two(o); o += 2 * HOP; }
        buf.copyWithin(0, o, have); have -= o;
      }
    },
    end: () => out.slice(0, n),
  };
}

// The stretches two prints share: [{ a, b (in the first), at (in the second), miss (share of wrong bits) }], best first, all in moments.
const POP = new Uint8Array(65536); for (let i = 1; i < 65536; i++) POP[i] = POP[i >> 1] + (i & 1);
const LIM = 11.2;   // of 32 bits: the same sound has 3 to 9 of them wrong, any other about 16
// step 3 looks at every third moment: three times as fast, for stretches of several seconds.
export function shared(A, B, least, most = 8, step = 1) {
  const n = A.length, m = B.length, out = [];
  for (let d = Math.ceil(least - n); d <= m - least; d++) {
    let sum = 0, from = 0, best = 0, ba = 0, bb = 0; const end = Math.min(n, m - d);
    for (let i = Math.max(0, -d); i < end; i += step) {
      const p = A[i], q = B[i + d]; let w = -2;
      if (p && q) { const x = p ^ q; w = LIM - POP[x & 65535] - POP[x >>> 16]; }
      if (sum <= 0) { if (best > 0) { if (bb - ba >= least) out.push({ a: ba, b: bb, at: ba + d, score: best }); best = 0; } sum = 0; from = i; }
      sum += w; if (sum > best) { best = sum; ba = from; bb = i + 1; }
      else if (sum < best - 260 / step) { if (bb - ba >= least) out.push({ a: ba, b: bb, at: ba + d, score: best }); best = 0; sum = 0; }
    }
    if (best > 0 && bb - ba >= least) out.push({ a: ba, b: bb, at: ba + d, score: best });
  }
  out.sort((p, q) => q.score - p.score); const keep = [];
  for (const r of out) {
    if (keep.length >= most) break; if (keep.some(k => r.a < k.b && r.b > k.a)) continue;
    let e = 0; for (let i = r.a; i < r.b; i++) { const x = A[i] ^ B[i + r.at - r.a]; e += POP[x & 65535] + POP[x >>> 16]; }
    r.miss = e / 32 / (r.b - r.a); if (r.miss < .31) keep.push(r);
  }
  return keep;
}

// What an episode shares with the others. ep: its print; before: earlier ones, the latest first; others: any episodes of the show.
const cut = (p, a, b) => p.subarray(Math.max(0, Math.round(a * FPS)), Math.max(0, Math.round(b * FPS))), mid = l => [...l].sort((a, b) => a - b)[l.length >> 1];
export function compare(ep, before, others) {
  const len = ep.length / FPS, sec = (r, off = 0) => ({ a: off + r.a / FPS, b: off + r.b / FPS, at: r.at / FPS, miss: r.miss });
  // the credits: the last stretch near the end. Two episodes' credits differ in the middle when the songs do, so stretches close together count as one.
  const tail = Math.min(660, len * .35), off = len - tail, runs = [];
  others.forEach((o, n) => { for (const r of shared(cut(ep, off, len), cut(o, o.length / FPS - Math.min(660, o.length / FPS * .35), 1e9), 6 * FPS, 8, 3)) if (r.miss < .27) runs.push({ ...sec(r, off), n }); });
  let credits = null; runs.sort((x, y) => x.a - y.a);
  for (const r of runs) { if (credits && r.a - credits.b < 45) { credits.b = Math.max(credits.b, r.b); credits.long += r.b - r.a; credits.by.add(r.n); credits.at.push(r.a); } else credits = { a: r.a, b: r.b, long: r.b - r.a, by: new Set([r.n]), at: [r.a] }; }
  if (credits && (credits.long < 12 || len - credits.b > 150 || others.length > 2 && credits.by.size < 2)) credits = null;
  if (credits && credits.by.size > 1) { const near = credits.at.filter(x => credits.at.filter(y => Math.abs(y - x) < 1.5).length > 1); if (near.length) credits.a = Math.min(...near); }   // where at least two of them agree it starts
  // the title sequence: the longest stretch several episodes share in the first quarter of an hour
  const head = Math.min(900, len * .45), marks = [], long = []; let intro = null;   // marks: the show's own short sounds in the first minutes
  others.forEach((o, n) => {
    for (const r of shared(cut(ep, 0, 190), cut(o, 0, 190), 1.6 * FPS)) marks.push({ ...sec(r), n });
    for (const r of shared(cut(ep, 0, head), cut(o, 0, Math.min(900, o.length / FPS * .45)), 3 * FPS, 8, 3)) if (r.miss < .28) long.push({ ...sec(r), n });
  });
  const joined = others.map((_, n) => long.filter(r => r.n === n).sort((x, y) => x.a - y.a).reduce((l, r) => { const z = l[l.length - 1]; if (z && r.a - z.b < 10 && Math.abs(r.at - r.a - z.d) < 1) z.b = r.b; else l.push({ a: r.a, b: r.b, d: r.at - r.a, n }); return l; }, [])).flat().filter(r => r.b - r.a >= 8 && r.b - r.a <= 240 && !(r.a < 3 && r.b < 14));
  for (const r of joined) { const same = joined.filter(x => Math.min(x.b, r.b) - Math.max(x.a, r.a) > .6 * Math.max(x.b - x.a, r.b - r.a)), by = new Set(same.map(x => x.n)).size; if (others.length > 2 && by < 2) continue; const k = by * (r.b - r.a); if (!intro || k > intro.k) intro = { a: mid(same.map(x => x.a)), b: mid(same.map(x => x.b)), k }; }
  // a recap: clips of earlier episodes, one after another from the start on, but not the show's own sounds
  const own = r => marks.some(m => Math.min(m.b, r.b) - Math.max(m.a, r.a) > .5 * (r.b - r.a)), clips = [];
  before.forEach(o => { for (const r of shared(cut(ep, 0, 150), o, 1.6 * FPS, 14)) { const s = sec(r); if (r.miss < .3 && !(s.at < 180 && own(s))) clips.push(s); } });
  clips.sort((x, y) => x.a - y.a); let recap = null;
  for (const c of clips) { if (!recap ? c.a < 30 : c.a - recap.last < 35) recap = { last: Math.max(recap ? recap.last : 0, c.b), n: (recap ? recap.n : 0) + 1, long: (recap ? recap.long : 0) + c.b - c.a, best: Math.min(recap ? recap.best : 1, c.miss) }; }
  if (recap) { const s = marks.filter(m => m.a > recap.last - 6 && m.a < recap.last + 50 && m.at < 180 && m.b - m.a < 20).sort((x, y) => x.a - y.a)[0]; recap.sting = s ? s.a : null; if (recap.n < 2 && (recap.best > .25 || recap.long < 2) && recap.best > .2) recap = null; }
  return { len, credits: credits && [credits.a, credits.b], intro: intro && [intro.a, intro.b], recap };
}

// Where a recap ends, from the picture: on a black screen that stays (the flashes between its clips are shorter), or before the show's title.
export function recapEnd(recap, blacks) {
  const held = blacks.filter(b => b[1] - b[0] >= .8), from = recap.last - 2.5;
  if (recap.sting != null) { const b = held.filter(x => x[1] > from && x[0] < recap.sting + 3 && x[1] > recap.sting - 6).pop(); if (b) return b[1]; }
  const b = held.find(x => x[1] > from && x[0] < recap.last + 35); return b ? b[1] : recap.n > 1 ? recap.last : 0;
}

// ---- in the helper, as a worker of its own, so that playing isn't held up. One job: { n, ffmpeg, dir (for the prints), ep, before, others },
// each episode as { file, key }. The answer: { n, recap, intro, credits } with each one [from, to] in seconds, or null.
async function bytes(ffmpeg, args, each) {
  const c = new Deno.Command(ffmpeg, { args: ["-v", "error", "-nostdin", ...args], stdin: "null", stdout: "piped", stderr: "null" }).spawn(); let left = new Uint8Array(0);
  for await (const x of c.stdout) { let b = x; if (left.length) { b = new Uint8Array(left.length + x.length); b.set(left); b.set(x, left.length); } left = each(b) || new Uint8Array(0); }
  return (await c.status).success;
}
async function printOf(job, e) {
  const f = `${job.dir}/${e.key}.fp`;
  try { const b = await Deno.readFile(f); const now = new Date(); Deno.utime(f, now, now).catch(() => {}); return new Uint32Array(b.buffer, 0, b.byteLength >> 2); } catch { /* not made yet */ }
  const p = printer();
  await bytes(job.ffmpeg, ["-i", e.file, "-map", "0:a:0", "-ac", "1", "-ar", String(RATE), "-f", "s16le", "-"], (b) => { const n = b.length & ~1; p.push(new Int16Array(b.slice(0, n).buffer)); return b.slice(n); });
  const out = p.end(); if (out.length > 60 * FPS) { await Deno.mkdir(job.dir, { recursive: true }); await Deno.writeFile(f + ".part", new Uint8Array(out.buffer)); await Deno.rename(f + ".part", f); }
  return out;
}
async function blackIn(job, file, len) {
  const W = 32, H = 18, R = 12, out = []; let i = 0, on = null;
  await bytes(job.ffmpeg, ["-t", String(len), "-i", file, "-map", "0:v:0", "-an", "-sn", "-vf", `fps=${R},scale=${W}:${H},format=gray`, "-f", "rawvideo", "-"], (b) => {
    let o = 0; for (; o + W * H <= b.length; o += W * H, i++) { let hi = 0; for (let j = 0; j < W * H; j++) if (b[o + j] > hi) hi = b[o + j]; if (hi < 34) on ??= i / R; else if (on != null) { out.push([on, i / R]); on = null; } }
    return b.slice(o);
  });
  return out;
}
async function work(job) {
  const all = [job.ep, ...job.before, ...job.others], got = new Map(), todo = all.filter((e, i) => all.findIndex((x) => x.key === e.key) === i);
  await Promise.all([0, 1, 2].map(async () => { for (let e; (e = todo.shift());) got.set(e.key, await printOf(job, e)); }));
  const of = (l) => l.map((e) => got.get(e.key)).filter((p) => p && p.length > 240 * FPS), ep = got.get(job.ep.key); if (!ep || ep.length < 240 * FPS) return { recap: null, intro: null, credits: null };
  const r = compare(ep, of(job.before), of(job.others)); let recap = null;
  if (r.recap) { const end = recapEnd(r.recap, await blackIn(job, job.ep.file, Math.min(210, r.recap.last + 60))); if (end > 6) recap = [0, end]; }
  const at = (x) => x && x.map((t) => Math.round(t * 10) / 10); return { recap: at(recap), intro: at(r.intro), credits: at(r.credits) };
}
if (typeof WorkerGlobalScope !== "undefined" && globalThis instanceof WorkerGlobalScope) {
  globalThis.onmessage = async (m) => { let a; try { a = await work(m.data); } catch (e) { a = { error: String(e && e.message || e) }; } globalThis.postMessage({ n: m.data.n, ...a }); };
}

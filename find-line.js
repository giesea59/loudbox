// find-line.js: "Find the line". You type what somebody said and get the moment it was said: every subtitle line of every video (and every
// line of your songs' lyrics) in one long row of words, with a list for each word of where it stands. A search takes the rarest words you
// typed, looks only at the places where they stand, and lays your words over what was said there: a word may be missing on either side, be
// mistyped, written out ("gonna" is "going to") or run on into the next subtitle. The helper runs this as a worker of its own (server.js,
// "find the line"), so reading 500 episodes never holds up a song. No internet, nothing but this file.

// ---------- words ----------
const WORD = /[\p{L}\p{N}]+(?:['’][\p{L}\p{N}]+)*['’]?/gu;
// said the same: both what you type and what was said are written out like this before they're compared
const SAME = {
  gonna: "going to", wanna: "want to", gotta: "got to", kinda: "kind of", sorta: "sort of", outta: "out of", lemme: "let me", gimme: "give me", dunno: "do not know",
  cannot: "can not", cant: "can not", wont: "will not", dont: "do not", doesnt: "does not", didnt: "did not", isnt: "is not", arent: "are not", wasnt: "was not", werent: "were not",
  havent: "have not", hasnt: "has not", hadnt: "had not", wouldnt: "would not", couldnt: "could not", shouldnt: "should not", aint: "ai not",
  im: "i am", ive: "i have", youre: "you are", youve: "you have", youll: "you will", theyre: "they are", theyve: "they have", weve: "we have",
  thats: "that is", whats: "what is", theres: "there is", heres: "here is", hes: "he is", shes: "she is", lets: "let us",
  ok: "okay", yea: "yeah", ya: "you", til: "until", till: "until", cuz: "because", coz: "because", yall: "you all", alright: "all right",
};
const IS = new Set(["it", "that", "what", "there", "here", "he", "she", "who", "where", "how", "when", "why", "everything", "nothing", "something", "everybody", "nobody", "somebody", "everyone", "someone", "this", "one"]);
const fold = (w) => w.normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/ß/g, "ss").replace(/æ/g, "ae").replace(/œ/g, "oe").replace(/ø/g, "o").replace(/đ/g, "d").replace(/ł/g, "l");
function spell(raw) {   // one written word → the words it stands for
  let w = fold(raw.toLowerCase()).replace(/’/g, "'");
  if (w.includes("'")) {
    if (/[a-z]in'$/.test(w)) w = w.slice(0, -1) + "g";   // goin' → going
    w = w.replace(/'+$/, "");
    let m = /^(.+)n't$/.exec(w);
    if (m) return [{ ca: "can", wo: "will", sha: "shall" }[m[1]] || m[1], "not"];
    m = /^(.+)'(ll|re|ve|m|d|s)$/.exec(w);
    if (m) {
      const a = m[1].replace(/'/g, "");
      if (m[2] === "s") return a === "let" ? ["let", "us"] : IS.has(a) ? [a, "is"] : [a];   // "the captain's boat" is found as "the captain boat" and "the captains boat"
      return [a, { ll: "will", re: "are", ve: "have", m: "am", d: "would" }[m[2]]];
    }
    w = w.replace(/'/g, "");
  }
  const s = SAME[w];
  return s ? s.split(" ") : [w];
}
// the words of a text, and where each one stands in it (two words can come from one written word)
export function words(text) {
  const toks = [], from = [], to = [];
  WORD.lastIndex = 0;
  for (let m; (m = WORD.exec(text));) for (const w of spell(m[0])) { if (!w) continue; toks.push(w.length > 40 ? w.slice(0, 40) : w); from.push(m.index); to.push(m.index + m[0].length); }
  return { toks, from, to };
}

// ---------- subtitle files ----------
// UTF-8 (with or without its mark), UTF-16, or the older Western encoding of Windows
export function decodeText(b) {
  if (b[0] === 0xFF && b[1] === 0xFE) return new TextDecoder("utf-16le").decode(b);
  if (b[0] === 0xFE && b[1] === 0xFF) return new TextDecoder("utf-16be").decode(b);
  let zeroOdd = 0, zeroEven = 0; const n = Math.min(b.length, 4000);
  for (let i = 0; i < n; i++) if (!b[i]) { if (i & 1) zeroOdd++; else zeroEven++; }
  if (zeroOdd > n * .3 && zeroEven < n * .05) return new TextDecoder("utf-16le").decode(b);   // UTF-16 without its mark
  if (zeroEven > n * .3 && zeroOdd < n * .05) return new TextDecoder("utf-16be").decode(b);
  try { return new TextDecoder("utf-8", { fatal: true }).decode(b); } catch { return new TextDecoder("windows-1252").decode(b); }
}
const stamp = (s) => { const m = /(?:(\d+):)?(\d{1,2}):(\d{1,2})(?:[.,:](\d{1,3}))?/.exec(s); return m ? (+m[1] || 0) * 3600 + +m[2] * 60 + +m[3] + (m[4] ? +m[4].padEnd(3, "0") / 1000 : 0) : NaN; };
const ENT = { amp: "&", lt: "<", gt: ">", nbsp: " ", quot: '"', apos: "'", lrm: "", rlm: "" };
const tidy = (t) => t.replace(/<[^>\n]{0,80}>/g, "").replace(/\{\\[^}]*\}/g, "").replace(/&(amp|lt|gt|nbsp|quot|apos|lrm|rlm);/g, (_, e) => ENT[e]).replace(/&#(\d{2,6});/g, (_, c) => String.fromCodePoint(+c))
  .split("\n").map((l) => l.replace(/[\u200b-\u200f\u202a-\u202e\ufeff]/g, "").replace(/[ \t\u00a0]+/g, " ").trim()).filter(Boolean).join("\n");
// A subtitle file's lines as [start, end, text], in order. Throws when it isn't one.
export function parseSubs(text) {
  text = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  if (text.includes("\0")) throw new Error("not text");
  let out = [];
  if (/^\s*\[script info\]/i.test(text) || /\n\[events\]/i.test(text)) {
    let fmt = null;
    for (const l of text.slice(text.search(/\[events\]/i)).split("\n")) {
      if (/^format:/i.test(l)) fmt = l.slice(7).split(",").map((x) => x.trim().toLowerCase());
      else if (/^dialogue:/i.test(l) && fmt) {
        const f = l.slice(9).split(","), ti = fmt.indexOf("text"), s = stamp(f[fmt.indexOf("start")]), e = stamp(f[fmt.indexOf("end")]);
        const raw = f.slice(ti).join(","); if (/\{[^}]*\\p[1-9]/.test(raw)) continue;   // a drawing, not words
        const tx = tidy(raw.replace(/\\[Nn]/g, "\n").replace(/\\h/g, " "));
        if (tx && s < e) out.push([s, e, tx]);
      }
    }
  } else {
    for (const block of text.split(/\n[ \t]*\n/)) {
      const lines = block.split("\n"), i = lines.findIndex((l) => l.includes("-->"));
      if (i < 0) continue;
      const [a, b] = lines[i].split("-->"), s = stamp(a), e = stamp(b), tx = tidy(lines.slice(i + 1).join("\n"));
      if (tx && s < e) out.push([s, e, tx]);
    }
  }
  if (!out.length) throw new Error("no lines");
  let bad = 0; for (const l of out) if (/[\ufffd\u0000-\u0008\u000e-\u001f]/.test(l[2])) bad++;
  if (bad > out.length * .3) throw new Error("unreadable");
  out.sort((x, y) => x[0] - y[0]);
  // captions that roll (each one repeats the line before it) and lines given twice: every line once, where it's first said
  const res = []; let last = [], lastEnd = -9;
  for (const l of out) {
    const now = l[2].split("\n"), keep = l[0] - lastEnd < .25 ? now.filter((x) => !last.includes(x)) : now;
    if (l[1] - l[0] < .05 && keep.length < now.length) continue;
    last = now; lastEnd = l[1]; if (!keep.length) continue;
    const p = res[res.length - 1];
    if (p && p[2] === keep.join("\n") && l[0] - p[1] < .1) { p[1] = l[1]; continue; }
    res.push([Math.round(l[0] * 1000) / 1000, Math.round(l[1] * 1000) / 1000, keep.join("\n").slice(0, 400)]);
  }
  return res;
}
// A song's words: [seconds, the next line's seconds, text] for timed lyrics (.lrc), [-1, -1, text] for plain ones
export function parseLyrics(text) {
  const out = []; let off = 0, timed = false;
  for (const raw of String(text || "").replace(/^\uFEFF/, "").split(/\r?\n/)) {
    const mo = /^\s*\[offset:\s*([+-]?\d+)\s*\]/i.exec(raw); if (mo) { off = +mo[1] / 1000; continue; }
    const times = []; let rest = raw, m;
    while ((m = /^\s*\[(\d{1,3}):(\d{1,2}(?:[.:]\d{1,3})?)\]/.exec(rest))) { times.push(+m[1] * 60 + parseFloat(m[2].replace(":", "."))); rest = rest.slice(m[0].length); }
    if (/^\s*\[[a-z#]+:[^\]]*\]\s*$/i.test(rest)) continue;
    const tx = rest.replace(/<\d{1,3}:[\d.]+>/g, "").replace(/\s+/g, " ").trim(); if (!tx) continue;
    if (times.length) { timed = true; for (const t of times) out.push([Math.max(0, t - off), 0, tx.slice(0, 300)]); } else out.push([-1, -1, tx.slice(0, 300)]);
  }
  if (!timed) return out;
  const l = out.filter((x) => x[0] >= 0).sort((a, b) => a[0] - b[0]);
  for (let i = 0; i < l.length; i++) l[i][1] = Math.min(l[i][0] + 12, i + 1 < l.length && l[i + 1][0] > l[i][0] ? l[i + 1][0] : l[i][0] + 5);
  return l;
}

// ---------- the row of words ----------
// items: [{ id, kind: "v" | "s", track, label, lines: [[start, end, text]] }]. A long silence (12 s) or the next video ends a run of words.
export function build(items) {
  let NL = 0; for (const it of items) NL += it.lines.length;
  const text = new Array(NL), st = new Float64Array(NL), en = new Float64Array(NL), lineItem = new Int32Array(NL), lineTok = new Int32Array(NL + 1);
  let tok = new Int32Array(Math.max(1024, NL * 8)), tokLine = new Int32Array(tok.length), NT = 0;
  const ids = new Map(), list = [], df = [];
  const push = (id, line) => { if (NT === tok.length) { const a = new Int32Array(NT * 2), b = new Int32Array(NT * 2); a.set(tok); b.set(tokLine); tok = a; tokLine = b; } tok[NT] = id; tokLine[NT++] = line; };
  let L = 0; const first = new Int32Array(items.length + 1);
  items.forEach((it, k) => {
    let before = -1e9; first[k] = L;
    for (const l of it.lines) {
      if (L && (before === -1e9 || (l[0] >= 0 && l[0] - before > 12))) push(-1, -1);
      text[L] = l[2]; st[L] = l[0]; en[L] = l[1]; lineItem[L] = k; lineTok[L] = NT; before = l[0] < 0 ? 0 : l[1];
      for (const w of words(l[2]).toks) { let id = ids.get(w); if (id === undefined) { id = list.length; ids.set(w, id); list.push(w); df.push(0); } df[id]++; push(id, L); }
      L++;
    }
  });
  lineTok[NL] = NT; first[items.length] = NL;
  const V = list.length, at = new Int32Array(V + 1); for (let i = 0; i < V; i++) at[i + 1] = at[i] + df[i];
  const post = new Int32Array(at[V]), fill = at.slice(0, V); for (let p = 0; p < NT; p++) { const id = tok[p]; if (id >= 0) post[fill[id]++] = p; }
  const sorted = Array.from({ length: V }, (_, i) => i).sort((a, b) => (list[a] < list[b] ? -1 : list[a] > list[b] ? 1 : 0));
  const byLen = []; for (let i = 0; i < V; i++) (byLen[list[i].length] ||= []).push(i);
  return { items, first, NL, NT, V, text, st, en, lineItem, lineTok, tok: tok.subarray(0, NT), tokLine: tokLine.subarray(0, NT), ids, list, at, post, sorted, byLen, mask: new Uint32Array(V), seen: new Int32Array(NT + 64), run: 0, cache: new Map() };
}

// how many letters apart (a swap of two neighbours counts once), given up beyond max
const R0 = new Int16Array(48), R1 = new Int16Array(48), R2 = new Int16Array(48);
function apart(a, b, max) {
  const n = a.length, m = b.length; if (Math.abs(n - m) > max) return max + 1;
  let p2 = R0, p1 = R1, cur = R2; for (let j = 0; j <= m; j++) p1[j] = j;
  for (let i = 1; i <= n; i++) {
    cur[0] = i; let low = i; const ca = a.charCodeAt(i - 1);
    for (let j = 1; j <= m; j++) {
      const cb = b.charCodeAt(j - 1); let v = p1[j - 1] + (ca === cb ? 0 : 1);
      if (p1[j] + 1 < v) v = p1[j] + 1; if (cur[j - 1] + 1 < v) v = cur[j - 1] + 1;
      if (i > 1 && j > 1 && ca === b.charCodeAt(j - 2) && a.charCodeAt(i - 2) === cb && p2[j - 2] + 1 < v) v = p2[j - 2] + 1;
      cur[j] = v; if (v < low) low = v;
    }
    if (low > max) return max + 1;
    const t = p2; p2 = p1; p1 = cur; cur = t;
  }
  return p1[m];
}
// the words in your videos that a typed word can stand for: itself, what it begins (the word you're still typing), and near misses
function cands(X, w, open, loose) {
  const key = w + (open ? "|o" : "|") + (loose ? "l" : ""); let c = X.cache.get(key); if (c) return c;
  const got = new Map(), id = X.ids.get(w); if (id !== undefined) got.set(id, 1);
  if (open) {
    let lo = 0, hi = X.V; while (lo < hi) { const mid = lo + hi >> 1; if (X.list[X.sorted[mid]] < w) lo = mid + 1; else hi = mid; }
    for (let i = lo, n = 0; i < X.V && n < 3000; i++, n++) { const k = X.sorted[i]; if (!X.list[k].startsWith(w)) break; if (!got.has(k)) got.set(k, .94); }
  }
  if (loose && w.length > 3 && w.length < 40) {
    const max = w.length > 7 ? 2 : 1;
    for (let len = w.length - max; len <= w.length + max; len++) for (const k of X.byLen[len] || []) {
      if (got.has(k)) continue; const d = apart(w, X.list[k], max);
      if (d <= max) got.set(k, d === 1 ? .74 : .52);
    }
  }
  let cost = 0; const idsOut = new Int32Array(got.size), wt = new Float32Array(got.size); let i = 0, top = -1, topW = 0;
  for (const [k, v] of got) { idsOut[i] = k; wt[i++] = v; const n = X.at[k + 1] - X.at[k]; cost += n; if (v > topW || (v === topW && n > X.at[top + 1] - X.at[top])) { top = k; topW = v; } }
  const seenIn = top < 0 ? 0 : X.at[top + 1] - X.at[top];
  c = { ids: idsOut, wt, cost, rare: top < 0 ? 2 : Math.max(1, Math.min(6, Math.log2(1 + X.NL / (1 + seenIn)))), map: got };
  if (X.cache.size > 400) X.cache.clear(); X.cache.set(key, c); return c;
}

const NEED = .58, CAP = 260000;
// One pass over the places where the rarest typed words stand. Gives [score, place, …] of everything good enough, best first.
function pass(X, q, open, loose, keep) {
  const n = q.length, C = q.map((w, i) => cands(X, w, open && i === n - 1, loose)), rare = C.map((c) => c.rare), total = rare.reduce((a, b) => a + b, 0);
  const order = C.map((c, i) => i).filter((i) => C[i].cost > 0).sort((a, b) => C[a].cost - C[b].cost); if (!order.length) return { hits: [], C, rare, total };
  for (let i = 0; i < n; i++) for (const k of C[i].ids) X.mask[k] |= 1 << i;
  const slack = 2 + (n >> 2), miss = rare.map((r) => r * .35), gap = .22, tok = X.tok, mask = X.mask, run = ++X.run, seen = X.seen;
  let A = new Float32Array(n + 2 * slack + 4), B = new Float32Array(A.length);
  const hits = []; let floor = NEED * total, looked = 0;
  const anchors = order.slice(0, Math.min(order.length, n >= 6 ? 3 : 2));
  for (const ai of anchors) {
    if (looked >= CAP) break;
    for (const k of C[ai].ids) {
      for (let pi = X.at[k], pe = X.at[k + 1]; pi < pe && looked < CAP; pi++) {
        const p = X.post[pi], s = p - ai; if (seen[s + 32] === run) continue; seen[s + 32] = run; looked++;
        let a = p, b = p + 1; const lo = s - slack, hi = s + n + slack;
        while (a > lo && a > 0 && tok[a - 1] >= 0) a--; while (b < hi && b < X.NT && tok[b] >= 0) b++;
        const m = b - a; for (let j = 0; j <= m; j++) A[j] = 0;
        for (let i = 0; i < n; i++) {
          const bit = 1 << i, r = rare[i], ms = miss[i]; B[0] = A[0] - ms;
          for (let j = 1; j <= m; j++) {
            let v = A[j] - ms; const g = B[j - 1] - gap; if (g > v) v = g;
            const id = tok[a + j - 1];
            if (mask[id] & bit) { const wv = A[j - 1] + (C[i].map.get(id) || 0) * r; if (wv > v) v = wv; }
            B[j] = v;
          }
          const t = A; A = B; B = t;
        }
        let best = -1e9; for (let j = 0; j <= m; j++) if (A[j] > best) best = A[j];
        if (best >= floor) { hits.push(best, a, b); if (hits.length > keep * 6) { const cut = topOf(hits, keep); hits.length = 0; for (const x of cut) hits.push(x[0], x[1], x[2]); floor = Math.max(floor, cut[cut.length - 1][0]); } }
      }
    }
  }
  for (let i = 0; i < n; i++) for (const k of C[i].ids) X.mask[k] = 0;
  return { hits: topOf(hits, keep), C, rare, total };
}
function topOf(flat, keep) { const l = []; for (let i = 0; i < flat.length; i += 3) l.push([flat[i], flat[i + 1], flat[i + 2]]); l.sort((x, y) => y[0] - x[0] || x[1] - y[1]); return l.slice(0, keep); }

// which words of a place were meant: the same laying-over again, this time remembering the way
function trace(X, P, a, b) {
  const n = P.C.length, m = b - a, W = m + 1, D = new Float32Array((n + 1) * W), how = new Uint8Array((n + 1) * W);
  for (let i = 1; i <= n; i++) {
    const c = P.C[i - 1], r = P.rare[i - 1], ms = r * .35;
    D[i * W] = D[(i - 1) * W] - ms; how[i * W] = 1;
    for (let j = 1; j <= m; j++) {
      let v = D[(i - 1) * W + j] - ms, h = 1; const g = D[i * W + j - 1] - .22; if (g > v) { v = g; h = 2; }
      const w = c.map.get(X.tok[a + j - 1]); if (w) { const x = D[(i - 1) * W + j - 1] + w * r; if (x > v) { v = x; h = 3; } }
      D[i * W + j] = v; how[i * W + j] = h;
    }
  }
  let j = 0, best = -1e9; for (let x = 0; x <= m; x++) if (D[n * W + x] > best) { best = D[n * W + x]; j = x; }
  const at = []; let exact = 0;
  for (let i = n; i > 0;) { const h = how[i * W + j]; if (h === 3) { at.push(a + j - 1); if (P.C[i - 1].map.get(X.tok[a + j - 1]) === 1) exact++; i--; j--; } else if (h === 2) j--; else i--; }
  return { at: at.reverse(), exact };
}

const lineWords = (X, L) => { const a = X.lineTok[L], b = X.lineTok[L + 1]; return b - a - (b > a && X.tok[b - 1] < 0 ? 1 : 0); };
// search(X, "what you typed", { limit: videos and songs at most, per: moments in each at most }) →
// { groups: [{ id, kind, track, label, n, hits: [{ t, e, text, marks: [[from, to]], score }] }], total }
export function search(X, typed, o = {}) {
  const limit = o.limit || 24, per = o.per || 6, w = words(String(typed || "").slice(0, 300)), open = !/[\s.,!?;:…"”)]$/.test(typed);
  let q = w.toks.slice(0, 24); if (!X || !X.NT || !q.length) return { groups: [], total: 0 };
  if (q.length > 1 && open && q[q.length - 1].length < 2) q = q.slice(0, -1);   // the first letter of the next word says nothing yet
  else if (q.length === 1 && q[0].length < 2) return { groups: [], total: 0 };
  const keep = Math.max(400, limit * per * 2);
  let P = pass(X, q, open, false, keep);
  if (!P.hits.length || P.hits[0][0] < P.total * .97) P = pass(X, q, open, true, keep);
  const groups = new Map(), taken = new Set(); let total = 0;   // taken: words that belong to a moment already found
  for (const [raw, a, b] of P.hits) {
    const tr = trace(X, P, a, b); if (!tr.at.length || tr.at.some((p) => taken.has(p))) continue; for (let p = tr.at[0]; p <= tr.at[tr.at.length - 1]; p++) taken.add(p);
    const L1 = X.tokLine[tr.at[0]], L2 = Math.min(X.tokLine[tr.at[tr.at.length - 1]], L1 + 2), it = X.items[X.lineItem[L1]];
    let said = 0; for (let L = L1; L <= L2; L++) said += lineWords(X, L);
    // a little more for a line that is nothing but what you typed, and for words written just like that
    const sc = raw / P.total + .04 * Math.min(1, tr.at.length / Math.max(1, said)) + .01 * tr.exact / q.length;
    const key = it.kind + it.id; let g = groups.get(key);
    if (!g) { if (groups.size >= limit) { total++; continue; } g = { id: it.id, kind: it.kind, track: it.track, label: it.label, n: 0, best: 0, hits: [] }; groups.set(key, g); }
    g.n++; total++; if (sc > g.best) g.best = sc; if (g.hits.length >= per) continue;
    // the text of the line (or the two it runs over), and where the typed words stand in it
    let text = "", marks = []; const base = [];
    for (let L = L1; L <= L2; L++) { base[L - L1] = text.length; text += (L > L1 ? "\n" : "") + X.text[L]; if (L > L1) base[L - L1]++; }
    const spans = []; for (let L = L1; L <= L2; L++) spans[L - L1] = words(X.text[L]);
    let lastTok = -9;
    for (const p of tr.at) {
      const L = X.tokLine[p]; if (L > L2) break; const sp = spans[L - L1], k = p - X.lineTok[L], f = base[L - L1] + sp.from[k], t = base[L - L1] + sp.to[k], m = marks[marks.length - 1];
      if (m && (p === lastTok + 1 || f <= m[1]) && !text.slice(m[1], f).includes("\n")) m[1] = Math.max(m[1], t); else marks.push([f, t]);
      lastTok = p;
    }
    g.hits.push({ t: X.st[L1], e: X.en[L2], text, marks, score: Math.round(sc * 1000) / 1000 });
  }
  const out = [...groups.values()].sort((x, y) => y.best - x.best);
  for (const g of out) { g.hits.sort((x, y) => y.score - x.score || x.t - y.t); delete g.best; }
  return { groups: out, total };
}

// What was said around a moment: the lines before and after it, [{ t, e, text }], and which of them is the moment itself.
export function around(X, id, track, t, text, n = 2) {
  if (!X) return { lines: [], at: -1 };
  const k = X.items.findIndex((it) => it.id === id && (it.track || "") === (track || "")); if (k < 0) return { lines: [], at: -1 };
  const a = X.first[k], b = X.first[k + 1]; let L = -1;
  const head = String(text || "").split("\n")[0];
  for (let i = a; i < b && L < 0; i++) if (t >= 0 ? Math.abs(X.st[i] - t) < .01 : X.text[i] === head) L = i;
  if (L < 0) return { lines: [], at: -1 };
  const from = Math.max(a, L - n), to = Math.min(b - 1, L + n), lines = [];
  for (let i = from; i <= to; i++) lines.push({ t: X.st[i], e: X.en[i], text: X.text[i] });
  return { lines, at: L - from };
}

// A few lines worth quoting, different every time: not too short, not too long, said once, each from another video if there are enough.
export function pick(X, n = 6, rnd = Math.random) {
  if (!X || !X.NL) return [];
  const out = [], usedItem = new Set(), usedText = new Set();
  for (let tries = 0; tries < n * 400 && out.length < n; tries++) {
    const L = Math.floor(rnd() * X.NL), it = X.items[X.lineItem[L]], tx = X.text[L]; if (it.kind !== "v") continue;
    const nw = lineWords(X, L); if (nw < 4 || nw > 16 || tx.length < 18 || tx.length > 110 || /[\[\]()♪♫#<>{}]|^-|\n-/.test(tx) || !/[.!?"”…]$/.test(tx) || usedText.has(tx)) continue;
    if (usedItem.has(it.id) && tries < n * 200) continue;
    // said in other videos too? then it's no good for a guess
    const c = words(tx).toks, id = X.ids.get(c.reduce((a, b) => (X.at[X.ids.get(a) + 1] - X.at[X.ids.get(a)] <= X.at[X.ids.get(b) + 1] - X.at[X.ids.get(b)] ? a : b)));
    let twice = false; for (let pi = X.at[id]; pi < X.at[id + 1] && !twice; pi++) { const L2 = X.tokLine[X.post[pi]]; if (L2 !== L && X.text[L2] === tx && X.items[X.lineItem[L2]].id !== it.id) twice = true; }
    if (twice && tries < n * 300) continue;
    usedItem.add(it.id); usedText.add(tx); out.push({ id: it.id, track: it.track, t: X.st[L], e: X.en[L], text: tx });
  }
  return out;
}

// ---------- the worker ----------
// The helper sends { n, op, … } and gets { re: n, … } back. Lines are kept one file a video in <dir>/lines, written whole and then renamed.
if (typeof self !== "undefined" && self.name === "find-line") {
  const vids = new Map(), songs = new Map(); let X = null, dir = "", dirty = 0, building = false, again = false;
  const SEP = Deno.build.os === "windows" ? "\\" : "/";
  const fileOf = (key) => `${dir}${SEP}lines${SEP}${key}.json`;
  async function rebuild() {
    if (building) { again = true; return; } building = true;
    do {
      again = false; await new Promise((r) => setTimeout(r, 0));
      const items = [];
      for (const id of [...vids.keys()].sort()) for (const t of vids.get(id)) if (t.lines.length) items.push({ id, kind: "v", track: t.track, label: t.label, lines: t.lines });
      for (const [id, lines] of songs) if (lines.length) items.push({ id, kind: "s", track: "", label: "", lines });
      X = build(items);
    } while (again);
    building = false;
  }
  // new lines can be found a moment later; while a big library is being read, every five seconds
  const soon = () => { dirty ||= setTimeout(() => { dirty = 0; rebuild(); }, X && X.NL > 30000 ? 5000 : 300); };
  const ops = {
    // what was read before: [{ id, key }]
    async load(m) {
      dir = m.dir; vids.clear(); const lost = [];
      for (const v of m.items) {
        try { const j = JSON.parse(await Deno.readTextFile(fileOf(v.key))); if (j.id !== v.id || !Array.isArray(j.tracks)) throw 0; vids.set(v.id, j.tracks.filter((t) => t && Array.isArray(t.lines))); }
        catch { lost.push(v.id); }
      }
      await rebuild(); return { lost, lines: X.NL };
    },
    // a new or changed video: its subtitle files are read here, bad ones are passed over
    async add(m) {
      const tracks = [], skipped = [];
      for (const s of m.sources) {
        try {
          const st = await Deno.stat(s.file); if (st.size > 20e6) throw new Error("too big"); if (!st.size) throw new Error("empty");
          const lines = parseSubs(decodeText(await Deno.readFile(s.file)));
          tracks.push({ track: s.track, label: s.label, lines });
        } catch (e) { skipped.push(`${s.track}: ${e?.message || e}`); }
      }
      await Deno.mkdir(`${dir}${SEP}lines`, { recursive: true });
      const f = fileOf(m.key); await Deno.writeTextFile(f + ".part", JSON.stringify({ v: 1, id: m.id, tracks })); await Deno.rename(f + ".part", f);
      vids.set(m.id, tracks); soon();
      return { n: tracks.reduce((a, t) => a + t.lines.length, 0), tracks: tracks.map((t) => t.track), skipped };
    },
    async drop(m) { for (const v of m.items) { vids.delete(v.id); try { await Deno.remove(fileOf(v.key)); } catch { /* never written */ } } soon(); return {}; },
    // the songs' words: [{ key, lrc, kept }] are the files that may hold them; they're read again every time, there aren't many
    async songs(m) {
      songs.clear(); let n = 0;
      for (const s of m.list) {
        let lines = null;
        try { lines = parseLyrics(decodeText(await Deno.readFile(s.lrc))); } catch { /* no .lrc file */ }
        if (!lines || !lines.length) { try { const k = JSON.parse(await Deno.readTextFile(s.kept)); if (k.found) lines = parseLyrics(k.synced || k.plain || ""); } catch { /* never looked up */ } }
        if (lines && lines.length) { songs.set(s.key, lines); n++; }
      }
      await rebuild(); return { songs: n };
    },
    async search(m) {
      if (dirty && (!X || X.NL <= 30000)) { clearTimeout(dirty); dirty = 0; await rebuild(); }
      const t = performance.now(), r = search(X, m.q, m); r.ms = Math.round((performance.now() - t) * 10) / 10; r.lines = X ? X.NL : 0; return r;
    },
    pick(m) { return { lines: pick(X, m.count) }; },
    around(m) { return around(X, m.id, m.track, m.t, m.text, m.count); },
    stats() { return { lines: X ? X.NL : 0, songs: songs.size, words: X ? X.V : 0 }; },
  };
  self.onmessage = async (e) => {
    const m = e.data; let r;
    try { r = await ops[m.op](m); } catch (err) { r = { error: String(err?.message || err) }; }
    self.postMessage({ ...r, re: m.n });
  };
}

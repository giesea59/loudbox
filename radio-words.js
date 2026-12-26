/* radio-words.js: how the night radio's better voices read (server.js loads it when such a voice speaks). The voice learned English in an
   alphabet of sounds; its package has a big list of words in that alphabet. Here are the things a list can't know: which "read" is meant,
   that "the" and "to" change before a vowel, endings, letters, two words written as one, and the names of the town.
   reader(list, "us" or "gb", words found out before) gives { say(text), odd: the words nobody knows }. */
const VOWEL = /[AIOQWYaiuæɑɒɐɔəɛɜɪʊʌᵻ]/, SOUND = /[AIOQWYaiuæɑɒɐɔəɛɜɪʊʌᵻᵊbdfhjklmnpstvwzðŋɡɹʃʒʤʧθɾʔT]/, TAP = /[AIOWYiuæɑəɛɪɹʊʌ]/;
// the small words as they are in a sentence, and the people and places of Vesper
const OURS = {
  us: { a: "ɐ", an: "ɐn", am: "ɐm", i: "ˌI", live: "lˈɪv", lives: "lˈɪvz", bass: "bˈAs", mrs: "mˈɪsəz", missus: "mˈɪsəz", "that's": "ðæts", minutes: "mˈɪnəts", bowed: "bˈWd", ay: "ˈA", shh: "ʃː", hm: "hˈəm", mm: "mˈəm",
    hollis: "hˈɑləs", dez: "dˈɛz", mara: "mˈɑɹə", teo: "tˈAO", oskar: "ˈɔskəɹ", ines: "inˈɛs", ostera: "ɑstˈɛɹə", moonwash: "mˈunwˌɑʃ", southwind: "sˈWθwˌɪnd", anneke: "ˈænəkə", osgood: "ˈɑzɡˌʊd", oakes: "ˈOks", ferris: "fˈɛɹəs", minigolf: "mˈɪniɡˌɑlf", kevin: "kˈɛvən", margaret: "mˈɑɹɡɹət" },
  gb: { a: "ɐ", an: "ɐn", am: "ɐm", i: "ˌI", live: "lˈɪv", lives: "lˈɪvz", bass: "bˈAs", mrs: "mˈɪsɪz", missus: "mˈɪsɪz", "that's": "ðats", bowed: "bˈWd", ay: "ˈA", shh: "ʃː", hm: "hˈəm", mm: "mˈəm",
    hollis: "hˈɒlɪs", dez: "dˈɛz", mara: "mˈɑːɹə", teo: "tˈAQ", oskar: "ˈɒskə", ines: "iːnˈɛs", ostera: "ɒstˈɛːɹə", moonwash: "mˈuːnwˌɒʃ", southwind: "sˈWθwˌɪnd", anneke: "ˈanəkə", osgood: "ˈɒzɡˌʊd", oakes: "ˈQks", ferris: "fˈɛɹɪs", minigolf: "mˈɪniɡˌɒlf", kevin: "kˈɛvɪn", margaret: "mˈɑːɡɹət" },
};
const ONES = "zero one two three four five six seven eight nine".split(" "), set = (s) => new Set(s.split(" "));
const ASK = set("to can can't cannot could couldn't will would won't wouldn't should shouldn't must may might don't doesn't didn't do does did let's please i'll you'll he'll she'll we'll they'll says"), WE = set("i you we they not never just also even ever always only"), DO = set("to can can't you i we they don't"), A = set("a the this that is was it's he's she's her his");
// the words that are said in two ways, by their neighbours: p before, pp before that, n after
function which(w, p, n, pp) {
  switch (w) {
    case "read": return ASK.has(WE.has(p) ? pp : p) || (!p && n) ? "ɹˈid" : "ɹˈɛd";
    case "used": return n === "to" ? "jˈust" : null;
    case "live": return (/^(from|at|on)$/.test(n) && /^(is|are|was|were|we're|it's|and|)$/.test(p)) || (A.has(p) && n !== "in") ? "lˈIv" : null;
    case "lives": return /^(our|your|their|my|people's|of|both|many|nine|two|three|other)$/.test(p) ? "lˈIvz" : null;
    case "close": return (DO.has(p) || /^(will|didn't|doors|shops|let's|and)$/.test(p)) && !/^(to|enough|by|friends?)$/.test(n) ? "klˈOz" : null;
    case "wind": return DO.has(p) ? "wˈInd" : null;
    case "winds": return /^(it|he|she|that|and)$/.test(p) ? "wˈIndz" : null;
    case "wound": return /^(it|up|the|them|him|her|my|down|round|around)$/.test(n) ? "wˈWnd" : null;
    case "tear": return /^(it|up|down|off|the|them|me|us|apart|in)$/.test(n) && !/^(the|one|every)$/.test(p) ? "tˈɛɹ" : null;
    case "lead": return /^(the|a|of|like)$/.test(p) && /^(pipes?|weights?|balloon|)$/.test(n) ? "lˈɛd" : null;
    case "use": return /^(no|any|the|much|of|what|some)$/.test(p) ? "jˈus" : null;
    case "excuse": return /^(one|an|no|the|my|his|her|any|that|good|your|every)$/.test(p) ? "ɪkskjˈus" : null;
    case "estimate": return /^(an?|the|my|your|rough)$/.test(p) ? "ˈɛstəmət" : null;
    case "house": return /^(to|can)$/.test(p) ? "hˈWz" : null;
    case "dove": return /^(i|he|she|they|we|and)$/.test(p) ? "dˈOv" : "dˈʌv";
  }
  return null;
}
const british = (s) => s.replace(/ˈid$/, "ˈiːd").replace(/ˈus(t?)$/, "ˈuːs$1").replace(/O/g, "Q").replace("ɛɹ", "ɛː");
export function reader(list, kind, found = {}) {
  const gb = kind === "gb", text = "\n" + list, seen = new Map(), odd = new Set();
  const look = (w) => { if (seen.has(w)) return seen.get(w); let r = Object.hasOwn(OURS[kind], w) ? OURS[kind][w] : Object.hasOwn(found, w) ? found[w] : null; if (!r) { const i = text.indexOf(`\n${w} `); if (i >= 0) r = text.slice(i + w.length + 2, text.indexOf("\n", i + 1)).trim().replace(/ /g, ""); } seen.set(w, r); return r; };
  const s = (x) => /[ptkfθ]$/.test(x) ? x + "s" : /[szʃʒʧʤ]$/.test(x) ? x + (gb ? "ɪz" : "ᵻz") : x + "z", tap = (x) => !gb && /t$/.test(x) && TAP.test(x.slice(-2, -1));
  const ed = (x) => /[pkfθʃsʧ]$/.test(x) ? x + "t" : /d$/.test(x) ? x + (gb ? "ɪd" : "ᵻd") : !/t$/.test(x) ? x + "d" : tap(x) ? x.slice(0, -1) + "ɾᵻd" : x + (gb ? "ɪd" : "ᵻd"), ing = (x) => gb && /[əː]$/.test(x) ? x + "ɹɪŋ" : tap(x) ? x.slice(0, -1) + "ɾɪŋ" : x + "ɪŋ";
  function word(w) {
    const r = look(w); if (r) return r; const has = (x) => x.length > 1 && look(x); let m, x;
    if ((m = /^(.+)'(ll|ve|d|re)$/.exec(w)) && (x = word(m[1]))) return x + (m[2] === "ll" ? "ᵊl" : m[2] === "ve" ? "əv" : m[2] === "re" ? (gb ? "ə" : "əɹ") : VOWEL.test(x.slice(-1)) || /ɹ$/.test(x) ? "d" : "əd");
    if ((m = /^(.+)'s$/.exec(w)) && (x = word(m[1]))) return s(x); if ((m = /^(.+s)'$/.exec(w))) return word(m[1]);
    if ((/[^s]s$/.test(w) && (x = has(w.slice(0, -1)))) || (/...ies$/.test(w) && (x = has(w.slice(0, -3) + "y"))) || (/...es$/.test(w) && (x = has(w.slice(0, -2))))) return s(x);
    if (/..ed$/.test(w) && ((x = has(w.slice(0, -1))) || (x = has(w.slice(0, -2))) || ((m = /^(.+)ied$/.exec(w)) && (x = has(m[1] + "y"))) || ((m = /^(.+)([bdgklmnprtvz])\2ed$/.exec(w)) && (x = has(m[1] + m[2]))))) return ed(x);
    if (/..ing$/.test(w) && ((x = has(w.slice(0, -3))) || (x = has(w.slice(0, -3) + "e")) || ((m = /^(.+)([bcdgklmnprstvxz])\2ing$/.exec(w)) && (x = has(m[1] + m[2]))))) return ing(x);
    if ((m = /^(....+?)(ers?)$/.exec(w)) && ((x = has(m[1] + "e")) || (x = has(m[1])) || (/(.)\1$/.test(m[1]) && (x = has(m[1].slice(0, -1)))))) { x += gb ? "ə" : "əɹ"; return m[2] === "ers" ? s(x) : x; }
    for (let i = w.length - 3; i >= 3; i--) { const a = look(w.slice(0, i)), z = look(w.slice(i)); if (a && z && /ˈ/.test(a)) return a + z.replace(/ˈ/g, "ˌ"); }   // two words written as one
    return null;
  }
  const letters = (w) => [...w].map((c) => c === "a" ? "ˈA" : look(c) || "").join("").replace(/ˈ(?=.*ˈ)/g, "ˌ");
  function say(t) {
    t = t.replace(/[‘’]/g, "'").replace(/\d/g, (d) => ` ${ONES[d]} `).replace(/\bDr\.(?=\s)/g, "Doctor").replace(/\bMr\.(?=\s)/g, "Mister").replace(/\bMrs\.(?=\s)/g, "Missus").replace(/\bSt\.(?=\s[A-Z])/g, "Saint").replace(/\b([A-Za-z])\.(?=[A-Za-z]\b)/g, "$1 ")
      .replace(/\bA(?=\s[B-Z]\b(?!')|[.,!?]|$|\sand\s[A-Z]\b)/g, "ay").replace(/\b(row|plan|side|part|vitamin)\s+A\b/gi, "$1 ay");   // the letter, not the little word
    const T = []; for (const m of t.matchAll(/[A-Za-z][A-Za-z']*|[.,!?;:]/g)) { const x = m[0].replace(/'+$/, (q, i, all) => /s'$/i.test(all) ? "'" : ""); if (/[A-Za-z]/.test(x)) T.push({ x, w: x.toLowerCase() }); else if (T.length) { const l = T[T.length - 1]; if (!l.p) T.push({ p: x }); else if (/[.!?]/.test(x) && !/[!?]/.test(l.p)) l.p = x; } }
    // from the back: a word has to know whether a vowel follows, or nothing at all
    const near = (i) => T[i] && !T[i].p ? T[i].w : "", out = []; let next = null;
    for (let i = T.length - 1; i >= 0; i--) {
      if (T[i].p) { out.push(T[i].p); next = null; continue; } const { x, w } = T[i]; let r = null;
      if (w === "the") r = next === true ? "ði" : "ðə"; else if (w === "to") r = next === null ? (gb ? "tuː" : "tu") : next ? "tʊ" : "tə"; else if (w === "in" && next === null) r = "ˈɪn"; else if (w === "am" && next === null) r = gb ? "ˈam" : "ˈæm";
      else {
        r = which(w, near(i - 1), near(i + 1), near(i - 2)); if (r && gb) r = british(r);
        if (!r && x.length > 1 && /^[A-Z]+$/.test(x) && (x.length < 4 || !/[AEIOUY]/.test(x)) && !(x.length > 2 && look(w))) r = letters(w);
        r = r || word(w); if (!r) { if (/[aeiouy]/.test(w) && w.length > 2) { odd.add(w); continue; } r = letters(w.replace(/[^a-z]/g, "")); }
        if (/^[A-Z]/.test(x) && !/[ˈˌ]/.test(r) && !/^(an?|am)$/.test(w)) r = r.replace(VOWEL, "ˌ$&");   // the first word of a sentence has a little weight
      }
      if (!r) continue; const f = SOUND.exec(r); if (f) next = VOWEL.test(f[0]); out.push(r);
    }
    let all = ""; for (const r of out.reverse()) all += /^[.,!?;:]$/.test(r) ? r : (all ? " " : "") + r;
    return all.replace(/ɾ/g, "T").replace(/ʔ/g, "t");
  }
  return { say, odd };
}
// a word nobody knows, as the package's program would say it (it writes another alphabet), in this voice's sounds
export function translate(s, kind) {
  s = s.replace(/ʔ/g, "t").replace(/aɪ/g, "I").replace(/aʊ/g, "W").replace(/dʒ/g, "ʤ").replace(/eɪ/g, "A").replace(/tʃ/g, "ʧ").replace(/ɔɪ/g, "Y").replace(/ʲ/g, "").replace(/ɚ/g, "əɹ").replace(/r/g, "ɹ").replace(/[xç]/g, "k").replace(/ɐ/g, "ə").replace(/ɬ/g, "l").replace(/əl/g, "ᵊl");
  return kind === "gb" ? s.replace(/[əo]ʊ/g, "Q").replace(/eə/g, "ɛː").replace(/iə/g, "ɪə") : s.replace(/oʊ/g, "O").replace(/ɜːɹ/g, "ɜɹ").replace(/ɜː/g, "ɜɹ").replace(/ɪə/g, "iə").replace(/ː/g, "").replace(/e/g, "A").replace(/o/g, "ɔ");
}
// a long passage in pieces the voice can hold in one breath: whole sentences, about two hundred sounds at a time (much shorter ones come out weak, much longer ones rushed)
export function breaths(s, want = 200, most = 480) {
  const out = []; for (const x of s.split(/(?<=[.?!]) /)) { const l = out[out.length - 1]; if (l && l.length + x.length < want + 60 && l.length < want) out[out.length - 1] += " " + x; else out.push(x); }
  return out.flatMap((x) => { const r = []; while (x.length > most) { let i = x.lastIndexOf(", ", most); if (i < 40) i = x.lastIndexOf(" ", most); if (i < 1) i = most; r.push(x.slice(0, i + 1).trim()); x = x.slice(i + 1).trim(); } if (x) r.push(x); return r; });
}

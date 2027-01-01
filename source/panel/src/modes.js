// Names and small moving pictures of the strip's built-in modes. The names of MELK strips follow github.com/malpacos/elk-lights (MIT).
// The strip draws its modes itself and never reports them, so these pictures are drawn from what each name says.
const MELK = "Auto Play|Magic Forward|Magic Back|7-Color Trans|7-Color Trans Back|R-G-B Trans|R-G-B Trans Back|Y-C-P Trans|Y-C-P Trans Back|6-Color to Red|6-Color to Red Back|6-Color to Green|6-Color to Green Back|6-Color to Blue|6-Color to Blue Back|6-Color to Cyan|6-Color to Cyan Back|6-Color to Yellow|6-Color to Yellow Back|6-Color to Purple|6-Color to Purple Back|6-Color to White|6-Color to White Back|7-Color Tail|7-Color Tail Back|Red Tail|Red Tail Back|Green Tail|Green Tail Back|Blue Tail|Blue Tail Back|Yellow Tail|Yellow Tail Back|Cyan Tail|Cyan Tail Back|Purple Tail|Purple Tail Back|White Tail|White Tail Back|7-Color Water|7-Color Water Back|R-G-B Water|R-G-B Water Back|Y-C-P Water|Y-C-P Water Back|R-G Water|R-G Water Back|G-B Water|G-B Water Back|Y-B Water|Y-B Water Back|Y-C Water|Y-C Water Back|C-P Water|C-P Water Back|White Water|White Water Back|7-Color Close|7-Color Open|R-G-B Close|R-G-B Open|Y-C-P Close|Y-C-P Open|Red Close|Red Open|Green Close|Green Open|Blue Close|Blue Open|Yellow Close|Yellow Open|Cyan Close|Cyan Open|Purple Close|Purple Open|White Close|White Open|7-Color Race|7-Color Race Back|R-G-B Race|R-G-B Race Back|Y-C-P Race|Y-C-P Race Back|7-Color Wave|7-Color Wave Back|R-G-B Wave|R-G-B Wave Back|Y-C-P Wave|Y-C-P Wave Back|Red Running|Red Run Back|Green Running|Green Run Back|Blue Running|Blue Run Back|Yellow Running|Yellow Run Back|Cyan Running|Cyan Run Back|Purple Running|Purple Run Back|White Running|White Run Back|7-Color Running|7-Color Run Back|R-G-B Running|R-G-B Run Back|Y-C-P Running|Y-C-P Run Back|B-P-C-Y Running|B-P-C-Y Run Back|B-G-C-Y Running|B-G-C-Y Run Back|Red-Dot in White Running|Red-Dot in White Run Back|Green-Dot in Red Running|Green-Dot in Red Run Back|Blue-Dot in Green Running|Blue-Dot in Green Run Back|Yellow-Dot in Blue Running|Yellow-Dot in Blue Run Back|Cyan-Dot in Yellow Running|Cyan-Dot in Yellow Run Back|Purple-Dot in Cyan Running|Purple-Dot in Cyan Run Back|White-Dot in Purple Running|White-Dot in Purple Run Back|White-Dot in Red Running|White-Dot in Red Run Back|7-Color in Red Running|7-Color in Red Run Back|7-Color in Green Running|7-Color in Green Run Back|7-Color in Blue Running|7-Color in Blue Run Back|7-Color in Yellow Running|7-Color in Yellow Run Back|7-Color in Cyan Running|7-Color in Cyan Run Back|7-Color in Purple Running|7-Color in Purple Run Back|7-Color in White Running|7-Color in White Run Back|W-R-W Flow|W-R-W Flow Back|W-G-W Flow|W-G-W Flow Back|W-B-W Flow|W-B-W Flow Back|W-Y-W Flow|W-Y-W Flow Back|W-C-W Flow|W-C-W Flow Back|W-P-W Flow|W-P-W Flow Back|R-W-R Flow|R-W-R Flow Back|G-W-G Flow|G-W-G Flow Back|B-W-B Flow|B-W-B Flow Back|Y-W-Y Flow|Y-W-Y Flow Back|C-W-C Flow|C-W-C Flow Back|P-W-P Flow|P-W-P Flow Back|Green-Dot in Blue Running|Green-Dot in Blue Run Back|Green-Dot in Red Running|Green-Dot in Red Run Back|Red-Dot in Blue Running|Red-Dot in Blue Run Back|Cyan-Dot in Yellow Running|Cyan-Dot in Yellow Run Back|Yellow-Dot in Purple Running|Yellow-Dot in Purple Run Back|White-Dot in Yellow Running|White-Dot in Yellow Run Back|Yellow-Dot in White Running|Yellow-Dot in White Run Back|7-Color Flush|7-Color Flush Back|R-G-B Flush|R-G-B Flush Back|Y-C-P Flush|Y-C-P Flush Back|7-Color Flush Close|7-Color Flush Open|R-G-B Flush Close|R-G-B Flush Open|Y-C-P Flush Close|Y-C-P Flush Open|7-Color Jump|R-G-B Jump|Y-C-P Jump|7-Color Strobe|R-G-B Strobe|Y-C-P Strobe|7-Color Gradual|R-Y Gradual|R-P Gradual|G-C Gradual|G-Y Gradual|B-P Gradual|Red Marquee|Green Marquee|Blue Marquee|Yellow Marquee|Cyan Marquee|Purple Marquee|White Marquee|7-Color Energy".split("|");
const C = { r: [255, 30, 30], g: [20, 235, 70], b: [40, 70, 255], y: [255, 205, 0], c: [0, 225, 235], p: [205, 40, 255], w: [255, 250, 240] };
const WORD = { red: "r", green: "g", blue: "b", yellow: "y", cyan: "c", purple: "p", magenta: "p", white: "w" }, K = [22, 19, 28];
export const isMelk = (m) => m.length === 214 && m[3] === "Mode 3";
export const label = (m, fx) => { const i = isMelk(m) ? m.indexOf(fx) : -1; return MELK[i] || fx; };
export const GROUPS = ["Basic", "Curtain", "Trans", "Water", "Flow", "Tail", "Run", "Run back"];
export const group = (n) => (/dot in|^7-color in| run back$|running$/i.test(n) ? (/back$/i.test(n) ? "Run back" : "Run") : /flow/i.test(n) ? "Flow" : /tail/i.test(n) ? "Tail" : /water/i.test(n) ? "Water" : /trans|6-color to/i.test(n) ? "Trans" : /flush/i.test(n) ? "Basic" : /(close|open)$/i.test(n) ? "Curtain" : "Basic");

const cache = {};
export function parse(name) {
  if (cache[name]) return cache[name]; const n = name.toLowerCase(), o = { back: /back$/.test(n), bg: K }; let c, m;
  if ((m = /^(7-color|(\w+)-dot) in (\w+)/.exec(n))) { o.k = "run"; o.bg = C[WORD[m[3]]]; c = m[2] ? WORD[m[2]] : "rgbycpw".replace(WORD[m[3]], ""); }
  else if ((m = /^6-color to (\w+)/.exec(n))) { const z = WORD[m[1]]; o.k = "trans"; c = "rgbycpw".replace(z, "").split("").map((x) => x + z).join(""); }
  else if ((m = /^(\w)-(\w)-\1 flow/.exec(n))) { o.k = "flow"; o.bg = C[m[1]]; c = m[2]; }
  else if (/^((\w)-)+\w /.test(n)) c = n.split(" ")[0].replace(/-/g, "");
  else if (/3 colors/.test(n)) c = "rgb"; else { c = Object.keys(WORD).filter((w) => n.includes(w)).sort((a, b) => n.indexOf(a) - n.indexOf(b)).map((w) => WORD[w]).join("") || "rgbycpw"; }
  o.c = c.split("").map((x) => C[x]);
  if (!o.k) o.k = /auto|magic/.test(n) ? "magic" : /jump/.test(n) ? "jump" : /strobe|^flash/.test(n) ? "strobe" : /gradual|^(soft )?fade|breath/.test(n) ? (o.c.length === 1 ? "breathe" : "fade") : /marquee/.test(n) ? "marquee" : /race/.test(n) ? "race" : /wave|rainbow/.test(n) ? "wave" : /flush/.test(n) ? "flush" : /water|pulse/.test(n) ? "water" : /tail/.test(n) ? "tail" : /energy|music/.test(n) ? "energy" : /run|chase/.test(n) ? "run" : /trans/.test(n) ? "trans" : /close|open|curtain/.test(n) ? "trans" : "wave";
  o.mid = /close$/.test(n) ? 1 : /open$/.test(n) ? 2 : 0; if (o.k === "magic") o.c = "rygcbp".split("").map((x) => C[x]); return (cache[name] = o);
}
const mod = (a, n) => ((a % n) + n) % n, mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const blend = (c, x) => { const n = c.length, i = Math.floor(mod(x, n)); return mix(c[i], c[(i + 1) % n], mod(x, 1)); };
/** Color of light i of n after t seconds. */
export function pixel(o, t, i, n) {
  const c = o.c, l = c.length, x = o.back ? n - 1 - i : i;
  switch (o.k) {
    case "jump": return c[Math.floor(t * 1.2) % l];
    case "strobe": return mod(t * 2.4, 1) < 0.5 ? c[Math.floor(t * 2.4) % l] : K; // never faster than 3 a second on this screen
    case "fade": return blend(c, t * 0.7);
    case "breathe": return mix(K, c[0], 0.5 - 0.5 * Math.cos(t * 2.6));
    case "marquee": return mod(x - Math.floor(t * 6), 4) < 2 ? c[0] : K;
    case "race": { const w = Math.max(2, Math.round(n / 7)); return c[mod(Math.floor((x - Math.floor(t * 9)) / w), l)]; }
    case "wave": case "magic": return blend(c, ((i * (l > 3 ? 1 : 0.6) * 5) / n) + (o.back ? t : -t) * 1.6);
    case "water": { const u = (x / n) * 3 - t * 0.9, k = Math.pow(0.5 + 0.5 * Math.cos(u * 6.283), 1.6); return mix(K, c[mod(Math.round(u), l)], 0.08 + 0.92 * k); }
    case "flow": { const w = n * 0.75, d = Math.abs(mod(x - t * 7 + w / 2, w) - w / 2) / (n * 0.17); return mix(c[0], o.bg, Math.min(1, Math.max(0, d * 1.6 - 0.6))); }
    case "tail": { const len = n, h = t * 10, d = mod(h - x, len), q = Math.floor((h - x) / len); return mix(K, c[mod(q, l)], d < n * 0.65 ? Math.pow(1 - d / (n * 0.65), 1.8) : 0); }
    case "run": { const g = Math.max(5, Math.round(n / 3.4)), s = x - Math.floor(t * 7), d = mod(s, g); return d < (o.bg === K ? 3 : 2) ? c[mod(Math.floor(s / g), l)] : o.bg; }
    case "energy": { const h = (0.35 + 0.3 * Math.sin(t * 5.1) + 0.3 * Math.sin(t * 2.3)) * n; return x < h ? blend(c, (x / n) * (l - 1)) : K; }
    default: { // one color washes over the last
      const half = (n - 1) / 2, e = o.mid === 1 ? Math.min(i, n - 1 - i) / half : o.mid === 2 ? Math.abs(i - half) / half : x / n, p = t * 0.75, q = Math.floor(p), f = mod(p, 1) * (o.k === "flush" ? 2 : 1.25);
      if (o.k === "flush") return f <= 1 ? (e <= f ? c[q % l] : K) : e <= f - 1 ? K : c[q % l];
      return e <= f ? c[q % l] : l === 1 ? K : c[mod(q - 1, l)];
    }
  }
}
export function draw(cv, name, t, n) { const g = cv.getContext("2d"), o = parse(name), w = cv.width / n, h = cv.height; g.clearRect(0, 0, cv.width, h); for (let i = 0; i < n; i++) { const c = pixel(o, t, i, n); g.fillStyle = `rgb(${c[0] | 0},${c[1] | 0},${c[2] | 0})`; g.fillRect(i * w + 1, 0, w - 2, h); } }

/* ---------- a mode that suits an album cover ---------- */
// The built-in modes know seven colors, so the two main colors of the cover pick the closest ones.
const LONG = { r: "red", g: "green", b: "blue", y: "yellow", c: "cyan", p: "purple", w: "white" };
export function near([r, g, b]) { const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; if (x < 1 || d / x < 0.2) return "w"; const h = 60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4); return h < 24 || h >= 342 ? "r" : h < 72 ? "y" : h < 162 ? "g" : h < 200 ? "c" : h < 258 ? "b" : "p"; }
export const STYLES = ["Mix", "Calm", "Tail", "Flow", "Run"];
/** modes: what the strip knows. cols: colors of the cover, strongest first. seed: changes with the song. */
export function suit(modes, cols, style, seed) {
  const a = near(cols[0]), b = cols.slice(1).map(near).find((x) => x !== a && x !== "w") || "", melk = isMelk(modes), names = melk ? MELK : modes, A = LONG[a], low = names.map((x) => x.toLowerCase()), has = (n) => low.indexOf(n.toLowerCase()), back = seed % 2 ? " Back" : "";
  const pair = (k) => (b ? [`${a}-${b} ${k}`, `${b}-${a} ${k}`] : []), sets = {
    Calm: [...pair("gradual"), ...pair("water"), a === "w" ? "White Water" : `${A} tail${back}`],
    Tail: [`${A} tail${back}`],
    Flow: [a === "w" ? "White Water" : `${a}-w-${a} flow${back}`],
    Run: [...(b ? [`${LONG[b]}-dot in ${A} ${back ? "run back" : "running"}`, `${A}-dot in ${LONG[b]} ${back ? "run back" : "running"}`] : []), `${A} ${back ? "run back" : "running"}`],
  };
  const st = sets[style] ? style : STYLES[1 + (seed % 4)], M = a === "p" ? "magenta" : A, B = b === "p" ? "magenta" : LONG[b];
  const want = melk ? sets[st] : [...(b && st === "Calm" ? [`fade ${A} ${B}`, `fade ${B} ${A}`] : []), `breathe ${M}`, "fade 7 colors"];
  for (const n of want) { const i = has(n); if (i >= 0) return modes[i]; }
  return "";
}
export const seed = (t) => { let h = 7; for (const c of String(t)) h = (h * 31 + c.charCodeAt(0)) >>> 0; return h >>> 3; };

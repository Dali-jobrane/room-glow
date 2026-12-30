export const clamp = (v, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const mix3 = (a, b, t) => [lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t)];
export const rgba = (c, a = 1) => `rgba(${Math.round(c[0])},${Math.round(c[1])},${Math.round(c[2])},${a})`;

export function hs2rgb(h, s) {
  h = (((h % 360) + 360) % 360) / 60; s = clamp(s / 100);
  const f = (n) => { const k = (n + h) % 6; return 255 * (1 - s * Math.max(0, Math.min(k, 4 - k, 1))); };
  return [f(5), f(3), f(1)];
}
export function rgb2hsl(r, g, b) {
  r /= 255; g /= 255; b /= 255;
  const x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n, l = (x + n) / 2;
  let h = 0; const s = d ? d / (1 - Math.abs(2 * l - 1)) : 0;
  if (d) h = x === r ? ((g - b) / d) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4;
  return [(h * 60 + 360) % 360, s, l];
}
export function hsl2rgb(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = (n) => { const k = (n + h / 30) % 12; return 255 * (l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1))); };
  return [f(0), f(8), f(4)];
}
// A lamp-like ramp. True white-balance maths makes every white look alike on a screen.
const KR = [[2500, [255, 158, 74]], [3000, [255, 180, 107]], [4000, [255, 210, 160]], [5000, [255, 232, 206]], [6000, [236, 239, 255]], [6500, [212, 226, 255]]];
export function k2rgb(k) {
  if (k <= KR[0][0]) return KR[0][1];
  for (let i = 1; i < KR.length; i++) if (k <= KR[i][0]) return mix3(KR[i - 1][1], KR[i][1], (k - KR[i - 1][0]) / (KR[i][0] - KR[i - 1][0]));
  return KR[KR.length - 1][1];
}
export const pad2 = (n) => String(n).padStart(2, "0");
export const mmss = (s) => { s = Math.max(0, Math.floor(s)); return `${Math.floor(s / 60)}:${pad2(s % 60)}`; };
export const hhmm = (d) => `${pad2(d.getHours())}:${pad2(d.getMinutes())}`;
export function txt(el, s) { if (el && el.textContent !== s) el.textContent = s; }
export function cls(el, k, on) { if (el && el.classList.contains(k) !== !!on) el.classList.toggle(k, !!on); }

// Pick the colours of a cover. Returns three readable colours and whether the art is close to grey.
export function palette(img) {
  const n = 28, cv = document.createElement("canvas"); cv.width = cv.height = n;
  const x = cv.getContext("2d", { willReadFrequently: true }); x.drawImage(img, 0, 0, n, n);
  const d = x.getImageData(0, 0, n, n).data, bins = Array.from({ length: 18 }, () => [0, 0, 0, 0]);
  let lum = 0;
  for (let i = 0; i < d.length; i += 4) {
    const [h, s, l] = rgb2hsl(d[i], d[i + 1], d[i + 2]); lum += l;
    const w = s * (1 - Math.abs(2 * l - 1)) * (l > 0.08 ? 1 : 0.1); if (w < 0.02) continue;
    const b = bins[Math.floor(h / 20) % 18]; b[0] += w; b[1] += d[i] * w; b[2] += d[i + 1] * w; b[3] += d[i + 2] * w;
  }
  lum /= n * n;
  const order = bins.map((b, i) => [b[0], i]).sort((a, b) => b[0] - a[0]);
  if (order[0][0] < 8) { const g = 90 + lum * 120; return { c: [[g, g * 0.95, g * 0.9], [g * 0.6, g * 0.6, g * 0.68], [70, 68, 82]], grey: true }; }
  const col = (i) => { const b = bins[i]; const [h, s, l] = rgb2hsl(b[1] / b[0], b[2] / b[0], b[3] / b[0]); return hsl2rgb(h, clamp(s * 1.25, 0.4, 0.95), clamp(l, 0.42, 0.62)); };
  const far = (i, j) => { const q = Math.abs(i - j); return Math.min(q, 18 - q) >= 2; };
  const a = order[0][1], b = (order.find((o) => o[0] > 1.5 && far(o[1], a)) || order[0])[1], c = (order.find((o) => o[0] > 0.8 && far(o[1], a) && far(o[1], b)) || [0, a])[1];
  return { c: [col(a), col(b), col(c)], grey: false };
}

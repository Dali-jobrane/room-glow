// The living room behind the controls: lamp light, moving air, sound and weather, all driven by real device state.
import { clamp, lerp, mix3, rgba } from "./util.js";

const VS = "attribute vec2 a;varying vec2 v;void main(){v=a*.5+.5;v.y=1.-v.y;gl_Position=vec4(a,0.,1.);}";
const FS = `#ifdef GL_FRAGMENT_PRECISION_HIGH
precision highp float;
#else
precision mediump float;
#endif
varying vec2 v;uniform vec2 R;uniform sampler2D N;uniform vec4 O,O2,aP,mP,r0,r1,r2;
uniform vec3 sA,sB,lC,aC,m1,m2,m3,tC,lP,tP;uniform vec2 q1,q2,q3;uniform float dim;
void rip(inout vec2 d,inout float s,vec4 r,vec2 p){if(r.w<.004)return;vec2 q=p-r.xy;float l=length(q)+.001,e=(l-r.z)*8.,w=exp(-e*e)*r.w;d+=q/l*w*.05;s+=w;}
void main(){
 vec2 p=v*R,d=vec2(0.);float s=0.;
 rip(d,s,r0,p);rip(d,s,r1,p);rip(d,s,r2,p);p+=d;
 vec4 A=texture2D(N,p*.21+O.xy);vec4 B=texture2D(N,p*.34+O.zw+A.a*.16);
 float f=A.r*.6+B.r*.4;
 vec3 c=vec3(.040,.035,.050);
 vec2 g=p-vec2(-.05,1.1);float e=exp(-dot(g,g)*1.25);
 c+=mix(sB,sA,clamp((1.-v.y)*1.6-f*.4,0.,1.))*e*(.30+f*1.1);
 g=p-lP.xy;float L=dot(g,g);
 c+=lC*lP.z*(exp(-L*1.9)*.42+exp(-L*9.)*.20)*(.38+f);
 g=p-aP.xy;float r=length(g);float gx=sign(g.x)*max(abs(g.x)-aP.w,0.);
 float an=atan(gx,max(g.y,0.)+.12);
 float cone=smoothstep(1.2,.2,abs(an))*smoothstep(-.02,.10,g.y);
 float st=texture2D(N,vec2(an*.62+g.x*.55+B.r*.07,r*.22-O2.x)).g;
 float s2=texture2D(N,vec2(an*1.35-g.x*1.1+A.r*.05,r*.34-O2.y)).g;
 c+=aC*aP.z*cone*exp(-r*1.75)*(smoothstep(.40,.95,st)*.55+smoothstep(.38,.95,s2)*.55+.05);
 vec2 k=p-q1;c+=m1*exp(-dot(k,k)*(7.5-mP.w*2.5))*mP.z*(.26+f*.62);
 k=p-q2;c+=m2*exp(-dot(k,k)*(9.-mP.w*2.))*mP.z*(.26+f*.55);
 k=p-q3;c+=m3*exp(-dot(k,k)*6.5)*mP.z*(.2+f*.46);
 k=p-tP.xy;c+=tC*tP.z*exp(-dot(k,k)*11.)*(.5+B.r*.6);
 c+=lC*s*.10*(.35+lP.z);
 c=1.-exp(-c*1.42);c*=dim;
 c+=(texture2D(N,v*vec2(7.3,5.1)+O.zx).b-.5)*.014;
 gl_FragColor=vec4(c,1.);}`;

const NS = 128;
function makeNoise() {
  const lat = (per, seed) => { const a = new Float32Array(per * per); let s = seed; for (let i = 0; i < a.length; i++) { s = (s * 16807) % 2147483647; a[i] = s / 2147483647; } return a; };
  const smooth = (t) => t * t * (3 - 2 * t);
  const layer = (per, seed) => { const g = lat(per, seed); return (x, y) => { const u = (x / NS) * per, w = (y / NS) * per, i = Math.floor(u), j = Math.floor(w), a = smooth(u - i), b = smooth(w - j), G = (p, q) => g[((q + per) % per) * per + ((p + per) % per)]; return lerp(lerp(G(i, j), G(i + 1, j), a), lerp(G(i, j + 1), G(i + 1, j + 1), a), b); }; };
  const L = [layer(6, 11), layer(12, 23), layer(24, 37), layer(16, 53), layer(32, 71), layer(8, 97)];
  const px = new Uint8Array(NS * NS * 4), f = new Float32Array(NS * NS);
  for (let y = 0; y < NS; y++) for (let x = 0; x < NS; x++) {
    const i = y * NS + x, a = L[0](x, y) * 0.58 + L[1](x, y) * 0.28 + L[2](x, y) * 0.14, b = L[3](x, y) * 0.65 + L[4](x, y) * 0.35;
    f[i] = a; px[i * 4] = clamp((a - 0.5) * 1.7 + 0.5) * 255; px[i * 4 + 1] = clamp((b - 0.5) * 1.5 + 0.5) * 255; px[i * 4 + 2] = Math.random() * 255; px[i * 4 + 3] = L[5](x, y) * 255;
  }
  return { px, f };
}

const LEVELS = [
  { gl: 150, fps: 2, dust: 0, air: 0, tail: 0 }, { gl: 170, fps: 15, dust: 14, air: 16, tail: 3 },
  { gl: 260, fps: 24, dust: 30, air: 34, tail: 6 }, { gl: 400, fps: 30, dust: 52, air: 62, tail: 9 },
];

export class Room {
  constructor(gl, fx, onFail) {
    this.c = gl; this.f = fx; this.x = fx.getContext("2d"); this.fail = onFail;
    this.noise = makeNoise(); this.time = Math.random() * 60;
    this.now = { lC: [255, 180, 107], lA: 0, lP: [0.5, 0.1], aC: [120, 196, 255], aA: 0, aP: [0.6, 0.6], aW: 0.1, m: [[90, 70, 120], [60, 60, 100], [40, 40, 60]], mA: 0, mP: [0.8, 0.3], tA: 0, tP: [0.5, 0.9], sA: [20, 26, 52], sB: [30, 40, 84], dim: 0 };
    this.to = JSON.parse(JSON.stringify(this.now)); this.to.dim = 1;
    this.rip = [[0, 0, 0, 0], [0, 0, 0, 0], [0, 0, 0, 0]]; this.ri = 0; this.beams = [];
    this.wx = { kind: "", stars: 0 }; this.w = 1; this.h = 1;
    this.setLevel(3); this.initGL();
    gl.addEventListener("webglcontextlost", (e) => { e.preventDefault(); this.g = null; });
    gl.addEventListener("webglcontextrestored", () => this.initGL());
  }
  setLevel(n) {
    this.level = n; const L = (this.L = LEVELS[n]);
    this.dust = Array.from({ length: L.dust }, () => ({ x: Math.random(), y: Math.random(), vx: 0, vy: 0, r: 0.7 + Math.random() * 1.5, p: Math.random() * 6.3 }));
    this.air = Array.from({ length: L.air }, () => ({ a: 9, l: 0, t: [] }));
    this.star = Array.from({ length: 46 }, (_, i) => ({ x: ((i * 0.618034) % 1) * 0.62, y: ((i * 0.754877) % 1) * 0.8, r: 0.6 + ((i * 0.37) % 1) * 1.1, p: i * 1.7 }));
    this.drop = Array.from({ length: n ? 22 + n * 14 : 0 }, () => ({ x: Math.random(), y: Math.random(), v: 0.75 + Math.random() * 0.5 }));
    this.size(this.w, this.h);
  }
  setLite() { this.lite = true; this.level = 1; this.L = { gl: 200, fps: 12, dust: 0, air: 0, tail: 0 }; this.dust = []; this.air = []; this.drop = []; this.size(this.w, this.h); }
  // How often the background needs drawing: often while light or air is changing, slowly while air or music moves, not at all when still.
  rate(view, resting) {
    if (this.beams.length) return 20; const n = this.now, o = this.to, far = (a, b, k) => Math.abs(a - b) > k, col = (a, b) => far(a[0], b[0], 3) || far(a[1], b[1], 3) || far(a[2], b[2], 3), pos = (a, b) => far(a[0], b[0], 0.006) || far(a[1], b[1], 0.006);
    if (["lA", "aA", "mA", "tA", "dim", "aW"].some((k) => far(n[k], o[k], 0.012)) || ["lC", "aC", "sA", "sB"].some((k) => col(n[k], o[k])) || ["lP", "aP", "mP", "tP"].some((k) => pos(n[k], o[k])) || n.m.some((m, i) => col(m, o.m[i]))) return 20;
    if (resting) return 1; if (o.aA > 0.3) return view === "climate" ? 14 : 9; return o.mA > 0.6 ? 6 : 0;
  }
  size(w, h) {
    this.w = Math.max(1, w); this.h = Math.max(1, h); const L = this.L, s = Math.min(1, L.gl / Math.max(w, h));
    const W = Math.max(8, Math.round(w * s)), H = Math.max(8, Math.round(h * s));
    if (this.c.width !== W || this.c.height !== H) { this.c.width = W; this.c.height = H; }
    this.k = this.lite ? 0.5 : this.level > 2 ? 1 : 0.75; const FW = Math.round(w * this.k), FH = Math.round(h * this.k);
    if (this.f.width !== FW || this.f.height !== FH) { this.f.width = FW; this.f.height = FH; }
  }
  initGL() {
    let g = null; const o = { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: "low-power" };
    try { g = this.c.getContext("webgl", o) || this.c.getContext("experimental-webgl", o); } catch (e) { g = null; }
    this.g = null; if (!g) { this.fail && this.fail(); return; }
    const sh = (t, s) => { const q = g.createShader(t); g.shaderSource(q, s); g.compileShader(q); return q; };
    const pr = g.createProgram(); g.attachShader(pr, sh(g.VERTEX_SHADER, VS)); g.attachShader(pr, sh(g.FRAGMENT_SHADER, FS)); g.linkProgram(pr);
    if (!g.getProgramParameter(pr, g.LINK_STATUS)) { this.err = g.getProgramInfoLog(pr); this.fail && this.fail(); return; }
    g.useProgram(pr); const b = g.createBuffer(); g.bindBuffer(g.ARRAY_BUFFER, b); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW);
    const a = g.getAttribLocation(pr, "a"); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    const t = g.createTexture(); g.bindTexture(g.TEXTURE_2D, t); g.texImage2D(g.TEXTURE_2D, 0, g.RGBA, NS, NS, 0, g.RGBA, g.UNSIGNED_BYTE, this.noise.px);
    for (const [k, v] of [[g.TEXTURE_WRAP_S, g.REPEAT], [g.TEXTURE_WRAP_T, g.REPEAT], [g.TEXTURE_MIN_FILTER, g.LINEAR], [g.TEXTURE_MAG_FILTER, g.LINEAR]]) g.texParameteri(g.TEXTURE_2D, k, v);
    this.u = {}; "R O O2 aP mP r0 r1 r2 sA sB lC aC m1 m2 m3 tC lP tP q1 q2 q3 dim".split(" ").forEach((n) => (this.u[n] = g.getUniformLocation(pr, n)));
    this.g = g;
  }
  nz(x, y) {
    const f = this.noise.f, u = x - Math.floor(x), w = y - Math.floor(y), a = u * NS, b = w * NS, i = a | 0, j = b | 0, s = a - i, t = b - j, i1 = (i + 1) % NS, j1 = (j + 1) % NS;
    return lerp(lerp(f[j * NS + i], f[j * NS + i1], s), lerp(f[j1 * NS + i], f[j1 * NS + i1], s), t);
  }
  // A touch: light ripples outward and pushes the dust away.
  touch(x, y, s = 1) { if (this.lite) return; this.rip[this.ri] = [x, y, 0.01, s]; this.ri = (this.ri + 1) % 3; this.stir(x, y, 0, 0, 1.3 * s); }
  stir(x, y, dx, dy, burst = 0) {
    const R = 0.2 * this.h;
    for (const d of this.dust) { const ax = (d.x - x) * this.w, ay = (d.y - y) * this.h, l = Math.hypot(ax, ay) || 1; if (l > R) continue; const k = 1 - l / R; d.vx += dx * k * 6 + (ax / l) * k * burst * 90; d.vy += dy * k * 6 + (ay / l) * k * burst * 90; }
  }
  beam(from, to, done) { this.beams.push({ a: from, b: to, t: 0, done }); if (!this.L.air && !this.lite) { this.beams.pop(); done && done(); } }
  frame(dt) {
    this.time += dt; const n = this.now, o = this.to, e = 1 - Math.exp(-dt * 3.2), q = 1 - Math.exp(-dt * 7), slow = 1 - Math.exp(-dt * 1.6);
    n.lC = mix3(n.lC, o.lC, q); n.lA = lerp(n.lA, o.lA, q); n.aC = mix3(n.aC, o.aC, e); n.aA = lerp(n.aA, o.aA, o.aA > n.aA ? slow : e);
    for (const k of ["lP", "aP", "mP", "tP"]) { n[k][0] = lerp(n[k][0], o[k][0], e); n[k][1] = lerp(n[k][1], o[k][1], e); }
    n.aW = lerp(n.aW, o.aW, e); n.mA = lerp(n.mA, o.mA, e); n.tA = lerp(n.tA, o.tA, e); n.dim = lerp(n.dim, o.dim, e);
    for (let i = 0; i < 3; i++) n.m[i] = mix3(n.m[i], o.m[i], slow); n.sA = mix3(n.sA, o.sA, slow); n.sB = mix3(n.sB, o.sB, slow);
    for (const r of this.rip) if (r[3] > 0.004) { r[2] += dt * 0.75; r[3] *= Math.exp(-dt * 2.4); }
    if (this.g) this.paintGL(); this.paintFX(dt);
  }
  paintGL() {
    const g = this.g, u = this.u, n = this.now, t = this.time, A = this.w / this.h, c = (l, v, s = 1) => g.uniform3f(l, (v[0] / 255) * s, (v[1] / 255) * s, (v[2] / 255) * s);
    g.viewport(0, 0, this.c.width, this.c.height); g.uniform2f(u.R, A, 1);
    g.uniform4f(u.O, (t * 0.0061) % 1, (t * 0.0043) % 1, (-t * 0.0052) % 1, (t * 0.0037) % 1);
    g.uniform4f(u.O2, (t * 0.115) % 1, (t * 0.19) % 1, 0, 0);
    c(u.sA, n.sA); c(u.sB, n.sB); c(u.lC, n.lC); c(u.aC, n.aC); c(u.m1, n.m[0]); c(u.m2, n.m[1]); c(u.m3, n.m[2]);
    const fl = 0.75 + 0.25 * Math.sin(t * 3.1 + Math.sin(t * 1.7) * 2) * (0.6 + 0.4 * Math.sin(t * 7.3)); c(u.tC, [110 + 40 * Math.sin(t * 0.9), 150 + 30 * Math.sin(t * 1.3 + 1), 235], fl);
    g.uniform3f(u.lP, n.lP[0] * A, n.lP[1], n.lA); g.uniform4f(u.aP, n.aP[0] * A, n.aP[1], n.aA, n.aW * A);
    const beat = 0.5 + 0.5 * Math.sin(t * 5.2) * (0.65 + 0.35 * Math.sin(t * 1.31)), R = 0.17 + beat * 0.02; g.uniform4f(u.mP, n.mP[0] * A, n.mP[1], n.mA, beat * n.mA);
    [u.q1, u.q2, u.q3].forEach((l, i) => g.uniform2f(l, n.mP[0] * A + Math.cos(t * 0.33 + i * 2.1) * R * 1.35, n.mP[1] + Math.sin(t * 0.41 + i * 2.1) * R));
    g.uniform3f(u.tP, n.tP[0] * A, n.tP[1], n.tA); [u.r0, u.r1, u.r2].forEach((l, i) => { const r = this.rip[i]; g.uniform4f(l, r[0] * A, r[1], r[2], r[3]); });
    g.uniform1f(u.dim, n.dim); g.drawArrays(g.TRIANGLES, 0, 3);
  }
  paintFX(dt) {
    if (this.lite) { const key = [this.f.width, this.f.height, this.wx.stars, (this.now.dim * 6) | 0].join(); if (!this.beams.length && key === this.fxKey) return; this.fxKey = this.beams.length ? "" : key; } const x = this.x, W = this.w, H = this.h, n = this.now, t = this.time, S = H / 744, L = this.L; if (!x) return;
    x.setTransform(this.k, 0, 0, this.k, 0, 0); x.clearRect(0, 0, W, H); if (!this.level && !this.wx.stars) return;
    const D = n.dim;
    if (this.wx.stars > 0.01) for (const s of this.star) { const a = this.wx.stars * D * (0.35 + 0.3 * Math.sin(t * 0.8 + s.p)) * (1 - s.x / 0.7); if (a > 0.02) { x.fillStyle = `rgba(226,232,255,${a.toFixed(3)})`; x.beginPath(); x.arc(s.x * W, s.y * H, s.r * S, 0, 6.3); x.fill(); } }
    if (this.wx.kind === "rain" || this.wx.kind === "storm") {
      x.lineWidth = 1.1 * S; for (const d of this.drop) { d.y += d.v * dt * 1.25; d.x -= dt * 0.03; if (d.y > 1.05) { d.y = -0.06; d.x = Math.random(); } const a = 0.2 * D * (1 - d.x * 0.9); x.strokeStyle = `rgba(190,210,240,${a.toFixed(3)})`; x.beginPath(); x.moveTo(d.x * W, d.y * H); x.lineTo(d.x * W + 3 * S, d.y * H - 26 * S * d.v); x.stroke(); }
      if (this.wx.kind === "storm" && Math.random() < dt * 0.06) this.touch(0.12, 0.1, 1.6);
    } else if (this.wx.kind === "snow") for (const d of this.drop) { d.y += d.v * dt * 0.09; d.x += Math.sin(t * 0.7 + d.v * 9) * dt * 0.012; if (d.y > 1.03) { d.y = -0.03; d.x = Math.random(); } x.fillStyle = `rgba(240,244,255,${(0.42 * D * (1 - d.x * 0.8)).toFixed(3)})`; x.beginPath(); x.arc(d.x * W, d.y * H, (1 + d.v * 1.5) * S, 0, 6.3); x.fill(); }
    // Dust is only visible where the lamp lights it, and the air conditioner carries it.
    const lx = n.lP[0] * W, ly = n.lP[1] * H, ax = n.aP[0] * W, ay = n.aP[1] * H, aw = n.aW * W, R2 = 2 * (0.42 * H) ** 2, dc = mix3(n.lC, [255, 250, 242], 0.45);
    for (const d of this.dust) {
      const px = d.x * W, py = d.y * H, k = this.nz(d.x * 0.7 + t * 0.006, d.y * 0.7) - 0.5, m = this.nz(d.y * 0.7 - t * 0.005, d.x * 0.7 + 0.4) - 0.5;
      d.vx += (k * 60 * S - d.vx) * dt * 0.9; d.vy += ((m * 46 - 3) * S - d.vy) * dt * 0.9;
      if (n.aA > 0.05) { const gx = px - ax, gy = py - ay; if (gy > -10 && Math.abs(gx) < aw + gy * 0.9) { const p = n.aA * Math.exp(-gy / (0.5 * H)); d.vy += p * 330 * S * dt; d.vx += p * (gx / (aw + 40)) * 190 * S * dt; } }
      d.x += (d.vx * dt) / W; d.y += (d.vy * dt) / H; if (d.x < -0.02) d.x = 1.02; if (d.x > 1.02) d.x = -0.02; if (d.y < -0.02) d.y = 1.02; if (d.y > 1.02) d.y = -0.02;
      const lit = n.lA * Math.exp(-((px - lx) ** 2 + (py - ly) ** 2) / R2), a = (0.03 + 0.62 * lit) * (0.62 + 0.38 * Math.sin(t * 1.1 + d.p)) * D; if (a < 0.02) continue;
      x.fillStyle = rgba(dc, a.toFixed(3)); x.beginPath(); x.arc(px, py, d.r * S * 1.15, 0, 6.3); x.fill();
    }
    if (L.air) {
      const warm = n.aC[0] > n.aC[2], col = mix3(n.aC, [255, 255, 255], 0.28); x.lineCap = "round"; x.lineJoin = "round";
      for (const p of this.air) {
        p.a += dt; if (p.a > p.l) { if (Math.random() > n.aA * 1.1 || n.aA < 0.06) { p.a = 9; p.l = 0; p.t.length = 0; continue; } const s = Math.random() * 2 - 1; p.x = ax + s * aw; p.y = ay; p.vx = s * 46 * S; p.vy = (120 + Math.random() * 130) * S; p.a = 0; p.l = 1.5 + Math.random() * 1.9; p.s = s; p.w = 1 + Math.random() * 1.7; p.t = []; }
        const c = this.nz(p.x * 0.0011 / S + p.s * 0.2, p.y * 0.0011 / S - t * 0.05) - 0.5, g = p.a / p.l;
        p.vx += (c * 620 + p.s * 96) * S * dt; p.vy += (warm ? -(g * 150) : 26) * S * dt; p.vx *= 1 - dt * 0.7; p.vy *= 1 - dt * 0.42; p.x += p.vx * dt; p.y += p.vy * dt;
        p.t.push(p.x, p.y); if (p.t.length > L.tail * 2) p.t.splice(0, p.t.length - L.tail * 2); if (p.t.length < 4) continue;
        const a = Math.sin(Math.PI * clamp(g, 0.02, 1)) * 0.5 * n.aA * D; if (a < 0.015) continue;
        for (let h = 0; h < 2; h++) { const st = h ? Math.floor(p.t.length / 4) * 2 : 0; x.strokeStyle = rgba(col, (a * (h ? 0.75 : 0.4)).toFixed(3)); x.lineWidth = p.w * S * (h ? 1.2 : 0.8); x.beginPath(); x.moveTo(p.t[st], p.t[st + 1]); for (let i = st + 2; i < p.t.length; i += 2) x.lineTo(p.t[i], p.t[i + 1]); x.stroke(); }
      }
    }
    // Infrared pulse from the remote to the unit.
    for (let i = this.beams.length - 1; i >= 0; i--) {
      const b = this.beams[i]; b.t += dt / 0.42; const an = Math.atan2(b.b[1] - b.a[1], b.b[0] - b.a[0]);
      for (let j = 0; j < 4; j++) { const u = b.t * 1.25 - j * 0.11; if (u < 0 || u > 1) continue; const cx = lerp(b.a[0], b.b[0], u) * W, cy = lerp(b.a[1], b.b[1], u) * H, r = (18 + 60 * u) * S; x.strokeStyle = `rgba(255,128,104,${(0.85 * (1 - u) * (1 - j * 0.18)).toFixed(3)})`; x.lineWidth = 3 * S; x.beginPath(); x.arc(cx, cy, r, an - 0.62, an + 0.62); x.stroke(); }
      if (b.t >= 1) { this.beams.splice(i, 1); b.done && b.done(); }
    }
  }
}

// What the sky outside looks like for a given sun height and weather.
export function skyColors(el, kind) {
  const S = [[-14, [12, 17, 42], [24, 33, 74]], [-6, [34, 27, 72], [92, 50, 104]], [-1, [74, 48, 96], [214, 104, 66]], [5, [82, 86, 128], [226, 158, 104]], [14, [40, 92, 156], [104, 160, 212]], [90, [36, 100, 176], [96, 170, 230]]];
  let i = 1; while (i < S.length - 1 && el > S[i][0]) i++; const t = clamp((el - S[i - 1][0]) / (S[i][0] - S[i - 1][0])); let a = mix3(S[i - 1][1], S[i][1], t), b = mix3(S[i - 1][2], S[i][2], t);
  const g = (c, k, m) => { const l = (c[0] + c[1] + c[2]) / 3; return mix3(c, [l * 0.92, l * 0.98, l * 1.12], k).map((v) => v * m); };
  if (kind === "cloud" || kind === "fog" || kind === "wind") { a = g(a, 0.5, 0.9); b = g(b, 0.5, 0.85); } if (kind === "rain" || kind === "storm" || kind === "snow") { a = g(a, 0.65, 0.8); b = g(b, 0.65, 0.75); }
  return [a, b];
}

// A tank of light that sloshes when you move it.
export class Liquid {
  constructor(host) {
    this.el = host; host.insertAdjacentHTML("afterbegin", '<svg class="liq" viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path class="l2"/><path class="l1"/></svg>');
    this.p = host.querySelectorAll(".liq path"); this.l = 0; this.v = 0; this.to = 0; this.a = 0.2; this.ph = Math.random() * 6; this.last = -1;
  }
  set(v, jump) { this.to = clamp(v); if (jump) { this.l = this.to; this.v = 0; } }
  kick(k) { this.a = Math.min(1.4, this.a + k); }
  moving() { return Math.abs(this.to - this.l) > 0.0015 || Math.abs(this.v) > 0.004 || this.a > 0.185 || this.last < 0; }
  step(dt, still) {
    if (still) { this.l = lerp(this.l, this.to, 1 - Math.exp(-dt * 12)); this.a = 0; } else { this.v += ((this.to - this.l) * 120 - this.v * 13) * dt; this.l += this.v * dt; this.a += (0.16 - this.a) * dt * 1.4 + Math.abs(this.v) * dt * 1.6; this.a = Math.min(1.4, this.a); this.ph += dt * (1.5 + this.a * 4.5); }
    const moving = Math.abs(this.l - this.last) > 0.0008; if (still && !moving) return; this.last = this.l;
    const l = clamp(this.l, 0, 1), h = this.el.clientHeight || 300, amp = l < 0.004 || l > 0.996 ? 0 : ((3 + 13 * this.a) / h) * 100, y = (1 - l) * 100;
    const wave = (o, k, m) => { let d = `M0,101L0,${(y + Math.sin(this.ph * k + o) * amp * m).toFixed(2)}`; for (let i = 1; i <= 14; i++) { const x = (i / 14) * 100; d += `L${x.toFixed(1)},${(y + (Math.sin(this.ph * k + o + i * 0.52) * 0.7 + Math.sin(this.ph * 1.7 - i * 0.33 + o) * 0.3) * amp * m).toFixed(2)}`; } return d + "L100,101Z"; };
    this.p[1].setAttribute("d", l < 0.003 ? "" : wave(0, 1, 1)); this.p[0].setAttribute("d", l < 0.003 ? "" : wave(2.1, -0.8, 1.7));
    if (moving) this.el.style.setProperty("--lv", (l * 100).toFixed(2) + "%");
  }
}

import css from "./style.css";
import fonts from "./fonts.css";
import { clamp, lerp, hs2rgb, k2rgb, mix3, rgba, hhmm, mmss, pad2, txt, cls, palette } from "./util.js";
import { I, SKY, segs, setSegs } from "./icons.js";
import { Room, Liquid, skyColors } from "./room.js";
import { KEY, BAT, merge, check, install, ensureDash, ensureBattery, app } from "./settings.js";
import "./studio.js";
import { isMelk, label, GROUPS, group, draw, suit, seed, STYLES } from "./modes.js";

const VERSION = "2.8.0";
// The Bluetooth strip: name, color, what the button shows
const STRIP = [["Red", [255, 0, 0]], ["Orange", [255, 70, 0]], ["Yellow", [255, 170, 0]], ["Green", [0, 255, 0]], ["Cyan", [0, 255, 200]], ["Blue", [0, 0, 255]], ["Purple", [130, 0, 255]], ["Pink", [255, 0, 110]], ["Warm", [255, 120, 30]], ["White", [255, 255, 255]]];
// name, LCD label, icon, colour of the moving air
const ACM = { cool: ["Cool", "COOL", "flake", [120, 196, 255]], heat: ["Heat", "HEAT", "sun", [255, 158, 92]], dry: ["Dry", "DRY", "drop", [126, 224, 208]], fan_only: ["Fan", "FAN", "fanb", [214, 226, 236]], auto: ["Auto", "AUTO", "auto", [176, 190, 255]] };
const ACF = { auto: "Auto", low: "Low", medium: "Medium", high: "High" };
const EASE = "cubic-bezier(.2,.75,.25,1)";
const APPS = { "com.mitv.livetv": "Live TV", "com.electrosat.launcher": "Electro-Sat", "com.google.android.youtube.tv": "YouTube", "com.netflix.ninja": "Netflix", "com.amazon.amazonvideo.livingroom": "Prime Video", "com.disney.disneyplus": "Disney+", "com.spotify.tv.android": "Spotify", "com.google.android.apps.tv.launcherx": "Home screen", "com.google.android.apps.tv.dreamx": "Screensaver" };
const LAUNCH = [["YouTube", "https://www.youtube.com"], ["Netflix", "netflix://"], ["Prime Video", "https://app.primevideo.com"], ["Disney+", "https://www.disneyplus.com"]];
const PRESETS = [["Candle", { k: 2500, b: 14 }, "#ffb873", "#e0702a"], ["Warm", { k: 2800, b: 55 }, "#ffd3a1", "#f0994e"], ["Reading", { k: 4000, b: 100 }, "#ffeedb", "#e8b98a"], ["Daylight", { k: 6500, b: 100 }, "#eef5ff", "#8fb4e6"], ["Sunset", { hs: [14, 88], b: 55 }, "#ff9a78", "#d8364f"], ["Ocean", { hs: [205, 82], b: 50 }, "#7ad0ff", "#1c5fd0"], ["Forest", { hs: [138, 66], b: 42 }, "#8cf0ae", "#1f8f5a"], ["Violet", { hs: [276, 72], b: 42 }, "#cfa0ff", "#6a2fd6"]];
const ASKS = [["Shuffle my likes", "shuffle my liked songs on Spotify"], ["Chill", "play chill music on Spotify"], ["Focus", "play focus music on Spotify"], ["Party", "play party hits on Spotify"], ["Sleep", "play sleep music on Spotify"]];
const hex2hs = (h) => { const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.substr(i, 2), 16)), x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n; return [d ? Math.round(60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4)) % 360 : 0, x ? Math.round((d / x) * 100) : 0]; };
const esc = (t) => String(t == null ? "" : t).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);
const NAV = (to) => { history.pushState(null, "", to); window.dispatchEvent(new CustomEvent("location-changed", { detail: { replace: false } })); };
const store = { get: (k) => { try { return localStorage.getItem("room-glow-" + k); } catch (e) { return null; } }, set: (k, v) => { try { localStorage.setItem("room-glow-" + k, v); } catch (e) { /* private mode */ } } };
const eq = '<span class="eq"><i></i><i></i><i></i><i></i></span>';
const unit = (c) => `<div class="unit ${c}"><div class="u-lit"><div class="u-body"><div class="u-vent"></div><div class="u-line"></div></div><div class="u-slot"></div><div class="u-glow"></div><div class="u-flap"></div></div><div class="u-disp">${segs()}</div><div class="u-led"></div></div>`;
const layers = `<div class="lay"><div><h3>Lamp</h3><div class="s ls"></div></div><div class="pct"></div></div>`;
const tank = (c) => `<div class="tank ${c}" role="slider" tabindex="0" aria-label="Lamp brightness" aria-valuemin="0" aria-valuemax="100">${layers}${layers.replace('"lay"', '"lay dk" aria-hidden="true"')}`;
const back = `<button class="bk">${I("left")}Home</button>`;

const HTML = `<div class="room"><div class="sky"><canvas class="gl"></canvas><canvas class="fx"></canvas></div><div class="board">
<section class="v home on"><div class="left"><div class="time" role="timer"><b></b><b></b><i>:</i><b></b><b></b></div><div class="date"></div><div class="now"><span class="wi"></span><span class="wt"></span><span class="alarm"></span><span class="bat"></span></div>
 <div class="ribbon"></div><div class="days"></div><div class="moods"></div>
 <div class="foot"><button class="night">${I("moon")}<span>Good night</span><small>Hold</small></button><button class="fs" aria-label="Full screen">${I("expand")}</button><button class="fs gear" aria-label="Settings">${I("sliders")}</button></div></div>
 <div class="grid">${tank("t lamp")}<button class="rd more" aria-label="Lamp colors">${I("palette")}</button></div>
  <div class="t music" data-go="player"><div class="cov"><img alt=""><img alt=""></div><div class="shade"></div><div class="vinyl"><div class="lab"></div><div class="sheen"></div></div><div class="mhead">${eq}<span>Echo Spot</span><button class="rd" data-go="player" aria-label="Open player">${I("disc")}</button></div>
   <div class="mbody"><div class="mt" dir="auto"></div><div class="ma" dir="auto"></div><div class="prog"><i></i></div><div class="mc"><button class="rd trk" data-m="media_previous_track" aria-label="Previous song">${I("prev")}</button><button class="rd pp trk" aria-label="Play or pause">${I("play")}</button><button class="rd trk" data-m="media_next_track" aria-label="Next song">${I("next")}</button><button class="go">${I("play")}<span><u>Play </u>Spotify</span></button></div></div></div>
  <div class="t air" data-go="climate">${unit("mini")}<div class="st s"></div><div class="acr"><button class="pw acp" aria-label="Air conditioner power">${I("power")}</button><button class="rd" data-step="-1" aria-label="Cooler">${I("minus")}</button><div class="tmp"></div><button class="rd" data-step="1" aria-label="Warmer">${I("plus")}</button></div></div>
  <div class="t tvt" data-go="tvv"><div class="scr"></div><div class="tx"><h3>TV</h3><div class="s tva"></div></div><button class="rd tvp" aria-label="TV power">${I("power")}</button></div>
  <div class="t rgb" role="button" tabindex="0" aria-label="RGB light"><div class="rw"><span class="h3">RGB light</span><span class="s">On / off</span></div><div class="ledw"><div class="led"><i></i></div><button class="rd rgo" aria-label="RGB light colors">${I("palette")}</button></div></div>
  <div class="t sm cmp"><div class="tx"><h3></h3><div class="s">Alexa</div></div><button class="rd" data-pc="on" aria-label="Turn the computer on">${I("power")}</button><button class="rd off" data-pc="off" aria-label="Shut the computer down">${I("moon")}</button></div></div></section>

<section class="v player">${back}<div class="deck up"><div class="vinyl"><div class="lab"><img alt=""></div><div class="sheen"></div></div><div class="sleeve">${I("play")}<img alt=""><img alt=""></div></div>
 <div class="pi"><div class="src up">${eq}<span class="from"></span></div><div class="pt up" style="--i:1" dir="auto"></div><div class="pa up" style="--i:1" dir="auto"></div><div class="prog up" style="--i:2"><i></i></div><div class="tm"><span></span><span></span></div>
 <div class="pc up" style="--i:3"><button class="rd" data-m="media_previous_track" aria-label="Previous song">${I("prev")}</button><button class="rd pp" aria-label="Play or pause">${I("play")}</button><button class="rd" data-m="media_next_track" aria-label="Next song">${I("next")}</button><button class="go">${I("play")}<span>Play Spotify</span></button></div>
 <div class="vrow up" style="--i:4"><button class="rd mu" aria-label="Mute">${I("vol")}</button><div class="sl vol" role="slider" tabindex="0" aria-label="Echo volume" aria-valuemin="0" aria-valuemax="100"><i></i></div><b class="vn"></b></div>
 <div class="chips asks up" style="--i:5"></div><form class="ask sing up" style="--i:6"><input type="text" maxlength="80" placeholder="Song, artist or mood" aria-label="Song, artist or mood" enterkeyhint="go" autocomplete="off"><button>Play</button></form>
 <div class="opts up" style="--i:7"><button class="tg sync" role="switch"><span class="sw"></span>Lamp follows the cover</button><button class="tg syncs" role="switch"><span class="sw"></span>RGB follows too</button><button class="lnk slp">${I("timer")}Stop in 30 min</button></div></div></section>

<section class="v climate">${back}${unit("big")}<div class="cs up" style="--i:2"><div class="cbig"></div><div class="cl"></div><div class="acm"></div><div class="tmr"><div class="s th">Turn off in</div><div class="chips"></div></div><div class="s hint"></div><button class="tg bp" role="switch"><span class="sw"></span>Beep like the real one</button></div>
 <div class="remote up" style="--i:1"><div class="r-lit"></div><div class="r-ir"></div><div class="lcd"><div class="l-m"></div><div class="l-f"><i style="--n:0"></i><i style="--n:1"></i><i style="--n:2"></i><i style="--n:3"></i></div><div class="l-t">${segs()}</div><div class="l-c">&deg;C</div><div class="l-b"><span class="lb1"></span><span class="lb2"></span></div></div>
 <button class="r-k r-p acp" aria-label="Power">${I("power")}</button><button class="r-k r-r" data-step="1" aria-label="Warmer">${I("plus")}</button><button class="r-k r-r m" data-step="-1" aria-label="Cooler">${I("minus")}</button><div class="rq"></div></div></section>

<section class="v lampv">${back}<div class="disc up"><div class="orb"></div></div>${tank("up")}</div>
 <div class="lr"><div class="up" style="--i:2"><div class="h3">White</div><div class="sl tint kel" role="slider" tabindex="0" aria-label="White temperature"><i></i></div></div><div class="pre up" style="--i:3">${PRESETS.map((p, i) => `<button data-pre="${i}"><i style="--o1:${p[2]};--o2:${p[3]}"></i>${p[0]}</button>`).join("")}</div>
 <div class="up fxs" style="--i:4"><div class="h3">Moving light</div><div class="chips"></div></div><button class="tg sync up" role="switch" style="--i:5;margin-top:16px"><span class="sw"></span>Follow the album cover</button></div></section>

<section class="v stripv">${back}<div class="sv"><div class="shd up"><div class="shn"><div class="h3">RGB light</div><div class="s sst"></div></div><div class="chips stabs"><button class="chip" data-st="c">Color</button><button class="chip" data-st="m">Modes</button></div><button class="pw spw" aria-label="RGB light power">${I("power")}</button></div>
  <div class="led big up" style="--i:1"><i></i><canvas width="480" height="20"></canvas></div>
  <div class="up sbx" style="--i:2"><div class="h3">Brightness</div><div class="sl sbr" role="slider" tabindex="0" aria-label="RGB light brightness"><i></i></div></div>
  <div class="up pc1" style="--i:3"><div class="h3">Color</div><div class="sl hue" role="slider" tabindex="0" aria-label="RGB light color"><i></i></div></div>
  <div class="pre five up pc1" style="--i:4">${STRIP.map((p, i) => `<button data-sc="${i}"><i style="--o1:rgb(${p[1]});--o2:rgb(${p[1].map((x) => Math.round(x * 0.62))})"></i>${p[0]}</button>`).join("")}</div>
  <div class="up pm1 spx" style="--i:3"><div class="h3">Speed</div><div class="sl ssp" role="slider" tabindex="0" aria-label="Mode speed"><i></i></div></div>
  <div class="up pm1 fol" style="--i:4"><button class="tg syncs" role="switch"><span class="sw"></span>Follow the album cover</button><div class="chips fst">${STYLES.map((x) => `<button class="chip" data-fs="${x}">${x}</button>`).join("")}</div></div>
  <div class="up pm1 mnav" style="--i:4"><button class="rd" data-sn="-1" aria-label="Previous mode">${I("left")}</button><div class="mnm"></div><button class="rd nx" data-sn="1" aria-label="Next mode">${I("left")}</button></div>
  <div class="up pm1 mlw" style="--i:5"><div class="chips mgs"></div><div class="mls"></div></div></div></section>

<section class="v tvv">${back}<div class="pad up"><span class="ar U">${I("up")}</span><span class="ar D">${I("down")}</span><span class="ar L">${I("left")}</span><span class="ar R">${I("right")}</span><div class="ok">OK</div><div class="fing"></div><p>Swipe to move, tap the middle to choose</p></div>
 <div class="tr"><div class="hd up"><div><div class="h3">TV</div><div class="s tva"></div></div><button class="pw tvp" aria-label="TV power">${I("power")}</button></div>
 <div class="rk up" style="--i:1"><div class="roc"><button data-k="VOLUME_UP" data-r aria-label="Volume up">${I("plus")}</button><span>Vol</span><button data-k="VOLUME_DOWN" data-r aria-label="Volume down">${I("minus")}</button></div>
 <div class="ks">${[["BACK", "back", "Back"], ["HOME", "home", "Home"], ["MENU", "menu", "Menu"], ["MEDIA_PREVIOUS", "prev", "Previous"], ["MEDIA_PLAY_PAUSE", "play", "Play"], ["MEDIA_NEXT", "next", "Next"], ["MUTE", "mute", "Mute"], ["GUIDE", "guide", "Guide"], ["SETTINGS", "sliders", "Settings"]].map((k) => `<button data-k="${k[0]}">${I(k[1])}${k[2]}</button>`).join("")}</div>
 <div class="roc"><button data-k="CHANNEL_UP" data-r aria-label="Channel up">${I("up")}</button><span>Ch</span><button data-k="CHANNEL_DOWN" data-r aria-label="Channel down">${I("down")}</button></div></div>
 <div class="apps up" style="--i:2">${LAUNCH.map((a, i) => `<button data-app="${i}">${a[0]}</button>`).join("")}</div>
 <form class="ask type up" style="--i:3"><input type="text" maxlength="120" placeholder="Type on the TV" aria-label="Type on the TV" autocomplete="off"><button>Send</button></form></div></section></div>

<section class="rest"><div class="rc"><div class="rt"></div><div class="r1"></div><div class="r2"></div><div class="rm"></div></div><div class="nc"><div class="wk">${I("bell")}<button data-al="-15" aria-label="Earlier">${I("minus")}</button><b></b><button data-al="15" aria-label="Later">${I("plus")}</button><button class="set">Set alarm</button></div><button class="rs">${I("pause")}Stop music</button><button class="slp">${I("timer")}Stop in 30 min</button><button class="wake">${I("sun")}Back to the room</button></div></section>
<button class="upd"><b></b><span></span></button><div class="lost">Reconnecting to Home Assistant</div><div class="toast" role="status"></div></div>`;

class RoomGlow extends HTMLElement {
  static getStubConfig() { return { light: "light.example" }; }
  getCardSize() { return 12; }
  setConfig(c) {
    if (!c || !c.light) throw new Error('Set "light" to your lamp entity');
    this.base = c; this.sig = null; this.U = this.U || merge(null); this.mix();
    if (!this.shadowRoot) { this.build(); this.arrange(); } else { this.arrange(); if (this.h) this.sync(true); }
  }
  mix() { const d = {}; for (const k in this.U.dev) if (this.U.dev[k]) d[k] = this.U.dev[k]; this.c = Object.assign({ idle: this.U.show.rest ? this.U.rest : 0 }, this.base, d); }
  // Settings arrived or changed: rebuild what depends on them, without reloading the page.
  settings(u) { const w = this.c.weather; this.U = merge(u); this.mix(); if (w !== this.c.weather) this.unsub(); this.arrange(); if (this.h) this.sync(true); this.fit(); if (!this.preview) try { app() && app().config && app().config(JSON.stringify(this.U.app)); } catch (e) { /* older app */ } }
  arrange() {
    const U = this.U, g = this.q(".grid"), el = { lamp: this.q(".home .tank"), music: this.q(".music"), air: this.q(".air"), tv: this.q(".tvt"), rgb: this.q(".rgb"), pc: this.q(".cmp") };
    this.qa(".cu").forEach((e) => e.remove()); U.custom.forEach((c) => { const b = document.createElement("button"); b.className = "t sm cu"; b.dataset.cu = c.id; b.style.setProperty("--mc", c.color || "#ffb46b"); b.innerHTML = `<span class="ci">${I(c.icon || "power")}</span><span class="tx"><h3 dir="auto">${esc(c.name)}</h3><span class="s"></span></span>`; el[c.id] = b; });
    const vis = U.tiles.filter((t) => el[t] && !U.off.includes(t)), rows = [], used = {}, small = (t) => t !== "lamp" && t !== "music" && t !== "air"; Object.keys(el).forEach((t) => { el[t].style.display = vis.includes(t) ? "" : "none"; });
    vis.forEach((t, i) => { if (used[t]) return; if (t === "air") rows.push({ h: 2.1, a: [t] }); else if (!small(t)) { const o = t === "lamp" ? "music" : "lamp"; used[o] = 1; rows.push({ h: 3.15, a: vis.includes(o) ? [t, o] : [t] }); } else { const a = []; for (let k = i; k < vis.length && small(vis[k]); k++) { a.push(vis[k]); used[vis[k]] = 1; } const n = Math.ceil(a.length / 3); for (let r = 0, at = 0; r < n; r++) { const c = Math.ceil((a.length - at) / (n - r)); rows.push({ h: 1.06, a: a.slice(at, at + c) }); at += c; } } });
    rows.forEach((r) => r.a.forEach((t, i) => { const e = el[t], sm = small(t); e.style.setProperty("--sp", sm || r.a.length === 1 ? 12 / r.a.length : t === "lamp" ? 4 : 8); e.style.setProperty("--sph", sm && !(i === r.a.length - 1 && r.a.length % 2) ? 6 : 12); cls(e, "n3", r.a.length > 2); g.appendChild(e); })); g.style.setProperty("--rows", rows.map((r) => `minmax(0,${r.h}fr)`).join(" ")); cls(g, "dense", rows.length > 3);
    const on = U.moods.filter((m) => m.on), mh = this.q(".moods"); mh.innerHTML = on.map((m) => { const s = [m.col === "fx" ? "Color lamp" : m.b ? `Lamp ${m.b}%` : "Lamp off", m.say, m.tv && `TV ${m.tv}`].filter(Boolean).slice(0, 2).join(", "); return `<button class="mood" data-mood="${esc(m.k)}" style="--mc:${esc(m.c)}">${I(m.i)}<span><b dir="auto">${esc(m.n)}</b><span>${esc(s)}</span></span></button>`; }).join("");
    mh.style.display = U.show.moods && on.length ? "" : "none"; this.q(".now").style.display = U.show.weather ? "" : "none"; [".ribbon", ".days"].forEach((x) => { this.q(x).style.display = U.show.days ? "" : "none"; }); this.q(".night").style.display = U.show.night ? "" : "none"; txt(this.q(".cmp h3"), U.pc.name); this.room.style.setProperty("--mt", U.show.moods && on.length ? "10px" : "auto"); this.W && this.size();
  }
  paintCustom() { this.U.custom.forEach((c) => { const e = this.q(`[data-cu="${c.id}"]`), s = this.h.states[c.entity]; if (!e) return; const push = /^(scene|script|button)\./.test(c.entity), dead = !s || s.state === "unavailable"; cls(e, "on", !push && !!s && /^(on|open|playing|home|cleaning)$/.test(s.state)); txt(e.querySelector(".s"), dead ? "Not reachable" : push ? "Tap to run" : /^(on|off)$/.test(s.state) ? (s.state === "on" ? "On" : "Off") : s.state); }); }
  custom(id, b) { const c = this.U.custom.find((x) => x.id === id); if (!c) return; b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); const d = c.entity.split(".")[0]; return d === "scene" || d === "script" ? this.act(d, "turn_on", {}, c.entity) : d === "button" ? this.act("button", "press", {}, c.entity) : this.act("homeassistant", "toggle", {}, c.entity); }
  // Alexa cannot tell us whether the computer is on, so shutting it down asks for a second tap.
  pcSay(k) { const p = this.U.pc, b = this.q(".cmp .off"); if (k === "off" && !(this.pcAsk > Date.now())) { this.pcAsk = Date.now() + 3500; b.classList.add("sure"); setTimeout(() => b.classList.remove("sure"), 3500); return this.say(`Tap again to shut down ${p.name}`); } this.pcAsk = 0; b.classList.remove("sure"); return this.voice(p[k], k === "on" ? `Asked Alexa to turn on ${p.name}` : `Asked Alexa to shut down ${p.name}`); }
  // Reported by the tablet app every few seconds; Home Assistant gets it when it changes and at least every 8 minutes.
  battery(v, plugged) { const e = this.q(".bat"), k = v + (plugged ? "+" : ""); if (e.dataset.k !== k) { e.dataset.k = k; e.innerHTML = I(plugged ? "plug" : "battery") + v + "%"; } const h = this.h, now = Date.now(); if (!h || !h.states[BAT] || (this.bv === v && now - this.bt < 48e4)) return; this.bv = v; this.bt = now; Promise.resolve(h.callService("input_number", "set_value", { value: v }, { entity_id: BAT }, false)).catch(() => { this.bt = 0; }); }
  startup() {
    if (this.started || this.preview || !this.h || !this.h.connection) return; this.started = true; const h = this.h; this.setSub = h.connection.subscribeMessage((e) => this.settings(e && e.value), { type: "frontend/subscribe_system_data", key: KEY }); this.setSub.catch(() => {});
    if (h.callWS && h.user && h.user.is_admin) { ensureDash(h).catch(() => {}); if (app()) { const ha = document.querySelector("home-assistant"); if (ha && h.suspendWhenHidden !== false) ha.dispatchEvent(new CustomEvent("hass-suspend-when-hidden", { detail: { suspend: false } })); } if (app()) ensureBattery(h).catch(() => {}); const look = () => check(this.U.updates).then((u) => this.offer(u)).catch(() => {}); setTimeout(look, 20000); this.upT = setInterval(look, 216e5); }
  }
  offer(u) { this.up = u; const e = this.q(".upd"), x = u.panel || u.app; cls(e, "on", !!x); if (x) { txt(e.querySelector("b"), "Update ready"); txt(e.querySelector("span"), x.note || "Tap to install"); } }
  unsub() { (this.subs || []).forEach((p) => p.then((f) => f && f()).catch(() => {})); this.subs = null; }
  set hass(h) { this.h = h; if (this.ready) this.sync(); }
  get hass() { return this.h; }
  q(s) { return this.shadowRoot.querySelector(s); }
  qa(s) { return Array.from(this.shadowRoot.querySelectorAll(s)); }

  build() {
    if (!document.getElementById("room-glow-fonts")) { const f = document.createElement("style"); f.id = "room-glow-fonts"; f.textContent = fonts; document.head.appendChild(f); }
    const r = this.attachShadow({ mode: "open" }); r.innerHTML = `<style>${css}</style>${HTML}`;
    this.room = this.q(".room"); this.board = this.q(".board"); this.view = "home"; this.S = {}; this.ov = {}; this.tankEls = this.qa(".tank");
    this.liq = this.tankEls.map((t) => new Liquid(t)); this.lastTouch = Date.now(); this.wakeAt = +(store.get("alarm") || 420); this.follow = store.get("follow") === "1"; this.beeps = store.get("beep") !== "0";
    this.live = new Room(this.q(".gl"), this.q(".fx"), () => this.room.classList.add("nogl"));
    const lv = this.c.quality != null ? clamp(+this.c.quality, 0, 3) : +(store.get("level") || 3); this.live.setLevel(matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : lv);
    if (this.c.lite || /RoomGlowApp\/\S+ lite/.test(navigator.userAgent) || (this.c.lite == null && (store.get("lite") === "1" || /SM-T377/.test(navigator.userAgent) && !/RoomGlowApp/.test(navigator.userAgent)))) this.setLite();
    this.wire(); this.paintBeep(); this.ready = true; this.clock(true); if (this.h) this.sync(true); if (this.isConnected) this.connectedCallback();
  }
  // For old tablets: same picture, but nothing is redrawn unless something on screen really changes.
  setLite() { this.lite = true; this.live.setLite(); this.room.classList.add("lite"); }
  liteLoop(t) {
    if (!this.run) return; const dt = Math.min(0.2, (t - (this.last || t)) / 1000), liq = this.liq[this.view === "lampv" ? 1 : 0], shown = this.view === "home" || this.view === "lampv", beam = this.live.beams.length > 0; let wave = false; this.last = t;
    if (!document.hidden) {
      wave = shown && !this.resting && liq.moving(); if (wave) liq.step(Math.min(dt, 0.05), !this.live.level);
      const busy = this.dragL || this.dragC || this.dragV || this.dragK || this.touching || t < (this.quiet || 0), fps = busy && !beam ? 0 : this.live.rate(this.view, this.resting);
      if (fps && t - (this.gt || 0) >= 1000 / fps - 6) { this.live.frame(Math.min(0.2, (t - (this.gt || t)) / 1000)); this.gt = t; } else if (beam) this.live.paintFX(Math.min(dt, 0.05)); if (!fps) this.gt = Math.max(this.gt || 0, t - 60);
    }
    const next = (x) => this.liteLoop(x); if (wave || beam) this.raf = requestAnimationFrame(next); else this.lt = setTimeout(() => { this.raf = requestAnimationFrame(next); }, 45);
  }
  connectedCallback() {
    if (!this.ready || this.run) return; this.run = true; this.last = 0; this.slow = 0;
    this.ro = new ResizeObserver(() => this.fit()); this.ro.observe(this); this.onR = () => this.fit(); addEventListener("resize", this.onR); this.onS = () => { if (this.layout === "phone" && !this.sq) this.sq = requestAnimationFrame(() => { this.sq = 0; this.aim(); }); }; addEventListener("scroll", this.onS, { passive: true });
    this.onK = (e) => { if (e.key === "Escape") this.view !== "home" && this.go("home"); }; addEventListener("keydown", this.onK); this.onF = () => { if (!document.fullscreenElement && this.kio && this.kio !== "cfg" && this.fsOn) { this.fsOn = false; this.kiosk(false); } }; document.addEventListener("fullscreenchange", this.onF);
    if (!this.preview) if (this.c.kiosk || store.get("kiosk") === "1" || (/RoomGlowApp/.test(navigator.userAgent) && store.get("kiosk") !== "0")) this.kiosk(true, true);
    this.fit(); this.sec = setInterval(() => this.clock(), 1000); this.loop = (t) => { if (!this.run) return; if (this.lite) return this.liteLoop(t); this.raf = requestAnimationFrame(this.loop); this.frame(t); }; this.raf = requestAnimationFrame(this.loop); if (this.h) { this.forecasts(); this.startup(); }
  }
  disconnectedCallback() {
    this.run = false; cancelAnimationFrame(this.raf); clearTimeout(this.lt); clearInterval(this.sec); clearInterval(this.artT); this.artT = 0; this.ro && this.ro.disconnect(); removeEventListener("resize", this.onR); removeEventListener("scroll", this.onS); removeEventListener("keydown", this.onK); document.removeEventListener("fullscreenchange", this.onF);
    this.unsub(); this.setSub && this.setSub.then((f) => f && f()).catch(() => {}); clearInterval(this.upT); this.started = false; if (this.kio) this.kiosk(false, true);
  }

  /* ---------- size ---------- */
  hosts() { let n = this, hui = null, main = null; while (n) { if (n.localName === "hui-root") hui = n; if (n.localName === "home-assistant-main") main = n; n = n.assignedSlot || n.parentNode || n.host; } return { hui, main }; }
  fit() {
    const ae = this.shadowRoot.activeElement; if (ae && ae.localName === "input" && this.W && Math.abs(this.clientWidth - this.W) < 2) return; // the on-screen keyboard is open
    const W = this.clientWidth || innerWidth, { hui } = this.hosts(), hd = hui && hui.shadowRoot && hui.shadowRoot.querySelector(".header");
    const top = this.kio ? 0 : hd ? hd.getBoundingClientRect().height : Math.max(0, this.getBoundingClientRect().top + scrollY), H = Math.max(280, innerHeight - top);
    if (this.preview) { this.W = W; this.H = this.clientHeight || W * 0.6; this.top = 0; this.scale = W / 1280; this.layout = "wide"; this.room.dataset.l = "wide"; this.board.style.width = "1280px"; this.board.style.transform = `scale(${this.scale})`; this.size(); return; }
    const l = W < 560 ? "phone" : W / H > 1.12 ? "wide" : "tall"; const s = l === "phone" ? W / 390 : l === "wide" ? clamp(Math.min(W / 1280, H / 744), 0.4, 2.4) : clamp(Math.min(W / 800, H / 1224), 0.4, 2.4);
    this.W = W; this.H = H; this.top = top; this.scale = s; this.layout = l; this.room.dataset.l = l; const b = this.board.style; b.width = W / s + "px"; b.transform = `scale(${s})`;
    this.room.style.setProperty("--rs", (Math.min(W / 900, H / 620) * 1).toFixed(3) + "px"); this.size();
  }
  size() {
    const ph = this.layout === "phone", flow = ph && this.view === "home"; this.board.style.height = flow ? "auto" : this.H / this.scale + "px";
    const hm = this.q(".home"); hm.style.position = flow ? "relative" : ""; const tall = flow ? Math.max(this.H, hm.offsetHeight * this.scale) : this.H; this.room.style.height = tall + "px"; const sk = this.q(".sky").style; this.SH = this.H; sk.height = this.SH + "px"; sk.bottom = "auto"; sk.top = ph ? this.top + "px" : "0";
    this.live.size(this.W, this.SH); this.aim(true); this.drawRibbon();
  }
  kiosk(on, quiet) {
    const { hui, main } = this.hosts(); const put = (h, id, t) => { if (!h || !h.shadowRoot) return; let s = h.shadowRoot.getElementById ? h.shadowRoot.querySelector("#" + id) : null; if (t && !s) { s = document.createElement("style"); s.id = id; s.textContent = t; h.shadowRoot.appendChild(s); } if (!t && s) s.remove(); };
    put(hui, "rg-kiosk", on && ".header{display:none!important}#view{padding-top:0!important;margin-top:0!important;min-height:100vh!important;--header-height:0px!important}");
    put(main, "rg-kiosk", on && "ha-sidebar{display:none!important}ha-drawer{--mdc-drawer-width:0px!important;--ha-sidebar-width:0px!important;--divider-color:transparent}:host{--mdc-drawer-width:0px!important;--ha-sidebar-width:0px!important;--header-height:0px!important}partial-panel-resolver{--mdc-top-app-bar-width:100%!important}");
    this.kio = on; const f = this.q(".fs:not(.gear)"); f.innerHTML = I(on ? "shrink" : "expand"); f.setAttribute("aria-label", on ? "Leave full screen" : "Full screen");
    if (!quiet) { store.set("kiosk", on ? "1" : "0"); try { if (on && document.documentElement.requestFullscreen) document.documentElement.requestFullscreen().then(() => (this.fsOn = true)).catch(() => {}); if (!on && document.fullscreenElement) document.exitFullscreen().catch(() => {}); } catch (e) { /* not allowed here */ } }
    setTimeout(() => this.fit(), 60); setTimeout(() => this.fit(), 420);
  }

  /* ---------- state ---------- */
  scan() {
    const st = this.h.states, c = this.c, ids = Object.keys(st); this.n = ids.length; const nm = (i) => (st[i] && st[i].attributes.friendly_name) || "";
    const stops = {}; for (const i of ids) { const m = /^scene\.(?:[a-z0-9_]*_)?(1[6-9]|2\d|30)$/.exec(i); if (m) stops[m[1]] = i; }
    for (const i of [c.air_cool, c.air_warm]) if (i && st[i]) { const m = /(1[6-9]|2\d|30)/.exec(nm(i)) || /(1[6-9]|2\d|30)$/.exec(i); if (m) stops[m[1]] = i; }
    this.cl = (c.climate && st[c.climate] && c.climate) || Object.keys(this.h.entities || {}).find((i) => i.startsWith("climate.") && this.h.entities[i].platform === "room_glow" && st[i]) || null; if (this.cl) { const a = st[this.cl].attributes; for (let t = a.min_temp || 16; t <= (a.max_temp || 30); t++) stops[t] = null; } cls(this.room, "ac2", !!this.cl);
    this.stops = Object.keys(stops).map((t) => ({ t: +t, id: stops[t] })).sort((a, b) => a.t - b.t);
    this.extra = ids.map((i) => /^scene\.(?:[a-z0-9_]*_)?air_(?!on$|off$)([a-z][a-z0-9_]*)$/.exec(i)).filter(Boolean).map((m) => ({ id: m[0], n: m[1].replace(/_/g, " ").replace(/^./, (x) => x.toUpperCase()) })).slice(0, 1);
    const tp = c.tv_player || (c.tv_state || "").replace(/^remote\./, "media_player."), e = (c.speaker || "").replace("media_player.", "");
    this.ent = { tvp: st[tp] ? tp : null, timer: st[c.air_timer] ? c.air_timer : st["timer.ac_off_timer"] ? "timer.ac_off_timer" : null, alarm: "sensor." + e + "_next_alarm", motion: "binary_sensor." + e + "_motion" };
    this.sid = Object.keys(this.h.entities || {}).find((i) => i.startsWith("light.") && this.h.entities[i].platform === "room_glow" && st[i]) || null; this.watch = [c.light, this.sid, c.weather, c.speaker, c.tv_state, this.ent.tvp, "sun.sun", this.ent.timer, this.ent.alarm, this.ent.motion, this.cl, c.air_on, c.air_off, ...this.stops.map((s) => s.id), ...this.U.custom.map((x) => x.entity)].filter(Boolean); this.keys();
  }
  sync(force) {
    const st = this.h.states; if (force || !this.watch || Object.keys(st).length !== this.n) { this.scan(); force = true; }
    const sig = this.watch.map((i) => st[i]); cls(this.q(".lost"), "on", this.h.connected === false);
    if (!force && this.sig && sig.every((s, i) => s === this.sig[i])) return; this.sig = sig; this.derive(); this.paint(); if (!this.subs && this.isConnected) this.forecasts(); if (this.isConnected) this.startup();
  }
  derive() {
    const st = this.h.states, c = this.c, a = (s) => (s && s.attributes) || {}, dead = (s) => !s || s.state === "unavailable" || s.state === "unknown", S = this.S, now = Date.now();
    const l = st[c.light], la = a(l), on = !!l && l.state === "on"; S.lamp = { on, dead: dead(l), b: on ? Math.max(1, Math.round((la.brightness == null ? 255 : la.brightness) / 2.55)) : 0, mode: la.color_mode, k: la.color_temp_kelvin, hs: la.hs_color, fx: String(la.effect || "off").toLowerCase(), list: (la.effect_list || []).filter((x) => String(x).toLowerCase() !== "off"), k0: la.min_color_temp_kelvin || 2500, k1: la.max_color_temp_kelvin || 6500 };
    if (on) S.lamp.rgb = la.color_mode === "color_temp" ? k2rgb(la.color_temp_kelvin || 3000) : la.hs_color ? mix3(hs2rgb(la.hs_color[0], la.hs_color[1]), [255, 255, 255], 0.06) : la.rgb_color || [255, 190, 120]; else S.lamp.rgb = (this.lastRgb = this.lastRgb || [255, 180, 107]); this.lastRgb = S.lamp.rgb;
    const m = st[c.speaker], ma = a(m), pl = !!m && (m.state === "playing" || m.state === "buffering"), has = !!ma.media_title && (pl || (m && m.state === "paused")), pm = S.music || {};
    let at = Date.parse(ma.media_position_updated_at) || now; if (pm.stamp && pm.stamp !== ma.media_position_updated_at) at = now; else if (pm.stamp) at = pm.at; else if (Math.abs(now - at) > ((ma.media_duration || 0) + 30) * 1000) at = now;
    S.music = { dead: dead(m), playing: pl, has, title: ma.media_title || "", artist: ma.media_artist || "", album: ma.media_album_name || "", art: has ? ma.entity_picture || "" : "", dur: ma.media_duration || 0, pos: ma.media_position || 0, at, stamp: ma.media_position_updated_at || "", vol: ma.volume_level, muted: !!ma.is_volume_muted, changed: m ? Date.parse(m.last_changed) : 0 };
    const ts = (i) => { const s = st[i]; return (s && Date.parse(s.state)) || 0; }, tOn = ts(c.air_on), tOff = ts(c.air_off); let best = null, bt = 0; for (const s of this.stops) { const t = ts(s.id); if (t > bt) { bt = t; best = s.t; } }
    const last = Math.max(tOn, tOff, bt); S.ac = { on: last > 0 && last !== tOff, temp: best, at: last, known: last > 0, set: bt > 0 && last === bt }; if (this.cl) { const k = st[this.cl], ka = a(k), dd = dead(k); const on = !dd && k.state !== "off", mode = on ? k.state : ka.last_mode || (S.ac.mode0 = this.lastMode) || "cool"; if (!dd) this.lastMode = mode; S.ac = { on, dead: dd, temp: ka.temperature == null ? this.lastT || 24 : ka.temperature, mode, fan: ka.fan_mode || "auto", at: Date.parse(k.last_changed) || 0, known: !dd, set: false }; if (!dd) this.lastT = S.ac.temp; }
    if (this.ov.ac && this.ov.ac.until > now) Object.assign(S.ac, this.ov.ac, { known: true });
    const tm = this.ent.timer && st[this.ent.timer]; S.ac.ends = tm && tm.state === "active" ? Date.parse(a(tm).finishes_at) || 0 : 0;
    const t = st[c.tv_state], tp = st[this.ent.tvp]; S.tv = { on: !!t && t.state === "on", dead: dead(t), app: a(t).current_activity || a(tp).app_id || "" }; if (this.ov.tv && this.ov.tv.until > now) S.tv.on = this.ov.tv.on;
    const r = this.sid && st[this.sid], ra = a(r); S.strip = this.sid ? { on: !dead(r) && r.state === "on", dead: dead(r), rgb: ra.rgb_color || ra.last_rgb || this.srgb || [255, 120, 60], b: ra.brightness ? Math.max(1, Math.round(ra.brightness / 2.55)) : this.sbr || 100, fx: ra.effect || "", sp: ra.speed || 50, modes: ra.effect_list || (this.S.strip && this.S.strip.modes) || [] } : null; if (S.strip && ra.rgb_color) { this.srgb = S.strip.rgb; this.sbr = S.strip.b; } if (this.ov.strip && S.strip && this.ov.strip.until > now) Object.assign(S.strip, this.ov.strip); this.feedStrip(r);
    const w = st[c.weather], wa = a(w); S.sky = { kind: w ? w.state : "", t: wa.temperature, hum: wa.humidity, wind: wa.wind_speed }; const sn = st["sun.sun"], sa = a(sn); S.sun = { el: sa.elevation == null ? (new Date().getHours() > 7 && new Date().getHours() < 18 ? 30 : -20) : sa.elevation, rise: Date.parse(sa.next_rising) || 0, set: Date.parse(sa.next_setting) || 0 };
    const al = st[this.ent.alarm]; S.alarm = al ? Date.parse(al.state) || 0 : 0; const mo = st[this.ent.motion]; if (mo && mo.state === "on" && this.mo === "off" && this.resting && !this.nightMode) this.wake(); this.mo = mo && mo.state;
  }
  paint() { this.paintLamp(); this.paintMusic(); this.paintAir(); this.paintTv(); this.paintSky(); this.paintCustom(); this.paintStrip(); this.paintFollow(); this.followStrip(); this.aim(); }

  /* ---------- light strip over Bluetooth ---------- */
  // The tablet app talks to the strip. Every other screen only changes the light in Home Assistant.
  feedStrip(s) {
    if (this.preview || !s || !app() || !app().strip) return; const a = s.attributes, q = a.strip_seq; if (q == null) return; if (this.sq0 == null) { this.sq0 = q; return; } if (q <= this.sq0) return; this.sq0 = q;
    const c = a.rgb_color || a.last_rgb || this.srgb || [255, 120, 60]; // a restart of Home Assistant resets the number to 0, which is no new command
    try { app().strip(JSON.stringify({ on: s.state === "on", rgb: c, level: Math.max(1, Math.round((a.brightness || 255) / 2.55)), fx: a.effect || "", speed: a.speed || 50 })); } catch (e) { /* older app */ }
  }
  // The app says whether it reaches the strip; Home Assistant hears it on a change and every 5 minutes.
  stripLink(k) {
    this.slk = k; cls(this.room, "slk", k === "none"); const h = this.h, now = Date.now(); if (!h || k === "wait" || (k === "none" && !this.sid) || (h.services && !(h.services.room_glow && h.services.room_glow.strip_report))) return; const gone = k === "ok" && (!this.sid || !h.states[this.sid] || h.states[this.sid].state === "unavailable");
    if (now - (this.slt || 0) < (this.sls !== k ? 0 : gone ? 15000 : 3e5)) return; this.sls = k; this.slt = now; let info = {}; if (k === "ok") try { const x = JSON.parse(app().stripInfo()); if (x.modes.length) info = { name: x.name, modes: x.modes }; } catch (e) { /* older app */ } Promise.resolve(h.callService("room_glow", "strip_report", Object.assign({ status: k }, info), undefined, false)).catch(() => { this.sls = null; });
  }
  paintStrip() {
    const s = this.S.strip, live = !!s && !s.dead; cls(this.room, "st", live); cls(this.room, "ston", live && s.on); if (!live) { txt(this.q(".rgb .s"), "On / off"); txt(this.q(".sst"), "The tablet can't reach the strip right now"); if (this.view === "stripv") txt(this.q(".sst"), "The tablet can't reach the strip right now"); return; }
    const c = this.dragH ? this.hueC : s.rgb, t = !s.on ? "Off" : s.fx ? `${label(s.modes, s.fx)}, ${s.b}%` : `On, ${s.b}%`; txt(this.q(".rgb .s"), t); txt(this.q(".sst"), t); this.style.setProperty("--strip", rgba(c)); cls(this.room, "stfx", s.on && !!s.fx); cls(this.q(".spw"), "on", s.on);
    if (!this.dragH) { const x = Math.max(...c), n = Math.min(...c), d = x - n, h = d ? 60 * (x === c[0] ? ((c[1] - c[2]) / d + 6) % 6 : x === c[1] ? (c[2] - c[0]) / d + 2 : (c[0] - c[1]) / d + 4) : 0; this.hueP = h / 360; this.q(".hue").style.setProperty("--p", this.hueP); } if (!this.dragB) this.q(".sbr").style.setProperty("--p", s.b / 100);
    if (!this.dragS) this.q(".ssp").style.setProperty("--p", s.sp / 100); const tab = this.stab || "c"; cls(this.q(".sv"), "md", tab === "m"); this.qa("[data-st]").forEach((e) => cls(e, "on", e.dataset.st === tab)); this.paintModes2(s);
    this.qa("[data-sc]").forEach((e) => cls(e, "on", s.on && !s.fx && STRIP[+e.dataset.sc][1].join() === c.join()));
  }
paintModes2(s) {
    const ml = this.q(".mls"), gs = this.q(".mgs"), M = s.modes, nm = (x) => label(M, x), many = isMelk(M), i = s.on ? M.indexOf(s.fx) : -1; if (many && (!this.mg || (i >= 0 && this.mfx !== s.fx))) this.mg = i >= 0 ? group(nm(s.fx)) : "Basic"; this.mfx = s.fx; const key = M.length + (M[1] || "") + (many ? this.mg : "");
    if (ml.dataset.k !== key) { ml.dataset.k = key; this.mord = M.map((x, k) => k).filter((k) => !many || (k < 213 && group(nm(M[k])) === this.mg)); gs.innerHTML = many ? GROUPS.map((g) => `<button class="chip" data-mg="${g}">${g}</button>`).join("") : ""; gs.style.display = many ? "" : "none"; ml.innerHTML = M.length ? this.mord.map((k) => `<button data-sf="${k}"><canvas width="240" height="14"></canvas><span>${esc(nm(M[k]))}</span></button>`).join("") : '<div class="s">Update the tablet app to see every mode</div>'; ml.scrollTop = 0; this.msel = null; const gc = gs.querySelector(`[data-mg="${this.mg}"]`); if (gc) gs.scrollLeft = gc.offsetLeft - gs.offsetLeft - 60; }
    this.qa("[data-mg]").forEach((e) => cls(e, "on", e.dataset.mg === this.mg)); txt(this.q(".mnm"), i < 0 ? "Choose a mode" : nm(s.fx)); const at = this.mord.indexOf(i); if (this.msel !== at) { Array.from(ml.children).forEach((e, k) => cls(e, "on", k === at)); this.msel = at; this.showMode(); }
    if (!this.artT) this.artT = setInterval(() => this.playModes(), this.lite ? 130 : 70);
  }
  // Shared by every screen, and carried out by the tablet because it is the one that reaches the strip.
  saveStrip(x) { Object.assign(this.U.strip, x); this.paintFollow(); const h = this.h; if (!this.preview && h && h.callWS) h.callWS({ type: "frontend/set_system_data", key: KEY, value: this.U }).catch(() => this.say("Only an administrator can change this")); }
  paintFollow() { const f = this.U.strip, s = this.S.strip; this.qa(".syncs").forEach((e) => { cls(e, "on", f.follow); e.setAttribute("aria-checked", f.follow); }); cls(this.q(".sv"), "fon", f.follow); cls(this.room, "nost", !s); this.qa("[data-fs]").forEach((e) => cls(e, "on", e.dataset.fs === f.style)); }
  setFollowStrip(v) { this.sPal = ""; if (v && this.S.strip && !this.S.strip.dead && !this.S.strip.on) this.strip(true, {}, {}, true); this.saveStrip({ follow: v }); this.say(v ? "RGB now moves in the colors of each cover" : "RGB keeps its own mode"); this.followStrip(); }
  followStrip() {
    const f = this.U.strip, m = this.S.music, s = this.S.strip, p = this.pal; if (!f.follow) { this.sPal = ""; return; } if ( this.preview || !app() || !app().strip || !m || !m.playing || !s || s.dead || !s.on || !s.modes.length || !p) return; const k = p.key + f.style; if (k === this.sPal) return; this.sPal = k;
    const fx = suit(s.modes, p.c, f.style, seed(p.key)); if (fx && fx !== s.fx) this.strip(true, { effect: fx }, { fx }, true);
  }
  // Only the pictures in sight are drawn, and only while this page is open.
  playModes() {
    const s = this.S.strip; if (!this.run || this.view !== "stripv" || !s || s.dead || document.hidden || this.resting) return; const t = performance.now() / 1000; if (s.on && s.fx) draw(this.q(".led.big canvas"), label(s.modes, s.fx), (this.bt2 = (this.bt2 || 0) + (this.lite ? 0.13 : 0.07) * (0.25 + s.sp / 66)), 60);
    if (this.stab !== "m") return; const l = this.q(".mls"), top = l.scrollTop - 70, end = l.scrollTop + l.clientHeight; Array.from(l.children).forEach((e) => { if (e.dataset.sf && e.offsetTop > top && e.offsetTop < end) draw(e.firstChild, label(s.modes, s.modes[+e.dataset.sf]), t, 20); });
  }
  showMode() { const l = this.q(".mls"), e = l.children[this.msel]; if (!e || !l.clientHeight) return; const t = e.offsetTop; if (t < l.scrollTop || t + e.offsetHeight > l.scrollTop + l.clientHeight) l.scrollTop = t - (l.clientHeight - e.offsetHeight) / 2; }
  mode(i) { const s = this.S.strip; if (!s || !s.modes[i]) return; return this.strip(true, { effect: s.modes[i] }, { fx: s.modes[i] }, false); }
  speed(v, final) { const s = this.S.strip; if (!s || s.dead) return; this.ov.strip = Object.assign({}, this.ov.strip && this.ov.strip.until > Date.now() ? this.ov.strip : {}, { sp: v, until: Date.now() + 2500 }); s.sp = v; this.paintStrip(); clearTimeout(this.spt); const send = () => { this.sps = Date.now(); this.act("room_glow", "strip_speed", { speed: v }); }, w = 250 - (Date.now() - (this.sps || 0)); final || w <= 0 ? send() : (this.spt = setTimeout(send, w)); }
  // final: send now. Otherwise at most four times a second while a finger moves.
  strip(on, data, show, final) {
    if (!this.S.strip || this.S.strip.dead) return this.say("The tablet can't reach the strip right now"); this.ov.strip = Object.assign({}, this.ov.strip && this.ov.strip.until > Date.now() ? this.ov.strip : {}, { on }, show, { until: Date.now() + 2500 }); Object.assign(this.S.strip, this.ov.strip); this.paintStrip(); clearTimeout(this.sct);
    const send = () => { this.scs = Date.now(); this.act("light", on ? "turn_on" : "turn_off", data, this.sid).then((ok) => { if (!ok) { this.ov.strip = null; this.derive(); this.paintStrip(); } }); }, w = 250 - (Date.now() - (this.scs || 0)); final || w <= 0 ? send() : (this.sct = setTimeout(send, w));
  }
  rgbTap(b) { b.classList.remove("hit"); void b.offsetWidth; b.classList.add("hit"); const s = this.S.strip; if (s && !s.dead) return this.strip(!s.on, {}, {}, true); return this.c.rgb ? this.act("scene", "turn_on", {}, this.c.rgb) : this.say("Add the RGB scene to the panel first"); }

  /* ---------- lamp ---------- */
  paintLamp() {
    const L = this.S.lamp; if (!L) return; const held = this.dragL || this.holdL > Date.now(), b = held ? this.lv : L.b, on = held ? b > 0 : L.on, rgb = this.dragC || this.holdC > Date.now() ? this.rgbC : L.rgb; this.lv = b;
    this.liq.forEach((q) => q.set(b / 100)); const R = this.live.to; R.lC = rgb; R.lA = on ? 0.16 + 0.84 * Math.pow(b / 100, 0.75) : 0; const st = this.style; st.setProperty("--lamp", rgba(rgb)); st.setProperty("--lampA", rgba(rgb, on ? 0.1 + b * 0.004 : 0)); st.setProperty("--lit", (0.5 + 0.5 * (on ? b / 100 : 0)).toFixed(2));
    this.qa(".pct").forEach((e) => { const h = L.dead ? "&ndash;" : on ? `${Math.round(b)}<small>%</small>` : "Off"; if (e.innerHTML !== h) e.innerHTML = h; }); this.qa(".ls").forEach((e) => txt(e, L.dead ? "Not reachable" : on ? "Drag to dim" : "Tap to turn on"));
    this.tankEls.forEach((e) => { e.setAttribute("aria-valuenow", Math.round(b)); cls(e, "dead", L.dead); });
    if (!this.dragC) { const hs = L.mode === "hs" && L.hs, o = this.q(".orb"), d = hs ? (Math.min(100, hs[1]) / 100) * 0.42 : 0, an = hs ? (hs[0] * Math.PI) / 180 : 0; o.style.left = 50 + Math.cos(an) * d * 100 + "%"; o.style.top = 50 + Math.sin(an) * d * 100 + "%"; cls(this.q(".disc"), "wh", !hs); }
    if (!this.dragK) this.q(".kel").style.setProperty("--p", clamp(((L.k || 3000) - L.k0) / (L.k1 - L.k0))); cls(this.q(".kel"), "off", L.mode === "hs");
    const fx = this.q(".fxs .chips"), sig = L.list.join(); if (fx.dataset.s !== sig) { fx.dataset.s = sig; fx.innerHTML = L.list.map((x) => `<button class="chip" data-fx="${x}">${x}</button>`).join(""); } this.q(".fxs").style.display = L.list.length ? "" : "none"; this.qa("[data-fx]").forEach((e) => cls(e, "on", on && L.fx === e.dataset.fx.toLowerCase()));
    this.qa(".sync").forEach((e) => { cls(e, "on", this.follow); e.setAttribute("aria-checked", this.follow); }); this.clockTint(rgb, on ? b / 100 : 0);
  }
  clockTint(rgb, a) { const d = this.qa(".time b"), pale = mix3(rgb, [255, 255, 255], 0.25); d.forEach((e, i) => { e.style.color = rgba(mix3([251, 244, 234], pale, clamp(a * (i + 1) * 0.24))); e.style.textShadow = a > 0.02 ? `0 0 ${Math.round(10 + 12 * i)}px ${rgba(rgb, (0.12 * a * (i + 1)).toFixed(2))}` : "none"; }); }
  light(data) { return this.act("light", "turn_on", data, this.c.light); }
  dim(v, final) {
    v = clamp(Math.round(v), 0, 100); this.lv = v; this.holdL = Date.now() + 1800; if (this.lite && !final) { this.liq.forEach((q) => q.set(v / 100)); const h = v ? `${v}<small>%</small>` : "Off"; this.qa(".pct").forEach((e) => { e.innerHTML = h; }); } else this.paintLamp(); clearTimeout(this.dt); const send = () => { this.ds = Date.now(); v < 1 ? this.act("light", "turn_off", {}, this.c.light) : this.light({ brightness_pct: v }); };
    if (final) { send(); setTimeout(() => this.paintLamp(), 1850); } else if (v >= 1) { const w = 260 - (Date.now() - (this.ds || 0)); w <= 0 ? send() : (this.dt = setTimeout(send, w)); }
  }
  tint(data, rgb, final) { this.rgbC = rgb; this.holdC = Date.now() + 1800; if (this.S.lamp && !this.S.lamp.on && !(this.holdL > Date.now())) { this.lv = 60; this.holdL = Date.now() + 1800; } this.paintLamp(); clearTimeout(this.ct); const send = () => { this.cs = Date.now(); this.light(data); }; const w = 240 - (Date.now() - (this.cs || 0)); final || w <= 0 ? send() : (this.ct = setTimeout(send, w)); if (final) setTimeout(() => this.paintLamp(), 1850); }
  setFollow(v) { this.follow = v; store.set("follow", v ? "1" : "0"); this.paintLamp(); this.say(v ? "The lamp now takes its color from each cover" : "The lamp keeps its own color"); if (v) this.followCover(); }
  followCover() { const m = this.S.music, L = this.S.lamp; if (!this.follow || !m || !m.playing || !L || !L.on || !this.pal || this.pal.grey || this.pal.key === this.sentPal) return; this.sentPal = this.pal.key; const [r, g, b] = this.pal.c[0], x = Math.max(r, g, b), n = Math.min(r, g, b), d = x - n || 1, h = 60 * (x === r ? ((g - b) / d + 6) % 6 : x === g ? (b - r) / d + 2 : (r - g) / d + 4); this.light({ hs_color: [Math.round(h), Math.round(clamp((d / x) * 1.25, 0.35, 1) * 100)], transition: 2 }); }

  /* ---------- music ---------- */
  paintMusic() {
    const m = this.S.music; if (!m) return; const now = Date.now(); if (this.wait && ((m.playing && m.changed > this.wait - 3000) || now - this.wait > 36000)) { if (!m.playing) this.say("Echo hasn't started yet. Try again, or ask it out loud"); this.wait = 0; } const w = !!this.wait;
    [this.q(".music"), this.q(".player")].forEach((e) => { cls(e, "has", m.has); cls(e, "playing", m.playing); cls(e, "wait", w); }); cls(this.q(".music"), "dead", m.dead);
    const T = m.dead ? "Echo is offline" : w && !m.playing ? "Asking Echo" : m.has ? m.title : "Nothing playing", A = w && !m.playing ? "This takes a few seconds" : m.has ? m.artist : "Start Spotify on your Echo Spot"; txt(this.q(".mt"), T); txt(this.q(".ma"), A); txt(this.q(".pt"), T); txt(this.q(".pa"), A); txt(this.q(".from"), m.has && m.album ? `Echo Spot, ${m.album}` : "Echo Spot");
    this.qa(".pp").forEach((e) => { const i = m.playing ? "pause" : "play"; if (e.dataset.i !== i) { e.dataset.i = i; e.innerHTML = I(i); } }); if (!this.dragV && !(this.holdV > now) && m.vol != null) this.vol(m.vol); const mu = this.q(".mu"), mi = m.muted ? "mute" : "vol"; if (mu.dataset.i !== mi) { mu.dataset.i = mi; mu.innerHTML = I(mi); }
    const asks = (m.has && m.artist ? [[`More ${m.artist}`, `play ${m.artist} on Spotify`]] : []).concat(ASKS), k = asks[0][0]; const ch = this.q(".asks"); if (ch.dataset.k !== k) { ch.dataset.k = k; ch.innerHTML = ""; asks.forEach((x) => { const b = document.createElement("button"); b.className = "chip"; b.dir = "auto"; b.textContent = x[0]; b.dataset.say = x[1]; ch.appendChild(b); }); }
    this.cover(m.art, m.title); this.progress(); if (this.resting) this.paintRest(); this.followCover();
  }
  cover(path, key) {
    if (path === this.artP) return; this.artP = path; const sets = [this.qa(".cov img"), this.qa(".sleeve img")];
    if (!path) { sets.forEach((s) => s.forEach((i) => i.classList.remove("on"))); this.colors([[106, 79, 140], [61, 74, 128], [42, 39, 64]]); this.pal = null; return; }
    const url = this.h.hassUrl ? this.h.hassUrl(path) : path, im = new Image(); if (/^https?:/.test(url) && url.indexOf(location.origin) !== 0) im.crossOrigin = "anonymous"; const n = (this.artN = (this.artN || 0) + 1);
    im.onload = () => { if (n !== this.artN) return; sets.forEach((s) => { const cur = s[0].classList.contains("on") ? 0 : 1, nx = s[1 - cur]; nx.src = url; nx.classList.add("on"); s[cur].classList.remove("on"); }); this.artU = url; this.q(".lab img").src = url; try { this.pal = Object.assign(palette(im), { key: path }); this.colors(this.pal.c); } catch (e) { this.pal = null; } if (this.resting) this.paintRest(); this.followCover(); this.followStrip(); };
    im.onerror = () => { if (n === this.artN) sets.forEach((s) => s.forEach((i) => i.classList.remove("on"))); }; im.src = url;
  }
  colors(c) { ["--c1", "--c2", "--c3"].forEach((k, i) => this.style.setProperty(k, rgba(c[i]))); this.live.to.m = c; }
  pos() { const m = this.S.music; return m && m.has ? clamp(m.pos + (m.playing ? (Date.now() - m.at) / 1000 : 0), 0, m.dur || 1e9) : 0; }
  progress() { const m = this.S.music; if (!m || !m.has) return; const p = this.pos(), f = m.dur ? p / m.dur : 0; this.qa(".prog").forEach((e) => e.style.setProperty("--p", f.toFixed(4))); const t = this.qa(".tm span"); txt(t[0], mmss(p)); txt(t[1], m.dur ? mmss(m.dur) : ""); }
  vol(v) { this.q(".vol").style.setProperty("--p", v); this.q(".vol").setAttribute("aria-valuenow", Math.round(v * 100)); txt(this.q(".vn"), String(Math.round(v * 100))); }
  media(s, d) { return this.act("media_player", s, d || {}, this.c.speaker); }
  spotify() { this.wait = Date.now(); this.paintMusic(); if (!this.c.spotify) return this.voice("play my music on Spotify"); return this.act("script", "turn_on", {}, this.c.spotify).then((ok) => { if (!ok) { this.wait = 0; this.paintMusic(); } }); }
  voice(t, note) {
    const e = this.h.entities && this.h.entities[this.c.speaker], id = this.c.echo_device || (e && e.device_id); if (!id) { this.say("I can't find the Echo in Home Assistant"); return Promise.resolve(false); }
    return this.act("alexa_devices", "send_text_command", { device_id: id, text_command: t }).then((ok) => { if (ok && note) this.say(note); return ok; });
  }
  askFor(t, label) { this.wait = Date.now(); this.paintMusic(); this.voice(t).then((ok) => { if (!ok) { this.wait = 0; this.paintMusic(); } else this.say(`Asked Echo for ${label}`); }); }

  /* ---------- air conditioner ---------- */
  keys() { const q = this.q(".rq"); if (!q) return; const s = this.stops, k = []; if (this.cl) { k.push(["Mode", "am"], ["Fan", "af"]); if (!this.ent.timer) k.push(["24\u00b0", "t24"]); } else if (s.length) k.push([s[0].t + "\u00b0", "t" + s[0].t]); if (!this.cl && s.length > 1) k.push([s[s.length - 1].t + "\u00b0", "t" + s[s.length - 1].t]); if (!this.cl) this.extra.forEach((x) => k.push([x.n, "x" + x.id])); if (k.length < 3 && this.ent.timer) k.push(["Timer", "tm"]); const h = k.slice(0, 3).map((x, i) => `<button class="r-k r-q" style="top:${33 + i * 5.35}em" data-q="${x[1]}"><b>${x[0]}</b></button>`).join(""); if (q.innerHTML !== h) q.innerHTML = h; }
  paintAir() {
    const A = this.S.ac; if (!A) return; const M = this.cl ? ACM[A.mode] || ACM.cool : null, t = A.temp, warm = M ? A.mode === "heat" : t != null && t >= 24, on = A.on, col = M ? M[3] : warm ? [255, 158, 92] : [120, 196, 255]; this.style.setProperty("--air", rgba(col)); this.live.to.aC = col;
    const go = () => { const o = this.S.ac.on, open = () => { this.airOn = this.S.ac.on; this.aim(); }; if (!o) { clearTimeout(this.wt); this.wt = 0; this.airOn = false; } else if (!this.airOn && !this.wt) { if (this.airOn == null) this.airOn = true; else this.wt = setTimeout(() => { this.wt = 0; open(); }, 950); }
      [this.q(".air"), this.q(".unit.mini"), this.q(".unit.big")].forEach((e) => cls(e, "on", o)); this.qa(".unit").forEach((e) => cls(e, "sway", this.S.ac.on && this.live.level > 1)); this.aim(); }; if (this.fly > Date.now()) { clearTimeout(this.ft); this.ft = setTimeout(go, this.fly - Date.now()); } else go();
    cls(this.q(".remote"), "on", on); this.roll(t); const when = A.at ? hhmm(new Date(A.at)) : ""; txt(this.q(".air .st"), A.dead ? "The infrared hub is offline" : M ? (on ? `${M[0]}, fan ${ACF[A.fan].toLowerCase()}` : `Off since ${when}`) : !A.known ? "Use the power button to start" : on ? (t && A.set ? `Set to ${t}\u00b0 at ${when}` : `On since ${when}`) : `Off since ${when}`);
    txt(this.q(".cbig"), on ? (t ? t + "\u00b0" : "On") : "Off"); txt(this.q(".cl"), A.dead ? "The infrared hub is offline. Check its power and Wi-Fi" : M ? (on ? `${M[0]}, fan ${ACF[A.fan].toLowerCase()}` : "Press the power button to start") : A.known ? `Last command at ${when}` : "No command sent yet"); if (M) { this.paintModes(); } const lm = this.q(".l-m"), mk = M ? A.mode : warm ? "sun" : "snow"; if (M && lm.dataset.k !== mk) { lm.dataset.k = mk; lm.innerHTML = `${I(M[2])}<span>${M[1]}</span>`; } if (lm.dataset.k !== mk) { lm.dataset.k = mk; lm.innerHTML = `${warm ? I("sun") : '<svg class="i" viewBox="0 0 24 24"><path d="M12 3v18M4.200 7.500l15.600 9M19.800 7.500l-15.600 9M12 6.500L9.700 4.300M12 6.500l2.300-2.200M12 17.500l-2.300 2.200M12 17.500l2.300 2.200"/></svg>'}<span>SET</span>`; }
    txt(this.q(".lb1"), on ? "ON" : "OFF"); const have = this.stops.map((s) => s.t + "\u00b0"); txt(this.q(".hint"), this.cl ? "" : have.length ? `Ready: ${have.length > 1 ? have.slice(0, -1).join(", ") + " and " + have[have.length - 1] : have[0]}. Add a Tuya scene named 22 and it appears here.` : "Add Tuya scenes named 20, 22 or 24 and they appear here."); this.paintTimer();
  }
  paintModes() {
    const A = this.S.ac, b = this.q(".acm"); if (!b.innerHTML) b.innerHTML = `<div class="chips">${Object.keys(ACM).map((k) => `<button class="chip" data-am="${k}">${I(ACM[k][2])}${ACM[k][0]}</button>`).join("")}</div><div class="chips">${Object.keys(ACF).map((k) => `<button class="chip" data-af="${k}">${k === "auto" ? "Fan auto" : ACF[k]}</button>`).join("")}</div>`;
    b.querySelectorAll("[data-am]").forEach((e) => cls(e, "on", A.on && e.dataset.am === A.mode)); b.querySelectorAll("[data-af]").forEach((e) => cls(e, "on", A.on && e.dataset.af === A.fan)); this.q(".l-f").dataset.f = A.fan;
  }
  climate(s, d) { return this.act("climate", s, d || {}, this.cl).then((ok) => { if (!ok) { this.ov.ac = null; this.derive(); this.paintAir(); } return ok; }); }
  // Pressing Mode or Fan several times sends only the last choice.
  acMode(m, btn) { this.fire(btn); this.acPut({ on: true, mode: m, until: Date.now() + 9000 }); clearTimeout(this.amt); this.amt = setTimeout(() => this.climate("set_hvac_mode", { hvac_mode: m }), 750); }
  acFan(f, btn) { if (!this.S.ac.on) return this.say("Turn the air conditioner on first"); this.fire(btn); this.acPut({ fan: f, until: Date.now() + 9000 }); clearTimeout(this.aft); this.aft = setTimeout(() => this.climate("set_fan_mode", { fan_mode: f }), 750); }
  paintTimer() {
    const e = this.S.ac ? this.S.ac.ends : 0, has = !!this.ent.timer, box = this.q(".tmr"); const left = e ? Math.max(0, (e - Date.now()) / 1000) : 0; box.style.display = has && (left || this.S.ac.on) ? "" : "none"; txt(this.q(".lb2"), left ? `OFF ${Math.floor(left / 3600)}:${pad2(Math.floor((left % 3600) / 60))}` : hhmm(new Date())); if (!has) return;
    const c = box.querySelector(".chips"), k = left ? "on" : "off"; if (c.dataset.k !== k) { c.dataset.k = k; c.innerHTML = left ? '<button class="chip on" data-tm="0">Cancel timer</button>' : [["30 min", 30], ["1 hour", 60], ["2 hours", 120], ["4 hours", 240]].map((x) => `<button class="chip" data-tm="${x[1]}">${x[0]}</button>`).join(""); } txt(this.q(".th"), left ? `Turns off in ${left >= 3600 ? Math.floor(left / 3600) + " h " : ""}${Math.ceil((left % 3600) / 60)} min` : "Turn off in");
  }
  roll(t) { const set = (v) => { const s = v == null ? "--" : String(v); this.qa(".u-disp,.l-t").forEach((e) => setSegs(e, s)); txt(this.q(".tmp"), v == null ? "\u2013" : v + "\u00b0"); this.rv = v; }; clearInterval(this.rt); if (t == null || this.rv == null || Math.abs(this.rv - t) > 14) return set(t); if (this.rv === t) return; this.rt = setInterval(() => { set(this.rv + Math.sign(t - this.rv)); if (this.rv === t) clearInterval(this.rt); }, 62); }
  audio() { if (!this.beeps) return; try { this.au = this.au || new (window.AudioContext || window.webkitAudioContext)(); if (this.au.state === "suspended") this.au.resume(); } catch (e) { this.au = null; } }
  beep(on) {
    const A = this.au; if (!A || !this.beeps || A.state !== "running") return; const tone = (f, at, len) => { const o = A.createOscillator(), g = A.createGain(), t = A.currentTime + at; o.frequency.value = f; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.045, t + 0.008); g.gain.setValueAtTime(0.045, t + len - 0.025); g.gain.linearRampToValueAtTime(0, t + len); o.connect(g); g.connect(A.destination); o.start(t); o.stop(t + len + 0.02); };
    tone(2060, 0.01, 0.1); if (!on) tone(1545, 0.15, 0.16);
  }
  paintBeep() { const e = this.q(".bp"); cls(e, "on", this.beeps); e.setAttribute("aria-checked", this.beeps); }
  fire(btn, then) {
    this.audio();
    const u = this.q(this.view === "climate" ? ".unit.big" : ".unit.mini"), R = this.q(".remote"), a = (e, y) => { const b = e.getBoundingClientRect(), o = this.skyBox(); return [(b.left + b.width / 2 - o.left) / this.W, (b.top + b.height * y - o.top) / this.SH]; };
    R.classList.add("fire", "glow"); clearTimeout(this.g1); clearTimeout(this.g2); this.g1 = setTimeout(() => R.classList.remove("fire"), 240); this.g2 = setTimeout(() => R.classList.remove("glow"), 6500); this.fly = Date.now() + (this.live.L.air || this.lite ? 400 : 60);
    const from = this.view === "climate" ? a(this.q(".r-ir"), 0) : a(btn, 0.5), to = a(u, 0.45); this.live.beam(from, to, () => { u.classList.add("beep"); setTimeout(() => u.classList.remove("beep"), 190); this.live.touch(to[0], to[1], 0.5); this.beep(this.S.ac.on); then && then(); });
  }
  acPut(o) { this.ov.ac = Object.assign({ at: Date.now(), until: Date.now() + 7000 }, o); Object.assign(this.S.ac, this.ov.ac, { known: true }); this.paintAir(); }
  acPower(btn) { if (this.cl) { if (this.S.ac.dead) return this.say("The infrared hub is offline. Check its power and Wi-Fi"); const go = !this.S.ac.on; this.fire(btn); if (!go && this.S.ac.ends) this.acTimer(0); clearTimeout(this.at); clearTimeout(this.amt); clearTimeout(this.aft); this.acPut({ on: go, at: Date.now() }); return this.climate(go ? "turn_on" : "turn_off"); } const on = !this.S.ac.on, id = on ? this.c.air_on : this.c.air_off; if (!id) return this.say("Add the air conditioner scenes to the panel first"); this.fire(btn); if (!on && this.S.ac.ends) this.acTimer(0); this.acPut({ on, temp: this.S.ac.temp, set: false }); this.act("scene", "turn_on", {}, id); }
  acTemp(t, btn) {
    const s = this.stops.find((x) => x.t === t); if (!s) return; if (this.cl) { if (this.S.ac.dead) return this.say("The infrared hub is offline. Check its power and Wi-Fi"); if (this.S.ac.mode === "fan_only" && this.S.ac.on) return this.say("Fan mode has no temperature"); if (!this.S.ac.on) this.at0 = true; const from = this.at0; this.fire(btn); this.acPut({ on: true, temp: t, until: Date.now() + 9000 }); clearTimeout(this.at); this.at = setTimeout(() => { this.at0 = false; this.climate("set_temperature", from ? { temperature: t, hvac_mode: this.S.ac.mode } : { temperature: t }); }, 650); return; } const was = this.S.ac.on; this.fire(btn); this.acPut({ on: true, temp: t, set: true }); clearTimeout(this.at);
    const send = () => { if (!was && this.c.air_on) { this.act("scene", "turn_on", {}, this.c.air_on); setTimeout(() => this.act("scene", "turn_on", {}, s.id), 1300); } else this.act("scene", "turn_on", {}, s.id); }; this.at = setTimeout(send, 520); // wait for the last press, then send once
  }
  acStep(d, btn) { const s = this.stops, cur = this.S.ac.temp; if (!s.length) return this.say("Name Tuya scenes 20, 22 or 24 first"); let n = cur == null ? s[d > 0 ? s.length - 1 : 0] : d > 0 ? s.find((x) => x.t > cur) : s.slice().reverse().find((x) => x.t < cur); if (!n) { if (!this.S.ac.on) n = s.find((x) => x.t === cur); else return this.say(`${cur}\u00b0 is the ${d > 0 ? "highest" : "lowest"}${this.cl ? "" : " you have in Tuya"}`); } this.acTemp(n.t, btn); }
  acTimer(min) { const t = this.ent.timer; if (!t) return; if (!min) { this.act("timer", "cancel", {}, t); this.S.ac.ends = 0; } else { this.act("timer", "start", { duration: `${pad2(Math.floor(min / 60))}:${pad2(min % 60)}:00` }, t); this.S.ac.ends = Date.now() + min * 6e4; } this.paintTimer(); }

  /* ---------- tv ---------- */
  paintTv() { const t = this.S.tv; if (!t) return; cls(this.q(".tvt"), "on", t.on); const n = APPS[t.app] || (t.app ? t.app.split(".").pop().replace(/^./, (x) => x.toUpperCase()) : "On"); this.qa(".tva").forEach((e) => txt(e, t.on ? n : t.dead ? "Off or asleep" : "Off")); this.live.to.tA = t.on ? (this.view === "tvv" ? 0.8 : this.view === "home" ? 0.34 : 0.05) : 0; }
  key(k) { const t = this.S.tv; if (!t.on && k !== "POWER") return this.say("The TV is off. Use its power button first"); return this.act("remote", "send_command", { command: k }, this.c.tv_state); }
  tvPower() { const on = this.S.tv.on; this.ov.tv = { on: !on, until: Date.now() + 9000 }; this.S.tv.on = !on; this.paintTv(); if (on) this.act("remote", "turn_off", {}, this.c.tv_state); else if (this.c.tv) this.act("scene", "turn_on", {}, this.c.tv); else this.act("remote", "turn_on", {}, this.c.tv_state); setTimeout(() => { this.derive(); this.paintTv(); }, 9200); }

  /* ---------- weather ---------- */
  paintSky() {
    const s = this.S.sky, k = SKY[s.kind] || ["", "cloud"], el = this.S.sun.el, day = el > -2, ic = k[1] === "sun" && !day ? "moon" : k[1]; const wi = this.q(".wi"); if (wi.dataset.i !== ic) { wi.dataset.i = ic; wi.innerHTML = I(ic); } txt(this.q(".wt"), s.t == null ? "" : `${Math.round(s.t)}\u00b0 ${!day && k[0] === "Sunny" ? "Clear" : k[0]}${s.hum != null ? `, ${Math.round(s.hum)}% humidity` : ""}`);
    const [a, b] = skyColors(el, k[1]); this.live.to.sA = a; this.live.to.sB = b; this.live.wx.kind = k[1]; this.live.wx.stars = el < -5 ? (k[1] === "moon" || k[1] === "sun" ? 1 : k[1] === "partly" ? 0.5 : 0.12) : 0; const al = this.q(".alarm"), h = this.S.alarm > Date.now() ? I("bell") + hhmm(new Date(this.S.alarm)) : ""; if (al.dataset.h !== h) { al.dataset.h = h; al.innerHTML = h; } this.drawRibbon();
  }
  forecasts() {
    const w = this.c.weather, cn = this.h && this.h.connection; if (this.subs || !w || !cn) return; this.subs = []; const sub = (type, fn) => { const p = cn.subscribeMessage((e) => { fn((e && e.forecast) || []); }, { type: "weather/subscribe_forecast", forecast_type: type, entity_id: w }); p.catch(() => type === "hourly" && this.q(".ribbon").classList.add("no")); this.subs.push(p); };
    sub("hourly", (f) => { cls(this.q(".ribbon"), "no", f.length < 6); this.hours = f.slice(0, 26).map((x) => ({ d: new Date(x.datetime), t: x.temperature, c: x.condition, r: x.precipitation || 0 })); this.drawRibbon(); });
    sub("daily", (f) => { const t = new Date().toDateString(); this.q(".days").innerHTML = f.filter((x) => new Date(x.datetime).toDateString() !== t).slice(0, 4).map((x) => { const k = SKY[x.condition] || ["", "cloud"]; return `<div class="day">${I(k[1])}<span>${new Date(x.datetime).toLocaleDateString("en-GB", { weekday: "short" })}</span><b>${Math.round(x.temperature)}\u00b0<span>${x.templow == null ? "" : Math.round(x.templow) + "\u00b0"}</span></b></div>`; }).join(""); if (this.layout === "phone") this.size(); });
  }
  drawRibbon() {
    const box = this.q(".ribbon"), H = this.hours, W = box.clientWidth, h = box.clientHeight; if (!H || H.length < 6 || !W) return; const pt = 30, pb = 30, x0 = 6, x1 = W - 8, ts = H.map((p) => p.t), lo = Math.min(...ts), hi = Math.max(...ts), t0 = +H[0].d, t1 = +H[H.length - 1].d, X = (t) => x0 + ((t - t0) / (t1 - t0)) * (x1 - x0), Y = (v) => pt + (1 - (v - lo) / Math.max(3, hi - lo)) * (h - pt - pb);
    const P = H.map((p) => [X(+p.d), Y(p.t)]); let d = `M${P[0][0].toFixed(1)},${P[0][1].toFixed(1)}`; for (let i = 0; i < P.length - 1; i++) { const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(P.length - 1, i + 2)]; d += `C${(b[0] + (c[0] - a[0]) / 6).toFixed(1)},${(b[1] + (c[1] - a[1]) / 6).toFixed(1)} ${(c[0] - (e[0] - b[0]) / 6).toFixed(1)},${(c[1] - (e[1] - b[1]) / 6).toFixed(1)} ${c[0].toFixed(1)},${c[1].toFixed(1)}`; }
    const base = h - 20, S = this.S.sun || {}, day = this.S.sun && this.S.sun.el > -1, cx = (t) => clamp(X(t), x0, x1); let bar = `<path class="dk" d="M${x0},${base}H${x1}"/>`; if (S.rise && S.set) { const seg = day ? [[x0, cx(S.set)], [cx(S.rise), x1]] : [[cx(S.rise), S.set > S.rise ? cx(S.set) : x1]]; bar += seg.filter((s) => s[1] - s[0] > 3).map((s) => `<path class="dl" d="M${s[0].toFixed(1)},${base}H${s[1].toFixed(1)}"/>`).join(""); }
    const i = this.scrub, p = i == null ? P[0] : P[i], near = (t) => i != null && Math.abs(X(t) - p[0]) < 46, lab = [[S.rise, "sunrise "], [S.set, "sunset "]].filter((s) => s[0] > t0 && s[0] < t1 && !near(s[0])).map((s) => `<text x="${clamp(X(s[0]), 46, W - 46).toFixed(1)}" y="${h - 1}">${s[1]}${hhmm(new Date(s[0]))}</text>`).join("");
    const wet = H.map((q, n) => (q.r > 0.05 ? `<circle class="wet" cx="${P[n][0].toFixed(1)}" cy="${base - 8}" r="${(1.6 + Math.min(3, q.r)).toFixed(1)}"/>` : "")).join(""), pk = ts.indexOf(hi), pm = ts.indexOf(lo), mark = i == null ? [pk, pm].map((n) => (Math.abs(P[n][0] - P[0][0]) < 30 ? "" : `<text x="${clamp(P[n][0], 16, W - 16).toFixed(1)}" y="${(P[n][1] - 11).toFixed(1)}">${Math.round(ts[n])}\u00b0</text>`)).join("") : "";
    const tip = i == null ? "" : `<line class="cur" x1="${p[0].toFixed(1)}" x2="${p[0].toFixed(1)}" y1="22" y2="${base}"/><text class="tip" x="${clamp(p[0], 78, W - 78).toFixed(1)}" y="13">${hhmm(H[i].d)}, ${Math.round(H[i].t)}\u00b0 ${(SKY[H[i].c] || [""])[0]}</text><text x="${clamp(p[0], 26, W - 26).toFixed(1)}" y="${h - 1}">${H[i].d.toLocaleDateString("en-GB", { weekday: "short" })}</text>`;
    box.innerHTML = `<svg viewBox="0 0 ${W} ${h}"><defs><linearGradient id="rgl" x1="0" x2="1"><stop offset="0" stop-color="#fbf4ea"/><stop offset="1" stop-color="#fbf4ea" stop-opacity=".35"/></linearGradient><linearGradient id="rga" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#fff2df" stop-opacity=".2"/><stop offset="1" stop-color="#fff2df" stop-opacity="0"/></linearGradient></defs><path class="ar" d="${d}L${P[P.length - 1][0]},${base}L${P[0][0]},${base}Z"/>${bar}${wet}<path class="ln" d="${d}"/>${mark}${lab}${tip}<circle class="dot" cx="${p[0].toFixed(1)}" cy="${p[1].toFixed(1)}" r="5"/></svg>`;
  }

  /* ---------- moving between screens ---------- */
  go(name, from) {
    if (name === this.view) return; this.quiet = performance.now() + 620; const pv = this.view, hero = { stripv: ".led.big", player: ".sleeve", climate: ".unit.big", lampv: ".lampv .tank", tvv: ".pad" }, src = { stripv: ".rgb .led", player: ".music", climate: ".unit.mini", lampv: ".home .tank", tvv: ".tvt" }, k = name === "home" ? pv : name, A = this.q(name === "home" ? hero[k] : src[k]), ra = A && A.getBoundingClientRect(); if (this.layout === "phone" && name !== "home") this.sy = scrollY;
    this.room.scrollLeft = 0; this.view = name; this.qa(".v").forEach((v) => cls(v, "on", v.classList.contains(name))); if (this.layout === "phone") { this.size(); scrollTo(0, name === "home" ? this.sy || 0 : 0); } const B = this.q(name === "home" ? src[k] : hero[k]);
    if (B && ra && B.animate && this.live.level) { const rb = B.getBoundingClientRect(), s = this.scale, z = Math.max(ra.width / rb.width, 0.12), dx = (ra.left + ra.width / 2 - rb.left - rb.width / 2) / s, dy = (ra.top + ra.height / 2 - rb.top - rb.height / 2) / s, base = getComputedStyle(B).transform; if (rb.width) B.animate([{ transform: `translate(${dx}px,${dy}px) scale(${z})`, opacity: 0.35 }, { transform: base === "none" ? "none" : base, opacity: 1 }], { duration: 560, easing: EASE }); }
    this.paintTv(); this.aim(true); setTimeout(() => this.aim(true), 620);
  }
  skyBox() { return this.q(".sky").getBoundingClientRect(); }
  // Point the light, the air and the sound at the things on screen that make them.
  aim(jump) {
    if (!this.W) return; const o = this.skyBox(), v = this.view, at = (s, fx, fy) => { const e = this.q(s); if (!e) return null; const b = e.getBoundingClientRect(); return b.width ? [(b.left + b.width * fx - o.left) / this.W, (b.top + b.height * fy - o.top) / this.SH, (b.width / 2 / this.W) * 0.9] : null; }, T = this.live.to, f = (k, x) => (x ? (T[k] = [x[0], x[1]]) : 0), home = v === "home", rest = this.resting;
    f("lP", v === "lampv" ? at(".disc", 0.5, 0.5) : home ? at(".home .tank", 0.62, 0.2) : [0.5, -0.05]); f("mP", v === "player" ? at(".sleeve", 0.62, 0.5) : home ? at(".music", 0.6, 0.62) : null); f("tP", v === "tvv" ? at(".pad", 0.5, 0.5) : home ? at(".tvt", 0.2, 0.5) : null);
    const a = v === "climate" ? at(".big .u-slot", 0.5, 0.8) : home ? at(".mini .u-slot", 0.5, 0.8) : null; if (a) { T.aP = [a[0], a[1]]; T.aW = a[2]; if (jump && this.live.now.aA < 0.05) { this.live.now.aP = [a[0], a[1]]; this.live.now.aW = a[2]; } } const on = this.airOn; T.aA = on ? (v === "climate" ? 1 : home ? 0.62 : 0.1) : 0; if (rest) { T.aA *= 0.5; T.aP = [0.5, -0.06]; T.aW = 0.3; } T.dim = this.nightMode ? 0.2 : rest ? 0.8 : this.hold ? 1 - this.hold * 0.72 : 1; if (this.S.music) { const m = this.S.music, b = m.playing ? 0.85 : m.has ? 0.34 : this.wait ? 0.5 : 0.1; T.mA = v === "player" ? (m.playing ? 1.05 : 0.5) : home || rest ? b : b * 0.45; }
  }

  /* ---------- resting and night ---------- */
  rest(night) { this.resting = true; this.nightMode = !!night; this.tellApp(); this.room.classList.add("asleep"); const r = this.q(".rest"); r.classList.add("on"); cls(r, "dark", night); r.classList.toggle("ctl", !!night); clearTimeout(this.ctl); if (night) this.ctl = setTimeout(() => r.classList.remove("ctl"), 14000); this.paintRest(); this.aim(); }
  tellApp() { try { window.RoomGlowApp && window.RoomGlowApp.night(!!this.nightMode); } catch (e) { /* not in the app */ } }
  wake() { this.resting = false; this.nightMode = false; this.tellApp(); this.room.classList.remove("asleep"); this.lastTouch = Date.now(); this.q(".rest").classList.remove("on", "ctl"); this.aim(); }
  paintRest() {
    const d = new Date(), m = this.S.music || {}, s = this.S.sky || {}; txt(this.q(".rt"), hhmm(d)); txt(this.q(".r1"), d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })); const p = []; if (s.t != null) p.push(`${Math.round(s.t)}\u00b0 ${(SKY[s.kind] || [""])[0]}`); if (this.S.alarm > Date.now()) p.push(`alarm ${hhmm(new Date(this.S.alarm))}`); if (this.S.ac && this.S.ac.ends) p.push(`air off at ${hhmm(new Date(this.S.ac.ends))}`); txt(this.q(".r2"), p.join(", "));
    const rm = this.q(".rm"), k = m.playing && !this.nightMode ? m.title + this.artU : ""; if (rm.dataset.k !== k) { rm.dataset.k = k; rm.innerHTML = ""; if (k) { if (this.artU) { const i = new Image(); i.alt = ""; i.src = this.artU; rm.appendChild(i); } const t = document.createElement("div"); t.dir = "auto"; t.textContent = m.title; const a = document.createElement("span"); a.textContent = m.artist; t.appendChild(a); rm.appendChild(t); } }
    this.q(".rs").style.display = m.playing ? "" : "none"; this.q(".nc .slp").style.display = m.playing ? "" : "none"; txt(this.q(".wk b"), `${pad2(Math.floor(this.wakeAt / 60))}:${pad2(this.wakeAt % 60)}`);
  }
  goodNight() { if (this.S.strip && this.S.strip.on) this.strip(false, {}, {}, true); if (this.S.ac && this.S.ac.ends) this.acTimer(0); if (this.c.night) { this.act("script", "turn_on", {}, this.c.night); if (this.cl && this.S.ac.on) this.act("climate", "turn_off", {}, this.cl); } else { this.act("light", "turn_off", {}, this.c.light); this.c.air_off && this.act("scene", "turn_on", {}, this.c.air_off); } if (this.S.ac) this.acPut({ on: false }); this.lv = 0; this.holdL = Date.now() + 3000; this.paintLamp(); this.go("home"); this.rest(true); }
  setAlarm() { const h = Math.floor(this.wakeAt / 60), m = this.wakeAt % 60, t = `${h % 12 || 12}:${pad2(m)} ${h < 12 ? "am" : "pm"}`; store.set("alarm", this.wakeAt); this.voice(`set an alarm for ${t}`, `Asked Echo for a ${pad2(h)}:${pad2(m)} alarm`); }
  mood(k, el) {
    el.classList.remove("hit"); void el.offsetWidth; el.classList.add("hit"); const b = el.getBoundingClientRect(), o = this.skyBox(); this.live.touch((b.left + 30 - o.left) / this.W, (b.top + b.height / 2 - o.top) / this.SH, 1.4); const lamp = (d, v, rgb) => { this.lv = v; this.holdL = this.holdC = Date.now() + 1800; this.rgbC = rgb; this.paintLamp(); this.light(d); }, m = this.S.music;
    const M = this.U.moods.find((x) => x.k === k), L = this.S.lamp; if (!M) return;
    if (!M.b) this.dim(0, true); else if (M.col === "fx") lamp(L.list.length ? { brightness_pct: M.b, effect: L.list.find((x) => /party/i.test(x)) || L.list[0] } : { brightness_pct: M.b, hs_color: [300, 85] }, M.b, [255, 90, 190]); else if (M.col[0] === "#") { const hs = hex2hs(M.col); lamp({ brightness_pct: M.b, hs_color: hs }, M.b, hs2rgb(hs[0], hs[1])); } else lamp({ brightness_pct: M.b, color_temp_kelvin: +M.col }, M.b, k2rgb(+M.col));
    if (M.pause && m && m.playing) this.media("media_pause"); if (M.say) this.askFor(`play ${M.say} on Spotify`, M.say); if ((M.tv === "on" && !this.S.tv.on) || (M.tv === "off" && this.S.tv.on)) this.tvPower();
  }

  /* ---------- plumbing ---------- */
  async act(d, s, data, id) { if (!this.h) return false; try { await this.h.callService(d, s, data || {}, id ? { entity_id: id } : undefined, false); return true; } catch (e) { this.say(/not.*found|unavailable/i.test(String(e && e.message)) ? "That device isn't reachable right now" : "Home Assistant couldn't do that. Try again"); return false; } }
  say(t) { const e = this.q(".toast"); e.textContent = t; e.classList.add("on"); clearTimeout(this.tt); this.tt = setTimeout(() => e.classList.remove("on"), 3200); }
  clock(first) {
    const d = new Date(), s = hhmm(d).replace(":", ""), b = this.qa(".time b"); if (this.tm !== s) { b.forEach((e, i) => { if (e.textContent !== s[i]) { e.textContent = s[i]; if (!first) { e.classList.remove("n"); void e.offsetWidth; e.classList.add("n"); } } }); this.tm = s; txt(this.q(".date"), d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long" })); if (this.resting) this.paintRest(); this.S.sky && this.paintSky(); if (this.resting) this.q(".rc").style.transform = `translate(${(Math.sin(d.getMinutes() * 1.9) * 3).toFixed(1)}vw,${(Math.cos(d.getMinutes() * 1.3) * 3).toFixed(1)}vh)`; }
    cls(this.q(".time i"), "tk", d.getSeconds() % 2); if (this.S.ac && (this.S.ac.ends || first || d.getSeconds() === 0)) { if (this.S.ac.ends && this.S.ac.ends < Date.now()) this.S.ac.ends = 0; this.paintTimer(); } this.progress(); if (this.wait) this.paintMusic();
    const idle = +this.c.idle; if (idle && !this.preview && !this.resting && Date.now() - this.lastTouch > idle * 1000 && this.layout !== "phone" && !document.hidden) this.rest(this.S.sun && this.S.sun.el < -4 && this.S.lamp && !this.S.lamp.on && !(this.S.tv && this.S.tv.on) && !(this.S.music && this.S.music.playing));
  }
  frame(t) {
    const L = this.live.L, gap = 1000 / L.fps; if (!this.last) this.last = t; if (t - this.last < gap - 5) { this.lr = t; return; } const dt = Math.min(0.09, (t - this.last) / 1000), rafGap = t - (this.lr || t); this.lr = t; this.last = t; if (document.hidden) return;
    this.live.frame(dt); if (this.view === "home" || this.view === "lampv") this.liq.forEach((q, i) => { if ((i === 0) === (this.view === "home")) q.step(dt, !this.live.level); });
    if (this.c.quality == null && this.live.level && t - (this.t0 = this.t0 || t) > 9000) { this.slow = this.slow * 0.97 + (rafGap > 52 ? 0.03 : 0); if (this.slow > 0.55) { this.slow = 0; if (this.live.level < 3 && this.c.lite == null) { store.set("lite", "1"); return this.setLite(); } this.live.setLevel(this.live.level - 1); store.set("level", this.live.level); cls(this.room, "still", this.live.level === 0); } }
  }

  /* ---------- touch ---------- */
  slide(el, o) { let on = false; const v = (e) => { const b = el.getBoundingClientRect(); return clamp((e.clientX - b.left) / b.width); }; el.addEventListener("pointerdown", (e) => { on = true; el.setPointerCapture(e.pointerId); el.classList.add("drag"); o.move(v(e), false); }); el.addEventListener("pointermove", (e) => on && o.move(v(e), false)); const up = (e) => { if (!on) return; on = false; el.classList.remove("drag"); o.move(v(e), true); }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("keydown", (e) => { const d = { ArrowRight: 0.05, ArrowUp: 0.05, ArrowLeft: -0.05, ArrowDown: -0.05 }[e.key]; if (d) { e.preventDefault(); o.move(clamp(o.get() + d), true); } }); }
  wire() {
    const R = this.room, frac = (e) => { const b = this.skyBox(); return [(e.clientX - b.left) / this.W, (e.clientY - b.top) / this.SH]; };
    ["pointerup", "pointercancel"].forEach((k) => addEventListener(k, () => { this.touching = false; }, true));
    if (!this.preview) window.rgStrip = (k) => this.stripLink(k);
    if (!this.preview) window.rgBattery = (v, c) => this.battery(v, c);
    if (!this.preview) window.rgBack = () => { if (location.pathname.startsWith("/panel-settings")) { NAV("/home-tablet/home"); return 1; } if (this.resting) { this.wake(); return 1; } if (this.view !== "home") { this.go("home"); return 1; } return 0; };
    R.addEventListener("pointerdown", (e) => { this.lastTouch = Date.now(); this.touching = true; const f = frac(e); this.pp = f; this.live.touch(f[0], f[1], e.target.closest(".t,button,.disc,.pad,input") ? 0.45 : 1); }, true);
    R.addEventListener("pointermove", (e) => { const f = frac(e); if (this.pp && (e.buttons || e.pointerType === "mouse")) this.live.stir(f[0], f[1], (f[0] - this.pp[0]) * this.W, (f[1] - this.pp[1]) * this.H); this.pp = f; if (e.buttons) this.lastTouch = Date.now(); if (this.view === "player") { this.style.setProperty("--tx", ((f[0] - 0.25) * 1.6).toFixed(3)); this.style.setProperty("--ty", ((f[1] - 0.5) * 1.6).toFixed(3)); } });
    // buttons
    R.addEventListener("click", (e) => {
      const b = e.target.closest("button"), d = b ? b.dataset : {};
      if (b) {
        if (b.classList.contains("bk")) return this.go("home"); if (d.go) return this.go(d.go); if (b.classList.contains("go")) return this.spotify();
        if (b.classList.contains("pp")) { const m = this.S.music; return m && m.has ? this.media(m.playing ? "media_pause" : "media_play") : this.spotify(); } if (d.m) return this.media(d.m); if (b.classList.contains("mu")) return this.media("volume_mute", { is_volume_muted: !this.S.music.muted });
        if (d.say) return this.askFor(d.say, b.textContent.replace(/^More /, "")); if (b.classList.contains("syncs")) return this.setFollowStrip(!this.U.strip.follow); if (d.fs) { this.sPal = ""; this.saveStrip({ style: d.fs }); return this.followStrip(); } if (b.classList.contains("sync")) return this.setFollow(!this.follow); if (b.classList.contains("slp")) return this.voice("set a sleep timer for 30 minutes", "Music will stop in 30 minutes");
        if (b.classList.contains("bp")) { this.beeps = !this.beeps; store.set("beep", this.beeps ? "1" : "0"); this.audio(); this.beep(true); return this.paintBeep(); }
        if (b.classList.contains("rgo")) return this.S.strip && !this.S.strip.dead ? this.go("stripv") : app() && app().pairStrip ? app().pairStrip() : null; if (b.classList.contains("spw")) return this.strip(!(this.S.strip && this.S.strip.on), {}, {}, true); if (d.sc) { const c = STRIP[+d.sc][1]; return this.strip(true, { rgb_color: c }, { rgb: c, fx: "" }, true); } if (d.sf) return this.mode(+d.sf); if (d.sn) { const o = this.mord || [], at = this.msel == null ? -1 : this.msel; return this.mode(o[at < 0 ? (d.sn > 0 ? 0 : o.length - 1) : (at + +d.sn + o.length) % o.length]); } if (d.mg) { this.mg = d.mg; return this.paintStrip(); } if (d.st) { this.stab = d.st; this.paintStrip(); return this.showMode(); }
        if (b.classList.contains("acp")) return this.acPower(b); if (d.step) return this.acStep(+d.step, b); if (d.q) { if (d.q[0] === "x") { this.fire(b); return this.act("scene", "turn_on", {}, d.q.slice(1)); } if (d.q === "am" || d.q === "af") { if (this.S.ac.dead) return this.say("The infrared hub is offline. Check its power and Wi-Fi"); const L = Object.keys(d.q === "am" ? ACM : ACF), c = d.q === "am" ? this.S.ac.mode : this.S.ac.fan, n = L[(L.indexOf(c) + 1) % L.length]; return d.q === "am" ? this.acMode(this.S.ac.on ? n : c, b) : this.acFan(n, b); } if (d.q === "tm") { if (!this.S.ac.on && !this.S.ac.ends) return this.say("Turn the air conditioner on first"); const L = [30, 60, 120, 240, 0], left = this.S.ac.ends ? (this.S.ac.ends - Date.now()) / 6e4 : -1, n = left < 0 ? 0 : L.findIndex((x) => x > left + 1); this.fire(b); return this.acTimer(L[n < 0 ? 4 : n]); } return this.acTemp(+d.q.slice(1), b); } if (d.tm) return this.acTimer(+d.tm); if (d.am || d.af) return this.S.ac.dead ? this.say("The infrared hub is offline. Check its power and Wi-Fi") : d.am ? this.acMode(d.am, b) : this.acFan(d.af, b);
        if (b.classList.contains("tvp")) return this.tvPower(); if (d.app) return this.S.tv.on ? this.act("remote", "turn_on", { activity: LAUNCH[+d.app][1] }, this.c.tv_state).then((ok) => ok && this.say(`Opening ${LAUNCH[+d.app][0]}`)) : this.say("The TV is off. Use its power button first"); if (d.k && d.r == null) return this.key(d.k);
        if (b.classList.contains("more")) return this.go("lampv");
        if (d.pre) { const p = PRESETS[+d.pre][1]; this.lv = p.b; this.holdL = Date.now() + 1800; this.qa("[data-pre]").forEach((x) => cls(x, "on", x === b)); return this.tint(p.k ? { color_temp_kelvin: p.k, brightness_pct: p.b } : { hs_color: p.hs, brightness_pct: p.b }, p.k ? k2rgb(p.k) : hs2rgb(p.hs[0], p.hs[1]), true); } if (d.fx) return this.light({ effect: b.classList.contains("on") ? "Off" : d.fx });
        if (d.mood) return this.mood(d.mood, b); if (d.pc) return this.pcSay(d.pc); if (d.cu) return this.custom(d.cu, b); if (b.classList.contains("gear")) return NAV("/panel-settings/main"); if (b.classList.contains("upd")) { txt(b.querySelector("b"), "Installing"); return install(this.h, this.up).then(() => cls(b, "on", false)).catch(() => { this.offer(this.up); this.say("The update did not finish. Try again later"); }); } if (b.classList.contains("fs")) return this.kiosk(!this.kio);
        if (d.al) { this.wakeAt = (this.wakeAt + +d.al + 1440) % 1440; return this.paintRest(); } if (b.classList.contains("set")) return this.setAlarm(); if (b.classList.contains("rs")) return this.media("media_stop"); if (b.classList.contains("wake")) return this.wake(); return;
      }
      const rb = e.target.closest(".rgb"); if (rb) return this.rgbTap(rb); const g = e.target.closest("[data-go]"); if (g && !(this.noClick > Date.now())) this.go(g.dataset.go);
    });
    const rest = this.q(".rest"); rest.addEventListener("click", (e) => { if (e.target.closest("button")) return; e.stopPropagation(); if (!this.nightMode) return this.wake(); if (rest.classList.contains("ctl")) return this.wake(); rest.classList.add("ctl"); clearTimeout(this.ctl); this.ctl = setTimeout(() => rest.classList.remove("ctl"), 9000); });
    // swipe a cover to change the song; tap the big one to pause it
    const swipe = (el, parts, tap) => {
      let x0 = 0, y0 = 0, on = false, dx = 0; const mv = (x, t) => parts().forEach((n) => { n.style.transition = t ? "" : "none"; n.style.translate = x ? x + "px 0" : ""; });
      el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; on = true; dx = 0; x0 = e.clientX; y0 = e.clientY; });
      el.addEventListener("pointermove", (e) => { if (!on) return; const d = e.clientX - x0; if (!dx && Math.abs(d) < 10) return; if (!dx && Math.abs(e.clientY - y0) > Math.abs(d)) { on = false; return; } if (!dx) try { el.setPointerCapture(e.pointerId); } catch (x) { /* already gone */ } dx = d || 0.01; const m = this.S.music; mv((m && m.has ? d : d * 0.2) / this.scale, false); });
      const up = (e) => { if (!on) return; on = false; if (!dx) { if (e.type === "pointerup" && tap) tap(); return; } this.noClick = Date.now() + 350; const m = this.S.music, far = Math.abs(dx) > 70 * this.scale && m && m.has && e.type === "pointerup", s = Math.sign(dx), x = dx / this.scale; mv(0, true); if (!far) { parts().forEach((n) => n.animate && n.animate([{ translate: x + "px 0" }, { translate: "0 0" }], { duration: 320, easing: EASE })); return; }
        this.media(s < 0 ? "media_next_track" : "media_previous_track"); parts().forEach((n) => n.animate && n.animate([{ translate: x + "px 0", opacity: 1 }, { translate: s * 330 + "px 0", opacity: 0, offset: 0.38, easing: "steps(1,end)" }, { translate: -s * 220 + "px 0", opacity: 0, offset: 0.44, easing: EASE }, { translate: "0 0", opacity: 1 }], { duration: 760, easing: "ease-in" })); };
      el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("dragstart", (e) => e.preventDefault());
    };
    swipe(this.q(".sleeve"), () => [this.q(".sleeve")], () => { const m = this.S.music; m && m.has ? this.media(m.playing ? "media_pause" : "media_play") : this.spotify(); }); swipe(this.q(".music"), () => this.S.music && this.S.music.has ? this.qa(".music .mt,.music .ma,.music .cov") : []);
    // lamp tanks: tap to switch, drag to pour light in or out
    this.tankEls.forEach((el, i) => { let y0 = 0, l0 = 0, on = false, mv = false, ly = 0; el.addEventListener("pointerdown", (e) => { if (e.target.closest("button")) return; on = true; mv = false; y0 = ly = e.clientY; l0 = this.lv || 0; el.setPointerCapture(e.pointerId); }); el.addEventListener("pointermove", (e) => { if (!on) return; if (!mv && Math.abs(e.clientY - y0) < 7) return; mv = true; this.dragL = true; this.liq[i].kick(Math.abs(e.clientY - ly) * 0.012); ly = e.clientY; this.dim(clamp(l0 + ((y0 - e.clientY) / el.getBoundingClientRect().height) * 104, 0, 100), false); }); const up = (e) => { if (!on) return; on = false; this.dragL = false; if (mv) this.dim(this.lv < 2 ? 0 : this.lv, true); else if (e.type === "pointerup") { const was = this.lv > 0; this.liq[i].kick(0.9); this.lv = was ? 0 : this.wasL || 60; if (was) this.wasL = this.S.lamp.b; this.holdL = Date.now() + 1800; this.paintLamp(); this.act("light", was ? "turn_off" : "turn_on", {}, this.c.light); setTimeout(() => this.paintLamp(), 1850); } }; el.addEventListener("pointerup", up); el.addEventListener("pointercancel", up); el.addEventListener("keydown", (e) => { const d = { ArrowUp: 5, ArrowDown: -5 }[e.key]; if (d && e.target === el) { e.preventDefault(); this.dim((this.lv || 0) + d, true); } }); });
    // colour disc
    const disc = this.q(".disc"), orb = this.q(".orb"); let dc = false; const pick = (e, fin) => { const b = disc.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5, r = Math.min(0.42, Math.hypot(x, y)), a = Math.atan2(y, x), hs = [Math.round(((a * 180) / Math.PI + 360) % 360) % 360, Math.round((r / 0.42) * 100)]; orb.style.left = 50 + Math.cos(a) * r * 100 + "%"; orb.style.top = 50 + Math.sin(a) * r * 100 + "%"; disc.classList.remove("wh"); this.qa("[data-pre]").forEach((x) => cls(x, "on", false)); this.tint({ hs_color: hs }, mix3(hs2rgb(hs[0], hs[1]), [255, 255, 255], 0.05), fin); };
    disc.addEventListener("pointerdown", (e) => { dc = this.dragC = true; disc.setPointerCapture(e.pointerId); disc.classList.add("drag"); pick(e, false); }); disc.addEventListener("pointermove", (e) => dc && pick(e, false)); const du = (e) => { if (!dc) return; dc = this.dragC = false; disc.classList.remove("drag"); pick(e, true); }; disc.addEventListener("pointerup", du); disc.addEventListener("pointercancel", du);
    this.slide(this.q(".kel"), { get: () => ((this.S.lamp.k || 3000) - this.S.lamp.k0) / (this.S.lamp.k1 - this.S.lamp.k0), move: (p, fin) => { const L = this.S.lamp, k = Math.round((L.k0 + p * (L.k1 - L.k0)) / 50) * 50; this.dragK = !fin; this.q(".kel").style.setProperty("--p", p); this.qa("[data-pre]").forEach((x) => cls(x, "on", false)); this.tint({ color_temp_kelvin: k }, k2rgb(k), fin); } });
    this.slide(this.q(".hue"), { get: () => this.hueP || 0, move: (p, fin) => { this.dragH = !fin; this.hueP = p; this.hueC = hs2rgb(Math.min(359, p * 360), 100).map(Math.round); this.q(".hue").style.setProperty("--p", p); this.strip(true, { rgb_color: this.hueC }, { rgb: this.hueC, fx: "" }, fin); } });
    this.slide(this.q(".sbr"), { get: () => (this.S.strip ? this.S.strip.b / 100 : 1), move: (p, fin) => { this.dragB = !fin; const v = Math.max(1, Math.round(p * 100)); this.q(".sbr").style.setProperty("--p", v / 100); this.strip(true, { brightness_pct: v }, { b: v }, fin); } });
    this.slide(this.q(".ssp"), { get: () => (this.S.strip ? this.S.strip.sp / 100 : 0.5), move: (p, fin) => { this.dragS = !fin; const v = Math.max(1, Math.round(p * 100)); this.q(".ssp").style.setProperty("--p", v / 100); this.speed(v, fin); } });
    this.q(".rgb").addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !e.target.closest("button")) { e.preventDefault(); this.rgbTap(this.q(".rgb")); } });
    this.slide(this.q(".vol"), { get: () => (this.S.music && this.S.music.vol) || 0, move: (p, fin) => { this.dragV = !fin; this.holdV = Date.now() + 2500; p = Math.round(p * 100) / 100; this.vol(p); clearTimeout(this.vt); const s = () => { this.vs = Date.now(); this.media("volume_set", { volume_level: p }); }; const w = 320 - (Date.now() - (this.vs || 0)); fin || w <= 0 ? s() : (this.vt = setTimeout(s, w)); } });
    // forecast scrubbing
    const rb = this.q(".ribbon"); let rs = false; const sc = (e) => { if (!this.hours) return; const b = rb.getBoundingClientRect(); this.scrub = Math.round(clamp((e.clientX - b.left) / b.width) * (this.hours.length - 1)); this.drawRibbon(); }; rb.addEventListener("pointerdown", (e) => { rs = true; rb.setPointerCapture(e.pointerId); sc(e); }); rb.addEventListener("pointermove", (e) => rs && sc(e)); const re = () => { rs = false; clearTimeout(this.st); this.st = setTimeout(() => { this.scrub = null; this.drawRibbon(); }, 1800); }; rb.addEventListener("pointerup", re); rb.addEventListener("pointercancel", re);
    // hold for good night: the room darkens under your finger
    const n = this.q(".night"); let hs = 0, hr = 0; const step = () => { this.hold = clamp((performance.now() - hs) / 950); n.style.setProperty("--h", this.hold); this.live.to.dim = 1 - this.hold * 0.72; if (this.hold >= 1) { stop(); this.goodNight(); return; } hr = requestAnimationFrame(step); }, stop = () => { cancelAnimationFrame(hr); const h = this.hold; this.hold = 0; n.style.setProperty("--h", 0); if (hs && h > 0 && h < 0.35) this.say("Hold the button to say good night"); hs = 0; this.aim(); };
    n.addEventListener("pointerdown", (e) => { n.setPointerCapture(e.pointerId); hs = performance.now(); step(); }); ["pointerup", "pointercancel"].forEach((k) => n.addEventListener(k, () => hs && stop())); n.addEventListener("keydown", (e) => { if ((e.key === "Enter" || e.key === " ") && !hs && !e.repeat) { hs = performance.now(); step(); } }); n.addEventListener("keyup", () => hs && stop()); n.addEventListener("contextmenu", (e) => e.preventDefault());
    // tv pad and repeating keys
    const pad = this.q(".pad"), fg = this.q(".fing"); let p0 = null, pm = false; const arrow = (k) => { const c = { DPAD_UP: "U", DPAD_DOWN: "D", DPAD_LEFT: "L", DPAD_RIGHT: "R" }[k], el = c ? this.q(".ar." + c) : this.q(".ok"); el.classList.add("hit"); setTimeout(() => el.classList.remove("hit"), 170); if (navigator.vibrate) navigator.vibrate(8); this.key(k); }, fp = (e) => { const b = pad.getBoundingClientRect(); fg.style.transform = `translate(${(e.clientX - b.left) / this.scale}px,${(e.clientY - b.top) / this.scale}px)`; };
    pad.addEventListener("pointerdown", (e) => { p0 = [e.clientX, e.clientY]; pm = false; pad.setPointerCapture(e.pointerId); pad.classList.add("drag"); fp(e); }); pad.addEventListener("pointermove", (e) => { if (!p0) return; fp(e); const dx = e.clientX - p0[0], dy = e.clientY - p0[1], st = 54 * this.scale; if (Math.max(Math.abs(dx), Math.abs(dy)) > st) { pm = true; arrow(Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? "DPAD_RIGHT" : "DPAD_LEFT") : dy > 0 ? "DPAD_DOWN" : "DPAD_UP"); p0 = [e.clientX, e.clientY]; } });
    const pu = (e) => { if (!p0) return; pad.classList.remove("drag"); if (!pm && e.type === "pointerup") { const b = pad.getBoundingClientRect(), x = (e.clientX - b.left) / b.width - 0.5, y = (e.clientY - b.top) / b.height - 0.5; if (Math.abs(x) < 0.27 && Math.abs(y) < 0.27) arrow("DPAD_CENTER"); else arrow(Math.abs(x) > Math.abs(y) ? (x > 0 ? "DPAD_RIGHT" : "DPAD_LEFT") : y > 0 ? "DPAD_DOWN" : "DPAD_UP"); } p0 = null; }; pad.addEventListener("pointerup", pu); pad.addEventListener("pointercancel", pu);
    this.qa("[data-r]").forEach((b) => { let t = 0; const stop = () => { clearTimeout(t); t = 0; }, rep = () => { this.key(b.dataset.k); t = setTimeout(rep, 210); }; b.addEventListener("pointerdown", () => { this.key(b.dataset.k); t = setTimeout(rep, 480); }); ["pointerup", "pointerleave", "pointercancel"].forEach((k) => b.addEventListener(k, stop)); b.addEventListener("keydown", (e) => { if (e.key === "Enter" || e.key === " ") this.key(b.dataset.k); }); });
    this.q(".sing").addEventListener("submit", (e) => { e.preventDefault(); const i = e.target.querySelector("input"), v = i.value.trim(); if (!v) return i.focus(); i.blur(); i.value = ""; this.askFor(`play ${v} on Spotify`, v); setTimeout(() => this.fit(), 350); }); this.q(".type").addEventListener("submit", (e) => { e.preventDefault(); const i = e.target.querySelector("input"), v = i.value; if (!v) return i.focus(); this.key("text:" + v); i.value = ""; }); this.qa("input").forEach((i) => { i.addEventListener("blur", () => setTimeout(() => this.fit(), 300)); i.addEventListener("keydown", (e) => e.stopPropagation()); });
  }
}
if (!customElements.get("room-glow")) customElements.define("room-glow", RoomGlow);
window.rgVersion = VERSION; window.customCards = window.customCards || []; if (!window.customCards.some((c) => c.type === "room-glow")) window.customCards.push({ type: "room-glow", name: "Room Glow", description: "A living control panel for one room" });
console.info(`%c Room Glow ${VERSION} `, "background:#ffb46b;color:#1b151d;border-radius:4px");

// Everything the settings dashboard can change, kept once in Home Assistant so every screen follows it.
export const KEY = "room_glow", PLUG_ID = "room_glow_charge", BAT = "input_number.tablet_battery";
export const DEF = {
  tiles: ["lamp", "music", "air", "tv", "rgb", "pc"], off: [], custom: [],
  show: { weather: true, days: true, moods: true, night: true, rest: true }, rest: 90,
  moods: [
    { k: "movie", n: "Movie", i: "film", c: "#8f9dff", b: 8, col: "2500", say: "", tv: "on", pause: true, on: true },
    { k: "calm", n: "Calm", i: "leaf", c: "#8fe0ad", b: 30, col: "2500", say: "chill music", tv: "", pause: false, on: true },
    { k: "focus", n: "Focus", i: "focus", c: "#ffd48a", b: 100, col: "5000", say: "focus music", tv: "", pause: false, on: true },
    { k: "party", n: "Party", i: "spark", c: "#ff8fc4", b: 100, col: "fx", say: "party hits", tv: "", pause: false, on: true },
  ],
  pc: { name: "PC", on: "turn on PC", off: "turn off PC" }, dev: {}, strip: { follow: false, style: "Mix", extra: [] },
  app: { use: 80, idle: 10, wait: 30, auto: true, dark: 4, start: 1320, end: 420, lite: true, boot: true },
  charge: { on: false, plug: "", low: 20, high: 80 }, updates: "https://raw.githubusercontent.com/Dali-jobrane/room-glow/main/version.json",
};
const obj = (x) => x && typeof x === "object" && !Array.isArray(x), copy = (x) => JSON.parse(JSON.stringify(x));
export function merge(u) { const r = copy(DEF); if (obj(u)) for (const k in u) { if (obj(r[k]) && obj(u[k])) Object.assign(r[k], u[k]); else if (u[k] != null && Array.isArray(r[k]) === Array.isArray(u[k])) r[k] = copy(u[k]); } r.tiles = r.tiles.filter((t) => DEF.tiles.includes(t) || r.custom.some((c) => c.id === t)); DEF.tiles.concat(r.custom.map((c) => c.id)).forEach((t) => r.tiles.includes(t) || r.tiles.push(t)); return r; }
export const older = (a, b) => { const x = String(a).split("."), y = String(b).split("."); for (let i = 0; i < 3; i++) { const d = (+x[i] || 0) - (+y[i] || 0); if (d) return d < 0; } return false; };
export const app = () => window.RoomGlowApp || null;
export const appVersion = () => { try { return app().version(); } catch (e) { return 0; } };

/* ---------- updates ---------- */
export async function check(url) {
  const r = await fetch(url + (url.includes("?") ? "&" : "?") + "t=" + Date.now(), { cache: "no-store" }); if (r.status === 404) return {}; if (!r.ok) throw new Error(String(r.status)); const m = await r.json(), o = {};
  if (m.panel && older(window.rgVersion, m.panel.v)) o.panel = Object.assign({}, m.panel, { url: new URL(m.panel.url, url).href }); const v = appVersion(); if (m.app && app() && (v || 1) < m.app.v) o.app = Object.assign({}, m.app, { url: new URL(m.app.url, url).href, manual: !v }); return o;
}
export async function applyPanel(hass, code) {
  if (!code.startsWith("/* Room Glow") || !code.includes('"room-glow"')) throw new Error("not the panel file"); const w = (m) => hass.callWS(m), l = (await w({ type: "lovelace/resources" })).filter((x) => /^data:[^,]*,(%2F|\/)\*(%20| )Room(%20| )Glow/.test(x.url) || /\/room-glow\.js/.test(x.url)), cur = l[0], url = "data:text/javascript;charset=utf-8," + encodeURIComponent(code);
  await w(cur ? { type: "lovelace/resources/update", resource_id: cur.id, res_type: "module", url } : { type: "lovelace/resources/create", res_type: "module", url });
  for (const x of l.slice(1)) await w({ type: "lovelace/resources/delete", resource_id: x.id }); // only one copy may stay, or an old one can win
}
export const base64 = (blob) => new Promise((ok, no) => { const r = new FileReader(); r.onload = () => ok(String(r.result).split(",")[1]); r.onerror = no; r.readAsDataURL(blob); });
export async function install(hass, u) {
  if (u.panel) { await applyPanel(hass, await (await fetch(u.panel.url, { cache: "no-store" })).text()); if (!u.app) { setTimeout(() => location.reload(), 500); return; } }
  if (u.app) app().install(await base64(await (await fetch(u.app.url, { cache: "no-store" })).blob()));
}

/* ---------- things kept in Home Assistant ---------- */
export async function ensureDash(hass) {
  const w = (m) => hass.callWS(m), d = await w({ type: "lovelace/dashboards/list" }); if (d.some((x) => x.url_path === "panel-settings")) return;
  await w({ type: "lovelace/dashboards/create", url_path: "panel-settings", title: "\u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0644\u0648\u062d\u0629", icon: "mdi:tune", mode: "storage", show_in_sidebar: true, require_admin: true });
  await w({ type: "lovelace/config/save", url_path: "panel-settings", config: { views: [{ title: "\u0625\u0639\u062f\u0627\u062f\u0627\u062a \u0627\u0644\u0644\u0648\u062d\u0629", path: "main", type: "panel", cards: [{ type: "custom:room-glow-studio" }] }] } });
}
export async function ensureBattery(hass) { if (hass.states[BAT]) return; await hass.callWS({ type: "input_number/create", name: "Tablet battery", icon: "mdi:battery-charging", min: 0, max: 100, step: 1, unit_of_measurement: "%", mode: "box" }); }
export async function saveCharge(hass, c) {
  const path = "config/automation/config/" + PLUG_ID; if (!c.on || !c.plug) { try { await hass.callApi("DELETE", path); } catch (e) { /* it was not there */ } return; }
  await ensureBattery(hass); const lvl = `states('${BAT}')|int(-1)`, stale = `(now() - states['${BAT}'].last_reported).total_seconds() > 1800`, T = (s) => ({ condition: "template", value_template: `{{ ${s} }}` }), sw = (on) => [{ action: "homeassistant.turn_" + (on ? "on" : "off"), target: { entity_id: c.plug } }], is = (s) => ({ condition: "state", entity_id: c.plug, state: s });
  await hass.callApi("POST", path, { alias: "Tablet charging", description: `Charger on at ${c.low}%, off at ${c.high}%. On again if the tablet stops reporting for 30 minutes.`, mode: "single",
    triggers: [{ trigger: "state", entity_id: BAT }, { trigger: "time_pattern", minutes: "/5" }], conditions: [],
    actions: [{ choose: [{ conditions: [is("off"), T(`${lvl} <= ${c.low} or ${stale}`)], sequence: sw(true) }, { conditions: [is("on"), T(`${lvl} >= ${c.high} and not (${stale})`)], sequence: sw(false) }] }] });
}

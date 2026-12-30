async function (code) {
  const tell = (t) => { try { RoomGlowApp.toast(t); } catch (e) { /* only in the app */ } };
  try {
    const w = (m) => document.querySelector("home-assistant").hass.callWS(m), list = await w({ type: "lovelace/resources" });
    const setup = list.find((x) => x.url.includes("rgSetup")), cur = list.find((x) => x !== setup && /room-glow|Room%20Glow/.test(x.url));
    const url = "data:text/javascript;charset=utf-8," + encodeURIComponent(code);
    await w(cur ? { type: "lovelace/resources/update", resource_id: cur.id, res_type: "module", url } : { type: "lovelace/resources/create", res_type: "module", url });
    if (setup) await w({ type: "lovelace/resources/delete", resource_id: setup.id });
    tell("تم تحديث اللوحة"); setTimeout(() => location.reload(), 600);
  } catch (e) { tell("لم ينجح التحديث. أعد المحاولة لاحقًا"); }
}

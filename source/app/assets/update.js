async function (code) {
  const tell = (t) => { try { RoomGlowApp.toast(t); } catch (e) { /* only in the app */ } };
  try {
    const w = (m) => document.querySelector("home-assistant").hass.callWS(m), list = await w({ type: "lovelace/resources" });
    const mine = list.filter((x) => /^data:[^,]*,(%2F|\/)\*(%20| )Room(%20| )Glow/.test(x.url) || /\/room-glow\.js/.test(x.url)), cur = mine[0], extra = list.filter((x) => x !== cur && (mine.includes(x) || /^data:/.test(x.url) && x.url.includes("rgSetup")));
    const url = "data:text/javascript;charset=utf-8," + encodeURIComponent(code);
    await w(cur ? { type: "lovelace/resources/update", resource_id: cur.id, res_type: "module", url } : { type: "lovelace/resources/create", res_type: "module", url });
    for (const x of extra) await w({ type: "lovelace/resources/delete", resource_id: x.id });
    tell("تم تحديث اللوحة"); setTimeout(() => location.reload(), 600);
  } catch (e) { tell("لم ينجح التحديث. أعد المحاولة لاحقًا"); }
}

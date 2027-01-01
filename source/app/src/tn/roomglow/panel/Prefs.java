package tn.roomglow.panel;

import android.content.Context;
import android.content.SharedPreferences;

final class Prefs {
    static final String URL = "http://192.168.100.11:8123/home-tablet/home";
    final SharedPreferences p;

    Prefs(Context c) { p = c.getSharedPreferences("panel", Context.MODE_PRIVATE); }

    String url() { return p.getString("url", URL); }
    int use() { return p.getInt("use", 80); }
    int idle() { return p.getInt("idle", 10); }
    int wait_() { return Math.max(5, p.getInt("wait", 30)); }
    int dark() { return p.getInt("dark", 4); }
    int start() { return p.getInt("start", 22 * 60); }
    int end() { return p.getInt("end", 7 * 60); }

    /* ---------- linked light strips ---------- */
    /** The first strip keeps one fixed id, so a replacement takes over its name in Home Assistant and Alexa. */
    static final String FIRST = "bluetooth_strip";
    static final class Item { final String id, address, name; Item(String id, String address, String name) { this.id = id; this.address = address; this.name = name; } }

    java.util.List<Item> strips() {
        java.util.List<Item> l = new java.util.ArrayList<Item>();
        try {
            org.json.JSONArray a = new org.json.JSONArray(p.getString("strips", "[]"));
            for (int i = 0; i < a.length(); i++) { org.json.JSONObject o = a.getJSONObject(i); l.add(new Item(o.getString("id"), o.getString("address"), o.getString("name"))); }
        } catch (org.json.JSONException e) { l.clear(); }
        String old = p.getString("strip", ""); // versions before 1.5 knew one strip
        if (l.isEmpty() && !old.isEmpty()) { l.add(new Item(FIRST, old, p.getString("stripName", ""))); save(l); }
        return l;
    }
    private void save(java.util.List<Item> l) {
        org.json.JSONArray a = new org.json.JSONArray();
        try { for (Item i : l) a.put(new org.json.JSONObject().put("id", i.id).put("address", i.address).put("name", i.name)); } catch (org.json.JSONException e) { return; }
        p.edit().putString("strips", a.toString()).remove("strip").remove("stripName").apply();
    }
    Item addStrip(String address, String name) {
        java.util.List<Item> l = strips(); boolean first = true;
        for (Item i : l) { if (i.address.equals(address)) return i; if (i.id.equals(FIRST)) first = false; }
        Item n = new Item(first ? FIRST : "strip_" + address.replace(":", "").toLowerCase(java.util.Locale.ROOT), address, name);
        l.add(n); save(l); return n;
    }
    void removeStrip(String id) { java.util.List<Item> l = strips(), k = new java.util.ArrayList<Item>(); for (Item i : l) if (!i.id.equals(id)) k.add(i); save(k); }

    boolean auto() { return p.getBoolean("auto", true); }
    boolean lite() { return p.getBoolean("lite", true); }
    boolean boot() { return p.getBoolean("boot", true); }
}

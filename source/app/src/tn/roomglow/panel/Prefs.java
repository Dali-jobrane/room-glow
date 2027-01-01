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
    String strip() { return p.getString("strip", ""); }
    String stripName() { return p.getString("stripName", ""); }
    boolean auto() { return p.getBoolean("auto", true); }
    boolean lite() { return p.getBoolean("lite", true); }
    boolean boot() { return p.getBoolean("boot", true); }
}

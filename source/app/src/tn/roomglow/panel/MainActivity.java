package tn.roomglow.panel;

import android.animation.ValueAnimator;
import android.app.Activity;
import android.app.AlertDialog;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.IntentFilter;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.Color;
import android.graphics.Rect;
import android.net.Uri;
import android.os.BatteryManager;
import android.os.Bundle;
import android.os.Handler;
import android.os.SystemClock;
import android.util.Base64;
import android.view.Gravity;
import android.view.MotionEvent;
import android.view.View;
import android.view.ViewTreeObserver;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.TextView;
import android.widget.Toast;
import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.util.Calendar;
import org.json.JSONException;
import org.json.JSONObject;

public final class MainActivity extends Activity {
    static final String PANEL = "2.9.0"; // version of assets/panel.js
    private final Handler h = new Handler();
    private Prefs prefs;
    private WebView web;
    private View shade;
    private TextView note;
    private ValueAnimator fade;
    private float level = 80;
    private int beat, target = -1, asks, reloadDay = -1;
    private boolean sleeping, failed, swallow, offered;
    private long touched = -600000, hotAt;
    private String loaded = "";

    private final Runnable tick = new Runnable() { @Override public void run() { light(false); if (++beat % 5 == 1) chores(); h.postDelayed(this, 2000); } };
    private final Runnable retry = new Runnable() { @Override public void run() { open(); } };
    private final Runnable look = new Runnable() { @Override public void run() { checkPanel(); } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = new Prefs(this);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        web = new WebView(this);
        web.setBackgroundColor(Color.BLACK);
        note = new TextView(this);
        note.setGravity(Gravity.CENTER);
        note.setTextSize(20);
        note.setTextColor(0xFFFBF4EA);
        note.setBackgroundColor(0xFF0C0A10);
        shade = new View(this);
        shade.setBackgroundColor(Color.BLACK);
        shade.setAlpha(0);
        root.addView(web);
        root.addView(note);
        root.addView(shade);
        setContentView(root);
        keyboard(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        web.setVerticalScrollBarEnabled(false);
        web.setOverScrollMode(View.OVER_SCROLL_NEVER);
        web.addJavascriptInterface(new Bridge(), "RoomGlowApp");
        web.setWebChromeClient(new WebChromeClient());
        web.setWebViewClient(new Client());
        open();
    }

    /** A full-screen window is not resized for the keyboard, so make room for it by hand. */
    private void keyboard(final View root) {
        root.getViewTreeObserver().addOnGlobalLayoutListener(new ViewTreeObserver.OnGlobalLayoutListener() {
            private int last;
            @Override public void onGlobalLayout() {
                Rect r = new Rect();
                root.getWindowVisibleDisplayFrame(r);
                int gap = root.getHeight() - r.bottom, pad = gap > root.getHeight() / 6 ? gap : 0;
                if (pad == last) return;
                last = pad;
                root.setPadding(0, 0, 0, pad);
                if (pad == 0) full();
            }
        });
    }

    private void open() {
        h.removeCallbacks(retry);
        String base = WebSettings.getDefaultUserAgent(this);
        web.getSettings().setUserAgentString(base + " RoomGlowApp/1.6" + (prefs.lite() ? " lite" : ""));
        loaded = prefs.url() + prefs.lite();
        failed = false;
        say("\u062c\u0627\u0631\u064d \u0641\u062a\u062d \u0627\u0644\u0644\u0648\u062d\u0629");
        web.loadUrl(prefs.url());
    }

    private void say(String t) { note.setText(t); note.setVisibility(View.VISIBLE); }

    private final class Client extends WebViewClient {
        @Override public boolean shouldOverrideUrlLoading(WebView v, String url) {
            Uri u = Uri.parse(url), home = Uri.parse(prefs.url());
            if (u.getHost() != null && u.getHost().equals(home.getHost()) && u.getPort() == home.getPort()) return false;
            return true; // the panel never leaves your Home Assistant
        }
        @Override public void onPageStarted(WebView v, String url, Bitmap i) { h.removeCallbacks(look); }
        @Override public void onReceivedError(WebView v, int code, String d, String url) {
            failed = true;
            say("Home Assistant \u0644\u0627 \u064a\u0631\u062f \u0627\u0644\u0622\u0646\n\u0633\u0623\u0639\u064a\u062f \u0627\u0644\u0645\u062d\u0627\u0648\u0644\u0629 \u062a\u0644\u0642\u0627\u0626\u064a\u064b\u0627\n\n\u0632\u0631 \u0627\u0644\u0631\u062c\u0648\u0639 \u064a\u0641\u062a\u062d \u0627\u0644\u0625\u0639\u062f\u0627\u062f\u0627\u062a");
            h.removeCallbacks(retry);
            h.postDelayed(retry, 8000);
        }
        @Override public void onPageFinished(WebView v, String url) {
            if (failed) return;
            note.setVisibility(View.GONE);
            asks = 0;
            h.removeCallbacks(look);
            h.postDelayed(look, 4000);
        }
    }

    /** Called from the page. These run on another thread. */
    private final class Bridge {
        @JavascriptInterface public void night(final boolean on) { runOnUiThread(new Runnable() { @Override public void run() { sleeping = on; light(true); } }); }
        @JavascriptInterface public int version() { return 6; }
        /** A linked strip and every moving mode its model knows. */
        @JavascriptInterface public String stripInfo(String id) {
            JSONObject o = new JSONObject();
            try { for (Prefs.Item i : prefs.strips()) if (i.id.equals(id)) { o.put("name", i.name); o.put("modes", new org.json.JSONArray(StripCode.of(i.name).modes().keySet())); } } catch (JSONException e) { /* plain text and numbers only */ }
            return o.toString();
        }
        @JavascriptInterface public void forgetStrip(final String id) { runOnUiThread(new Runnable() { @Override public void run() { Strip s = id.isEmpty() ? null : Strip.find(MainActivity.this, id); if (s != null) s.forget(); keep(); } }); }
        /** How the light strip should look now: {"id":"","on":true,"rgb":[255,0,0],"level":60,"fx":"","speed":50}. */
        @JavascriptInterface public void strip(final String json) { runOnUiThread(new Runnable() { @Override public void run() { paintStrip(json); } }); }
        /** Opens the page where a strip is linked. */
        @JavascriptInterface public void pairStrip() { runOnUiThread(new Runnable() { @Override public void run() { startActivity(new Intent(MainActivity.this, SettingsActivity.class).putExtra("pair", true)); } }); }
        /** Settings from the dashboard in Home Assistant. */
        @JavascriptInterface public void config(final String json) { runOnUiThread(new Runnable() { @Override public void run() { settings(json); } }); }
        /** Android itself asks the person and accepts only a file signed with the same key. */
        @JavascriptInterface public void install(String data) {
            try {
                File dir = getExternalCacheDir(), f = new File(dir, "update.apk");
                FileOutputStream o = new FileOutputStream(f);
                try { o.write(Base64.decode(data, Base64.DEFAULT)); } finally { o.close(); }
                startActivity(new Intent(Intent.ACTION_VIEW).setDataAndType(Uri.fromFile(f), "application/vnd.android.package-archive").addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_GRANT_READ_URI_PERMISSION));
            } catch (Exception e) { toast("\u0644\u0645 \u064a\u0646\u062c\u062d \u0627\u0644\u062a\u062d\u062f\u064a\u062b"); }
        }
        @JavascriptInterface public void toast(final String t) { runOnUiThread(new Runnable() { @Override public void run() { Toast.makeText(MainActivity.this, t, Toast.LENGTH_LONG).show(); } }); }
    }

    /* ---------- the panel inside Home Assistant ---------- */
    private void checkPanel() {
        if (offered || ++asks > 40) return;
        web.evaluateJavascript("(function(){var e=document.querySelector('home-assistant'),h=e&&e.hass;if(!h||!h.user||location.pathname.indexOf('/home-tablet')!==0||!customElements.get('room-glow'))return 'wait';if(!h.user.is_admin)return 'no';return window.rgVersion||'2.0.0'})()", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) {
                String v = r == null ? "wait" : r.replace("\"", "");
                if (v.equals("wait") || v.equals("null")) { h.postDelayed(look, 3000); return; }
                if (v.equals("no") || !Schedule.older(v, PANEL) || isFinishing()) return;
                offered = true;
                new AlertDialog.Builder(MainActivity.this).setTitle("\u0644\u0648\u062d\u0629 \u0623\u0633\u0631\u0639 \u062c\u0627\u0647\u0632\u0629")
                    .setMessage("\u0633\u0623\u062d\u062f\u0651\u062b \u0627\u0644\u0644\u0648\u062d\u0629 \u0641\u064a Home Assistant \u0625\u0644\u0649 \u0627\u0644\u0625\u0635\u062f\u0627\u0631 " + PANEL + ". \u0627\u0644\u0634\u0643\u0644 \u0646\u0641\u0633\u0647\u060c \u0648\u0627\u0644\u062d\u0631\u0643\u0629 \u0623\u062e\u0641 \u0639\u0644\u0649 \u0627\u0644\u062a\u0627\u0628\u0644\u062a.")
                    .setPositiveButton("\u062a\u062d\u062f\u064a\u062b", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { updatePanel(); } })
                    .setNegativeButton("\u0644\u0627\u062d\u0642\u064b\u0627", null).show();
            }
        });
    }

    private void updatePanel() {
        try { web.evaluateJavascript("(" + asset("update.js").trim() + ")(" + JSONObject.quote(asset("panel.js")) + ")", null); }
        catch (IOException e) { Toast.makeText(this, "\u0644\u0645 \u064a\u0646\u062c\u062d \u0627\u0644\u062a\u062d\u062f\u064a\u062b", Toast.LENGTH_LONG).show(); }
    }

    private String asset(String n) throws IOException {
        InputStream in = getAssets().open(n);
        try { ByteArrayOutputStream o = new ByteArrayOutputStream(); byte[] b = new byte[16384]; int k; while ((k = in.read(b)) > 0) o.write(b, 0, k); return o.toString("UTF-8"); }
        finally { in.close(); }
    }

    private void paintStrip(String json) {
        try {
            JSONObject o = new JSONObject(json);
            org.json.JSONArray c = o.getJSONArray("rgb");
            Strip s = Strip.find(this, o.optString("id"));
            if (s != null) s.show(new StripCode.Look(o.getBoolean("on"), c.getInt(0), c.getInt(1), c.getInt(2), o.getInt("level"), o.optString("fx"), o.optInt("speed", 50)));
        } catch (JSONException e) { /* a newer panel; ignore what this app cannot read */ }
    }
    private void tellStrip() {
        java.util.List<Strip> l = Strip.all(this);
        StringBuilder b = new StringBuilder("if(window.rgStrip){");
        if (l.isEmpty()) b.append("rgStrip('none','');");
        for (Strip s : l) b.append("rgStrip('").append(s.link()).append("','").append(s.item.id).append("');");
        web.evaluateJavascript(b.append("}").toString(), null);
    }
    private void listen(boolean on) { for (Strip s : Strip.all(this)) { s.listen(on ? new Strip.Listener() { @Override public void link(String k) { tellStrip(); } } : null); if (on) s.hello(); } }

    private void settings(String json) {
        try {
            JSONObject o = new JSONObject(json);
            SharedPreferences.Editor e = prefs.p.edit();
            for (String k : new String[] {"use", "idle", "wait", "dark", "start", "end"}) if (o.has(k)) e.putInt(k, o.getInt(k));
            for (String k : new String[] {"auto", "lite", "boot"}) if (o.has(k)) e.putBoolean(k, o.getBoolean(k));
            e.apply();
        } catch (JSONException e) { return; }
        light(true);
        if (!loaded.equals(prefs.url() + prefs.lite())) open(); // smooth mode is part of the page address
    }

    /* ---------- screen light ---------- */
    private static int minute() { Calendar c = Calendar.getInstance(); return c.get(Calendar.HOUR_OF_DAY) * 60 + c.get(Calendar.MINUTE); }

    private void light(boolean quick) {
        boolean night = sleeping || prefs.auto() && Schedule.inNight(minute(), prefs.start(), prefs.end());
        int to = Schedule.level(night, prefs.use(), prefs.idle(), prefs.dark(), SystemClock.elapsedRealtime() - touched, prefs.wait_() * 1000L);
        if (hotAt > 0) to = Math.min(to, 25);
        if (to == target) return;
        target = to;
        if (fade != null) fade.cancel();
        fade = ValueAnimator.ofFloat(level, to);
        fade.setDuration(quick ? 350 : 4000);
        fade.addUpdateListener(new ValueAnimator.AnimatorUpdateListener() { @Override public void onAnimationUpdate(ValueAnimator a) { apply((Float) a.getAnimatedValue()); } });
        fade.start();
    }

    private void apply(float v) {
        level = v;
        WindowManager.LayoutParams p = getWindow().getAttributes();
        float b = Schedule.backlight(v);
        if (Math.abs(p.screenBrightness - b) > 0.004f) { p.screenBrightness = b; getWindow().setAttributes(p); }
        shade.setAlpha(Schedule.shade(v));
    }

    private void chores() {
        // A fresh page once a night keeps the memory of an old tablet clear.
        Calendar c = Calendar.getInstance(); int day = c.get(Calendar.DAY_OF_YEAR);
        if (minute() == 270 && reloadDay != day) { reloadDay = day; web.reload(); }
        Intent i = registerReceiver(null, new IntentFilter(Intent.ACTION_BATTERY_CHANGED));
        int t = i == null ? 0 : i.getIntExtra(BatteryManager.EXTRA_TEMPERATURE, 0);
        int full = i == null ? 0 : i.getIntExtra(BatteryManager.EXTRA_SCALE, 100), now = i == null ? -1 : i.getIntExtra(BatteryManager.EXTRA_LEVEL, -1);
        if (now >= 0 && full > 0) web.evaluateJavascript("window.rgBattery&&window.rgBattery(" + now * 100 / full + "," + (i.getIntExtra(BatteryManager.EXTRA_PLUGGED, 0) != 0) + ")", null);
        tellStrip();
        if (t >= 450 && hotAt == 0) { hotAt = 1; Toast.makeText(this, "\u0627\u0644\u0628\u0637\u0627\u0631\u064a\u0629 \u0633\u0627\u062e\u0646\u0629. \u062e\u0641\u0651\u0636\u062a \u0627\u0644\u0625\u0636\u0627\u0621\u0629\u060c \u0648\u0627\u0644\u0623\u0641\u0636\u0644 \u0641\u0635\u0644 \u0627\u0644\u0634\u0627\u062d\u0646", Toast.LENGTH_LONG).show(); }
        if (t > 0 && t < 420) hotAt = 0;
    }

    @Override public boolean dispatchTouchEvent(MotionEvent e) {
        if (e.getActionMasked() == MotionEvent.ACTION_DOWN) {
            swallow = level < 4; // the screen is black: the first touch only lights it
            touched = SystemClock.elapsedRealtime();
            light(true);
        } else if (e.getActionMasked() == MotionEvent.ACTION_UP) touched = SystemClock.elapsedRealtime();
        return swallow || super.dispatchTouchEvent(e);
    }

    /* ---------- window ---------- */
    private void full() {
        getWindow().getDecorView().setSystemUiVisibility(View.SYSTEM_UI_FLAG_LAYOUT_STABLE | View.SYSTEM_UI_FLAG_LAYOUT_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_LAYOUT_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION | View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY);
    }
    @Override public void onWindowFocusChanged(boolean f) { super.onWindowFocusChanged(f); if (f) full(); }
    @Override protected void onResume() {
        super.onResume(); full(); web.onResume();
        if (!loaded.equals(prefs.url() + prefs.lite())) open();
        touched = SystemClock.elapsedRealtime(); target = -1; h.removeCallbacks(tick); h.post(tick);
        listen(true);
        keep();
    }
    @Override protected void onPause() {
        // With a linked strip the page keeps running, so voice and phone commands still reach it.
        if (!linked()) { listen(false); h.removeCallbacks(tick); web.onPause(); }
        super.onPause();
    }
    private boolean linked() { return !prefs.strips().isEmpty(); }
    private void keep() {
        Intent i = new Intent(this, KeepService.class);
        if (linked()) startService(i); else stopService(i);
    }
    @Override protected void onDestroy() { listen(false); stopService(new Intent(this, KeepService.class)); h.removeCallbacksAndMessages(null); web.destroy(); super.onDestroy(); }
    @Override public void onBackPressed() {
        web.evaluateJavascript("window.rgBack?window.rgBack():0", new ValueCallback<String>() {
            @Override public void onReceiveValue(String r) { if (!"1".equals(r)) startActivity(new Intent(MainActivity.this, SettingsActivity.class)); }
        });
    }
}

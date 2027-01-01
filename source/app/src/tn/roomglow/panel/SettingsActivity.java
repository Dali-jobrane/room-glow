package tn.roomglow.panel;

import android.Manifest;
import android.app.Activity;
import android.app.AlertDialog;
import android.bluetooth.BluetoothAdapter;
import android.bluetooth.le.BluetoothLeScanner;
import android.bluetooth.le.ScanCallback;
import android.bluetooth.le.ScanResult;
import android.bluetooth.le.ScanSettings;
import android.content.ActivityNotFoundException;
import android.content.DialogInterface;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.provider.Settings;
import android.text.InputType;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.webkit.WebSettings;
import android.widget.Button;
import android.widget.EditText;
import android.widget.LinearLayout;
import android.widget.ScrollView;
import android.widget.TextView;
import android.widget.Toast;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class SettingsActivity extends Activity {
    private Prefs prefs;
    private LinearLayout box;
    private EditText url;
    private TextView state;
    private Button pair, forget;
    private final Handler h = new Handler();
    private BluetoothLeScanner scanner;
    private final Map<String, ScanResult> seen = new LinkedHashMap<String, ScanResult>();
    private final Runnable stop = new Runnable() { @Override public void run() { finishScan(); } };

    @Override protected void onCreate(Bundle b) {
        super.onCreate(b);
        prefs = new Prefs(this);
        getWindow().setSoftInputMode(WindowManager.LayoutParams.SOFT_INPUT_STATE_HIDDEN);
        int pad = dp(24);
        box = new LinearLayout(this);
        box.setOrientation(LinearLayout.VERTICAL);
        box.setLayoutDirection(View.LAYOUT_DIRECTION_RTL);
        box.setPadding(pad, pad, pad, pad);
        ScrollView sc = new ScrollView(this);
        sc.addView(box);
        setContentView(sc);

        text("إعدادات اللوحة", 26);
        text("بقية الإعدادات في Home Assistant، في صفحة «إعدادات اللوحة».", 16);
        head("العنوان");
        url = new EditText(this);
        url.setInputType(InputType.TYPE_CLASS_TEXT | InputType.TYPE_TEXT_VARIATION_URI);
        url.setTextDirection(View.TEXT_DIRECTION_LTR);
        url.setText(prefs.url());
        box.addView(url);
        head("أشرطة RGB");
        state = text("", 16);
        pair = button("إضافة شريط RGB", new View.OnClickListener() { @Override public void onClick(View x) { pair(); } });
        forget = button("نسيان شريط", new View.OnClickListener() { @Override public void onClick(View x) { forget(); } });
        strip();
        head("محرك العرض");
        final int v = engine();
        text(v == 0 ? "الإصدار غير معروف" : "الإصدار " + v + (v < 95 ? "، وهو قديم. حدّثه" : "، مناسب"), 16);
        button("تحديث محرك العرض", new View.OnClickListener() { @Override public void onClick(View x) { store(); } });
        button("إعدادات Android", new View.OnClickListener() { @Override public void onClick(View x) { startActivity(new Intent(Settings.ACTION_SETTINGS)); } });
        button("الخروج من التطبيق", new View.OnClickListener() { @Override public void onClick(View x) { finishAffinity(); } });
        button("حفظ والعودة إلى اللوحة", new View.OnClickListener() { @Override public void onClick(View x) { onBackPressed(); } });
        if (b == null && getIntent().getBooleanExtra("pair", false)) h.post(new Runnable() { @Override public void run() { pair(); } });
    }

    /* ---------- light strip ---------- */
    private void strip() {
        List<Prefs.Item> l = prefs.strips();
        StringBuilder b = new StringBuilder();
        for (Prefs.Item i : l) b.append(b.length() > 0 ? "، " : "الأشرطة المربوطة: ").append(i.name);
        state.setText(b.length() > 0 ? b.toString() : "لم يُربط أي شريط بعد. أغلق تطبيق LotusLamp X في هاتفك أولًا، وقرّب التابلت من الشريط.");
        forget.setVisibility(l.isEmpty() ? View.GONE : View.VISIBLE);
    }

    private void forget() {
        final List<Strip> l = Strip.all(this);
        CharSequence[] n = new CharSequence[l.size()];
        for (int i = 0; i < n.length; i++) n[i] = l.get(i).item.name + (n.length > 1 ? "  (" + (i + 1) + ")" : "");
        new AlertDialog.Builder(this).setTitle("أي شريط تريد نسيانه؟").setItems(n, new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { l.get(w).forget(); strip(); } }).setNegativeButton("إلغاء", null).show();
    }

    private void pair() {
        if (scanner != null) return;
        final BluetoothAdapter a = Strip.adapter(this);
        if (a == null || !getPackageManager().hasSystemFeature(PackageManager.FEATURE_BLUETOOTH_LE)) { state.setText("هذا التابلت لا يدعم البلوتوث المطلوب."); return; }
        if (Build.VERSION.SDK_INT >= 23) { // Android counts a Bluetooth search as location
            if (checkSelfPermission(Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) { requestPermissions(new String[] {Manifest.permission.ACCESS_COARSE_LOCATION}, 7); return; }
            if (Settings.Secure.getInt(getContentResolver(), Settings.Secure.LOCATION_MODE, 0) == 0) {
                new AlertDialog.Builder(this).setTitle("شغّل الموقع مؤقتًا").setMessage("Android لا يسمح بالبحث عن أجهزة البلوتوث إلا والموقع مشغّل. يمكنك إطفاؤه بعد الربط.")
                    .setPositiveButton("فتح الإعداد", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { startActivity(new Intent(Settings.ACTION_LOCATION_SOURCE_SETTINGS)); } }).setNegativeButton("لاحقًا", null).show();
                return;
            }
        }
        if (!a.isEnabled()) { a.enable(); state.setText("جارٍ تشغيل البلوتوث"); pair.setEnabled(false); h.postDelayed(new Runnable() { @Override public void run() { pair.setEnabled(true); if (a.isEnabled()) pair(); else state.setText("شغّل البلوتوث من إعدادات التابلت، ثم أعد المحاولة."); } }, 4000); return; }
        scanner = a.getBluetoothLeScanner();
        if (scanner == null) { state.setText("البلوتوث غير جاهز. أعد المحاولة."); return; }
        seen.clear(); pair.setEnabled(false); state.setText("أبحث عن الشريط، انتظر 10 ثوانٍ");
        scanner.startScan(null, new ScanSettings.Builder().setScanMode(ScanSettings.SCAN_MODE_LOW_LATENCY).build(), found);
        h.postDelayed(stop, 10000);
    }

    private static String name(ScanResult r) { String n = r.getScanRecord() == null ? null : r.getScanRecord().getDeviceName(); if (n == null) n = r.getDevice().getName(); return n == null ? "" : n.trim(); }

    private final ScanCallback found = new ScanCallback() {
        @Override public void onScanResult(int t, final ScanResult r) { runOnUiThread(new Runnable() { @Override public void run() { if (!name(r).isEmpty()) seen.put(r.getDevice().getAddress(), r); } }); }
        @Override public void onScanFailed(int code) { runOnUiThread(new Runnable() { @Override public void run() { finishScan(); } }); }
    };

    private void endScan() {
        h.removeCallbacks(stop);
        if (scanner != null) try { scanner.stopScan(found); } catch (RuntimeException e) { /* Bluetooth was switched off */ }
        scanner = null; pair.setEnabled(true);
    }

    private void finishScan() {
        if (scanner == null) return;
        endScan(); strip();
        final List<ScanResult> l = new ArrayList<ScanResult>();
        StringBuilder other = new StringBuilder();
        List<String> mine = new ArrayList<String>();
        for (Prefs.Item i : prefs.strips()) { mine.add(i.address); seen.remove(i.address); }
        for (ScanResult r : seen.values()) if (StripCode.known(name(r))) l.add(r); else other.append("\n").append(name(r));
        if (l.isEmpty()) {
            new AlertDialog.Builder(this).setTitle(mine.isEmpty() ? "لم أجد الشريط" : "لم أجد شريطًا جديدًا").setMessage("أغلق تطبيق LotusLamp X تمامًا، وتأكد أن الشريط موصول بالكهرباء وقريب، ثم أعد المحاولة." + (other.length() > 0 ? "\n\nأجهزة أخرى قريبة:" + other : "")).setPositiveButton("حسنًا", null).show();
            return;
        }
        Collections.sort(l, new Comparator<ScanResult>() { @Override public int compare(ScanResult a, ScanResult b) { return b.getRssi() - a.getRssi(); } });
        CharSequence[] names = new CharSequence[l.size()];
        for (int i = 0; i < names.length; i++) names[i] = name(l.get(i)) + (i == 0 && names.length > 1 ? "  (الأقرب)" : "");
        new AlertDialog.Builder(this).setTitle("اختر الشريط").setItems(names, new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { test(l.get(w)); } }).setNegativeButton("إلغاء", null).show();
    }

    /** Turns the chosen strip blue, so a neighbor's strip is not linked by mistake. */
    private void test(ScanResult r) {
        final Strip s = Strip.add(this, r.getDevice().getAddress(), name(r)); strip();
        state.setText("أتصل بالشريط"); pair.setEnabled(false);
        s.listen(new Strip.Listener() { @Override public void link(String k) {
            if (Strip.OK.equals(k)) { s.listen(null); h.postDelayed(new Runnable() { @Override public void run() { ask(s); } }, 1500); }
            else if (Strip.LOST.equals(k)) { s.listen(null); s.forget(); pair.setEnabled(true); strip(); if (!isFinishing()) new AlertDialog.Builder(SettingsActivity.this).setTitle("لم ينجح الاتصال").setMessage("أغلق تطبيق LotusLamp X في كل الهواتف، ثم أعد المحاولة.").setPositiveButton("حسنًا", null).show(); }
        } });
        s.show(new StripCode.Look(true, 0, 0, 255, 100, "", 50));
    }

    private void ask(final Strip s) {
        pair.setEnabled(true); strip();
        if (isFinishing()) return;
        new AlertDialog.Builder(this).setTitle("هل صار الشريط أزرق؟").setCancelable(false)
            .setPositiveButton("نعم", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { Toast.makeText(SettingsActivity.this, "تم ربط الشريط. سمّه من إعدادات اللوحة", Toast.LENGTH_LONG).show(); } })
            .setNegativeButton("لا", new DialogInterface.OnClickListener() { @Override public void onClick(DialogInterface d, int w) { s.forget(); strip(); state.setText("ألغيت الربط. اسم الجهاز الذي جرّبته: " + s.item.name); } }).show();
    }

    @Override public void onRequestPermissionsResult(int code, String[] p, int[] r) {
        if (code != 7) return;
        if (r.length > 0 && r[0] == PackageManager.PERMISSION_GRANTED) pair(); else state.setText("من دون إذن الموقع لا يسمح Android بالبحث عن الشريط.");
    }
    @Override protected void onStop() { if (scanner != null) { endScan(); strip(); } super.onStop(); }
    @Override protected void onDestroy() { h.removeCallbacksAndMessages(null); super.onDestroy(); }

    /** Leaving saves the address; the rest lives in the dashboard. */
    @Override public void onBackPressed() {
        String u = url.getText().toString().trim();
        Uri p = Uri.parse(u);
        if (!("http".equals(p.getScheme()) || "https".equals(p.getScheme())) || p.getHost() == null) { Toast.makeText(this, "العنوان يجب أن يبدأ بـ http://", Toast.LENGTH_LONG).show(); return; }
        prefs.p.edit().putString("url", u).apply();
        finish();
    }

    private int engine() {
        Matcher m = Pattern.compile("Chrome/(\\d+)").matcher(WebSettings.getDefaultUserAgent(this));
        return m.find() ? Integer.parseInt(m.group(1)) : 0;
    }

    private void store() {
        // Android 7 to 9 draw pages with Chrome itself; other versions use the WebView package.
        String id = Build.VERSION.SDK_INT >= 24 && Build.VERSION.SDK_INT <= 28 ? "com.android.chrome" : "com.google.android.webview";
        try { startActivity(new Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=" + id))); }
        catch (ActivityNotFoundException e) { Toast.makeText(this, "متجر Play غير موجود على هذا الجهاز", Toast.LENGTH_LONG).show(); }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }
    private TextView text(String t, int size) { TextView v = new TextView(this); v.setText(t); v.setTextSize(size); v.setTextColor(0xFFFBF4EA); v.setPadding(0, dp(6), 0, dp(6)); box.addView(v); return v; }
    private void head(String t) { TextView v = text(t, 19); v.setTextColor(0xFFFFB46B); v.setPadding(0, dp(24), 0, dp(4)); }
    private Button button(String t, View.OnClickListener l) { Button v = new Button(this); v.setAllCaps(false); v.setTextSize(17); v.setText(t); v.setOnClickListener(l); box.addView(v, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(60))); return v; }
}

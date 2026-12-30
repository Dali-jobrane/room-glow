package tn.roomglow.panel;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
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
import java.util.regex.Matcher;
import java.util.regex.Pattern;

public final class SettingsActivity extends Activity {
    private Prefs prefs;
    private LinearLayout box;
    private EditText url;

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
        head("محرك العرض");
        final int v = engine();
        text(v == 0 ? "الإصدار غير معروف" : "الإصدار " + v + (v < 95 ? "، وهو قديم. حدّثه" : "، مناسب"), 16);
        button("تحديث محرك العرض", new View.OnClickListener() { @Override public void onClick(View x) { store(); } });
        button("إعدادات Android", new View.OnClickListener() { @Override public void onClick(View x) { startActivity(new Intent(Settings.ACTION_SETTINGS)); } });
        button("الخروج من التطبيق", new View.OnClickListener() { @Override public void onClick(View x) { finishAffinity(); } });
        button("حفظ والعودة إلى اللوحة", new View.OnClickListener() { @Override public void onClick(View x) { onBackPressed(); } });
    }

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
    private void button(String t, View.OnClickListener l) { Button v = new Button(this); v.setAllCaps(false); v.setTextSize(17); v.setText(t); v.setOnClickListener(l); box.addView(v, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, dp(60))); }
}

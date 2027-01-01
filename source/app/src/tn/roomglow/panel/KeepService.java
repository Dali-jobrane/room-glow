package tn.roomglow.panel;

import android.app.Notification;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.net.wifi.WifiManager;
import android.os.IBinder;
import android.os.PowerManager;

/** Keeps the link between Home Assistant and the light strip alive while the screen is off or another app is open. */
public final class KeepService extends Service {
    private PowerManager.WakeLock cpu;
    private WifiManager.WifiLock wifi;

    @Override public IBinder onBind(Intent i) { return null; }

    @SuppressWarnings("deprecation")
    @Override public void onCreate() {
        super.onCreate();
        Intent open = new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        Notification.Builder b = new Notification.Builder(this).setSmallIcon(android.R.drawable.stat_sys_data_bluetooth).setContentTitle("Room Glow").setContentText("\u0645\u062a\u0635\u0644 \u0628\u0634\u0631\u064a\u0637 RGB")
            .setContentIntent(PendingIntent.getActivity(this, 0, open, 0)).setOngoing(true).setPriority(Notification.PRIORITY_MIN);
        startForeground(1, b.build());
        cpu = ((PowerManager) getSystemService(Context.POWER_SERVICE)).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "RoomGlow:strip");
        cpu.acquire();
        wifi = ((WifiManager) getApplicationContext().getSystemService(Context.WIFI_SERVICE)).createWifiLock(WifiManager.WIFI_MODE_FULL_HIGH_PERF, "RoomGlow:strip");
        wifi.acquire();
    }

    @Override public int onStartCommand(Intent i, int flags, int id) { return START_NOT_STICKY; }

    @Override public void onDestroy() {
        if (cpu != null && cpu.isHeld()) cpu.release();
        if (wifi != null && wifi.isHeld()) wifi.release();
        super.onDestroy();
    }
}

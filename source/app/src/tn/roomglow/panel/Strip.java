package tn.roomglow.panel;

import android.bluetooth.BluetoothAdapter;
import android.bluetooth.BluetoothDevice;
import android.bluetooth.BluetoothGatt;
import android.bluetooth.BluetoothGattCallback;
import android.bluetooth.BluetoothGattCharacteristic;
import android.bluetooth.BluetoothGattService;
import android.bluetooth.BluetoothManager;
import android.bluetooth.BluetoothProfile;
import android.content.Context;
import android.os.Build;
import android.os.Handler;
import android.os.Looper;
import java.util.ArrayDeque;

/** Keeps the light strip in step with what Home Assistant asks for. Everything here runs on the main thread. */
final class Strip {
    interface Listener { void link(String state); }
    /** none: no strip chosen. ok: reachable last time. lost: did not answer. wait: not tried yet. */
    static final String NONE = "none", OK = "ok", LOST = "lost", WAIT = "wait";
    private static final int TRIES = 3, CONNECT_MS = 12000, WRITE_MS = 2500, IDLE_MS = 60000, AGAIN_MS = 120000;
    private static final java.util.Map<String, Strip> MADE = new java.util.HashMap<String, Strip>();
    private static Strip joining; // old Bluetooth chips fail when two connections start at once
    /** Every linked strip, in the order they were added. */
    static java.util.List<Strip> all(Context c) {
        java.util.List<Strip> l = new java.util.ArrayList<Strip>();
        for (Prefs.Item i : new Prefs(c).strips()) l.add(of(c, i));
        return l;
    }
    private static Strip of(Context c, Prefs.Item i) { Strip s = MADE.get(i.id); if (s == null) MADE.put(i.id, s = new Strip(c.getApplicationContext(), i)); return s; }
    /** A missing id means the first strip, as panels before 2.9 send it. */
    static Strip find(Context c, String id) { java.util.List<Strip> l = all(c); for (Strip s : l) if (s.item.id.equals(id)) return s; return id.isEmpty() && !l.isEmpty() ? l.get(0) : null; }
    static Strip add(Context c, String address, String name) { return of(c, new Prefs(c).addStrip(address, name)); }

    private final Context ctx;
    final Prefs.Item item;
    private final Handler h = new Handler(Looper.getMainLooper());
    private final ArrayDeque<byte[]> queue = new ArrayDeque<byte[]>();
    private Listener listener;
    private BluetoothGatt gatt;
    private BluetoothGattCharacteristic pipe;
    private StripCode code;
    private StripCode.Look want, have, sending;
    private byte[] flying;
    private int tries;
    private boolean greeted;
    private String link;

    private Strip(Context c, Prefs.Item i) { ctx = c; item = i; link = WAIT; }

    private final Runnable late = new Runnable() { @Override public void run() { fail(); } };
    private final Runnable next = new Runnable() { @Override public void run() { pump(); } };
    private final Runnable rest = new Runnable() { @Override public void run() { drop(); } };
    private final Runnable again = new Runnable() { @Override public void run() { tries = 0; if (gatt == null) connect(); } };
    private final Runnable join = new Runnable() { @Override public void run() { if (gatt == null) connect(); } };
    private boolean gone;

    String link() { return link; }
    void listen(Listener l) { listener = l; if (l != null) l.link(link); }
    private void say(String s) { link = s; if (listener != null) listener.link(s); }

    static BluetoothAdapter adapter(Context c) { BluetoothManager m = (BluetoothManager) c.getSystemService(Context.BLUETOOTH_SERVICE); return m == null ? null : m.getAdapter(); }

    void forget() { gone = true; drop(); h.removeCallbacks(again); h.removeCallbacks(join); want = null; new Prefs(ctx).removeStrip(item.id); MADE.remove(item.id); say(NONE); }

    /** Look for the strip once, so Home Assistant knows whether it is there. */
    void hello() { if (!NONE.equals(link) && gatt == null && !OK.equals(link)) { h.removeCallbacks(again); again.run(); } }

    void show(StripCode.Look l) {
        if (gone) return;
        // The same order again means the person sees something else (a remote or a power cut), so say everything anew.
        if (l.same(want) && l.same(have)) have = null;
        want = l; h.removeCallbacks(rest);
        if (gatt == null) { h.removeCallbacks(again); tries = 0; connect(); }
        else if (pipe != null && queue.isEmpty() && flying == null && sending == null) pump();
    }

    private void connect() {
        h.removeCallbacks(next); h.removeCallbacks(join);
        BluetoothAdapter a = adapter(ctx);
        if (a == null || gone) return;
        if (!a.isEnabled()) { if (want == null) { lost(); return; } a.enable(); if (++tries > TRIES) { lost(); return; } h.removeCallbacks(again); h.postDelayed(join, 2500); return; }
        if (joining != null && joining != this) { h.postDelayed(join, 400); return; }
        joining = this;
        code = StripCode.of(item.name);
        greeted = false; have = null; // another phone may have changed it since
        try {
            BluetoothDevice d = a.getRemoteDevice(item.address);
            gatt = Build.VERSION.SDK_INT >= 23 ? d.connectGatt(ctx, false, cb, BluetoothDevice.TRANSPORT_LE) : d.connectGatt(ctx, false, cb);
        } catch (RuntimeException e) { gatt = null; }
        if (gatt == null) { fail(); return; }
        h.removeCallbacks(late); h.postDelayed(late, CONNECT_MS);
    }

    private void drop() {
        if (joining == this) joining = null;
        h.removeCallbacks(late); h.removeCallbacks(next); h.removeCallbacks(rest);
        queue.clear(); flying = null; sending = null; pipe = null; have = null;
        BluetoothGatt g = gatt; gatt = null;
        if (g != null) try { g.disconnect(); g.close(); } catch (RuntimeException e) { /* Bluetooth was switched off */ }
    }

    private void fail() {
        drop();
        if (++tries < TRIES) { h.postDelayed(join, 700); return; }
        lost();
    }
    private void lost() { want = null; say(LOST); h.removeCallbacks(again); h.postDelayed(again, AGAIN_MS); }

    private void pump() {
        if (gatt == null || pipe == null || flying != null) return;
        if (queue.isEmpty()) {
            if (sending != null) { have = sending; sending = null; }
            if (want == null || want.same(have)) { h.removeCallbacks(rest); h.postDelayed(rest, IDLE_MS); return; }
            // The greeting of some models switches them off, so it is sent only when a look follows.
            if (!greeted) { greeted = true; queue.addAll(code.hello()); }
            queue.addAll(code.plan(have, want)); sending = want;
        }
        flying = queue.poll();
        pipe.setWriteType((pipe.getProperties() & BluetoothGattCharacteristic.PROPERTY_WRITE_NO_RESPONSE) != 0 ? BluetoothGattCharacteristic.WRITE_TYPE_NO_RESPONSE : BluetoothGattCharacteristic.WRITE_TYPE_DEFAULT);
        pipe.setValue(flying);
        h.removeCallbacks(late); h.postDelayed(late, WRITE_MS);
        if (!gatt.writeCharacteristic(pipe)) fail();
    }

    private static BluetoothGattCharacteristic find(BluetoothGatt g, String id) {
        for (BluetoothGattService s : g.getServices()) for (BluetoothGattCharacteristic c : s.getCharacteristics()) if (c.getUuid().toString().startsWith("0000" + id)) return c;
        return null;
    }

    /** Android calls these on its own threads; answers from an older connection are ignored. */
    private final BluetoothGattCallback cb = new BluetoothGattCallback() {
        @Override public void onConnectionStateChange(final BluetoothGatt g, final int status, final int state) { h.post(new Runnable() { @Override public void run() {
            if (g != gatt) return;
            if (state == BluetoothProfile.STATE_CONNECTED && status == BluetoothGatt.GATT_SUCCESS) { if (!g.discoverServices()) fail(); }
            else if (state == BluetoothProfile.STATE_DISCONNECTED) { if (pipe != null && flying == null && queue.isEmpty() && sending == null && (want == null || want.same(have))) drop(); else fail(); }
        } }); }
        @Override public void onServicesDiscovered(final BluetoothGatt g, final int status) { h.post(new Runnable() { @Override public void run() {
            if (g != gatt) return;
            pipe = find(g, code.write);
            if (pipe == null) { fail(); return; }
            h.removeCallbacks(late); tries = 0; if (joining == Strip.this) joining = null; say(OK);
            h.removeCallbacks(next); h.postDelayed(next, 150);
        } }); }
        @Override public void onCharacteristicWrite(final BluetoothGatt g, BluetoothGattCharacteristic c, final int status) { h.post(new Runnable() { @Override public void run() {
            if (g != gatt || flying == null) return;
            h.removeCallbacks(late);
            if (status != BluetoothGatt.GATT_SUCCESS) { fail(); return; }
            int gap = code.gap(flying); flying = null;
            h.removeCallbacks(next); h.postDelayed(next, gap);
        } }); }
    };
}

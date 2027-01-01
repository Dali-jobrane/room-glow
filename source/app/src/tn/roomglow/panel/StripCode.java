package tn.roomglow.panel;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Bytes understood by the cheap Bluetooth light strips of the LotusLamp X, Lotus Lantern and duoCo apps.
 * The values follow the open work of github.com/dave-code-ruiz/elkbledom (MIT). No Android code, so it can be tested on its own.
 */
final class StripCode {
    /** What the strip should show. fx is empty for a plain color. */
    static final class Look {
        final boolean on; final int r, g, b, level, speed; final String fx;
        Look(boolean on, int r, int g, int b, int level, String fx, int speed) { this.speed = Math.max(1, Math.min(100, speed)); this.on = on; this.r = r & 255; this.g = g & 255; this.b = b & 255; this.level = Math.max(1, Math.min(100, level)); this.fx = fx == null ? "" : fx; }
        boolean color(Look o) { return r == o.r && g == o.g && b == o.b; }
        boolean same(Look o) { return o != null && on == o.on && (!on || color(o) && level == o.level && fx.equals(o.fx) && (fx.isEmpty() || speed == o.speed)); }
    }

    static final int R = 1001, G = 1002, B = 1003, V = 1004;
    final String write;
    final int[] on, off, color, level, effect, speed;
    final int[][] hello;
    final int set;
    final boolean slow;

    private StripCode(String write, int[] on, int[] off, int[] color, int[] level, int[] effect, int[] speed, int[][] hello, int set, boolean slow) {
        this.write = write; this.on = on; this.off = off; this.color = color; this.level = level; this.effect = effect; this.hello = hello; this.speed = speed; this.set = set; this.slow = slow;
    }

    private static int[] f(int... x) { int[] a = new int[x.length + 2]; a[0] = 0x7e; System.arraycopy(x, 0, a, 1, x.length); a[a.length - 1] = 0xef; return a; }

    private static final int[] ON240 = f(4, 4, 240, 0, 1, 255, 0), OFF = f(4, 4, 0, 0, 0, 255, 0), COLOR0 = f(0, 5, 3, R, G, B, 0), LEVEL0 = f(4, 1, V, 255, 0, 255, 0);
    private static final int[][] LOGIN = {{0x7e, 7, 0x83}, {0x7e, 4, 4}};

    /* ---------- moving modes: name and number of each ---------- */
    static final int CLASSIC = 0, MAGIC = 1, MELK = 2, STRIPX = 3;
    private java.util.LinkedHashMap<String, Integer> modes;

    private static void run(java.util.Map<String, Integer> m, String name, int first, int last) { for (int i = first, n = 1; i <= last; i++, n++) { String k = first == last ? name : name + " " + n; m.put(k, i); } }

    java.util.Map<String, Integer> modes() {
        if (modes != null) return modes;
        java.util.LinkedHashMap<String, Integer> m = new java.util.LinkedHashMap<String, Integer>();
        if (set == CLASSIC) {
            String[] one = {"red", "green", "blue", "yellow", "cyan", "magenta", "white"};
            m.put("Fade 7 colors", 138); m.put("Fade 3 colors", 137);
            for (int i = 0; i < 7; i++) m.put("Breathe " + one[i], 139 + i);
            m.put("Fade red green", 146); m.put("Fade red blue", 147); m.put("Fade green blue", 148);
            m.put("Jump 7 colors", 136); m.put("Jump 3 colors", 135);
            m.put("Flash 7 colors", 149); for (int i = 0; i < 7; i++) m.put("Flash " + one[i], 150 + i);
        } else if (set == STRIPX) {
            m.put("Rainbow up", 1); m.put("Rainbow down", 2); run(m, "Chase", 3, 10); run(m, "Chase pulse", 11, 22); run(m, "Flow", 23, 52); run(m, "Pulse flash", 53, 54); run(m, "Curtain", 55, 60); run(m, "Fire", 61, 73);
            run(m, "Fade", 74, 143); run(m, "Chase action", 144, 167); run(m, "Elevator", 168, 181); run(m, "Bar flash", 182, 193); run(m, "Flash", 194, 199); m.put("Party flash", 200); m.put("Fade bottom", 201); run(m, "Pulse", 202, 211); run(m, "Soft fade", 212, 219); m.put("Fade bar", 220);
        } else {
            java.util.HashMap<Integer, String> k = new java.util.HashMap<Integer, String>();
            if (set == MAGIC) { k.put(0, "Auto play"); k.put(1, "Magic back"); k.put(16, "Rainbow cycle"); k.put(32, "Color wave"); k.put(48, "Breathing"); k.put(64, "Strobe"); k.put(128, "Jump"); k.put(144, "Fade"); k.put(207, "Blue scroll"); }
            else { k.put(0, "Auto play"); k.put(1, "Soft fade red"); k.put(5, "Fade red green blue"); k.put(10, "Chase all"); k.put(16, "Fast chase"); k.put(22, "Fade all"); k.put(26, "Fade red"); k.put(28, "Fade green"); k.put(33, "Fade cyan"); k.put(151, "Chase white blue"); k.put(155, "Chase red white"); }
            for (int i = 0; i <= 213; i++) m.put(k.containsKey(i) ? k.get(i) : "Mode " + i, i);
        }
        return modes = m;
    }

    static boolean known(String name) {
        if (name == null) return false;
        String n = name.trim().toUpperCase(Locale.ROOT);
        return n.startsWith("ELK-") || n.startsWith("MELK") || n.startsWith("LEDBLE");
    }

    static StripCode of(String name) {
        String n = name == null ? "" : name.trim().toUpperCase(Locale.ROOT);
        if (n.startsWith("LEDBLE-") && !n.startsWith("LEDBLE-02")) return new StripCode("ffe1", f(255, 4, 1, 255, 255, 255, 255), f(255, 4, 0, 255, 255, 255, 255), f(255, 5, 3, R, G, B, 255), f(255, 1, V, 0, 255, 255, 255), f(255, 3, V, 3, 255, 255, 255), f(255, 2, V, 0, 255, 255, 255), null, CLASSIC, false);
        if (n.startsWith("LEDBLE")) return new StripCode("ffe1", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, f(0, 1, V, 0, 0, 0, 0), f(0, 3, V, 3, 0, 0, 0), f(0, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
        if (n.startsWith("MELK-OG10")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 0), COLOR0, LEVEL0, f(5, 3, V, 6, 255, 255, 0), f(4, 2, V, 255, 255, 255, 0), LOGIN, MAGIC, false);
        if (n.startsWith("MELK-OF21")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 1), f(7, 5, 3, R, G, B, 16), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 6, 255, 255, 0), null, null, MAGIC, false);
        if (n.startsWith("MELK-OA21")) return new StripCode("fff3", ON240, OFF, COLOR0, f(4, 1, V, 1, 255, 255, 0), f(5, 3, V, 6, 255, 255, 0), f(4, 2, V, 255, 255, 255, 0), LOGIN, STRIPX, false);
        if (n.startsWith("MELK-O")) return new StripCode("fff3", ON240, OFF, COLOR0, f(4, 1, V, 1, 255, 255, 0), f(5, 3, V, 6, 255, 255, 0), f(4, 2, V, 255, 255, 255, 0), LOGIN, MAGIC, false);
        if (n.startsWith("MELK")) return new StripCode("fff3", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(5, 3, V, 6, 255, 255, 0), f(4, 2, V, 255, 255, 255, 0), LOGIN, MELK, false);
        if (n.startsWith("ELK-BLEDOB") || n.startsWith("ELK-BLEDOM0E")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 1), f(7, 5, 3, R, G, B, 10), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 3, 255, 255, 0), f(7, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
        if (n.startsWith("ELK-BLEDDM")) return new StripCode("fff3", ON240, OFF, COLOR0, LEVEL0, f(5, 3, V, 3, 255, 255, 0), f(4, 2, V, 255, 255, 255, 0), null, CLASSIC, true);
        if (n.startsWith("ELK-BLEDOM")) return new StripCode("fff3", ON240, OFF, f(7, 5, 3, R, G, B, 10), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 3, 255, 255, 0), f(7, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
        if (n.startsWith("ELK-BULB2")) return new StripCode("fff3", f(0, 4, 240, 0, 1, 255, 0), f(0, 4, 1, 0, 0, 0, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), f(0, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
        if (n.startsWith("ELK-BULB") || n.startsWith("ELK-LAMPL")) return new StripCode("fff3", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), f(0, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
        return new StripCode("fff3", f(0, 4, 240, 0, 1, 255, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), f(0, 2, V, 0, 0, 0, 0), null, CLASSIC, false);
    }

    /** Milliseconds to wait after a command, so the strip does not drop the next one. */
    int gap(byte[] sent) { return slow || (sent.length > 2 && sent[2] == 4) ? 300 : 110; }

    private static byte[] fill(int[] t, Look l, int v) {
        byte[] o = new byte[t.length];
        for (int i = 0; i < t.length; i++) o[i] = (byte) (t[i] == R ? l.r : t[i] == G ? l.g : t[i] == B ? l.b : t[i] == V ? v : t[i]);
        return o;
    }

    List<byte[]> hello() {
        List<byte[]> o = new ArrayList<byte[]>();
        if (hello != null) for (int[] h : hello) o.add(fill(h, new Look(false, 0, 0, 0, 1, "", 50), 0));
        return o;
    }

    /** Only what changed since have; everything when have is null. */
    List<byte[]> plan(Look have, Look want) {
        List<byte[]> o = new ArrayList<byte[]>();
        if (want.same(have)) return o;
        if (!want.on) { o.add(fill(off, want, 0)); return o; }
        boolean fresh = have == null || !have.on;
        if (fresh) o.add(fill(on, want, 0));
        Integer mode = want.fx.isEmpty() ? null : modes().get(want.fx);
        boolean plain = mode == null, turn = fresh || !want.fx.equals(have.fx);
        if (turn || plain && !want.color(have)) {
            if (plain) o.add(fill(color, want, 0));
            else o.add(fill(effect, want, mode));
        }
        if (!plain && speed != null && (turn || want.speed != have.speed)) o.add(fill(speed, want, want.speed));
        if (fresh || want.level != have.level) o.add(fill(level, want, want.level));
        return o;
    }
}

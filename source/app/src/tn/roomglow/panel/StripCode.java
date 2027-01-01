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
        final boolean on; final int r, g, b, level; final String fx;
        Look(boolean on, int r, int g, int b, int level, String fx) { this.on = on; this.r = r & 255; this.g = g & 255; this.b = b & 255; this.level = Math.max(1, Math.min(100, level)); this.fx = fx == null ? "" : fx; }
        boolean color(Look o) { return r == o.r && g == o.g && b == o.b; }
        boolean same(Look o) { return o != null && on == o.on && (!on || color(o) && level == o.level && fx.equals(o.fx)); }
    }

    static final int R = 1001, G = 1002, B = 1003, V = 1004;
    final String write;
    final int[] on, off, color, level, effect;
    final int[][] hello;
    final int soft, fade, jump;
    final boolean slow;

    private StripCode(String write, int[] on, int[] off, int[] color, int[] level, int[] effect, int[][] hello, int fade, int soft, int jump, boolean slow) {
        this.write = write; this.on = on; this.off = off; this.color = color; this.level = level; this.effect = effect; this.hello = hello; this.fade = fade; this.soft = soft; this.jump = jump; this.slow = slow;
    }

    private static int[] f(int... x) { int[] a = new int[x.length + 2]; a[0] = 0x7e; System.arraycopy(x, 0, a, 1, x.length); a[a.length - 1] = 0xef; return a; }

    private static final int[] ON240 = f(4, 4, 240, 0, 1, 255, 0), OFF = f(4, 4, 0, 0, 0, 255, 0), COLOR0 = f(0, 5, 3, R, G, B, 0), LEVEL0 = f(4, 1, V, 255, 0, 255, 0);
    private static final int[][] LOGIN = {{0x7e, 7, 0x83}, {0x7e, 4, 4}};

    static boolean known(String name) {
        if (name == null) return false;
        String n = name.trim().toUpperCase(Locale.ROOT);
        return n.startsWith("ELK-") || n.startsWith("MELK") || n.startsWith("LEDBLE");
    }

    static StripCode of(String name) {
        String n = name == null ? "" : name.trim().toUpperCase(Locale.ROOT);
        if (n.startsWith("LEDBLE-") && !n.startsWith("LEDBLE-02")) return new StripCode("ffe1", f(255, 4, 1, 255, 255, 255, 255), f(255, 4, 0, 255, 255, 255, 255), f(255, 5, 3, R, G, B, 255), f(255, 1, V, 0, 255, 255, 255), f(255, 3, V, 3, 255, 255, 255), null, 138, 137, 136, false);
        if (n.startsWith("LEDBLE")) return new StripCode("ffe1", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, f(0, 1, V, 0, 0, 0, 0), f(0, 3, V, 3, 0, 0, 0), null, 138, 137, 136, false);
        if (n.startsWith("MELK-OG10")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 0), COLOR0, LEVEL0, f(5, 3, V, 6, 255, 255, 0), LOGIN, 144, 48, 128, false);
        if (n.startsWith("MELK-OF21")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 1), f(7, 5, 3, R, G, B, 16), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 6, 255, 255, 0), null, 144, 48, 128, false);
        if (n.startsWith("MELK-OA21")) return new StripCode("fff3", ON240, OFF, COLOR0, f(4, 1, V, 1, 255, 255, 0), f(5, 3, V, 6, 255, 255, 0), LOGIN, 1, 74, 3, false);
        if (n.startsWith("MELK-O")) return new StripCode("fff3", ON240, OFF, COLOR0, f(4, 1, V, 1, 255, 255, 0), f(5, 3, V, 6, 255, 255, 0), LOGIN, 144, 48, 128, false);
        if (n.startsWith("MELK")) return new StripCode("fff3", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(5, 3, V, 6, 255, 255, 0), LOGIN, 22, 5, 0, false);
        if (n.startsWith("ELK-BLEDOB") || n.startsWith("ELK-BLEDOM0E")) return new StripCode("fff3", f(7, 4, 255, 0, 1, 2, 1), f(7, 4, 0, 0, 0, 2, 1), f(7, 5, 3, R, G, B, 10), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 3, 255, 255, 0), null, 138, 137, 136, false);
        if (n.startsWith("ELK-BLEDDM")) return new StripCode("fff3", ON240, OFF, COLOR0, LEVEL0, f(5, 3, V, 3, 255, 255, 0), null, 138, 137, 136, true);
        if (n.startsWith("ELK-BLEDOM")) return new StripCode("fff3", ON240, OFF, f(7, 5, 3, R, G, B, 10), f(4, 1, V, 1, 255, 2, 1), f(7, 3, V, 3, 255, 255, 0), null, 138, 137, 136, false);
        if (n.startsWith("ELK-BULB2")) return new StripCode("fff3", f(0, 4, 240, 0, 1, 255, 0), f(0, 4, 1, 0, 0, 0, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), null, 138, 137, 136, false);
        if (n.startsWith("ELK-BULB") || n.startsWith("ELK-LAMPL")) return new StripCode("fff3", f(0, 4, 1, 0, 0, 0, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), null, 138, 137, 136, false);
        return new StripCode("fff3", f(0, 4, 240, 0, 1, 255, 0), f(0, 4, 0, 0, 0, 255, 0), COLOR0, LEVEL0, f(0, 3, V, 3, 0, 0, 0), null, 138, 137, 136, false);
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
        if (hello != null) for (int[] h : hello) o.add(fill(h, new Look(false, 0, 0, 0, 1, ""), 0));
        return o;
    }

    /** Only what changed since have; everything when have is null. */
    List<byte[]> plan(Look have, Look want) {
        List<byte[]> o = new ArrayList<byte[]>();
        if (want.same(have)) return o;
        if (!want.on) { o.add(fill(off, want, 0)); return o; }
        boolean fresh = have == null || !have.on;
        if (fresh) o.add(fill(on, want, 0));
        boolean plain = want.fx.isEmpty();
        if (fresh || !want.fx.equals(have.fx) || plain && !want.color(have)) {
            if (plain) o.add(fill(color, want, 0));
            else o.add(fill(effect, want, want.fx.equals("Jump") ? jump : want.fx.equals("Soft") ? soft : fade));
        }
        if (fresh || want.level != have.level) o.add(fill(level, want, want.level));
        return o;
    }
}

package tn.roomglow.panel;

/** Decides how bright the screen should be. No Android code, so it can be tested on its own. */
final class Schedule {
    /** Works across midnight, for example 22:00 to 07:00. Equal times mean no night. */
    static boolean inNight(int now, int start, int end) {
        if (start == end) return false;
        return start < end ? now >= start && now < end : now >= start || now < end;
    }

    /** Level from 0 (black) to 100: bright only for a while after a touch, dim the rest of the time, lower still at night. */
    static int level(boolean night, int use, int idle, int dark, long sinceTouch, long waitMs) {
        boolean using = sinceTouch >= 0 && sinceTouch < waitMs;
        if (night) return using ? Math.max(dark, Math.min(use, 35)) : dark;
        return using ? use : Math.min(idle, use);
    }

    /** Backlight for a level. Android treats 0 as off on some devices, so it stays just above. */
    static float backlight(float level) { return Math.max(0.01f, Math.min(1f, level / 100f)); }

    /** Black layer above the page for levels the backlight cannot reach. */
    static float shade(float level) { return level >= 12 ? 0f : Math.min(1f, (12 - level) / 12f); }

    static boolean older(String have, String want) {
        String[] a = have.split("\\."), b = want.split("\\.");
        for (int i = 0; i < 3; i++) {
            int x = i < a.length ? num(a[i]) : 0, y = i < b.length ? num(b[i]) : 0;
            if (x != y) return x < y;
        }
        return false;
    }

    private static int num(String s) { try { return Integer.parseInt(s.trim()); } catch (NumberFormatException e) { return 0; } }
}

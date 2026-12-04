package com.freeiptv.player;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.IntentFilter;
import android.media.AudioDeviceInfo;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.os.Build;
import android.view.Display;
import android.view.WindowManager;

import java.util.Locale;

/**
 * 🎞 Smooth picture: the TV is switched to the refresh rate of the video (25 fps football → 50 Hz,
 * films 23.976 → 23.976/24 Hz …), with the same resolution as now. Android TV boxes and Fire TV
 * (setting "Match original frame rate") follow it; when the player closes the window is gone and
 * the TV goes back to its normal mode by itself.
 *
 * 🔊 Dolby to the soundbar: tells whether the HDMI output accepts AC3 / E-AC3 untouched (passthrough).
 */
public final class DisplayHelper {
    private DisplayHelper() { }

    /** the refresh rate that was chosen (Hz), 0 = nothing changed */
    public static float matchFrameRate(Activity a, double fps) {
        if (Build.VERSION.SDK_INT < 23 || fps < 10 || fps > 125) return 0;
        try {
            Display d = a.getWindowManager().getDefaultDisplay();
            Display.Mode cur = d.getMode();
            Display.Mode best = null;
            double bestScore = Double.MAX_VALUE;
            for (Display.Mode m : d.getSupportedModes()) {
                if (m.getPhysicalWidth() != cur.getPhysicalWidth() || m.getPhysicalHeight() != cur.getPhysicalHeight()) continue;
                double r = m.getRefreshRate(), ratio = r / fps;
                long k = Math.round(ratio);
                if (k < 1 || k > 4) continue;
                double err = Math.abs(ratio - k) / k;
                if (err > 0.0015) continue;                         // 59.94 ≠ 60 – only real matches
                double score = err * 1000 + pref(fps, k);
                if (score < bestScore) { bestScore = score; best = m; }
            }
            if (best == null) return 0;
            if (best.getModeId() == cur.getModeId()) return best.getRefreshRate();
            WindowManager.LayoutParams lp = a.getWindow().getAttributes();
            if (lp.preferredDisplayModeId == best.getModeId()) return best.getRefreshRate();
            lp.preferredDisplayModeId = best.getModeId();
            a.getWindow().setAttributes(lp);
            return best.getRefreshRate();
        } catch (Throwable t) {
            return 0;
        }
    }

    /** which multiple looks best: films in their own rate, TV (25 / 30) doubled – the menus stay smooth */
    private static double pref(double fps, long k) {
        if (fps < 24.5) return k == 1 ? 0 : k == 2 ? 0.5 : 1;       // 23.976 / 24 → 24 Hz (or 48)
        if (fps < 31) return k == 2 ? 0 : k == 1 ? 0.6 : 1;          // 25 → 50 Hz, 29.97 → 59.94 Hz
        return k == 1 ? 0 : 1;                                       // 50 / 59.94 / 60
    }

    public static void resetFrameRate(Activity a) {
        if (Build.VERSION.SDK_INT < 23) return;
        try {
            WindowManager.LayoutParams lp = a.getWindow().getAttributes();
            if (lp.preferredDisplayModeId != 0) { lp.preferredDisplayModeId = 0; a.getWindow().setAttributes(lp); }
        } catch (Throwable ignored) { }
    }

    public static String currentMode(Activity a) {
        try {
            Display d = a.getWindowManager().getDefaultDisplay();
            if (Build.VERSION.SDK_INT >= 23) {
                Display.Mode m = d.getMode();
                return m.getPhysicalWidth() + "×" + m.getPhysicalHeight() + " @ " + String.format(Locale.US, "%.2f", m.getRefreshRate()).replaceAll("\\.?0+$", "") + " Hz";
            }
            return String.format(Locale.US, "%.0f Hz", d.getRefreshRate());
        } catch (Throwable t) {
            return "";
        }
    }

    /** true when the TV / soundbar on HDMI takes Dolby Digital (AC3) or Dolby Digital Plus untouched */
    public static boolean hdmiDolby(Context c) {
        try {
            AudioManager am = (AudioManager) c.getSystemService(Context.AUDIO_SERVICE);
            if (Build.VERSION.SDK_INT >= 23 && am != null) {
                for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
                    int t = d.getType();
                    boolean hdmi = t == AudioDeviceInfo.TYPE_HDMI || t == AudioDeviceInfo.TYPE_HDMI_ARC || (Build.VERSION.SDK_INT >= 31 && t == 29 /* TYPE_HDMI_EARC */);
                    if (!hdmi) continue;
                    for (int e : d.getEncodings()) if (e == AudioFormat.ENCODING_AC3 || e == AudioFormat.ENCODING_E_AC3) return true;
                }
            }
            Intent i = c.registerReceiver(null, new IntentFilter(AudioManager.ACTION_HDMI_AUDIO_PLUG));   // Fire TV and older boxes
            if (i != null) {
                int[] enc = i.getIntArrayExtra(AudioManager.EXTRA_ENCODINGS);
                if (enc != null) for (int e : enc) if (e == AudioFormat.ENCODING_AC3 || e == AudioFormat.ENCODING_E_AC3) return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }
}

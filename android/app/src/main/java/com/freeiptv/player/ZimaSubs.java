package com.freeiptv.player;

import android.app.Activity;
import android.graphics.Color;
import android.graphics.Typeface;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.View;
import android.widget.FrameLayout;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;

/**
 * 3.1 · 🗣 Greek subtitles made by the Zima at home (Whisper + translation).
 * The film's address goes to the Zima; the subtitles come back bit by bit while the film plays
 * and are drawn over the picture here (so new lines can arrive at any time).
 */
final class ZimaSubs {
    interface Clock { long ms(); }
    interface Say { void say(String text, int ms); }

    private static final class Cue { final double s, e; final String t; Cue(double s, double e, String t) { this.s = s; this.e = e; this.t = t; } }

    private final Handler h = new Handler(Looper.getMainLooper());
    private final TextView view;
    private final FrameLayout root;
    private final String base, url, title, lang;
    private final Clock clock;
    private final Say say;
    private final ArrayList<Cue> cues = new ArrayList<>();      // sorted by start
    private volatile double[][] covered = new double[0][];
    private volatile boolean on = false;
    private volatile String id = "", state = "", srcLang = "";
    private volatile int got = 0;
    private volatile double askedFrom = -1;
    private volatile long askedAt = 0;
    private boolean saidWait = false, saidReady = false, saidDown = false;
    private Thread net;

    ZimaSubs(Activity a, FrameLayout root, String server, String url, String title, String lang, Clock clock, Say say) {
        this.root = root;
        this.base = server.endsWith("/") ? server.substring(0, server.length() - 1) : server;
        this.url = url;
        this.title = title == null ? "" : title;
        this.lang = lang == null ? "en" : lang;
        this.clock = clock;
        this.say = say;
        view = new TextView(a);
        view.setTextColor(Color.WHITE);
        view.setTextSize(TypedValue.COMPLEX_UNIT_SP, 24);
        view.setTypeface(Typeface.DEFAULT_BOLD);
        view.setGravity(Gravity.CENTER);
        view.setShadowLayer(8f, 0f, 0f, Color.BLACK);
        view.setBackgroundColor(0x00000000);
        int px = (int) TypedValue.applyDimension(TypedValue.COMPLEX_UNIT_DIP, 10, a.getResources().getDisplayMetrics());
        view.setPadding(px * 3, px / 2, px * 3, px / 2);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM | Gravity.CENTER_HORIZONTAL);
        lp.bottomMargin = (int) (a.getResources().getDisplayMetrics().heightPixels * 0.08);
        root.addView(view, Math.min(1, root.getChildCount()), lp);   // over the picture, under the bars / messages
    }

    private String t(String k) {
        boolean el = "el".equals(lang), de = "de".equals(lang);
        switch (k) {
            case "wait": return el ? "🗣 Ο Zima ακούει την ταινία… οι πρώτοι υπότιτλοι σε ~1 λεπτό" : de ? "🗣 Zima hört zu… erste Untertitel in ~1 Minute" : "🗣 Zima is listening… first subtitles in ~1 minute";
            case "ready": return el ? "🗣 Ελληνικοί υπότιτλοι από τον Zima ✔" : de ? "🗣 Griechische Untertitel vom Zima ✔" : "🗣 Greek subtitles from the Zima ✔";
            case "down": return el ? "⚠ Ο Zima δεν απαντά – είναι αναμμένος; Ξαναδοκιμάζω…" : de ? "⚠ Zima antwortet nicht – ist er an? Versuche weiter…" : "⚠ The Zima is not answering – is it on? Retrying…";
            case "error": return el ? "⚠ Ο Zima δεν μπόρεσε να ακούσει αυτό το βίντεο" : de ? "⚠ Zima konnte dieses Video nicht anhören" : "⚠ The Zima could not listen to this video";
            case "behind": return el ? "🗣 Ο Zima ετοιμάζει αυτό το σημείο…" : de ? "🗣 Zima bereitet diese Stelle vor…" : "🗣 The Zima is preparing this part…";
            default: return k;
        }
    }

    void start() {
        on = true;
        net = new Thread(this::loop, "zima-subs");
        net.setDaemon(true);
        net.start();
        h.post(tick);
    }

    void stop() {
        on = false;
        h.removeCallbacksAndMessages(null);
        if (net != null) net.interrupt();
        final String jid = id;
        if (!jid.isEmpty() && !"done".equals(state)) {          // film closed → the Zima stops listening (unless «prepare for later»)
            Thread t = new Thread(() -> { try { http("POST", base + "/api/stop/" + jid, "{}"); } catch (Exception ignored) { } }, "zima-stop");
            t.setDaemon(true);
            t.start();
        }
        try { root.removeView(view); } catch (Exception ignored) { }
    }

    boolean isOn() { return on; }

    // ───── network: ask the Zima, then collect what it has made ─────
    private void loop() {
        int fails = 0;
        try { Thread.sleep(2500); } catch (InterruptedException ie) { return; }   // the film first finds its start position
        while (on) {
            try {
                double now = clock.ms() / 1000.0;
                if (id.isEmpty() || (needsJump(now) && System.currentTimeMillis() - askedAt > 15000)) {
                    JSONObject b = new JSONObject();
                    b.put("url", url);
                    b.put("title", title);
                    b.put("from", Math.max(0, now));
                    JSONObject r = new JSONObject(http("POST", base + "/api/job", b.toString()));
                    id = r.optString("id", "");
                    askedFrom = now;
                    askedAt = System.currentTimeMillis();
                }
                JSONObject r = new JSONObject(http("GET", base + "/api/subs/" + id + "?since=" + got, null));
                state = r.optString("state", "");
                srcLang = r.optString("lang", "");
                JSONArray cv = r.optJSONArray("covered");
                if (cv != null) {
                    double[][] c = new double[cv.length()][];
                    for (int i = 0; i < cv.length(); i++) c[i] = new double[]{cv.getJSONArray(i).getDouble(0), cv.getJSONArray(i).getDouble(1)};
                    covered = c;
                }
                JSONArray a = r.optJSONArray("cues");
                if (a != null && a.length() > 0) {
                    ArrayList<Cue> add = new ArrayList<>();
                    for (int i = 0; i < a.length(); i++) {
                        JSONArray x = a.getJSONArray(i);
                        add.add(new Cue(x.getDouble(0), x.getDouble(1), x.getString(2)));
                    }
                    synchronized (cues) {
                        for (Cue c : add) {
                            int lo = 0, hi = cues.size();
                            while (lo < hi) { int m = (lo + hi) >>> 1; if (cues.get(m).s <= c.s) lo = m + 1; else hi = m; }
                            cues.add(lo, c);
                        }
                    }
                    got += a.length();
                }
                if (fails > 0 || saidDown) { saidDown = false; }
                fails = 0;
                if ("error".equals(state)) { h.post(() -> say.say(t("error"), 5000)); return; }
                Thread.sleep("done".equals(state) ? 30000 : 3000);
            } catch (InterruptedException ie) {
                return;
            } catch (Exception e) {
                fails++;
                if (fails == 2 && !saidDown) { saidDown = true; h.post(() -> say.say(t("down"), 5000)); }
                try { Thread.sleep(Math.min(30000, 4000L * fails)); } catch (InterruptedException ie) { return; }
            }
        }
    }

    private boolean needsJump(double now) {
        if ("done".equals(state)) return false;
        for (double[] c : covered) if (now >= c[0] && now <= c[1] + 60) return false;    // heard, or the Zima is just behind
        return Math.abs(now - askedFrom) > 30;
    }

    private static String http(String method, String u, String body) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
        c.setConnectTimeout(4000);
        c.setReadTimeout(10000);
        c.setRequestMethod(method);
        if (body != null) {
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
        }
        if (c.getResponseCode() != 200) throw new Exception("HTTP " + c.getResponseCode());
        try (InputStream in = c.getInputStream()) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[16384];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
            return new String(bo.toByteArray(), StandardCharsets.UTF_8);
        } finally {
            c.disconnect();
        }
    }

    // ───── the line that belongs to this moment ─────
    private final Runnable tick = new Runnable() {
        @Override public void run() {
            if (!on) return;
            double now = clock.ms() / 1000.0;
            String text = "";
            int n;
            synchronized (cues) {
                n = cues.size();
                int lo = 0, hi = n;
                while (lo < hi) { int m = (lo + hi) >>> 1; if (cues.get(m).s <= now) lo = m + 1; else hi = m; }
                for (int k = lo - 1; k >= Math.max(0, lo - 3); k--) {
                    Cue c = cues.get(k);
                    if (now <= c.e + 0.3) { text = c.t; break; }
                }
            }
            if (!text.contentEquals(view.getText())) view.setText(text);
            view.setVisibility(text.isEmpty() ? View.INVISIBLE : View.VISIBLE);
            if (n == 0 && !saidWait && !id.isEmpty()) { saidWait = true; say.say(t("wait"), 6000); }
            if (n > 0 && !saidReady) { saidReady = true; say.say(t("ready"), 2500); }
            h.postDelayed(this, 200);
        }
    };
}

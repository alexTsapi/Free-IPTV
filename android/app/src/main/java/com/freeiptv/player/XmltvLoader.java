package com.freeiptv.player;

import android.util.Xml;

import org.json.JSONArray;
import org.json.JSONObject;
import org.xmlpull.v1.XmlPullParser;

import java.io.BufferedInputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.Calendar;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.TimeZone;
import java.util.zip.GZIPInputStream;

/**
 * 📅 XMLTV TV guide for M3U lists (url-tvg). The file can be huge (all channels of a country for a week),
 * so it is read piece by piece and only the channels of the playlist and the next days are kept.
 * Same matching as app.js / run_pc.py: by tvg-id, else by the channel name ("GR: ERT 1 HD" = "ERT 1").
 */
public final class XmltvLoader {
    private XmltvLoader() { }

    private static final Set<String> QUALITY = new HashSet<>(java.util.Arrays.asList(
            "hd", "fhd", "uhd", "sd", "4k", "hevc", "h265", "raw", "backup", "hq", "lq"));

    static String norm(String name) {
        if (name == null) return "";
        String t = name.replaceFirst("^[A-Za-z]{2,3}\\s*[:|]\\s*", "").toLowerCase(Locale.ROOT).replace('ς', 'σ');
        StringBuilder b = new StringBuilder();
        for (String w : t.split("[^0-9a-zA-Z\\u00C0-\\u024F\\u0370-\\u03FF\\u0400-\\u04FF]+")) {
            if (!w.isEmpty() && !QUALITY.contains(w)) b.append(w);
        }
        return b.toString();
    }

    static long time(String v) {
        if (v == null || v.length() < 14) return 0;
        try {
            Calendar c = Calendar.getInstance(TimeZone.getTimeZone("UTC"));
            c.clear();
            c.set(Integer.parseInt(v.substring(0, 4)), Integer.parseInt(v.substring(4, 6)) - 1, Integer.parseInt(v.substring(6, 8)),
                    Integer.parseInt(v.substring(8, 10)), Integer.parseInt(v.substring(10, 12)), Integer.parseInt(v.substring(12, 14)));
            long sec = c.getTimeInMillis() / 1000;
            String rest = v.substring(14).trim();
            if (rest.length() >= 5 && (rest.charAt(0) == '+' || rest.charAt(0) == '-')) {
                int off = Integer.parseInt(rest.substring(1, 3)) * 3600 + Integer.parseInt(rest.substring(3, 5)) * 60;
                sec -= rest.charAt(0) == '+' ? off : -off;
            }
            return sec;
        } catch (Exception e) {
            return 0;
        }
    }

    public static String load(String url, JSONArray idsJ, JSONArray namesJ, long from, long to) throws Exception {
        Set<String> ids = new HashSet<>(), names = new HashSet<>();
        for (int i = 0; i < idsJ.length(); i++) ids.add(idsJ.optString(i));
        for (int i = 0; i < namesJ.length(); i++) names.add(namesJ.optString(i));

        HttpURLConnection c = null;
        String u = url;
        for (int hop = 0; hop < 6; hop++) {
            c = (HttpURLConnection) new URL(u).openConnection(Proxy.NO_PROXY);
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(60000);
            c.setRequestProperty("User-Agent", "VLC/3.0.20 LibVLC/3.0.20");
            c.setRequestProperty("Accept-Encoding", "gzip");
            int code = c.getResponseCode();
            String loc = c.getHeaderField("Location");
            if (code >= 300 && code < 400 && loc != null) { u = new URL(new URL(u), loc).toString(); c.disconnect(); continue; }
            if (code >= 400) throw new Exception("HTTP " + code);
            break;
        }
        InputStream in = new BufferedInputStream(c.getInputStream(), 65536);
        try {
            in.mark(4);
            int b1 = in.read(), b2 = in.read();
            in.reset();
            if (b1 == 0x1f && b2 == 0x8b) in = new BufferedInputStream(new GZIPInputStream(in, 65536), 65536);

            XmlPullParser p = Xml.newPullParser();
            p.setFeature(XmlPullParser.FEATURE_PROCESS_NAMESPACES, false);
            p.setInput(in, null);

            Set<String> keep = new HashSet<>();
            Map<String, String> map = new HashMap<>();
            JSONObject out = new JSONObject();
            int n = 0, total = 0;
            String chId = null, progCh = null, tag = null, title = null, desc = null;
            long st = 0, en = 0;
            boolean inProg = false;
            for (int ev = p.getEventType(); ev != XmlPullParser.END_DOCUMENT; ev = p.next()) {
                if (ev == XmlPullParser.START_TAG) {
                    String name = p.getName();
                    if ("channel".equals(name)) {
                        total++;
                        chId = p.getAttributeValue(null, "id");
                        if (chId != null && ids.contains(chId)) keep.add(chId);
                    } else if ("programme".equals(name)) {
                        progCh = p.getAttributeValue(null, "channel");
                        if (progCh != null && (keep.contains(progCh) || ids.contains(progCh))) {
                            st = time(p.getAttributeValue(null, "start"));
                            en = time(p.getAttributeValue(null, "stop"));
                            inProg = en > from && st < to && n < 150000;
                        } else inProg = false;
                        title = null; desc = null;
                    }
                    tag = name;
                } else if (ev == XmlPullParser.TEXT) {
                    if ("display-name".equals(tag) && chId != null) {
                        String k = norm(p.getText());
                        if (!k.isEmpty() && names.contains(k)) { keep.add(chId); if (!map.containsKey(k)) map.put(k, chId); }
                    } else if (inProg && "title".equals(tag) && title == null) title = p.getText();
                    else if (inProg && "desc".equals(tag) && desc == null) { desc = p.getText(); if (desc.length() > 200) desc = desc.substring(0, 200); }
                } else if (ev == XmlPullParser.END_TAG) {
                    String name = p.getName();
                    if ("channel".equals(name)) chId = null;
                    else if ("programme".equals(name)) {
                        if (inProg) {
                            JSONArray l = out.optJSONArray(progCh);
                            if (l == null) { l = new JSONArray(); out.put(progCh, l); }
                            JSONArray e = new JSONArray();
                            e.put(st); e.put(en); e.put(title == null ? "" : title.trim()); e.put(desc == null ? "" : desc.trim());
                            l.put(e);
                            n++;
                        }
                        inProg = false; progCh = null;
                    }
                    tag = null;
                }
            }
            JSONObject res = new JSONObject();
            res.put("ch", out);
            res.put("map", new JSONObject(map));
            res.put("n", n);
            res.put("chans", total);
            return res.toString();
        } finally {
            try { in.close(); } catch (Exception ignored) { }
            c.disconnect();
        }
    }
}

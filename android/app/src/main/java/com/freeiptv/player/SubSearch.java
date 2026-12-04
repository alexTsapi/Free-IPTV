package com.freeiptv.player;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

/**
 * Free subtitle search – no account, no API key.
 * Greek sites (same ones the Kodi add-on "subtitles.gr" uses): GreekSubs.net, Subtitles.gr
 * plus Podnapisi.net for every other language.
 */
public final class SubSearch {

    public static final class Result {
        public String source, label, lang;
        public int downloads;
        String a = "", b = "", c = "", d = "";          // what the download step needs
    }

    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
    static String GS = "https://greeksubs.net/";
    static String SG = "http://gr.greek-subtitles.com/";
    static String SG_DL = "http://www.greeksubtitles.info/getp.php?id=";
    static String PN = "https://www.podnapisi.net/subtitles/";

    private SubSearch() { }

    // ─────────────────────────── search ───────────────────────────
    /** all sources in parallel; Greek first, then the rest, most downloaded first inside each source */
    public static List<Result> search(String query, String year, int season, int episode, String langs) {
        final List<Result> gs = Collections.synchronizedList(new ArrayList<>());
        final List<Result> sg = Collections.synchronizedList(new ArrayList<>());
        final List<Result> pn = Collections.synchronizedList(new ArrayList<>());
        boolean greek = langs == null || langs.contains("el");
        List<Thread> th = new ArrayList<>();
        if (greek) {
            th.add(new Thread(() -> { try { gs.addAll(greekSubs(query, year, season, episode)); } catch (Throwable ignored) { } }));
            th.add(new Thread(() -> { try { sg.addAll(subtitlesGr(query, year, season, episode)); } catch (Throwable ignored) { } }));
        }
        th.add(new Thread(() -> { try { pn.addAll(podnapisi(query, year, season, episode, langs)); } catch (Throwable ignored) { } }));
        for (Thread t : th) t.start();
        for (Thread t : th) try { t.join(45000); } catch (InterruptedException ignored) { }
        List<Result> out = new ArrayList<>();
        for (List<Result> l : new List[]{gs, sg, pn}) {
            List<Result> copy;
            synchronized (l) { copy = new ArrayList<>(l); }
            Collections.sort(copy, (x, y) -> y.downloads - x.downloads);
            out.addAll(copy);
        }
        return out;
    }

    // ── GreekSubs.net (subztv) ──
    static List<Result> greekSubs(String title, String year, int season, int episode) throws Exception {
        List<Result> out = new ArrayList<>();
        Map<String, String> jar = new HashMap<>();
        http("GET", GS, null, null, jar);                                   // session cookie
        String card = matchCard(title, jar);
        if (card == null) return out;
        List<String> frames = new ArrayList<>();
        if (season > 0) {
            String show = text(http("GET", card, null, null, jar));
            Pattern ep = Pattern.compile("season-" + season + "-episode-" + episode + "(?!\\d)", Pattern.CASE_INSENSITIVE);
            Pattern pack = Pattern.compile("season-" + season + "(?!\\d).*?(complete[-_]pack|season[-_]pack)", Pattern.CASE_INSENSITIVE);
            String e = null, p = null;
            Matcher m = Pattern.compile("href=\"([^\"]+)\"").matcher(show);
            while (m.find()) {
                String l = abs(GS, m.group(1));
                if (!l.toLowerCase(Locale.US).contains("/view/")) continue;
                if (e == null && ep.matcher(l).find()) e = l;
                if (p == null && pack.matcher(l).find()) p = l;
            }
            if (e != null) frames.add(e);
            if (p != null) frames.add(p);
        } else frames.add(card);

        for (String frame : frames) {
            String page = text(http("GET", frame, null, frame, jar));
            String sec = secCode(page);
            Matcher tb = Pattern.compile("<tbody>([\\s\\S]*?)</tbody>", Pattern.CASE_INSENSITIVE).matcher(page);
            if (sec.isEmpty() || !tb.find()) continue;
            String ref = find("/view/([^/]+)/", frame);
            Matcher row = Pattern.compile("<tr>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE).matcher(tb.group(1));
            while (row.find()) {
                String r = row.group(1);
                if (!r.contains("alt=\"el\"")) continue;
                String token = find("downloadMe\\('([\\w-]+)'", r);
                Matcher d = Pattern.compile("</button></td>\\s*<td><span[^>]*>([^<]+)</span></td>\\s*<td>([^<]+)</td>", Pattern.CASE_INSENSITIVE).matcher(r);
                if (token.isEmpty() || !d.find()) continue;
                Result x = new Result();
                x.source = "GreekSubs";
                x.lang = "el";
                x.label = html(d.group(2).trim()) + (frame.toLowerCase(Locale.US).contains("pack") ? " (pack)" : "");
                x.downloads = num(d.group(1));
                x.a = frame;
                x.b = GS + "dll/" + token + "/0/" + sec;
                x.c = jar.containsKey("PHPSESSID") ? jar.get("PHPSESSID") : "";
                x.d = ref;
                out.add(x);
            }
        }
        return out;
    }

    /** the site searches literally: "The Matrix" finds nothing, "Matrix" does */
    private static String matchCard(String title, Map<String, String> jar) throws Exception {
        String want = norm(title), want2 = norm(title.replaceFirst("(?i)^(the|a|an)\\s+", ""));
        String fallback = null;
        for (String kw : new String[]{title, title.replaceFirst("(?i)^(the|a)\\s+", "")}) {
            if (kw.trim().isEmpty()) continue;
            String page = text(http("GET", GS + "search/" + URLEncoder.encode(kw, "UTF-8"), null, null, jar));
            Matcher m = Pattern.compile("<a[^>]*href=\"(" + Pattern.quote(GS) + "view/[^\"]+)\"[^>]*>[\\s\\S]*?movie-title-tooltip\"[^>]*>\\s*<div[^>]*>\\s*([^<>]+?)\\s*</div>",
                    Pattern.CASE_INSENSITIVE).matcher(page);
            while (m.find()) {
                String name = norm(html(m.group(2)).replaceAll("\\s*\\(.*?\\)\\s*", " "));
                if (name.equals(want) || name.equals(want2)) return m.group(1);
                if (fallback == null && name.length() > 2 && (name.startsWith(want2) || want2.startsWith(name))) fallback = m.group(1);
            }
            if (fallback != null) return fallback;
        }
        return null;
    }

    private static String secCode(String page) {
        String s = find("<input[^>]*id=\"secCode\"[^>]*value=\"([^\"]+)\"", page);
        return s.isEmpty() ? find("<input[^>]*value=\"([^\"]+)\"[^>]*id=\"secCode\"", page) : s;
    }

    // ── Subtitles.gr (greek-subtitles.com) ──
    static List<Result> subtitlesGr(String title, String year, int season, int episode) throws Exception {
        List<Result> out = new ArrayList<>();
        String q = title + (season > 0 ? String.format(Locale.US, " S%02dE%02d", season, episode) : (year.isEmpty() ? "" : " " + year));
        String page = text(http("GET", SG + "search.php?name=" + URLEncoder.encode(q, "UTF-8"), null, null, null));
        Matcher row = Pattern.compile("<tr[^>]*\\son\\w+=[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE).matcher(page);
        while (row.find()) {
            String r = row.group(1);
            if (!r.contains("flags/el.gif")) continue;
            Matcher a = Pattern.compile("<a[^>]*href=['\"]?([^'\" >]+)['\"]?[^>]*onclick=['\"]?runme[^>]*>([\\s\\S]*?)</a>|<a[^>]*onclick=['\"]?runme[^>]*href=['\"]?([^'\" >]+)['\"]?[^>]*>([\\s\\S]*?)</a>",
                    Pattern.CASE_INSENSITIVE).matcher(r);
            if (!a.find()) continue;
            String href = a.group(1) != null ? a.group(1) : a.group(3);
            String name = (a.group(2) != null ? a.group(2) : a.group(4)).replaceAll("<.+?>", " ").replaceAll("\\s+", " ").trim();
            String id = find("/(\\d+)/", href + "/");
            if (id.isEmpty()) continue;
            Result x = new Result();
            x.source = "Subtitles.gr";
            x.lang = "el";
            x.label = html(name);
            x.downloads = num(find("class=['\"]?latest_downloads['\"]?[^>]*>([\\s\\S]*?)</td>", r));
            x.a = id;
            out.add(x);
        }
        return out;
    }

    // ── Podnapisi.net (every language) ──
    static List<Result> podnapisi(String title, String year, int season, int episode, String langs) throws Exception {
        List<Result> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        List<String[]> tries = new ArrayList<>();
        if (!year.isEmpty() && season == 0) tries.add(new String[]{title, year});
        tries.add(new String[]{title, ""});
        for (String[] tr : tries) {
            for (String lang : (langs == null ? "el,en" : langs).split(",")) {
                lang = lang.trim();
                if (lang.isEmpty()) continue;
                try {
                    String url = PN + "search/old?sXML=1&sL=" + lang + "&sK=" + URLEncoder.encode(tr[0], "UTF-8")
                            + (tr[1].isEmpty() ? "" : "&sY=" + tr[1]) + (season > 0 ? "&sTS=" + season + "&sTE=" + episode : "");
                    String xml = text(http("GET", url, null, null, null));
                    Matcher m = Pattern.compile("<subtitle>(.*?)</subtitle>", Pattern.DOTALL).matcher(xml);
                    while (m.find() && out.size() < 40) {
                        String b = m.group(1), pid = xml(b, "pid");
                        if (pid.isEmpty() || !seen.add(pid)) continue;
                        Result x = new Result();
                        x.source = "Podnapisi";
                        x.lang = xml(b, "language").isEmpty() ? lang : xml(b, "language");
                        String rel = xml(b, "release").trim().split("\\s+")[0];
                        x.label = rel.isEmpty() ? xml(b, "title") : rel;
                        x.downloads = num(xml(b, "downloads"));
                        x.a = pid;
                        out.add(x);
                    }
                } catch (Throwable ignored) { }
            }
            if (!out.isEmpty()) break;
        }
        return out;
    }

    // ─────────────────────────── download → subtitle bytes ───────────────────────────
    public static byte[] download(Result r, int season, int episode) throws Exception {
        byte[] data;
        if ("GreekSubs".equals(r.source)) {
            Map<String, String> jar = new HashMap<>();
            if (!r.c.isEmpty()) jar.put("PHPSESSID", r.c);
            String init = text(http("GET", r.b, null, r.a, jar));
            String uid = inputValue(init, "uid");
            String outName = inputValue(init, "output");
            if (uid.isEmpty()) uid = r.d;
            if (outName.isEmpty()) outName = r.label + ".srt";
            String body = "langcode=el&uid=" + URLEncoder.encode(uid, "UTF-8") + "&output="
                    + URLEncoder.encode(outName.toLowerCase(Locale.US), "UTF-8") + "&dll=1";
            data = http("POST", r.b, body, r.b, jar);
        } else if ("Subtitles.gr".equals(r.source)) {
            data = http("GET", SG_DL + r.a, null, SG, null);
        } else {
            data = http("GET", PN + r.a + "/download", null, null, null);
        }
        if (data.length > 4 && data[0] == 'P' && data[1] == 'K') data = subFromZip(data, season, episode);
        if (data == null || data.length < 10) throw new Exception("no subtitle in file");
        return data;
    }

    /** picks the .srt for this episode out of season packs, otherwise the first one */
    static byte[] subFromZip(byte[] zip, int season, int episode) throws Exception {
        Pattern want = season > 0 ? Pattern.compile("s0?" + season + "\\s*[ex]0?" + episode + "(?!\\d)|\\b" + season + "x0?" + episode + "(?!\\d)", Pattern.CASE_INSENSITIVE) : null;
        byte[] first = null;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                String n = e.getName().toLowerCase(Locale.US);
                if (e.isDirectory() || !(n.endsWith(".srt") || n.endsWith(".sub") || n.endsWith(".ass") || n.endsWith(".ssa"))) continue;
                byte[] b = readAll(z, 8 * 1024 * 1024);
                if (want == null || want.matcher(n).find()) return b;
                if (first == null) first = b;
            }
        }
        return first;
    }

    // ─────────────────────────── http helpers ───────────────────────────
    static byte[] http(String method, String url, String body, String referer, Map<String, String> jar) throws Exception {
        String u = url;
        for (int hop = 0; hop < 8; hop++) {
            HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(25000);
            c.setRequestProperty("User-Agent", UA);
            c.setRequestProperty("Accept-Language", "el-GR,el;q=0.9,en;q=0.8");
            if (referer != null) c.setRequestProperty("Referer", referer);
            if (jar != null && !jar.isEmpty()) {
                StringBuilder ck = new StringBuilder();
                for (Map.Entry<String, String> en : jar.entrySet()) ck.append(ck.length() > 0 ? "; " : "").append(en.getKey()).append('=').append(en.getValue());
                c.setRequestProperty("Cookie", ck.toString());
            }
            if (body != null && hop == 0) {
                c.setRequestMethod("POST");
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/x-www-form-urlencoded");
                c.setRequestProperty("Origin", GS.substring(0, GS.length() - 1));
                try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
            }
            int code = c.getResponseCode();
            if (jar != null) {
                List<String> sc = c.getHeaderFields().get("Set-Cookie");
                if (sc != null) for (String s : sc) {
                    String kv = s.split(";", 2)[0];
                    int eq = kv.indexOf('=');
                    if (eq > 0) jar.put(kv.substring(0, eq).trim(), kv.substring(eq + 1).trim());
                }
            }
            String loc = c.getHeaderField("Location");
            if (code >= 300 && code < 400 && loc != null) {
                u = new URL(new URL(u), loc.replace(" ", "%20")).toString();
                c.disconnect();
                body = null;
                continue;
            }
            if (code != 200) throw new Exception("HTTP " + code);
            try (InputStream in = c.getInputStream()) { return readAll(in, 8 * 1024 * 1024); }
        }
        throw new Exception("too many redirects");
    }

    private static byte[] readAll(InputStream in, int max) throws Exception {
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        byte[] buf = new byte[16384];
        int r;
        while ((r = in.read(buf)) > 0 && bo.size() < max) bo.write(buf, 0, r);
        return bo.toByteArray();
    }

    private static String text(byte[] b) { return new String(b, StandardCharsets.UTF_8); }

    private static String find(String re, String s) {
        Matcher m = Pattern.compile(re, Pattern.CASE_INSENSITIVE).matcher(s);
        return m.find() ? m.group(1) : "";
    }

    private static String inputValue(String page, String name) {
        String v = find("<input[^>]*name=\"" + name + "\"[^>]*value=\"([^\"]*)\"", page);
        return v.isEmpty() ? find("<input[^>]*value=\"([^\"]*)\"[^>]*name=\"" + name + "\"", page) : v;
    }

    private static String xml(String block, String tag) {
        String v = find("<" + tag + ">([\\s\\S]*?)</" + tag + ">", block);
        return html(v.replace("<![CDATA[", "").replace("]]>", "")).trim();
    }

    static String html(String s) {
        return s.replace("&amp;", "&").replace("&quot;", "\"").replace("&#39;", "'").replace("&#039;", "'")
                .replace("&lt;", "<").replace("&gt;", ">").replace("&nbsp;", " ");
    }

    private static String abs(String base, String href) {
        try { return new URL(new URL(base), href).toString(); } catch (Exception e) { return href; }
    }

    private static int num(String s) {
        try { return Integer.parseInt(s.replaceAll("[^0-9]", "")); } catch (Exception e) { return 0; }
    }

    static String norm(String s) {
        return s.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", "");
    }
}

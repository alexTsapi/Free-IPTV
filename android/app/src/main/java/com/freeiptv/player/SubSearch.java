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
        public double fps;                               // 5.3.4 · frame rate the subtitle was made for, when the site says it
        String a = "", b = "", c = "", d = "";          // what the download step needs
    }

    private static final String UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";
    static String GS = "https://greeksubs.net/";
    static String SG = "http://gr.greek-subtitles.com/";
    static String SG_DL = "http://www.greeksubtitles.info/getp.php?id=";
    static String PN = "https://www.podnapisi.net/subtitles/";
    static String OS = "https://rest.opensubtitles.org/search/";       // 3.7 · OpenSubtitles (the biggest, many Greek ones), no account
    static String YS = "https://yts-subs.com/";                        // 3.7 · YIFY subtitles (films), no account
    static String YS_DL = "https://subtitles.yts-subs.com/subtitles/";
    // 5.3.2 · 🔑 OpenSubtitles.com (the new site Kodi and Jellyfin use) – only when the user entered their own free API key in Settings
    static volatile String OSC_KEY = "", OSC_USER = "", OSC_PASS = "", OSC_UA = "Theatro v5.3.2";
    static String OSC = "https://api.opensubtitles.com/api/v1/";
    private static volatile String oscToken = null, oscBase = null;
    static boolean oscOn() { return OSC_KEY != null && OSC_KEY.trim().length() >= 16; }
    // 5.3.3 · 🔑 SubDL and SubSource – also only with the user's own free key
    static volatile String SDL_KEY = "", SSRC_KEY = "";
    static String SDL = "https://api.subdl.com/api/v1/subtitles", SDL_DL = "https://dl.subdl.com";
    static String SSRC = "https://api.subsource.net/api/v1/";
    static boolean sdlOn() { return SDL_KEY != null && SDL_KEY.trim().length() >= 8; }
    static boolean ssrcOn() { return SSRC_KEY != null && SSRC_KEY.trim().length() >= 8; }

    private SubSearch() { }

    /** 3.6 · what the search is doing right now, so the viewer sees it (not just «loading…»)
     *  kind: "try" (a name is searched: a = name) · "site" (a = site, n = found, -1 = no answer, -2 = asking now)
     *        "dl" (n = subtitles being downloaded) · "none" (nothing anywhere) */
    public interface Status { void say(String kind, String a, int n); }

    /** the steps of a job as text lines (shown by the player) */
    public static final class Steps implements Status {
        public final List<String[]> tries = Collections.synchronizedList(new ArrayList<>());   // [name, "site:n site:n …"]
        public volatile String phase = "search";      // search · dl · done · none
        public volatile int dl = 0;
        private final Map<String, Integer> sites = new java.util.LinkedHashMap<>();
        @Override public synchronized void say(String kind, String a, int n) {
            switch (kind) {
                case "try": sites.clear(); tries.add(new String[]{a, ""}); break;
                case "site": sites.put(a, n); if (!tries.isEmpty()) tries.get(tries.size() - 1)[1] = encode(); break;
                case "dl": phase = "dl"; dl = n; break;
                case "none": phase = "none"; break;
                default: break;
            }
        }
        private String encode() {
            StringBuilder b = new StringBuilder();
            for (Map.Entry<String, Integer> e : sites.entrySet()) b.append(e.getKey()).append(':').append(e.getValue()).append(';');
            return b.toString();
        }
        /** the lines for the screen, with the words of the app's language */
        public String text(String lang) {
            boolean el = "el".equals(lang), de = "de".equals(lang);
            StringBuilder b = new StringBuilder();
            List<String[]> copy;
            synchronized (tries) { copy = new ArrayList<>(tries); }
            int from = Math.max(0, copy.size() - 3);                     // the last 3 names tried
            for (int i = from; i < copy.size(); i++) {
                String[] t = copy.get(i);
                b.append("🔎 «").append(t[0]).append("»\n");
                StringBuilder row = new StringBuilder("    ");
                for (String part : t[1].split(";")) {
                    if (part.isEmpty()) continue;
                    int c = part.lastIndexOf(':');
                    String site = part.substring(0, c);
                    int n = Integer.parseInt(part.substring(c + 1));
                    row.append(site).append(' ').append(n == -2 ? "…" : n == -1 ? (el ? "⚠ δεν απαντά" : de ? "⚠ antwortet nicht" : "⚠ no answer")
                            : n == 0 ? "✕" : "✔ " + n).append("   ");
                }
                b.append(row.toString().replaceAll("\\s+$", "")).append("\n");
            }
            if ("dl".equals(phase)) b.append(el ? "⬇ Κατεβάζω " + dl + " υπότιτλους και διαλέγω αυτόν που ταιριάζει…" : de ? "⬇ Lade " + dl + " Untertitel und wähle den passenden…" : "⬇ Downloading " + dl + " subtitles, picking the one that fits…");
            if ("none".equals(phase)) b.append(el ? "✕ Δεν βρέθηκε τίποτα σε καμία σελίδα" : de ? "✕ Auf keiner Seite etwas gefunden" : "✕ Nothing found on any site");
            return b.toString().trim();
        }
    }

    // ─────────────────────────── search ───────────────────────────
    // ───────── 💬 automatic subtitles: searched early (while choosing the episode) and kept ready ─────────
    /** one search for one film / episode in one language; filled in the background */
    public static final class Job {
        public volatile boolean searched = false, done = false;
        public final List<Result> results = Collections.synchronizedList(new ArrayList<>());
        public final Map<Result, String> texts = new java.util.concurrent.ConcurrentHashMap<>();   // downloaded, UTF-8
        public final long started = System.currentTimeMillis();
        public final Steps steps = new Steps();          // 3.6 · what is happening, for the screen
    }

    private static final Object GS_LOCK = new Object();
    private static final Map<String, Job> JOBS = new java.util.concurrent.ConcurrentHashMap<>();
    private static final java.util.concurrent.ExecutorService POOL = java.util.concurrent.Executors.newFixedThreadPool(8);

    public static String jobKey(String query, int season, int episode, String lang) {
        return query.toLowerCase(Locale.ROOT) + "|" + season + "|" + episode + "|" + lang;
    }

    /** starts (once) the search + download of the best candidates; returns at once */
    // ─────────────── 5.3.4 · 🎯 the video's quality, known before the download (from the name: «4K», «FHD», «WEB-DL» …) ───────────────
    static volatile String HINT_RES = "", HINT_SRC = "";
    static volatile double HINT_FPS = 0;
    public static void hint(String streamName) {
        String n = streamName == null ? "" : streamName;
        String r = resTag(n);
        if (r.isEmpty()) {
            if (Pattern.compile("(?i)\\b(fhd|full ?hd)\\b").matcher(n).find()) r = "1080p";
            else if (Pattern.compile("(?i)\\bhd\\b").matcher(n).find()) r = "720p";
        }
        HINT_RES = r;
        HINT_SRC = srcTag(n);
    }
    /** BluRay / WEB-DL / WEBRip / HDTV / DVD … – the kind of copy a subtitle (or a video) was made from */
    public static String srcTag(String label) {
        String l = label == null ? "" : label.toLowerCase(Locale.ROOT);
        if (l.matches("(?s).*\\b(blu-?ray|bdrip|brrip|bdremux|remux)\\b.*")) return "bluray";
        if (l.matches("(?s).*\\bweb[-. ]?dl\\b.*")) return "webdl";
        if (l.matches("(?s).*\\bweb[-. ]?rip\\b.*")) return "webrip";
        if (l.matches("(?s).*\\b(hdtv|pdtv)\\b.*")) return "hdtv";
        if (l.matches("(?s).*\\b(dvdrip|dvd)\\b.*")) return "dvd";
        if (l.matches("(?s).*\\bweb\\b.*")) return "webdl";
        return "";
    }
    /** before any download: the results that match the video's quality and frame rate go first */
    static int preScore(Result r, String res, String src, double fps) {
        int s = 0;
        String t = resTag(r.label);
        if (!res.isEmpty() && t.equals(res)) s += 30; else if (!res.isEmpty() && !t.isEmpty()) s -= 10;
        String k = srcTag(r.label);
        if (!src.isEmpty() && k.equals(src)) s += 15;
        if (fps > 0 && r.fps > 0) s += Math.abs(fps - r.fps) < 0.05 ? 25 : -10;
        return s + Math.min(10, (int) Math.round(Math.log10(Math.max(1, r.downloads)) * 3));
    }
    static double dbl(String s) {
        try { double d = Double.parseDouble(s == null ? "" : s.trim().replace(',', '.')); return d > 5 && d < 121 ? d : 0; } catch (Exception e) { return 0; }
    }

    public static Job prefetch(List<String> titles, String year, int season, int episode, String lang) {
        String k = jobKey(titles.isEmpty() ? "" : titles.get(0), season, episode, lang);
        Job old = JOBS.get(k);
        if (old != null && System.currentTimeMillis() - old.started < 3 * 3600000L) return old;
        Job j = new Job();
        JOBS.put(k, j);
        if (JOBS.size() > 30) for (String x : new ArrayList<>(JOBS.keySet())) if (JOBS.size() > 20) JOBS.remove(x);
        POOL.execute(() -> {
            try {
                List<Result> found = searchAll(titles, year, season, episode, lang, j.steps);
                for (Result r : found) if (lang.equalsIgnoreCase(r.lang)) j.results.add(r);
            } catch (Throwable ignored) { }
            j.searched = true;
            List<Result> top;
            synchronized (j.results) {
                // 5.3.2 · OpenSubtitles.com counts every download against the user's daily limit: the automatic pick
                // tries the free sites first and takes at most one OpenSubtitles.com file, only when nothing else was found
                top = new ArrayList<>();
                Result firstOsc = null;
                final String hr = HINT_RES, hs = HINT_SRC; final double hf = HINT_FPS;
                List<Result> ranked = new ArrayList<>(j.results);
                Collections.sort(ranked, (x, y) -> preScore(y, hr, hs, hf) - preScore(x, hr, hs, hf));   // 5.3.4 · same quality first
                for (Result r : ranked) {
                    if ("OpenSubtitles.com".equals(r.source)) { if (firstOsc == null) firstOsc = r; continue; }
                    if (top.size() < 10) top.add(r);
                }
                if (top.isEmpty() && firstOsc != null) top.add(firstOsc);
            }
            if (top.isEmpty()) { j.steps.say("none", "", 0); j.done = true; return; }
            j.steps.say("dl", "", top.size());
            java.util.concurrent.CountDownLatch left = new java.util.concurrent.CountDownLatch(top.size());
            for (Result r : top) POOL.execute(() -> {                         // all candidates at the same time
                try {
                    byte[] b = download(r, season, episode);
                    j.texts.put(r, new String(utf8(b, r.lang), StandardCharsets.UTF_8));
                } catch (Throwable ignored) { }
                left.countDown();
            });
            try { left.await(60, java.util.concurrent.TimeUnit.SECONDS); } catch (InterruptedException ignored) { }
            j.done = true;
        });
        return j;
    }

    /** old Greek / Western subtitle files are not UTF-8 */
    public static byte[] utf8(byte[] b, String lang) {
        try {
            StandardCharsets.UTF_8.newDecoder().onMalformedInput(java.nio.charset.CodingErrorAction.REPORT).decode(java.nio.ByteBuffer.wrap(b));
            return b;
        } catch (Exception notUtf8) {
            try { return new String(b, "el".equals(lang) ? "windows-1253" : "windows-1252").getBytes(StandardCharsets.UTF_8); }
            catch (Exception e) { return b; }
        }
    }

    /** tries every name the film / series is known by, and shorter forms of it, until something is found */
    public static List<Result> searchAll(List<String> titles, String year, int season, int episode, String langs) {
        return searchAll(titles, year, season, episode, langs, null);
    }

    public static List<Result> searchAll(List<String> titles, String year, int season, int episode, String langs, Status st) {
        List<String> tries = new ArrayList<>();
        for (String t : titles) {
            if (t == null) continue;
            t = t.trim();
            if (t.length() < 2) continue;
            addTry(tries, t);
        }
        for (String t : new ArrayList<>(tries)) {
            addTry(tries, t.split("\\s+[-:|]\\s+|:|\\s+\\(")[0].trim());   // "Star Wars: The Clone Wars" → "Star Wars"
            addTry(tries, t.replaceFirst("(?i)^(the|a|an)\\s+", ""));
        }
        long until = System.currentTimeMillis() + 40000;
        for (String t : tries) {
            if (System.currentTimeMillis() > until) break;              // never longer than ~40 s in total
            if (st != null) st.say("try", t + (year != null && !year.isEmpty() ? " (" + year + ")" : "")
                    + (season > 0 ? String.format(Locale.US, " S%02dE%02d", season, episode) : ""), 0);
            List<Result> r = search(t, year, season, episode, langs, st);
            if (!r.isEmpty()) return r;
        }
        if (st != null) st.say("none", "", 0);
        return new ArrayList<>();
    }

    private static void addTry(List<String> l, String t) {
        if (t.length() < 3) return;
        for (String x : l) if (norm(x).equals(norm(t))) return;
        l.add(t);
    }

    /** all sources in parallel; Greek first, then the rest, most downloaded first inside each source */
    public static List<Result> search(String query, String year, int season, int episode, String langs) {
        return search(query, year, season, episode, langs, null);
    }

    /** one site: asks it and tells the screen what came back (✔ n · ✕ · ⚠ no answer) */
    private static Thread site(String name, Status st, List<Result> into, java.util.concurrent.Callable<List<Result>> ask) {
        if (st != null) st.say("site", name, -2);
        return new Thread(() -> {
            try {
                List<Result> r = ask.call();
                into.addAll(r);
                if (st != null) st.say("site", name, r.size());
            } catch (Throwable e) {
                if (st != null) st.say("site", name, -1);
            }
        });
    }

    public static List<Result> search(String query, String year, int season, int episode, String langs, Status st) {
        final List<Result> gs = Collections.synchronizedList(new ArrayList<>());
        final List<Result> sg = Collections.synchronizedList(new ArrayList<>());
        final List<Result> pn = Collections.synchronizedList(new ArrayList<>());
        boolean greek = langs == null || langs.contains("el");
        List<Thread> th = new ArrayList<>();
        if (greek) {
            th.add(site("GreekSubs", st, gs, () -> greekSubs(query, year, season, episode)));
            // 5.3.1 · Subtitles.gr (greek-subtitles.com) no longer answers – not asked any more
        }
        th.add(site("Podnapisi", st, pn, () -> podnapisi(query, year, season, episode, langs)));
        final List<Result> os = Collections.synchronizedList(new ArrayList<>());
        final List<Result> ys = Collections.synchronizedList(new ArrayList<>());
        th.add(site("OpenSubtitles", st, os, () -> openSubtitles(query, year, season, episode, langs)));
        if (season == 0) th.add(site("YIFY", st, ys, () -> yify(query, year, langs)));
        final List<Result> oc = Collections.synchronizedList(new ArrayList<>());
        final boolean withOsc = oscOn();
        if (withOsc) th.add(site("OpenSubtitles.com", st, oc, () -> openSubtitlesCom(query, year, season, episode, langs)));
        final List<Result> sd = Collections.synchronizedList(new ArrayList<>());
        final List<Result> sr = Collections.synchronizedList(new ArrayList<>());
        final boolean withSdl = sdlOn(), withSsrc = ssrcOn();
        if (withSdl) th.add(site("SubDL", st, sd, () -> subdl(query, year, season, episode, langs)));
        if (withSsrc) th.add(site("SubSource", st, sr, () -> subsource(query, year, season, episode, langs)));
        for (Thread t : th) t.start();
        long end = System.currentTimeMillis() + 25000;                  // a slow site does not hold up the others
        for (Thread t : th) try { t.join(Math.max(1, end - System.currentTimeMillis())); } catch (InterruptedException ignored) { }
        if (st != null) {                                               // still asking after 25 s = no answer
            List<String> nl = new ArrayList<>();
            if (greek) nl.add("GreekSubs");
            nl.add("Podnapisi"); nl.add("OpenSubtitles");
            if (season == 0) nl.add("YIFY");
            if (withOsc) nl.add("OpenSubtitles.com");
            if (withSdl) nl.add("SubDL");
            if (withSsrc) nl.add("SubSource");
            String[] names = nl.toArray(new String[0]);
            for (int i = 0; i < th.size(); i++) if (th.get(i).isAlive()) st.say("site", names[i], -1);
        }
        List<Result> out = new ArrayList<>();
        for (List<Result> l : new List[]{gs, sg, oc, sd, sr, os, pn, ys}) {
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
        String card = matchCard(title, season > 0, jar);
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

    /** the site searches literally: "The Matrix" may find nothing while "Matrix" does */
    private static String matchCard(String title, boolean series, Map<String, String> jar) throws Exception {
        String best = null;
        int bestScore = 0;
        for (String kw : new String[]{title, title.replaceFirst("(?i)^(the|a|an)\\s+", "")}) {
            if (kw.trim().isEmpty()) continue;
            String page = text(http("GET", GS + "search/" + URLEncoder.encode(kw, "UTF-8"), null, null, jar));
            Matcher m = Pattern.compile("<a[^>]*href=\"(" + Pattern.quote(GS) + "view/[^\"]+)\"[^>]*>([\\s\\S]*?)</a>", Pattern.CASE_INSENSITIVE).matcher(page);
            while (m.find()) {
                String link = m.group(1), inner = m.group(2);
                String name = find("movie-title-tooltip\"[^>]*>\\s*<div[^>]*>\\s*([^<>]+?)\\s*</div>", inner);
                if (name.isEmpty()) name = link.replaceAll(".*/subtitle-for-", "").replace('-', ' ');
                name = html(name).replaceAll("\\s*\\(.*?\\)\\s*", " ");
                boolean pack = link.toLowerCase(Locale.US).contains("season-pack") || link.toLowerCase(Locale.US).contains(":season:");
                if (pack) continue;                                       // packs are found again from the show page
                int sc = titleScore(title, name);
                if (sc > bestScore) { bestScore = sc; best = link; }
            }
            if (bestScore >= 90) break;
        }
        return bestScore >= 60 ? best : null;
    }

    /** 100 = same name; less when words are missing or extra */
    static int titleScore(String want, String got) {
        List<String> a = words(want), b = words(got);
        if (a.isEmpty() || b.isEmpty()) return 0;
        if (String.join("", a).equals(String.join("", b))) return 100;
        int hit = 0;
        for (String w : a) if (b.contains(w)) hit++;
        int extra = 0;
        for (String w : b) if (!a.contains(w)) extra++;
        return Math.max(0, hit * 100 / a.size() - extra * 8);
    }

    static List<String> words(String s) {
        List<String> out = new ArrayList<>();
        for (String w : s.toLowerCase(Locale.ROOT).split("[^\\p{L}\\p{N}]+")) {
            if (w.isEmpty() || w.equals("the") || w.equals("a") || w.equals("an") || w.equals("and") || w.equals("of")) continue;
            out.add(w);
        }
        return out;
    }

    private static String secCode(String page) {
        String s = find("<input[^>]*id=\"secCode\"[^>]*value=\"([^\"]+)\"", page);
        return s.isEmpty() ? find("<input[^>]*value=\"([^\"]+)\"[^>]*id=\"secCode\"", page) : s;
    }

    // ── Subtitles.gr (greek-subtitles.com) ──
    static List<Result> subtitlesGr(String title, String year, int season, int episode) throws Exception {
        List<Result> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        List<String> qs = new ArrayList<>();
        if (season > 0) {
            qs.add(title + String.format(Locale.US, " S%02dE%02d", season, episode));
            qs.add(title + " " + season + "x" + String.format(Locale.US, "%02d", episode));
        } else {
            if (!year.isEmpty()) qs.add(title + " " + year);
            qs.add(title);
        }
        Pattern ep = season > 0 ? episodePattern(season, episode) : null;
        for (String q : qs) {
            String page;
            try { page = text(http("GET", SG + "search.php?name=" + URLEncoder.encode(q, "UTF-8"), null, null, null)); }
            catch (Exception e) { continue; }
            Matcher row = Pattern.compile("<tr[^>]*\\son\\w+=[^>]*>([\\s\\S]*?)</tr>", Pattern.CASE_INSENSITIVE).matcher(page);
            while (row.find()) {
                String r = row.group(1);
                if (!r.contains("flags/el.gif")) continue;
                Matcher a = Pattern.compile("<a[^>]*href=['\"]?([^'\" >]+)['\"]?[^>]*onclick=['\"]?runme[^>]*>([\\s\\S]*?)</a>|<a[^>]*onclick=['\"]?runme[^>]*href=['\"]?([^'\" >]+)['\"]?[^>]*>([\\s\\S]*?)</a>",
                        Pattern.CASE_INSENSITIVE).matcher(r);
                if (!a.find()) continue;
                String href = a.group(1) != null ? a.group(1) : a.group(3);
                String name = html((a.group(2) != null ? a.group(2) : a.group(4)).replaceAll("<.+?>", " ").replaceAll("\\s+", " ").trim());
                String id = find("/(\\d+)/?$", href.replaceAll("/+$", "/"));
                if (id.isEmpty()) id = find("/(\\d+)/", href + "/");
                if (id.isEmpty() || !seen.add(id)) continue;
                if (ep != null && !ep.matcher(name).find()) continue;     // another episode
                if (!containsTitle(name, title)) continue;              // another film / series
                if (season == 0 && Pattern.compile("(?i)\\bs\\d{1,2}\\s*e\\d{1,2}\\b|\\b\\d{1,2}x\\d{2}\\b").matcher(name).find()) continue;
                Result x = new Result();
                x.source = "Subtitles.gr";
                x.lang = "el";
                x.label = name;
                x.downloads = num(find("class=['\"]?latest_downloads['\"]?[^>]*>([\\s\\S]*?)</td>", r));
                x.a = id;
                out.add(x);
            }
            if (out.size() >= 25) break;
        }
        return out;
    }

    /** S06E12, s06 e12, 6x12, 06x12, s06 12 – but not 16x12 or S06E121 */
    static Pattern episodePattern(int season, int episode) {
        return Pattern.compile("(?i)(?<![0-9])(s0?" + season + "[ ._-]*e?0?" + episode + "|0?" + season + "x0?" + episode + ")(?![0-9])");
    }

    /** every word of the title appears in the release name */
    static boolean containsTitle(String release, String title) {
        List<String> r = words(release.replaceAll("[._]", " ")), t = words(title);
        if (t.isEmpty()) return true;
        for (String w : t) if (!r.contains(w)) return false;
        return true;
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

    private static final String[][] OS_LANG = {{"el", "ell"}, {"en", "eng"}, {"de", "ger"}, {"fr", "fre"}, {"it", "ita"}, {"es", "spa"},
            {"tr", "tur"}, {"ro", "rum"}, {"pl", "pol"}, {"pt", "por"}, {"nl", "dut"}, {"ru", "rus"}, {"bg", "bul"}, {"sr", "scc"}, {"hr", "hrv"}, {"ar", "ara"}};
    private static String osLang(String two) { for (String[] l : OS_LANG) if (l[0].equals(two)) return l[1]; return null; }
    private static String twoLang(String three) { for (String[] l : OS_LANG) if (l[1].equals(three)) return l[0]; return three; }

    /** 3.7 · OpenSubtitles.org (old open search, no account): film by name, series by name + season + episode */
    static List<Result> openSubtitles(String title, String year, int season, int episode, String langs) throws Exception {
        List<String> ls = new ArrayList<>();
        for (String l : (langs == null ? "el,en" : langs).split(",")) { String x = osLang(l.trim()); if (x != null && !ls.contains(x)) ls.add(x); }
        if (ls.isEmpty()) return new ArrayList<>();
        String q = URLEncoder.encode(title.toLowerCase(Locale.ROOT), "UTF-8").replace("+", "%20");
        String url = OS + (season > 0 ? "episode-" + episode + "/" : "") + "query-" + q + (season > 0 ? "/season-" + season : "")
                + "/sublanguageid-" + android.text.TextUtils.join(",", ls);
        org.json.JSONArray a = new org.json.JSONArray(text(http("GET", url, null, null, null)));
        List<Result> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < a.length() && out.size() < 40; i++) {
            org.json.JSONObject o = a.getJSONObject(i);
            String name = o.optString("MovieName", "").replaceAll("^\"(.*)\".*$", "$1");      // series: «"Breaking Bad" Pilot»
            if (titleScore(title, name) < 50 && titleScore(title, o.optString("MovieNameEng", "")) < 50) continue;   // another film with a similar name
            String y = o.optString("MovieYear", "");
            if (season == 0 && !year.isEmpty() && !y.isEmpty() && Math.abs(num(y) - num(year)) > 1) continue;
            if (season > 0 && (num(o.optString("SeriesSeason")) != season || num(o.optString("SeriesEpisode")) != episode)) continue;
            String link = o.optString("SubDownloadLink", "");
            if (link.isEmpty() || !seen.add(o.optString("IDSubtitleFile"))) continue;
            Result x = new Result();
            x.source = "OpenSubtitles";
            x.lang = twoLang(o.optString("SubLanguageID", ""));
            String rel = o.optString("MovieReleaseName", "").trim();
            x.label = rel.isEmpty() ? o.optString("SubFileName", name) : rel;
            x.downloads = num(o.optString("SubDownloadsCnt", "0"));
            x.fps = dbl(o.optString("MovieFPS", ""));
            x.a = link;
            out.add(x);
        }
        return out;
    }

    private static final String[][] YS_LANG = {{"el", "Greek"}, {"en", "English"}, {"de", "German"}, {"fr", "French"}, {"it", "Italian"}, {"es", "Spanish"},
            {"tr", "Turkish"}, {"ro", "Romanian"}, {"pl", "Polish"}, {"pt", "Portuguese"}, {"nl", "Dutch"}, {"ru", "Russian"}, {"bg", "Bulgarian"}, {"sr", "Serbian"}, {"hr", "Croatian"}, {"ar", "Arabic"}};

    /** 3.7 · YIFY subtitles (films only): name → IMDb page → the lines of the wanted language */
    static List<Result> yify(String title, String year, String langs) throws Exception {
        Map<String, String> want = new HashMap<>();
        for (String l : (langs == null ? "el,en" : langs).split(",")) for (String[] y : YS_LANG) if (y[0].equals(l.trim())) want.put(y[1].toLowerCase(Locale.ROOT), y[0]);
        List<Result> out = new ArrayList<>();
        if (want.isEmpty()) return out;
        org.json.JSONArray a = new org.json.JSONArray(text(http("GET", YS + "search/ajax/" + URLEncoder.encode(title, "UTF-8").replace("+", "%20"), null, null, null)));
        String imdb = null;
        int best = 0;
        for (int i = 0; i < a.length(); i++) {
            org.json.JSONObject o = a.getJSONObject(i);
            int sc = titleScore(title, o.optString("mov_title", ""));
            if (!year.isEmpty()) sc += o.optString("mov_year", "").equals(year) ? 30 : -40;
            if (sc > best) { best = sc; imdb = o.optString("mov_imdb_code", ""); }
        }
        if (imdb == null || imdb.isEmpty() || best < 60) return out;
        String page = text(http("GET", YS + "movie-imdb/" + imdb, null, null, null));
        Matcher m = Pattern.compile("<tr data-id=\"\\d+\"[^>]*>(.*?)</tr>", Pattern.DOTALL).matcher(page);
        while (m.find() && out.size() < 30) {
            String row = m.group(1);
            String lang = want.get(find("class=\"sub-lang\">([^<]+)<", row).trim().toLowerCase(Locale.ROOT));
            String slug = find("href=\"/subtitles/([^\"]+)\"", row);
            if (lang == null || slug.isEmpty()) continue;
            Result x = new Result();
            x.source = "YIFY";
            x.lang = lang;
            String rel = find("</span>\\s*([^<]+)", find("<a href=\"/subtitles/[^\"]+\">([\\s\\S]*?)</a>", row)).trim();
            x.label = rel.isEmpty() ? slug : rel;
            x.downloads = num(find("<span class=\"label[^\"]*\">(-?\\d+)</span>", row));
            x.a = slug;
            out.add(x);
        }
        return out;
    }

    // ─────────────────────────── 5.3.2 · OpenSubtitles.com (official API, the user's own free key) ───────────────────────────
    static List<Result> openSubtitlesCom(String title, String year, int season, int episode, String langs) throws Exception {
        List<String> ls = new ArrayList<>();
        for (String l : (langs == null ? "el,en" : langs).split(",")) { String x = l.trim().toLowerCase(Locale.ROOT); if (x.length() == 2 && !ls.contains(x)) ls.add(x); }
        if (ls.isEmpty()) return new ArrayList<>();
        Collections.sort(ls);                                           // the API wants them sorted (better caching)
        StringBuilder q = new StringBuilder("subtitles?languages=").append(android.text.TextUtils.join(",", ls))
                .append("&query=").append(URLEncoder.encode(title.toLowerCase(Locale.ROOT), "UTF-8").replace("+", "%20"));
        if (season > 0) q.append("&episode_number=").append(episode).append("&season_number=").append(season).append("&type=episode");
        else { q.append("&type=movie"); if (!year.isEmpty()) q.append("&year=").append(year); }
        org.json.JSONObject res = new org.json.JSONObject(text(osc("GET", OSC + q, null, false)));
        org.json.JSONArray a = res.optJSONArray("data");
        List<Result> out = new ArrayList<>();
        if (a == null) return out;
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < a.length() && out.size() < 40; i++) {
            org.json.JSONObject at = a.getJSONObject(i).optJSONObject("attributes");
            if (at == null) continue;
            org.json.JSONObject fd = at.optJSONObject("feature_details");
            String name = fd == null ? "" : fd.optString(season > 0 ? "parent_title" : "title", fd.optString("title", ""));
            if (!name.isEmpty() && titleScore(title, name) < 50 && (fd == null || titleScore(title, fd.optString("movie_name", "")) < 50)) continue;
            org.json.JSONArray files = at.optJSONArray("files");
            if (files == null || files.length() == 0) continue;
            String fid = files.getJSONObject(0).optString("file_id", "");
            if (fid.isEmpty() || !seen.add(fid)) continue;
            Result x = new Result();
            x.source = "OpenSubtitles.com";
            x.lang = at.optString("language", "");
            String rel = at.optString("release", "").trim();
            x.label = rel.isEmpty() ? files.getJSONObject(0).optString("file_name", name) : rel;
            x.downloads = at.optInt("download_count", 0);
            x.fps = dbl(at.optString("fps", ""));
            x.a = fid;
            out.add(x);
        }
        return out;
    }

    /** the file itself: POST /download → a short-lived link → the .srt (with the user's login: their daily limit, else the key's) */
    static byte[] openSubtitlesComFile(String fileId) throws Exception {
        String body = "{\"file_id\":" + Long.parseLong(fileId.trim()) + "}";
        org.json.JSONObject o = new org.json.JSONObject(text(osc("POST", (oscBase != null ? oscBase : OSC) + "download", body, true)));
        String link = o.optString("link", "");
        if (link.isEmpty()) throw new Exception(o.optString("message", "no link"));
        return http("GET", link, null, null, null);
    }

    /** login once per app run when the user also gave name + password (more downloads per day) */
    private static String oscLogin() {
        if (oscToken != null) return oscToken;
        if (OSC_USER == null || OSC_USER.isEmpty() || OSC_PASS == null || OSC_PASS.isEmpty()) return null;
        try {
            org.json.JSONObject b = new org.json.JSONObject();
            b.put("username", OSC_USER); b.put("password", OSC_PASS);
            org.json.JSONObject r = new org.json.JSONObject(text(osc("POST", OSC + "login", b.toString(), false)));
            oscToken = r.optString("token", null);
            String base = r.optString("base_url", "");
            if (!base.isEmpty()) oscBase = "https://" + base.replaceAll("^https?://", "").replaceAll("/+$", "") + "/api/v1/";
        } catch (Exception ignored) { }
        return oscToken;
    }

    /** 5.3.2 · test from Settings: true = the key works (and the login, if given) – the text says what is wrong */
    public static String oscTest() {
        try {
            if (!oscOn()) return "nokey";
            oscToken = null; oscBase = null;
            osc("GET", OSC + "infos/formats", null, false);
            if (OSC_USER != null && !OSC_USER.isEmpty()) {
                if (oscLogin() == null) return "login";
                org.json.JSONObject u = new org.json.JSONObject(text(osc("GET", (oscBase != null ? oscBase : OSC) + "infos/user", null, true)));
                org.json.JSONObject d = u.optJSONObject("data");
                return "ok:" + (d == null ? "" : d.optInt("remaining_downloads", -1));
            }
            return "ok:";
        } catch (Exception e) {
            String m = String.valueOf(e.getMessage());
            return m.contains("401") || m.contains("403") ? "key" : "net";
        }
    }

    private static byte[] osc(String method, String url, String body, boolean auth) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(25000);
        c.setRequestProperty("Api-Key", OSC_KEY.trim());
        c.setRequestProperty("User-Agent", OSC_UA);
        c.setRequestProperty("Accept", "application/json");
        if (auth) { String t = oscLogin(); if (t != null) c.setRequestProperty("Authorization", "Bearer " + t); }
        if (body != null) {
            c.setRequestMethod(method);
            c.setDoOutput(true);
            c.setRequestProperty("Content-Type", "application/json");
            try (OutputStream o = c.getOutputStream()) { o.write(body.getBytes(StandardCharsets.UTF_8)); }
        }
        int code = c.getResponseCode();
        if (code != 200) {
            String msg = "";
            try (InputStream e = c.getErrorStream()) { if (e != null) msg = text(readAll(e, 64 * 1024)); } catch (Exception ignored) { }
            throw new Exception("HTTP " + code + " " + msg);
        }
        try (InputStream in = c.getInputStream()) { return readAll(in, 8 * 1024 * 1024); }
    }

    // ─────────────────────────── 5.3.3 · SubDL (free key: subdl.com → Panel → API) ───────────────────────────
    static List<Result> subdl(String title, String year, int season, int episode, String langs) throws Exception {
        List<Result> out = new ArrayList<>();
        Set<String> seen = new HashSet<>();
        for (String l : (langs == null ? "el,en" : langs).split(",")) {          // one ask per language: then each result knows its language
            String two = l.trim().toLowerCase(Locale.ROOT);
            if (two.length() != 2) continue;
            StringBuilder q = new StringBuilder(SDL).append("?api_key=").append(URLEncoder.encode(SDL_KEY.trim(), "UTF-8"))
                    .append("&film_name=").append(URLEncoder.encode(title, "UTF-8").replace("+", "%20"))
                    .append("&languages=").append(two.toUpperCase(Locale.ROOT)).append("&subs_per_page=30&client=other");
            if (season > 0) q.append("&type=tv&season_number=").append(season).append("&episode_number=").append(episode);
            else { q.append("&type=movie"); if (!year.isEmpty()) q.append("&year=").append(year); }
            org.json.JSONObject o = new org.json.JSONObject(text(http("GET", q.toString(), null, null, null)));
            if (!o.optBoolean("status", false)) {
                String err = o.optString("error", o.optString("message", ""));
                if (err.toLowerCase(Locale.ROOT).contains("key")) throw new Exception("key: " + err);
                continue;                                                    // «can't find movie or tv» = nothing in this language
            }
            org.json.JSONArray res = o.optJSONArray("results");
            if (res != null && res.length() > 0) {
                org.json.JSONObject r0 = res.optJSONObject(0);
                if (r0 != null && titleScore(title, r0.optString("name", "")) < 50) continue;   // another film with a similar name
            }
            org.json.JSONArray a = o.optJSONArray("subtitles");
            if (a == null) continue;
            for (int i = 0; i < a.length() && out.size() < 40; i++) {
                org.json.JSONObject x0 = a.optJSONObject(i);
                if (x0 == null) continue;
                String url = x0.optString("url", "");
                if (url.isEmpty() || !seen.add(url)) continue;
                Result x = new Result();
                x.source = "SubDL";
                x.lang = two;
                String rel = x0.optString("release_name", "").trim();
                x.label = rel.isEmpty() ? x0.optString("name", title) : rel;
                x.downloads = 30 - Math.min(29, i);                               // the site lists the best first
                x.fps = dbl(x0.optString("fps", ""));
                x.a = url;
                out.add(x);
            }
        }
        return out;
    }

    // ─────────────────────────── 5.3.3 · SubSource (free key: subsource.net → Dashboard → API) ───────────────────────────
    private static final String[][] SSRC_LANG = {{"el", "greek"}, {"en", "english"}, {"de", "german"}, {"fr", "french"}, {"it", "italian"}, {"es", "spanish"},
            {"tr", "turkish"}, {"ro", "romanian"}, {"pl", "polish"}, {"pt", "portuguese"}, {"nl", "dutch"}, {"ru", "russian"}, {"bg", "bulgarian"},
            {"sr", "serbian"}, {"hr", "croatian"}, {"ar", "arabic"}, {"sq", "albanian"}, {"hu", "hungarian"}, {"cs", "czech"}};

    static List<Result> subsource(String title, String year, int season, int episode, String langs) throws Exception {
        List<Result> out = new ArrayList<>();
        // 1) which film / which season (series are listed one season at a time)
        org.json.JSONObject s0 = new org.json.JSONObject(text(ssrc(SSRC + "movies/search?searchType=text&q=" + URLEncoder.encode(title, "UTF-8").replace("+", "%20"))));
        org.json.JSONArray ms = s0.optJSONArray("data");
        if (ms == null) ms = s0.optJSONArray("results");
        if (ms == null) return out;
        String movieId = null; int best = -1;
        for (int i = 0; i < ms.length(); i++) {
            org.json.JSONObject m = ms.optJSONObject(i);
            if (m == null) continue;
            String name = m.optString("title", m.optString("name", ""));
            int sc = titleScore(title, name);
            if (sc < 50) continue;
            String type = m.optString("type", "").toLowerCase(Locale.ROOT);
            boolean isSeries = type.contains("tv") || type.contains("series");
            if ((season > 0) != isSeries && !type.isEmpty()) continue;
            if (season > 0 && m.has("season") && m.optInt("season", season) != season) continue;
            String y = m.optString("releaseYear", m.optString("year", ""));
            if (season == 0 && !year.isEmpty() && !y.isEmpty() && Math.abs(num(y) - num(year)) > 1) continue;
            if (sc > best) { best = sc; movieId = m.optString("movieId", m.optString("id", "")); }
        }
        if (movieId == null || movieId.isEmpty()) return out;
        // 2) the subtitles, one language at a time
        Pattern ep = Pattern.compile(String.format(Locale.US, "S%02dE%02d(?!\\d)", season, episode), Pattern.CASE_INSENSITIVE);
        Set<String> seen = new HashSet<>();
        for (String l : (langs == null ? "el,en" : langs).split(",")) {
            String two = l.trim().toLowerCase(Locale.ROOT), slug = null;
            for (String[] x : SSRC_LANG) if (x[0].equals(two)) slug = x[1];
            if (slug == null) continue;
            org.json.JSONObject r = new org.json.JSONObject(text(ssrc(SSRC + "subtitles?movieId=" + URLEncoder.encode(movieId, "UTF-8") + "&language=" + slug + "&page=1&limit=50")));
            org.json.JSONArray a = r.optJSONArray("data");
            if (a == null) a = r.optJSONArray("subtitles");
            if (a == null) continue;
            for (int i = 0; i < a.length() && out.size() < 40; i++) {
                org.json.JSONObject x0 = a.optJSONObject(i);
                if (x0 == null) continue;
                String lg = x0.optString("language", slug).toLowerCase(Locale.ROOT);
                if (!lg.isEmpty() && !lg.equals(slug)) continue;
                String id = x0.optString("subtitleId", x0.optString("id", ""));
                if (id.isEmpty() || !seen.add(id)) continue;
                String rel;
                org.json.JSONArray ra = x0.optJSONArray("releaseInfo");
                if (ra != null && ra.length() > 0) rel = ra.optString(0);
                else rel = x0.optString("releaseInfo", x0.optString("release_name", x0.optString("name", title)));
                if (season > 0 && !ep.matcher(rel).find() && !rel.toLowerCase(Locale.ROOT).contains("season")) continue;   // another episode
                Result x = new Result();
                x.source = "SubSource";
                x.lang = two;
                x.label = rel.trim().isEmpty() ? title : rel.trim();
                x.downloads = x0.optInt("downloads", x0.optInt("downloadCount", 0));
                x.a = id;
                out.add(x);
            }
        }
        return out;
    }

    private static byte[] ssrc(String url) throws Exception {
        HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(25000);
        c.setRequestProperty("X-API-Key", SSRC_KEY.trim());
        c.setRequestProperty("User-Agent", OSC_UA);
        c.setRequestProperty("Accept", "application/json");
        int code = c.getResponseCode();
        if (code != 200) throw new Exception("HTTP " + code);
        try (InputStream in = c.getInputStream()) { return readAll(in, 8 * 1024 * 1024); }
    }

    /** 5.3.3 · Settings test for SubDL / SubSource: "ok", "key" (not accepted) or "net" */
    public static String keyTest(String site) {
        try {
            if ("subdl".equals(site)) {
                if (!sdlOn()) return "nokey";
                org.json.JSONObject o = new org.json.JSONObject(text(http("GET", SDL + "?api_key=" + URLEncoder.encode(SDL_KEY.trim(), "UTF-8") + "&film_name=Inception&type=movie&languages=EN&subs_per_page=1", null, null, null)));
                if (o.optBoolean("status", false)) return "ok";
                return o.optString("error", o.optString("message", "")).toLowerCase(Locale.ROOT).contains("key") ? "key" : "ok";
            }
            if (!ssrcOn()) return "nokey";
            ssrc(SSRC + "movies/search?searchType=text&q=Inception");
            return "ok";
        } catch (Exception e) {
            String m = String.valueOf(e.getMessage());
            return m.contains("401") || m.contains("403") ? "key" : "net";
        }
    }

    // ─────────────────────────── download → subtitle bytes ───────────────────────────
    public static byte[] download(Result r, int season, int episode) throws Exception {
        byte[] data;
        if ("GreekSubs".equals(r.source)) {
          synchronized (GS_LOCK) {           // the site's download code is valid for one page view only: one at a time
            Map<String, String> jar = new HashMap<>();
            if (!r.c.isEmpty()) jar.put("PHPSESSID", r.c);
            // the download code changes on every page view: read the page again just before downloading
            String dll = r.b;
            try {
                String sec = secCode(text(http("GET", r.a, null, r.a, jar)));
                if (!sec.isEmpty()) dll = dll.replaceAll("/[^/]+$", "/" + sec);
            } catch (Exception ignored) { }
            data = http("GET", dll, null, r.a, jar);
            if (looksHtml(data)) {                                   // older form: post the details
                String init = text(data);
                String uid = inputValue(init, "uid");
                String outName = inputValue(init, "output");
                if (uid.isEmpty()) uid = r.d;
                if (outName.isEmpty()) outName = r.label + ".srt";
                String body = "langcode=el&uid=" + URLEncoder.encode(uid, "UTF-8") + "&output="
                        + URLEncoder.encode(outName.toLowerCase(Locale.US), "UTF-8") + "&dll=1";
                data = http("POST", dll, body, dll, jar);
            }
          }
        } else if ("SubDL".equals(r.source)) {
            data = http("GET", SDL_DL + (r.a.startsWith("/") ? "" : "/") + r.a, null, null, null);   // a .zip
        } else if ("SubSource".equals(r.source)) {
            data = ssrc(SSRC + "subtitles/" + URLEncoder.encode(r.a, "UTF-8") + "/download");        // .zip or the bare file
        } else if ("OpenSubtitles.com".equals(r.source)) {
            data = openSubtitlesComFile(r.a);
        } else if ("OpenSubtitles".equals(r.source)) {
            data = http("GET", r.a, null, null, null);                 // a .gz with the .srt
        } else if ("YIFY".equals(r.source)) {
            data = http("GET", YS_DL + r.a + ".zip", null, YS, null);
        } else if ("Subtitles.gr".equals(r.source)) {
            data = http("GET", SG_DL + r.a, null, SG, null);
        } else {
            data = http("GET", PN + r.a + "/download", null, null, null);
        }
        data = unpack(data, season, episode, 0);
        if (data == null || data.length < 10 || looksHtml(data)) throw new Exception("no subtitle in file");
        return data;
    }

    static boolean looksHtml(byte[] b) {
        String h = new String(b, 0, Math.min(b.length, 300), StandardCharsets.ISO_8859_1).trim().toLowerCase(Locale.US);
        return h.startsWith("<!doctype") || h.startsWith("<html") || h.contains("<head") || h.contains("<body");
    }

    /** zip / rar (also one inside the other) → the subtitle file */
    static byte[] unpack(byte[] data, int season, int episode, int depth) throws Exception {
        if (data == null || depth > 3) return data;
        if (data.length > 2 && (data[0] & 0xff) == 0x1f && (data[1] & 0xff) == 0x8b) {      // .gz (OpenSubtitles)
            try (java.util.zip.GZIPInputStream g = new java.util.zip.GZIPInputStream(new java.io.ByteArrayInputStream(data))) { return unpack(readAll(g, 8 * 1024 * 1024), season, episode, depth + 1); }
        }
        if (data.length > 4 && data[0] == 'P' && data[1] == 'K') return unpack(subFromZip(data, season, episode), season, episode, depth + 1);
        if (data.length > 4 && data[0] == 'R' && data[1] == 'a' && data[2] == 'r' && data[3] == '!') return unpack(subFromRar(data, season, episode), season, episode, depth + 1);
        return data;
    }

    private static boolean isSubName(String n) {
        return n.endsWith(".srt") || n.endsWith(".sub") || n.endsWith(".ass") || n.endsWith(".ssa") || n.endsWith(".vtt");
    }

    /** RAR archives (junrar, RAR 4) */
    static byte[] subFromRar(byte[] rar, int season, int episode) {
        try (com.github.junrar.Archive arc = new com.github.junrar.Archive(new ByteArrayInputStream(rar))) {
            Pattern want = season > 0 ? episodePattern(season, episode) : null;
            byte[] first = null, inner = null;
            for (com.github.junrar.rarfile.FileHeader fh : arc.getFileHeaders()) {
                if (fh.isDirectory()) continue;
                String n = fh.getFileName().toLowerCase(Locale.US);
                boolean arch = n.endsWith(".zip") || n.endsWith(".rar");
                if (!isSubName(n) && !arch) continue;
                ByteArrayOutputStream bo = new ByteArrayOutputStream();
                arc.extractFile(fh, bo);
                if (arch) { if (inner == null) inner = bo.toByteArray(); continue; }
                if (want == null || want.matcher(n).find()) return bo.toByteArray();
                if (first == null) first = bo.toByteArray();
            }
            return first != null ? first : inner;
        } catch (Throwable t) {
            return null;
        }
    }

    /** picks the .srt for this episode out of season packs, otherwise the first one */
    static byte[] subFromZip(byte[] zip, int season, int episode) throws Exception {
        Pattern want = season > 0 ? episodePattern(season, episode) : null;
        byte[] first = null, inner = null;
        try (ZipInputStream z = new ZipInputStream(new ByteArrayInputStream(zip))) {
            ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                String n = e.getName().toLowerCase(Locale.US);
                boolean arch = n.endsWith(".zip") || n.endsWith(".rar");
                if (e.isDirectory() || (!isSubName(n) && !arch)) continue;
                byte[] b = readAll(z, 8 * 1024 * 1024);
                if (arch) { if (inner == null) inner = b; continue; }
                if (want == null || want.matcher(n).find()) return b;
                if (first == null) first = b;
            }
        }
        return first != null ? first : inner;
    }

    // ─────────────────────────── automatic timing fix ───────────────────────────
    private static final Pattern SRT_TIME = Pattern.compile("(\\d{1,2}):(\\d{2}):(\\d{2})[,.](\\d{3})");

    /**
     * Subtitles made for a 23.976 fps release drift on a 25 fps stream (and the other way round):
     * they get later and later. When the subtitles run past the end of the video, stretch them back
     * by the matching frame-rate ratio. Returns the text unchanged when nothing points to a drift.
     */
    public static String fixDrift(String srt, long videoMs) {
        if (videoMs <= 60000) return srt;
        long last = 0;
        Matcher m = SRT_TIME.matcher(srt);
        while (m.find()) last = Math.max(last, toMs(m));
        if (last <= videoMs * 1.01) return srt;                      // fits the video – leave it alone
        double[] ratios = {23.976 / 24.0, 24.0 / 25.0, 23.976 / 25.0};     // smallest change first
        double best = 0;
        for (double r : ratios) {
            double end = last * r;
            if (end <= videoMs * 1.005 && end >= videoMs * 0.85) { best = r; break; }
        }
        if (best == 0) return srt;
        return scale(srt, best);
    }

    /** end time of the last subtitle line, in ms */
    public static long lastCueMs(String srt) {
        long last = 0;
        Matcher m = SRT_TIME.matcher(srt);
        while (m.find()) last = Math.max(last, toMs(m));
        return last;
    }

    /** "2160p" / "1080p" / "720p" / "480p" written in a release name, or "" */
    public static String resTag(String label) {
        Matcher m = Pattern.compile("(?i)(2160|1080|720|576|480)[pi]|\\b(4k|uhd)\\b").matcher(label == null ? "" : label);
        if (!m.find()) return "";
        return m.group(1) != null ? m.group(1) + "p" : "2160p";
    }

    /**
     * How well a downloaded subtitle fits this video: it must end shortly before the video ends
     * (the end credits) – that is what tells the right release apart, together with 720p / 1080p in its name.
     */
    public static int fitScore(String srt, String label, long videoMs, String videoRes, int downloads) {
        return fitScore(srt, label, videoMs, videoRes, downloads, 0, 0, "");
    }

    /** 5.3.4 · also the frame rate (23.976 / 25 …) and the kind of copy (BluRay / WEB-DL …) of the video */
    public static int fitScore(String srt, String label, long videoMs, String videoRes, int downloads, double subFps, double videoFps, String videoSrc) {
        int score = fitScore0(srt, label, videoMs, videoRes, downloads);
        if (score <= -1000) return score;
        if (subFps > 0 && videoFps > 0) score += Math.abs(subFps - videoFps) < 0.05 ? 20 : -8;
        String k = srcTag(label);
        if (videoSrc != null && !videoSrc.isEmpty() && k.equals(videoSrc)) score += 10;
        return score;
    }

    private static int fitScore0(String srt, String label, long videoMs, String videoRes, int downloads) {
        int score = 0;
        long last = lastCueMs(srt);
        if (last <= 0) return -1000;
        if (videoMs > 60000) {
            long gap = videoMs - last;
            if (gap >= -15000 && gap <= 12 * 60000) score += 100 - (int) Math.min(60, Math.max(0, gap) / 10000);
            else if (!fixDrift(srt, videoMs).equals(srt)) score += 55;             // other frame rate – fixed automatically
            else score += gap > 0 ? 25 : 5;                                     // ends far too early / too late: another cut
        }
        String tag = resTag(label);
        if (!videoRes.isEmpty() && tag.equals(videoRes)) score += 25;                 // 5.3.4 · same quality counts more
        else if (!tag.isEmpty() && !videoRes.isEmpty()) score -= 8;
        score += Math.min(10, (int) Math.round(Math.log10(Math.max(1, downloads)) * 3));
        return score;
    }

    static String scale(String srt, double r) {
        Matcher m = SRT_TIME.matcher(srt);
        StringBuffer sb = new StringBuffer();
        while (m.find()) {
            long t = Math.round(toMs(m) * r);
            m.appendReplacement(sb, String.format(Locale.US, "%02d:%02d:%02d,%03d", t / 3600000, t / 60000 % 60, t / 1000 % 60, t % 1000));
        }
        m.appendTail(sb);
        return sb.toString();
    }

    private static long toMs(Matcher m) {
        return Long.parseLong(m.group(1)) * 3600000L + Long.parseLong(m.group(2)) * 60000L + Long.parseLong(m.group(3)) * 1000L + Long.parseLong(m.group(4));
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
            if (u.contains("opensubtitles.org")) c.setRequestProperty("X-User-Agent", "TemporaryUserAgent");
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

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
    static String OS = "https://rest.opensubtitles.org/search/";       // 3.7 · OpenSubtitles (the biggest, many Greek ones), no account
    static String YS = "https://yts-subs.com/";                        // 3.7 · YIFY subtitles (films), no account
    static String YS_DL = "https://subtitles.yts-subs.com/subtitles/";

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
            synchronized (j.results) { top = new ArrayList<>(j.results.subList(0, Math.min(6, j.results.size()))); }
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
            th.add(site("Subtitles.gr", st, sg, () -> subtitlesGr(query, year, season, episode)));
        }
        th.add(site("Podnapisi", st, pn, () -> podnapisi(query, year, season, episode, langs)));
        final List<Result> os = Collections.synchronizedList(new ArrayList<>());
        final List<Result> ys = Collections.synchronizedList(new ArrayList<>());
        th.add(site("OpenSubtitles", st, os, () -> openSubtitles(query, year, season, episode, langs)));
        if (season == 0) th.add(site("YIFY", st, ys, () -> yify(query, year, langs)));
        for (Thread t : th) t.start();
        long end = System.currentTimeMillis() + 25000;                  // a slow site does not hold up the others
        for (Thread t : th) try { t.join(Math.max(1, end - System.currentTimeMillis())); } catch (InterruptedException ignored) { }
        if (st != null) {                                               // still asking after 25 s = no answer
            List<String> nl = new ArrayList<>();
            if (greek) { nl.add("GreekSubs"); nl.add("Subtitles.gr"); }
            nl.add("Podnapisi"); nl.add("OpenSubtitles");
            if (season == 0) nl.add("YIFY");
            String[] names = nl.toArray(new String[0]);
            for (int i = 0; i < th.size(); i++) if (th.get(i).isAlive()) st.say("site", names[i], -1);
        }
        List<Result> out = new ArrayList<>();
        for (List<Result> l : new List[]{gs, sg, os, pn, ys}) {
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
        if (!videoRes.isEmpty() && tag.equals(videoRes)) score += 15;
        else if (!tag.isEmpty() && !videoRes.isEmpty()) score -= 5;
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

package com.freeiptv.player;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Intent;
import android.graphics.Color;
import android.graphics.drawable.GradientDrawable;
import android.graphics.drawable.StateListDrawable;
import android.net.Uri;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.BaseAdapter;
import android.widget.Button;
import android.widget.ImageView;
import android.widget.ListView;
import android.widget.ProgressBar;
import android.view.GestureDetector;
import android.view.MotionEvent;
import android.view.ScaleGestureDetector;
import android.view.ViewGroup;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.AudioManager;
import android.util.Base64;
import android.util.LruCache;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import android.widget.FrameLayout;
import android.widget.LinearLayout;
import android.widget.SeekBar;
import android.widget.TextView;

import org.json.JSONArray;
import org.json.JSONObject;
import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.util.VLCVideoLayout;

import java.text.SimpleDateFormat;
import java.util.ArrayList;
import java.util.Date;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Set;

/**
 * Built-in VLC player (libVLC inside the APK – nothing else to install).
 * Plays everything VLC plays: TS, HLS, MKV, MP4, AC3 …
 *
 * Remote: bar hidden → ▲▼ / CH± change channel, ◀▶ seek (movies), OK shows the bar, BACK closes.
 *         bar visible → move between the buttons, OK presses, BACK hides the bar.
 */
public class VlcPlayerActivity extends Activity {
    private LibVLC libVLC;
    private MediaPlayer mp;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private final List<String> urls = new ArrayList<>(), titles = new ArrayList<>(), keys = new ArrayList<>();
    private final Set<Integer> switched = new HashSet<>();
    // backup sources: the same channel from other categories (sent by the app), tried when a channel fails
    private final List<List<String>> alts = new ArrayList<>();
    private final List<Integer> altPos = new ArrayList<>();
    private long playAt = 0, lastGoodAt = 0;
    private int accent = 0xFF3B82F6;
    private String keyRed = "", keyGreen = "", keyYellow = "", keyBlue = "", thenAct = "";
    private final java.util.List<String> favToggles = new java.util.ArrayList<>();
    /** 🎨 4.5 · a colour button with an action chosen in the settings (true = done) */
    private boolean colourKey(String a) {
        if (a == null || a.isEmpty()) return false;
        switch (a) {
            case "audio": trackDialog(true); return true;
            case "subs": trackDialog(false); return true;
            case "prev": lastChannel(); return true;
            case "dark": screenOff(true); return true;
            case "fav": {
                String k = index < keys.size() ? keys.get(index) : "";
                if (k.isEmpty()) return true;
                if (favToggles.contains(k)) favToggles.remove(k); else favToggles.add(k);
                message("⭐", 1500); return true;
            }
            default: thenAct = a; finishWithResult(); return true;      // guide, radar, search, home … the app does it after the player
        }
    }                              // 🎨 4.4 · the colour chosen in the settings
    // 4.3 · 🧠 which address worked last time (the other format, a backup source) → it is tried first next time
    private final List<String> firstUrls = new ArrayList<>();
    private android.content.SharedPreferences worked;
    private static String wkey(String u) { return Integer.toHexString(u.hashCode()) + ":" + u.length(); }
    private boolean userPaused = false;
    // ℹ signal info, ▣ second channel
    private TextView infoView;
    private boolean infoOn = false;
    private FrameLayout rootView;
    private VLCVideoLayout layout1, layout2;
    private MediaPlayer mp2;
    private int index2 = -1, soundPane = 0;
    private TextView badge1, badge2;
    private TextView subStatus;
    private final Runnable hideSubStatus = () -> { if (subStatus != null) subStatus.setVisibility(View.GONE); };
    private int index;
    private boolean live, finished, userSeeking;
    private long startMs;
    private String lang = "en";

    private LinearLayout bar;
    private TextView titleView, clockView, timeView, osd;
    private SeekBar seek;
    private Button bPause, bPrev, bNext;
    private String numBuf = "";
    private int prevIndex = -1;            // ⇄ previous channel
    private boolean started = false;
    private String audioLang = "", subLang = "";
    private int cacheMs = 0;
    private final ArrayList<String> subUrls = new ArrayList<>();   // subtitles found online (VOD)
    private final ArrayList<Boolean> subZip = new ArrayList<>();
    private final ArrayList<String> subLangs = new ArrayList<>();
    // what to search online for this film / episode (Podnapisi.net – free, no key)
    private String subQ = "", subYear = "", subLangsQ = "el,en";
    private boolean endedAll = false, dubbed = false;
    // 🔁 5.7.1 · film / episode: the last good place, so a dropped connection (long pause, provider timeout) goes on from there
    private long lastVodMs = 0, lastVodLen = 0, pausedSince = 0, reopenAt = 0;
    private int vodRetry = 0;   // ⏭ played to the end · 🗣 already spoken in the subtitle language
    private String aout = "";                            // 🔊 5.7 · sound output: "" = VLC chooses, audiotrack / opensles / aaudio
    private boolean afr = true, passOn = false;         // 🎞 frame rate matching · 🔊 Dolby passthrough
    private boolean passChanged = false;                // 3.4 · 🔊 changed with the bar button → saved in the app's settings
    private Button bSound;
    private double afrFps = 0;
    private int afrTries = 0;
    private String autoSubLang = "";          // 💬 find subtitles in this language by itself, in the background
    private boolean autoSubsDone = false;
    private final ArrayList<String> subAlts = new ArrayList<>();
    private int subSeason = 0, subEpisode = 0;
    private static final int ONLINE = -999, SYNC = -998;
    private String ua = "VLC/3.0.20 LibVLC/3.0.20";
    private long subDelayMs = 0;
    private int introSec = 0;
    private Button introBtn;
    // 2.0 · ☰ channel list over the picture: logo, what is on now (with progress) and next
    private final List<String> chLogo = new ArrayList<>(), chNow = new ArrayList<>(), chNext = new ArrayList<>(), chEpg = new ArrayList<>();
    private final List<Long> chSt = new ArrayList<>(), chEn = new ArrayList<>();
    private final Set<Integer> chAsked = new HashSet<>();
    private String chGroup = "", lblChannels = "", lblNow = "", lblNext = "";
    private LinearLayout chPanel;
    private ListView chList;
    private BaseAdapter chAdapter;
    private ExecutorService pool;
    private final LruCache<String, Bitmap> logoCache = new LruCache<>(120);
    private final Set<String> logoAsked = new HashSet<>();
    private static final int LIST_MS = 12000;
    private final Runnable hideListTask = this::hideList;
    // 2.0 · touch: tap = bar, double tap = ±10 s / pause, swipe = light / volume / channel / seek, pinch = fill
    private GestureDetector gest;
    private ScaleGestureDetector pinch;
    private int swipeMode = 0;              // 0 none · 1 brightness · 2 volume · 3 channel · 4 seek
    private float swipeStartY, swipeStartX, startBright, pinchScale = 1f;
    private int startVol;
    private long seekTarget = -1;
    private boolean filled = false, pinching = false;               // video kept in advance (ms) – bigger = fewer stops, slower start

    // ───────────── texts ─────────────
    private String t(String key) {
        String[][] el = {{"audio", "🎧 Ήχος"}, {"sbon", "🔊 Soundbar: ναι"}, {"sboff", "🔊 Soundbar: όχι"}, {"subs", "💬 Υπότιτλοι"}, {"off", "Κλειστό"}, {"none", "Δεν υπάρχουν"},
                {"loading", "Φόρτωση…"}, {"reconnect", "🔁 Ξανασύνδεση – συνεχίζω από εκεί που ήσουν"}, {"error", "⚠ Αυτή η ροή δεν παίζει\n(εκτός λειτουργίας ή όριο συνδέσεων)"}, {"close", "✕ Κλείσιμο"},
                {"noprev", "Δεν υπάρχει προηγούμενο κανάλι"}, {"backup", "⚠ Το κανάλι δεν απαντά – δοκιμάζω εφεδρική πηγή"}, {"info", "ℹ Σήμα"}, {"dark", "🌙 Μόνο ήχος"}, {"darkhint", "🌙 Η οθόνη σβήνει, ο ήχος συνεχίζει · ένα κουμπί τη φέρνει πίσω"}, {"multi", "▣ 2 κανάλια"}, {"pick2", "Δεύτερο κανάλι"}, {"multihelp", "◀ ▶ αλλάζει ποιο ακούγεται · ▲▼ αλλάζει κανάλι · BACK κλείνει το δεύτερο"},
                {"online", "🌐 Αναζήτηση υποτίτλων στο internet"}, {"autosub", "Υπότιτλοι μπήκαν αυτόματα"}, {"autosearch", "Ψάχνω υπότιτλους…"}, {"autonone", "Δεν βρέθηκαν υπότιτλοι"}, {"dubbed", "Μεταγλωττισμένο στη γλώσσα σου – δεν χρειάζονται υπότιτλοι"}, {"autoown", "Το βίντεο έχει ήδη υπότιτλους στη γλώσσα σου"}, {"sync", "⏱ Συγχρονισμός υποτίτλων"}, {"later", "Αργότερα"}, {"earlier", "Νωρίτερα"}, {"reset", "Μηδενισμός"}, {"fixed", "διορθώθηκε αυτόματα ο χρόνος"}, {"searching", "🌐 Ψάχνω υπότιτλους…"}, {"notfound", "Δεν βρέθηκαν υπότιτλοι στο internet"}, {"channels", "☰ Κανάλια"}, {"fill", "⛶ Γεμίζει την οθόνη"}, {"fit", "▭ Κανονικό μέγεθος"}, {"bright", "☀ Φωτεινότητα"}, {"vol", "🔊 Ένταση"}, {"format", "⚠ Δοκιμάζω άλλη μορφή:"}};
        String[][] de = {{"audio", "🎧 Ton"}, {"sbon", "🔊 Soundbar: an"}, {"sboff", "🔊 Soundbar: aus"}, {"subs", "💬 Untertitel"}, {"off", "Aus"}, {"none", "Keine Spuren"},
                {"loading", "Wird geladen…"}, {"reconnect", "🔁 Neu verbinden – weiter an derselben Stelle"}, {"error", "⚠ Dieser Stream kann nicht abgespielt werden\n(offline oder Verbindungslimit erreicht)"}, {"close", "✕ Schließen"},
                {"noprev", "Kein vorheriger Sender"}, {"backup", "⚠ Sender antwortet nicht – versuche Ersatzquelle"}, {"info", "ℹ Signal"}, {"dark", "🌙 Nur Ton"}, {"darkhint", "🌙 Bild aus, der Ton läuft weiter · eine Taste bringt es zurück"}, {"multi", "▣ 2 Sender"}, {"pick2", "Zweiter Sender"}, {"multihelp", "◀ ▶ wählt den Ton · ▲▼ wechselt Sender · BACK schließt den zweiten"},
                {"online", "🌐 Untertitel im Internet suchen"}, {"autosub", "Untertitel automatisch eingeschaltet"}, {"autosearch", "Suche Untertitel…"}, {"autonone", "Keine Untertitel gefunden"}, {"dubbed", "In deiner Sprache synchronisiert – keine Untertitel nötig"}, {"autoown", "Das Video hat schon Untertitel in deiner Sprache"}, {"sync", "⏱ Untertitel synchronisieren"}, {"later", "Später"}, {"earlier", "Früher"}, {"reset", "Zurücksetzen"}, {"fixed", "Timing automatisch korrigiert"}, {"searching", "🌐 Suche Untertitel…"}, {"notfound", "Keine Untertitel im Internet gefunden"}, {"channels", "☰ Sender"}, {"fill", "⛶ Bildschirm füllen"}, {"fit", "▭ Normale Größe"}, {"bright", "☀ Helligkeit"}, {"vol", "🔊 Lautstärke"}, {"format", "⚠ Versuche anderes Format:"}};
        String[][] en = {{"audio", "🎧 Audio"}, {"sbon", "🔊 Soundbar: on"}, {"sboff", "🔊 Soundbar: off"}, {"subs", "💬 Subtitles"}, {"off", "Off"}, {"none", "No tracks"},
                {"loading", "Loading…"}, {"reconnect", "🔁 Reconnecting – going on from where you were"}, {"error", "⚠ This stream could not be played\n(offline, or account limit reached)"}, {"close", "✕ Close"},
                {"noprev", "No previous channel"}, {"backup", "⚠ Channel not answering – trying a backup source"}, {"info", "ℹ Signal"}, {"dark", "🌙 Sound only"}, {"darkhint", "🌙 The picture goes off, the sound goes on · any button brings it back"}, {"multi", "▣ 2 channels"}, {"pick2", "Second channel"}, {"multihelp", "◀ ▶ picks the sound · ▲▼ changes channel · BACK closes the second"},
                {"online", "🌐 Search subtitles on the internet"}, {"autosub", "Subtitles switched on automatically"}, {"autosearch", "Looking for subtitles…"}, {"autonone", "No subtitles found"}, {"dubbed", "Dubbed in your language – no subtitles needed"}, {"autoown", "The video already has subtitles in your language"}, {"sync", "⏱ Subtitle timing"}, {"later", "Later"}, {"earlier", "Earlier"}, {"reset", "Reset"}, {"fixed", "timing fixed automatically"}, {"searching", "🌐 Searching subtitles…"}, {"notfound", "No subtitles found on the internet"}, {"channels", "☰ Channels"}, {"fill", "⛶ Fill screen"}, {"fit", "▭ Normal size"}, {"bright", "☀ Brightness"}, {"vol", "🔊 Volume"}, {"format", "⚠ Trying another format:"}};
        String[][] d = "el".equals(lang) ? el : "de".equals(lang) ? de : en;
        for (String[] p : d) if (p[0].equals(key)) return p[1];
        return key;
    }

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);
        try {
            JSONObject p = new JSONObject(getIntent().getStringExtra("payload") != null ? getIntent().getStringExtra("payload") : MainActivity.payload());
            live = p.optBoolean("live");
            index = p.optInt("index", 0);
            startMs = p.optLong("startMs", 0);
            lang = p.optString("lang", "en");
            prevIndex = p.optInt("prev", -1);
            audioLang = p.optString("audioLang", "");
            subLang = p.optString("subLang", "");
            cacheMs = p.optInt("cacheMs", 0);
            introSec = p.optInt("introSec", 0);
            autoSubLang = p.optString("autoSubs", "");
            JSONObject osc = p.optJSONObject("osc");                        // 5.3.2 · the user's own OpenSubtitles.com key (Settings → Subtitles)
            SubSearch.OSC_KEY = osc == null ? "" : osc.optString("k", "");
            SubSearch.OSC_USER = osc == null ? "" : osc.optString("u", "");
            SubSearch.OSC_PASS = osc == null ? "" : osc.optString("p", "");
            if (osc != null && !osc.optString("ua", "").isEmpty()) SubSearch.OSC_UA = osc.optString("ua");
            JSONObject sk = p.optJSONObject("subKeys");                      // 5.3.3 · SubDL / SubSource keys
            SubSearch.SDL_KEY = sk == null ? "" : sk.optString("subdl", "");
            SubSearch.SSRC_KEY = sk == null ? "" : sk.optString("subsource", "");
            String u0 = p.optString("ua", "").trim();            // 🕵 4.2 · the playlist's own User-Agent
            if (!u0.isEmpty()) ua = u0;
            dubbed = p.optBoolean("dubbed");
            afr = !"off".equals(p.optString("afr", "on"));
            JSONObject km = p.optJSONObject("ckeys");                                 // 🎨 4.5 · colour buttons
            if (km != null) { keyRed = km.optString("red", ""); keyGreen = km.optString("green", ""); keyYellow = km.optString("yellow", ""); keyBlue = km.optString("blue", ""); }
            try { String ac = p.optString("accent", ""); if (ac.matches("#[0-9a-fA-F]{6}")) accent = Color.parseColor(ac); } catch (Exception ignored) { }   // 🎨 4.4
            String ao = p.optString("aout", "");
            if (ao.equals("audiotrack") || ao.equals("opensles") || ao.equals("aaudio")) aout = ao;
            String pt = p.optString("passthrough", "auto");
            passOn = "on".equals(pt) || ("auto".equals(pt) && DisplayHelper.hdmiDolby(this));
            JSONObject sq = p.optJSONObject("subq");
            if (sq != null) {
                subQ = sq.optString("query", "");
                subYear = sq.optString("year", "");
                subSeason = sq.optInt("season", 0);
                subEpisode = sq.optInt("episode", 0);
                subLangsQ = sq.optString("langs", "el,en");
                org.json.JSONArray al = sq.optJSONArray("alts");
                if (al != null) for (int i = 0; i < al.length(); i++) subAlts.add(al.optString(i));
            }
            JSONArray sa = p.optJSONArray("subs");
            if (sa != null) for (int k = 0; k < sa.length(); k++) {
                JSONObject so = sa.optJSONObject(k);
                if (so != null && !so.optString("url").isEmpty()) {
                    subUrls.add(so.optString("url"));
                    subZip.add(so.optBoolean("zip", false));
                    subLangs.add(so.optString("lang", ""));
                }
            }
            chGroup = p.optString("group", "");
            JSONObject lb = p.optJSONObject("labels");
            if (lb != null) { lblChannels = lb.optString("channels", ""); lblNow = lb.optString("now", ""); lblNext = lb.optString("next", ""); }
            JSONArray arr = p.getJSONArray("items");
            for (int i = 0; i < arr.length(); i++) {
                JSONObject it = arr.getJSONObject(i);
                urls.add(it.getString("url"));
                titles.add(it.optString("title"));
                keys.add(it.optString("key"));
                chLogo.add(it.optString("logo", ""));
                chNow.add(it.optString("now", ""));
                chNext.add("");
                chEpg.add(it.optString("epg", ""));
                chSt.add(it.optLong("nst", 0));
                chEn.add(it.optLong("nen", 0));
                ArrayList<String> al = new ArrayList<>();
                JSONArray aa = it.optJSONArray("alts");
                if (aa != null) for (int q = 0; q < aa.length(); q++) al.add(aa.optString(q));
                alts.add(al);
                altPos.add(0);
            }
        } catch (Exception e) {
            finish();
            return;
        }
        if (urls.isEmpty()) { finish(); return; }
        index = Math.max(0, Math.min(index, urls.size() - 1));

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        rootView = root;
        VLCVideoLayout videoLayout = new VLCVideoLayout(this);
        layout1 = videoLayout;
        root.addView(videoLayout, new FrameLayout.LayoutParams(-1, -1));

        osd = new TextView(this);
        osd.setTextColor(Color.WHITE);
        osd.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        osd.setBackgroundColor(0xAA000000);
        osd.setPadding(dp(18), dp(10), dp(18), dp(10));
        osd.setVisibility(View.GONE);
        FrameLayout.LayoutParams olp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
        olp.setMargins(dp(28), dp(24), dp(28), dp(24));
        root.addView(osd, olp);

        infoView = new TextView(this);
        infoView.setTextColor(0xFFE0E6F0);
        infoView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
        infoView.setBackgroundColor(0xCC000000);
        infoView.setPadding(dp(14), dp(8), dp(14), dp(8));
        infoView.setVisibility(View.GONE);
        FrameLayout.LayoutParams ilp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.END);
        ilp.setMargins(dp(24), dp(24), dp(24), dp(24));
        root.addView(infoView, ilp);

        subStatus = new TextView(this);
        subStatus.setTextColor(Color.WHITE);
        subStatus.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        subStatus.setBackgroundColor(0xCC1C2740);
        subStatus.setPadding(dp(16), dp(8), dp(16), dp(8));
        subStatus.setVisibility(View.GONE);
        FrameLayout.LayoutParams slp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.CENTER_HORIZONTAL);
        slp.setMargins(dp(24), dp(24), dp(24), dp(24));
        root.addView(subStatus, slp);

        bar = buildBar();
        root.addView(bar, new FrameLayout.LayoutParams(-1, -2, Gravity.BOTTOM));
        if (live && urls.size() > 1) buildChannelList(root);
        setupGestures();
        bar.setVisibility(View.GONE);
        handler.postDelayed(this::showBar, 300);      // shown at start, then hides by itself after 3 s
        setContentView(root);
        hideSystemUi();

        buildVlc();
        play(index, startMs);
        handler.post(ticker);
        // 💬 start looking for subtitles together with the picture (not after it)
        if (!live && !dubbed && !autoSubLang.isEmpty() && !subQ.isEmpty() && subUrls.isEmpty()) {
            List<String> nm = new ArrayList<>();
            nm.add(subQ);
            nm.addAll(subAlts);
            SubSearch.hint(title());                                 // 5.3.4 · «4K / FHD / WEB-DL» in the name → those subtitles first
            SubSearch.HINT_FPS = 0;
            SubSearch.prefetch(nm, subYear, subSeason, subEpisode, autoSubLang);
        }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    private void buildVlc() {
        ArrayList<String> args = new ArrayList<>();
        args.add("--network-caching=2500");
        args.add("--http-reconnect");
        args.add("--audio-time-stretch");
        if (passOn) args.add("--spdif");                 // 🔊 Dolby (AC3 / E-AC3) straight to the TV / soundbar
        if (!aout.isEmpty()) args.add("--aout=" + aout);   // 🔊 5.7 · some boxes / TVs stay silent with VLC's own choice
        try { libVLC = new LibVLC(this, args); }
        catch (Throwable e) {                             // that output does not exist on this device → VLC's own choice
            args.remove("--aout=" + aout);
            libVLC = new LibVLC(this, args);
        }
        mp = new MediaPlayer(libVLC);
        mp.attachViews(layout1, null, true, false);
        mp.setEventListener(this::onVlcEvent);
    }

    /** 3.4 · 🔊 Soundbar (Dolby passthrough) on / off from the bar: VLC starts again at the same second */
    private void togglePass() {
        if (mp2 != null) closeSecond();
        long pos = 0;
        try { pos = live ? 0 : Math.max(0, mp.getTime()); } catch (Throwable ignored) { }
        try {
            mp.setEventListener(null);
            mp.stop();
            mp.detachViews();
            mp.release();
        } catch (Throwable ignored) { }
        try { libVLC.release(); } catch (Throwable ignored) { }
        passOn = !passOn;
        passChanged = true;
        buildVlc();
        play(index, pos);
        bSound.setText(passOn ? t("sbon") : t("sboff"));
        message(passOn ? t("sbon") : t("sboff"), 2500);
    }

    // ───────────── control bar ─────────────
    private Button button(String text, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);            // 5.2 · a smaller, slimmer bar
        b.setPadding(dp(12), 0, dp(12), 0);
        b.setMinWidth(0); b.setMinimumWidth(0); b.setMinHeight(0); b.setMinimumHeight(0);
        b.setIncludeFontPadding(false);
        GradientDrawable normal = new GradientDrawable();
        normal.setColor(0x26FFFFFF);
        normal.setCornerRadius(dp(17));                         // 4.4 · round "pill" buttons
        GradientDrawable focused = new GradientDrawable();
        focused.setColor(accent);
        focused.setCornerRadius(dp(17));
        focused.setStroke(dp(2), Color.WHITE);
        StateListDrawable sl = new StateListDrawable();
        sl.addState(new int[]{android.R.attr.state_focused}, focused);
        sl.addState(new int[]{android.R.attr.state_pressed}, focused);
        sl.addState(new int[]{}, normal);
        b.setBackground(sl);
        b.setFocusable(true);
        b.setOnClickListener(v -> { l.onClick(v); showBar(); });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, dp(34));
        lp.setMargins(0, 0, dp(6), 0);
        b.setLayoutParams(lp);
        return b;
    }

    private LinearLayout buildBar() {
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        // 5.2 · no heavy block any more: a soft shade that fades out upwards, the film stays visible
        v.setBackground(new GradientDrawable(GradientDrawable.Orientation.BOTTOM_TOP, new int[]{0xE0000000, 0x99000000, 0x00000000}));
        v.setPadding(dp(28), dp(26), dp(28), dp(12));

        LinearLayout top = new LinearLayout(this);
        titleView = new TextView(this);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        titleView.setSingleLine(true);
        clockView = new TextView(this);
        clockView.setTextColor(0xFFCFD5E2);
        clockView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        top.addView(titleView, new LinearLayout.LayoutParams(0, -2, 1));
        top.addView(clockView);
        v.addView(top);

        LinearLayout seekRow = new LinearLayout(this);
        seekRow.setGravity(Gravity.CENTER_VERTICAL);
        seek = new SeekBar(this);
        seek.setMax(1000);
        seek.setFocusable(false);
        try { seek.setProgressTintList(android.content.res.ColorStateList.valueOf(accent)); seek.setThumbTintList(android.content.res.ColorStateList.valueOf(accent)); } catch (Throwable ignored) { }
        seek.setOnSeekBarChangeListener(new SeekBar.OnSeekBarChangeListener() {
            @Override public void onProgressChanged(SeekBar s, int p, boolean fromUser) { }
            @Override public void onStartTrackingTouch(SeekBar s) { userSeeking = true; }
            @Override public void onStopTrackingTouch(SeekBar s) {
                userSeeking = false;
                long len = mp.getLength();
                if (len > 0) mp.setTime(len * s.getProgress() / 1000);
                showBar();
            }
        });
        timeView = new TextView(this);
        timeView.setTextColor(0xFFCFD5E2);
        timeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
        seekRow.addView(seek, new LinearLayout.LayoutParams(0, -2, 1));
        seekRow.addView(timeView);
        seekRow.setVisibility(live ? View.GONE : View.VISIBLE);
        v.addView(seekRow);

        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, dp(4), 0, 0);
        bPrev = button("⏮", x -> zap(-1));
        bPause = button("⏯", x -> togglePause());
        bNext = button("⏭", x -> zap(1));
        Button bLast = button("⇄", x -> lastChannel());
        Button bBack = button("⏪ 10", x -> seekBy(-10));
        Button bFwd = button("30 ⏩", x -> seekBy(30));
        Button bAudio = button(t("audio"), x -> trackDialog(true));
        bSound = button(passOn ? t("sbon") : t("sboff"), x -> togglePass());
        Button bSubs = button(t("subs"), x -> trackDialog(false));
        Button bClose = button(t("close"), x -> finishWithResult());
        Button bIntro = button("⏭ Intro", x -> { if (introSec > 0) { seekBy(introSec); message("⏭ +" + introSec + " s", 1500); } });
        Button bInfo = button(t("info"), x -> toggleInfo());
        Button bMulti = button(t("multi"), x -> pickSecond());
        Button bList = button(t("channels"), x -> showList());
        Button bDark = button(t("dark"), x -> screenOff(true));
        if (live && urls.size() > 1) { row.addView(bList); row.addView(bPrev); row.addView(bPause); row.addView(bNext); row.addView(bLast); }
        else row.addView(bPause);
        if (!live) { row.addView(bBack); row.addView(bFwd); }
        if (!live && introSec > 0) { row.addView(bIntro); introBtn = bIntro; }
        row.addView(bAudio);
        row.addView(bSound);
        row.addView(bSubs);
        if (live && urls.size() > 1) row.addView(bMulti);
        row.addView(bInfo);
        row.addView(bDark);
        row.addView(bClose);
        android.widget.HorizontalScrollView rowScroll = new android.widget.HorizontalScrollView(this);   // never cut off on a small screen
        rowScroll.setHorizontalScrollBarEnabled(false);
        rowScroll.setFillViewport(false);
        rowScroll.addView(row);
        v.addView(rowScroll);
        return v;
    }

    private static final int BAR_MS = 3000;           // the control bar hides itself after 3 s without a key

    private final Runnable hideBarTask = () -> {
        if (bar != null && !userSeeking) { bar.setVisibility(View.GONE); hideSystemUi(); }
    };

    private void showBar() {
        boolean wasHidden = bar.getVisibility() != View.VISIBLE;
        bar.setVisibility(View.VISIBLE);
        if (wasHidden) {
            // first minutes of an episode: «⏭ Intro» is ready, one OK skips the opening
            boolean early = introBtn != null && mp != null && mp.getTime() < 6 * 60000;
            (early ? introBtn : bPause).requestFocus();
        }
        handler.removeCallbacks(hideBarTask);
        handler.postDelayed(hideBarTask, BAR_MS);
    }

    private final Runnable hideOsd = () -> osd.setVisibility(View.GONE);

    private void message(String text, int ms) {
        osd.setText(text);
        osd.setVisibility(View.VISIBLE);
        handler.removeCallbacks(hideOsd);
        handler.postDelayed(hideOsd, ms);
    }

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            if (mp != null) {
                clockView.setText(new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date()));
                long now = System.currentTimeMillis();
                if (mp.isPlaying()) lastGoodAt = now;
                // live channel stuck for 20 s (no picture since the start or since it stopped): go to a backup source
                long limit = lastGoodAt < playAt ? 9000 : 20000;      // 4.3: never started → backup after 9 s, a stall after playing → 20 s
                if (live && !userPaused && !mp.isPlaying() && playAt > 0 && now - Math.max(playAt, lastGoodAt) > limit) {
                    playAt = now;
                    if (!tryForget() && !tryBackup()) message(t("error"), 6000);
                }
                if (infoOn) infoView.setText(signalInfo());
                if (!live) {
                    long tm = mp.getTime(), len = mp.getLength();
                    if (mp.isPlaying() && tm > 0) { lastVodMs = tm; if (len > 0) lastVodLen = len; }
                    if (vodRetry > 0 && mp.isPlaying() && now - reopenAt > 60000) vodRetry = 0;   // plays fine again
                    if (now - lastPosSave > 10000) savePos();        // 5.2 · the TV switched off mid-film: the place is kept
                    if (len > 0 && !userSeeking) seek.setProgress((int) (1000 * Math.max(0, tm) / len));
                    timeView.setText("  " + fmt(tm) + " / " + fmt(len));
                }
            }
            handler.postDelayed(this, 500);
        }
    };

    private static String fmt(long ms) {
        long s = Math.max(0, ms / 1000);
        return s >= 3600 ? String.format(Locale.US, "%d:%02d:%02d", s / 3600, s % 3600 / 60, s % 60)
                : String.format(Locale.US, "%d:%02d", s / 60, s % 60);
    }

    // ───────────── playback ─────────────
    private String title() {
        return live ? (index + 1) + ".  " + titles.get(index) : titles.get(index);
    }

    // 🎞 the TV follows the frame rate of the video (25 fps football → 50 Hz) – only when it changes
    private final Runnable afrCheck = new Runnable() {
        @Override public void run() {
            if (!afr || mp == null) return;
            Object vt = call(mp, "getCurrentVideoTrack");
            double fn = num(field(vt, "frameRateNum")), fd = num(field(vt, "frameRateDen"));
            double fps = fn > 0 && fd > 0 ? fn / fd : 0;
            if (fps <= 0) { if (++afrTries < 6) handler.postDelayed(this, 1000); return; }
            if (Math.abs(fps - afrFps) < 0.01) return;
            afrFps = fps;
            float hz = DisplayHelper.matchFrameRate(VlcPlayerActivity.this, fps);
            if (hz > 0) handler.postDelayed(() -> message(String.format(Locale.US, "🎞 %.3f fps → %.2f Hz", fps, hz).replace(".000 fps", " fps").replace(".00 Hz", " Hz"), 2500), 1500);
        }
    };

    private void play(int i, long fromMs) {
        afrTries = 0;
        int old = index;
        index = (i % urls.size() + urls.size()) % urls.size();
        if (live && started && old != index) prevIndex = old;
        started = true;
        playAt = System.currentTimeMillis();
        lastGoodAt = 0;
        userPaused = false;
        if (live) {
            if (worked == null) worked = getSharedPreferences("worked_urls", MODE_PRIVATE);
            while (firstUrls.size() < urls.size()) firstUrls.add(urls.get(firstUrls.size()));
            String orig = firstUrls.get(index);
            String good = worked.getString(wkey(orig), null);
            if (good != null && urls.get(index).equals(orig) && !good.equals(orig) && !switched.contains(index)) {
                urls.set(index, good);                        // started straight with what worked last time
                switched.add(index);
            }
        }
        Media m = new Media(libVLC, Uri.parse(urls.get(index)));
        m.setHWDecoderEnabled(true, false);
        int cache = cacheMs > 0 ? cacheMs : (live ? 3000 : 12000);
        m.addOption(":network-caching=" + cache);
        m.addOption(":http-user-agent=" + ua);
        m.addOption(":http-reconnect");
        if (fromMs > 0) m.addOption(":start-time=" + (fromMs / 1000.0));
        if (!audioLang.isEmpty()) m.addOption(":audio-language=" + langCodes(audioLang));
        if ("off".equals(subLang) && (live || subUrls.isEmpty())) m.addOption(":no-spu");
        else if (!subLang.isEmpty()) m.addOption(":sub-language=" + langCodes(subLang));
        mp.setMedia(m);
        m.release();
        mp.play();
        // subtitles downloaded from the internet (film / episode): added on top of the stream's own
        if (!live) for (int k = 0; k < subUrls.size(); k++) loadOnlineSub(subUrls.get(k), subZip.get(k), subLangs.get(k));
        titleView.setText(title());
        message(title(), 3500);
    }

    private void onVlcEvent(MediaPlayer.Event e) {
        switch (e.type) {
            case MediaPlayer.Event.Buffering:
                if (e.getBuffering() < 100f) { if (osd.getVisibility() != View.VISIBLE) message(t("loading"), 1500); }
                break;
            case MediaPlayer.Event.Vout:
                handler.removeCallbacks(afrCheck);
                handler.postDelayed(afrCheck, 400);
                break;
            case MediaPlayer.Event.Playing:
                lastGoodAt = System.currentTimeMillis();
                if (live && worked != null && index < firstUrls.size()) {         // 🧠 remember (or forget) the address that plays
                    String orig = firstUrls.get(index), cur = urls.get(index);
                    if (cur.equals(orig)) worked.edit().remove(wkey(orig)).apply();
                    else worked.edit().putString(wkey(orig), cur).apply();
                }
                handler.removeCallbacks(afrCheck);
                handler.postDelayed(afrCheck, 1200);
                if (!live && !autoSubsDone && !autoSubLang.isEmpty() && !subQ.isEmpty() && subUrls.isEmpty()) {
                    autoSubsDone = true;
                    // 🗣 dubbed in my language (name / category, or the sound track itself) → no subtitles needed
                    handler.postDelayed(() -> {
                        if (finished) return;
                        if (dubbed || speaks(autoSubLang)) subMsg("🗣 " + t("dubbed"), 5000);
                        else autoSubs();                           // usually found already while the episode was chosen
                    }, dubbed ? 0 : 1500);
                }
                handler.removeCallbacks(hideOsd);
                handler.postDelayed(hideOsd, 2500);
                break;
            case MediaPlayer.Event.EncounteredError:
                if (!live && reopenVod()) break;                 // 🔁 5.7.1 · the provider closed the film: open it again at the same place
                if (!tryForget() && !tryOtherFormat() && !tryBackup()) { message(t("error"), 9000); showBar(); }
                break;
            case MediaPlayer.Event.EndReached:
                if (!live) {
                    // 🔁 5.7.1 · «the end» long before the real end = the connection was cut (e.g. after a long pause): go on, do not mark it watched
                    if (lastVodLen > 0 && lastVodMs < lastVodLen - 90000 && reopenVod()) break;
                    endedAll = true; finishWithResult();
                }
                else if (!tryForget() && !tryOtherFormat() && !tryBackup()) message(t("error"), 9000);
                break;
            default:
                break;
        }
    }

    /** 🔁 5.7.1 · a film / episode stopped by the provider: open the same address again a few seconds before where it was */
    private boolean reopenVod() {
        if (live || finished || lastVodMs <= 0 || vodRetry >= 3) return false;
        vodRetry++;
        reopenAt = System.currentTimeMillis();
        final long from = Math.max(0, lastVodMs - 3000);
        message(t("reconnect") + (vodRetry > 1 ? "  (" + vodRetry + "/3)" : ""), 4000);
        handler.postDelayed(() -> { if (!finished) play(index, from); }, vodRetry == 1 ? 300 : 2000);
        return true;
    }

    /** the channel failed or hangs: play the same channel from another category / list (HD → SD …) */
    private boolean tryBackup() {
        if (!live || index >= alts.size()) return false;
        List<String> al = alts.get(index);
        int p = altPos.get(index);
        if (p >= al.size()) return false;
        altPos.set(index, p + 1);
        urls.set(index, al.get(p));
        switched.remove(index);
        message(t("backup") + "  (" + (p + 1) + "/" + al.size() + ")", 4000);
        handler.post(() -> play(index, 0));
        return true;
    }

    /** the remembered address does not work any more: forget it and go back to the channel's own one */
    private boolean tryForget() {
        if (!live || worked == null || index >= firstUrls.size()) return false;
        String orig = firstUrls.get(index), cur = urls.get(index), good = worked.getString(wkey(orig), null);
        if (good == null || !good.equals(cur) || cur.equals(orig)) return false;
        worked.edit().remove(wkey(orig)).apply();
        urls.set(index, orig);
        switched.remove(index);
        handler.post(() -> play(index, 0));
        return true;
    }

    /** some servers only deliver .m3u8 or only .ts – try the other one once */
    private boolean tryOtherFormat() {
        if (switched.contains(index)) return false;
        String u = urls.get(index), low = u.toLowerCase(Locale.US), alt = null;
        if (low.matches(".*\\.ts(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.ts(\\?|$)", ".m3u8$1");
        else if (low.matches(".*\\.m3u8(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.m3u8(\\?|$)", ".ts$1");
        if (alt == null) return false;
        switched.add(index);
        urls.set(index, alt);
        message(t("format") + (alt.toLowerCase(Locale.US).contains(".m3u8") ? " HLS (.m3u8)" : " TS (.ts)"), 3000);
        handler.post(() -> play(index, 0));
        return true;
    }

    // ───── 🌐 subtitles from the internet (GreekSubs, Subtitles.gr, Podnapisi), chosen inside the player ─────

    // ───── 💬 automatic subtitles: searched in the background, the one that fits this video is switched on ─────
    private boolean hasOwnSub(String lang) {
        try {
            MediaPlayer.TrackDescription[] tr = mp.getSpuTracks();
            if (tr == null) return false;
            String[] codes = langCodes(lang).split(",");
            for (MediaPlayer.TrackDescription d : tr) {
                if (d.id < 0) continue;
                String n = String.valueOf(d.name).toLowerCase(Locale.ROOT);
                for (String c : codes) if (c.length() >= 3 ? n.contains(c) : n.matches(".*\\b" + c + "\\b.*")) return true;
                if ("el".equals(lang) && n.contains("ελλην")) return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    /** the sound track that plays is in this language – e.g. a Greek-dubbed cartoon */
    private boolean speaks(String lang) {
        try {
            MediaPlayer.TrackDescription[] tr = mp.getAudioTracks();
            if (tr == null) return false;
            int cur = mp.getAudioTrack();
            String[] codes = langCodes(lang).split(",");
            for (MediaPlayer.TrackDescription d : tr) {
                if (d.id < 0 || d.id != cur) continue;
                String n = String.valueOf(d.name).toLowerCase(Locale.ROOT);
                for (String c : codes) if (c.length() >= 3 ? n.contains(c) : n.matches(".*\\b" + c + "\\b.*")) return true;
                if ("el".equals(lang) && (n.contains("ελλην") || n.contains("μεταγλ"))) return true;
            }
        } catch (Throwable ignored) { }
        return false;
    }

    /** 5.3.4 · the video's frame rate (23.976, 25 …), read through reflection like the rest */
    private double videoFps() {
        Object tr = call(mp, "getCurrentVideoTrack");
        double n = num(field(tr, "frameRateNum")), d = num(field(tr, "frameRateDen"));
        return n > 0 && d > 0 ? Math.round(n / d * 1000) / 1000.0 : 0;
    }

    private String videoRes() {
        int h = (int) num(field(call(mp, "getCurrentVideoTrack"), "height"));
        return h >= 1800 ? "2160p" : h >= 900 ? "1080p" : h >= 650 ? "720p" : h >= 500 ? "576p" : h > 0 ? "480p" : "";
    }

    /** 💬 what the automatic subtitles are doing – stays visible (ms = 0: until the next status) */
    private void subMsg(String text, int ms) {
        runOnUiThread(() -> {
            if (subStatus == null) return;
            subStatus.setText(text);
            subStatus.setVisibility(View.VISIBLE);
            handler.removeCallbacks(hideSubStatus);
            if (ms > 0) handler.postDelayed(hideSubStatus, ms);
        });
    }

    private void autoSubs() {
        if (mp == null || finished) return;
        final String key = curKey();
        final java.io.File cached = new java.io.File(getCacheDir(), "auto-" + Integer.toHexString((key + autoSubLang).hashCode()) + ".srt");
        if (cached.exists() && cached.length() > 50) { handler.postDelayed(() -> { if (!hasOwnSub(autoSubLang)) addAutoSub(cached, null); }, 1500); return; }
        List<String> names = new ArrayList<>();
        names.add(subQ);
        names.addAll(subAlts);
        // usually already running: the app starts it while the episode is chosen
        final SubSearch.Job job = SubSearch.prefetch(names, subYear, subSeason, subEpisode, autoSubLang);
        subMsg("💬 " + t("autosearch"), 45000);
        new Thread(() -> {
            try {
                long t0 = System.currentTimeMillis();
                String shown = "";
                java.util.Set<SubSearch.Result> scored = new java.util.HashSet<>();
                String best = null, bestLabel = null;
                int bestScore = Integer.MIN_VALUE;
                boolean applied = false;
                while (!finished && System.currentTimeMillis() - t0 < 45000) {
                    long len = mp != null ? mp.getLength() : 0;
                    String res = videoRes();
                    double vfps = videoFps();
                    if (vfps > 0) SubSearch.HINT_FPS = vfps;
                    String vsrc = SubSearch.srcTag(title());
                    if (len <= 0 && System.currentTimeMillis() - t0 < 12000) { Thread.sleep(300); continue; }   // length known after a few s
                    for (java.util.Map.Entry<SubSearch.Result, String> e : job.texts.entrySet()) {
                        if (!scored.add(e.getKey())) continue;
                        int sc = SubSearch.fitScore(e.getValue(), e.getKey().label, len, res, e.getKey().downloads, e.getKey().fps, vfps, vsrc);
                        if (sc > bestScore) { bestScore = sc; best = e.getValue(); bestLabel = e.getKey().label; }
                    }
                    // a subtitle that fits the length is put on at once; otherwise the best one when all are in
                    if (best != null && (bestScore >= 100 || job.done)) {
                        if (hasOwnSub(autoSubLang)) subMsg("💬 " + t("autoown"), 4000);
                        else {
                            String fixed = SubSearch.fixDrift(best, len);
                            try (java.io.FileOutputStream o = new java.io.FileOutputStream(cached)) { o.write(fixed.getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
                            final String lbl = bestLabel;
                            runOnUiThread(() -> addAutoSub(cached, lbl));
                        }
                        applied = true;
                        break;
                    }
                    if (job.done && job.texts.isEmpty()) break;
                    String now = job.steps.text(lang);                  // 3.6 · which site is asked, what came back
                    if (!now.isEmpty() && !now.equals(shown)) { shown = now; subMsg("💬 " + t("autosearch") + "\n" + now, 45000); }
                    Thread.sleep(250);
                }
                if (!applied && !finished) {
                    String why = job.steps.text(lang);
                    subMsg("💬 " + t("autonone") + "  (" + autoSubLang.toUpperCase(Locale.US) + ")" + (why.isEmpty() ? "" : "\n" + why), 12000);
                }
            } catch (Throwable ignored) { }
        }).start();
    }

    private void addAutoSub(java.io.File f, String label) {
        try {
            if (mp == null || finished) return;
            mp.addSlave(0 /* subtitle */, Uri.fromFile(f), true);
            subDelayMs = getSharedPreferences("subdelay", MODE_PRIVATE).getLong(curKey(), 0);
            mp.setSpuDelay(subDelayMs * 1000);
            subMsg("💬 ✔ " + t("autosub") + (label != null ? "\n" + label : ""), 5000);
        } catch (Throwable ignored) { }
    }

    private boolean pausedForSubs = false;

    /** the film / episode waits while subtitles are searched and chosen */
    private void pauseForSubs() {
        try { if (mp != null && mp.isPlaying()) { mp.pause(); pausedForSubs = true; } } catch (Throwable ignored) { }
    }

    private void resumeAfterSubs() {
        if (!pausedForSubs) return;
        pausedForSubs = false;
        try { if (mp != null && !finished) mp.play(); } catch (Throwable ignored) { }
    }

    private void onlineSearch() {
        pauseForSubs();
        message("⏸ " + t("searching"), 60000);
        final SubSearch.Steps steps = new SubSearch.Steps();
        final boolean[] over = {false};
        final Runnable show = new Runnable() {                          // 3.6 · the sites and what each one found, live
            String last = "";
            @Override public void run() {
                if (over[0] || finished) return;
                String now = steps.text(lang);
                if (!now.equals(last)) { last = now; message("⏸ " + t("searching") + (now.isEmpty() ? "" : "\n\n" + now), 60000); }
                handler.postDelayed(this, 300);
            }
        };
        handler.post(show);
        new Thread(() -> {
            List<String> names = new ArrayList<>();
            names.add(subQ);
            names.addAll(subAlts);
            final List<SubSearch.Result> res = SubSearch.searchAll(names, subYear, subSeason, subEpisode, subLangsQ, steps);
            runOnUiThread(() -> {
                over[0] = true;
                if (res.isEmpty()) { message(t("notfound") + "\n\n" + steps.text(lang), 9000); resumeAfterSubs(); return; }
                message("", 1);
                String[] labels = new String[res.size()];
                for (int i = 0; i < labels.length; i++) {
                    SubSearch.Result r = res.get(i);
                    labels[i] = r.lang.toUpperCase(Locale.US) + " · " + r.source + " · " + r.label + (r.downloads > 0 ? "   ⬇" + r.downloads : "");
                }
                new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                        .setTitle(t("subs"))
                        .setItems(labels, (dlg, which) -> { loadFoundSub(res.get(which)); hideSystemUi(); })
                        .setOnCancelListener(d -> { resumeAfterSubs(); hideSystemUi(); })    // BACK: no subtitle chosen
                        .show();
            });
        }).start();
    }

    private String curKey() {
        try { return keys.get(index); } catch (Throwable e) { return ""; }
    }

    private static String fmtDelay(long ms) {
        return (ms > 0 ? "+" : ms < 0 ? "−" : "") + String.format(Locale.US, "%.1f s", Math.abs(ms) / 1000.0);
    }

    /** subtitles too early / too late: shift them, remembered for this film / episode */
    private void syncDialog() {
        final long[] steps = {-2000, -500, -100, 100, 500, 2000};
        String[] labels = new String[steps.length + 1];
        for (int i = 0; i < steps.length; i++)
            labels[i] = (steps[i] < 0 ? "⏪ " + t("earlier") + "  " : "⏩ " + t("later") + "  ") + fmtDelay(steps[i]);
        labels[steps.length] = "↺ " + t("reset");
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(t("sync") + "   " + fmtDelay(subDelayMs))
                .setItems(labels, (dlg, which) -> {
                    subDelayMs = which < steps.length ? subDelayMs + steps[which] : 0;
                    try { if (mp != null) mp.setSpuDelay(subDelayMs * 1000); } catch (Throwable ignored) { }
                    getSharedPreferences("subdelay", MODE_PRIVATE).edit().putLong(curKey(), subDelayMs).apply();
                    message("⏱ " + fmtDelay(subDelayMs), 1500);
                    syncDialog();                                       // stay open for the next step
                })
                .setNegativeButton("OK", (d, w) -> hideSystemUi())
                .show();
    }

    private void loadFoundSub(SubSearch.Result r) {
        message("💬 …", 20000);
        new Thread(() -> {
            try {
                byte[] data = SubSearch.download(r, subSeason, subEpisode);
                String txt = new String(toUtf8(data, r.lang), java.nio.charset.StandardCharsets.UTF_8);
                long len = mp != null ? mp.getLength() : 0;
                String fixedTxt = SubSearch.fixDrift(txt, len);
                final boolean fixed = !fixedTxt.equals(txt);
                java.io.File f = new java.io.File(getCacheDir(), "online-sub-" + System.currentTimeMillis() % 100000 + ".srt");
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(fixedTxt.getBytes(java.nio.charset.StandardCharsets.UTF_8)); }
                runOnUiThread(() -> {
                    try {
                        if (mp != null) {
                            mp.addSlave(0 /* subtitle */, Uri.fromFile(f), true);
                            subDelayMs = getSharedPreferences("subdelay", MODE_PRIVATE).getLong(curKey(), 0);
                            mp.setSpuDelay(subDelayMs * 1000);
                        }
                        message("💬 ✔ " + r.label + (fixed ? "\n⏱ " + t("fixed") : ""), 3000);
                    } catch (Throwable ignored) { }
                    resumeAfterSubs();                 // the subtitle is on: the film goes on
                });
            } catch (Throwable t) {
                runOnUiThread(() -> { message("💬 ✖ " + r.source, 2500); resumeAfterSubs(); });
            }
        }).start();
    }

    /** subtitles from the internet: download (zip → .srt), make it UTF-8, hand it to VLC */
    private void loadOnlineSub(String url, boolean zip, String lang) {
        new Thread(() -> {
            try {
                byte[] data = httpBytes(url);
                if (zip) data = firstSubInZip(data);
                if (data == null) throw new Exception("no subtitle");
                java.io.File f = new java.io.File(getCacheDir(), "online-sub.srt");
                try (java.io.FileOutputStream o = new java.io.FileOutputStream(f)) { o.write(toUtf8(data, lang)); }
                runOnUiThread(() -> {
                    try { if (mp != null) mp.addSlave(0 /* subtitle */, Uri.fromFile(f), true); message("💬 ✔", 1500); }
                    catch (Throwable ignored) { }
                });
            } catch (Throwable t) {
                runOnUiThread(() -> message("💬 ✖", 2000));
            }
        }).start();
    }

    private static byte[] httpBytes(String url) throws Exception {
        String u = url;
        for (int hop = 0; hop < 6; hop++) {
            java.net.HttpURLConnection c = (java.net.HttpURLConnection) new java.net.URL(u).openConnection();
            c.setInstanceFollowRedirects(false);
            c.setConnectTimeout(15000);
            c.setReadTimeout(20000);
            c.setRequestProperty("User-Agent", "Mozilla/5.0 FreeIPTVPlayer");
            int code = c.getResponseCode();
            if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                u = new java.net.URL(new java.net.URL(u), c.getHeaderField("Location")).toString();
                c.disconnect();
                continue;
            }
            if (code != 200) throw new Exception("HTTP " + code);
            try (java.io.InputStream in = c.getInputStream()) {
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int r;
                while ((r = in.read(buf)) > 0 && bo.size() < 8 * 1024 * 1024) bo.write(buf, 0, r);
                return bo.toByteArray();
            }
        }
        throw new Exception("too many redirects");
    }

    private static byte[] firstSubInZip(byte[] zip) throws Exception {
        try (java.util.zip.ZipInputStream z = new java.util.zip.ZipInputStream(new java.io.ByteArrayInputStream(zip))) {
            java.util.zip.ZipEntry e;
            while ((e = z.getNextEntry()) != null) {
                String n = e.getName().toLowerCase(Locale.US);
                if (e.isDirectory() || !(n.endsWith(".srt") || n.endsWith(".sub") || n.endsWith(".ass") || n.endsWith(".ssa") || n.endsWith(".txt"))) continue;
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[16384];
                int r;
                while ((r = z.read(buf)) > 0) bo.write(buf, 0, r);
                return bo.toByteArray();
            }
        }
        return null;
    }

    /** many Greek subtitle files are still in Windows-1253 – VLC would show them as garbage */
    private static byte[] toUtf8(byte[] b, String lang) {
        try {
            java.nio.charset.StandardCharsets.UTF_8.newDecoder()
                    .onMalformedInput(java.nio.charset.CodingErrorAction.REPORT)
                    .decode(java.nio.ByteBuffer.wrap(b));
            return b;                                       // already UTF-8
        } catch (Exception notUtf8) {
            try {
                String cs = "el".equals(lang) ? "windows-1253" : "windows-1252";
                return new String(b, cs).getBytes(java.nio.charset.StandardCharsets.UTF_8);
            } catch (Exception e) { return b; }
        }
    }

    /** VLC knows languages by several codes – give all of them */
    private static String langCodes(String l) {
        switch (l) {
            case "el": return "el,gre,ell,greek";
            case "en": return "en,eng,english";
            case "de": return "de,ger,deu,german";
            case "fr": return "fr,fre,fra,french";
            case "it": return "it,ita,italian";
            case "es": return "es,spa,spanish";
            case "tr": return "tr,tur,turkish";
            default: return l;
        }
    }

    /** ⇄ jump back to the channel watched before */
    private void lastChannel() {
        if (!live || prevIndex < 0 || prevIndex >= urls.size() || prevIndex == index) { message(t("noprev"), 2000); return; }
        play(prevIndex, 0);
    }

    private void zap(int d) {
        if (!live || urls.size() < 2) return;
        play(index + d, 0);
    }

    private void togglePause() {
        if (mp.isPlaying()) { mp.pause(); userPaused = true; pausedSince = System.currentTimeMillis(); return; }
        userPaused = false;
        // 🔁 5.7.1 · paused for more than a minute: most providers have closed the film by now → open it again at the same place
        if (!live && pausedSince > 0 && System.currentTimeMillis() - pausedSince > 60000) {
            long tm = 0;
            try { tm = mp.getTime(); } catch (Throwable ignored) { }
            if (tm > 0) lastVodMs = tm;
            pausedSince = 0;
            if (lastVodMs > 0) { vodRetry = 0; reopenAt = System.currentTimeMillis(); message(t("reconnect"), 3000); play(index, Math.max(0, lastVodMs - 2000)); return; }
        }
        pausedSince = 0;
        mp.play();
    }

    private void seekBy(int sec) {
        if (live) return;
        mp.setTime(Math.max(0, mp.getTime() + sec * 1000L));
        message((sec < 0 ? "⏪ " : "⏩ ") + fmt(mp.getTime()), 1200);
    }

    private void trackDialog(boolean audio) {
        MediaPlayer.TrackDescription[] tracks = audio ? mp.getAudioTracks() : mp.getSpuTracks();
        int cur = audio ? mp.getAudioTrack() : mp.getSpuTrack();
        List<String> names = new ArrayList<>();
        List<Integer> ids = new ArrayList<>();
        if (tracks != null) for (MediaPlayer.TrackDescription td : tracks) {
            if (audio && td.id < 0) continue;                 // "Disable" would only mute
            ids.add(td.id);
            names.add(td.id < 0 ? t("off") : td.name);
        }
        if (!audio && !ids.contains(-1)) { ids.add(0, -1); names.add(0, t("off")); }
        if (!audio && !live && !subQ.isEmpty()) { ids.add(0, ONLINE); names.add(0, t("online")); }
        if (!audio) { ids.add(SYNC); names.add(t("sync") + "  (" + fmtDelay(subDelayMs) + ")"); }
        if (names.isEmpty()) { message(t("none"), 2000); return; }
        int checked = Math.max(0, ids.indexOf(cur));
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(audio ? t("audio") : t("subs"))
                .setSingleChoiceItems(names.toArray(new String[0]), checked, (dlg, which) -> {
                    if (ids.get(which) == ONLINE) { dlg.dismiss(); onlineSearch(); return; }
                    if (ids.get(which) == SYNC) { dlg.dismiss(); syncDialog(); return; }
                    if (audio) mp.setAudioTrack(ids.get(which)); else mp.setSpuTrack(ids.get(which));
                    message((audio ? "🎧 " : "💬 ") + names.get(which), 2000);
                    dlg.dismiss();
                    hideSystemUi();
                })
                .show();
    }

    // ───────────── remote / keys ─────────────
    // 🌙 4.5 · sound only (music channels, radio): the picture goes black, the sound goes on, any button brings it back
    private FrameLayout blackout;
    private TextView blackHint;
    private float oldBright = -1f;
    private final Runnable hideBlackHint = () -> { if (blackHint != null) blackHint.setVisibility(View.GONE); };
    private boolean darkOn() { return blackout != null && blackout.getVisibility() == View.VISIBLE; }
    private void screenOff(boolean on) {
        if (on && blackout == null) {
            blackout = new FrameLayout(this);
            blackout.setBackgroundColor(Color.BLACK);
            blackout.setClickable(true);
            blackout.setOnClickListener(v -> screenOff(false));
            blackHint = new TextView(this);
            blackHint.setTextColor(0xFF8A93A6);
            blackHint.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
            blackHint.setGravity(Gravity.CENTER);
            blackout.addView(blackHint, new FrameLayout.LayoutParams(-1, -1));
            ((ViewGroup) getWindow().getDecorView()).addView(blackout, new ViewGroup.LayoutParams(-1, -1));
        }
        if (blackout == null) return;
        WindowManager.LayoutParams wl = getWindow().getAttributes();
        if (on) {
            handler.removeCallbacks(hideBarTask); bar.setVisibility(View.GONE); hideSystemUi();
            blackHint.setText(t("darkhint")); blackHint.setVisibility(View.VISIBLE);
            handler.removeCallbacks(hideBlackHint); handler.postDelayed(hideBlackHint, 4000);
            blackout.setVisibility(View.VISIBLE); blackout.bringToFront();
            oldBright = wl.screenBrightness; wl.screenBrightness = 0.01f;          // phones / tablets: also the backlight down
        } else {
            blackout.setVisibility(View.GONE);
            wl.screenBrightness = oldBright;
        }
        try { getWindow().setAttributes(wl); } catch (Exception ignored) { }
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (darkOn()) {                          // 🌙 any button: the picture comes back (the key does nothing else)
            int kk = e.getKeyCode();
            if (kk == KeyEvent.KEYCODE_VOLUME_UP || kk == KeyEvent.KEYCODE_VOLUME_DOWN || kk == KeyEvent.KEYCODE_VOLUME_MUTE) return super.dispatchKeyEvent(e);
            if (e.getAction() == KeyEvent.ACTION_UP) screenOff(false);
            return true;
        }
        if (e.getAction() != KeyEvent.ACTION_DOWN) return super.dispatchKeyEvent(e);
        int k = e.getKeyCode();
        boolean barOn = bar.getVisibility() == View.VISIBLE;
        if (listOn()) {                          // ☰ channel list open: ▲▼ moves, OK plays, BACK / ◀ closes
            if (k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE || k == KeyEvent.KEYCODE_DPAD_LEFT) { hideList(); return true; }
            handler.removeCallbacks(hideListTask);
            handler.postDelayed(hideListTask, LIST_MS);
            if (k == KeyEvent.KEYCODE_DPAD_RIGHT) return true;
            return super.dispatchKeyEvent(e);
        }
        if (k == KeyEvent.KEYCODE_BACK || k == KeyEvent.KEYCODE_ESCAPE) {
            if (barOn) { handler.removeCallbacks(hideBarTask); bar.setVisibility(View.GONE); hideSystemUi(); }
            else if (mp2 != null) closeSecond();
            else finishWithResult();
            return true;
        }
        if (mp2 != null && !barOn) {            // ▣ two channels: ◀ ▶ picks the sound, ▲▼ changes the channel of that side
            switch (k) {
                case KeyEvent.KEYCODE_DPAD_LEFT: setSound(0); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT: setSound(1); return true;
                case KeyEvent.KEYCODE_DPAD_UP: case KeyEvent.KEYCODE_CHANNEL_DOWN: zapPane(-1); return true;
                case KeyEvent.KEYCODE_DPAD_DOWN: case KeyEvent.KEYCODE_CHANNEL_UP: zapPane(1); return true;
                default: break;
            }
        }
        switch (k) {
            case KeyEvent.KEYCODE_CHANNEL_UP: zap(1); return true;
            case KeyEvent.KEYCODE_CHANNEL_DOWN: zap(-1); return true;
            case KeyEvent.KEYCODE_MEDIA_PLAY_PAUSE: case KeyEvent.KEYCODE_MEDIA_PLAY: case KeyEvent.KEYCODE_MEDIA_PAUSE:
                togglePause(); showBar(); return true;
            case KeyEvent.KEYCODE_MEDIA_FAST_FORWARD: seekBy(30); return true;
            case KeyEvent.KEYCODE_MEDIA_REWIND: seekBy(-10); return true;
            case KeyEvent.KEYCODE_PROG_RED: if (colourKey(keyRed)) return true; break;
            case KeyEvent.KEYCODE_PROG_BLUE: if (colourKey(keyBlue)) return true; break;
            case KeyEvent.KEYCODE_PROG_GREEN: if (!colourKey(keyGreen)) trackDialog(true); return true;
            case KeyEvent.KEYCODE_PROG_YELLOW: if (!colourKey(keyYellow)) trackDialog(false); return true;
            case KeyEvent.KEYCODE_LAST_CHANNEL: lastChannel(); return true;
            case KeyEvent.KEYCODE_INFO: toggleInfo(); return true;
            default: break;
        }
        if (k >= KeyEvent.KEYCODE_0 && k <= KeyEvent.KEYCODE_9 && live) {
            numBuf = (numBuf + (k - KeyEvent.KEYCODE_0));
            message(numBuf, 1500);
            handler.removeCallbacks(numJump);
            handler.postDelayed(numJump, 1500);
            return true;
        }
        if (!barOn) {
            switch (k) {
                case KeyEvent.KEYCODE_DPAD_UP: if (live) { zap(-1); return true; } break;
                case KeyEvent.KEYCODE_DPAD_DOWN: if (live) { zap(1); return true; } break;
                case KeyEvent.KEYCODE_DPAD_LEFT: if (!live) { seekBy(-10); return true; } lastChannel(); return true;
                case KeyEvent.KEYCODE_DPAD_RIGHT: if (!live) { seekBy(30); return true; } break;
                case KeyEvent.KEYCODE_DPAD_CENTER: case KeyEvent.KEYCODE_ENTER: case KeyEvent.KEYCODE_NUMPAD_ENTER:
                    if (live && chPanel != null && mp2 == null) { showList(); return true; } break;
                default: break;
            }
            showBar();       // any other key (▶, OK on films) shows the bar
            if (live) message(title(), 2500);
            return true;
        }
        showBar();           // bar visible: normal focus navigation between buttons
        return super.dispatchKeyEvent(e);
    }

    private final Runnable numJump = () -> {
        try {
            int n = Integer.parseInt(numBuf);
            if (n >= 1 && n <= urls.size()) play(n - 1, 0);
        } catch (Exception ignored) { }
        numBuf = "";
    };

    @Override
    public boolean onTouchEvent(MotionEvent ev) {
        if (gest == null) return true;
        pinch.onTouchEvent(ev);
        if (!pinching) gest.onTouchEvent(ev);
        int a = ev.getActionMasked();
        if (a == MotionEvent.ACTION_UP || a == MotionEvent.ACTION_CANCEL) {
            endSwipe(ev);
            if (ev.getPointerCount() <= 1) pinching = false;
        }
        return true;
    }

    private void setupGestures() {
        gest = new GestureDetector(this, new GestureDetector.SimpleOnGestureListener() {
            @Override public boolean onDown(MotionEvent e) {
                swipeMode = 0; seekTarget = -1;
                swipeStartX = e.getX(); swipeStartY = e.getY();
                return true;
            }
            @Override public boolean onSingleTapConfirmed(MotionEvent e) {
                if (listOn()) { hideList(); return true; }
                if (bar.getVisibility() == View.VISIBLE) { handler.removeCallbacks(hideBarTask); bar.setVisibility(View.GONE); hideSystemUi(); }
                else showBar();
                return true;
            }
            @Override public boolean onDoubleTap(MotionEvent e) {
                float w = rootView.getWidth();
                if (!live && e.getX() < w / 3f) seekBy(-10);
                else if (!live && e.getX() > w * 2f / 3f) seekBy(10);
                else { togglePause(); message(mp.isPlaying() ? "▶" : "⏸", 900); }
                return true;
            }
            @Override public boolean onScroll(MotionEvent e1, MotionEvent e2, float dx, float dy) {
                if (e1 == null || listOn()) return false;
                float mx = e2.getX() - swipeStartX, my = e2.getY() - swipeStartY;
                float w = rootView.getWidth(), h = rootView.getHeight();
                if (swipeMode == 0) {
                    if (Math.abs(my) < dp(18) && Math.abs(mx) < dp(18)) return true;
                    if (Math.abs(my) > Math.abs(mx)) {
                        if (swipeStartX < w / 3f) {
                            swipeMode = 1;
                            float b = getWindow().getAttributes().screenBrightness;
                            if (b < 0) { try { b = android.provider.Settings.System.getInt(getContentResolver(), android.provider.Settings.System.SCREEN_BRIGHTNESS) / 255f; } catch (Exception ex) { b = 0.5f; } }
                            startBright = b;
                        } else if (swipeStartX > w * 2f / 3f) {
                            swipeMode = 2;
                            startVol = ((AudioManager) getSystemService(AUDIO_SERVICE)).getStreamVolume(AudioManager.STREAM_MUSIC);
                        } else swipeMode = live ? 3 : 0;
                    } else if (!live) swipeMode = 4;
                    if (swipeMode == 0) return true;
                }
                float frac = -my / Math.max(1f, h * 0.7f);       // up = more
                if (swipeMode == 1) {
                    float b = Math.max(0.02f, Math.min(1f, startBright + frac));
                    WindowManager.LayoutParams lp = getWindow().getAttributes();
                    lp.screenBrightness = b;
                    getWindow().setAttributes(lp);
                    message(t("bright") + "  " + Math.round(b * 100) + "%", 900);
                } else if (swipeMode == 2) {
                    AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                    int max = am.getStreamMaxVolume(AudioManager.STREAM_MUSIC);
                    int v = Math.max(0, Math.min(max, startVol + Math.round(frac * max)));
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, v, 0);
                    message(t("vol") + "  " + Math.round(v * 100f / Math.max(1, max)) + "%", 900);
                } else if (swipeMode == 4) {
                    long len = mp.getLength();
                    long span = Math.min(len > 0 ? len : 600000, 10 * 60000);   // a full-width swipe = up to 10 min
                    long base = mp.getTime();
                    seekTarget = Math.max(0, base + (long) (mx / Math.max(1f, w) * span));
                    if (len > 0) seekTarget = Math.min(len - 1000, seekTarget);
                    long d = (seekTarget - base) / 1000;
                    message((d < 0 ? "⏪ " : "⏩ ") + fmt(seekTarget) + "   (" + (d < 0 ? "" : "+") + d + " s)", 1200);
                }
                return true;
            }
        });
        gest.setIsLongpressEnabled(false);
        pinch = new ScaleGestureDetector(this, new ScaleGestureDetector.SimpleOnScaleGestureListener() {
            @Override public boolean onScaleBegin(ScaleGestureDetector d) { pinching = true; pinchScale = 1f; swipeMode = 0; return true; }
            @Override public boolean onScale(ScaleGestureDetector d) { pinchScale *= d.getScaleFactor(); return true; }
            @Override public void onScaleEnd(ScaleGestureDetector d) {
                if (pinchScale > 1.12f && !filled) setFill(true);
                else if (pinchScale < 0.9f && filled) setFill(false);
            }
        });
    }

    private void endSwipe(MotionEvent e) {
        if (swipeMode == 3) {                     // live, middle: swipe up = next channel, down = previous
            float my = e.getY() - swipeStartY;
            if (Math.abs(my) > dp(70)) { zap(my < 0 ? 1 : -1); message(title(), 2500); }
        } else if (swipeMode == 4 && seekTarget >= 0) {
            mp.setTime(seekTarget);
        }
        swipeMode = 0;
        seekTarget = -1;
    }

    /** ⛶ pinch out: the picture fills the whole screen (edges cut) · pinch in: back to normal */
    private void setFill(boolean on) {
        filled = on;
        try { mp.setVideoScale(on ? MediaPlayer.ScaleType.SURFACE_FIT_SCREEN : MediaPlayer.ScaleType.SURFACE_BEST_FIT); } catch (Throwable ignored) { }
        message(on ? t("fill") : t("fit"), 1200);
    }

    // ───────────── ☰ channel list over the picture ─────────────
    private boolean listOn() { return chPanel != null && chPanel.getVisibility() == View.VISIBLE; }

    private void buildChannelList(FrameLayout root) {
        pool = Executors.newFixedThreadPool(3);
        chPanel = new LinearLayout(this);
        chPanel.setOrientation(LinearLayout.VERTICAL);
        GradientDrawable bg = new GradientDrawable(GradientDrawable.Orientation.LEFT_RIGHT, new int[]{0xF20B0E14, 0xE60B0E14});
        chPanel.setBackground(bg);
        chPanel.setPadding(dp(12), dp(16), dp(12), dp(12));
        TextView head = new TextView(this);
        head.setText((lblChannels.isEmpty() ? t("channels") : "☰ " + lblChannels) + (chGroup.isEmpty() ? "" : "  ·  " + chGroup));
        head.setTextColor(Color.WHITE);
        head.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        head.setSingleLine(true);
        head.setPadding(dp(8), 0, dp(8), dp(10));
        chPanel.addView(head);
        chList = new ListView(this);
        chList.setDivider(null);
        chList.setDividerHeight(dp(4));
        chList.setItemsCanFocus(false);
        chList.setFocusable(true);
        GradientDrawable sel = new GradientDrawable();
        sel.setColor(accent);
        sel.setCornerRadius(dp(10));
        chList.setSelector(sel);
        chList.setDrawSelectorOnTop(false);
        chAdapter = new BaseAdapter() {
            @Override public int getCount() { return urls.size(); }
            @Override public Object getItem(int i) { return titles.get(i); }
            @Override public long getItemId(int i) { return i; }
            @Override public View getView(int i, View cv, ViewGroup parent) { return channelRow(i, cv); }
        };
        chList.setAdapter(chAdapter);
        chList.setOnItemClickListener((a, v, i, id) -> { hideList(); if (i != index) play(i, 0); message(title(), 2500); });
        chList.setOnScrollListener(new android.widget.AbsListView.OnScrollListener() {
            @Override public void onScrollStateChanged(android.widget.AbsListView v, int st) { handler.removeCallbacks(hideListTask); handler.postDelayed(hideListTask, LIST_MS); }
            @Override public void onScroll(android.widget.AbsListView v, int f, int n, int t2) { }
        });
        chPanel.addView(chList, new LinearLayout.LayoutParams(-1, 0, 1));
        int sw = getResources().getDisplayMetrics().widthPixels;
        int pw = Math.min(sw, Math.max(dp(340), (int) (sw * 0.42f)));
        root.addView(chPanel, new FrameLayout.LayoutParams(pw, -1, Gravity.START));
        chPanel.setVisibility(View.GONE);
    }

    private View channelRow(int i, View cv) {
        LinearLayout row;
        if (cv instanceof LinearLayout && cv.getTag() instanceof Object[]) row = (LinearLayout) cv;
        else {
            row = new LinearLayout(this);
            row.setOrientation(LinearLayout.HORIZONTAL);
            row.setGravity(Gravity.CENTER_VERTICAL);
            row.setPadding(dp(10), dp(8), dp(12), dp(8));
            TextView num = new TextView(this);
            num.setTextColor(0xFF9AA4B8);
            num.setTextSize(TypedValue.COMPLEX_UNIT_SP, 15);
            num.setGravity(Gravity.END);
            row.addView(num, new LinearLayout.LayoutParams(dp(40), -2));
            ImageView logo = new ImageView(this);
            logo.setScaleType(ImageView.ScaleType.FIT_CENTER);
            GradientDrawable lbg = new GradientDrawable();
            lbg.setColor(0xFF1B2030);
            lbg.setCornerRadius(dp(6));
            logo.setBackground(lbg);
            logo.setPadding(dp(4), dp(4), dp(4), dp(4));
            LinearLayout.LayoutParams llp = new LinearLayout.LayoutParams(dp(64), dp(42));
            llp.setMargins(dp(10), 0, dp(12), 0);
            row.addView(logo, llp);
            LinearLayout col = new LinearLayout(this);
            col.setOrientation(LinearLayout.VERTICAL);
            TextView name = new TextView(this);
            name.setTextColor(Color.WHITE);
            name.setTextSize(TypedValue.COMPLEX_UNIT_SP, 17);
            name.setSingleLine(true);
            name.setEllipsize(android.text.TextUtils.TruncateAt.END);
            TextView now = new TextView(this);
            now.setTextColor(0xFFCFD5E2);
            now.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
            now.setSingleLine(true);
            now.setEllipsize(android.text.TextUtils.TruncateAt.END);
            ProgressBar pb = new ProgressBar(this, null, android.R.attr.progressBarStyleHorizontal);
            pb.setMax(1000);
            LinearLayout.LayoutParams plp = new LinearLayout.LayoutParams(-1, dp(4));
            plp.setMargins(0, dp(4), 0, dp(3));
            TextView next = new TextView(this);
            next.setTextColor(0xFF8D97AB);
            next.setTextSize(TypedValue.COMPLEX_UNIT_SP, 13);
            next.setSingleLine(true);
            next.setEllipsize(android.text.TextUtils.TruncateAt.END);
            col.addView(name);
            col.addView(now);
            col.addView(pb, plp);
            col.addView(next);
            row.addView(col, new LinearLayout.LayoutParams(0, -2, 1));
            row.setTag(new Object[]{num, logo, name, now, pb, next});
        }
        Object[] h = (Object[]) row.getTag();
        TextView num = (TextView) h[0], name = (TextView) h[2], now = (TextView) h[3], next = (TextView) h[5];
        ImageView logo = (ImageView) h[1];
        ProgressBar pb = (ProgressBar) h[4];
        num.setText(String.valueOf(i + 1));
        name.setText((i == index ? "▶ " : "") + titles.get(i));
        name.setTextColor(i == index ? 0xFF8FB8FF : Color.WHITE);
        String nw = chNow.get(i), nx = chNext.get(i);
        now.setText(nw.isEmpty() ? "" : (lblNow.isEmpty() ? "" : lblNow + ": ") + nw);
        now.setVisibility(nw.isEmpty() ? View.GONE : View.VISIBLE);
        next.setText(nx.isEmpty() ? "" : (lblNext.isEmpty() ? "› " : lblNext + ": ") + nx);
        next.setVisibility(nx.isEmpty() ? View.GONE : View.VISIBLE);
        long st = chSt.get(i), en = chEn.get(i), sec = System.currentTimeMillis() / 1000;
        if (st > 0 && en > st && sec >= st && sec <= en) { pb.setVisibility(View.VISIBLE); pb.setProgress((int) ((sec - st) * 1000 / (en - st))); }
        else pb.setVisibility(View.GONE);
        // logo
        String lu = chLogo.get(i);
        logo.setTag(lu);
        Bitmap bm = lu.isEmpty() ? null : logoCache.get(lu);
        logo.setImageBitmap(bm);
        if (bm == null && !lu.isEmpty()) loadLogo(lu);
        // what is on: ask the provider once per channel when the row is seen
        if (!chEpg.get(i).isEmpty() && !chAsked.contains(i)) { chAsked.add(i); fetchEpg(i); }
        return row;
    }

    private void loadLogo(String u) {
        if (pool == null || logoAsked.contains(u)) return;
        logoAsked.add(u);
        pool.execute(() -> {
            Bitmap b = null;
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
                c.setConnectTimeout(6000); c.setReadTimeout(8000);
                c.setInstanceFollowRedirects(true);
                InputStream in = c.getInputStream();
                BitmapFactory.Options o = new BitmapFactory.Options();
                o.inSampleSize = 1;
                Bitmap raw = BitmapFactory.decodeStream(in, null, o);
                in.close();
                if (raw != null) {
                    int mh = dp(42), w = raw.getWidth(), h = raw.getHeight();
                    b = h > mh * 2 ? Bitmap.createScaledBitmap(raw, Math.max(1, w * mh * 2 / h), mh * 2, true) : raw;
                }
            } catch (Throwable ignored) { }
            final Bitmap fb = b;
            if (fb != null) handler.post(() -> { logoCache.put(u, fb); if (listOn() && chAdapter != null) chAdapter.notifyDataSetChanged(); });
        });
    }

    private static String b64(String s) {
        try { return new String(Base64.decode(s, Base64.DEFAULT), "UTF-8").trim(); } catch (Throwable e) { return s; }
    }

    private void fetchEpg(int i) {
        if (pool == null) return;
        final String u = chEpg.get(i);
        pool.execute(() -> {
            try {
                HttpURLConnection c = (HttpURLConnection) new URL(u).openConnection();
                c.setConnectTimeout(6000); c.setReadTimeout(10000);
                InputStream in = c.getInputStream();
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192]; int n;
                while ((n = in.read(buf)) > 0 && bo.size() < 512 * 1024) bo.write(buf, 0, n);
                in.close();
                JSONArray ls = new JSONObject(bo.toString("UTF-8")).optJSONArray("epg_listings");
                if (ls == null) return;
                long sec = System.currentTimeMillis() / 1000;
                String nw = "", nx = ""; long st = 0, en = 0;
                for (int q = 0; q < ls.length(); q++) {
                    JSONObject o = ls.optJSONObject(q);
                    if (o == null) continue;
                    long a = o.optLong("start_timestamp", 0), b = o.optLong("stop_timestamp", 0);
                    String tt = b64(o.optString("title", ""));
                    if (a <= sec && sec < b && nw.isEmpty()) { nw = tt; st = a; en = b; }
                    else if (a >= sec && nx.isEmpty()) nx = tt;
                }
                final String fnw = nw, fnx = nx; final long fst = st, fen = en;
                handler.post(() -> {
                    if (!fnw.isEmpty()) { chNow.set(i, fnw); chSt.set(i, fst); chEn.set(i, fen); }
                    if (!fnx.isEmpty()) chNext.set(i, fnx);
                    if (chAdapter != null) chAdapter.notifyDataSetChanged();
                });
            } catch (Throwable ignored) { }
        });
    }

    private void showList() {
        if (chPanel == null) return;
        handler.removeCallbacks(hideBarTask);
        bar.setVisibility(View.GONE);
        chAdapter.notifyDataSetChanged();
        chPanel.setVisibility(View.VISIBLE);
        chList.requestFocus();
        chList.setSelectionFromTop(index, dp(120));
        handler.removeCallbacks(hideListTask);
        handler.postDelayed(hideListTask, LIST_MS);
    }

    private void hideList() {
        handler.removeCallbacks(hideListTask);
        if (chPanel != null) chPanel.setVisibility(View.GONE);
        hideSystemUi();
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    // ───────────── ℹ signal: resolution, fps, bitrate (helps to see if the internet or the provider is the problem) ─────────────
    private void toggleInfo() {
        infoOn = !infoOn;
        infoView.setVisibility(infoOn ? View.VISIBLE : View.GONE);
        if (infoOn) infoView.setText(signalInfo());
    }

    private static Object field(Object o, String name) {
        if (o == null) return null;
        try { java.lang.reflect.Field f = o.getClass().getField(name); return f.get(o); } catch (Throwable e) { return null; }
    }

    private static Object call(Object o, String name) {
        if (o == null) return null;
        try { java.lang.reflect.Method m = o.getClass().getMethod(name); return m.invoke(o); } catch (Throwable e) { return null; }
    }

    private static double num(Object v) { return v instanceof Number ? ((Number) v).doubleValue() : 0; }

    /** read through reflection, so a different libVLC version never crashes the player */
    private String signalInfo() {
        StringBuilder b = new StringBuilder();
        try {
            Object vt = call(mp, "getCurrentVideoTrack");
            int w = (int) num(field(vt, "width")), h = (int) num(field(vt, "height"));
            double fn = num(field(vt, "frameRateNum")), fd = num(field(vt, "frameRateDen"));
            if (w > 0 && h > 0) {
                String q = h >= 2000 || w >= 3800 ? "4K" : h >= 1000 ? "Full HD" : h >= 700 ? "HD" : "SD";
                b.append("📺 ").append(w).append("×").append(h).append("  ").append(q);
                if (fn > 0 && fd > 0) b.append("  ·  ").append(String.format(Locale.US, "%.0f fps", fn / fd));
                String codec = String.valueOf(field(vt, "codec"));
                if (!"null".equals(codec)) b.append("  ·  ").append(codec);
            }
            String mode = DisplayHelper.currentMode(this);
            if (!mode.isEmpty()) { if (b.length() > 0) b.append("\n"); b.append("🖥 ").append(mode).append(afr ? "  ·  🎞 auto" : ""); }
            if (passOn) b.append("  ·  🔊 Dolby → TV / soundbar");
            Object media = call(mp, "getMedia");
            Object st = call(media, "getStats");
            if (media != null) call(media, "release");
            if (st != null) {
                double kbps = num(field(st, "inputBitrate")) * 8000.0;      // libVLC: kB per ms
                double lost = num(field(st, "lostPictures")), shown = num(field(st, "displayedPictures"));
                if (b.length() > 0) b.append("\n");
                b.append("📶 ").append(kbps >= 1000 ? String.format(Locale.US, "%.1f Mbit/s", kbps / 1000) : String.format(Locale.US, "%.0f kbit/s", kbps));
                if (shown > 0) b.append("  ·  ").append(lost > 0 ? "⚠ " : "").append((long) lost).append(" lost frames");
            }
            b.append(b.length() > 0 ? "\n" : "").append(mp.isPlaying() ? "▶ OK" : "⏳ buffering…").append("  ·  cache ").append(cacheMs > 0 ? cacheMs : (live ? 3000 : 12000)).append(" ms");
        } catch (Throwable e) { b.append("–"); }
        return b.toString();
    }

    // ───────────── ▣ two channels side by side ─────────────
    private void pickSecond() {
        if (mp2 != null) { closeSecond(); return; }
        String[] names = new String[urls.size()];
        for (int i = 0; i < names.length; i++) names[i] = (i + 1) + ". " + (i < titles.size() ? titles.get(i) : "");
        new AlertDialog.Builder(this, android.R.style.Theme_DeviceDefault_Dialog_Alert)
                .setTitle(t("pick2"))
                .setItems(names, (d, which) -> { openSecond(which); hideSystemUi(); })
                .show();
    }

    private TextView paneBadge() {
        TextView v = new TextView(this);
        v.setTextColor(Color.WHITE);
        v.setTextSize(TypedValue.COMPLEX_UNIT_SP, 14);
        v.setBackgroundColor(0xAA000000);
        v.setPadding(dp(10), dp(4), dp(10), dp(4));
        return v;
    }

    private void openSecond(int i) {
        try {
            int w = rootView.getWidth() / 2;
            layout1.setLayoutParams(new FrameLayout.LayoutParams(w, -1, Gravity.START | Gravity.CENTER_VERTICAL));
            layout2 = new VLCVideoLayout(this);
            rootView.addView(layout2, 1, new FrameLayout.LayoutParams(w, -1, Gravity.END | Gravity.CENTER_VERTICAL));
            badge1 = paneBadge(); badge2 = paneBadge();
            rootView.addView(badge1, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.START));
            rootView.addView(badge2, new FrameLayout.LayoutParams(-2, -2, Gravity.BOTTOM | Gravity.END));
            mp2 = new MediaPlayer(libVLC);
            mp2.attachViews(layout2, null, false, false);
            index2 = i;
            playSecond();
            setSound(0);
            message(t("multihelp"), 5000);
        } catch (Throwable e) { closeSecond(); }
    }

    private void playSecond() {
        index2 = (index2 % urls.size() + urls.size()) % urls.size();
        Media m = new Media(libVLC, Uri.parse(urls.get(index2)));
        m.setHWDecoderEnabled(true, false);
        m.addOption(":network-caching=" + (cacheMs > 0 ? cacheMs : 3000));
        m.addOption(":http-user-agent=" + ua);
        m.addOption(":http-reconnect");
        mp2.setMedia(m);
        m.release();
        mp2.play();
        updateBadges();
    }

    private void setSound(int pane) {
        soundPane = pane;
        try { mp.setVolume(pane == 0 ? 100 : 0); if (mp2 != null) mp2.setVolume(pane == 1 ? 100 : 0); } catch (Throwable ignored) { }
        updateBadges();
    }

    private void updateBadges() {
        if (badge1 == null) return;
        badge1.setText((soundPane == 0 ? "🔊 " : "🔇 ") + (index + 1) + ". " + (index < titles.size() ? titles.get(index) : ""));
        badge2.setText((soundPane == 1 ? "🔊 " : "🔇 ") + (index2 + 1) + ". " + (index2 >= 0 && index2 < titles.size() ? titles.get(index2) : ""));
    }

    private void zapPane(int d) {
        if (soundPane == 0) { zap(d); updateBadges(); }
        else { index2 += d; playSecond(); }
    }

    private void closeSecond() {
        try {
            if (mp2 != null) { mp2.stop(); mp2.detachViews(); mp2.release(); }
        } catch (Throwable ignored) { }
        mp2 = null;
        if (layout2 != null) rootView.removeView(layout2);
        if (badge1 != null) rootView.removeView(badge1);
        if (badge2 != null) rootView.removeView(badge2);
        layout2 = null; badge1 = null; badge2 = null;
        layout1.setLayoutParams(new FrameLayout.LayoutParams(-1, -1));
        try { mp.setVolume(100); } catch (Throwable ignored) { }
        soundPane = 0;
    }

    // ───────────── 5.2 · 💾 the place in the film, saved every 10 s and when the TV goes to sleep ─────────────
    // (if Android ends the app while the TV is off, the result below never arrives – the app reads this at the next start)
    private long lastPosSave = 0;
    private void savePos() {
        lastPosSave = System.currentTimeMillis();
        try {
            if (live || mp == null || index >= keys.size()) return;
            String key = keys.get(index);
            long tm = mp.getTime(), len = mp.getLength();
            if (key == null || key.isEmpty() || tm <= 0) return;
            JSONObject o = new JSONObject();
            o.put("p", tm); o.put("d", len > 0 ? len : -1); o.put("e", endedAll);
            getSharedPreferences("vod_pos", MODE_PRIVATE).edit().putString(key, o.toString()).commit();
        } catch (Throwable ignored) { }
    }

    @Override
    protected void onPause() {
        super.onPause();
        savePos();
    }

    // ───────────── finish: give the position back to the app ─────────────
    private void finishWithResult() {
        if (finished) return;
        finished = true;
        try {
            JSONObject r = new JSONObject();
            long len = mp != null ? mp.getLength() : -1;
            r.put("live", live);
            r.put("index", index);
            r.put("key", index < keys.size() ? keys.get(index) : "");
            long cur = mp != null ? Math.max(0, mp.getTime()) : 0;
            if (cur <= 0 && !live) cur = lastVodMs;                   // 🔁 5.7.1 · the stream was already cut: the last good place
            r.put("pos", endedAll && len > 0 ? len : cur);
            r.put("dur", len > 0 ? len : -1);
            r.put("ended", endedAll);
            if (passChanged) r.put("pass", passOn ? "on" : "off");
            if (!favToggles.isEmpty()) r.put("favs", new org.json.JSONArray(favToggles));
            if (!thenAct.isEmpty()) r.put("then", thenAct);   // 🔊 the bar choice is kept for next time                     // ⏭ played to the end → the next episode (also of the next season)
            Intent data = new Intent();
            data.putExtra("result", r.toString());
            setResult(RESULT_OK, data);
        } catch (Exception ignored) {
        }
        finish();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!finished) finishWithResult();
        handler.removeCallbacksAndMessages(null);
        if (mp2 != null) { try { mp2.stop(); mp2.detachViews(); mp2.release(); } catch (Throwable ignored) { } mp2 = null; }
        if (mp != null) {
            mp.setEventListener(null);
            mp.stop();
            mp.detachViews();
            mp.release();
            mp = null;
        }
        if (libVLC != null) { libVLC.release(); libVLC = null; }
        if (pool != null) { pool.shutdownNow(); pool = null; }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }
}

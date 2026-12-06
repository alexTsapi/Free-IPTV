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
import android.widget.Button;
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
    private boolean endedAll = false, dubbed = false;   // ⏭ played to the end · 🗣 already spoken in the subtitle language
    private boolean afr = true, passOn = false;         // 🎞 frame rate matching · 🔊 Dolby passthrough
    private double afrFps = 0;
    private int afrTries = 0;
    private String autoSubLang = "";          // 💬 find subtitles in this language by itself, in the background
    private boolean autoSubsDone = false;
    private final ArrayList<String> subAlts = new ArrayList<>();
    private int subSeason = 0, subEpisode = 0;
    private static final int ONLINE = -999, SYNC = -998;
    private long subDelayMs = 0;
    private int introSec = 0;
    private Button introBtn;               // video kept in advance (ms) – bigger = fewer stops, slower start

    // ───────────── texts ─────────────
    private String t(String key) {
        String[][] el = {{"audio", "🎧 Ήχος"}, {"subs", "💬 Υπότιτλοι"}, {"off", "Κλειστό"}, {"none", "Δεν υπάρχουν"},
                {"loading", "Φόρτωση…"}, {"error", "⚠ Αυτή η ροή δεν παίζει\n(εκτός λειτουργίας ή όριο συνδέσεων)"}, {"close", "✕ Κλείσιμο"},
                {"noprev", "Δεν υπάρχει προηγούμενο κανάλι"}, {"backup", "⚠ Το κανάλι δεν απαντά – δοκιμάζω εφεδρική πηγή"}, {"info", "ℹ Σήμα"}, {"multi", "▣ 2 κανάλια"}, {"pick2", "Δεύτερο κανάλι"}, {"multihelp", "◀ ▶ αλλάζει ποιο ακούγεται · ▲▼ αλλάζει κανάλι · BACK κλείνει το δεύτερο"},
                {"online", "🌐 Αναζήτηση υποτίτλων στο internet"}, {"autosub", "Υπότιτλοι μπήκαν αυτόματα"}, {"autosearch", "Ψάχνω υπότιτλους…"}, {"autonone", "Δεν βρέθηκαν υπότιτλοι"}, {"dubbed", "Μεταγλωττισμένο στη γλώσσα σου – δεν χρειάζονται υπότιτλοι"}, {"autoown", "Το βίντεο έχει ήδη υπότιτλους στη γλώσσα σου"}, {"sync", "⏱ Συγχρονισμός υποτίτλων"}, {"later", "Αργότερα"}, {"earlier", "Νωρίτερα"}, {"reset", "Μηδενισμός"}, {"fixed", "διορθώθηκε αυτόματα ο χρόνος"}, {"searching", "🌐 Ψάχνω υπότιτλους…"}, {"notfound", "Δεν βρέθηκαν υπότιτλοι στο internet"}};
        String[][] de = {{"audio", "🎧 Ton"}, {"subs", "💬 Untertitel"}, {"off", "Aus"}, {"none", "Keine Spuren"},
                {"loading", "Wird geladen…"}, {"error", "⚠ Dieser Stream kann nicht abgespielt werden\n(offline oder Verbindungslimit erreicht)"}, {"close", "✕ Schließen"},
                {"noprev", "Kein vorheriger Sender"}, {"backup", "⚠ Sender antwortet nicht – versuche Ersatzquelle"}, {"info", "ℹ Signal"}, {"multi", "▣ 2 Sender"}, {"pick2", "Zweiter Sender"}, {"multihelp", "◀ ▶ wählt den Ton · ▲▼ wechselt Sender · BACK schließt den zweiten"},
                {"online", "🌐 Untertitel im Internet suchen"}, {"autosub", "Untertitel automatisch eingeschaltet"}, {"autosearch", "Suche Untertitel…"}, {"autonone", "Keine Untertitel gefunden"}, {"dubbed", "In deiner Sprache synchronisiert – keine Untertitel nötig"}, {"autoown", "Das Video hat schon Untertitel in deiner Sprache"}, {"sync", "⏱ Untertitel synchronisieren"}, {"later", "Später"}, {"earlier", "Früher"}, {"reset", "Zurücksetzen"}, {"fixed", "Timing automatisch korrigiert"}, {"searching", "🌐 Suche Untertitel…"}, {"notfound", "Keine Untertitel im Internet gefunden"}};
        String[][] en = {{"audio", "🎧 Audio"}, {"subs", "💬 Subtitles"}, {"off", "Off"}, {"none", "No tracks"},
                {"loading", "Loading…"}, {"error", "⚠ This stream could not be played\n(offline, or account limit reached)"}, {"close", "✕ Close"},
                {"noprev", "No previous channel"}, {"backup", "⚠ Channel not answering – trying a backup source"}, {"info", "ℹ Signal"}, {"multi", "▣ 2 channels"}, {"pick2", "Second channel"}, {"multihelp", "◀ ▶ picks the sound · ▲▼ changes channel · BACK closes the second"},
                {"online", "🌐 Search subtitles on the internet"}, {"autosub", "Subtitles switched on automatically"}, {"autosearch", "Looking for subtitles…"}, {"autonone", "No subtitles found"}, {"dubbed", "Dubbed in your language – no subtitles needed"}, {"autoown", "The video already has subtitles in your language"}, {"sync", "⏱ Subtitle timing"}, {"later", "Later"}, {"earlier", "Earlier"}, {"reset", "Reset"}, {"fixed", "timing fixed automatically"}, {"searching", "🌐 Searching subtitles…"}, {"notfound", "No subtitles found on the internet"}};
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
            dubbed = p.optBoolean("dubbed");
            afr = !"off".equals(p.optString("afr", "on"));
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
            JSONArray arr = p.getJSONArray("items");
            for (int i = 0; i < arr.length(); i++) {
                JSONObject it = arr.getJSONObject(i);
                urls.add(it.getString("url"));
                titles.add(it.optString("title"));
                keys.add(it.optString("key"));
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
        bar.setVisibility(View.GONE);
        handler.postDelayed(this::showBar, 300);      // shown at start, then hides by itself after 3 s
        setContentView(root);
        hideSystemUi();

        ArrayList<String> args = new ArrayList<>();
        args.add("--network-caching=2500");
        args.add("--http-reconnect");
        args.add("--audio-time-stretch");
        if (passOn) args.add("--spdif");                 // 🔊 Dolby (AC3 / E-AC3) straight to the TV / soundbar
        libVLC = new LibVLC(this, args);
        mp = new MediaPlayer(libVLC);
        mp.attachViews(videoLayout, null, true, false);
        mp.setEventListener(this::onVlcEvent);

        play(index, startMs);
        handler.post(ticker);
        // 💬 start looking for subtitles together with the picture (not after it)
        if (!live && !dubbed && !autoSubLang.isEmpty() && !subQ.isEmpty() && subUrls.isEmpty()) {
            List<String> nm = new ArrayList<>();
            nm.add(subQ);
            nm.addAll(subAlts);
            SubSearch.prefetch(nm, subYear, subSeason, subEpisode, autoSubLang);
        }
    }

    private int dp(int v) { return Math.round(v * getResources().getDisplayMetrics().density); }

    // ───────────── control bar ─────────────
    private Button button(String text, View.OnClickListener l) {
        Button b = new Button(this);
        b.setText(text);
        b.setAllCaps(false);
        b.setTextColor(Color.WHITE);
        b.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        b.setPadding(dp(14), dp(6), dp(14), dp(6));
        GradientDrawable normal = new GradientDrawable();
        normal.setColor(0xFF232835);
        normal.setCornerRadius(dp(8));
        GradientDrawable focused = new GradientDrawable();
        focused.setColor(0xFF2F6FED);
        focused.setCornerRadius(dp(8));
        focused.setStroke(dp(2), Color.WHITE);
        StateListDrawable sl = new StateListDrawable();
        sl.addState(new int[]{android.R.attr.state_focused}, focused);
        sl.addState(new int[]{android.R.attr.state_pressed}, focused);
        sl.addState(new int[]{}, normal);
        b.setBackground(sl);
        b.setFocusable(true);
        b.setOnClickListener(v -> { l.onClick(v); showBar(); });
        LinearLayout.LayoutParams lp = new LinearLayout.LayoutParams(-2, dp(46));
        lp.setMargins(0, 0, dp(8), 0);
        b.setLayoutParams(lp);
        return b;
    }

    private LinearLayout buildBar() {
        LinearLayout v = new LinearLayout(this);
        v.setOrientation(LinearLayout.VERTICAL);
        v.setBackgroundColor(0xE6101218);
        v.setPadding(dp(24), dp(12), dp(24), dp(16));

        LinearLayout top = new LinearLayout(this);
        titleView = new TextView(this);
        titleView.setTextColor(Color.WHITE);
        titleView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 20);
        titleView.setSingleLine(true);
        clockView = new TextView(this);
        clockView.setTextColor(0xFFCFD5E2);
        clockView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 18);
        top.addView(titleView, new LinearLayout.LayoutParams(0, -2, 1));
        top.addView(clockView);
        v.addView(top);

        LinearLayout seekRow = new LinearLayout(this);
        seekRow.setGravity(Gravity.CENTER_VERTICAL);
        seek = new SeekBar(this);
        seek.setMax(1000);
        seek.setFocusable(false);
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
        timeView.setTextSize(TypedValue.COMPLEX_UNIT_SP, 16);
        seekRow.addView(seek, new LinearLayout.LayoutParams(0, -2, 1));
        seekRow.addView(timeView);
        seekRow.setVisibility(live ? View.GONE : View.VISIBLE);
        v.addView(seekRow);

        LinearLayout row = new LinearLayout(this);
        row.setPadding(0, dp(8), 0, 0);
        bPrev = button("⏮", x -> zap(-1));
        bPause = button("⏯", x -> togglePause());
        bNext = button("⏭", x -> zap(1));
        Button bLast = button("⇄", x -> lastChannel());
        Button bBack = button("⏪ 10", x -> seekBy(-10));
        Button bFwd = button("30 ⏩", x -> seekBy(30));
        Button bAudio = button(t("audio"), x -> trackDialog(true));
        Button bSubs = button(t("subs"), x -> trackDialog(false));
        Button bClose = button(t("close"), x -> finishWithResult());
        Button bIntro = button("⏭ Intro", x -> { if (introSec > 0) { seekBy(introSec); message("⏭ +" + introSec + " s", 1500); } });
        Button bInfo = button(t("info"), x -> toggleInfo());
        Button bMulti = button(t("multi"), x -> pickSecond());
        if (live && urls.size() > 1) { row.addView(bPrev); row.addView(bPause); row.addView(bNext); row.addView(bLast); }
        else row.addView(bPause);
        if (!live) { row.addView(bBack); row.addView(bFwd); }
        if (!live && introSec > 0) { row.addView(bIntro); introBtn = bIntro; }
        row.addView(bAudio);
        row.addView(bSubs);
        if (live && urls.size() > 1) row.addView(bMulti);
        row.addView(bInfo);
        row.addView(bClose);
        v.addView(row);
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
                if (live && !userPaused && !mp.isPlaying() && playAt > 0 && now - Math.max(playAt, lastGoodAt) > 20000) {
                    playAt = now;
                    if (!tryBackup()) message(t("error"), 6000);
                }
                if (infoOn) infoView.setText(signalInfo());
                if (!live) {
                    long tm = mp.getTime(), len = mp.getLength();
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
        Media m = new Media(libVLC, Uri.parse(urls.get(index)));
        m.setHWDecoderEnabled(true, false);
        int cache = cacheMs > 0 ? cacheMs : (live ? 3000 : 12000);
        m.addOption(":network-caching=" + cache);
        m.addOption(":http-user-agent=VLC/3.0.20 LibVLC/3.0.20");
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
                if (!tryOtherFormat() && !tryBackup()) { message(t("error"), 9000); showBar(); }
                break;
            case MediaPlayer.Event.EndReached:
                if (!live) { endedAll = true; finishWithResult(); }
                else if (!tryOtherFormat() && !tryBackup()) message(t("error"), 9000);
                break;
            default:
                break;
        }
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

    /** some servers only deliver .m3u8 or only .ts – try the other one once */
    private boolean tryOtherFormat() {
        if (switched.contains(index)) return false;
        String u = urls.get(index), low = u.toLowerCase(Locale.US), alt = null;
        if (low.matches(".*\\.ts(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.ts(\\?|$)", ".m3u8$1");
        else if (low.matches(".*\\.m3u8(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.m3u8(\\?|$)", ".ts$1");
        if (alt == null) return false;
        switched.add(index);
        urls.set(index, alt);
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
                java.util.Set<SubSearch.Result> scored = new java.util.HashSet<>();
                String best = null, bestLabel = null;
                int bestScore = Integer.MIN_VALUE;
                boolean applied = false;
                while (!finished && System.currentTimeMillis() - t0 < 45000) {
                    long len = mp != null ? mp.getLength() : 0;
                    String res = videoRes();
                    if (len <= 0 && System.currentTimeMillis() - t0 < 12000) { Thread.sleep(300); continue; }   // length known after a few s
                    for (java.util.Map.Entry<SubSearch.Result, String> e : job.texts.entrySet()) {
                        if (!scored.add(e.getKey())) continue;
                        int sc = SubSearch.fitScore(e.getValue(), e.getKey().label, len, res, e.getKey().downloads);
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
                    Thread.sleep(250);
                }
                if (!applied && !finished) subMsg("💬 " + t("autonone") + "  (" + autoSubLang.toUpperCase(Locale.US) + ")", 7000);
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
        new Thread(() -> {
            List<String> names = new ArrayList<>();
            names.add(subQ);
            names.addAll(subAlts);
            final List<SubSearch.Result> res = SubSearch.searchAll(names, subYear, subSeason, subEpisode, subLangsQ);
            runOnUiThread(() -> {
                if (res.isEmpty()) { message(t("notfound"), 3500); resumeAfterSubs(); return; }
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
        if (mp.isPlaying()) { mp.pause(); userPaused = true; } else { mp.play(); userPaused = false; }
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
    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() != KeyEvent.ACTION_DOWN) return super.dispatchKeyEvent(e);
        int k = e.getKeyCode();
        boolean barOn = bar.getVisibility() == View.VISIBLE;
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
            case KeyEvent.KEYCODE_PROG_GREEN: trackDialog(true); return true;
            case KeyEvent.KEYCODE_PROG_YELLOW: trackDialog(false); return true;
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
                default: break;
            }
            showBar();       // any other key (OK, arrows) shows the bar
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
    public boolean onTouchEvent(android.view.MotionEvent ev) {
        if (ev.getAction() == android.view.MotionEvent.ACTION_UP) {
            if (bar.getVisibility() == View.VISIBLE) { bar.setVisibility(View.GONE); hideSystemUi(); }
            else showBar();
        }
        return true;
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
        m.addOption(":http-user-agent=VLC/3.0.20 LibVLC/3.0.20");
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
            r.put("pos", endedAll && len > 0 ? len : mp != null ? Math.max(0, mp.getTime()) : 0);
            r.put("dur", len > 0 ? len : -1);
            r.put("ended", endedAll);                     // ⏭ played to the end → the next episode (also of the next season)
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
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }
}

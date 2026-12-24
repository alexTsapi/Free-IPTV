package com.freeiptv.player;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.provider.Settings;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.webkit.JavascriptInterface;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;
import org.videolan.libvlc.LibVLC;
import org.videolan.libvlc.Media;
import org.videolan.libvlc.MediaPlayer;
import org.videolan.libvlc.util.VLCVideoLayout;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.ArrayList;

/**
 * Hosts the shared HTML/JS app (assets/www) in a WebView.
 * Video is played natively: built-in VLC (VlcPlayerActivity, default) or ExoPlayer (PlayerActivity).
 */
public class MainActivity extends Activity {
    /** Data for the player screen (channel list). Passed in memory, not through the Intent. */
    static volatile String PAYLOAD = null;
    static String payload() { return PAYLOAD; }

    private static final int REQ_PLAY = 1;
    private static final int REQ_FILE = 7;                 // 📁 5.6 · an M3U file from the device
    private ValueCallback<Uri[]> fileCb;
    private WebView web;
    private LocalServer localServer;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable sleepTask = () -> {
        finishActivity(REQ_PLAY);                       // closes the player screen
        js("window.app && app.onSleep && app.onSleep()");
    };

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        homeOpen = homeKey(getIntent());                  // 🏠 opened from a card on the TV home screen
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
        web.resumeTimers();                              // timers are shared by the whole app – never start frozen
        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(true);
        s.setAllowFileAccessFromFileURLs(true);
        s.setAllowUniversalAccessFromFileURLs(true);   // lets the app talk to any IPTV server
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setMixedContentMode(WebSettings.MIXED_CONTENT_ALWAYS_ALLOW);
        s.setUseWideViewPort(true);
        s.setLoadWithOverviewMode(true);

        web.setWebViewClient(new WebViewClient());
        web.setWebChromeClient(new WebChromeClient() {
            // 📁 5.6 · <input type="file"> → the system's file picker (phones, tablets, boxes with a file manager)
            @Override
            public boolean onShowFileChooser(WebView v, ValueCallback<Uri[]> cb, FileChooserParams p) {
                if (fileCb != null) { try { fileCb.onReceiveValue(null); } catch (Exception ignored) { } }
                Intent i = new Intent(Intent.ACTION_GET_CONTENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.setType("*/*");
                if (i.resolveActivity(getPackageManager()) == null) {          // Fire TV & many TVs: no file picker at all
                    fileCb = null;
                    web.evaluateJavascript("window.app && app.noFilePicker && app.noFilePicker()", null);
                    return false;
                }
                fileCb = cb;
                try { startActivityForResult(i, REQ_FILE); return true; }
                catch (Exception e) {
                    fileCb = null;
                    web.evaluateJavascript("window.app && app.noFilePicker && app.noFilePicker()", null);
                    return false;
                }
            }
        });
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setBackgroundColor(0xFF0E1016);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        root = new FrameLayout(this);
        root.addView(web, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
        setContentView(root);
        web.requestFocus(View.FOCUS_DOWN);
        web.loadUrl("file:///android_asset/www/index.html");

        // phone → TV over the local Wi-Fi (QR code on the Playlists screen)
        localServer = new LocalServer(this, (type, json) -> runOnUiThread(() -> js(
                (type.equals("restore") ? "window.app && app.onPhoneRestore(" : type.equals("share") ? "window.app && app.onShare && app.onShare("
                        : type.equals("pm") ? "window.app && app.pmLocal && app.pmLocal(" : "window.app && app.onPhonePlaylist(")
                        + JSONObject.quote(json) + ")")));
        localServer.start();

    }

    /** Android TV / Fire TV / TV box (not a phone or tablet) */
    static boolean isTv(android.content.Context c) {
        try {
            android.app.UiModeManager um = (android.app.UiModeManager) c.getSystemService(android.content.Context.UI_MODE_SERVICE);
            if (um != null && um.getCurrentModeType() == android.content.res.Configuration.UI_MODE_TYPE_TELEVISION) return true;
            android.content.pm.PackageManager pm = c.getPackageManager();
            return pm.hasSystemFeature("android.software.leanback") || pm.hasSystemFeature("amazon.hardware.fire_tv");
        } catch (Throwable t) {
            return false;
        }
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

    // ───── live preview: a small VLC player laid over the preview box of the web page ─────
    private FrameLayout root, pvBox;
    private LibVLC pvLib;
    private MediaPlayer pvPlayer;
    private boolean previewing = false;

    private void startPreview(String url, int x, int y, int w, int h) {
        try {
            if (pvLib == null) {
                ArrayList<String> a = new ArrayList<>();
                a.add("--network-caching=1500");
                a.add("--http-reconnect");
                a.add("--no-sub-autodetect-file");
                pvLib = new LibVLC(this, a);
                pvPlayer = new MediaPlayer(pvLib);
                pvBox = new FrameLayout(this);
                pvBox.setBackgroundColor(0xFF000000);
                pvBox.setFocusable(false);
                VLCVideoLayout layout = new VLCVideoLayout(this);
                layout.setFocusable(false);
                pvBox.addView(layout, new FrameLayout.LayoutParams(FrameLayout.LayoutParams.MATCH_PARENT, FrameLayout.LayoutParams.MATCH_PARENT));
                root.addView(pvBox, new FrameLayout.LayoutParams(Math.max(w, 2), Math.max(h, 2)));
                // TextureView (last true): drawn in the normal view order, so it really is on top of the web page
                pvPlayer.attachViews(layout, null, false, true);
                pvPlayer.setEventListener(ev -> {
                    if (ev.type == MediaPlayer.Event.EncounteredError) js("window.app && app.onPreviewError && app.onPreviewError()");
                    else if (ev.type == MediaPlayer.Event.Playing) js("window.app && app.onPreviewPlaying && app.onPreviewPlaying()");
                });
            }
            FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(Math.max(w, 2), Math.max(h, 2));
            lp.leftMargin = x;
            lp.topMargin = y;
            pvBox.setLayoutParams(lp);
            pvBox.setVisibility(View.VISIBLE);
            Media m = new Media(pvLib, Uri.parse(url));
            m.setHWDecoderEnabled(true, false);
            m.addOption(":network-caching=1500");
            m.addOption(":http-user-agent=VLC/3.0.20 LibVLC/3.0.20");
            pvPlayer.setMedia(m);
            m.release();
            pvPlayer.play();
            previewing = true;
            web.requestFocus();
        } catch (Throwable t) {
            js("window.app && app.onPreviewError && app.onPreviewError()");
        }
    }

    private void stopPreview() {
        previewing = false;
        if (pvPlayer != null) { try { pvPlayer.stop(); } catch (Throwable ignored) { } }
        if (pvBox != null) pvBox.setVisibility(View.GONE);
    }

    // ───── update: download the new APK from GitHub and open Android's installer ─────
    private volatile boolean downloading = false;

    private void downloadAndInstall(String url) {
        if (downloading) return;
        downloading = true;
        new Thread(() -> {
            File apk = new File(getCacheDir(), ApkProvider.FILE_NAME);
            try {
                HttpURLConnection c = null;
                String u = url;
                for (int hop = 0; hop < 6; hop++) {             // GitHub answers with redirects
                    c = (HttpURLConnection) new URL(u).openConnection();
                    c.setInstanceFollowRedirects(false);
                    c.setConnectTimeout(20000);
                    c.setReadTimeout(30000);
                    c.setRequestProperty("User-Agent", "FreeIPTV-Player");
                    int code = c.getResponseCode();
                    if (code >= 300 && code < 400 && c.getHeaderField("Location") != null) {
                        u = new URL(new URL(u), c.getHeaderField("Location")).toString();
                        c.disconnect();
                        continue;
                    }
                    if (code != 200) throw new Exception("HTTP " + code);
                    break;
                }
                long total = c.getContentLength(), done = 0;
                int lastPct = -1;
                try (InputStream in = c.getInputStream(); FileOutputStream out = new FileOutputStream(apk)) {
                    byte[] buf = new byte[65536];
                    int r;
                    while ((r = in.read(buf)) > 0) {
                        out.write(buf, 0, r);
                        done += r;
                        int pct = total > 0 ? (int) (done * 100 / total) : -1;
                        if (pct != lastPct && pct % 5 == 0) {
                            lastPct = pct;
                            final int p = pct;
                            runOnUiThread(() -> js("window.app && app.onUpdateProgress(" + p + ")"));
                        }
                    }
                }
                c.disconnect();
                runOnUiThread(this::openInstaller);
            } catch (Exception e) {
                final String msg = String.valueOf(e.getMessage());
                runOnUiThread(() -> js("window.app && app.onUpdateError(" + JSONObject.quote(msg) + ")"));
            } finally {
                downloading = false;
            }
        }).start();
    }

    @SuppressWarnings("deprecation")
    private void openInstaller() {
        try {
            if (Build.VERSION.SDK_INT >= 26 && !getPackageManager().canRequestPackageInstalls()) {
                // Android 8+: allow this app once to install updates, then press "Install" again
                js("window.app && app.onUpdateError('permission')");
                try {
                    startActivity(new Intent(Settings.ACTION_MANAGE_UNKNOWN_APP_SOURCES, Uri.parse("package:" + getPackageName())));
                } catch (Exception ignored) { }
                return;
            }
            Intent i = new Intent(Intent.ACTION_VIEW);
            i.setDataAndType(ApkProvider.uri(this), "application/vnd.android.package-archive");
            i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_ACTIVITY_NEW_TASK);
            startActivity(i);
            js("window.app && app.onUpdateProgress(100)");
        } catch (Exception e) {
            js("window.app && app.onUpdateError(" + JSONObject.quote(String.valueOf(e.getMessage())) + ")");
        }
    }

    @Override
    protected void onDestroy() {
        handler.removeCallbacks(sleepTask);
        try { if (pvPlayer != null) { pvPlayer.stop(); pvPlayer.detachViews(); pvPlayer.release(); } if (pvLib != null) pvLib.release(); } catch (Throwable ignored) { }
        if (localServer != null) localServer.stop();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.app ? app.onBack() : 'exit'", value -> {
            if (value == null || value.contains("exit")) fullExit();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_FILE) {
            if (fileCb != null) {
                Uri u = (resultCode == RESULT_OK && data != null) ? data.getData() : null;
                fileCb.onReceiveValue(u != null ? new Uri[]{ u } : null);
                fileCb = null;
            }
            web.requestFocus();
            return;
        }
        if (requestCode == REQ_PLAY) playerOpen = false;
        if (requestCode == REQ_PLAY && data != null) {
            String r = data.getStringExtra("result");
            if (r != null) web.evaluateJavascript("window.app && app.onNativeResult(" + JSONObject.quote(r) + ")", null);
        }
        web.requestFocus();
    }

    @Override
    protected void onPause() { super.onPause(); stopPreview(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.resumeTimers(); web.onResume(); }

    // ───── ⏹ the app really stops when you leave it (many IPTV accounts allow only ONE connection) ─────
    private boolean playerOpen = false, exiting = false, hidden = false;

    @Override
    protected void onStart() {
        super.onStart();
        web.resumeTimers();
        if (hidden) { hidden = false; web.evaluateJavascript("window.app && app.onShow && app.onShow()", null); }
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (playerOpen || exiting || isChangingConfigurations()) return;     // our own player is on top – keep going
        hidden = true;                                                        // Home button / another app: nothing runs in the background
        stopPreview();
        web.evaluateJavascript("window.app && app.onHide && app.onHide()", null);
        // no pauseTimers() here: it freezes the screen for good if Fire OS rebuilds the app (black screen, no keys)
    }

    /** Exit = everything stops: video, preview, phone server, background checks – and the app process ends */
    private void fullExit() {
        if (exiting) return;
        exiting = true;
        try { stopPreview(); } catch (Throwable ignored) { }
        try { finishActivity(REQ_PLAY); } catch (Throwable ignored) { }
        try { web.evaluateJavascript("window.app && app.onHide && app.onHide()", null); } catch (Throwable ignored) { }
        handler.postDelayed(() -> {
            try { web.stopLoading(); web.loadUrl("about:blank"); web.pauseTimers(); } catch (Throwable ignored) { }
            try { if (localServer != null) localServer.stop(); } catch (Throwable ignored) { }
            localServer = null;
            if (Build.VERSION.SDK_INT >= 21) finishAndRemoveTask(); else finish();
            handler.postDelayed(() -> { android.os.Process.killProcess(android.os.Process.myPid()); System.exit(0); }, 500);
        }, 300);
    }

    // ───── 🏠 a card on the TV home screen (favorite channel / continue watching) was chosen ─────
    private volatile String homeOpen = null;

    private static String homeKey(Intent i) {
        try {
            Uri d = i == null ? null : i.getData();
            if (d != null && "freeiptv".equals(d.getScheme())) return d.getQueryParameter("key");
        } catch (Throwable ignored) { }
        return null;
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        setIntent(intent);
        String k = homeKey(intent);
        if (k != null) js("window.app && app.openFromHome && app.openFromHome(" + org.json.JSONObject.quote(k) + ")");
    }

    /** LAN requests (find / send to other devices) – done here, not in the WebView, which may block local addresses */
    private final java.util.concurrent.ExecutorService netPool = java.util.concurrent.Executors.newFixedThreadPool(48);

    private void netRequest(String id, String method, String url, String body, int timeout) {
        int code;
        String text = "";
        try {
            HttpURLConnection c = (HttpURLConnection) new URL(url).openConnection(java.net.Proxy.NO_PROXY);
            c.setConnectTimeout(Math.max(800, Math.min(timeout, 5000)));
            c.setReadTimeout(Math.max(1500, timeout));
            c.setUseCaches(false);
            c.setRequestMethod(method);
            if (body != null && !body.isEmpty() && !"GET".equals(method)) {
                c.setDoOutput(true);
                c.setRequestProperty("Content-Type", "application/json; charset=utf-8");
                byte[] b = body.getBytes("UTF-8");
                c.setFixedLengthStreamingMode(b.length);
                try (java.io.OutputStream o = c.getOutputStream()) { o.write(b); }
            }
            code = c.getResponseCode();
            InputStream in = code >= 400 ? c.getErrorStream() : c.getInputStream();
            if (in != null) try (InputStream i = in) {
                java.io.ByteArrayOutputStream bo = new java.io.ByteArrayOutputStream();
                byte[] buf = new byte[8192];
                int r;
                while ((r = i.read(buf)) > 0 && bo.size() < 32 * 1024 * 1024) bo.write(buf, 0, r);   // backups via the relay can be a few MB
                text = bo.toString("UTF-8");
            }
            c.disconnect();
        } catch (java.net.ConnectException e) { code = -1; text = "refused"; }
        catch (java.net.SocketTimeoutException e) { code = -2; text = "timeout"; }
        catch (java.net.NoRouteToHostException e) { code = -3; text = "no route"; }
        catch (Throwable e) { code = -4; text = String.valueOf(e.getMessage()); }
        final int fc = code;
        final String ft = text;
        runOnUiThread(() -> js("window.app && app.onNet(" + JSONObject.quote(id) + "," + fc + "," + JSONObject.quote(ft) + ")"));
    }

    /** does a stream answer? opens it, reads a few bytes, closes (for the channel check) */
    private void probeRequest(String id, String url, int timeout) {
        int code;
        int got = 0;
        try {
            String u = url;
            HttpURLConnection c = null;
            for (int hop = 0; hop < 5; hop++) {
                c = (HttpURLConnection) new URL(u).openConnection(java.net.Proxy.NO_PROXY);
                c.setInstanceFollowRedirects(false);
                c.setConnectTimeout(Math.max(1000, Math.min(timeout, 8000)));
                c.setReadTimeout(Math.max(1500, timeout));
                c.setRequestProperty("User-Agent", "VLC/3.0.20 LibVLC/3.0.20");
                code = c.getResponseCode();
                String loc = c.getHeaderField("Location");
                if (code >= 300 && code < 400 && loc != null) { u = new URL(new URL(u), loc).toString(); c.disconnect(); continue; }
                break;
            }
            code = c.getResponseCode();
            if (code >= 200 && code < 300) {
                try (InputStream in = c.getInputStream()) {
                    byte[] buf = new byte[4096];
                    int r;
                    while (got < 2048 && (r = in.read(buf)) > 0) got += r;
                }
            }
            c.disconnect();
        } catch (java.net.SocketTimeoutException e) { code = -2; }
        catch (java.net.ConnectException e) { code = -1; }
        catch (Throwable e) { code = -4; }
        final int fc = code;
        final String ft = String.valueOf(got);
        runOnUiThread(() -> js("window.app && app.onNet(" + JSONObject.quote(id) + "," + fc + "," + JSONObject.quote(ft) + ")"));
    }

    /** Methods callable from JavaScript as window.AndroidApp.* */
    private class Bridge {
        /** 📅 XMLTV TV guide for M3U lists – downloaded and read in the background, answer: app.onXmltv(id, code, json) */
        @JavascriptInterface
        public void xmltv(String id, String url, String idsJson, String namesJson, double from, double to) {
            new Thread(() -> {
                int code = 200;
                String text;
                try {
                    text = XmltvLoader.load(url, new org.json.JSONArray(idsJson), new org.json.JSONArray(namesJson), (long) from, (long) to);
                } catch (Throwable t) {
                    code = -4;
                    text = String.valueOf(t.getMessage() != null ? t.getMessage() : t);
                }
                final String js = "window.app && app.onXmltv(" + org.json.JSONObject.quote(id) + "," + code + "," + org.json.JSONObject.quote(text) + ")";
                runOnUiThread(() -> js(js));
            }, "xmltv").start();
        }

        /** 🏠 the rows on the TV home screen: {"fav":[{key,name,logo,now}],"cw":[{key,name,img,pos,dur,series,sub,t}]} */
        @JavascriptInterface
        public void homeRows(String json) { HomeRows.update(MainActivity.this, json); }

        /** 🏠 the card the app was opened with (once), or "" */
        @JavascriptInterface
        public String takeHomeOpen() { String k = homeOpen; homeOpen = null; return k == null ? "" : k; }

        /** 🔊 does the TV / soundbar take Dolby untouched? (for the settings) */
        @JavascriptInterface
        public boolean hdmiDolby() { return DisplayHelper.hdmiDolby(MainActivity.this); }

        /** 🧾 for the help log: device, Android, system web view, memory */
        /** 5.3.2 · Settings → Subtitles → OpenSubtitles.com: check the user's key (and login) – "ok:<downloads left>", "key", "login", "net", "nokey" */
        @JavascriptInterface
        public String oscTest(String key, String user, String pass, String ua) {
            SubSearch.OSC_KEY = key == null ? "" : key;
            SubSearch.OSC_USER = user == null ? "" : user;
            SubSearch.OSC_PASS = pass == null ? "" : pass;
            if (ua != null && !ua.isEmpty()) SubSearch.OSC_UA = ua;
            return SubSearch.oscTest();
        }

        /** 5.3.3 · Settings → Subtitles: test a SubDL / SubSource key – "ok", "key", "net" */
        @JavascriptInterface
        public String keyTest(String site, String key) {
            if ("subdl".equals(site)) SubSearch.SDL_KEY = key == null ? "" : key; else SubSearch.SSRC_KEY = key == null ? "" : key;
            return SubSearch.keyTest(site);
        }

        /** 5.2 · places in films the player saved itself (the TV went off mid-film) – read once, then forgotten */
        @JavascriptInterface
        public String takeVodPositions() {
            try {
                android.content.SharedPreferences sp = getSharedPreferences("vod_pos", MODE_PRIVATE);
                JSONObject all = new JSONObject();
                for (java.util.Map.Entry<String, ?> e : sp.getAll().entrySet()) {
                    try { all.put(e.getKey(), new JSONObject(String.valueOf(e.getValue()))); } catch (Exception ignored) { }
                }
                sp.edit().clear().commit();
                return all.toString();
            } catch (Throwable t) { return "{}"; }
        }

        @JavascriptInterface
        public String deviceInfo() {
            StringBuilder b = new StringBuilder();
            b.append(Build.MANUFACTURER).append(' ').append(Build.MODEL).append(" · Android ").append(Build.VERSION.RELEASE).append(" (SDK ").append(Build.VERSION.SDK_INT).append(')');
            try { b.append(" · app ").append(getPackageManager().getPackageInfo(getPackageName(), 0).versionName); } catch (Throwable ignored) { }
            try {
                if (Build.VERSION.SDK_INT >= 26) {
                    android.content.pm.PackageInfo w = WebView.getCurrentWebViewPackage();
                    if (w != null) b.append(" · WebView ").append(w.packageName).append(' ').append(w.versionName);
                }
            } catch (Throwable ignored) { }
            try {
                android.app.ActivityManager am = (android.app.ActivityManager) getSystemService(ACTIVITY_SERVICE);
                android.app.ActivityManager.MemoryInfo mi = new android.app.ActivityManager.MemoryInfo();
                am.getMemoryInfo(mi);
                b.append(" · RAM free ").append(mi.availMem / 1048576).append('/').append(mi.totalMem / 1048576).append(" MB").append(mi.lowMemory ? " (LOW)" : "");
            } catch (Throwable ignored) { }
            b.append(" · TV=").append(isTv(MainActivity.this));
            return b.toString();
        }

        /** 🧾 the last lines of this app's own system log (player errors etc.) */
        @JavascriptInterface
        public String nativeLog() {
            try {
                // no --pid: an app only ever sees its own lines, and this way a crash of the last run is included
                String[] cmd = new String[]{"logcat", "-d", "-t", "600", "-v", "time"};
                java.lang.Process p = Runtime.getRuntime().exec(cmd);
                java.io.BufferedReader r = new java.io.BufferedReader(new java.io.InputStreamReader(p.getInputStream()));
                StringBuilder b = new StringBuilder();
                String l;
                while ((l = r.readLine()) != null && b.length() < 120000) {
                    if (l.contains("chromium") && l.contains("Console")) continue;   // the web page log is already in the app log
                    b.append(l).append('\n');
                }
                r.close();
                p.destroy();
                return b.toString();
            } catch (Throwable t) {
                return "";
            }
        }

        /** 🎞 opens a web address (trailers: straight in the YouTube app when there is one). false = nothing could open it */
        @JavascriptInterface
        public boolean openUrl(String url) {
            try {
                Uri u = Uri.parse(url);
                String host = u.getHost() == null ? "" : u.getHost();
                String yt = host.contains("youtube.com") ? u.getQueryParameter("v") : host.contains("youtu.be") ? u.getLastPathSegment() : null;
                if (yt != null && !yt.isEmpty()) {
                    try {
                        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("vnd.youtube:" + yt));
                        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                        startActivity(i);
                        return true;
                    } catch (Throwable ignored) { }
                }
                Intent i = new Intent(Intent.ACTION_VIEW, u);
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
                return true;
            } catch (Throwable t) {
                return false;
            }
        }

        /** "tv" (Android TV, Fire TV, boxes) or "handheld" (phone, tablet) */
        @JavascriptInterface
        public String deviceKind() { return isTv(MainActivity.this) ? "tv" : "handheld"; }

        /** 💬 start looking for subtitles while the user is still choosing (the player then finds them ready) */
        @JavascriptInterface
        public void prefetchSubs(String json) {
            try {
                JSONObject q = new JSONObject(json);
                java.util.List<String> names = new java.util.ArrayList<>();
                names.add(q.optString("query", ""));
                org.json.JSONArray al = q.optJSONArray("alts");
                if (al != null) for (int i = 0; i < al.length(); i++) names.add(al.optString(i));
                if (names.get(0).isEmpty() || q.optString("lang", "").isEmpty()) return;
                SubSearch.prefetch(names, q.optString("year", ""), q.optInt("season", 0), q.optInt("episode", 0), q.optString("lang"));
            } catch (Throwable ignored) { }
        }

        /** a short message that also shows above the player (🔔 reminders) */
        @JavascriptInterface
        public void notify(String text) {
            runOnUiThread(() -> android.widget.Toast.makeText(MainActivity.this, text, android.widget.Toast.LENGTH_LONG).show());
        }

        @JavascriptInterface
        public void probe(String id, String url, int timeout) {
            netPool.execute(() -> probeRequest(id, url, timeout));
        }

        @JavascriptInterface
        public void net(String id, String method, String url, String body, int timeout) {
            netPool.execute(() -> netRequest(id, method, url, body, timeout));
        }

        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void play(String payload) {
            runOnUiThread(() -> {
                String mode = "";
                try { mode = new JSONObject(payload).optString("player", ""); } catch (Exception ignored) { }
                // built-in VLC (default) or built-in ExoPlayer – everything is inside the app
                Class<?> target = mode.equals("exo") ? PlayerActivity.class : VlcPlayerActivity.class;
                stopPreview();                // one stream at a time (many IPTV accounts allow only 1 connection)
                Intent i = new Intent(MainActivity.this, target);
                PAYLOAD = payload;            // in memory – an Intent extra fails above ~1 MB (big channel lists)
                playerOpen = true;
                startActivityForResult(i, REQ_PLAY);
            });
        }

        /** live preview inside the box at x,y (w × h, real screen pixels) */
        @JavascriptInterface
        public void preview(String url, int x, int y, int w, int h) { runOnUiThread(() -> startPreview(url, x, y, w, h)); }

        @JavascriptInterface
        public void previewStop() { runOnUiThread(MainActivity.this::stopPreview); }

        /** hide / show the preview picture (e.g. under a dialog) – the sound keeps playing */
        @JavascriptInterface
        public void previewShow(boolean show) {
            runOnUiThread(() -> { if (pvBox != null) pvBox.setVisibility(show && previewing ? View.VISIBLE : View.INVISIBLE); });
        }

        @JavascriptInterface
        public String localServer() { return localServer != null ? localServer.info() : ""; }

        @JavascriptInterface
        public void exit() { runOnUiThread(MainActivity.this::fullExit); }

        /** 📺 the IPTV account was opened on another device: this one stops its video */
        /** 📱 4.5 · a key from the phone remote → the screen in front (app or player) gets it like a real remote key */
        @JavascriptInterface
        public void remoteKey(int code) {
            if (code == android.view.KeyEvent.KEYCODE_VOLUME_UP || code == android.view.KeyEvent.KEYCODE_VOLUME_DOWN || code == android.view.KeyEvent.KEYCODE_VOLUME_MUTE) {
                try {
                    android.media.AudioManager am = (android.media.AudioManager) getSystemService(AUDIO_SERVICE);
                    int dir = code == android.view.KeyEvent.KEYCODE_VOLUME_UP ? android.media.AudioManager.ADJUST_RAISE
                            : code == android.view.KeyEvent.KEYCODE_VOLUME_DOWN ? android.media.AudioManager.ADJUST_LOWER : android.media.AudioManager.ADJUST_TOGGLE_MUTE;
                    am.adjustStreamVolume(android.media.AudioManager.STREAM_MUSIC, dir, android.media.AudioManager.FLAG_SHOW_UI);
                } catch (Throwable ignored) { }
                return;
            }
            new Thread(() -> { try { new android.app.Instrumentation().sendKeyDownUpSync(code); } catch (Throwable ignored) { } }).start();
        }

        // ⬇ 4.5 · downloads (films / episodes on the device)
        @JavascriptInterface public String dlStart(String json) { return Downloads.start(MainActivity.this, json); }
        @JavascriptInterface public String dlList() { return Downloads.list(MainActivity.this); }
        @JavascriptInterface public void dlDelete(String key) { Downloads.delete(MainActivity.this, key); }
        @JavascriptInterface public String dlSpace() { return Downloads.space(MainActivity.this); }

        @JavascriptInterface
        public void stopPlayer() { runOnUiThread(() -> { try { stopPreview(); finishActivity(REQ_PLAY); } catch (Throwable ignored) { } }); }

        /** current backup (JSON) – the phone can download it from the backup page */
        @JavascriptInterface
        public void setBackup(String json) { if (localServer != null) localServer.setBackup(json); }
        @JavascriptInterface
        public void pmReply(String id, String text) { if (localServer != null) localServer.pmReply(id, text); }

        /** sleep timer: close the player after N minutes (0 = off) */
        @JavascriptInterface
        public void sleepTimer(int minutes) {
            runOnUiThread(() -> {
                handler.removeCallbacks(sleepTask);
                if (minutes > 0) handler.postDelayed(sleepTask, minutes * 60000L);
            });
        }

        /** download the new version and open Android's installer */
        @JavascriptInterface
        public void installUpdate(String url) { downloadAndInstall(url); }

        /** 3.2 · the processor type → the update downloads only the APK for this device (≈ a third of the size) */
        @JavascriptInterface
        public String abi() {
            try { return Build.SUPPORTED_ABIS != null && Build.SUPPORTED_ABIS.length > 0 ? Build.SUPPORTED_ABIS[0] : ""; } catch (Exception e) { return ""; }
        }

        @JavascriptInterface
        public int versionCode() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }
    }
}

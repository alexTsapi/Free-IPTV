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
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

import java.io.File;
import java.io.FileOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;

/**
 * Hosts the shared HTML/JS app (assets/www) in a WebView.
 * Video is played natively: built-in VLC (VlcPlayerActivity, default) or ExoPlayer (PlayerActivity).
 */
public class MainActivity extends Activity {
    /** Data for the player screen (channel list). Passed in memory, not through the Intent. */
    static volatile String PAYLOAD = null;
    static String payload() { return PAYLOAD; }

    private static final int REQ_PLAY = 1;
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
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        web = new WebView(this);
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
        web.setWebChromeClient(new WebChromeClient());
        web.addJavascriptInterface(new Bridge(), "AndroidApp");
        web.setBackgroundColor(0xFF0E1016);
        web.setFocusable(true);
        web.setFocusableInTouchMode(true);
        setContentView(web);
        web.requestFocus(View.FOCUS_DOWN);
        web.loadUrl("file:///android_asset/www/index.html");

        // phone → TV over the local Wi-Fi (QR code on the Playlists screen)
        localServer = new LocalServer(this, (type, json) -> runOnUiThread(() -> js(
                (type.equals("restore") ? "window.app && app.onPhoneRestore(" : "window.app && app.onPhonePlaylist(")
                        + JSONObject.quote(json) + ")")));
        localServer.start();
    }

    private void js(String code) { if (web != null) web.evaluateJavascript(code, null); }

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
        if (localServer != null) localServer.stop();
        super.onDestroy();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        web.evaluateJavascript("window.app ? app.onBack() : 'exit'", value -> {
            if (value == null || value.contains("exit")) finish();
        });
    }

    @Override
    @SuppressWarnings("deprecation")
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_PLAY && data != null) {
            String r = data.getStringExtra("result");
            if (r != null) web.evaluateJavascript("window.app && app.onNativeResult(" + JSONObject.quote(r) + ")", null);
        }
        web.requestFocus();
    }

    @Override
    protected void onPause() { super.onPause(); web.onPause(); }

    @Override
    protected void onResume() { super.onResume(); web.onResume(); }

    /** Methods callable from JavaScript as window.AndroidApp.* */
    private class Bridge {
        @JavascriptInterface
        @SuppressWarnings("deprecation")
        public void play(String payload) {
            runOnUiThread(() -> {
                String mode = "";
                try { mode = new JSONObject(payload).optString("player", ""); } catch (Exception ignored) { }
                // built-in VLC (default) or built-in ExoPlayer – everything is inside the app
                Class<?> target = mode.equals("exo") ? PlayerActivity.class : VlcPlayerActivity.class;
                Intent i = new Intent(MainActivity.this, target);
                PAYLOAD = payload;            // in memory – an Intent extra fails above ~1 MB (big channel lists)
                startActivityForResult(i, REQ_PLAY);
            });
        }

        @JavascriptInterface
        public String localServer() { return localServer != null ? localServer.info() : ""; }

        @JavascriptInterface
        public void exit() { runOnUiThread(MainActivity.this::finish); }

        /** current backup (JSON) – the phone can download it from the backup page */
        @JavascriptInterface
        public void setBackup(String json) { if (localServer != null) localServer.setBackup(json); }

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

        @JavascriptInterface
        public int versionCode() {
            try { return getPackageManager().getPackageInfo(getPackageName(), 0).versionCode; } catch (Exception e) { return 0; }
        }
    }
}

package com.freeiptv.player;

import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.os.Bundle;
import android.view.View;
import android.view.WindowManager;
import android.webkit.JavascriptInterface;
import android.webkit.WebChromeClient;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;

import org.json.JSONObject;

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
        localServer = new LocalServer(this, json -> runOnUiThread(() ->
                web.evaluateJavascript("window.app && app.onPhonePlaylist(" + JSONObject.quote(json) + ")", null)));
        localServer.start();
    }

    @Override
    protected void onDestroy() {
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
    }
}

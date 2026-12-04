package com.freeiptv.player;

import android.app.Activity;
import android.app.UiModeManager;
import android.content.Context;
import android.content.pm.PackageManager;
import android.content.res.Configuration;
import android.os.Handler;
import android.os.Looper;

import androidx.mediarouter.media.MediaRouteSelector;
import androidx.mediarouter.media.MediaRouter;

import com.google.android.gms.cast.CastMediaControlIntent;
import com.google.android.gms.cast.MediaInfo;
import com.google.android.gms.cast.MediaLoadRequestData;
import com.google.android.gms.cast.MediaMetadata;
import com.google.android.gms.cast.MediaSeekOptions;
import com.google.android.gms.cast.MediaStatus;
import com.google.android.gms.cast.framework.CastContext;
import com.google.android.gms.cast.framework.CastSession;
import com.google.android.gms.cast.framework.SessionManagerListener;
import com.google.android.gms.cast.framework.media.RemoteMediaClient;
import com.google.android.gms.common.ConnectionResult;
import com.google.android.gms.common.GoogleApiAvailability;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * 📺 Google Cast from phones / tablets: the TV (Chromecast, Google TV, LG webOS, newer Samsung) plays the stream itself,
 * the phone is the remote control. Uses Google's free standard player on the TV – no account, no key.
 *
 * Many IPTV servers do not allow other web players (no "CORS"), so when the TV cannot open a stream directly
 * it is tried again through the phone (LocalServer /cast/ – the phone passes the stream on over the home Wi-Fi).
 *
 * Everything here runs on the main thread (Google's Cast library needs that).
 * The web page gets the state through app.onCast(json) about once a second while something is connected.
 */
public class CastHelper {
    public interface Out { void js(String code); }

    private final Activity act;
    private final Out out;
    private final LocalServer server;
    private final Handler h = new Handler(Looper.getMainLooper());

    private CastContext ctx;
    private MediaRouter router;
    private MediaRouteSelector selector;
    private boolean ok = false, resumed = false, connecting = false;
    private String err = "";

    // what is playing / being tried
    private final List<String> tries = new ArrayList<>();
    private int tryIdx = 0, attemptId = 0;
    private boolean started = false;
    private JSONObject pending = null, cur = null;
    private String lastSent = "";

    public CastHelper(Activity act, LocalServer server, Out out) {
        this.act = act;
        this.server = server;
        this.out = out;
        try {
            if (isTv(act)) return;                         // a TV does not cast to another TV
            if (GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(act) != ConnectionResult.SUCCESS) return;   // e.g. Fire TV
            ctx = CastContext.getSharedInstance(act);
            selector = ctx.getMergedSelector();
            if (selector == null) selector = new MediaRouteSelector.Builder()
                    .addControlCategory(CastMediaControlIntent.categoryForCast(CastMediaControlIntent.DEFAULT_MEDIA_RECEIVER_APPLICATION_ID))
                    .build();
            router = MediaRouter.getInstance(act);
            ctx.getSessionManager().addSessionManagerListener(sessions, CastSession.class);
            ok = true;
            CastSession s = session();
            if (s != null) attachClient(s);
        } catch (Throwable t) {
            ok = false;
        }
    }

    public boolean available() { return ok; }

    private static boolean isTv(Context c) {
        try {
            UiModeManager um = (UiModeManager) c.getSystemService(Context.UI_MODE_SERVICE);
            if (um != null && um.getCurrentModeType() == Configuration.UI_MODE_TYPE_TELEVISION) return true;
            PackageManager pm = c.getPackageManager();
            return pm.hasSystemFeature("android.software.leanback") || pm.hasSystemFeature("amazon.hardware.fire_tv");
        } catch (Throwable t) {
            return false;
        }
    }

    // ───── look for TVs only while the app is on screen (saves battery) ─────
    private final MediaRouter.Callback routes = new MediaRouter.Callback() {
        @Override public void onRouteAdded(MediaRouter r, MediaRouter.RouteInfo i) { push(); }
        @Override public void onRouteRemoved(MediaRouter r, MediaRouter.RouteInfo i) { push(); }
        @Override public void onRouteChanged(MediaRouter r, MediaRouter.RouteInfo i) { push(); }
    };

    private final Runnable ticker = new Runnable() {
        @Override public void run() {
            push();
            if (resumed) h.postDelayed(this, 1000);
        }
    };

    public void onResume() {
        if (!ok) return;
        resumed = true;
        try { router.addCallback(selector, routes, MediaRouter.CALLBACK_FLAG_REQUEST_DISCOVERY); } catch (Throwable ignored) { }
        h.removeCallbacks(ticker);
        h.postDelayed(ticker, 500);
    }

    public void onPause() {
        if (!ok) return;
        resumed = false;
        h.removeCallbacks(ticker);
        try { router.removeCallback(routes); } catch (Throwable ignored) { }
    }

    private CastSession session() {
        try { return ctx.getSessionManager().getCurrentCastSession(); } catch (Throwable t) { return null; }
    }

    private RemoteMediaClient client() {
        CastSession s = session();
        return s != null && s.isConnected() ? s.getRemoteMediaClient() : null;
    }

    // ───── connect / disconnect ─────
    public void connect(String id) {
        if (!ok) return;
        try {
            for (MediaRouter.RouteInfo r : router.getRoutes()) {
                if (r.getId().equals(id)) {
                    err = "";
                    connecting = true;
                    router.selectRoute(r);
                    h.postDelayed(() -> { if (connecting && session() == null) { connecting = false; err = "connect"; push(); } }, 30000);
                    break;
                }
            }
        } catch (Throwable t) {
            connecting = false;
            err = "connect";
        }
        push();
    }

    public void disconnect() {
        if (!ok) return;
        pending = null;
        cur = null;
        connecting = false;
        attemptId++;
        try { ctx.getSessionManager().endCurrentSession(true); } catch (Throwable ignored) { }
        push();
    }

    private final SessionManagerListener<CastSession> sessions = new SessionManagerListener<CastSession>() {
        @Override public void onSessionStarting(CastSession s) { connecting = true; push(); }
        @Override public void onSessionStarted(CastSession s, String id) { connected(s); }
        @Override public void onSessionStartFailed(CastSession s, int e) { connecting = false; err = "connect"; push(); }
        @Override public void onSessionEnding(CastSession s) { }
        @Override public void onSessionEnded(CastSession s, int e) { connecting = false; cur = null; attemptId++; push(); }
        @Override public void onSessionResuming(CastSession s, String id) { connecting = true; push(); }
        @Override public void onSessionResumed(CastSession s, boolean wasSuspended) { connected(s); }
        @Override public void onSessionResumeFailed(CastSession s, int e) { connecting = false; push(); }
        @Override public void onSessionSuspended(CastSession s, int reason) { push(); }
    };

    private void connected(CastSession s) {
        connecting = false;
        err = "";
        attachClient(s);
        if (pending != null) { JSONObject p = pending; pending = null; startLoad(p); }
        push();
    }

    private RemoteMediaClient hooked = null;

    private void attachClient(CastSession s) {
        try {
            RemoteMediaClient c = s.getRemoteMediaClient();
            if (c == null || c == hooked) return;
            if (hooked != null) hooked.unregisterCallback(status);
            hooked = c;
            c.registerCallback(status);
        } catch (Throwable ignored) { }
    }

    private final RemoteMediaClient.Callback status = new RemoteMediaClient.Callback() {
        @Override public void onStatusUpdated() { checkStatus(); push(); }
    };

    // ───── play ─────
    /** {"urls":[…], "title", "key", "live", "startMs"} – the first url that works is used */
    public void load(String json) {
        if (!ok) return;
        try {
            JSONObject p = new JSONObject(json);
            err = "";
            if (client() == null) { pending = p; push(); return; }   // starts as soon as the TV is connected
            startLoad(p);
        } catch (Throwable t) {
            err = "play";
            push();
        }
    }

    private void startLoad(JSONObject p) {
        cur = p;
        tries.clear();
        JSONArray us = p.optJSONArray("urls");
        if (us != null) for (int i = 0; i < us.length(); i++) {
            String u = us.optString(i, "");
            if (u.isEmpty()) continue;
            if (!tries.contains(u)) tries.add(u);
            String px = server != null ? server.proxyUrl(u) : null;      // the same stream through the phone
            if (px != null && !tries.contains(px)) tries.add(px);
        }
        tryIdx = 0;
        attempt();
    }

    private void attempt() {
        final int my = ++attemptId;
        started = false;
        RemoteMediaClient c = client();
        if (c == null || cur == null) { push(); return; }
        if (tryIdx >= tries.size()) { err = "play"; push(); return; }
        String url = tries.get(tryIdx);
        boolean live = cur.optBoolean("live");
        String original = LocalServer.originalOf(url);
        try {
            MediaMetadata md = new MediaMetadata(MediaMetadata.MEDIA_TYPE_MOVIE);
            md.putString(MediaMetadata.KEY_TITLE, cur.optString("title", ""));
            MediaInfo info = new MediaInfo.Builder(url)
                    .setStreamType(live ? MediaInfo.STREAM_TYPE_LIVE : MediaInfo.STREAM_TYPE_BUFFERED)
                    .setContentType(contentType(original, live))
                    .setMetadata(md)
                    .build();
            MediaLoadRequestData req = new MediaLoadRequestData.Builder()
                    .setMediaInfo(info)
                    .setAutoplay(true)
                    .setCurrentTime(live ? 0 : Math.max(0, cur.optLong("startMs", 0)))
                    .build();
            c.load(req).setResultCallback(r -> {
                if (my == attemptId && !r.getStatus().isSuccess() && !started) next();
            });
        } catch (Throwable t) {
            next();
            return;
        }
        // no picture after 25 s → try the next way
        h.postDelayed(() -> { if (my == attemptId && !started) next(); }, 25000);
        push();
    }

    private void next() {
        tryIdx++;
        attempt();
    }

    private void checkStatus() {
        RemoteMediaClient c = client();
        if (c == null || cur == null || tryIdx >= tries.size()) return;
        MediaStatus ms = c.getMediaStatus();
        if (ms == null) return;
        MediaInfo mi = ms.getMediaInfo();
        if (mi == null || !tries.get(tryIdx).equals(mi.getContentId())) return;   // an older item
        int st = ms.getPlayerState();
        if (st == MediaStatus.PLAYER_STATE_PLAYING || st == MediaStatus.PLAYER_STATE_PAUSED) started = true;
        else if (st == MediaStatus.PLAYER_STATE_IDLE && ms.getIdleReason() == MediaStatus.IDLE_REASON_ERROR && !started) {
            final int my = attemptId;
            h.post(() -> { if (my == attemptId) next(); });
        }
    }

    static String contentType(String url, boolean live) {
        String u = url.toLowerCase(Locale.US);
        int q = u.indexOf('?');
        String path = q >= 0 ? u.substring(0, q) : u;
        if (path.endsWith(".m3u8") || u.contains("output=m3u8") || u.contains("/hls/")) return "application/x-mpegURL";
        if (path.endsWith(".mp4") || path.endsWith(".m4v") || path.endsWith(".mov")) return "video/mp4";
        if (path.endsWith(".mkv")) return "video/x-matroska";
        if (path.endsWith(".webm")) return "video/webm";
        if (path.endsWith(".ts")) return "video/mp2t";
        if (path.endsWith(".avi")) return "video/x-msvideo";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        return live ? "application/x-mpegURL" : "video/mp4";
    }

    // ───── remote control ─────
    public void control(String cmd, long value) {
        RemoteMediaClient c = client();
        try {
            switch (cmd) {
                case "pp": if (c != null) c.togglePlayback(); break;
                case "seek":
                    if (c != null) c.seek(new MediaSeekOptions.Builder().setPosition(Math.max(0, c.getApproximateStreamPosition() + value)).build());
                    break;
                case "seekTo": if (c != null) c.seek(new MediaSeekOptions.Builder().setPosition(Math.max(0, value)).build()); break;
                case "stop": cur = null; attemptId++; if (c != null) c.stop(); break;
                case "vol": {
                    CastSession s = session();
                    if (s != null) s.setVolume(Math.max(0, Math.min(1, s.getVolume() + value / 100.0)));
                    break;
                }
                default: break;
            }
        } catch (Throwable ignored) { }
        push();
    }

    // ───── state for the web page ─────
    private void push() {
        if (!ok) return;
        try {
            JSONObject o = new JSONObject();
            o.put("avail", true);
            JSONArray devs = new JSONArray();
            try {
                for (MediaRouter.RouteInfo r : router.getRoutes()) {
                    if (r.isDefault() || !r.isEnabled() || !r.matchesSelector(selector)) continue;
                    JSONObject d = new JSONObject();
                    d.put("id", r.getId());
                    d.put("name", r.getName());
                    if (r.getDescription() != null) d.put("desc", r.getDescription());
                    devs.put(d);
                }
            } catch (Throwable ignored) { }
            o.put("devices", devs);
            CastSession s = session();
            boolean on = s != null && s.isConnected();
            o.put("state", on ? "connected" : connecting ? "connecting" : "none");
            if (on) {
                try { o.put("device", s.getCastDevice() != null ? s.getCastDevice().getFriendlyName() : ""); } catch (Throwable ignored) { }
                try { o.put("vol", Math.round(s.getVolume() * 100)); } catch (Throwable ignored) { }
                RemoteMediaClient c = s.getRemoteMediaClient();
                if (cur != null) {
                    o.put("title", cur.optString("title", ""));
                    o.put("key", cur.optString("key", ""));
                    o.put("live", cur.optBoolean("live"));
                }
                String ps = "idle";
                if (c != null) {
                    int st = c.getPlayerState();
                    ps = st == MediaStatus.PLAYER_STATE_PLAYING ? "playing" : st == MediaStatus.PLAYER_STATE_PAUSED ? "paused"
                            : st == MediaStatus.PLAYER_STATE_BUFFERING || st == MediaStatus.PLAYER_STATE_LOADING ? "buffering" : "idle";
                    if (st == MediaStatus.PLAYER_STATE_IDLE && c.getIdleReason() == MediaStatus.IDLE_REASON_FINISHED) ps = "ended";
                    o.put("pos", c.getApproximateStreamPosition());
                    o.put("dur", c.getStreamDuration());
                }
                if (cur != null && !started && tryIdx < tries.size()) ps = "loading";
                o.put("ps", ps);
                o.put("via", cur != null && tryIdx < tries.size() && LocalServer.isProxy(tries.get(tryIdx)) ? "phone" : "tv");
            }
            if (pending != null) o.put("pending", true);
            if (!err.isEmpty()) o.put("err", err);
            String j = o.toString();
            if (j.equals(lastSent) && !on) return;
            lastSent = j;
            out.js("window.app && app.onCast && app.onCast(" + JSONObject.quote(j) + ")");
        } catch (Throwable ignored) { }
    }

    public void release() {
        onPause();
        try { if (ctx != null) ctx.getSessionManager().removeSessionManagerListener(sessions, CastSession.class); } catch (Throwable ignored) { }
        try { if (hooked != null) hooked.unregisterCallback(status); } catch (Throwable ignored) { }
    }
}

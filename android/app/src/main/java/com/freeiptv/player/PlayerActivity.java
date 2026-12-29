package com.freeiptv.player;

import android.app.Activity;
import android.content.Intent;
import android.graphics.Color;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.util.TypedValue;
import android.view.Gravity;
import android.view.KeyEvent;
import android.view.View;
import android.view.WindowManager;
import android.widget.FrameLayout;
import android.widget.TextView;

import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.media3.common.C;
import androidx.media3.common.Format;
import androidx.media3.common.MediaItem;
import androidx.media3.common.MediaMetadata;
import androidx.media3.common.MimeTypes;
import androidx.media3.common.PlaybackException;
import androidx.media3.common.Player;
import androidx.media3.common.util.UnstableApi;
import androidx.media3.datasource.DefaultDataSource;
import androidx.media3.datasource.DefaultHttpDataSource;
import androidx.media3.exoplayer.DefaultRenderersFactory;
import androidx.media3.exoplayer.ExoPlayer;
import androidx.media3.exoplayer.source.DefaultMediaSourceFactory;
import androidx.media3.extractor.DefaultExtractorsFactory;
import androidx.media3.extractor.ts.DefaultTsPayloadReaderFactory;
import androidx.media3.ui.PlayerView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

/**
 * Native full-screen player (ExoPlayer / Media3), tuned for IPTV.
 * Live: the whole channel list is a playlist → ▲▼, CH± and the ⏮⏭ buttons change channel.
 * If a live stream fails, it is retried and then tried in the other format (.ts ⇄ .m3u8) automatically.
 * Movies / episodes: seek bar, audio & subtitle selection (⚙ button), position is returned to the app.
 */
@UnstableApi
public class PlayerActivity extends Activity {
    private ExoPlayer player;
    private PlayerView view;
    private TextView overlay;
    private boolean afr = true;
    private boolean live;
    private final List<String> keys = new ArrayList<>();
    private final List<String> titles = new ArrayList<>();
    private final List<String> urls = new ArrayList<>();
    private final Set<Integer> switched = new HashSet<>();
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Runnable hideOverlay = () -> overlay.setVisibility(View.GONE);
    private boolean finished = false;
    private int retries = 0;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON | WindowManager.LayoutParams.FLAG_FULLSCREEN);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.BLACK);
        view = new PlayerView(this);
        view.setKeepScreenOn(true);
        view.setShowSubtitleButton(true);
        view.setControllerShowTimeoutMs(3000);
        view.setShowBuffering(PlayerView.SHOW_BUFFERING_ALWAYS);
        root.addView(view, new FrameLayout.LayoutParams(-1, -1));

        overlay = new TextView(this);
        overlay.setTextColor(Color.WHITE);
        overlay.setTextSize(TypedValue.COMPLEX_UNIT_SP, 22);
        overlay.setBackgroundColor(0xAA000000);
        overlay.setPadding(36, 20, 36, 20);
        overlay.setVisibility(View.GONE);
        FrameLayout.LayoutParams lp = new FrameLayout.LayoutParams(-2, -2, Gravity.TOP | Gravity.START);
        lp.setMargins(48, 48, 48, 48);
        root.addView(overlay, lp);
        setContentView(root);
        hideSystemUi();

        List<MediaItem> items = new ArrayList<>();
        int index = 0;
        long start = 0;
        try {
            JSONObject p = new JSONObject(getIntent().getStringExtra("payload") != null ? getIntent().getStringExtra("payload") : MainActivity.payload());
            live = p.optBoolean("live");
            index = p.optInt("index", 0);
            start = p.optLong("startMs", 0);
            afr = !"off".equals(p.optString("afr", "on"));
            JSONArray arr = p.getJSONArray("items");
            for (int i = 0; i < arr.length(); i++) {
                JSONObject it = arr.getJSONObject(i);
                String url = it.getString("url");
                String title = it.optString("title");
                keys.add(it.optString("key"));
                titles.add(title);
                urls.add(url);
                items.add(buildItem(url, title));
            }
        } catch (Exception e) {
            finish();
            return;
        }

        DefaultHttpDataSource.Factory http = new DefaultHttpDataSource.Factory()
                .setUserAgent("VLC/3.0.20 LibVLC/3.0.20")
                .setAllowCrossProtocolRedirects(true)
                .setConnectTimeoutMs(15000)
                .setReadTimeoutMs(20000);
        // IPTV TS streams often start without an IDR frame and have odd access units → allow / detect them
        DefaultExtractorsFactory extractors = new DefaultExtractorsFactory()
                .setTsExtractorFlags(DefaultTsPayloadReaderFactory.FLAG_ALLOW_NON_IDR_KEYFRAMES
                        | DefaultTsPayloadReaderFactory.FLAG_DETECT_ACCESS_UNITS)
                .setConstantBitrateSeekingEnabled(true);
        DefaultRenderersFactory renderers = new DefaultRenderersFactory(this)
                .setEnableDecoderFallback(true);     // use another decoder if the hardware one refuses the stream
        player = new ExoPlayer.Builder(this, renderers)
                .setMediaSourceFactory(new DefaultMediaSourceFactory(new DefaultDataSource.Factory(this, http), extractors))
                .build();
        view.setPlayer(player);
        if (live) {
            view.setShowFastForwardButton(false);
            view.setShowRewindButton(false);
        }
        player.addListener(new Player.Listener() {
            @Override
            public void onMediaItemTransition(@Nullable MediaItem mediaItem, int reason) {
                retries = 0;
                showTitle();
            }

            @Override
            public void onPlayerError(@NonNull PlaybackException error) {
                handleError(error);
            }

            @Override
            public void onPlaybackStateChanged(int state) {
                if (state == Player.STATE_READY) {
                    retries = 0;
                    // 🎞 the TV follows the frame rate of the video
                    Format f = player.getVideoFormat();
                    if (afr && f != null && f.frameRate > 0) DisplayHelper.matchFrameRate(PlayerActivity.this, f.frameRate);
                }
                if (state == Player.STATE_ENDED && !live) {
                    // 🔁 5.7.1 · «the end» long before the real end = the provider cut the connection: go on from the same place
                    long d = player.getDuration(), pp = player.getCurrentPosition();
                    if (d != C.TIME_UNSET && d > 0 && pp < d - 90000 && vodReopen < 3) {
                        vodReopen++;
                        player.seekTo(Math.max(0, pp - 2000));
                        player.prepare();
                        player.play();
                        return;
                    }
                    finishWithResult();
                }
            }
        });
        player.setMediaItems(items, Math.max(0, Math.min(index, items.size() - 1)), start > 0 ? start : C.TIME_UNSET);
        player.prepare();
        player.setPlayWhenReady(true);
        showTitle();
    }

    private static MediaItem buildItem(String url, String title) {
        MediaItem.Builder b = new MediaItem.Builder()
                .setUri(url)
                .setMediaMetadata(new MediaMetadata.Builder().setTitle(title).build());
        if (url.toLowerCase().contains(".m3u8")) b.setMimeType(MimeTypes.APPLICATION_M3U8);
        return b.build();
    }

    /** live: retry twice, then switch .ts ⇄ .m3u8 once; otherwise show the error */
    private void handleError(PlaybackException error) {
        if (player == null) return;
        int i = player.getCurrentMediaItemIndex();
        if (live && retries < 2) {
            retries++;
            handler.postDelayed(() -> { if (player != null) { player.prepare(); player.play(); } }, 1500);
            return;
        }
        if (i >= 0 && i < urls.size() && !switched.contains(i)) {
            String u = urls.get(i), alt = null;
            String low = u.toLowerCase();
            if (low.matches(".*\\.ts(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.ts(\\?|$)", ".m3u8$1");
            else if (low.matches(".*\\.m3u8(\\?.*)?$")) alt = u.replaceFirst("(?i)\\.m3u8(\\?|$)", ".ts$1");
            if (alt != null) {
                switched.add(i);
                retries = 0;
                urls.set(i, alt);
                player.replaceMediaItem(i, buildItem(alt, titles.get(i)));
                player.seekToDefaultPosition(i);
                player.prepare();
                player.play();
                return;
            }
        }
        showMessage("⚠ This stream could not be played\n(" + error.getErrorCodeName() + ")\n\n"
                + "Tip: Settings → Player → VLC", 10000);
    }

    private void hideSystemUi() {
        getWindow().getDecorView().setSystemUiVisibility(
                View.SYSTEM_UI_FLAG_FULLSCREEN | View.SYSTEM_UI_FLAG_HIDE_NAVIGATION
                        | View.SYSTEM_UI_FLAG_IMMERSIVE_STICKY | View.SYSTEM_UI_FLAG_LAYOUT_STABLE);
    }

    private void showTitle() {
        if (player == null) return;
        int i = player.getCurrentMediaItemIndex();
        if (i < 0 || i >= titles.size()) return;
        showMessage(live ? (i + 1) + ".  " + titles.get(i) : titles.get(i), 3500);
    }

    private void showMessage(String text, int ms) {
        overlay.setText(text);
        overlay.setVisibility(View.VISIBLE);
        handler.removeCallbacks(hideOverlay);
        handler.postDelayed(hideOverlay, ms);
    }

    @Override
    public boolean dispatchKeyEvent(KeyEvent e) {
        if (e.getAction() == KeyEvent.ACTION_DOWN && player != null && live && !view.isControllerFullyVisible()) {
            switch (e.getKeyCode()) {
                case KeyEvent.KEYCODE_DPAD_UP:
                case KeyEvent.KEYCODE_CHANNEL_DOWN:
                    zap(-1);
                    return true;
                case KeyEvent.KEYCODE_DPAD_DOWN:
                case KeyEvent.KEYCODE_CHANNEL_UP:
                    zap(1);
                    return true;
                default:
                    break;
            }
        }
        return super.dispatchKeyEvent(e);
    }

    private void zap(int d) {
        int n = player.getMediaItemCount();
        if (n <= 1) return;
        int i = (player.getCurrentMediaItemIndex() + d + n) % n;
        retries = 0;
        player.seekToDefaultPosition(i);
        player.prepare();
        player.play();
    }

    private int vodReopen = 0;                           // 🔁 5.7.1

    private void finishWithResult() {
        if (finished) return;
        finished = true;
        try {
            JSONObject r = new JSONObject();
            int i = player != null ? player.getCurrentMediaItemIndex() : 0;
            long dur = player != null ? player.getDuration() : C.TIME_UNSET;
            r.put("live", live);
            r.put("index", i);
            r.put("key", i >= 0 && i < keys.size() ? keys.get(i) : "");
            r.put("pos", player != null ? player.getCurrentPosition() : 0);
            r.put("dur", dur == C.TIME_UNSET ? -1 : dur);
            Intent data = new Intent();
            data.putExtra("result", r.toString());
            setResult(RESULT_OK, data);
        } catch (Exception ignored) {
        }
        finish();
    }

    @Override
    @SuppressWarnings("deprecation")
    public void onBackPressed() {
        if (view.isControllerFullyVisible()) view.hideController();
        else finishWithResult();
    }

    @Override
    protected void onStop() {
        super.onStop();
        if (!finished) finishWithResult();
        handler.removeCallbacksAndMessages(null);
        if (player != null) { player.release(); player = null; }
    }

    @Override
    public void onWindowFocusChanged(boolean hasFocus) {
        super.onWindowFocusChanged(hasFocus);
        if (hasFocus) hideSystemUi();
    }
}

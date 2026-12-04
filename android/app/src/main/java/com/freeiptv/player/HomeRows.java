package com.freeiptv.player;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import androidx.recommendation.app.ContentRecommendation;
import android.content.ContentResolver;
import android.content.ContentUris;
import android.content.ContentValues;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.media.tv.TvContract;
import android.net.Uri;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.InputStream;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.Proxy;
import java.net.URL;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * 🏠 Rows on the TV's own home screen, without opening the app:
 *  • Android TV / Google TV: a "⭐ Free IPTV" channel row with the favorite channels + films / episodes in "Continue watching" (Watch Next)
 *  • Fire TV: the same as cards in "Recommended by your apps"
 * A card opens the app straight on that channel / film (freeiptv://open?key=…).
 */
public final class HomeRows {
    private HomeRows() { }

    private static final ExecutorService ONE = Executors.newSingleThreadExecutor();
    private static String last = "";

    public static void update(Context ctx, String json) {
        final Context c = ctx.getApplicationContext();
        ONE.execute(() -> {
            if (json.equals(last)) return;
            last = json;
            try {
                JSONObject o = new JSONObject(json);
                if (isFireTv(c)) fireTv(c, o);
                else if (Build.VERSION.SDK_INT >= 26 && c.getPackageManager().hasSystemFeature(PackageManager.FEATURE_LEANBACK)) {
                    favoritesRow(c, o.optJSONArray("fav"), o.optString("rowName", "Free IPTV"));
                    watchNext(c, o.optJSONArray("cw"));
                }
            } catch (Throwable ignored) { }
        });
    }

    static boolean isFireTv(Context c) {
        return c.getPackageManager().hasSystemFeature("amazon.hardware.fire_tv") || "Amazon".equalsIgnoreCase(Build.MANUFACTURER);
    }

    static Intent openIntent(Context c, String key) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.setData(Uri.parse("freeiptv://open?key=" + Uri.encode(key)));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return i;
    }

    // ───── Android TV: our own channel row with the favorites ─────
    private static void favoritesRow(Context c, JSONArray fav, String name) throws Exception {
        if (Build.VERSION.SDK_INT < 26) return;
        ContentResolver cr = c.getContentResolver();
        SharedPreferences sp = c.getSharedPreferences("home_rows", Context.MODE_PRIVATE);
        long ch = sp.getLong("channel", -1);
        if (ch >= 0) {                                         // still there? (the user can remove it)
            try (Cursor q = cr.query(TvContract.buildChannelUri(ch), new String[]{TvContract.Channels._ID}, null, null, null)) {
                if (q == null || !q.moveToFirst()) ch = -1;
            } catch (Throwable t) { ch = -1; }
        }
        if (fav == null || fav.length() == 0) {
            if (ch >= 0) { try { cr.delete(TvContract.buildChannelUri(ch), null, null); } catch (Throwable ignored) { } sp.edit().remove("channel").apply(); }
            return;
        }
        if (ch < 0) {
            ContentValues v = new ContentValues();
            v.put(TvContract.Channels.COLUMN_TYPE, TvContract.Channels.TYPE_PREVIEW);
            v.put(TvContract.Channels.COLUMN_DISPLAY_NAME, name);
            v.put(TvContract.Channels.COLUMN_APP_LINK_INTENT_URI, c.getPackageManager().getLeanbackLaunchIntentForPackage(c.getPackageName()) != null
                    ? c.getPackageManager().getLeanbackLaunchIntentForPackage(c.getPackageName()).toUri(Intent.URI_INTENT_SCHEME)
                    : new Intent(c, MainActivity.class).toUri(Intent.URI_INTENT_SCHEME));
            Uri u = cr.insert(TvContract.Channels.CONTENT_URI, v);
            if (u == null) return;
            ch = ContentUris.parseId(u);
            sp.edit().putLong("channel", ch).apply();
            try (OutputStream os = cr.openOutputStream(TvContract.buildChannelLogoUri(ch))) {     // the app icon beside the row
                Bitmap b = BitmapFactory.decodeResource(c.getResources(), R.mipmap.ic_launcher);
                if (os != null && b != null) b.compress(Bitmap.CompressFormat.PNG, 100, os);
            } catch (Throwable ignored) { }
            try { TvContract.requestChannelBrowsable(c, ch); } catch (Throwable ignored) { }
        }
        // the programs of the row: simply all new
        try (Cursor q = cr.query(TvContract.buildPreviewProgramsUriForChannel(ch), new String[]{TvContract.PreviewPrograms._ID}, null, null, null)) {
            while (q != null && q.moveToNext()) cr.delete(TvContract.buildPreviewProgramUri(q.getLong(0)), null, null);
        } catch (Throwable ignored) { }
        for (int i = 0; i < fav.length() && i < 25; i++) {
            JSONObject f = fav.getJSONObject(i);
            ContentValues v = new ContentValues();
            v.put(TvContract.PreviewPrograms.COLUMN_CHANNEL_ID, ch);
            v.put(TvContract.PreviewPrograms.COLUMN_TYPE, TvContract.PreviewPrograms.TYPE_CHANNEL);
            v.put(TvContract.PreviewPrograms.COLUMN_TITLE, f.optString("name"));
            if (!f.optString("now").isEmpty()) v.put(TvContract.PreviewPrograms.COLUMN_SHORT_DESCRIPTION, f.optString("now"));
            String logo = f.optString("logo");
            if (!logo.isEmpty()) v.put(TvContract.PreviewPrograms.COLUMN_POSTER_ART_URI, logo);
            v.put(TvContract.PreviewPrograms.COLUMN_POSTER_ART_ASPECT_RATIO, TvContract.PreviewPrograms.ASPECT_RATIO_16_9);
            v.put(TvContract.PreviewPrograms.COLUMN_LIVE, 1);
            v.put(TvContract.PreviewPrograms.COLUMN_WEIGHT, 1000 - i);
            v.put(TvContract.PreviewPrograms.COLUMN_INTERNAL_PROVIDER_ID, f.optString("key"));
            v.put(TvContract.PreviewPrograms.COLUMN_INTENT_URI, openIntent(c, f.optString("key")).toUri(Intent.URI_INTENT_SCHEME));
            cr.insert(TvContract.PreviewPrograms.CONTENT_URI, v);
        }
    }

    // ───── Android TV / Google TV: "Continue watching" ─────
    private static void watchNext(Context c, JSONArray cw) {
        if (Build.VERSION.SDK_INT < 26) return;
        ContentResolver cr = c.getContentResolver();
        try (Cursor q = cr.query(TvContract.WatchNextPrograms.CONTENT_URI, new String[]{TvContract.WatchNextPrograms._ID}, null, null, null)) {
            while (q != null && q.moveToNext()) cr.delete(TvContract.buildWatchNextProgramUri(q.getLong(0)), null, null);
        } catch (Throwable ignored) { }
        if (cw == null) return;
        long now = System.currentTimeMillis();
        for (int i = 0; i < cw.length() && i < 12; i++) {
            try {
                JSONObject f = cw.getJSONObject(i);
                ContentValues v = new ContentValues();
                boolean ep = f.optBoolean("series");
                v.put(TvContract.WatchNextPrograms.COLUMN_TYPE, ep ? TvContract.WatchNextPrograms.TYPE_TV_EPISODE : TvContract.WatchNextPrograms.TYPE_MOVIE);
                v.put(TvContract.WatchNextPrograms.COLUMN_WATCH_NEXT_TYPE, TvContract.WatchNextPrograms.WATCH_NEXT_TYPE_CONTINUE);
                v.put(TvContract.WatchNextPrograms.COLUMN_LAST_ENGAGEMENT_TIME_UTC_MILLIS, f.optLong("t", now - i * 60000L));
                v.put(TvContract.WatchNextPrograms.COLUMN_TITLE, f.optString("name"));
                if (!f.optString("sub").isEmpty()) v.put(TvContract.WatchNextPrograms.COLUMN_EPISODE_TITLE, f.optString("sub"));
                String img = f.optString("img");
                if (!img.isEmpty()) v.put(TvContract.WatchNextPrograms.COLUMN_POSTER_ART_URI, img);
                v.put(TvContract.WatchNextPrograms.COLUMN_POSTER_ART_ASPECT_RATIO, TvContract.WatchNextPrograms.ASPECT_RATIO_2_3);
                if (f.optLong("dur") > 0) {
                    v.put(TvContract.WatchNextPrograms.COLUMN_DURATION_MILLIS, (int) Math.min(Integer.MAX_VALUE, f.optLong("dur")));
                    v.put(TvContract.WatchNextPrograms.COLUMN_LAST_PLAYBACK_POSITION_MILLIS, (int) Math.min(Integer.MAX_VALUE, f.optLong("pos")));
                }
                v.put(TvContract.WatchNextPrograms.COLUMN_INTERNAL_PROVIDER_ID, f.optString("key"));
                v.put(TvContract.WatchNextPrograms.COLUMN_INTENT_URI, openIntent(c, f.optString("key")).toUri(Intent.URI_INTENT_SCHEME));
                cr.insert(TvContract.WatchNextPrograms.CONTENT_URI, v);
            } catch (Throwable ignored) { }
        }
    }

    // ───── Fire TV: cards in "Recommended by your apps" ─────
    private static final String FIRE_CH = "freeiptv_home";

    private static void fireTv(Context c, JSONObject o) throws Exception {
        if (Build.VERSION.SDK_INT < 23) return;
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm == null) return;
        if (Build.VERSION.SDK_INT >= 26) nm.createNotificationChannel(new NotificationChannel(FIRE_CH, "Free IPTV", NotificationManager.IMPORTANCE_LOW));
        for (int id = 7100; id < 7120; id++) nm.cancel(id);
        JSONArray all = new JSONArray();
        JSONArray cw = o.optJSONArray("cw"), fav = o.optJSONArray("fav");
        for (int i = 0; cw != null && i < cw.length() && all.length() < 6; i++) all.put(cw.getJSONObject(i));
        for (int i = 0; fav != null && i < fav.length() && all.length() < 12; i++) all.put(fav.getJSONObject(i));
        for (int i = 0; i < all.length(); i++) {
            try {
                JSONObject f = all.getJSONObject(i);
                String img = f.optString("img", f.optString("logo"));
                Bitmap bmp = img.isEmpty() ? null : download(img);
                if (bmp == null) bmp = BitmapFactory.decodeResource(c.getResources(), R.drawable.banner);
                ContentRecommendation.Builder b = new ContentRecommendation.Builder()
                        .setIdTag("fiptv" + i)
                        .setTitle(f.optString("name"))
                        .setText(f.optString("now", f.optString("sub", "Free IPTV")))
                        .setContentImage(bmp)
                        .setBadgeIcon(R.mipmap.ic_launcher)
                        .setContentIntentData(ContentRecommendation.INTENT_TYPE_ACTIVITY, openIntent(c, f.optString("key")), 7100 + i, null);
                if (f.optLong("dur") > 0) b.setProgress((int) (f.optLong("dur") / 1000), (int) (f.optLong("pos") / 1000));
                Notification n = b.build().getNotificationObject(c);
                if (Build.VERSION.SDK_INT >= 26) n = Notification.Builder.recoverBuilder(c, n).setChannelId(FIRE_CH).build();
                n.extras.putString("com.amazon.extra.DISPLAY_NAME", "Free IPTV Player");
                n.extras.putInt("com.amazon.extra.RANK", i);
                if (f.has("pos")) n.extras.putLong("com.amazon.extra.LAST_WATCHED_DATETIME", f.optLong("t", System.currentTimeMillis()));
                nm.notify(7100 + i, n);
            } catch (Throwable ignored) { }
        }
    }

    private static Bitmap download(String url) {
        HttpURLConnection h = null;
        try {
            h = (HttpURLConnection) new URL(url).openConnection(Proxy.NO_PROXY);
            h.setConnectTimeout(8000);
            h.setReadTimeout(10000);
            h.setInstanceFollowRedirects(true);
            try (InputStream in = h.getInputStream()) {
                Bitmap b = BitmapFactory.decodeStream(in);
                if (b == null) return null;
                int w = b.getWidth(), hh = b.getHeight(), max = 480;
                if (w > max || hh > max) { float s = (float) max / Math.max(w, hh); b = Bitmap.createScaledBitmap(b, Math.round(w * s), Math.round(hh * s), true); }
                return b;
            }
        } catch (Throwable t) {
            return null;
        } finally {
            if (h != null) h.disconnect();
        }
    }
}

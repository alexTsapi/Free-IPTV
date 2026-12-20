package com.freeiptv.player;

import android.app.DownloadManager;
import android.content.Context;
import android.content.SharedPreferences;
import android.database.Cursor;
import android.net.Uri;
import android.os.Environment;
import android.os.StatFs;

import org.json.JSONArray;
import org.json.JSONObject;

import java.io.File;

/**
 * ⬇ 4.5 · films and episodes saved on the device, to watch without internet.
 * The system DownloadManager does the work (it goes on in the background, continues after a lost
 * connection and shows its progress in the notifications). Files go to the app's own folder –
 * no storage permission needed, and they disappear when the app is uninstalled.
 */
final class Downloads {
    private Downloads() { }

    private static SharedPreferences prefs(Context c) { return c.getSharedPreferences("downloads", Context.MODE_PRIVATE); }
    private static DownloadManager dm(Context c) { return (DownloadManager) c.getSystemService(Context.DOWNLOAD_SERVICE); }

    private static String safeName(String s) {
        String n = s.replaceAll("[^A-Za-z0-9._-]+", "_");
        return n.length() > 80 ? n.substring(0, 80) : n;
    }

    /** {key, url, title, ext, ua, img, ck} → "" or an error text */
    static String start(Context c, String json) {
        try {
            JSONObject o = new JSONObject(json);
            String key = o.getString("key"), url = o.getString("url");
            if (prefs(c).contains(key)) return "";                       // already there / running
            String ext = o.optString("ext", "mp4").replaceAll("[^A-Za-z0-9]", "");
            if (ext.isEmpty() || ext.length() > 5) ext = "mp4";
            String name = safeName(o.optString("title", "video")) + "_" + Integer.toHexString(key.hashCode()) + "." + ext;
            DownloadManager.Request r = new DownloadManager.Request(Uri.parse(url));
            r.setTitle(o.optString("title", "Theatro"));
            r.setDescription("Theatro");
            r.setNotificationVisibility(DownloadManager.Request.VISIBILITY_VISIBLE_NOTIFY_COMPLETED);
            r.setDestinationInExternalFilesDir(c, Environment.DIRECTORY_MOVIES, name);
            r.setAllowedOverMetered(true);
            r.setAllowedOverRoaming(false);
            String ua = o.optString("ua", "");
            r.addRequestHeader("User-Agent", ua.isEmpty() ? "VLC/3.0.20 LibVLC/3.0.20" : ua);
            long id = dm(c).enqueue(r);
            JSONObject meta = new JSONObject();
            meta.put("id", id); meta.put("title", o.optString("title", "")); meta.put("img", o.optString("img", ""));
            meta.put("ck", o.optString("ck", "")); meta.put("at", System.currentTimeMillis());
            prefs(c).edit().putString(key, meta.toString()).apply();
            return "";
        } catch (Throwable t) {
            return String.valueOf(t.getMessage());
        }
    }

    /** [{key, title, img, ck, st: run|wait|pause|done|fail, done, total, file}] */
    static String list(Context c) {
        JSONArray out = new JSONArray();
        try {
            for (java.util.Map.Entry<String, ?> e : prefs(c).getAll().entrySet()) {
                JSONObject meta = new JSONObject(String.valueOf(e.getValue()));
                JSONObject x = new JSONObject();
                x.put("key", e.getKey()); x.put("title", meta.optString("title")); x.put("img", meta.optString("img")); x.put("ck", meta.optString("ck"));
                x.put("at", meta.optLong("at"));
                String st = "fail"; long done = 0, total = -1; String file = "";
                Cursor cur = null;
                try {
                    cur = dm(c).query(new DownloadManager.Query().setFilterById(meta.getLong("id")));
                    if (cur != null && cur.moveToFirst()) {
                        int s = cur.getInt(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_STATUS));
                        done = cur.getLong(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_BYTES_DOWNLOADED_SO_FAR));
                        total = cur.getLong(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_TOTAL_SIZE_BYTES));
                        String lu = cur.getString(cur.getColumnIndexOrThrow(DownloadManager.COLUMN_LOCAL_URI));
                        if (lu != null) file = lu;
                        st = s == DownloadManager.STATUS_SUCCESSFUL ? "done" : s == DownloadManager.STATUS_RUNNING ? "run"
                                : s == DownloadManager.STATUS_PENDING ? "wait" : s == DownloadManager.STATUS_PAUSED ? "pause" : "fail";
                    }
                } finally { if (cur != null) cur.close(); }
                if ("done".equals(st) && file.startsWith("file:") && !new File(Uri.parse(file).getPath()).exists()) st = "fail";
                x.put("st", st); x.put("done", done); x.put("total", total); x.put("file", file);
                out.put(x);
            }
        } catch (Throwable ignored) { }
        return out.toString();
    }

    /** cancel / delete (the file goes too) */
    static void delete(Context c, String key) {
        try {
            String m = prefs(c).getString(key, null);
            if (m != null) dm(c).remove(new JSONObject(m).getLong("id"));
        } catch (Throwable ignored) { }
        prefs(c).edit().remove(key).apply();
    }

    /** {"free": bytes left, "total": size of the storage} */
    static String space(Context c) {
        try {
            File d = c.getExternalFilesDir(Environment.DIRECTORY_MOVIES);
            if (d == null) d = c.getFilesDir();
            StatFs s = new StatFs(d.getPath());
            return "{\"free\":" + s.getAvailableBytes() + ",\"total\":" + s.getTotalBytes() + "}";
        } catch (Throwable t) { return "{\"free\":-1,\"total\":-1}"; }
    }
}

package com.freeiptv.player;

import android.content.Context;

import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.Locale;

/**
 * Tiny web server inside the app (local Wi-Fi only).
 * The phone scans the QR code → opens http://TV-IP:8099/?k=KEY → sends the playlist straight to the TV.
 *   /backup?k=KEY      → backup page: download a backup file to the phone, or send one back (restore)
 * No internet service, no account. Only phones that know the 4-digit key shown on the TV can use it.
 */
public class LocalServer {
    /** type = "playlist" or "restore" */
    public interface Listener { void onMessage(String type, String json); }

    private static final int MAX_BODY = 40 * 1024 * 1024;   // a backup with big custom lists can be a few MB
    private volatile String backupJson = null;
    /** The app puts the current backup here when the Backup screen is open. */
    public void setBackup(String json) { backupJson = json; }

    private final Context ctx;
    private final Listener listener;
    private final String key;
    /** 📱 organise from the phone: long random part of the QR address (the 4 digits are too short for changes) */
    private final String pmToken = Long.toHexString(new SecureRandom().nextLong() & Long.MAX_VALUE) + Long.toHexString(new SecureRandom().nextLong() & Long.MAX_VALUE);
    private final java.util.concurrent.ConcurrentHashMap<String, java.util.concurrent.ArrayBlockingQueue<String>> pmWait = new java.util.concurrent.ConcurrentHashMap<>();
    private final java.util.concurrent.atomic.AtomicLong pmSeq = new java.util.concurrent.atomic.AtomicLong();
    /** the app's answer to one message from the phone page */
    public void pmReply(String id, String text) {
        java.util.concurrent.ArrayBlockingQueue<String> q = pmWait.get(id);
        if (q != null) q.offer(text == null ? "{}" : text);
    }
    private ServerSocket server;
    private int port = -1;
    private volatile boolean running;

    public LocalServer(Context ctx, Listener listener) {
        this.ctx = ctx.getApplicationContext();
        this.listener = listener;
        this.key = String.format(Locale.US, "%04d", new SecureRandom().nextInt(10000));
    }

    public void start() {
        running = true;
        Thread t = new Thread(() -> {
            for (int p = 8099; p < 8110 && server == null; p++) {
                try { server = new ServerSocket(p); port = p; } catch (Exception ignored) { }
            }
            if (server == null) return;
            while (running) {
                try {
                    Socket s = server.accept();
                    new Thread(() -> handle(s)).start();
                } catch (Exception e) {
                    if (!running) break;
                }
            }
        }, "local-server");
        t.setDaemon(true);
        t.start();
    }

    public void stop() {
        running = false;
        try { if (server != null) server.close(); } catch (Exception ignored) { }
    }

    /** {"url":"http://192.168.1.20:8099","key":"1234"} or "" when there is no local network. */
    public String info() {
        String ip = localIp();
        if (ip == null || port < 0) return "";
        return "{\"url\":\"http://" + ip + ":" + port + "\",\"key\":\"" + key + "\",\"pm\":\"" + pmToken + "\"}";
    }

    private static String localIp() {
        try {
            String fallback = null;
            for (NetworkInterface ni : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!ni.isUp() || ni.isLoopback()) continue;
                for (InetAddress a : Collections.list(ni.getInetAddresses())) {
                    if (!(a instanceof Inet4Address) || a.isLoopbackAddress()) continue;
                    if (!a.isSiteLocalAddress()) continue;
                    String name = ni.getName().toLowerCase(Locale.US);
                    if (name.startsWith("wlan") || name.startsWith("eth")) return a.getHostAddress();
                    if (fallback == null) fallback = a.getHostAddress();
                }
            }
            return fallback;
        } catch (Exception e) {
            return null;
        }
    }

    private void handle(Socket s) {
        try {
            s.setSoTimeout(15000);
            InputStream in = s.getInputStream();
            // read headers
            ByteArrayOutputStream head = new ByteArrayOutputStream();
            int b, state = 0;
            while ((b = in.read()) != -1) {
                head.write(b);
                state = (b == '\r' || b == '\n') ? state + 1 : 0;
                if (state == 4 || head.size() > 16384) break;
            }
            String headers = head.toString("UTF-8");
            String[] lines = headers.split("\r\n");
            String[] req = lines.length > 0 ? lines[0].split(" ") : new String[0];
            if (req.length < 2) { s.close(); return; }
            String method = req[0], path = req[1];
            int len = 0;
            for (String l : lines) {
                if (l.toLowerCase(Locale.US).startsWith("content-length:")) {
                    try { len = Integer.parseInt(l.substring(15).trim()); } catch (Exception ignored) { }
                }
            }
            byte[] body = new byte[Math.max(0, Math.min(len, MAX_BODY))];
            int off = 0;
            while (off < body.length) {
                int r = in.read(body, off, body.length - off);
                if (r < 0) break;
                off += r;
            }

            OutputStream out = s.getOutputStream();
            byte[] wrongKey = "{\"error\":\"Wrong code – check the 4 digits on the TV.\"}".getBytes(StandardCharsets.UTF_8);
            if (method.equals("OPTIONS")) {                       // browsers ask first before a cross-device POST
                send(out, 204, "text/plain", new byte[0]);
            } else if (method.equals("GET") && path.startsWith("/api/hello")) {
                // another device of the same app on the Wi-Fi looks for receivers
                String name = (android.os.Build.MANUFACTURER + " " + android.os.Build.MODEL).trim();
                send(out, 200, "application/json", ("{\"app\":\"FreeIPTV\",\"name\":" + org.json.JSONObject.quote(name) + "}").getBytes(StandardCharsets.UTF_8));
            } else if (method.equals("POST") && path.startsWith("/api/share")) {
                // playlists sent from another device: the TV shows a question, nothing changes without "Accept"
                listener.onMessage("share", new String(body, 0, off, StandardCharsets.UTF_8));
                send(out, 200, "application/json", "{\"ok\":true}".getBytes(StandardCharsets.UTF_8));
            } else if (method.equals("GET") && (path.equals("/") || path.startsWith("/?"))) {
                send(out, 200, "text/html; charset=utf-8", readAsset("www/phone.html"));
            } else if (method.equals("GET") && (path.equals("/manage") || path.startsWith("/manage?"))) {
                send(out, 200, "text/html; charset=utf-8", readAsset("www/manage.html"));
            } else if (method.equals("POST") && path.startsWith("/api/pm")) {
                // 📱 organise from the phone: hand the message to the app and wait for its answer
                if (!pmToken.equals(query(path, "t"))) { send(out, 403, "application/json", "{\"type\":\"denied\"}".getBytes(StandardCharsets.UTF_8)); s.close(); return; }
                String id = "p" + pmSeq.incrementAndGet();
                java.util.concurrent.ArrayBlockingQueue<String> q = new java.util.concurrent.ArrayBlockingQueue<>(1);
                pmWait.put(id, q);
                try {
                    org.json.JSONObject env = new org.json.JSONObject();
                    env.put("id", id);
                    env.put("msg", new String(body, 0, off, StandardCharsets.UTF_8));
                    listener.onMessage("pm", env.toString());
                    String ans = q.poll(45, java.util.concurrent.TimeUnit.SECONDS);
                    if (ans == null) send(out, 504, "application/json", "{\"type\":\"none\"}".getBytes(StandardCharsets.UTF_8));
                    else send(out, 200, "application/json; charset=utf-8", ans.getBytes(StandardCharsets.UTF_8));
                } finally { pmWait.remove(id); }
            } else if (method.equals("GET") && (path.equals("/backup") || path.startsWith("/backup?"))) {
                send(out, 200, "text/html; charset=utf-8", readAsset("www/backup.html"));
            } else if (method.equals("GET") && path.startsWith("/api/backup")) {
                String bk = backupJson;
                if (!key.equals(query(path, "k"))) send(out, 403, "application/json", wrongKey);
                else if (bk == null) send(out, 404, "application/json", "{\"error\":\"Open Settings → Backup on the TV first.\"}".getBytes(StandardCharsets.UTF_8));
                else {
                    String name = "FreeIPTV-backup-" + new java.text.SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new java.util.Date()) + ".json";
                    sendFile(out, bk.getBytes(StandardCharsets.UTF_8), name);
                }
            } else if (method.equals("POST") && (path.startsWith("/api/push") || path.startsWith("/api/restore"))) {
                String json = new String(body, 0, off, StandardCharsets.UTF_8);
                org.json.JSONObject o = new org.json.JSONObject(json);
                if (!key.equals(o.optString("k"))) {
                    send(out, 403, "application/json", wrongKey);
                } else {
                    o.remove("k");
                    listener.onMessage(path.startsWith("/api/push") ? "playlist" : "restore", o.toString());
                    send(out, 200, "application/json", "{\"ok\":true}".getBytes(StandardCharsets.UTF_8));
                }
            } else {
                send(out, 404, "text/plain", "Not found".getBytes(StandardCharsets.UTF_8));
            }
            s.close();
        } catch (Exception e) {
            try { s.close(); } catch (Exception ignored) { }
        }
    }

    private byte[] readAsset(String name) throws Exception {
        try (InputStream is = ctx.getAssets().open(name)) {
            ByteArrayOutputStream bo = new ByteArrayOutputStream();
            byte[] buf = new byte[8192];
            int r;
            while ((r = is.read(buf)) > 0) bo.write(buf, 0, r);
            return bo.toByteArray();
        }
    }

    private static String query(String path, String name) {
        int q = path.indexOf('?');
        if (q < 0) return "";
        for (String kv : path.substring(q + 1).split("&")) {
            int e = kv.indexOf('=');
            if (e > 0 && kv.substring(0, e).equals(name)) return kv.substring(e + 1);
        }
        return "";
    }

    private static void sendFile(OutputStream out, byte[] data, String fileName) throws Exception {
        String h = "HTTP/1.1 200 OK\r\nContent-Type: application/json; charset=utf-8\r\nContent-Length: " + data.length
                + "\r\nContent-Disposition: attachment; filename=\"" + fileName + "\"\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.flush();
    }

    private static void send(OutputStream out, int code, String type, byte[] data) throws Exception {
        String status = code == 200 ? "OK" : code == 204 ? "No Content" : code == 403 ? "Forbidden" : code == 504 ? "Gateway Timeout" : "Not Found";
        String h = "HTTP/1.1 " + code + " " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + data.length
                + "\r\nAccess-Control-Allow-Origin: *\r\nAccess-Control-Allow-Methods: GET, POST, OPTIONS"
                + "\r\nAccess-Control-Allow-Headers: Content-Type, Range, *\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.flush();
    }
}

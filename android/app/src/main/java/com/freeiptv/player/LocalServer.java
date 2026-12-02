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
 * No internet service, no account. Only phones that know the 4-digit key shown on the TV can send.
 */
public class LocalServer {
    public interface Listener { void onPlaylist(String json); }

    private final Context ctx;
    private final Listener listener;
    private final String key;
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
        return "{\"url\":\"http://" + ip + ":" + port + "\",\"key\":\"" + key + "\"}";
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
            byte[] body = new byte[Math.max(0, Math.min(len, 65536))];
            int off = 0;
            while (off < body.length) {
                int r = in.read(body, off, body.length - off);
                if (r < 0) break;
                off += r;
            }

            OutputStream out = s.getOutputStream();
            if (method.equals("GET") && (path.equals("/") || path.startsWith("/?"))) {
                send(out, 200, "text/html; charset=utf-8", readAsset("www/phone.html"));
            } else if (method.equals("POST") && path.startsWith("/api/push")) {
                String json = new String(body, 0, off, StandardCharsets.UTF_8);
                org.json.JSONObject o = new org.json.JSONObject(json);
                if (!key.equals(o.optString("k"))) {
                    send(out, 403, "application/json", "{\"error\":\"Wrong code – check the 4 digits on the TV.\"}".getBytes(StandardCharsets.UTF_8));
                } else {
                    o.remove("k");
                    listener.onPlaylist(o.toString());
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

    private static void send(OutputStream out, int code, String type, byte[] data) throws Exception {
        String status = code == 200 ? "OK" : code == 403 ? "Forbidden" : "Not Found";
        String h = "HTTP/1.1 " + code + " " + status + "\r\nContent-Type: " + type + "\r\nContent-Length: " + data.length
                + "\r\nCache-Control: no-store\r\nConnection: close\r\n\r\n";
        out.write(h.getBytes(StandardCharsets.UTF_8));
        out.write(data);
        out.flush();
    }
}

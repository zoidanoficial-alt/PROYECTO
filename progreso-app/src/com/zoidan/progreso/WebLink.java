package com.zoidan.progreso;

import java.io.BufferedInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.net.Inet4Address;
import java.net.InetAddress;
import java.net.InetSocketAddress;
import java.net.NetworkInterface;
import java.net.ServerSocket;
import java.net.Socket;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.SecureRandom;
import java.util.Collections;
import java.util.HashMap;
import java.util.Map;
import java.util.Set;
import java.util.concurrent.ConcurrentHashMap;
import java.util.concurrent.CountDownLatch;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.SynchronousQueue;
import java.util.concurrent.ThreadPoolExecutor;
import java.util.concurrent.TimeUnit;
import java.util.concurrent.atomic.AtomicLong;

/**
 * 59.0 · FIERRO en tu computadora por Wi-Fi (como WhatsApp Web).
 * Servidor HTTP mínimo que solo existe mientras el usuario lo enciende. Sirve la misma página de la app y pasa
 * las peticiones de datos al WebView, que es quien los guarda. No usa nada de Android: se prueba en la JVM.
 *
 * Seguridad: escucha en la red local; sin el código de 6 dígitos solo se ve la pantalla para escribirlo. Tras 5
 * errores el código cambia. La sesión es un token aleatorio en una cookie HttpOnly y SameSite=Strict. Se revisa el
 * encabezado Host (rebinding) y se exige uno propio en los POST (otra página no puede mandarlos). Va sin cifrar
 * (HTTP): la app avisa que no se use en redes públicas.
 */
public class WebLink {
    /** Lo que pone el teléfono: los archivos de la página y dónde correr JS. */
    public interface Host { InputStream open(String path) throws IOException; void js(String code); }

    static final int MAX_BODY = 60 * 1024 * 1024, MAX_HEAD = 32 * 1024, FAILS = 5;
    static final long RPC_MS = 12000, WAIT_MS = 20000;
    private static final class Rpc { final String body; volatile String out; final CountDownLatch done = new CountDownLatch(1); Rpc(String b) { body = b; } }
    private static final class Req { String method, path, query = "", body = ""; final Map<String, String> h = new HashMap<>(); }

    private final Host host;
    private final String forceIp;
    private final SecureRandom rnd = new SecureRandom();
    private final Map<String, Rpc> calls = new ConcurrentHashMap<>();
    private final Set<String> tokens = Collections.newSetFromMap(new ConcurrentHashMap<String, Boolean>());
    private final AtomicLong ids = new AtomicLong();
    private final Object revLock = new Object();
    private long rev = 0;
    private int fails = 0;
    private volatile ServerSocket server;
    private volatile String ip, code, agent = "";
    private volatile long seen = 0;
    private ExecutorService pool;

    public WebLink(Host host, String forceIp) { this.host = host; this.forceIp = forceIp; }

    public synchronized String start() {
        if (server != null) return info();
        String a = forceIp != null ? forceIp : lanIp();
        if (a == null) return "{\"on\":false,\"err\":\"wifi\"}";
        ServerSocket s = null;
        for (int p : new int[] { 8420, 8421, 8422, 0 }) {
            try { ServerSocket t = new ServerSocket(); t.setReuseAddress(true); t.bind(new InetSocketAddress(InetAddress.getByName(a), p), 50); s = t; break; } catch (IOException ignored) { }
        }
        if (s == null) return "{\"on\":false,\"err\":\"puerto\"}";
        ip = a; code = newCode(); fails = 0; tokens.clear(); seen = 0; agent = "";
        pool = new ThreadPoolExecutor(2, 32, 20, TimeUnit.SECONDS, new SynchronousQueue<Runnable>());
        server = s;
        final ServerSocket me = s; final ExecutorService pl = pool;
        Thread t = new Thread(new Runnable() { @Override public void run() {
            while (!me.isClosed()) {
                final Socket c;
                try { c = me.accept(); } catch (IOException e) { break; }
                try { pl.execute(new Runnable() { @Override public void run() { serve(c); } }); } catch (RuntimeException e) { quiet(c); }
            }
        } }, "fierro-web");
        t.setDaemon(true); t.start();
        return info();
    }

    public synchronized void stop() {
        ServerSocket s = server; server = null; tokens.clear(); code = null;
        if (s != null) try { s.close(); } catch (IOException ignored) { }
        if (pool != null) { pool.shutdownNow(); pool = null; }
        for (Rpc r : calls.values()) r.done.countDown();
        calls.clear();
        synchronized (revLock) { revLock.notifyAll(); }
    }

    /** seen: segundos desde la última señal de una computadora con sesión (-1 = nunca). */
    public String info() {
        ServerSocket s = server; if (s == null) return "{\"on\":false}";
        return "{\"on\":true,\"ip\":\"" + ip + "\",\"port\":" + s.getLocalPort() + ",\"code\":\"" + code + "\",\"pcs\":" + tokens.size()
                + ",\"seen\":" + (seen == 0 ? -1 : (System.currentTimeMillis() - seen) / 1000) + ",\"agent\":\"" + agent + "\"}";
    }
    public String take(String id) { Rpc r = calls.get(id); return r == null ? "" : r.body; }
    public void reply(String id, String json) { Rpc r = calls.get(id); if (r != null) { r.out = json; r.done.countDown(); } }
    /** Los datos del teléfono cambiaron: avisa a la computadora que espera. */
    public void setRev(long v) { synchronized (revLock) { rev = v; revLock.notifyAll(); } }

    private String newCode() { return String.format("%06d", rnd.nextInt(1000000)); }
    private String newToken() { byte[] b = new byte[24]; rnd.nextBytes(b); StringBuilder s = new StringBuilder(); for (byte x : b) s.append(String.format("%02x", x)); return s.toString(); }

    /** Dirección en la red local: primero Wi-Fi, luego el internet compartido del teléfono, luego cable. */
    static String lanIp() {
        String best = null; int bs = 0;
        try {
            for (NetworkInterface n : Collections.list(NetworkInterface.getNetworkInterfaces())) {
                if (!n.isUp() || n.isLoopback() || n.isPointToPoint()) continue;
                String nm = n.getName().toLowerCase();
                if (nm.startsWith("rmnet") || nm.startsWith("ccmni") || nm.startsWith("tun") || nm.startsWith("dummy")) continue;   // datos móviles y VPN
                int sc = nm.startsWith("wlan") ? 4 : nm.contains("ap") || nm.startsWith("swlan") ? 3 : nm.startsWith("eth") ? 2 : 1;
                for (InetAddress a : Collections.list(n.getInetAddresses())) if (a instanceof Inet4Address && a.isSiteLocalAddress() && sc > bs) { best = a.getHostAddress(); bs = sc; }
            }
        } catch (Exception ignored) { }
        return best;
    }

    private static void quiet(Socket c) { try { c.close(); } catch (IOException ignored) { } }

    private void serve(Socket c) {
        try {
            c.setSoTimeout(15000); c.setTcpNoDelay(true);
            Req q = read(new BufferedInputStream(c.getInputStream())); OutputStream o = c.getOutputStream();
            if (q == null) { send(o, 400, "text/plain", "", null, false); return; }
            handle(q, o);
        } catch (Exception ignored) {
        } finally { quiet(c); }
    }

    private static Req read(BufferedInputStream in) throws IOException {
        ByteArrayOutputStream b = new ByteArrayOutputStream(); int n, m = 0;
        while ((n = in.read()) >= 0) {
            if (b.size() == 0 && (n < 'A' || n > 'Z')) return null;   // el navegador probó con https: se contesta ya, y vuelve a http
            b.write(n); m = n == (m % 2 == 0 ? '\r' : '\n') ? m + 1 : n == '\r' ? 1 : 0;
            if (m == 4) break; if (b.size() > MAX_HEAD) return null;
        }
        if (m != 4) return null;
        String[] L = new String(b.toByteArray(), StandardCharsets.ISO_8859_1).split("\r\n"); String[] f = L[0].split(" "); if (f.length != 3) return null;
        Req q = new Req(); q.method = f[0]; int i = f[1].indexOf('?'); q.path = i < 0 ? f[1] : f[1].substring(0, i); if (i >= 0) q.query = f[1].substring(i + 1);
        for (int k = 1; k < L.length; k++) { int d = L[k].indexOf(':'); if (d > 0) q.h.put(L[k].substring(0, d).trim().toLowerCase(), L[k].substring(d + 1).trim()); }
        String cl = q.h.get("content-length");
        if (cl != null) {
            int len; try { len = Integer.parseInt(cl); } catch (NumberFormatException e) { return null; } if (len < 0 || len > MAX_BODY) return null;
            ByteArrayOutputStream bo = new ByteArrayOutputStream(Math.min(len, 1 << 20)); byte[] buf = new byte[65536]; int r;
            while (bo.size() < len && (r = in.read(buf, 0, Math.min(buf.length, len - bo.size()))) > 0) bo.write(buf, 0, r);
            if (bo.size() < len) return null; q.body = new String(bo.toByteArray(), StandardCharsets.UTF_8);
        }
        return q;
    }

    private boolean authed(Req q) {
        String c = q.h.get("cookie"); if (c == null) return false;
        for (String p : c.split(";")) { String t = p.trim(); if (t.startsWith("fierro=") && tokens.contains(t.substring(7))) return true; }
        return false;
    }

    private void handle(Req q, OutputStream o) throws IOException {
        ServerSocket s = server; if (s == null) return;
        if (!(ip + ":" + s.getLocalPort()).equals(q.h.get("host"))) { send(o, 403, "text/plain", "", null, false); return; }
        boolean in = authed(q), post = "POST".equals(q.method);
        if (post && !"1".equals(q.h.get("x-fierro"))) { send(o, 403, "text/plain", "", null, false); return; }
        if (!post && !"GET".equals(q.method)) { send(o, 405, "text/plain", "", null, false); return; }
        if (post && q.path.equals("/api/login")) { login(q, o); return; }
        if (!in) {
            if (q.path.equals("/")) { file(o, "enlace.html"); return; }
            send(o, 401, "application/json", "{\"err\":\"login\"}", null, false); return;
        }
        seen = System.currentTimeMillis();
        if (post && q.path.equals("/api/rpc")) { rpc(q, o); return; }
        if (post && q.path.equals("/api/logout")) {
            for (String p : q.h.get("cookie").split(";")) if (p.trim().startsWith("fierro=")) tokens.remove(p.trim().substring(7));
            send(o, 200, "application/json", "{}", "fierro=; Max-Age=0; Path=/", false); host.js("window.wlSeen && wlSeen()"); return;
        }
        if (post) { send(o, 404, "text/plain", "", null, false); return; }
        if (q.path.equals("/api/wait")) {
            long v = -1; try { if (q.query.startsWith("v=")) v = Long.parseLong(q.query.substring(2)); } catch (NumberFormatException ignored) { }
            long end = System.currentTimeMillis() + WAIT_MS, now;
            synchronized (revLock) { while (rev == v && server == s && (now = System.currentTimeMillis()) < end) try { revLock.wait(end - now); } catch (InterruptedException e) { return; } now = rev; }
            seen = System.currentTimeMillis(); send(o, 200, "application/json", "{\"rev\":" + now + "}", null, false); return;
        }
        file(o, q.path.equals("/") ? "index.html" : java.net.URLDecoder.decode(q.path.substring(1), "UTF-8"));
    }

    private synchronized void login(Req q, OutputStream o) throws IOException {
        String c = code, b = q.body.replaceAll("\\D", ""); if (c == null) return;
        if (!MessageDigest.isEqual(c.getBytes(StandardCharsets.UTF_8), b.getBytes(StandardCharsets.UTF_8))) {
            boolean fresh = ++fails >= FAILS; if (fresh) { fails = 0; code = newCode(); host.js("window.wlSeen && wlSeen('code')"); }
            send(o, 401, "application/json", "{\"fresh\":" + fresh + "}", null, false); return;
        }
        fails = 0; code = newCode();   // cada código sirve una vez
        String t = newToken(); tokens.add(t); seen = System.currentTimeMillis();
        String u = String.valueOf(q.h.get("user-agent"));
        agent = (u.contains("Edg/") ? "Edge" : u.contains("Firefox/") ? "Firefox" : u.contains("Chrome/") ? "Chrome" : u.contains("Safari/") ? "Safari" : "Navegador")
                + (u.contains("Windows") ? " en Windows" : u.contains("iPad") ? " en iPad" : u.contains("Mac OS") ? " en Mac" : u.contains("Android") ? " en Android" : u.contains("Linux") ? " en Linux" : "");
        send(o, 200, "application/json", "{\"ok\":true}", "fierro=" + t + "; HttpOnly; SameSite=Strict; Path=/", false);
        host.js("window.wlSeen && wlSeen('in')");
    }

    private void rpc(Req q, OutputStream o) throws IOException {
        String id = "r" + ids.incrementAndGet(); Rpc r = new Rpc(q.body); calls.put(id, r);
        try {
            host.js("window.wlCall && wlCall('" + id + "')");
            r.done.await(RPC_MS, TimeUnit.MILLISECONDS);
        } catch (InterruptedException e) { return; } finally { calls.remove(id); }
        if (r.out == null) send(o, 503, "application/json", "{\"err\":\"phone\"}", null, false);
        else send(o, 200, "application/json", r.out, null, false);
    }

    private static String mime(String p) {
        String e = p.substring(p.lastIndexOf('.') + 1);
        switch (e) {
            case "html": return "text/html; charset=utf-8"; case "css": return "text/css; charset=utf-8"; case "js": case "mjs": return "text/javascript; charset=utf-8";
            case "json": return "application/json; charset=utf-8"; case "jpg": return "image/jpeg"; case "png": return "image/png"; case "svg": return "image/svg+xml"; case "webp": return "image/webp";
            case "woff2": return "font/woff2"; case "mp3": return "audio/mpeg"; case "wasm": return "application/wasm"; default: return "application/octet-stream";
        }
    }

    private void file(OutputStream o, String p) throws IOException {
        if (p.contains("..") || p.contains("\\") || p.startsWith("/")) { send(o, 404, "text/plain", "", null, false); return; }
        byte[] b;
        try (InputStream in = host.open(p)) { ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n; while ((n = in.read(buf)) > 0) bo.write(buf, 0, n); b = bo.toByteArray(); }
        catch (IOException e) { send(o, 404, "text/plain", "", null, false); return; }
        if (p.equals("index.html")) b = new String(b, StandardCharsets.UTF_8).replace("<script src=\"icons.js\"></script>", "<script src=\"enlace-web.js\"></script>\n<script src=\"icons.js\"></script>").getBytes(StandardCharsets.UTF_8);
        raw(o, 200, mime(p), b, null, p.startsWith("img/") || p.startsWith("vendor/") || p.endsWith(".woff2"));
    }

    private static void send(OutputStream o, int st, String type, String body, String cookie, boolean cache) throws IOException { raw(o, st, type, body.getBytes(StandardCharsets.UTF_8), cookie, cache); }
    private static void raw(OutputStream o, int st, String type, byte[] b, String cookie, boolean cache) throws IOException {
        String h = "HTTP/1.1 " + st + (st == 200 ? " OK" : " Error") + "\r\nContent-Type: " + type + "\r\nContent-Length: " + b.length + "\r\nConnection: close\r\nCache-Control: " + (cache ? "private, max-age=86400" : "no-store")
                + "\r\nX-Content-Type-Options: nosniff\r\nX-Frame-Options: DENY\r\nReferrer-Policy: no-referrer" + (cookie == null ? "" : "\r\nSet-Cookie: " + cookie) + "\r\n\r\n";
        o.write(h.getBytes(StandardCharsets.ISO_8859_1)); o.write(b); o.flush();
    }
}

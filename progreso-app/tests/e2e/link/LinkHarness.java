import com.sun.net.httpserver.*;
import com.zoidan.progreso.WebLink;
import java.io.*; import java.net.*; import java.nio.charset.StandardCharsets; import java.nio.file.*; import java.util.concurrent.*;
/** Prueba del enlace: corre el WebLink de verdad y hace de puente nativo para una página que juega de teléfono. Uso: LinkHarness www puertoControl */
public class LinkHarness {
    public static void main(String[] a) throws Exception {
        final Path www = Paths.get(a[0]); final BlockingQueue<String> js = new LinkedBlockingQueue<>();
        final WebLink w = new WebLink(new WebLink.Host() {
            @Override public InputStream open(String p) throws IOException { return Files.newInputStream(www.resolve(p)); }
            @Override public void js(String c) { js.add(c); }
            String st; @Override public String load() { return st; } @Override public void save(String s) { st = s; } @Override public void busy() { } }, "127.0.0.1");
        HttpServer s = HttpServer.create(new InetSocketAddress("127.0.0.1", Integer.parseInt(a[1])), 0); s.setExecutor(Executors.newCachedThreadPool());
        s.createContext("/", x -> {
            String p = x.getRequestURI().getPath(), q = x.getRequestURI().getQuery(), b = new String(x.getRequestBody().readAllBytes(), StandardCharsets.UTF_8), r = "";
            try {
                switch (p) { case "/start": r = w.start(); break; case "/stop": w.stop(); break; case "/pair": r = w.pair("1".equals(q)); break; case "/forget": w.forget(); break; case "/info": r = w.info(); break; case "/take": r = w.take(q); break; case "/reply": w.reply(q, b); break; case "/rev": w.setRev(Long.parseLong(q)); break;
                    case "/js": String c = js.poll(5, TimeUnit.SECONDS); r = c == null ? "" : c; break; }
            } catch (Exception e) { r = "ERR " + e; }
            byte[] o = r.getBytes(StandardCharsets.UTF_8); x.getResponseHeaders().add("Access-Control-Allow-Origin", "*"); x.sendResponseHeaders(200, o.length == 0 ? -1 : o.length); if (o.length > 0) x.getResponseBody().write(o); x.close();
        });
        s.start(); System.out.println("LISTO");
    }
}

package com.zoidan.progreso;

import android.Manifest;
import android.app.Activity;
import android.app.AlarmManager;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ClipboardManager;
import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.provider.OpenableColumns;
import org.json.JSONObject;
import java.io.ByteArrayOutputStream;
import android.media.AudioAttributes;
import android.media.AudioDeviceInfo;
import android.media.AudioFocusRequest;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.graphics.Color;
import android.util.Base64;
import android.view.View;
import android.os.Environment;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.provider.MediaStore;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import android.webkit.GeolocationPermissions;
import java.util.Locale;
import android.webkit.JavascriptInterface;
import android.webkit.PermissionRequest;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.view.WindowManager;
import android.widget.Toast;

import java.io.File;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/**
 * Contenedor nativo de la app web en assets/www.
 *
 * Los assets se sirven bajo https://progreso.local/ (en vez de file://) para que
 * la página tenga un origen estable y localStorage/IndexedDB funcionen sin trucos.
 */
public class MainActivity extends Activity {

    private static final String HOST = "progreso.local";
    private static final String START_URL = "https://" + HOST + "/index.html";
    private static final int REQ_FILE = 1;
    private static final int REQ_CAMERA = 2;

    private WebView web;
    private ValueCallback<Uri[]> fileCallback;
    private PermissionRequest pendingPermission;
    /** La app está a la vista: el aviso de descanso lo da el cronómetro de la página. */
    static volatile boolean visible;
    private static final int REQ_NOTIF = 3;
    private static final int REQ_LOCATION = 4;
    /** Petición de ubicación del WebView (GPS de las carreras) en espera del permiso de Android. */
    private GeolocationPermissions.Callback pendingGeo;
    private String pendingGeoOrigin;
    /** Voz para las carreras guiadas. */
    private TextToSpeech tts;
    private AudioFocusRequest fxFocus;
    private int fxOldVol = -1, fxSetVol = -1;
    private boolean ttsReady;
    private static final int REQ_BT = 5;
    private static final int REQ_HC = 6;
    private static final int REQ_BK = 7;   // 46.6: archivo de respaldo en la nube del usuario
    /** 28.0 · Reloj: pulso por Bluetooth y Health Connect (se crean al usarlos). */
    private HrLink hr;
    private HcLink hc;
    private boolean btScanAfterPermission;
    /** Pestaña a abrir cuando se entra tocando un recordatorio. */
    private volatile String launchTab;

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        web = new WebView(this);
        setContentView(web);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setDatabaseEnabled(true);
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(true);
        s.setMediaPlaybackRequiresUserGesture(false);
        s.setGeolocationEnabled(true);
        // Open Food Facts pide identificar la app en cada consulta (solo nombre, sin datos del usuario).
        s.setUserAgentString(s.getUserAgentString() + " FIERRO-Android");
        // 46.7: respeta la letra grande del sistema, pero con tope (115 %) para que el diseño no se rompa.
        s.setTextZoom(Math.max(85, Math.min(115, Math.round(getResources().getConfiguration().fontScale * 100))));

        tts = new TextToSpeech(this, new TextToSpeech.OnInitListener() {
            @Override
            public void onInit(int status) {
                if (status != TextToSpeech.SUCCESS) return;
                int r = tts.setLanguage(new Locale("es", "MX"));
                if (r == TextToSpeech.LANG_MISSING_DATA || r == TextToSpeech.LANG_NOT_SUPPORTED) r = tts.setLanguage(new Locale("es"));
                ttsReady = r != TextToSpeech.LANG_MISSING_DATA && r != TextToSpeech.LANG_NOT_SUPPORTED;
            }
        });

        web.setWebViewClient(new AssetClient());
        web.setWebChromeClient(new ChromeClient());
        web.addJavascriptInterface(new Bridge(), "AndroidBridge");

        launchTab = getIntent() != null ? getIntent().getStringExtra("tab") : null;
        // Android abre esta pantalla desde Health Connect para mostrar cómo usamos los datos de salud.
        if (getIntent() != null && ("android.intent.action.VIEW_PERMISSION_USAGE".equals(getIntent().getAction())
                || "androidx.health.ACTION_SHOW_PERMISSIONS_RATIONALE".equals(getIntent().getAction()))) launchTab = "hcprivacy";
        WatchService.listener = new WatchService.Listener() {
            @Override public void onCmd(final String c, final long at) {
                js("window.onWatchCmd && window.onWatchCmd(" + org.json.JSONObject.quote(c) + "," + at + ")");
            }
        };
        if (savedInstanceState != null) {
            web.restoreState(savedInstanceState);
        } else {
            web.loadUrl(START_URL);
        }
    }

    @Override
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        String tab = intent != null ? intent.getStringExtra("tab") : null;
        if (tab != null && tab.matches("[a-z]+")) {
            web.evaluateJavascript("window.onNotifOpen && window.onNotifOpen('" + tab + "')", null);
        }
    }

    @Override
    protected void onResume() {
        super.onResume();
        visible = true;
        if (hc != null) hc.refresh(false);
        NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
        if (nm != null) nm.cancel(RestReceiver.NOTIFICATION_ID);
    }

    @Override
    protected void onPause() {
        visible = false;
        fxRelease();
        super.onPause();
    }

    /** 56.0 · Con audífonos no se toca el volumen: va directo al oído. */
    private static boolean fxHeadphones(AudioManager am) {
        for (AudioDeviceInfo d : am.getDevices(AudioManager.GET_DEVICES_OUTPUTS)) {
            int t = d.getType();
            if (t == AudioDeviceInfo.TYPE_WIRED_HEADSET || t == AudioDeviceInfo.TYPE_WIRED_HEADPHONES || t == AudioDeviceInfo.TYPE_BLUETOOTH_A2DP
                    || t == AudioDeviceInfo.TYPE_USB_HEADSET || t == 23 /* aparato auditivo */ || t == 26 /* audífonos BLE */) return true;
        }
        return false;
    }

    /** Regresa el volumen y la música de otras apps a como estaban. Si moviste el volumen mientras sonaba, se respeta. */
    private synchronized void fxRelease() {
        try {
            AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
            if (am == null) return;
            if (fxOldVol >= 0 && am.getStreamVolume(AudioManager.STREAM_MUSIC) == fxSetVol) am.setStreamVolume(AudioManager.STREAM_MUSIC, fxOldVol, 0);
            fxOldVol = -1;
            if (fxFocus != null) { am.abandonAudioFocusRequest(fxFocus); fxFocus = null; }
        } catch (Exception ignored) {
        }
    }

    private PendingIntent restIntent(String title, String text) {
        Intent i = new Intent(this, RestReceiver.class);
        i.putExtra("title", title);
        i.putExtra("text", text);
        return PendingIntent.getBroadcast(this, 1, i, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    @Override
    protected void onSaveInstanceState(Bundle outState) {
        super.onSaveInstanceState(outState);
        web.saveState(outState);
    }

    @Override
    public void onBackPressed() {
        // La página decide: si tiene un modal o pestaña que cerrar devuelve "true".
        web.evaluateJavascript("window.onAndroidBack ? String(window.onAndroidBack()) : 'false'",
                new ValueCallback<String>() {
                    @Override
                    public void onReceiveValue(String handled) {
                        if (!"\"true\"".equals(handled)) {
                            if (LinkService.running) moveTaskToBack(true);   // cerrar la pantalla cortaría a la computadora
                            else MainActivity.super.onBackPressed();
                        }
                    }
                });
    }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        if (requestCode == REQ_HC) {   // volvió de la pantalla de permisos de Health Connect
            hcLink().refresh(true);
            return;
        }
        if (requestCode == REQ_BK) { bkResult(resultCode, data); return; }
        if (requestCode == REQ_FILE && fileCallback != null) {
            fileCallback.onReceiveValue(WebChromeClient.FileChooserParams.parseResult(resultCode, data));
            fileCallback = null;
            return;
        }
        super.onActivityResult(requestCode, resultCode, data);
    }

    private class AssetClient extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (!HOST.equals(url.getHost())) {
                return null;
            }
            String path = url.getPath();
            if (path == null || path.equals("/")) {
                path = "/index.html";
            }
            try {
                InputStream in = getAssets().open("www" + path);
                return new WebResourceResponse(mimeFor(path), "utf-8", in);
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, null);
            }
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) {
                return false;
            }
            try {
                startActivity(new Intent(Intent.ACTION_VIEW, url));
            } catch (ActivityNotFoundException ignored) {
            }
            return true;
        }
    }

    private class ChromeClient extends WebChromeClient {
        @Override
        public void onPermissionRequest(final PermissionRequest request) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    handlePermission(request);
                }
            });
        }

        /** El GPS de las carreras: se concede solo a la app local y si Android ya dio el permiso. */
        @Override
        public void onGeolocationPermissionsShowPrompt(final String origin, final GeolocationPermissions.Callback callback) {
            if (origin == null || !origin.contains(HOST)) { callback.invoke(origin, false, false); return; }
            if (checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED) {
                callback.invoke(origin, true, false);
            } else {
                pendingGeo = callback;
                pendingGeoOrigin = origin;
                requestPermissions(new String[] { Manifest.permission.ACCESS_FINE_LOCATION, Manifest.permission.ACCESS_COARSE_LOCATION }, REQ_LOCATION);
            }
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) {
                fileCallback.onReceiveValue(null);
            }
            fileCallback = callback;
            Intent intent = params.createIntent();
            String[] types = params.getAcceptTypes();
            if (types != null && types.length > 0 && types[0].startsWith("video")) {
                // Para videos de técnica: ofrecer grabar con la cámara además de elegir uno existente.
                Intent chooser = Intent.createChooser(intent, "Video de técnica");
                chooser.putExtra(Intent.EXTRA_INITIAL_INTENTS, new Intent[] { new Intent(MediaStore.ACTION_VIDEO_CAPTURE) });
                intent = chooser;
            }
            try {
                startActivityForResult(intent, REQ_FILE);
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                callback.onReceiveValue(null);
                return false;
            }
            return true;
        }
    }

    /** La cámara en vivo (fotos con silueta) usa getUserMedia: se concede si Android ya dio el permiso. */
    private void handlePermission(PermissionRequest request) {
        for (String r : request.getResources()) {
            if (!PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(r)) {
                request.deny();
                return;
            }
        }
        if (checkSelfPermission(Manifest.permission.CAMERA) == PackageManager.PERMISSION_GRANTED) {
            request.grant(request.getResources());
        } else {
            pendingPermission = request;
            requestPermissions(new String[] { Manifest.permission.CAMERA }, REQ_CAMERA);
        }
    }

    /* ---------- 46.6 · Respaldo en la nube del usuario ----------
     * El usuario elige (o crea) un archivo en Google Drive, Dropbox, OneDrive… con el selector
     * de Android. Guardamos el permiso persistente sobre ese archivo y lo sobrescribimos cuando
     * cambian los datos. La app de la nube lo sube por su cuenta. Sin cuentas ni servidores nuestros. */
    private SharedPreferences bkPrefs() { return getSharedPreferences("nube", MODE_PRIVATE); }
    private Uri bkUri() { String u = bkPrefs().getString("uri", null); return u == null ? null : Uri.parse(u); }
    private String bkName(Uri uri) {
        try (Cursor c = getContentResolver().query(uri, new String[] { OpenableColumns.DISPLAY_NAME }, null, null, null)) {
            if (c != null && c.moveToFirst()) { String n = c.getString(0); if (n != null) return n; }
        } catch (Exception ignored) { }
        String last = uri.getLastPathSegment();
        return last == null ? "respaldo" : last;
    }
    private void bkResult(int resultCode, Intent data) {
        Uri uri = (resultCode == RESULT_OK && data != null) ? data.getData() : null;
        if (uri == null) { js("window.nbPicked && nbPicked(null)"); return; }
        try {
            getContentResolver().takePersistableUriPermission(uri, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION);
        } catch (SecurityException e) {
            js("window.nbPicked && nbPicked(null, 'perm')"); return;
        }
        Uri old = bkUri();
        if (old != null && !old.equals(uri)) {
            try { getContentResolver().releasePersistableUriPermission(old, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { }
        }
        String name = bkName(uri);
        bkPrefs().edit().putString("uri", uri.toString()).putString("name", name).putString("host", String.valueOf(uri.getAuthority())).apply();
        js("window.nbPicked && nbPicked(" + JSONObject.quote(name) + ", " + JSONObject.quote(String.valueOf(uri.getAuthority())) + ")");
    }

    /** Ejecuta JS en el hilo principal (los callbacks nativos llegan desde otros hilos). */
    void js(final String code) {
        runOnUiThread(new Runnable() { @Override public void run() { if (web != null) web.evaluateJavascript(code, null); } });
    }

    private HrLink hrLink() {
        if (hr == null) hr = new HrLink(this, new HrLink.Out() { @Override public void js(String c) { MainActivity.this.js(c); } });
        return hr;
    }

    private HcLink hcLink() {
        if (hc == null) hc = new HcLink(this, new HcLink.Out() { @Override public void js(String c) { MainActivity.this.js(c); } });
        return hc;
    }

    private String[] btPerms() {
        return Build.VERSION.SDK_INT >= 31
                ? new String[] { "android.permission.BLUETOOTH_SCAN", "android.permission.BLUETOOTH_CONNECT" }
                : new String[] { Manifest.permission.ACCESS_FINE_LOCATION };
    }

    private boolean hasAll(String[] perms) {
        for (String p : perms) if (checkSelfPermission(p) != PackageManager.PERMISSION_GRANTED) return false;
        return true;
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == REQ_BT) {
            boolean ok = hasAll(btPerms());
            if (ok && btScanAfterPermission) hrLink().scan();
            else if (!ok) js("window.onHrStatus && window.onHrStatus('denied')");
            btScanAfterPermission = false;
            return;
        }

        if (requestCode == REQ_NOTIF) {
            final boolean ok = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
            web.evaluateJavascript("window.onNotifPermission && window.onNotifPermission(" + ok + ")", null);
            return;
        }
        if (requestCode == REQ_LOCATION && pendingGeo != null) {
            boolean ok = false;
            for (int r : results) ok |= r == PackageManager.PERMISSION_GRANTED;
            pendingGeo.invoke(pendingGeoOrigin, ok, false);
            pendingGeo = null;
            pendingGeoOrigin = null;
            return;
        }
        if (requestCode == REQ_CAMERA && pendingPermission != null) {
            if (results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED) {
                pendingPermission.grant(pendingPermission.getResources());
            } else {
                pendingPermission.deny();
            }
            pendingPermission = null;
        }
    }

    /** Escribe bytes en Descargas/MiProgreso y devuelve su content:// (o "" si falla). */
    private Uri writeDownload(String name, String mime, byte[] bytes) throws IOException {
        String safeName = name.replaceAll("[^A-Za-z0-9._-]", "_");
        if (Build.VERSION.SDK_INT < 29) {
            File file = new File(getExternalFilesDir(null), safeName);
            FileOutputStream out = new FileOutputStream(file);
            try {
                out.write(bytes);
            } finally {
                out.close();
            }
            return Uri.fromFile(file);
        }
        ContentResolver resolver = getContentResolver();
        ContentValues values = new ContentValues();
        values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
        values.put(MediaStore.MediaColumns.MIME_TYPE, mime);
        values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MiProgreso");
        Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
        if (uri == null) {
            throw new IOException("MediaStore insert");
        }
        OutputStream out = resolver.openOutputStream(uri);
        try {
            out.write(bytes);
        } finally {
            out.close();
        }
        return uri;
    }

    /** Puente expuesto a JavaScript como window.AndroidBridge. */
    /* ---------- 59.0 · FIERRO en la computadora por Wi-Fi ---------- */
    private WebLink webLink;
    private synchronized WebLink webLink() {
        if (webLink == null) webLink = new WebLink(new WebLink.Host() {
            @Override public InputStream open(String path) throws IOException { return getAssets().open("www/" + path); }
            @Override public void js(String code) { MainActivity.this.js(code); }
            @Override public String load() { return getSharedPreferences("enlace", MODE_PRIVATE).getString("pcs", null); }
            @Override public void save(String s) { getSharedPreferences("enlace", MODE_PRIVATE).edit().putString("pcs", s).apply(); }
            @Override public void busy() { LinkService.busy(MainActivity.this, visible); }
        }, null);
        LinkService.link = webLink;
        return webLink;
    }

    @Override
    protected void onDestroy() {
        if (webLink != null) { webLink.stop(); if (LinkService.link == webLink) LinkService.link = null; LinkService.end(this); }
        if (tts != null) tts.shutdown();
        WatchService.listener = null;
        if (hr != null) hr.disconnect();
        super.onDestroy();
    }

    public class Bridge {
        /* 59.0 · Enlace con la computadora: el servidor vive en WebLink; los datos, en el WebView. */
        @JavascriptInterface public String wlStart() { return webLink().start(); }
        @JavascriptInterface public void wlStop() { webLink().stop(); LinkService.end(MainActivity.this); }
        @JavascriptInterface public String wlPair(boolean on) { return webLink().pair(on); }
        @JavascriptInterface public void wlForget() { webLink().forget(); }
        @JavascriptInterface public String wlInfo() { return webLink().info(); }
        @JavascriptInterface public String wlTake(String id) { return webLink().take(id); }
        @JavascriptInterface public void wlReply(String id, String json) { webLink().reply(id, json); }
        @JavascriptInterface public void wlRev(double rev) { webLink().setRev((long) rev); }

        /* ---------- 28.0 · Temporizador HYROX controlado desde el reloj ---------- */
        @JavascriptInterface
        public void watchStart(String title, String sub) {
            Intent i = new Intent(MainActivity.this, WatchService.class).setAction("update").putExtra("title", title).putExtra("sub", sub).putExtra("playing", false).putExtra("pos", 0L);
            startForegroundService(i);
        }

        @JavascriptInterface
        public void watchUpdate(String title, String sub, boolean playing, long posMs) {
            if (!WatchService.running) return;
            startService(new Intent(MainActivity.this, WatchService.class).setAction("update").putExtra("title", title).putExtra("sub", sub).putExtra("playing", playing).putExtra("pos", posMs));
        }

        @JavascriptInterface
        public void watchStop() {
            if (WatchService.running) startService(new Intent(MainActivity.this, WatchService.class).setAction("stop"));
        }

        @JavascriptInterface
        public boolean watchRunning() { return WatchService.running; }

        /** Toques del reloj guardados mientras la página no estaba (JSON [{c, at}]). */
        @JavascriptInterface
        public String watchDrain() { return WatchService.drain(MainActivity.this); }

        /* ---------- Pulso en vivo (Bluetooth Heart Rate) ---------- */
        @JavascriptInterface
        public void hrScan() {
            runOnUiThread(new Runnable() { @Override public void run() {
                if (hasAll(btPerms())) hrLink().scan();
                else { btScanAfterPermission = true; requestPermissions(btPerms(), REQ_BT); }
            } });
        }

        @JavascriptInterface
        public void hrConnect(final String address) {
            runOnUiThread(new Runnable() { @Override public void run() { if (hasAll(btPerms())) hrLink().connect(address); } });
        }

        @JavascriptInterface
        public void hrDisconnect() {
            runOnUiThread(new Runnable() { @Override public void run() { if (hr != null) hr.disconnect(); } });
        }

        /* ---------- Health Connect (Mi Fitness escribe ahí los datos del reloj) ---------- */
        @JavascriptInterface
        public String hcStatus() { return hcLink().status(); }

        /* 79.0 · FIERRO Connect */
        @JavascriptInterface
        public String hcState() { return hcLink().state(); }

        @JavascriptInterface
        public void hcRequestTypes(final String csv) {
            runOnUiThread(new Runnable() { @Override public void run() { hcLink().requestTypes(REQ_HC, csv); } });
        }

        @JavascriptInterface
        public void hcSync(String reqId, String opts) { hcLink().sync(reqId, opts); }

        @JavascriptInterface
        public void hcRevoke() { hcLink().revoke(); }

        @JavascriptInterface
        public void openApp(final String pkg) {
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = getPackageManager().getLaunchIntentForPackage(pkg);
                if (i != null) startActivity(i); else Toast.makeText(MainActivity.this, "No encontré esa app instalada", Toast.LENGTH_LONG).show();
            } });
        }

        @JavascriptInterface
        public void hcInstall() {
            runOnUiThread(new Runnable() { @Override public void run() { hcLink().install(); } });
        }

        @JavascriptInterface
        public void hcOpenSettings() {
            runOnUiThread(new Runnable() { @Override public void run() {
                try {
                    startActivity(new Intent(Build.VERSION.SDK_INT >= 34 ? "android.health.connect.action.HEALTH_HOME_SETTINGS" : "androidx.health.ACTION_HEALTH_CONNECT_SETTINGS"));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Health Connect no está disponible en este teléfono", Toast.LENGTH_LONG).show();
                }
            } });
        }

        @JavascriptInterface
        public void openMiFitness() {
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = getPackageManager().getLaunchIntentForPackage("com.mi.health");
                if (i == null) i = getPackageManager().getLaunchIntentForPackage("com.xiaomi.wearable");
                if (i != null) startActivity(i);
                else Toast.makeText(MainActivity.this, "No encontré Mi Fitness instalada", Toast.LENGTH_LONG).show();
            } });
        }

        /** Lee un texto en voz alta (carreras guiadas). Devuelve false si el motor de voz no está listo. */
        @JavascriptInterface
        public boolean speak(String text) {
            if (tts == null || !ttsReady || text == null) return false;
            tts.speak(text, TextToSpeech.QUEUE_FLUSH, null, "run");
            return true;
        }

        @JavascriptInterface
        public boolean hasLocation() {
            return checkSelfPermission(Manifest.permission.ACCESS_FINE_LOCATION) == PackageManager.PERMISSION_GRANTED;
        }

        /** Programa el aviso de fin de descanso para la hora indicada (epoch en ms). */
        @JavascriptInterface
        public void scheduleRest(String atMs, String title, String text) {
            try {
                long at = Long.parseLong(atMs);
                AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
                if (am == null) return;
                PendingIntent pi = restIntent(title, text);
                if (Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()) {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                } else {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pi);
                }
            } catch (Exception ignored) {
            }
        }

        @JavascriptInterface
        public void cancelRest() {
            AlarmManager am = (AlarmManager) getSystemService(ALARM_SERVICE);
            if (am != null) am.cancel(restIntent("", ""));
        }

        /** Android 13+: pide permiso de notificaciones (solo se usa para el aviso de descanso). */
        @JavascriptInterface
        public void requestNotifications() {
            if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission("android.permission.POST_NOTIFICATIONS") != PackageManager.PERMISSION_GRANTED) {
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        requestPermissions(new String[] { "android.permission.POST_NOTIFICATIONS" }, REQ_NOTIF);
                    }
                });
            }
        }

        /** 17.0 · Recibe la agenda de recordatorios (JSON) y la programa. Devuelve cuántos quedaron. */
        @JavascriptInterface
        public int setReminders(String json) {
            return ReminderReceiver.schedule(MainActivity.this, json);
        }

        /** "on" si Android deja mostrar notificaciones de la app; "off" si están bloqueadas o sin permiso. */
        @JavascriptInterface
        public String notifStatus() {
            NotificationManager nm = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
            return nm != null && nm.areNotificationsEnabled() ? "on" : "off";
        }

        /** Abre los ajustes de notificaciones de la app (si el permiso se negó, solo se activa desde ahí). */
        @JavascriptInterface
        public void openNotifSettings() {
            try {
                Intent i = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS);
                i.putExtra(Settings.EXTRA_APP_PACKAGE, getPackageName());
                i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                startActivity(i);
            } catch (Exception ignored) {
            }
        }

        /** Notificación de prueba inmediata (se muestra aunque la app esté abierta). */
        @JavascriptInterface
        public void notifyNow(String title, String text) {
            ReminderReceiver.post(MainActivity.this, 99, title, text, "more");
        }

        /** Pestaña pedida por el recordatorio con que se abrió la app (se entrega una sola vez). */
        @JavascriptInterface
        public String takeLaunchTab() {
            String t = launchTab;
            launchTab = null;
            return t == null ? "" : t;
        }

        /** Guarda un archivo binario (PDF, Excel) recibido en base64. Devuelve su URI o "". */
        @JavascriptInterface
        public String saveBase64(String name, String mime, String base64) {
            try {
                return writeDownload(name, mime, Base64.decode(base64, Base64.DEFAULT)).toString();
            } catch (Exception e) {
                return "";
            }
        }

        /** Abre el menú de compartir de Android con un archivo ya guardado. */
        @JavascriptInterface
        public void shareFile(final String uri, final String mime, final String text) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    Intent send = new Intent(Intent.ACTION_SEND);
                    send.setType(mime);
                    send.putExtra(Intent.EXTRA_STREAM, Uri.parse(uri));
                    send.putExtra(Intent.EXTRA_TEXT, text);
                    send.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
                    try {
                        startActivity(Intent.createChooser(send, "Compartir progreso"));
                    } catch (ActivityNotFoundException ignored) {
                    }
                }
            });
        }

        @JavascriptInterface
        public void copyText(String text) {
            ClipboardManager cm = (ClipboardManager) getSystemService(CLIPBOARD_SERVICE);
            if (cm != null) {
                cm.setPrimaryClip(ClipData.newPlainText("FIERRO", text));
            }
        }

        /** Colorea las barras del sistema según el tema de la app (íconos oscuros en tema claro). */
        @JavascriptInterface
        public void setBars(final String color, final boolean light) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    try {
                        int c = Color.parseColor(color.trim());
                        getWindow().setStatusBarColor(c);
                        getWindow().setNavigationBarColor(c);
                        web.setBackgroundColor(c);
                        View decor = getWindow().getDecorView();
                        int flags = decor.getSystemUiVisibility();
                        int lightBits = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                        decor.setSystemUiVisibility(light ? (flags | lightBits) : (flags & ~lightBits));
                    } catch (IllegalArgumentException ignored) {
                    }
                }
            });
        }

        /** Vibra al terminar el descanso entre series. */
        @JavascriptInterface
        public void vibrate(long ms) {
            Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
            if (v != null && v.hasVibrator()) {
                v.vibrate(VibrationEffect.createOneShot(Math.min(ms, 2000), VibrationEffect.DEFAULT_AMPLITUDE));
            }
        }

        /** 56.0 · Vibración con ritmo: "0,90,260,70" = espera, vibra, espera, vibra (ms). */
        @JavascriptInterface
        public void vibratePattern(String csv) {
            try {
                String[] p = csv.split(",");
                long[] t = new long[Math.min(p.length, 40)];
                for (int i = 0; i < t.length; i++) t[i] = Math.max(0, Math.min(2000, Long.parseLong(p[i].trim())));
                Vibrator v = (Vibrator) getSystemService(VIBRATOR_SERVICE);
                if (v != null && v.hasVibrator()) v.vibrate(VibrationEffect.createWaveform(t, -1));
            } catch (Exception ignored) {
            }
        }

        /** 56.0 · Antes de la música de FIERRO: baja la de otras apps y, si se pide, sube el volumen del teléfono. */
        @JavascriptInterface
        public void fxBegin(int pct, boolean evenVibrate) {
            synchronized (MainActivity.this) {
                try {
                    AudioManager am = (AudioManager) getSystemService(AUDIO_SERVICE);
                    if (am == null || !visible) return;
                    if (fxFocus == null) {
                        fxFocus = new AudioFocusRequest.Builder(AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK)
                                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build()).build();
                        am.requestAudioFocus(fxFocus);
                    }
                    int mode = am.getRingerMode();
                    boolean okMode = mode == AudioManager.RINGER_MODE_NORMAL || (evenVibrate && mode == AudioManager.RINGER_MODE_VIBRATE);
                    if (pct <= 0 || fxOldVol >= 0 || !okMode || am.isVolumeFixed() || fxHeadphones(am)) return;
                    int cur = am.getStreamVolume(AudioManager.STREAM_MUSIC), want = Math.round(am.getStreamMaxVolume(AudioManager.STREAM_MUSIC) * Math.min(100, pct) / 100f);
                    if (cur >= want) return;
                    am.setStreamVolume(AudioManager.STREAM_MUSIC, want, 0);
                    fxSetVol = am.getStreamVolume(AudioManager.STREAM_MUSIC);
                    fxOldVol = cur;
                } catch (Exception ignored) {
                }
            }
        }

        @JavascriptInterface
        public void fxEnd() {
            fxRelease();
        }

        /** Mantiene la pantalla encendida mientras hay un entreno en curso. */
        @JavascriptInterface
        public void keepScreenOn(final boolean on) {
            runOnUiThread(new Runnable() {
                @Override
                public void run() {
                    if (on) {
                        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    } else {
                        getWindow().clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
                    }
                }
            });
        }

        /** 46.6 · mode "new": crea un archivo nuevo; "open": usa uno que ya existe (teléfono nuevo). */
        @JavascriptInterface
        public void bkPick(final String mode) {
            runOnUiThread(new Runnable() { @Override public void run() {
                Intent i = new Intent("open".equals(mode) ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT);
                i.addCategory(Intent.CATEGORY_OPENABLE);
                i.addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION | Intent.FLAG_GRANT_PERSISTABLE_URI_PERMISSION);
                if ("open".equals(mode)) i.setType("*/*"); else { i.setType("application/json"); i.putExtra(Intent.EXTRA_TITLE, "FIERRO-respaldo.json"); }
                try { startActivityForResult(i, REQ_BK); } catch (ActivityNotFoundException e) { js("window.nbPicked && nbPicked(null, 'nopicker')"); }
            } });
        }

        /** {"name","host"} del archivo conectado, o "" si no hay. */
        @JavascriptInterface
        public String bkInfo() {
            Uri u = bkUri(); if (u == null) return "";
            try { return new JSONObject().put("name", bkPrefs().getString("name", "")).put("host", bkPrefs().getString("host", "")).toString(); }
            catch (Exception e) { return ""; }
        }

        /** Sobrescribe el archivo conectado. Devuelve "" si salió bien o el motivo del error. */
        @JavascriptInterface
        public String bkWrite(String content) {
            Uri u = bkUri(); if (u == null) return "nolink";
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            ContentResolver r = getContentResolver();
            for (String mode : new String[] { "wt", "rwt", "w" }) {
                try (OutputStream out = r.openOutputStream(u, mode)) {
                    if (out == null) continue;
                    out.write(bytes); out.flush();
                    return "";
                } catch (SecurityException e) {
                    return "perm";
                } catch (java.io.FileNotFoundException e) {
                    return "gone";
                } catch (IllegalArgumentException | UnsupportedOperationException e) {
                    // el proveedor no acepta ese modo: probar el siguiente
                } catch (Exception e) {
                    return "io:" + e.getClass().getSimpleName();
                }
            }
            return "mode";
        }

        /** Lee el archivo conectado (para restaurar). "" si no se pudo. */
        @JavascriptInterface
        public String bkRead() {
            Uri u = bkUri(); if (u == null) return "";
            try (InputStream in = getContentResolver().openInputStream(u)) {
                if (in == null) return "";
                ByteArrayOutputStream bo = new ByteArrayOutputStream(); byte[] buf = new byte[65536]; int n;
                while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
                return new String(bo.toByteArray(), StandardCharsets.UTF_8);
            } catch (Exception e) { return ""; }
        }

        /** Desconecta el archivo (no lo borra de la nube). */
        @JavascriptInterface
        public void bkForget() {
            Uri u = bkUri();
            if (u != null) { try { getContentResolver().releasePersistableUriPermission(u, Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION); } catch (Exception ignored) { } }
            bkPrefs().edit().clear().apply();
        }

        /** Guarda un archivo de texto en Descargas/MiProgreso y devuelve dónde quedó (o "" si falla). */
        @JavascriptInterface
        public String saveFile(String name, String content) {
            byte[] bytes = content.getBytes(StandardCharsets.UTF_8);
            String safeName = name.replaceAll("[^A-Za-z0-9._-]", "_");
            try {
                String where;
                if (Build.VERSION.SDK_INT >= 29) {
                    ContentResolver resolver = getContentResolver();
                    ContentValues values = new ContentValues();
                    values.put(MediaStore.MediaColumns.DISPLAY_NAME, safeName);
                    values.put(MediaStore.MediaColumns.MIME_TYPE, "application/json");
                    values.put(MediaStore.MediaColumns.RELATIVE_PATH, Environment.DIRECTORY_DOWNLOADS + "/MiProgreso");
                    Uri uri = resolver.insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, values);
                    if (uri == null) {
                        return "";
                    }
                    OutputStream out = resolver.openOutputStream(uri);
                    try {
                        out.write(bytes);
                    } finally {
                        out.close();
                    }
                    where = "Descargas/MiProgreso/" + safeName;
                } else {
                    File dir = getExternalFilesDir(null);
                    File file = new File(dir, safeName);
                    FileOutputStream out = new FileOutputStream(file);
                    try {
                        out.write(bytes);
                    } finally {
                        out.close();
                    }
                    where = file.getAbsolutePath();
                }
                final String msg = "Guardado en " + where;
                runOnUiThread(new Runnable() {
                    @Override
                    public void run() {
                        Toast.makeText(MainActivity.this, msg, Toast.LENGTH_LONG).show();
                    }
                });
                return where;
            } catch (Exception e) {
                return "";
            }
        }
    }

    private static String mimeFor(String path) {
        if (path.endsWith(".html")) return "text/html";
        if (path.endsWith(".js") || path.endsWith(".mjs")) return "application/javascript";
        if (path.endsWith(".wasm")) return "application/wasm";
        if (path.endsWith(".jpg")) return "image/jpeg";
        if (path.endsWith(".webp")) return "image/webp";
        if (path.endsWith(".css")) return "text/css";
        if (path.endsWith(".svg")) return "image/svg+xml";
        if (path.endsWith(".png")) return "image/png";
        if (path.endsWith(".json")) return "application/json";
        if (path.endsWith(".mp3")) return "audio/mpeg";
        return "application/octet-stream";
    }
}

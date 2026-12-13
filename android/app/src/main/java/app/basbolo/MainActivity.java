package app.basbolo;

import android.Manifest;
import android.annotation.SuppressLint;
import android.app.Activity;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.os.PowerManager;
import android.provider.Settings;
import android.graphics.Color;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.view.WindowManager;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebSettings;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.HashMap;
import java.util.Map;

/**
 * Bas Bolo as an Android app.
 * The web app (app/ in the repo) is bundled in the APK and served from local assets under
 * BuildConfig.WEB_ORIGIN, so its relative calls to /api/tts and /api/brain go to the real server
 * as same-origin requests. Speech in and out is Android's own (see NativeVoice + assets/bb-native.js).
 */
public class MainActivity extends Activity {
    static final int REQ_PERMS = 7;
    static final int REQ_SPEECH_POPUP = 8;
    private static final int REQ_OVERLAY = 9;
    private static final int REQ_BATTERY = 10;

    /** The live activity, for the bubble and the notification (there is only ever one: launchMode singleTask). */
    static MainActivity current;

    private WebView web;
    private NativeVoice voice;
    private String host;
    private SharedPreferences prefs;
    private boolean onScreen;
    private android.app.AlertDialog overlayDialog;

    @SuppressLint({"SetJavaScriptEnabled", "AddJavascriptInterface"})
    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        current = this;
        prefs = getSharedPreferences("basbolo", MODE_PRIVATE);
        host = Uri.parse(BuildConfig.WEB_ORIGIN).getHost();
        // People take their time; the screen should not go dark in the middle of a step.
        getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);

        FrameLayout root = new FrameLayout(this);
        root.setBackgroundColor(Color.parseColor("#F6F4EF"));
        web = new AwakeWebView(this);
        root.addView(web, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        setContentView(root);
        fitBetweenSystemBars(root);

        WebSettings s = web.getSettings();
        s.setJavaScriptEnabled(true);
        s.setDomStorageEnabled(true);
        s.setMediaPlaybackRequiresUserGesture(false); // Bas Bolo speaks first, before any tap
        s.setAllowFileAccess(false);
        s.setAllowContentAccess(false);
        s.setTextZoom(100); // the layout already uses large type; system font scaling would break it
        if (BuildConfig.DEBUG) WebView.setWebContentsDebuggingEnabled(true);
        // Keep the page's renderer at full priority when minimized, so the conversation keeps going.
        if (Build.VERSION.SDK_INT >= 26) web.setRendererPriorityPolicy(WebView.RENDERER_PRIORITY_IMPORTANT, false);

        voice = new NativeVoice(this, web);
        web.addJavascriptInterface(voice, "BasBoloNative");
        web.addJavascriptInterface(new ShopBridge(this), "BasBoloShop");
        web.setWebViewClient(new Client());
        if (BuildConfig.DEBUG) web.setWebChromeClient(new android.webkit.WebChromeClient() { // page console -> logcat
            @Override
            public boolean onConsoleMessage(android.webkit.ConsoleMessage m) {
                android.util.Log.i("BasBolo", m.messageLevel() + " " + m.message() + " @" + m.sourceId() + ":" + m.lineNumber());
                return true;
            }
        });
        web.loadUrl(BuildConfig.WEB_ORIGIN + "/");

        // Back keeps the conversation where it was (Bas Bolo has its own "wapas") instead of closing it.
        if (Build.VERSION.SDK_INT >= 33) {
            getOnBackInvokedDispatcher().registerOnBackInvokedCallback(
                    android.window.OnBackInvokedDispatcher.PRIORITY_DEFAULT, this::back);
        }

        // First things first: the microphone (and notifications), then the rest of the setup.
        voice.askPermissions();
        setupNext();
    }

    /* =================== permissions, one at a time =================== */

    private boolean hasMic() {
        return checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    /**
     * Setup order: mic + notifications (Android dialog) -> start the background service ->
     * "display over other apps" (our explanation, then the Settings page) -> battery (Android dialog).
     * Each optional step is asked once; the mic is asked again whenever the person taps the mic.
     */
    private void setupNext() {
        if (!onScreenOrStarting() || isFinishing()) return;
        if (!hasMic()) return; // waiting for the mic dialog
        BasBoloService.start(this);
        // the rest (bubble, Blinkit button ring, battery) waits until the 3-step welcome is over
        if (!prefs.getBoolean("onboarded", false)) return;
        if (!Settings.canDrawOverlays(this) && !prefs.getBoolean("askedOverlay", false)) {
            if (overlayDialog != null && overlayDialog.isShowing()) return;
            overlayDialog = new android.app.AlertDialog.Builder(this)
                    .setTitle(Lang.t(this, "Doosre apps ke upar dikhne ki ijazat", "Permission to show over other apps", "ಬೇರೆ ಆ್ಯಪ್‌ಗಳ ಮೇಲೆ ಕಾಣಿಸಲು ಅನುಮತಿ"))
                    .setMessage(Lang.t(this, "Taaki app chhota karne par bhi Bas Bolo ek gol button ki tarah screen par rahe, aur aap kisi bhi app mein bol sakein.\n\nAgli screen par 'Bas Bolo' ke saamne wala button on kijiye, phir wapas aaiye.",
                            "So that Bas Bolo stays on the screen as a round button even when the app is minimised, and you can speak in any app.\n\nOn the next screen, turn on the switch next to 'Bas Bolo', then come back.",
                            "ಆ್ಯಪ್ ಚಿಕ್ಕದಾಗಿಸಿದಾಗಲೂ Bas Bolo ಒಂದು ಗೋಲ ಬಟನ್ ಆಗಿ ಸ್ಕ್ರೀನ್ ಮೇಲೆ ಇರಲು, ಮತ್ತು ನೀವು ಯಾವುದೇ ಆ್ಯಪ್‌ನಲ್ಲಿ ಮಾತನಾಡಲು.\n\nಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ 'Bas Bolo' ಎದುರಿನ ಬಟನ್ ಆನ್ ಮಾಡಿ, ನಂತರ ಹಿಂದೆ ಬನ್ನಿ."))
                    .setPositiveButton(Lang.t(this, "Ijazat dein", "Allow", "ಅನುಮತಿಸಿ"), (d, w) -> {
                        prefs.edit().putBoolean("askedOverlay", true).apply();
                        try {
                            startActivityForResult(new Intent(Settings.ACTION_MANAGE_OVERLAY_PERMISSION,
                                    Uri.parse("package:" + getPackageName())), REQ_OVERLAY);
                        } catch (RuntimeException e) { setupNext(); }
                    })
                    .setNegativeButton(Lang.t(this, "Abhi nahi", "Not now", "ಈಗ ಬೇಡ"), (d, w) -> { prefs.edit().putBoolean("askedOverlay", true).apply(); setupNext(); })
                    .setCancelable(false)
                    .show();
            return;
        }
        if (BuildConfig.HAS_GUIDE && !ShopBridge.guideOn(this) && !prefs.getBoolean("askedGuide", false)) {
            prefs.edit().putBoolean("askedGuide", true).apply();
            askForGuide();
            return;
        }
        PowerManager pm = getSystemService(PowerManager.class);
        if (!pm.isIgnoringBatteryOptimizations(getPackageName()) && !prefs.getBoolean("askedBattery", false)) {
            // Many phones (Xiaomi, Vivo, Oppo, Realme…) otherwise stop Bas Bolo a few minutes after it is minimized.
            prefs.edit().putBoolean("askedBattery", true).apply();
            try {
                @SuppressLint("BatteryLife")
                Intent i = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:" + getPackageName()));
                startActivityForResult(i, REQ_BATTERY);
            } catch (RuntimeException ignored) { }
        }
    }

    /** Explains, then opens Android's Accessibility settings, where the person turns on "Bas Bolo: button dikhana". */
    void askForGuide() {
        if (!BuildConfig.HAS_GUIDE) { onGuideServiceChanged(); return; } // lite: there is no ring service to switch on
        if (guideDialog != null && guideDialog.isShowing()) return;
        guideDialog = new android.app.AlertDialog.Builder(this)
                .setTitle(Lang.t(this, "Sahi button par peela gola dikhane ki ijazat", "Permission to show a yellow circle on the right button", "ಸರಿಯಾದ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸಲು ಅನುಮತಿ"))
                .setMessage(Lang.t(this, "Taaki main WhatsApp, phone, Google Maps, Blinkit aur Zepto mein sahi button par peela gola dikha sakoon aur daam padh kar suna sakoon.\n\n"
                        + "Main sirf in apps ki screen dekhti hoon. Aapki jagah kuch nahi dabati (sirf aapke kehne par internet chalu karti hoon), payment nahi karti, PIN ya OTP nahi padhti.\n\n"
                        + "Agli screen par 'Bas Bolo: button dikhana' dhoondhiye (kabhi 'Downloaded apps' ke andar hota hai), use on kijiye, phir wapas aaiye.",
                        "So that I can show a yellow circle on the right button in WhatsApp, the phone, Google Maps, Blinkit and Zepto, and read the prices out to you.\n\n"
                        + "I only look at these apps' screens. I never tap for you (I only turn the internet on when you ask), never pay, and never read a PIN or OTP.\n\n"
                        + "On the next screen find 'Bas Bolo: button dikhana' (sometimes inside 'Downloaded apps'), turn it on, then come back.",
                        "WhatsApp, ಫೋನ್, Google Maps, Blinkit ಮತ್ತು Zepto ನಲ್ಲಿ ಸರಿಯಾದ ಬಟನ್ ಮೇಲೆ ಹಳದಿ ವೃತ್ತ ತೋರಿಸಲು ಮತ್ತು ಬೆಲೆ ಓದಿ ಹೇಳಲು.\n\n"
                        + "ನಾನು ಈ ಆ್ಯಪ್‌ಗಳ ಸ್ಕ್ರೀನ್ ಮಾತ್ರ ನೋಡುತ್ತೇನೆ. ನಿಮ್ಮ ಬದಲು ಏನನ್ನೂ ಒತ್ತುವುದಿಲ್ಲ (ನೀವು ಹೇಳಿದಾಗ ಮಾತ್ರ ಇಂಟರ್ನೆಟ್ ಆನ್ ಮಾಡುತ್ತೇನೆ), ಪೇಮೆಂಟ್ ಮಾಡುವುದಿಲ್ಲ, PIN ಅಥವಾ OTP ಓದುವುದಿಲ್ಲ.\n\n"
                        + "ಮುಂದಿನ ಸ್ಕ್ರೀನ್‌ನಲ್ಲಿ 'Bas Bolo: button dikhana' ಹುಡುಕಿ (ಕೆಲವೊಮ್ಮೆ 'Downloaded apps' ಒಳಗೆ ಇರುತ್ತದೆ), ಅದನ್ನು ಆನ್ ಮಾಡಿ, ನಂತರ ಹಿಂದೆ ಬನ್ನಿ."))
                .setPositiveButton(Lang.t(this, "Ijazat dein", "Allow", "ಅನುಮತಿಸಿ"), (d, w) -> {
                    try { startActivityForResult(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS), REQ_GUIDE); }
                    catch (RuntimeException e) { setupNext(); }
                })
                .setNegativeButton(Lang.t(this, "Abhi nahi", "Not now", "ಈಗ ಬೇಡ"), (d, w) -> { onGuideServiceChanged(); setupNext(); })
                .setCancelable(false)
                .show();
    }

    /**
     * Android 13+ greys out the accessibility switch of an app installed from a file (WhatsApp, Files, a browser):
     * tapping it says "Restricted setting". The person has to allow it once in App info (⋮ → Allow restricted
     * settings). A USB install is not restricted, which is why it never showed up there. They came back from the
     * settings with the ring still off: explain that once per run and offer App info. True if the dialog is shown.
     */
    private boolean restrictedHelpShown;
    private boolean maybeRestrictedHelp() {
        if (android.os.Build.VERSION.SDK_INT < 33 || restrictedHelpShown) return false;
        restrictedHelpShown = true;
        new android.app.AlertDialog.Builder(this)
                .setTitle(Lang.t(this, "Switch on nahi ho raha?", "The switch will not turn on?", "ಸ್ವಿಚ್ ಆನ್ ಆಗುತ್ತಿಲ್ಲವೇ?"))
                .setMessage(Lang.t(this, "Agar 'Bas Bolo: button dikhana' dabane par 'Restricted setting' likha aaya, to ek baar ye kijiye:\n\n"
                        + "1. Neeche 'App info kholein' dabaiye.\n"
                        + "2. Upar daayein kone mein teen bindu (⋮) dabaiye.\n"
                        + "3. 'Allow restricted settings' dabaiye (phone ka lock maang sakta hai).\n"
                        + "4. Wapas aaiye aur 'Bas Bolo: button dikhana' on kijiye.",
                        "If tapping 'Bas Bolo: button dikhana' says 'Restricted setting', do this once:\n\n"
                        + "1. Tap 'Open app info' below.\n"
                        + "2. Tap the three dots (⋮) at the top right.\n"
                        + "3. Tap 'Allow restricted settings' (the phone may ask for its lock).\n"
                        + "4. Come back and turn on 'Bas Bolo: button dikhana'.",
                        "'Bas Bolo: button dikhana' ಒತ್ತಿದಾಗ 'Restricted setting' ಎಂದು ಬಂದರೆ, ಒಮ್ಮೆ ಹೀಗೆ ಮಾಡಿ:\n\n"
                        + "1. ಕೆಳಗಿನ 'App info ತೆರೆಯಿರಿ' ಒತ್ತಿ.\n"
                        + "2. ಮೇಲೆ ಬಲ ಮೂಲೆಯ ಮೂರು ಚುಕ್ಕೆ (⋮) ಒತ್ತಿ.\n"
                        + "3. 'Allow restricted settings' ಒತ್ತಿ (ಫೋನ್ ಲಾಕ್ ಕೇಳಬಹುದು).\n"
                        + "4. ಹಿಂದೆ ಬಂದು 'Bas Bolo: button dikhana' ಆನ್ ಮಾಡಿ."))
                .setPositiveButton(Lang.t(this, "App info kholein", "Open app info", "App info ತೆರೆಯಿರಿ"), (d, w) -> {
                    try {
                        startActivityForResult(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, android.net.Uri.parse("package:" + getPackageName())), REQ_RESTRICTED);
                    } catch (RuntimeException e) { setupNext(); }
                })
                .setNegativeButton(Lang.t(this, "Abhi nahi", "Not now", "ಈಗ ಬೇಡ"), (d, w) -> setupNext())
                .setCancelable(false)
                .show();
        return true;
    }

    private android.app.AlertDialog guideDialog;
    private static final int REQ_GUIDE = 11;
    private static final int REQ_CONTACTS = 12;
    private static final int REQ_RESTRICTED = 13;

    void askContacts() {
        if (checkSelfPermission(android.Manifest.permission.READ_CONTACTS) == android.content.pm.PackageManager.PERMISSION_GRANTED) {
            toPage("window.__bbNative&&__bbNative.contactsPerm&&__bbNative.contactsPerm(true)");
            return;
        }
        requestPermissions(new String[]{ android.Manifest.permission.READ_CONTACTS }, REQ_CONTACTS);
    }

    /** The page's welcome (name, language, helper) is done or skipped: ask for the remaining permissions. */
    void markOnboarded() {
        runOnUiThread(() -> {
            if (prefs.getBoolean("onboarded", false)) return;
            prefs.edit().putBoolean("onboarded", true).apply();
            setupNext();
        });
    }

    /** Runs JavaScript in the page (from any thread). */
    void toPage(String js) {
        runOnUiThread(() -> { if (web != null) web.evaluateJavascript(js, null); });
    }

    void onGuideServiceChanged() {
        toPage("window.__bbNative&&__bbNative.guideChanged&&__bbNative.guideChanged(" + ShopBridge.guideOn(this) + ")");
    }

    private boolean startedOnce;
    private boolean onScreenOrStarting() { return onScreen || !startedOnce; }

    @Override
    protected void onActivityResult(int requestCode, int resultCode, Intent data) {
        super.onActivityResult(requestCode, resultCode, data);
        if (requestCode == REQ_SPEECH_POPUP) voice.onPopupResult(resultCode, data);
        else if (requestCode == REQ_RESTRICTED) {
            // back from App info: straight to the switch, now that it can be turned on
            if (ShopBridge.guideOn(this)) { onGuideServiceChanged(); main.postDelayed(this::setupNext, 300); return; }
            try { startActivityForResult(new Intent(Settings.ACTION_ACCESSIBILITY_SETTINGS), REQ_GUIDE); }
            catch (RuntimeException e) { setupNext(); }
        }
        else if (requestCode == REQ_OVERLAY || requestCode == REQ_BATTERY || requestCode == REQ_GUIDE) {
            if (requestCode == REQ_GUIDE) {
                onGuideServiceChanged();
                if (!ShopBridge.guideOn(this) && maybeRestrictedHelp()) return; // setupNext runs after that dialog
            }
            main.postDelayed(this::setupNext, 300);
        }
    }

    private final android.os.Handler main = new android.os.Handler(android.os.Looper.getMainLooper());

    /* =================== minimized =================== */

    @Override
    protected void onStart() {
        super.onStart();
        startedOnce = true;
        onScreen = true;
        voice.foreground = true;
        if (BasBoloService.instance != null) BasBoloService.instance.hideBubble();
        // The guide service cannot see our own screen (privacy: it only watches the shop apps), so hide its ring
        // here; it comes back by itself when they return to the shop / WhatsApp and the ring is still wanted.
        if (GuideService.instance != null) GuideService.instance.hideWhileAway();
        if (hasMic()) BasBoloService.start(this); // (re)start while on screen: Android 14+ only allows that then
    }

    @Override
    protected void onStop() {
        super.onStop();
        onScreen = false;
        voice.foreground = false;
        if (BasBoloService.instance != null) BasBoloService.instance.showBubble();
        else voice.cancelForBackground(); // no service: Android would cut the mic anyway
    }

    /** From the bubble's "Screen dikhao": show the ring again and repeat the step. */
    void showMeFromBubble() {
        toPage("window.__bbNative&&__bbNative.showMe&&__bbNative.showMe()");
    }

    /** From the bubble: the same as tapping the mic button in the app. */
    void talkFromBubble() {
        web.evaluateJavascript("(function(){var a=document.body.dataset.mode==='app';"
                + "var b=document.getElementById(a?'floatOrb':'orb');if(b)b.click();})()", null);
    }

    private boolean wasInApp;

    void onVoiceState(String said, String heard, boolean listening, boolean speaking, boolean thinking, boolean inApp, boolean guiding) {
        if (BasBoloService.instance != null) BasBoloService.instance.update(said, heard, listening, speaking, thinking, guiding);
        // The step-by-step guide needs the screen: if it starts while minimized, come back to the front.
        if (inApp && !wasInApp && !onScreen && Settings.canDrawOverlays(this)) {
            startActivity(new Intent(this, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT));
        }
        wasInApp = inApp;
    }

    /** Android 15+ draws apps edge to edge; keep the web app between the status bar, nav bar and keyboard. */
    private void fitBetweenSystemBars(View root) {
        if (Build.VERSION.SDK_INT < 35) return; // older versions already keep content inside the bars
        root.setOnApplyWindowInsetsListener((v, insets) -> {
            android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars() | WindowInsets.Type.ime() | WindowInsets.Type.displayCutout());
            v.setPadding(i.left, i.top, i.right, i.bottom);
            return WindowInsets.CONSUMED;
        });
    }

    private class Client extends WebViewClient {
        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (!"https".equals(u.getScheme()) && !"http".equals(u.getScheme())) return null;
            if (!host.equals(u.getHost())) return null;
            String path = u.getPath() == null ? "/" : u.getPath();
            if (path.startsWith("/api/")) return null; // voice and Claude: real network, same origin
            return asset(path);
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest req) {
            Uri u = req.getUrl();
            if (host.equals(u.getHost())) return false;
            try { startActivity(new Intent(Intent.ACTION_VIEW, u)); } catch (Exception ignored) { }
            return true;
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }

    private static final Map<String, String> TYPES = new HashMap<>();
    static {
        TYPES.put("html", "text/html");
        TYPES.put("js", "text/javascript");
        TYPES.put("mjs", "text/javascript");
        TYPES.put("css", "text/css");
        TYPES.put("json", "application/json");
        TYPES.put("webmanifest", "application/manifest+json");
        TYPES.put("svg", "image/svg+xml");
        TYPES.put("png", "image/png");
        TYPES.put("jpg", "image/jpeg");
        TYPES.put("jpeg", "image/jpeg");
        TYPES.put("webp", "image/webp");
        TYPES.put("ico", "image/x-icon");
        TYPES.put("mp3", "audio/mpeg");
        TYPES.put("woff2", "font/woff2");
    }

    private WebResourceResponse asset(String path) {
        if (path.equals("/") || path.isEmpty()) path = "/index.html";
        String name = path.substring(1);
        if (name.contains("..")) return notFound();
        int dot = name.lastIndexOf('.');
        String type = TYPES.get(dot < 0 ? "" : name.substring(dot + 1).toLowerCase());
        if (type == null) type = "application/octet-stream";
        boolean text = type.startsWith("text/") || type.contains("json") || type.contains("svg");
        try {
            InputStream in = getAssets().open(name);
            if (name.equals("index.html")) in = withBridge(in);
            WebResourceResponse r = new WebResourceResponse(type, text ? "utf-8" : null, in);
            Map<String, String> h = new HashMap<>();
            h.put("Cache-Control", "no-cache");
            r.setResponseHeaders(h);
            return r;
        } catch (IOException e) {
            return notFound();
        }
    }

    private static WebResourceResponse notFound() {
        return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null, new ByteArrayInputStream(new byte[0]));
    }

    /** Puts bb-native.js first in <head>, so the speech APIs exist before app.js runs. */
    private static InputStream withBridge(InputStream in) throws IOException {
        ByteArrayOutputStream out = new ByteArrayOutputStream();
        byte[] buf = new byte[8192];
        for (int n; (n = in.read(buf)) > 0; ) out.write(buf, 0, n);
        in.close();
        String html = out.toString("UTF-8").replaceFirst("<head>", "<head>\n  <script src=\"bb-native.js\"></script>");
        return new ByteArrayInputStream(html.getBytes(StandardCharsets.UTF_8));
    }

    @Override
    public void onRequestPermissionsResult(int requestCode, String[] permissions, int[] results) {
        if (requestCode == REQ_CONTACTS) {
            boolean ok = results.length > 0 && results[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
            toPage("window.__bbNative&&__bbNative.contactsPerm&&__bbNative.contactsPerm(" + ok + ")");
            return;
        }
        if (requestCode != REQ_PERMS) return;
        voice.onPermissionsResult();
        setupNext();
    }

    @SuppressWarnings("deprecation")
    @Override
    public void onBackPressed() { // Android 12 and older
        back();
    }

    /** Back: inside Bas Bolo, first to its home screen (the page decides); from home, minimize. */
    private void back() {
        web.evaluateJavascript("(function(){try{return !!(window.__bbBack&&window.__bbBack());}catch(e){return false;}})()",
                v -> { if (!"true".equals(v)) moveTaskToBack(true); });
    }

    @Override
    protected void onDestroy() {
        if (current == this) current = null;
        if (overlayDialog != null) overlayDialog.dismiss();
        if (guideDialog != null) guideDialog.dismiss();
        if (isFinishing()) BasBoloService.stop(this);
        voice.shutdown();
        web.destroy();
        super.onDestroy();
    }
}

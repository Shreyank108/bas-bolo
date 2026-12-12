package app.basbolo;

import android.Manifest;
import android.app.Activity;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognitionService;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Log;
import android.webkit.JavascriptInterface;
import android.webkit.WebView;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;

/**
 * Android's speech services for the web app, exposed to JavaScript as window.BasBoloNative.
 * assets/bb-native.js wraps these calls in the browser's SpeechRecognition / speechSynthesis shape.
 * Events go back to the page as __bbNative.rec(id, type, data) and __bbNative.tts(id, type).
 *
 * Which recognizer: many phones (Android 13+) default to Google's on-device engine, which hears nothing
 * in Hindi unless its offline Hindi pack is installed (it returns empty results). So we use, in order:
 *   1. the Google app's online recognizer (what Chrome uses),
 *   2. the phone's default recognizer,
 *   3. Google's own "speak now" popup (only while the app is on screen).
 * An engine that fails outright is skipped for the rest of the run.
 */
final class NativeVoice {
    static final String TAG = "BasBolo";

    private final MainActivity act;
    private final WebView web;
    private final Handler main = new Handler(Looper.getMainLooper());
    private boolean dead;
    boolean foreground = true;

    // listening
    private final List<ComponentName> engines = new ArrayList<>(); // null = the phone's default recognizer
    private int engine;                       // index into engines; == size() means "use the popup"
    private SpeechRecognizer recognizer;
    private int recId;                        // the session Android is listening for (0 = none)
    private boolean heardSomething;           // this session got speech or partial text
    private float loudest;                    // highest mic level this session
    private int retries;                      // silent engine switches within this session
    private int engineFailures;               // errors in a row from the current engine
    private int deafInARow;                   // sessions in a row where someone spoke but the engine returned nothing
    private String lang = "hi-IN";
    private int maxAlts = 5;
    private boolean interim = true;
    private int pendingId;                    // a session waiting for the mic permission
    private boolean askingPermission;
    private int popupId;                      // a session using the popup

    // speaking
    private final TextToSpeech tts;
    private boolean ttsReady, ttsFailed;
    private final List<Object[]> ttsWaiting = new ArrayList<>();
    private String ttsLang = "";

    NativeVoice(MainActivity act, WebView web) {
        this.act = act;
        this.web = web;
        findEngines();
        tts = new TextToSpeech(act, status -> main.post(() -> {
            if (status == TextToSpeech.SUCCESS) ttsReady = true; else ttsFailed = true;
            for (Object[] w : ttsWaiting) speakNow((Integer) w[0], (String) w[1], (String) w[2], (Double) w[3], (Double) w[4]);
            ttsWaiting.clear();
        }));
        tts.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override public void onStart(String uid) { main.post(() -> emitTts(uid, "start")); }
            @Override public void onDone(String uid) { main.post(() -> emitTts(uid, "end")); }
            @Override public void onStop(String uid, boolean interrupted) { main.post(() -> emitTts(uid, "end")); }
            @SuppressWarnings("deprecation")
            @Override public void onError(String uid) { main.post(() -> emitTts(uid, "error")); }
            @Override public void onError(String uid, int code) { main.post(() -> emitTts(uid, "error")); }
        });
    }

    private void findEngines() {
        PackageManager pm = act.getPackageManager();
        List<ResolveInfo> found = pm.queryIntentServices(new Intent(RecognitionService.SERVICE_INTERFACE), 0);
        // Online Google first (same service Chrome uses), then "Speech Services by Google" (falls back to the
        // network when the offline Hindi pack is missing), then whatever the phone has set as default.
        for (String pkg : new String[]{"com.google.android.googlequicksearchbox", "com.google.android.tts"}) {
            for (ResolveInfo ri : found) {
                if (ri.serviceInfo != null && pkg.equals(ri.serviceInfo.packageName)) {
                    engines.add(new ComponentName(ri.serviceInfo.packageName, ri.serviceInfo.name));
                    break;
                }
            }
        }
        String def = null;
        try { def = android.provider.Settings.Secure.getString(act.getContentResolver(), "voice_recognition_service"); }
        catch (RuntimeException ignored) { }
        ComponentName defName = def == null || def.isEmpty() ? null : ComponentName.unflattenFromString(def);
        if (!found.isEmpty() && (defName == null || !engines.contains(defName))) engines.add(null);
        Log.i(TAG, "speech engines: " + engines + " (of " + found.size() + " installed)");
    }

    /* =================== JavaScript API: listening =================== */

    @JavascriptInterface
    public void listen(int id, String lang, int maxAlts, boolean interim) {
        main.post(() -> {
            this.lang = lang == null || lang.isEmpty() ? "hi-IN" : lang;
            this.maxAlts = Math.max(1, maxAlts);
            this.interim = interim;
            retries = 0;
            quiet = false;
            startListening(id);
        });
    }

    /**
     * Listening while Bas Bolo is still speaking, to hear the person talk over it (barge-in). The recognizer also hears
     * Bas Bolo; the page compares the words with what is being said. Such a session never switches engines (Bas Bolo's
     * own voice is not a sign that an engine is deaf) and never opens the speech popup.
     */
    @JavascriptInterface
    public void listenQuiet(int id, String lang, int maxAlts) {
        main.post(() -> {
            this.lang = lang == null || lang.isEmpty() ? "hi-IN" : lang;
            this.maxAlts = Math.max(1, maxAlts);
            this.interim = true;
            retries = 0;
            quiet = true;
            startListening(id);
        });
    }
    private boolean quiet;

    @JavascriptInterface
    public void stopListening(int id) {
        main.post(() -> { if (id == recId && recognizer != null) recognizer.stopListening(); });
    }

    @JavascriptInterface
    public void cancelListening(int id) {
        main.post(() -> {
            if (id == pendingId) pendingId = 0;
            if (id == popupId) popupId = 0;
            if (id == recId) { recId = 0; destroyRecognizer(); }
        });
    }

    /** Debug builds only: force a speech engine (index into the engine list; size = popup). */
    @JavascriptInterface
    public String debugEngine(int i) {
        if (!BuildConfig.DEBUG) return "";
        main.post(() -> { engine = i; engineFailures = 0; deafInARow = 0; });
        return engines + " -> " + i;
    }

    /** What Bas Bolo is doing now, for the floating bubble shown when the app is minimized. */
    @JavascriptInterface
    public void state(String said, String heard, boolean listening, boolean speaking, boolean thinking, boolean inApp, boolean guiding) {
        main.post(() -> act.onVoiceState(said, heard, listening, speaking, thinking, inApp, guiding));
    }

    /* =================== listening =================== */

    private boolean hasMic() {
        return act.checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED;
    }

    /** Asks for the microphone (and, on Android 13+, notifications) once, if not granted yet. */
    void askPermissions() {
        if (askingPermission) return;
        List<String> want = new ArrayList<>();
        if (!hasMic()) want.add(Manifest.permission.RECORD_AUDIO);
        if (Build.VERSION.SDK_INT >= 33 && act.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            want.add(Manifest.permission.POST_NOTIFICATIONS);
        }
        if (want.isEmpty()) return;
        askingPermission = true;
        act.requestPermissions(want.toArray(new String[0]), MainActivity.REQ_PERMS);
    }

    void onPermissionsResult() {
        askingPermission = false;
        int id = pendingId;
        pendingId = 0;
        if (id == 0) return;
        if (hasMic()) startListening(id);
        else finish(id, "not-allowed");
    }

    private void startListening(int id) {
        if (dead) return;
        if (!hasMic()) {
            pendingId = id;
            askPermissions();
            if (!askingPermission) { pendingId = 0; finish(id, "not-allowed"); }
            return;
        }
        destroyRecognizer();
        if (engine >= engines.size()) {
            if (quiet) { finish(id, "unsupported"); return; } // never cover the screen with a popup while speaking
            startPopup(id);
            return;
        }

        ComponentName which = engines.get(engine);
        recId = id;
        heardSomething = false;
        loudest = -100;
        try {
            recognizer = which == null ? SpeechRecognizer.createSpeechRecognizer(act)
                    : SpeechRecognizer.createSpeechRecognizer(act, which);
            recognizer.setRecognitionListener(new Listener(id, quiet));
            recognizer.startListening(recognizerIntent());
            Log.i(TAG, "listen #" + id + " with " + (which == null ? "default recognizer" : which.flattenToShortString()));
        } catch (RuntimeException e) {
            Log.w(TAG, "recognizer failed to start", e);
            recId = 0;
            destroyRecognizer();
            nextEngine(id, "start failed");
        }
    }

    private Intent recognizerIntent() {
        Intent i = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang);
        i.putExtra(RecognizerIntent.EXTRA_LANGUAGE_PREFERENCE, lang);
        i.putExtra(RecognizerIntent.EXTRA_ONLY_RETURN_LANGUAGE_PREFERENCE, false);
        i.putExtra(RecognizerIntent.EXTRA_PREFER_OFFLINE, false);
        i.putExtra(RecognizerIntent.EXTRA_MAX_RESULTS, maxAlts);
        i.putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, interim);
        i.putExtra(RecognizerIntent.EXTRA_CALLING_PACKAGE, act.getPackageName());
        // Older people pause between words; give them a little longer before the sentence counts as finished.
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 1500);
        i.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 2000);
        return i;
    }

    /** The current engine cannot work on this phone: drop it and try the next one in the same session. */
    private void nextEngine(int id, String why) {
        Log.w(TAG, "engine " + engine + " unusable (" + why + "), switching");
        engine++;
        engineFailures = 0;
        deafInARow = 0;
        if (++retries > engines.size() + 1) { finish(id, "unsupported"); return; }
        main.postDelayed(() -> { if (!dead && recId == 0 && popupId == 0) startListening(id); }, 150);
    }

    private void startPopup(int id) {
        Intent i = recognizerIntent();
        i.putExtra(RecognizerIntent.EXTRA_PROMPT, "Boliye…");
        if (!foreground) {
            // In the background the popup cannot open. Start over with the first engine next time instead of giving up.
            engine = 0; engineFailures = 0; deafInARow = 0;
            finish(id, "no-speech");
            return;
        }
        if (i.resolveActivity(act.getPackageManager()) == null) { finish(id, "unsupported"); return; }
        popupId = id;
        try {
            act.startActivityForResult(i, MainActivity.REQ_SPEECH_POPUP);
            emitRec(id, "start", "null");
        } catch (RuntimeException e) {
            popupId = 0;
            finish(id, "unsupported");
        }
    }

    void onPopupResult(int resultCode, Intent data) {
        int id = popupId;
        popupId = 0;
        if (id == 0) return;
        ArrayList<String> got = data == null ? null : data.getStringArrayListExtra(RecognizerIntent.EXTRA_RESULTS);
        if (resultCode == Activity.RESULT_OK && got != null && !got.isEmpty()) {
            emitRec(id, "final", new JSONArray(got).toString());
            finish(id, null);
        } else {
            finish(id, resultCode == Activity.RESULT_CANCELED ? "aborted" : "no-speech");
        }
    }

    /** The app went to the background without a foreground service: Android will cut the mic, so stop cleanly. */
    void cancelForBackground() {
        if (recId == 0) return;
        int id = recId;
        recId = 0;
        destroyRecognizer();
        finish(id, "aborted");
    }

    private void destroyRecognizer() {
        if (recognizer == null) return;
        try { recognizer.cancel(); recognizer.destroy(); } catch (RuntimeException ignored) { }
        recognizer = null;
    }

    private void finish(int id, String error) {
        if (error != null) emitRec(id, "error", JSONObject.quote(error));
        emitRec(id, "end", "null");
    }

    private final class Listener implements RecognitionListener {
        private final int id;
        private final boolean quietSession;
        Listener(int id, boolean quietSession) { this.id = id; this.quietSession = quietSession; }
        private boolean current() { return id == recId; }

        @Override public void onReadyForSpeech(Bundle b) { if (current()) emitRec(id, "start", "null"); }
        @Override public void onBeginningOfSpeech() { if (current()) heardSomething = true; }
        @Override public void onRmsChanged(float rms) { if (current() && rms > loudest) loudest = rms; }
        @Override public void onBufferReceived(byte[] buf) { }
        @Override public void onEndOfSpeech() { }
        @Override public void onEvent(int type, Bundle b) { if (BuildConfig.DEBUG) Log.i(TAG, "event " + type + " #" + id + ": " + dump(b)); }

        private List<String> lastHeard = new ArrayList<>(); // the latest words heard in this session

        @Override public void onPartialResults(Bundle b) {
            if (BuildConfig.DEBUG) Log.i(TAG, "partial bundle #" + id + ": " + dump(b));
            if (!current()) return;
            List<String> alts = withUnstable(b);
            if (alts.isEmpty()) return;
            heardSomething = true;
            lastHeard = alts;
            // Google's recognizers send the finished sentence here (final_result=true) and then an EMPTY onResults.
            if (b.getBoolean("final_result", false)) { done(alts); return; }
            emitRec(id, "partial", new JSONArray(alts).toString());
        }

        @Override public void onResults(Bundle b) {
            if (BuildConfig.DEBUG) Log.i(TAG, "results bundle #" + id + ": " + dump(b));
            if (!current()) return;
            List<String> alts = texts(b);
            if (alts.isEmpty()) alts = lastHeard;
            if (!alts.isEmpty()) { done(alts); return; }
            recId = 0;
            Log.i(TAG, "heard nothing #" + id + " (loudest " + loudest + " dB)");
            main.post(NativeVoice.this::destroyIdle);
            if (quietSession || !deaf(id)) finish(id, "no-speech");
        }

        private void done(List<String> alts) {
            recId = 0;
            Log.i(TAG, "heard #" + id + " (loudest " + loudest + " dB): " + alts);
            engineFailures = 0;
            deafInARow = 0;
            emitRec(id, "final", new JSONArray(alts).toString());
            finish(id, null);
            main.post(NativeVoice.this::destroyIdle);
        }

        @Override public void onError(int code) {
            if (!current()) return;
            // Words already came in before the error: use them rather than throw them away.
            if (!lastHeard.isEmpty() && code != SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS) { done(lastHeard); return; }
            recId = 0;
            Log.w(TAG, "recognizer error " + code + " on #" + id + " (heard something: " + heardSomething + ", loudest " + loudest + " dB)");
            main.post(NativeVoice.this::destroyIdle);
            if (quietSession) { finish(id, errorName(code)); return; } // barge-in watching: no engine decisions here
            if (code == 12 || code == 13 || code == 14) { nextEngine(id, "no Hindi, error " + code); return; }
            if (engineBroken(code) && ++engineFailures >= 2) { nextEngine(id, "error " + code + " twice"); return; }
            if ((code == SpeechRecognizer.ERROR_NO_MATCH || code == SpeechRecognizer.ERROR_SPEECH_TIMEOUT) && deaf(id)) return;
            if (code == SpeechRecognizer.ERROR_RECOGNIZER_BUSY && retries++ < 2) {
                main.postDelayed(() -> { if (recId == 0) startListening(id); }, 300);
                return;
            }
            finish(id, errorName(code));
        }
    }

    /**
     * Someone clearly spoke (the engine saw speech start, or the mic level was voice-loud) but nothing came back.
     * That is what an engine without Hindi does. Twice in a row: switch engines and listen again right away.
     * Returns true if it switched (the session continues).
     */
    private boolean deaf(int id) {
        boolean voiced = heardSomething || loudest >= VOICE_DB;
        if (!voiced) { deafInARow = 0; return false; }
        // Never leave the Google app's online recognizer this way: an empty answer there really means noise.
        ComponentName now = engine < engines.size() ? engines.get(engine) : null;
        if (now != null && "com.google.android.googlequicksearchbox".equals(now.getPackageName())) return false;
        // Never escalate to the popup this way: an empty answer twice is usually room noise or the TV, and the
        // popup covers the whole screen (on OnePlus it is even invisible and swallows every tap). The popup is
        // only for real engine errors (no Hindi pack, broken service), handled in onError.
        if (++deafInARow < 2 || engine + 1 >= engines.size()) return false;
        nextEngine(id, "heard a voice but understood nothing, twice");
        return true;
    }
    private static final float VOICE_DB = 5f; // Android's mic level scale: about -2 when silent, ~10 when talking

    // Errors that mean "this engine can't do it on this phone", not "the person was quiet".
    private static boolean engineBroken(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_CLIENT:
            case SpeechRecognizer.ERROR_SERVER:
            case 11: // ERROR_SERVER_DISCONNECTED
                return true;
            default:
                return false;
        }
    }

    private static String dump(Bundle b) {
        if (b == null) return "null";
        StringBuilder sb = new StringBuilder("{");
        for (String k : b.keySet()) {
            Object v = b.get(k);
            if (v instanceof float[]) v = java.util.Arrays.toString((float[]) v);
            sb.append(k).append('=').append(v).append("; ");
        }
        return sb.append('}').toString();
    }

    private void destroyIdle() { if (recId == 0) destroyRecognizer(); }

    /** Partial results: the settled words plus the words still being worked out, so the screen keeps up. */
    private static List<String> withUnstable(Bundle b) {
        List<String> stable = texts(b);
        ArrayList<String> un = b == null ? null : b.getStringArrayList("android.speech.extra.UNSTABLE_TEXT");
        String tail = un == null || un.isEmpty() || un.get(0) == null ? "" : un.get(0).trim();
        if (tail.isEmpty()) return stable;
        List<String> out = new ArrayList<>(stable);
        if (out.isEmpty()) out.add(tail); else out.set(0, (out.get(0) + " " + tail).trim());
        return out;
    }

    private static List<String> texts(Bundle b) {
        List<String> out = new ArrayList<>();
        ArrayList<String> got = b == null ? null : b.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        if (got != null) for (String s : got) if (s != null && !s.trim().isEmpty()) out.add(s.trim());
        return out;
    }

    // The same error names Chrome uses, so app.js handles them as it already does.
    private static String errorName(int code) {
        switch (code) {
            case SpeechRecognizer.ERROR_NO_MATCH:
            case SpeechRecognizer.ERROR_SPEECH_TIMEOUT:
            case SpeechRecognizer.ERROR_CLIENT:
                return "no-speech";
            case SpeechRecognizer.ERROR_AUDIO:
                return "audio-capture";
            case SpeechRecognizer.ERROR_INSUFFICIENT_PERMISSIONS:
                return "not-allowed";
            case 12:
            case 13:
                return "unsupported";
            default: // network, network timeout, server, busy, too many requests
                return "network";
        }
    }

    private void emitRec(int id, String type, String json) {
        js("window.__bbNative&&__bbNative.rec(" + id + ",'" + type + "'," + json + ")");
    }

    /* =================== speaking =================== */

    @JavascriptInterface
    public void speak(int id, String text, String lang, double rate, double pitch) {
        main.post(() -> {
            if (ttsReady || ttsFailed) speakNow(id, text, lang, rate, pitch);
            else ttsWaiting.add(new Object[]{id, text, lang, rate, pitch});
        });
    }

    @JavascriptInterface
    public void stopSpeaking() {
        main.post(() -> { ttsWaiting.clear(); if (ttsReady) tts.stop(); });
    }

    private void speakNow(int id, String text, String lang, double rate, double pitch) {
        if (dead) return;
        if (!ttsReady) { emitTts(String.valueOf(id), "error"); return; }
        if (!lang.equals(ttsLang)) { tts.setLanguage(Locale.forLanguageTag(lang)); ttsLang = lang; }
        tts.setSpeechRate((float) rate);
        tts.setPitch((float) pitch);
        if (tts.speak(text, TextToSpeech.QUEUE_ADD, null, String.valueOf(id)) != TextToSpeech.SUCCESS) {
            emitTts(String.valueOf(id), "error");
        }
    }

    private void emitTts(String uid, String type) {
        if (!uid.matches("\\d+")) return;
        js("window.__bbNative&&__bbNative.tts(" + uid + ",'" + type + "')");
    }

    /* =================== plumbing =================== */

    private void js(String code) {
        if (!dead) web.evaluateJavascript(code, null);
    }

    void shutdown() {
        dead = true;
        destroyRecognizer();
        tts.stop();
        tts.shutdown();
    }
}

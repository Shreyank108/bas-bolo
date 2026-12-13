package app.basbolo;

import android.content.Context;

/**
 * The language the person chose in the app (hindi / hinglish / english / kannada), sent by the page through
 * {@code BasBoloShop.setLang}. Used for the few words Android itself shows: the notification, the bubble's
 * "Screen dikhao" pill and the permission dialogs. Hindi and Hinglish keep the original Hinglish words.
 */
final class Lang {
    private static final String PREFS = "basbolo.lang";
    private Lang() {}

    static void set(Context c, String lang) {
        c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("lang", lang == null ? "hindi" : lang).apply();
    }

    static String get(Context c) {
        return c.getApplicationContext().getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("lang", "hindi");
    }

    /** The line in the chosen language: hinglish (also for Hindi), english, kannada. */
    static String t(Context c, String hinglish, String english, String kannada) {
        switch (get(c)) {
            case "english": return english;
            case "kannada": return kannada;
            default: return hinglish;
        }
    }
}

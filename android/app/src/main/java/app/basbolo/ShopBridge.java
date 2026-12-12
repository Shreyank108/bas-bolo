package app.basbolo;

import android.Manifest;
import android.content.ComponentName;
import android.database.Cursor;
import android.provider.ContactsContract;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.net.Uri;
import android.provider.Settings;
import android.text.TextUtils;
import android.webkit.JavascriptInterface;

import org.json.JSONArray;
import org.json.JSONObject;

/**
 * window.BasBoloShop: the conversation (app.js) opens real shopping apps and points at their buttons.
 * Everything that changes on the other app's screen comes back as __bbNative.shop(screen) / shopTap(tap).
 */
final class ShopBridge {
    static final String BLINKIT = "com.grofers.customerapp";
    static final String ZEPTO = "com.zeptoconsumerapp";
    static final String WHATSAPP = "com.whatsapp";
    static final String SWIGGY = "in.swiggy.android";
    /** Instamart's search link inside the Swiggy app; null until one is verified on a phone (then Instamart joins the comparison). */
    static final String INSTAMART_SEARCH = null;

    private final MainActivity act;

    ShopBridge(MainActivity act) { this.act = act; }

    private boolean installed(String pkg) {
        try { act.getPackageManager().getPackageInfo(pkg, 0); return true; }
        catch (PackageManager.NameNotFoundException e) { return false; }
    }

    static boolean guideOn(MainActivity act) {
        if (GuideService.instance != null) return true;
        String on = Settings.Secure.getString(act.getContentResolver(), Settings.Secure.ENABLED_ACCESSIBILITY_SERVICES);
        if (on == null) return false;
        String me = new ComponentName(act, GuideService.class).flattenToString();
        TextUtils.SimpleStringSplitter s = new TextUtils.SimpleStringSplitter(':');
        s.setString(on);
        for (String part : s) if (part.equalsIgnoreCase(me)) return true;
        return false;
    }

    /** {"guide": true/false, "apps": {"blinkit": true, "zepto": false}, "whatsapp": true} */
    @JavascriptInterface
    public String status() {
        try {
            JSONObject apps = new JSONObject().put("blinkit", installed(BLINKIT)).put("zepto", installed(ZEPTO))
                    .put("instamart", INSTAMART_SEARCH != null && installed(SWIGGY));
            return new JSONObject().put("guide", guideOn(act)).put("apps", apps).put("whatsapp", installed(WHATSAPP)).toString();
        } catch (Exception e) { return "{}"; }
    }

    /** Opens the shop straight on its search results for `query` (rule 1: we type the search). */
    @JavascriptInterface
    public boolean open(String app, String query) {
        String q = Uri.encode(query == null ? "" : query.trim());
        Intent i;
        if ("blinkit".equals(app)) {
            i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://blinkit.com/s/?q=" + q)).setPackage(BLINKIT);
        } else if ("zepto".equals(app)) {
            i = new Intent(Intent.ACTION_VIEW, Uri.parse("https://www.zeptonow.com/search?query=" + q)).setPackage(ZEPTO); // verified 12 Dec
        } else if ("instamart".equals(app) && INSTAMART_SEARCH != null) {
            i = new Intent(Intent.ACTION_VIEW, Uri.parse(INSTAMART_SEARCH + q)).setPackage(SWIGGY);
        } else return false;
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        try { act.startActivity(i); return true; }
        catch (RuntimeException e) {
            // no search link: at least open the app, and type the search there
            Intent launch = act.getPackageManager().getLaunchIntentForPackage("blinkit".equals(app) ? BLINKIT : "zepto".equals(app) ? ZEPTO : SWIGGY);
            if (launch == null) return false;
            act.startActivity(launch.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return true;
        }
    }

    /** Ring around a button by its key ("p0.add", "cart", "proceed"…); null or "" hides it. */
    @JavascriptInterface
    public void ring(String key) {
        GuideService g = GuideService.instance;
        if (g != null) g.ring(key == null || key.isEmpty() ? null : key);
    }

    @JavascriptInterface
    public void typeSearch(String text) {
        GuideService g = GuideService.instance;
        if (g != null) g.typeSearch(text);
    }

    @JavascriptInterface
    public void refresh() {
        GuideService g = GuideService.instance;
        if (g != null) g.refresh();
    }

    /** Bring Bas Bolo back to the front (end of a guide, or the person asked). */
    @JavascriptInterface
    public void back() {
        act.runOnUiThread(() -> act.startActivity(new Intent(act, MainActivity.class)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_REORDER_TO_FRONT)));
    }

    /** WhatsApp click-to-chat: the message is ready, the person presses Send themselves. */
    @JavascriptInterface
    public boolean whatsapp(String number, String text) {
        String digits = number == null ? "" : number.replaceAll("[^0-9]", "");
        if (digits.length() == 11 && digits.startsWith("0")) digits = digits.substring(1);
        if (digits.length() == 10) digits = "91" + digits;
        Uri u = Uri.parse("https://wa.me/" + digits + "?text=" + Uri.encode(text == null ? "" : text));
        Intent i = new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (installed(WHATSAPP)) i.setPackage(WHATSAPP);
        try { act.startActivity(i); return true; } catch (RuntimeException e) { return false; }
    }

    /* =================== calls =================== */

    @JavascriptInterface
    public boolean contactsAllowed() {
        return act.checkSelfPermission(Manifest.permission.READ_CONTACTS) == PackageManager.PERMISSION_GRANTED;
    }

    /** Android's own "allow contacts?" dialog; the answer comes back as __bbNative.contactsPerm(true/false). */
    @JavascriptInterface
    public void askContacts() { act.runOnUiThread(act::askContacts); }

    /** [{name, number}] of every contact with a phone number (read only when the person asks to call someone). */
    @JavascriptInterface
    public String contacts() {
        JSONArray out = new JSONArray();
        if (!contactsAllowed()) return out.toString();
        String[] cols = { ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME, ContactsContract.CommonDataKinds.Phone.NUMBER };
        try (Cursor c = act.getContentResolver().query(ContactsContract.CommonDataKinds.Phone.CONTENT_URI, cols, null, null,
                ContactsContract.CommonDataKinds.Phone.DISPLAY_NAME + " ASC")) {
            while (c != null && c.moveToNext() && out.length() < 4000) {
                String name = c.getString(0), num = c.getString(1);
                if (name == null || num == null) continue;
                out.put(new JSONObject().put("name", name).put("number", num));
            }
        } catch (Exception e) { /* no contacts app, or permission gone */ }
        return out.toString();
    }

    /** Opens the phone app with the number filled in. The person presses the green call button. */
    @JavascriptInterface
    public boolean dial(String number) {
        String n = number == null ? "" : number.replaceAll("[^0-9+]", "");
        if (n.isEmpty()) return false;
        try { act.startActivity(new Intent(Intent.ACTION_DIAL, Uri.parse("tel:" + n)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK)); return true; }
        catch (RuntimeException e) { return false; }
    }

    /* =================== maps =================== */
    static final String MAPS = "com.google.android.apps.maps";

    /** Google Maps with the route to `place` ready. The person presses Start themselves. */
    @JavascriptInterface
    public boolean maps(String place, String mode) {
        if (place == null || place.trim().isEmpty()) return false;
        String m = "walk".equals(mode) ? "walking" : "transit".equals(mode) ? "transit" : "driving";
        Uri u = Uri.parse("https://www.google.com/maps/dir/?api=1&destination=" + Uri.encode(place.trim()) + "&travelmode=" + m);
        Intent i = new Intent(Intent.ACTION_VIEW, u).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        if (installed(MAPS)) i.setPackage(MAPS);
        try { act.startActivity(i); return true; } catch (RuntimeException e) { return false; }
    }

    /** The welcome screens are done (or skipped). */
    @JavascriptInterface
    public void onboarded() { act.markOnboarded(); }

    @JavascriptInterface
    public void openGuideSettings() {
        act.runOnUiThread(act::askForGuide);
    }
}

package app.basbolo;

import android.graphics.Rect;
import android.view.accessibility.AccessibilityNodeInfo;

import org.json.JSONArray;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

/**
 * What is on a shopping app's screen, in words the conversation can use.
 *
 * screen: "results" (a product list), "sheet" (a pop-up with pack sizes), "cart", "payment" (we stop here),
 *         "secure" (a PIN/OTP/password field is visible: we read nothing), "login", "other".
 * products: name, size, price, how many are already in the cart, and keys for the ADD / + buttons.
 * keys ("p0.add", "cart", "proceed", "search", "b3"…) name buttons; the ring and tap matching use them.
 */
final class ShopScreen {
    String app = "", screen = "other", query = "", title = "";
    boolean secure;
    AccessibilityNodeInfo searchNode;
    final List<JSONObject> products = new ArrayList<>();
    JSONObject cart;
    final List<JSONObject> buttons = new ArrayList<>();
    /** Swiggy / Zomato food: restaurant cards on the results, dishes with their ADD on a menu. */
    final List<JSONObject> restos = new ArrayList<>();
    final List<JSONObject> dishes = new ArrayList<>();
    private final Map<String, Rect> rects = new LinkedHashMap<>();

    // Zepto puts a hair space between ₹ and the number
    private static final Pattern PRICE = Pattern.compile("₹[\\s\\u200a\\u2009\\u00a0]*([0-9][0-9,]*(?:\\.[0-9]+)?)");
    private static final Pattern SIZE = Pattern.compile("\\d\\s*(kg|g|gm|ml|l|ltr|litre|pc|pcs|piece|pieces|pack|units?)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern PAYMENT = Pattern.compile(
            "(select|choose) (a )?payment|payment (method|option)|pay (via|using|with)|upi id|net ?banking|credit card|debit card|cash on delivery|add (new )?card|wallets",
            Pattern.CASE_INSENSITIVE);
    private static final Pattern CART_SCREEN = Pattern.compile("bill (details|summary)|item total|to pay|grand total|delivery (charge|fee)|handling (charge|fee)|^checkout$|^(my|your) cart$|^cart$", Pattern.CASE_INSENSITIVE | Pattern.MULTILINE);
    private static final Pattern VIEW_CART = Pattern.compile("view cart|go to cart|^cart$", Pattern.CASE_INSENSITIVE);
    private static final Pattern PROCEED = Pattern.compile("proceed|place order|continue|checkout|click to pay|pay ₹|(select|choose) (delivery )?address|add (new )?address|login to proceed", Pattern.CASE_INSENSITIVE);
    // Blinkit's "Select delivery location" sheet with the saved addresses
    private static final Pattern ADDRESS = Pattern.compile("select (a |your )?(delivery )?(location|address)|saved addresses|choose (a )?delivery address", Pattern.CASE_INSENSITIVE);
    // food apps: "Replace cart items?" when the cart holds another restaurant's food, and the customise sheet's button
    private static final Pattern REPLACE = Pattern.compile("replace cart|items? already in (your )?cart|start (a )?new cart|discard (the |your )?(selection|cart)|cart contains (items|dishes) from|clear (the )?cart", Pattern.CASE_INSENSITIVE);
    private static final Pattern REPLACE_BTN = Pattern.compile("^(replace|yes,? (replace|start afresh|start new)|start afresh|yes)\\b", Pattern.CASE_INSENSITIVE);
    private static final Pattern ADD_ITEM = Pattern.compile("^(add item|add to cart|add \\d+ items?)", Pattern.CASE_INSENSITIVE);
    private static final Pattern FOOD_CART = Pattern.compile("bill (details|summary)|item total|to pay|grand total", Pattern.CASE_INSENSITIVE);
    private static final Pattern MINS = Pattern.compile("(\\d+)\\s*[-–]\\s*(\\d+)\\s*mins?|(\\d+)\\s*mins?", Pattern.CASE_INSENSITIVE);
    private static final Pattern RATING = Pattern.compile("^([1-5](\\.\\d)?)(\\s*\\(.*\\))?$");
    private static final Pattern LOGIN = Pattern.compile("enter (your )?(mobile|phone)|log ?in|sign ?in|continue with (phone|mobile)", Pattern.CASE_INSENSITIVE);

    static ShopScreen read(AccessibilityNodeInfo root, int screenH) {
        ShopScreen s = new ShopScreen();
        CharSequence pkg = root.getPackageName();
        s.app = appName(pkg == null ? "" : pkg.toString());
        List<AccessibilityNodeInfo> all = new ArrayList<>();
        collect(root, all, 0);

        StringBuilder words = new StringBuilder();
        for (AccessibilityNodeInfo n : all) {
            if (n.isPassword()) { s.secure = true; }
            if (n.isEditable() && s.searchNode == null && visible(n)) {
                s.searchNode = n;
                s.query = str(n.getText());
                s.put("search", n);
            }
            String own = own(n);
            if (!own.isEmpty() && visible(n)) words.append(own).append('\n');
        }
        if (s.secure) { s.screen = "secure"; s.products.clear(); return s; } // never look further on such a screen

        String text = words.toString();
        if ("zomato".equals(s.app) || "instamart".equals(s.app) && isSwiggyFood(all)) {
            s.readFood(all, screenH, text);
            return s;
        }
        if ("zepto".equals(s.app)) s.readZepto(all, screenH); else s.readProducts(all, screenH);
        s.readButtons(all, screenH);
        if (PAYMENT.matcher(text).find()) s.screen = "payment";
        // Blinkit's cart also lists "you might also like" products: its checkout bar decides
        else if (hasId(all, "cv_checkout_container") || hasId(all, "cl_cart_checkout")) s.screen = "cart";
        else if (!s.products.isEmpty()) s.screen = hasId(all, "touch_outside") ? "sheet" : "results";
        else if (ADDRESS.matcher(text).find() || hasId(all, "location_title")) s.screen = "address";
        else if (CART_SCREEN.matcher(text).find()) s.screen = "cart";
        else if (LOGIN.matcher(text).find()) s.screen = "login";
        if ("sheet".equals(s.screen)) {
            for (AccessibilityNodeInfo n : all) if ("tv_title".equals(id(n)) && own(n).contains(" - ")) { s.title = own(n); break; }
        }
        return s;
    }

    private void readProducts(List<AccessibilityNodeInfo> all, int screenH) {
        int i = 0;
        List<AccessibilityNodeInfo> seen = new ArrayList<>();
        for (AccessibilityNodeInfo n : all) {
            if (!"price".equals(id(n))) continue;
            AccessibilityNodeInfo card = cardOf(n);
            if (card == null || seen.contains(card)) continue;
            seen.add(card);
            Rect cr = new Rect();
            card.getBoundsInScreen(cr);
            AccessibilityNodeInfo stepper = find(card, "stepper");
            if (stepper == null) continue;
            Rect sr = new Rect();
            stepper.getBoundsInScreen(sr);
            if (sr.height() < 40 || sr.bottom > screenH) continue; // its button is not fully on screen
            try {
                String key = "p" + i++;
                JSONObject p = new JSONObject();
                p.put("key", key);
                p.put("name", text(find(card, "tv_name")));
                p.put("size", text(find(card, "tv_uom_title")));
                p.put("sub", text(find(card, "tv_uom_subtitle")));
                p.put("price", money(text(n)));
                p.put("mrp", money(text(find(card, "mrp"))));
                p.put("options", text(find(card, "tv_subtext_inside")));
                p.put("ad", "Ad".equals(text(find(card, "bottom_left_overlay"))));
                p.put("left", text(find(card, "inventory_info")));
                // The stepper is either a single "ADD" or "–  1  +".
                List<AccessibilityNodeInfo> taps = new ArrayList<>();
                clickables(stepper, taps);
                int qty = 0;
                AccessibilityNodeInfo add = null, plus = null, minus = null;
                // "ADD", or "ADD 2 options" when the product comes in packs (the 2 is not a quantity)
                for (AccessibilityNodeInfo t : taps) if (label(t, 30).trim().toUpperCase(java.util.Locale.ROOT).startsWith("ADD")) add = t;
                if (add == null) {
                    String num = digits(label(stepper, 40));
                    qty = num.isEmpty() ? 0 : Integer.parseInt(num.length() > 3 ? num.substring(0, 3) : num);
                    taps.sort((a, b) -> left(a) - left(b));
                    if (taps.size() >= 2) { minus = taps.get(0); plus = taps.get(taps.size() - 1); }
                    else plus = stepper;
                }
                p.put("qty", qty);
                p.put("inCart", add == null);
                put(key, card);
                if (add != null) put(key + ".add", add); else put(key + ".add", plus);
                if (minus != null) put(key + ".minus", minus);
                products.add(p);
            } catch (Exception ignored) { }
        }
    }

    /**
     * Zepto (React Native): every card has id "product-card-container<uuid>" and its button "product-card-add-button<uuid>".
     * Inside the card, in order: price, MRP, "₹x OFF", name, size, tags, "5 mins".
     */
    private void readZepto(List<AccessibilityNodeInfo> all, int screenH) {
        int i = 0;
        for (AccessibilityNodeInfo card : all) {
            if (!id(card).startsWith("product-card-container")) continue;
            Rect cr = new Rect();
            card.getBoundsInScreen(cr);
            if (cr.height() < 40 || cr.top >= screenH) continue;
            try {
                List<String> texts = new ArrayList<>();
                textsUnder(card, texts, 0);
                double price = 0, mrp = 0;
                String name = "", size = "";
                int qty = 0;
                boolean ad = false;
                for (String t : texts) {
                    if (t.startsWith("₹") && !t.toUpperCase(java.util.Locale.ROOT).contains("OFF")) {
                        if (price == 0) price = money(t); else if (mrp == 0) mrp = money(t);
                    } else if (t.toUpperCase(java.util.Locale.ROOT).contains("OFF") || t.matches("\\d+\\s*mins?")) {
                        // discount, delivery time
                    } else if (t.equalsIgnoreCase("Ad") || t.equalsIgnoreCase("Sponsored")) {
                        ad = true;
                    } else if (t.matches("\\d{1,2}")) {
                        qty = Integer.parseInt(t); // the number between – and + once it is in the cart
                    } else if (name.isEmpty()) {
                        name = t;
                    } else if (size.isEmpty() && SIZE.matcher(t).find()) {
                        size = t;
                    }
                }
                if (name.isEmpty() || price == 0) continue;
                AccessibilityNodeInfo addBtn = findPrefix(card, "product-card-add-button");
                AccessibilityNodeInfo plus = null, minus = null;
                List<AccessibilityNodeInfo> taps = new ArrayList<>();
                clickables(card, taps);
                for (AccessibilityNodeInfo t : taps) {
                    String d = str(t.getContentDescription()).toLowerCase(java.util.Locale.ROOT);
                    if (d.matches(".*(increase|increment|add one|add more|plus).*")) plus = t;
                    else if (d.matches(".*(decrease|decrement|remove|minus).*")) minus = t;
                }
                boolean addable = addBtn != null && str(addBtn.getContentDescription()).toLowerCase(java.util.Locale.ROOT).contains("add to cart");
                boolean inCart = !addable && (qty > 0 || plus != null);
                String key = "p" + i++;
                JSONObject p = new JSONObject();
                p.put("key", key); p.put("name", name); p.put("size", size); p.put("sub", "");
                p.put("price", price); p.put("mrp", mrp); p.put("options", ""); p.put("ad", ad); p.put("left", "");
                p.put("qty", inCart ? Math.max(qty, 1) : 0);
                p.put("inCart", inCart);
                put(key, card);
                AccessibilityNodeInfo button = addable ? addBtn : plus != null ? plus : addBtn;
                if (button != null) put(key + ".add", button);
                if (minus != null) put(key + ".minus", minus);
                products.add(p);
            } catch (Exception ignored) { }
        }
    }

    /* =================== Swiggy / Zomato food =================== */

    // Swiggy's food screens (search, restaurant menu, food cart), not Instamart's grocery ones
    private static boolean isSwiggyFood(List<AccessibilityNodeInfo> all) {
        for (AccessibilityNodeInfo n : all) {
            String i = id(n);
            if (i.equals("add_item_button") || i.equals("restaurant_item_container") || i.equals("restaurant_name") || i.equals("restaurant_title")
                    || i.equals("food_disc_toolbar_container") || i.equals("recommended_menu_item")) return true;
            if (own(n).matches("(?i)Showing results in Food")) return true;
        }
        return false;
    }

    private void readFood(List<AccessibilityNodeInfo> all, int screenH, String text) {
        app = "zomato".equals(app) ? "zomato" : "swiggy";
        readRestos(all, screenH);
        readDishes(all, screenH);
        readButtons(all, screenH);
        boolean replaceBtn = rects.containsKey("replace");
        // menus and results carry bank offers ("…with HDFC Credit Card"): payment words count only on other screens
        if (REPLACE.matcher(text).find() && replaceBtn) screen = "replace";
        else if (rects.containsKey("additem")) screen = "custom";
        else if (FOOD_CART.matcher(text).find() && dishes.size() < 3) screen = "cart";
        else if (!dishes.isEmpty()) screen = "menu";
        else if (!restos.isEmpty()) screen = "restos";
        else if (PAYMENT.matcher(text).find()) screen = "payment";
        else if (ADDRESS.matcher(text).find()) screen = "address";
        else if (LOGIN.matcher(text).find()) screen = "login";
        else if (searchNode != null) screen = "search";
    }

    /** Restaurant cards: a clickable box with a rating and a delivery time ("20-25 mins"). */
    private void readRestos(List<AccessibilityNodeInfo> all, int screenH) {
        List<AccessibilityNodeInfo> cards = new ArrayList<>();
        List<List<String>> textsOf = new ArrayList<>();
        // Swiggy's carousel cards are not clickable themselves (a child is): any box holding a name, a rating and a time
        for (AccessibilityNodeInfo n : all) {
            if (!visible(n) || n.getChildCount() == 0) continue;
            Rect r = new Rect();
            n.getBoundsInScreen(r);
            if (r.height() < 150 || r.bottom > screenH) continue;
            List<String> t = new ArrayList<>();
            ownsUnder(n, t, 0);
            if (t.size() > 25) continue; // a whole list, not one card
            boolean time = false, rating = false, name = false;
            for (String x : t) {
                String y = x.trim();
                if (MINS.matcher(y).find()) time = true;
                else if (RATING.matcher(y).matches()) rating = true;
                else if (nameLike(y)) name = true;
            }
            if (!time || !rating || !name) continue;
            cards.add(n); textsOf.add(t);
        }
        // a card inside a card: keep the inner one
        int i = 0;
        for (int c = 0; c < cards.size() && restos.size() < 8; c++) {
            Rect rc = new Rect();
            cards.get(c).getBoundsInScreen(rc);
            boolean outer = false;
            for (int d = 0; d < cards.size(); d++) {
                if (d == c) continue;
                Rect rd = new Rect();
                cards.get(d).getBoundsInScreen(rd);
                if (rc.contains(rd) && !rc.equals(rd)) { outer = true; break; }
            }
            if (outer) continue;
            boolean twin = false; // a box and its only child, same size: one card
            for (JSONObject k : restos) { Rect rk = rects.get(k.optString("key")); if (rc.equals(rk)) { twin = true; break; } }
            if (twin) continue;
            String name = text(find(cards.get(c), "list_item_title")), rating = "", time = "";
            boolean ad = false;
            for (String x : textsOf.get(c)) {
                String y = x.trim();
                Matcher m = MINS.matcher(y);
                if (time.isEmpty() && m.find()) { time = m.group(); continue; }
                if (rating.isEmpty() && RATING.matcher(y).matches()) { rating = y.replaceAll("\\s*\\(.*", ""); continue; }
                if (y.equalsIgnoreCase("ad") || y.equalsIgnoreCase("promoted") || y.equalsIgnoreCase("sponsored")) { ad = true; continue; }
                if (name.isEmpty() && nameLike(y)) name = y;
            }
            if (name.isEmpty()) continue;
            try {
                String key = "r" + i++;
                restos.add(new JSONObject().put("key", key).put("name", name).put("rating", rating).put("time", time).put("ad", ad));
                put(key, cards.get(c));
            } catch (Exception ignored) { }
        }
    }

    private static boolean nameLike(String y) {
        return y.length() >= 3 && !y.matches("(?i).*(off|₹|items|free delivery|flat|km\\b|•|deal|^ad$|promoted|sponsored).*") && !y.matches("[\\d.\\s()kK+]+");
    }

    /** A menu's dishes: every ADD button, with the dish name and price from its card. */
    private void readDishes(List<AccessibilityNodeInfo> all, int screenH) {
        List<AccessibilityNodeInfo> adds = new ArrayList<>();
        for (AccessibilityNodeInfo n : all) {
            if (!n.isClickable() || !visible(n)) continue;
            String l = label(n, 20).trim();
            if (!l.matches("(?i)add|add button|add\\s*\\+|\\+\\s*add")) continue;
            Rect r = new Rect();
            n.getBoundsInScreen(r);
            if (r.bottom > screenH || r.height() < 40) continue;
            boolean inside = false;
            for (AccessibilityNodeInfo a : adds) { Rect ra = new Rect(); a.getBoundsInScreen(ra); if (ra.contains(r)) { inside = true; break; } }
            if (inside) continue;
            adds.removeIf(a -> { Rect ra = new Rect(); a.getBoundsInScreen(ra); return r.contains(ra); }); // keep the outer button
            adds.add(n);
        }
        int i = 0;
        for (AccessibilityNodeInfo add : adds) {
            AccessibilityNodeInfo card = add.getParent(), nameNode = null;
            for (int up = 0; card != null && up < 12; up++, card = card.getParent()) {
                if (holdsOther(card, add, adds)) { card = null; break; } // climbed past this dish's own card
                nameNode = find(card, "dish_name");
                if (nameNode == null) nameNode = find(card, "title");
                if (nameNode == null) nameNode = find(card, "item_name");
                if (nameNode != null) break;
            }
            if (card == null || nameNode == null) continue;
            String name = own(nameNode);
            if (name.isEmpty()) continue;
            List<String> t = new ArrayList<>();
            ownsUnder(card, t, 0);
            double price = 0;
            boolean custom = false;
            for (String x : t) {
                if (x.toLowerCase(java.util.Locale.ROOT).contains("customi")) custom = true;
                if (price == 0 && x.contains("₹") && !x.matches("(?i).*(above|off|order).*")) price = money(x);
            }
            try {
                String key = "d" + i++;
                dishes.add(new JSONObject().put("key", key).put("name", name).put("price", price).put("custom", custom));
                put(key, card);
                put(key + ".add", add);
            } catch (Exception ignored) { }
        }
    }

    private static boolean holdsOther(AccessibilityNodeInfo box, AccessibilityNodeInfo mine, List<AccessibilityNodeInfo> adds) {
        Rect b = new Rect();
        box.getBoundsInScreen(b);
        for (AccessibilityNodeInfo a : adds) {
            if (a.equals(mine)) continue;
            Rect r = new Rect();
            a.getBoundsInScreen(r);
            if (b.contains(r)) return true;
        }
        return false;
    }

    // own words (text, or content description) of every node under n, in order
    private static void ownsUnder(AccessibilityNodeInfo n, List<String> out, int depth) {
        if (n == null || depth > 10 || out.size() > 40) return;
        String o = own(n);
        if (!o.isEmpty() && !o.matches("[\\uE000-\\uF8FF\\s]+")) out.add(o);
        for (int i = 0; i < n.getChildCount(); i++) ownsUnder(n.getChild(i), out, depth + 1);
    }

    private static void textsUnder(AccessibilityNodeInfo n, List<String> out, int depth) {
        if (n == null || depth > 8 || out.size() > 30) return;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo c = n.getChild(i);
            if (c == null) continue;
            String t = str(c.getText());
            if (!t.isEmpty() && !c.isPassword()) out.add(t);
            textsUnder(c, out, depth + 1);
        }
    }

    private static AccessibilityNodeInfo findPrefix(AccessibilityNodeInfo n, String prefix) {
        if (n == null) return null;
        if (id(n).startsWith(prefix)) return n;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo f = findPrefix(n.getChild(i), prefix);
            if (f != null) return f;
        }
        return null;
    }

    private void readButtons(List<AccessibilityNodeInfo> all, int screenH) {
        int i = 0;
        int addr = 0;
        android.graphics.Rect br = new android.graphics.Rect();
        for (AccessibilityNodeInfo n : all) {
            if (!visible(n)) continue;
            // WhatsApp's call menu (Voice call / Video call) is a pop-up whose rows are not marked clickable
            boolean menuRow = !n.isClickable() && "whatsapp".equals(app) && label(n, 30).matches("(?i)(video|voice) call|वीडियो कॉल|वॉइस कॉल");
            if (!n.isClickable() && !menuRow) continue;
            String l = label(n, 60);
            String nid = id(n).toLowerCase(java.util.Locale.ROOT);
            // WhatsApp's call buttons live in the top bar (and its pop-up menu just below it). A chat also shows old
            // calls as messages ("Video call · No answer"), lower down: never ring those, tapping one calls back.
            n.getBoundsInScreen(br);
            boolean waTop = screenH <= 0 || br.top < screenH * 0.3;
            // WhatsApp's video button and the dialer's green button, by id too (the label changes with the phone's language)
            if (l.isEmpty() && (nid.contains("video_call") || nid.contains("voice_call") || nid.contains("call_button") || nid.equals("send"))) l = nid;
            if (l.isEmpty() || l.startsWith("\\u") || l.length() < 2) continue;
            String key = null;
            if (cart == null && VIEW_CART.matcher(l).find()) {
                key = "cart";
                try {
                    cart = new JSONObject();
                    cart.put("label", l);
                    Matcher m = PRICE.matcher(l);
                    if (m.find()) cart.put("total", money(m.group()));
                    Matcher c = Pattern.compile("(\\d+) items?", Pattern.CASE_INSENSITIVE).matcher(l);
                    if (c.find()) cart.put("items", Integer.parseInt(c.group(1)));
                } catch (Exception ignored) { }
            } else if ("whatsapp".equals(app) && !rects.containsKey("send") && (l.matches("(?i)send|भेजें|भेजो") || nid.equals("send"))) {
                key = "send"; // the person presses it: we never send a message for them
            } else if ("whatsapp".equals(app) && !rects.containsKey("video") && waTop && (l.matches("(?i)video ?call|वीडियो कॉल") || nid.contains("video_call"))) {
                key = "video";
            } else if ("whatsapp".equals(app) && !rects.containsKey("voice") && waTop && (l.matches("(?i)(voice|audio) call|वॉइस कॉल") || nid.contains("voice_call") || nid.contains("audio_call"))) {
                key = "voice";
            } else if ("whatsapp".equals(app) && !rects.containsKey("callmenu") && waTop && l.matches("(?i)call|कॉल")) {
                key = "callmenu"; // newer WhatsApp: one call button that opens Voice call / Video call
            } else if (("swiggy".equals(app) || "zomato".equals(app)) && !rects.containsKey("additem") && ADD_ITEM.matcher(l).find()) {
                key = "additem"; // the customise sheet's "Add item ₹269"
            } else if (("swiggy".equals(app) || "zomato".equals(app)) && !rects.containsKey("replace") && REPLACE_BTN.matcher(l).find()) {
                key = "replace";
            } else if (find(n, "location_title") != null && addr < 4) {
                key = "addr" + addr++; // a saved address; its label starts with its name ("Home")
            } else if ("dialer".equals(app) && !rects.containsKey("dial") && (l.matches("(?i)(dial|call|voice call|make call|place call|कॉल करें|कॉल)") || nid.contains("dialpad_voice_call_button") || nid.equals("dialpad_floating_action_button"))) {
                key = "dial";
            } else if ("maps".equals(app) && !rects.containsKey("start") && l.matches("(?i)(start|start navigation|navigate|शुरू करें|शुरू|आरंभ करें)")) {
                key = "start";
            } else if (!"whatsapp".equals(app) && !"maps".equals(app) && PROCEED.matcher(l).find() && !l.toLowerCase().contains("browsing")
                    // a real button: short label, not a whole-screen container ("Navigate up Checkout Search … Shipment of 2 items")
                    && l.length() <= 40 && (screenH <= 0 || br.height() < screenH * 0.2)
                    // the checkout button sits at the bottom; the title bar ("Navigate up Checkout Search Share") is at the
                    // top. Of all the matches, keep the lowest one on screen.
                    && (!rects.containsKey("proceed") || br.top > rects.get("proceed").top)) {
                if (rects.containsKey("proceed")) { // replace the higher match
                    rects.remove("proceed");
                    for (int k = buttons.size() - 1; k >= 0; k--) if ("proceed".equals(buttons.get(k).optString("key"))) buttons.remove(k);
                }
                key = "proceed";
            }
            if (key == null) key = "b" + i++;
            if (rects.containsKey(key)) continue;
            put(key, n);
            if (buttons.size() < 40) {
                try { buttons.add(new JSONObject().put("key", key).put("label", l)); } catch (Exception ignored) { }
            }
        }
    }

    /* =================== output =================== */

    String json() {
        try {
            JSONObject o = new JSONObject();
            o.put("app", app);
            o.put("screen", screen);
            if (secure) return o.toString();
            o.put("query", query);
            if (!title.isEmpty()) o.put("title", title);
            o.put("products", new JSONArray(products));
            o.put("cart", cart == null ? JSONObject.NULL : cart);
            o.put("buttons", new JSONArray(buttons));
            if (!restos.isEmpty()) o.put("restos", new JSONArray(restos));
            if (!dishes.isEmpty()) o.put("dishes", new JSONArray(dishes));
            return o.toString();
        } catch (Exception e) {
            return "{}";
        }
    }

    Rect rect(String key) { return rects.get(key); }

    /** The smallest named button under a point (what the person just tapped). */
    String keyAt(int x, int y) {
        String best = null;
        int area = Integer.MAX_VALUE;
        for (Map.Entry<String, Rect> e : rects.entrySet()) {
            Rect r = e.getValue();
            if (r.contains(x, y) && r.width() * r.height() < area) { area = r.width() * r.height(); best = e.getKey(); }
        }
        return best;
    }

    private void put(String key, AccessibilityNodeInfo n) {
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        rects.put(key, r);
    }

    /* =================== node helpers =================== */

    static String appName(String pkg) {
        switch (pkg) {
            case "com.grofers.customerapp": return "blinkit";
            case "com.zeptoconsumerapp": return "zepto";
            case "in.swiggy.android": return "instamart"; // Swiggy's food screens are told apart in read() ("swiggy")
            case "com.application.zomato": return "zomato";
            case "com.whatsapp": return "whatsapp";
            case "com.google.android.apps.maps": return "maps";
            case "in.amazon.mShop.android.shopping": return "amazon";
            case "com.google.android.dialer": case "com.android.dialer": case "com.android.contacts":
            case "com.samsung.android.dialer": case "com.oplus.dialer": case "com.coloros.dialer": return "dialer";
            default: return pkg;
        }
    }

    private static void collect(AccessibilityNodeInfo n, List<AccessibilityNodeInfo> out, int depth) {
        if (n == null || depth > 40 || out.size() > 1500) return;
        out.add(n);
        for (int i = 0; i < n.getChildCount(); i++) collect(n.getChild(i), out, depth + 1);
    }

    private static AccessibilityNodeInfo cardOf(AccessibilityNodeInfo price) {
        AccessibilityNodeInfo p = price.getParent();
        for (int up = 0; p != null && up < 5; up++, p = p.getParent()) {
            if (find(p, "stepper") != null) return p;
        }
        return null;
    }

    private static AccessibilityNodeInfo find(AccessibilityNodeInfo n, String id) {
        if (n == null) return null;
        if (id.equals(id(n))) return n;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo f = find(n.getChild(i), id);
            if (f != null) return f;
        }
        return null;
    }

    private static boolean hasId(List<AccessibilityNodeInfo> all, String id) {
        for (AccessibilityNodeInfo n : all) if (id.equals(id(n))) return true;
        return false;
    }

    private static void clickables(AccessibilityNodeInfo n, List<AccessibilityNodeInfo> out) {
        if (n == null) return;
        for (int i = 0; i < n.getChildCount(); i++) {
            AccessibilityNodeInfo c = n.getChild(i);
            if (c == null) continue;
            if (c.isClickable()) out.add(c);
            clickables(c, out);
        }
    }

    static String id(AccessibilityNodeInfo n) {
        String r = n == null ? null : n.getViewIdResourceName();
        if (r == null) return "";
        int slash = r.lastIndexOf('/');
        return slash < 0 ? r : r.substring(slash + 1);
    }

    private static String own(AccessibilityNodeInfo n) {
        if (n.isPassword()) return "";
        String t = str(n.getText());
        return t.isEmpty() ? str(n.getContentDescription()) : t;
    }

    /** A button's words: its own, or its children's (never a password field's). */
    static String label(AccessibilityNodeInfo n, int max) {
        StringBuilder sb = new StringBuilder();
        gather(n, sb, max, 0);
        return sb.toString().trim();
    }

    private static void gather(AccessibilityNodeInfo n, StringBuilder sb, int max, int depth) {
        if (n == null || sb.length() >= max || depth > 6) return;
        String o = own(n);
        if (!o.isEmpty() && !o.matches("[\\uE000-\\uF8FF\\s]+")) { if (sb.length() > 0) sb.append(' '); sb.append(o); }
        if (!o.isEmpty() && depth == 0) return;
        for (int i = 0; i < n.getChildCount(); i++) gather(n.getChild(i), sb, max, depth + 1);
    }

    private static String text(AccessibilityNodeInfo n) { return n == null ? "" : own(n); }

    private static String str(CharSequence c) { return c == null ? "" : c.toString().trim(); }

    private static boolean visible(AccessibilityNodeInfo n) {
        if (!n.isVisibleToUser()) return false;
        Rect r = new Rect();
        n.getBoundsInScreen(r);
        return r.width() > 4 && r.height() > 4;
    }

    private static int left(AccessibilityNodeInfo n) { Rect r = new Rect(); n.getBoundsInScreen(r); return r.left; }

    private static String digits(String s) { return s.replaceAll("[^0-9]", ""); }

    private static double money(String s) {
        Matcher m = PRICE.matcher(s == null ? "" : s);
        if (!m.find()) return 0;
        try { return Double.parseDouble(m.group(1).replace(",", "")); } catch (NumberFormatException e) { return 0; }
    }
}

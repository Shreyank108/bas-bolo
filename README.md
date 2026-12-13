# Bas Bolo — technology that adapts to people, not the other way round

**Bas Bolo** is a voice-first helper for Indian parents and grandparents, and for anyone using an app for the first time. They speak in Hindi or Hinglish; Bas Bolo understands, compares prices, and walks them through the app one tap at a time, with a pulsing highlight on the exact button to press. They never have to read or type.

Built for **India Runs on Voice — Scaler × Wispr Flow (Build for Bharat)**.

## Run it

```bash
docker compose up
```

Open **http://localhost:8080** in **Google Chrome** (desktop or Android) and allow the microphone.

- Two containers start: `web` (nginx serving the app) and `api` (natural Hindi voice + Claude understanding).
- Optional: `PORT=3000 docker compose up` to use another port.
- Without Docker: serve the `app/` folder with any static server, e.g. `python3 -m http.server 8080 -d app`. Everything works with the device's own Hindi voice and the built-in rules.

### Environment variables

| Variable | Needed? | What it does |
|---|---|---|
| `ANTHROPIC_API_KEY` | Optional | Turns on Claude (`claude-opus-5-5`): Bas Bolo understands any product or question, and searches the web for real products and current prices in India. Put it in a `.env` file next to `docker-compose.yml` (see `.env.example`); on Vercel, add it under Project → Settings → Environment Variables. |
| `PORT` | Optional | Host port for the web app (default 8080). |

**Without a key, nothing breaks:** `docker compose up` still starts the full app, which then uses its built-in Hinglish rules and a small sample catalogue (copy, pen, chai patti).

### How the understanding works

Rules first, Claude second. Yes/no, numbers, budgets, "ruko", "wapas", PIN/OTP and every step inside the shopping app are handled by fast rules in the browser ([app/brain.js](app/brain.js)). Only what the rules don't understand goes to Claude ([app/api/brain.py](app/api/brain.py)): a product they name ("ghar ki chappal"), an open question ("baarish mein phislegi to nahi?"), or something out of scope. During "bas ek minute dijiye", Claude uses web search to find 2–3 real products within the budget, with typical prices, ratings, one plus and one minus each. Claude's answers come back in Roman Hinglish for the screen and in Devanagari for the voice. Safety does not depend on the model: the app itself never asks for a PIN or OTP and never pays.

### The voice

Bas Bolo speaks with **Swara**, a natural neural Hindi voice (`hi-IN-SwaraNeural`), through the open-source [`edge-tts`](https://github.com/rany2/edge-tts) package. It uses Microsoft Edge's free read-aloud service, so no key is needed. The service lives in [app/api/tts.py](app/api/tts.py). It runs in the `api` container under Docker and as a serverless function on Vercel.
Every sentence is turned into Devanagari before it is spoken ([app/voice.js](app/voice.js)), because Hindi voices read Roman Hinglish like English. The screen keeps the Roman text.
If the voice service can't be reached, the app falls back to the best Hindi voice on the device.

## Android app (APK)

The same app also runs as an installable Android app (`android/`). It needs no Chrome and no https link, and it uses the phone's own Hindi speech services.

```bash
cd android
./gradlew assembleLiteRelease assembleFullRelease   # needs JDK 17+ and the Android SDK (Android Studio has both)
adb install -r app/build/outputs/apk/full/release/app-full-release.apk
```

On a Mac with Android Studio: `export JAVA_HOME="/Applications/Android Studio.app/Contents/jbr/Contents/Home"` and `export ANDROID_HOME=~/Library/Android/sdk` first.

**Two editions, same code, same package:**
- **Lite**: no accessibility service. This is the APK to share on WhatsApp or from the website: Play Protect blocks installing apps that declare an accessibility service when they come from a file. Lite uses the demo shops and spoken steps instead of the ring inside other apps.
- **Full**: with the accessibility service (the yellow ring inside Blinkit, Zepto, WhatsApp, Maps). Install it over USB, or later through the Play Store. On Android 13+, the app explains how to turn on "Allow restricted settings" if the switch is greyed out.

The release key is kept outside the repo: `BASBOLO_STORE_FILE`, `BASBOLO_STORE_PASSWORD`, `BASBOLO_KEY_ALIAS`, `BASBOLO_KEY_PASSWORD` in `~/.gradle/gradle.properties`. Without them, release builds use the debug key.

**Meri jaankari** (profile page): the button on the home screen, or say "meri jaankari". It shows the name, age, language and helper, and each one can be changed by tapping or by voice. Nothing is saved until "Save karein" is pressed.

How it works:
- The web app in `app/` is packaged inside the APK unchanged and served from local storage, so the screens load with no network.
- Android's WebView has no speech recognition. [`bb-native.js`](android/app/src/main/assets/bb-native.js) gives the page the same `SpeechRecognition` and `speechSynthesis` APIs, backed by Android's `SpeechRecognizer` (hi-IN) and `TextToSpeech` ([NativeVoice.java](android/app/src/main/java/app/basbolo/NativeVoice.java)).
- Which recognizer: many phones default to Google's on-device engine, which hears nothing in Hindi without its offline Hindi pack (it returns empty results). Bas Bolo prefers the Google app's online recognizer, then "Speech Services by Google", then the phone's default. If someone clearly spoke twice and nothing came back, it switches to the next one, and finally to Google's own "speak now" popup.
- The natural Swara voice and Claude still come from `/api/tts` and `/api/brain` on the deployed site (default `https://bas-bolo-app.vercel.app`; change it with `-PbasBoloOrigin=https://…`). Without the network, the app falls back to the phone's Hindi voice and the built-in rules.
- **Works when minimized.** A foreground service of type microphone (with a "Bas Bolo aapke saath hai" notification and a "Band karein" button) keeps the mic allowed in the background. A floating bubble over other apps shows what Bas Bolo said: tap = talk, long press = open, drag = move. When the step-by-step guide starts, Bas Bolo comes back to the front by itself. While minimized, the WebView is kept "visible" ([AwakeWebView.java](android/app/src/main/java/app/basbolo/AwakeWebView.java)), because Android otherwise stops the page's timers and the conversation freezes halfway.
- Permissions, asked once, in this order: microphone, notifications, display over other apps (explained in Hinglish first), and ignore battery optimisation, so phones that kill background apps (Xiaomi, Vivo, Oppo, Realme…) leave Bas Bolo running.
- Back does not close a conversation halfway; it only moves the app to the background.
- **Real Blinkit, with the yellow ring.** In the Android app, sabzi and the catalogue items are looked up in the real Blinkit app (if it is installed), not in the demo shops. An accessibility service ([GuideService.java](android/app/src/main/java/app/basbolo/GuideService.java), "Bas Bolo: button dikhana") reads Blinkit's screen ([ShopScreen.java](android/app/src/main/java/app/basbolo/ShopScreen.java)) and draws the pulsing ring ([RingView.java](android/app/src/main/java/app/basbolo/RingView.java)). Bas Bolo opens Blinkit on its search results, reads out the two cheapest matching products for the amount asked for (ads and things like ketchup are left out; [app/realshop.js](app/realshop.js)), and then rings ADD, then + until there are enough packs, then View cart. It stops at the cart. The person taps every button. The service only watches Blinkit, Zepto, Instamart and WhatsApp; it never taps, and on a screen with a password box it reads nothing and hides the ring.
- **WhatsApp to the helper.** At the end, Bas Bolo offers to prepare the list for the helper from the welcome screens (`https://wa.me/91<number>?text=…`). WhatsApp opens with the text filled in; the person presses Send.
- **Backup.** With no Blinkit app, no accessibility permission or no internet, the demo shops (Jhatpat, Turant, Pados ki Dukaan) and the made-up Bazaar app are used instead.
- **One-time welcome** ([app/onboarding.js](app/onboarding.js)): 3 steps (language; name and age; who to ask for help and their WhatsApp number). Everything can be said, and each answer is read back ("Aapne Kamla kaha. Sahi hai?"). The answers are saved only on the phone. The other permissions (bubble, ring, battery) are asked only after the welcome.
- Debugging on a phone: `adb logcat -s BasBolo` shows which recognizer is used, the mic level and what was heard.

> **Why Chrome?** Bas Bolo uses the browser's Web Speech API (`hi-IN`). Speech recognition works in Chrome and Edge, not Firefox or Brave (Brave blocks Google's speech service; the app says so).
> **Why localhost or https?** Browsers only allow the microphone on secure pages. On a phone, open the deployed https link, not `http://192.168.x.x`.
> **No mic?** Tap ⌨ (top right) to type what you would say. That box is only for testing.

## The three rules

1. **What we can do, we do.** Understand the request, look around within the budget, compare quality, and type the search for you.
2. **Where we can't, we walk with you.** Bas Bolo opens the other app, shrinks into a floating helper, and guides one tap at a time. Stuck? It switches on **"Mujhe dikhao"**: a yellow ring around the exact button.
3. **Where we shouldn't, we say so honestly.** Bas Bolo stops before payment and never asks for a PIN, OTP or card number.

## Core flow (try it)

The home screen shows three ready flows next to the big mic. Tap one, or just say it. All three work without any API key.

| Card | Say | What happens |
|---|---|---|
| 🍅 Sabzi mangwaiye | "Ek kilo tamatar chahiye" | Price table across three shops → cheapest shop's app opens → guided to checkout, stops before payment |
| 📹 Pote ko video call | "Raju ko video call karni hai" | The made-up "Baat-Cheet" calling app opens → find Raju → camera button (not the phone one) → call → red button to end |
| 📒 Copy khareediye | "Notebook mangwaani thi" | Budget → options → quality advice → guided order |

The video call shows that Bas Bolo is not a shopping app: the same guide (voice + floating helper + "Mujhe dikhao" ring) works in any app.

**1. Sabzi, compared across three shops** (the Round 1 story)

> **You:** "Mummy ko tamatar chahiye" → *"Theek hai, tamatar. Kitna chahiye?"*
> **You:** "Dedh kilo" → *"Ji zaroor, bas ek minute. Teen dukaanon mein daam dekh raha hoon."* → price table: Jhatpat ₹30 (10 min), Turant ₹36, Pados ki Dukaan ₹39
> *"Jhatpat par sabse sasta hai… Kya main Jhatpat kholoon?"* → **You:** "Haan" → the Jhatpat app opens, search typed for you → the right box → cart → checkout → **stops before payment**.

Shop names and prices are made-up sample data (marked "namuna daam" and "DEMO" in the app).

**2. Anything else: budget, honest advice, then the guide**

> **Bas Bolo:** *"Namaste ji! Aaj main aapki kya seva kar sakta hoon?"*
> **You:** "Notebook mangwaani thi" → *"Theek hai, copy. Kitne rupaye tak ki dekhoon?"*
> **You:** "50-60 rupaye ki" → *"Ji zaroor, bas ek minute dijiye…"* → two options: Lekhni 100 pages ₹50, Sahyadri 200 pages ₹55
> **You:** "Quality shayad 100 page wale ki achhi hogi na?" → *"Ji, bilkul sahi kaha…"* thick vs thin paper, ratings, pictures side by side
> **You:** "Theek hai, 50 wali book karni hai, kaise karein?" → *"Main aapko step by step le chalta hoon. Main Bazaar app kholta hoon."*
> Inside the shopping app: *"Aapko upar search ka dabba dikh raha hai? Us par dabaiye."*
> **You:** "Samajh nahi aa raha" → Bas Bolo asks for the "display over other apps" permission → the **Mujhe dikhao** button appears → tap it → yellow ring on the search box
> **You:** "Achha, ye wala na?" → *"Haan haan, wahi!"* → search (typed for you) → product → add to cart → cart → checkout → **stops before payment**.

The shopping app ("Bazaar", or the shop chosen for sabzi) is a demo, labelled DEMO; the overlay-permission dialog is labelled "Phase 2 preview". Bas Bolo itself only talks and points; the person makes every tap.

## What's inside

| Feature | How it works |
|---|---|
| Hindi voice in and out | `SpeechRecognition` hi-IN, `continuous: false`, `interimResults: true`, `maxAlternatives: 5`. Speech: neural Swara voice at -12% speed, device voice as fallback. Never listens while speaking |
| Hinglish + Devanagari | "mummy ko tamatar chahiye", "डेढ़ किलो टमाटर", "notebook mangwaani thi", "50-60 rs ki", "pachaas saath", "100 tak", "koi bhi" |
| Several things at once | "Copy aur doodh chahiye" → *"Pehle copy dekh lete hain, phir doodh."* When the first is done, the next starts by itself |
| Changing your mind, any time | Even inside the other app: "nahi, copy nahi chahiye, doodh bas kar do" → *"Copy rehne dete hain. Ab doodh dekhte hain."* "Pyaaz bhi chahiye" adds it to the list without losing the half-done order |
| Price comparison | Sabzi: the same item at three shops, cheapest first, with delivery time; "kaunsi dukaan achhi hai?" gets a reason |
| A real conversation | Budget → options in budget → answers "kaunsi achhi hai?" with reasons (paper, rating) → choice by price, pages, brand or "pehli / doosri" |
| Never guesses | A choice is always read back; if it was not clear, Bas Bolo asks |
| Guide inside another app | The assistant shrinks to a floating bubble with captions, moves out of the way of the button it points at, and moves step by step |
| "Mujhe dikhao" | Switched on when you are stuck (you say so, you tap the wrong place, or nothing happens for a while). Asks for overlay permission first, like Android does |
| "Ye wala na?" | When the ring is showing, "ye wala / yahi / … wala na" gets "Haan haan, wahi!" |
| Does not tap for you | "Aap hi kar do" → "Ye button aap khud dabaiye, taaki agli baar yaad rahe." |
| Two failures or no network | Big picture buttons for what we can find; budget chips to tap |
| Hand tremor | Tap targets of 56–64px or more; repeated taps within 1 second count once |
| Abuse / frustration | Small blocklist checked first, never repeated back. Frustration gets a slower, patient repeat |
| PIN / OTP | "Main PIN ya OTP kabhi nahi poochta. Ye kisi ko mat bataiye, mujhe bhi nahi." |
| Commands, any time | "samajh nahi aaya" / "phir se batao", "mujhe dikhao", "ruko", "wapas" |
| Installable | Web app manifest: on Android Chrome, "Add to Home screen" opens it full screen like an app |

## Honest limits of this prototype

- **The shopping app is a mock.** With a Claude key, the products, prices and ratings shown are found on the web at that moment (typical prices; a real store may differ). Without a key they come from a small sample catalogue. Real stores have no public API for placing orders. Phase 2 is an Android app with an AccessibilityService overlay that rings buttons inside real apps; the floating bubble and permission step here show how that will feel.
- **Bas Bolo never places real orders or touches payments.** This is deliberate.
- **Without a key, understanding is rule-based**, tuned for this flow, and anything else gets an honest "abhi main sirf … dhoondh sakta hoon". With a key, Claude handles open requests; each answer takes about 2–4 seconds and a web search about 15–20 seconds.
- **Speech recognition is Google's, through Chrome,** so it needs internet.

## Downstream dependencies

| Layer | Today (prototype) | Next |
|---|---|---|
| Speech-to-text | Chrome Web Speech API (Google, hi-IN) | Sarvam / Bhashini / AI4Bharat IndicConformer for dialects and offline use |
| Text-to-speech | Neural hi-IN Swara voice via `edge-tts` (free, unofficial Microsoft Edge read-aloud service); browser `speechSynthesis` as fallback | A licensed natural Indic TTS (Sarvam Bulbul, Azure, AI4Bharat) |
| Understanding | Rules in the browser (`app/brain.js`, `app/nlu.js`) + Claude Opus 5.5 (Anthropic API) for open requests and questions | Same split; fine-tuned Indic model for dialects |
| Products and prices | Claude web search (with key) or sample catalogue (without) | Partner catalogue / price APIs (ONDC, retailer feeds) |
| Guiding inside real apps | Mock shopping app + floating helper | Android AccessibilityService overlay |

## Project structure

```
app/              web app (served by nginx)
  index.html      phone frame, Bas Bolo, the mock "Bazaar" app, floating helper, permission dialog
  styles.css      design
  app.js          conversation, guide, spotlight, taps
  brain.js        what the person means: product, budget, choice, quality question (pure functions)
  nlu.js          shared Hinglish / Devanagari helpers (normalize, yes/no, blocklist)
  voice.js        speaking: neural voice, Devanagari conversion, device fallback
  api/tts.py      voice service (Vercel function / Docker "api" container)
  api/brain.py    Claude: understanding + web search for real products (Vercel function / Docker "api" container)
  manifest.webmanifest, icon*.png   install as an app
android/          Android app: WebView around app/, native speech bridge (MainActivity, NativeVoice, bb-native.js),
                  background service + floating bubble (BasBoloService), AwakeWebView; flavors full / lite
website/          product website (Three.js phone, GSAP + ScrollTrigger, Locomotive Scroll) with the Lite APK download
  src/            main.js (scroll + motion), scene.js (WebGL), style.css   →  npm run build  →  assets/
  downloads/      BasBolo-Lite.apk
APP_FLOW.md       the full app flow, screen by screen (Hinglish)
tests/
  brain.test.js, nlu.test.js   node --test tests/*.test.js
  e2e.py          the whole conversation in real Chrome with a scripted microphone
api_server.py     Docker: one server for /api/tts and /api/brain
docker-compose.yml, Dockerfile, api.Dockerfile, nginx.conf, .env.example
```

## Website

`website/` is a separate static site: the product page with the "Download Lite APK" button.

```bash
cd website
npm install && npm run build   # bundles src/ into assets/
npm run serve                  # http://localhost:8095
```

`npm run build` also copies the site into `app/site/` ([publish.mjs](website/publish.mjs)). The Vercel project's root is `app`, so [app/vercel.json](app/vercel.json) routes **`/` to the website**, **`/app` to the web app**, and `/api/*` to the functions as before (the APK calls those). The APK leaves `site/` out of its assets. Without WebGL, the page shows the screenshots instead of the 3D phone.

## Tests

```bash
node --test tests/*.test.js            # understanding
python3 -m http.server 8090 -d app &   # then:
python3 tests/e2e.py                   # needs: pip install playwright
URL=http://localhost:8080/ python3 tests/e2e.py   # or test the Docker container
```

The e2e test uses your installed Google Chrome (macOS or Linux path is detected; override with `CHROME=/path/to/chrome`).

## Built with Wispr Flow

We built Bas Bolo by voice. Requirements, prompts to our AI coding tool, this README and the pitch were dictated with Wispr Flow in Hinglish.

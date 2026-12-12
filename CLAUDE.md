# Bas Bolo — project context for Claude

Talk to me in Hinglish. Be direct, no sugarcoating.

## What this is
Hackathon: **India Runs on Voice — Scaler × Wispr Flow (Build for Bharat)**, Round 2 (3-day build).
**Submit by 29 Nov** (the form says 29; the email said 30 Nov 11:59 PM, so we go with 29).
Score = 90% build + 10% Round 1. Build rubric: Voice-first 30%, India relevance 25%, Working product 25%, Originality 20%.
AI first reviews the pain point, impact and 3-minute recording, then judges score the build.

**Product:** Bas Bolo, "technology that adapts to people, not the other way round". A voice-first Hindi/Hinglish helper for parents and grandparents (the hardest case), and for any first-time app user. Users never read or type; they only speak and tap where we point.

**Three rules (core principle, do not break them):**
1. What we can do, we do (understand, compare prices, fill the search).
2. Where we can't, we walk with you (voice instruction + pulsing yellow ring on the exact button).
3. Where we shouldn't, we say so honestly (stop at payment, never ask for PIN/OTP/card, say "maaf kijiye").
Trust is the real product: never guess (always confirm), never rush, never ask for a PIN.

## Submission requirements (all required)
- Public GitHub repo on the Docker Compose template. `docker compose up` must start the app with no extra steps. List env vars/API keys in the README (we have none).
- Public YouTube video, ~3 min, core flow end to end **by voice**.
- Investment-style idea deck: problem, solution, addressable market, downstream dependencies (voice providers, models, APIs), go-to-market. The form has no field for it, so put the PDF in the repo and link it from the README.
- Form fields: pain point, impact, recording link, GitHub link, "how you used Wispr Flow to build".
- Deployed link is optional (an https link is also needed for mic testing on a phone).
- Rule: requirements, prompts to the AI coding tool, the README and the deck must be dictated with **Wispr Flow**. Only claim what we actually did.

## Current state (29 Nov: rebuilt around the user's own flow)
Web app that looks and feels like an Android app (phone frame on desktop, full screen on phone, installable via manifest). nginx + a `tts` container in Docker. Deployed: https://bas-bolo-app.vercel.app (Vercel project root = `app`).
- Flow (user's script): tap mic → "Namaste ji! Aaj main aapki kya seva kar sakta hoon?" → "notebook mangwaani thi" → "Kitne rupaye tak ki dekhoon?" → "50-60 rs ki" → searching animation → options in budget (Lekhni 100p ₹50, Sahyadri 200p ₹55; made-up brands) → "quality 100 page wale ki achhi hogi na?" → advice with reasons + side-by-side pictures → "50 wali book karni hai, kaise karein?" → opens mock "Bazaar" app, Bas Bolo shrinks to a floating bubble with captions → step: search → stuck ("samajh nahi") → overlay-permission dialog → "Mujhe dikhao" button → yellow spotlight ring → "ye wala na?" → "Haan haan, wahi!" → search typed for them → product → add → cart → checkout → STOP before payment (never pays, never asks PIN/OTP) → tap bubble to return.
- `app/brain.js`: catalogue (notebook, pen, chai patti) + interpret(alts, stage) (want/budget/options/askQuality/choose/how/guide intents incl. stuck, show, confirmQ, did, doIt, back). `app/nlu.js`: shared normalize/yesNo/blocklist (old grocery matcher still inside, used only for helpers).
- `app/app.js`: conversation stages, guide STEPS, spotlight + floating widget placement, permission flow. `say(text, {show})` speaks the full sentence but shows a short line.
- `app/voice.js`: neural Swara voice via `/api/tts` + Roman→Devanagari dictionary; device voice fallback.
- Tests: `node --test tests/*.test.js` (21 pass), `tests/e2e.py` 3 flows pass (also checks every spoken word has a Devanagari form).
- (29 Nov, later) Sabzi flow back as flow #1: "mummy ko tamatar chahiye" → qty → price table across 3 made-up shops (Jhatpat/Turant/Pados ki Dukaan, sample prices from nlu.js ITEMS) → opens the cheapest shop's app (same Bazaar UI, logo renamed) → guide. Bazaar shows a DEMO tag; permission dialog shows "Phase 2 preview" + note. Real Zepto/Blinkit names were avoided on purpose (fake prices next to real brands).
- (29 Nov, latest) Home screen shows 3 ready flow cards (FLOWS in app.js): 🍅 sabzi "Ek kilo tamatar chahiye", 📹 video call "Raju ko video call karni hai" (made-up "Baat-Cheet" app, purple, DEMO tags; steps cContact → cCam → cCall), 📒 copy. A card tap = saying its sentence (startFlow → handle). All three work without Claude. e2e Flow 5 covers them.
- (29 Nov) Multi-want + change of mind: brain.findWants (ordered list of catalog/sabzi wants per sentence), interpret adds wants/quit/negated/only/also. app.changeMind: "nahi/bas/nahi chahiye" replaces current (even inside the mock app, via leaveTo), "bhi" adds to S.queue; continueQueue starts the next want after finish/finishCall. Brand Kalam renamed Akshar ("kalam" = pen).
- Old grocery / learning-mode flows were removed (they are in the old repo's history, commit 40b8a61).
- (29 Nov) Claude added, OPTIONAL: `app/api/brain.py` (`claude-opus-5-5`, effort low; op `turn` = structured JSON intent + Hinglish `say` + Devanagari `say_hi`; op `search` = web_search + strict `report_options` tool, ~15-20 s). Rules first in the browser, Claude only for what rules miss (`aiWorthy` in app.js). Docker: one `api` container (`api_server.py` routes /api/tts + /api/brain), key from `.env` (gitignored, never commit). Vercel: user must add ANTHROPIC_API_KEY in project env vars; `app/vercel.json` sets maxDuration. Without a key /api/brain returns 503 and the app uses rules + sample catalogue. Brave blocks speech recognition (app detects `navigator.brave`).
- ⌨ button = typed test input, for computers without a mic.

- (9 Dec) **Android APK** in `android/` (Java, no dependencies, AGP 8.13.2, Gradle 8.13, minSdk 24, target 36, id `app.basbolo`). WebView serves `app/` from APK assets under origin `https://bas-bolo-app.vercel.app` (BuildConfig.WEB_ORIGIN, `-PbasBoloOrigin`), so `/api/*` stays same-origin and goes to Vercel. `bb-native.js` (inserted first in `<head>`) polyfills SpeechRecognition + speechSynthesis via `NativeVoice.java` (Android SpeechRecognizer hi-IN, TextToSpeech); error names mapped to Chrome's. app.js: `IS_NATIVE` only changes the not-allowed / unsupported messages. Build: `JAVA_HOME=<Android Studio jbr> ./gradlew assembleDebug`; copy in `dist/BasBolo.apk` (gitignored). Verified on Pixel_10_Pro emulator (API 37): greeting spoken, mic permission, recognizer start/no-speech loop, native TTS, notebook flow into Bazaar guide + permission dialog. Real spoken Hindi on a physical phone NOT yet tested.
- (9 Dec, later) User: on a real phone the APK "doesn't hear" + wants it to work minimized. Found on emulator: default recognizer = Google on-device (Soda) → "Failed to get language pack… error 13" → empty results / NO_SPEECH. Fix in NativeVoice: engine order Google app online service → com.google.android.tts → phone default → RecognizerIntent popup; switch on language errors (12/13/14), on CLIENT/SERVER twice, or when voice was detected (onBeginningOfSpeech or RMS ≥ 5 dB) but results were empty twice. Background: BasBoloService (FGS type microphone + notification "Band karein"), overlay bubble (BOTTOM|END anchored; tap = orb click, long press = open), AwakeWebView (keeps page visible, else timers stop and flow freezes), app comes to front when guide (mode app) starts. Permissions asked once: mic+notifications → overlay (Hinglish AlertDialog → Settings) → battery optimisation. Verified on emulator: onboarding, FGS, bubble, background listen/speak, sabzi flow minimized → auto-open Jhatpat guide. NOT verified: real Hindi speech (emulator host mic gives -2 dB silence; macOS mic permission for the emulator missing). User was told: nothing committed (user said don't commit).
- (9 Dec) `/api/brain` on Vercel returns 502 "api 400": Anthropic says the credit balance is too low (checked with the `.env` key). Not a code bug; app falls back to rules.

- (10 Dec) **Round 3 finale = "finished product".** User's decisions: accessibility service + ring inside the real Blinkit/Zepto; Claude key only on Vercel (never in the APK); the demo apps (Jhatpat/Bazaar/Baat-Cheet) stay only as a backup; 2-3 days; priority = sabzi on real Blinkit end to end, onboarding, WhatsApp. Built: GuideService/ShopScreen/RingView/ShopBridge (`window.BasBoloShop`), `app/realshop.js` + the "5. the real shop" section in app.js (stage `real`, `R.phase` opening → pick → add → cart → done), `app/onboarding.js` (spec: Poppins, #F7F5EF, 3 steps, read-back, localStorage `bb.profile`), and the WhatsApp click-to-chat at the end. Tests: `node --test tests/*.test.js` (30), e2e flows 7 (welcome by voice) + 8 (simulated Blinkit screens) pass. On the emulator the APK opens with the welcome and no errors. NOT verified on the real phone with real Blinkit yet: the cart bar, the cart screen and checkout ids are guesses (regex in ShopScreen). Zepto adapter not built (its deep link is not verified). Claude ops for picking products are not added (credits are exhausted; the rules work without it). Language choice is saved but the app still talks in Hinglish.

- (12 Dec) **NEVER push anything to the old repo `Shreyank108/bas-bolo`** (hackathon submission; pushing there could get us disqualified). This folder is now a brand-new repo with fresh history: `origin` = `https://github.com/Shreyank108/Bas-Bolo-APPLICATION_prac.git`. Commits only as Shreyank108 (repo-local git config), no co-author lines. The old `.git` and the old nested copy from the zip were moved to `../_backup-old-bas-bolo-git/`.

- (12 Dec, later) User asked: draggable widget + caption that follows it, a more natural Swara voice, calls, maps, Amazon, and price comparison across Blinkit/Zepto/Instamart before suggesting one. Order: Compare → UI/voice → calls → maps → Amazon. Built: compare flow (`realShop` opens each installed shop, `realRecommend` "mere hisaab se X se order karna chahiye"), Zepto parser (`readZepto`), bubble rewrite (BasBoloService: drag, snap to the edge, caption placed beside the orb), voice chunking (`Voice.chunks`, fetched in parallel), calls (`app/calls.js` + section 6 in app.js: helper by relation or contacts via `BasBoloShop.contacts()`, confirm with the last 4 digits, WhatsApp video → ring `video`, phone → `dial()` → ring `dial`; the person presses the call button), Maps (`app/maps.js` + section 7: confirm place → `BasBoloShop.maps(place, mode)` → ring `start`). Tests: unit 37, e2e Flows 1–10 pass. NOT built: Amazon (screen not explored on the phone yet), Instamart (no working search deep link; `INSTAMART_SEARCH = null`). NOT verified on the phone: Zepto parser, comparison, bubble, chunked voice, calls, maps, Blinkit checkout regex.

## Not verified yet / known risks
1. ~~docker compose up~~ VERIFIED 28 Nov on Mac (Colima): container healthy, e2e 5/5 pass against it. Fixed: nginx IPv6 listen + healthcheck on 127.0.0.1, removed `types {}` override. Note: on the dev Mac, port 8080 is taken by another local Go server, so test with `PORT=8081 docker compose up`.
2. (28 Nov) UI redesigned (ivory/neel/haldi, SVG icons, no example list on home). Voice now = neural hi-IN Swara via edge-tts (`app/api/tts.py`: Vercel function + Docker `tts` container behind nginx `/api/tts`), all speech converted to Devanagari in `app/voice.js` (dictionary; e2e fails if a spoken word is missing). Device voice is the fallback. Still needs the user to listen and approve. Old note: Real mic + real Hindi TTS were never heard. Risk: the hi-IN voice may read Roman Hindi strangely. If so, add Devanagari speech strings and keep Roman text on screen.
3. Mic needs localhost or https. A phone on `http://192.168.x.x` will be denied. Use a deployed https link (Netlify/Vercel static) for phone tests.
4. Recognition only works in Chrome/Edge (not Firefox), and it needs internet (Google speech service).

## Platform decision
Mobile-first **web app**, not an APK: an Android app can't run from `docker compose up`. Roadmap: Phase 2 = Android app with an AccessibilityService overlay that highlights buttons in real apps.

## Do NOT build
(10 Dec: user approved REAL Blinkit/Zepto guidance via the Android accessibility service, for the Round 3 finale. Still never: tapping for the person, real payments, reading PIN/OTP/password screens, sending WhatsApp messages automatically, scraping servers.) Login, many languages. An API key may only ever be OPTIONAL: the app must fully work without it (29 Nov, user approved Claude with fallback).

## Next tasks (in order)
1. Run `docker compose up`, open http://localhost:8080 in Chrome, and fix anything broken.
2. User tests on the phone; fix voice/TTS issues they report.
3. Create the GitHub repo (public), push, and update the README if the organizers' Docker Compose template needs a specific structure.
4. Deck (PDF in `docs/`, linked from README). Data: UNFPA India Ageing Report 2023 (60+ population ~149M in 2022, 10.5%, ~347M by 2050); HelpAge India 2025 (66% find digital tools confusing, ~51% avoid them for fear of mistakes, 54% are taught by children, 52% by grandchildren).
5. Optional https deploy.
6. Help with the 3-min video script and the form answers (pain point, impact, Wispr Flow).

## Pitch lines
- "Dadi tech nahi seekhengi — tech dadi ke saath baithega."
- "Hum perfect sunne ka daawa nahi karte. Hum galat sunne ke liye design karte hain."
- "Dadi ka bharosa ek galti mein toot jaata hai. Isliye Bas Bolo kabhi guess nahi karta, kabhi jaldi nahi karta, aur kabhi PIN nahi maangta."
- "Humne core experience pehle prove kiya, platform baad mein."

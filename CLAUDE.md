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

## Current state (already built and tested)
Static web app, no backend, no API keys. nginx in Docker.
- `app/index.html`, `app/styles.css`: screens and design (paper #EEF1F8, neel #1F2A6B, haldi #F2B705; fonts Baloo 2 + Mukta; 64px+ tap targets).
- `app/app.js`: voice I/O (Web Speech API hi-IN, continuous false, interim true, maxAlternatives 5, TTS rate 0.85; never listens while speaking), step machine, highlights, error handling, learning mode, video-call guide.
- `app/nlu.js`: pure-function Hinglish/Devanagari matcher (items, quantities like dedh/aadha/paav/500 gram, regional haan/nahi incl. "thik ba"/"konya", commands, fuzzy "Kya aapne X kaha?", blocklist before matching, out-of-scope, PIN/OTP).
- `tests/nlu.test.js` (`npm test`), 14 groups passing. `tests/e2e.py`: Playwright + real Chrome with a fake scripted mic; 5 flows passing.
- Features done: grocery flow (item → confirm → "aur kuch?" → price compare across Zepto/Blinkit/Local Store mock data → mock store → search auto-fill → plus → cart → checkout → payment stop: Cash on Delivery / Online, "Main PIN ya OTP kabhi nahi poochunga"), "Mujhe dikhao", "samajh nahi aaya/phir se batao" (rate 0.7), "ruko", "wapas", misheard → closest word, noise/silence messages, picture buttons after 2 fails or a network error, wrong-tap message, double-tap guard (1s), abuse/frustration handling, several items in one sentence, pause-merge ("dedh kilo" … "pyaaz"), every store step also doable by voice, "wahi order dobara" (localStorage), "beta ko bhejo" (wa.me link), learning mode from the 2nd order ("Yaad hai ab kya dabana hai?" + count of remembered taps), second task: video-call guide in a mock chat app.
- ⌨ button (top right) = typed test input, for computers without a mic.

## Not verified yet / known risks
1. ~~docker compose up~~ VERIFIED 28 Nov on Mac (Colima): container healthy, e2e 5/5 pass against it. Fixed: nginx IPv6 listen + healthcheck on 127.0.0.1, removed `types {}` override. Note: on the dev Mac, port 8080 is taken by another local Go server, so test with `PORT=8081 docker compose up`.
2. (28 Nov) UI redesigned (ivory/neel/haldi, SVG icons, no example list on home). Voice now = neural hi-IN Swara via edge-tts (`app/api/tts.py`: Vercel function + Docker `tts` container behind nginx `/api/tts`), all speech converted to Devanagari in `app/voice.js` (dictionary; e2e fails if a spoken word is missing). Device voice is the fallback. Still needs the user to listen and approve. Old note: Real mic + real Hindi TTS were never heard. Risk: the hi-IN voice may read Roman Hindi strangely. If so, add Devanagari speech strings and keep Roman text on screen.
3. Mic needs localhost or https. A phone on `http://192.168.x.x` will be denied. Use a deployed https link (Netlify/Vercel static) for phone tests.
4. Recognition only works in Chrome/Edge (not Firefox), and it needs internet (Google speech service).

## Platform decision
Mobile-first **web app**, not an APK: an Android app can't run from `docker compose up`. Roadmap: Phase 2 = Android app with an AccessibilityService overlay that highlights buttons in real apps.

## Do NOT build
Real Zepto/Blinkit integration, scraping, login, real payments, many languages, anything that needs an API key in the core flow.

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

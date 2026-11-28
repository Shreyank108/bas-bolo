# Bas Bolo — technology that adapts to people, not the other way round

**Bas Bolo** is a voice-first helper for Indian parents and grandparents, and for anyone using an app for the first time. They speak in Hindi or Hinglish; Bas Bolo understands, compares prices, and walks them through the app one tap at a time, with a pulsing highlight on the exact button to press. They never have to read or type.

Built for **India Runs on Voice — Scaler × Wispr Flow (Build for Bharat)**.

## Run it

```bash
docker compose up
```

Open **http://localhost:8080** in **Google Chrome** (desktop or Android) and allow the microphone.

- No API keys and no environment variables are needed.
- Two containers start: `web` (nginx serving the app) and `tts` (a natural Hindi voice, see below).
- Optional: `PORT=3000 docker compose up` to use another port.
- Without Docker: serve the `app/` folder with any static server, e.g. `python3 -m http.server 8080 -d app`. Everything works; the app then speaks with the device's own Hindi voice.

### The voice

Bas Bolo speaks with **Swara**, a natural neural Hindi voice (`hi-IN-SwaraNeural`), through the open-source [`edge-tts`](https://github.com/rany2/edge-tts) package. It uses Microsoft Edge's free read-aloud service, so no key is needed. The service lives in [app/api/tts.py](app/api/tts.py). It runs as the `tts` container under Docker and as a serverless function on Vercel.
Every sentence is turned into Devanagari before it is spoken ([app/voice.js](app/voice.js)), because Hindi voices read Roman Hinglish like English. The screen keeps the Roman text.
If the voice service can't be reached, the app falls back to the best Hindi voice on the device.

> **Why Chrome?** Bas Bolo uses the browser's Web Speech API (`hi-IN`). Speech recognition works in Chrome and Edge, not Firefox.
> **Why localhost or https?** Browsers only allow the microphone on secure pages. On a phone, open the deployed https link, not `http://192.168.x.x`.
> **No mic?** Tap ⌨ (top right) to type what you would say. That box is only for testing.

## The three rules

1. **What we can do, we do.** Understand the request, look around within the budget, compare quality, and type the search for you.
2. **Where we can't, we walk with you.** Bas Bolo opens the other app, shrinks into a floating helper, and guides one tap at a time. Stuck? It switches on **"Mujhe dikhao"**: a yellow ring around the exact button.
3. **Where we shouldn't, we say so honestly.** Bas Bolo stops before payment and never asks for a PIN, OTP or card number.

## Core flow (try it)

> **Bas Bolo:** *"Namaste ji! Aaj main aapki kya seva kar sakta hoon?"*
> **You:** "Notebook mangwaani thi" → *"Theek hai, copy. Kitne rupaye tak ki dekhoon?"*
> **You:** "50-60 rupaye ki" → *"Ji zaroor, bas ek minute dijiye…"* → two options: Lekhni 100 pages ₹50, Sahyadri 200 pages ₹55
> **You:** "Quality shayad 100 page wale ki achhi hogi na?" → *"Ji, bilkul sahi kaha…"* thick vs thin paper, ratings, pictures side by side
> **You:** "Theek hai, 50 wali book karni hai, kaise karein?" → *"Main aapko step by step le chalta hoon. Main Bazaar app kholta hoon."*
> Inside the shopping app: *"Aapko upar search ka dabba dikh raha hai? Us par dabaiye."*
> **You:** "Samajh nahi aa raha" → Bas Bolo asks for the "display over other apps" permission → the **Mujhe dikhao** button appears → tap it → yellow ring on the search box
> **You:** "Achha, ye wala na?" → *"Haan haan, wahi!"* → search (typed for you) → product → add to cart → cart → checkout → **stops before payment**.

The shopping app ("Bazaar") and the brands are made up for the demo. Bas Bolo itself only talks and points; the person makes every tap.

## What's inside

| Feature | How it works |
|---|---|
| Hindi voice in and out | `SpeechRecognition` hi-IN, `continuous: false`, `interimResults: true`, `maxAlternatives: 5`. Speech: neural Swara voice at -12% speed, device voice as fallback. Never listens while speaking |
| Hinglish + Devanagari | "notebook mangwaani thi", "नोटबुक मंगवानी थी", "50-60 rs ki", "pachaas saath", "100 tak", "koi bhi" |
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

- **The shopping app is a mock** and the catalogue is sample data (copy, pen, chai patti). Real stores have no public API for this. Phase 2 is an Android app with an AccessibilityService overlay that rings buttons inside real apps; the floating bubble and permission step here show how that will feel.
- **Bas Bolo never places real orders or touches payments.** This is deliberate.
- **Understanding is rule-based**, tuned for this flow. Open-ended questions outside it get an honest "abhi main sirf … dhoondh sakta hoon".
- **Speech recognition is Google's, through Chrome,** so it needs internet.

## Downstream dependencies

| Layer | Today (prototype) | Next |
|---|---|---|
| Speech-to-text | Chrome Web Speech API (Google, hi-IN) | Sarvam / Bhashini / AI4Bharat IndicConformer for dialects and offline use |
| Text-to-speech | Neural hi-IN Swara voice via `edge-tts` (free, unofficial Microsoft Edge read-aloud service); browser `speechSynthesis` as fallback | A licensed natural Indic TTS (Sarvam Bulbul, Azure, AI4Bharat) |
| Understanding | Rule-based Hinglish matcher (`app/brain.js`, `app/nlu.js`), no model needed | Small LLM for open-ended questions, rules kept for safety |
| Products and prices | Mock catalogue | Partner catalogue / price APIs |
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
  api/tts.py      voice service (Vercel function / Docker "tts" container)
  manifest.webmanifest, icon*.png   install as an app
tests/
  brain.test.js, nlu.test.js   node --test tests/*.test.js
  e2e.py          the whole conversation in real Chrome with a scripted microphone
docker-compose.yml, Dockerfile, tts.Dockerfile, nginx.conf
```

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

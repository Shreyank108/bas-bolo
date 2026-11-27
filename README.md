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

1. **What we can do, we do.** Understand the request, compare prices, fill in the search box.
2. **Where we can't, we walk with you.** A voice instruction plus a pulsing yellow ring on the exact button. "Mujhe dikhao" makes it bigger and slower.
3. **Where we shouldn't, we say so honestly.** Bas Bolo stops at payment and never asks for a PIN, OTP or card number.

## Core flow (try it)

> "Mujhe dedh kilo aalu chahiye" → *"Aapne dedh kilo aalu kaha. Sahi hai?"* → "Haan" → "Bas" → *"Local Store par sabse sasta lag raha hai, lagbhag 33 rupaye. Kya main Local Store kholoon?"* → "Haan" → guided taps: search box (filled automatically) → plus → cart → Checkout → **payment: user chooses Cash on Delivery or Online**.

Every step can be done by voice too ("haan", "daal do", "thaila kholo", "aage chalo", "cash").

## What's inside

| Feature | How it works |
|---|---|
| Hindi voice in and out | `SpeechRecognition` hi-IN, `continuous: false`, `interimResults: true`, `maxAlternatives: 5`. Speech: neural Swara voice at -12% speed (-24% for "Mujhe dikhao"), device voice as fallback. Never listens while speaking |
| Hinglish + Devanagari | "dedh kilo aalu", "डेढ़ किलो आलू", "500 gram aloo", "do litre doodh", "double roti" |
| Regional yes/no | haan, haa, ji, theek hai, *thik ba* / nahi, na, nai, *konya* |
| Confirm before acting | Every item is read back; nothing is ever done on a guess |
| Misheard words | Checks all 5 alternatives, then asks about the closest word: "Kya aapne tamatar kaha?" |
| Pause mid-sentence | "dedh kilo…" then "pyaaz" is merged into one item |
| Several items | "ek kilo tamatar aur do litre doodh" is confirmed one by one, then compared as one basket |
| Noise / silence | "Aas-paas thoda shor hai…" / "Main sun raha hoon, aaram se boliye" |
| Two failures or no network | Eight big picture buttons: tap the picture of what you need |
| Hand tremor | Tap targets of 64px or more; repeated taps within 1 second count once |
| Wrong tap | "Koi baat nahi, yeh chamakta hua button dabaiye" and the ring grows |
| Abuse / frustration | Small blocklist checked *before* matching, so abuse is never "corrected" into an item and is never repeated back. Frustration gets a slower, patient repeat |
| Out of scope | "Maaf kijiye, main abhi sirf ghar ka saaman mangwane aur video call mein madad kar sakta hoon" |
| PIN / OTP | "Main PIN ya OTP kabhi nahi poochta. Ye kisi ko mat bataiye, mujhe bhi nahi." |
| Commands, any time | "samajh nahi aaya" / "phir se batao", "mujhe dikhao", "ruko", "wapas" |
| "Wahi order dobara" | The last order is saved on the device (`localStorage`) and repeated with one sentence |
| "Beta ko bhejo" | Sends the cart to family on WhatsApp (`wa.me` link) for approval |
| Learning mode | From the second order: *"Yaad hai ab kya dabana hai?"* The ring appears only if needed, and the app counts the buttons remembered. It helps a little less each time |
| Second task: video call | "Pote se video call karni hai" guides the user through a mock chat app. This shows the guide works for any app, not just shopping |

## Honest limits of this prototype

- **The store is a mock.** Zepto, Blinkit and Local Store prices are sample data, and the app says "lagbhag". Real quick-commerce prices depend on the pincode and there is no public API. Phase 2 is an Android app with an accessibility overlay that highlights buttons inside real apps.
- **Bas Bolo never places real orders or touches payments.** This is deliberate.
- **Speech recognition is Google's, through Chrome,** so it needs internet. Strong dialect words may not be recognised; that is why every item is confirmed and why picture buttons exist.

## Downstream dependencies

| Layer | Today (prototype) | Next |
|---|---|---|
| Speech-to-text | Chrome Web Speech API (Google, hi-IN) | Sarvam / Bhashini / AI4Bharat IndicConformer for dialects and offline use |
| Text-to-speech | Neural hi-IN Swara voice via `edge-tts` (free, unofficial Microsoft Edge read-aloud service); browser `speechSynthesis` as fallback | A licensed natural Indic TTS (Sarvam Bulbul, Azure, AI4Bharat) |
| Understanding | Rule-based Hinglish matcher (`app/nlu.js`), no model needed | Small LLM for open-ended requests, rules kept for safety |
| Prices | Mock data | Licensed price feeds / partner APIs |
| Guiding inside real apps | Mock store and chat app | Android AccessibilityService overlay |

## Project structure

```
app/            static web app (served by nginx)
  index.html    screens
  styles.css    design (large type, 64px targets, haldi highlight)
  app.js        listening, step-by-step guide, error handling
  voice.js      speaking: neural voice, Devanagari conversion, device fallback
  nlu.js        Hinglish / Devanagari understanding (pure functions)
  api/tts.py    voice service (Vercel function / Docker "tts" container)
tests/
  nlu.test.js   50 language checks:  node --test tests/*.test.js
  e2e.py        full flows in real Chrome with a scripted microphone
docker-compose.yml, Dockerfile, tts.Dockerfile, nginx.conf
```

## Tests

```bash
node --test tests/*.test.js            # language understanding
python3 -m http.server 8090 -d app &   # then:
python3 tests/e2e.py                   # needs: pip install playwright
URL=http://localhost:8080/ python3 tests/e2e.py   # or test the Docker container
```

The e2e test uses your installed Google Chrome (macOS or Linux path is detected; override with `CHROME=/path/to/chrome`).

## Built with Wispr Flow

We built Bas Bolo by voice. Requirements, prompts to our AI coding tool, this README and the pitch were dictated with Wispr Flow in Hinglish.

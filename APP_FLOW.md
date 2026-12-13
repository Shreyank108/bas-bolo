# Bas Bolo: poore app ka flow

> Ye document code se likha gaya hai (`app/*.js`, `android/…/*.java`), 13 Dec 2026 ki state ke hisaab se.
> Har dialogue wahi hai jo app sach mein bolti hai. Jahan kuch phone par verify nahi hua, wahan saaf likha hai.

---

## Index

0. [App kya hai, ek nazar mein](#0-app-kya-hai-ek-nazar-mein)
1. [App khulte hi kya hota hai](#1-app-khulte-hi-kya-hota-hai)
2. [Onboarding (pehli baar ka welcome)](#2-onboarding-pehli-baar-ka-welcome)
3. [Android permissions (onboarding ke baad)](#3-android-permissions-onboarding-ke-baad)
4. [Home screen](#4-home-screen)
5. [Bolna aur sunna: har flow ka base](#5-bolna-aur-sunna-har-flow-ka-base)
6. [Commands jo kahin bhi chalte hain](#6-commands-jo-kahin-bhi-chalte-hain)
7. [Flow: Sabzi / tamatar khareedna](#7-flow-sabzi--tamatar-khareedna)
8. [Flow: Copy / pen / chai patti (budget wala shopping)](#8-flow-copy--pen--chai-patti-budget-wala-shopping)
9. [Flow: Video call / phone call](#9-flow-video-call--phone-call)
10. [Flow: Emergency](#10-flow-emergency)
11. [Flow: Restaurant se khana (Swiggy / Zomato)](#11-flow-restaurant-se-khana-swiggy--zomato)
12. [Flow: Raasta (Google Maps)](#12-flow-raasta-google-maps)
13. [Flow: Recipe, step by step](#13-flow-recipe-step-by-step)
14. [Flow: Bhajan aur gaane](#14-flow-bhajan-aur-gaane)
15. [Flow: Internet band hai](#15-flow-internet-band-hai)
16. [Flow: Naam / umar / emergency number badalna](#16-flow-naam--umar--emergency-number-badalna)
17. [Ek saath kai cheezein, aur mann badalna](#17-ek-saath-kai-cheezein-aur-mann-badalna)
18. ["Screen dikhao" aur peela gola (ring)](#18-screen-dikhao-aur-peela-gola-ring)
19. [Pichhli baar (history)](#19-pichhli-baar-history)
20. [Safety: Bas Bolo kya kabhi nahi karti](#20-safety-bas-bolo-kya-kabhi-nahi-karti)
21. [Fallback: kuch na mile to kya hota hai](#21-fallback-kuch-na-mile-to-kya-hota-hai)
22. [Phone par kya save hota hai](#22-phone-par-kya-save-hota-hai)
23. [Abhi tak verify nahi hua](#23-abhi-tak-verify-nahi-hua)

---

## 0. App kya hai, ek nazar mein

**Bas Bolo** ek voice-first Hindi/Hinglish helper hai, mummy-papa aur dadi-nani ke liye (aur kisi bhi naye app user ke liye). User kabhi padhta ya likhta nahi: sirf bolta hai, aur jahan Bas Bolo point kare wahan tap karta hai. Awaaz female hai (Swara), isliye app "kar sakti hoon" bolti hai.

**Teen rules (pura app inhi par chalta hai):**

| # | Rule | Matlab |
|---|---|---|
| 1 | Jo hum kar sakte hain, karte hain | Samajhna, daam compare karna, search box mein likh dena |
| 2 | Jahan nahi kar sakte, saath chalte hain | Awaaz se instruction + sahi button par pulsing **peela gola** (haldi ring) |
| 3 | Jahan nahi karna chahiye, saaf kehte hain | Payment se pehle ruk jaana, PIN/OTP kabhi nahi maangna, "maaf kijiye" bolna |

**App do jagah chalti hai:**

| | Web app (browser / `docker compose up` / Vercel) | Android app (APK) |
|---|---|---|
| Shops | Demo dukaanein: Jhatpat, Turant, Pados ki Dukaan, "Bazaar" | **Asli** Blinkit, Zepto (Instamart abhi nahi) |
| Call | Demo "Baat-Cheet" app (Raju, Meena, Suresh) | **Asli** WhatsApp video call / phone dialer |
| Ring | Demo app ke andar spotlight | Accessibility service asli apps ke upar ring banati hai |
| Khana, Maps, net on | Nahi (sirf message) | Haan |
| Minimize par | Nahi | Floating bubble + background mic |

**Samajhne ka tarika:** pehle browser ke andar rules (`brain.js`, `nlu.js`, `media.js`); jo rules na samjhein, sirf woh Claude (`/api/brain`, optional) ko jaata hai. Claude ke bina bhi poora app chalta hai.

### Poora app, ek diagram mein

```mermaid
flowchart TD
    A[App khuli] --> B{Profile saved hai?}
    B -- Nahi --> C[Onboarding: 3 kadam]
    C --> D[Android: overlay, ring, battery ki ijazat]
    B -- Haan --> E[Home screen]
    D --> E
    E --> F["Greeting: Namaste Kamla ji! Aaj main aapki kya seva kar sakti hoon?"]
    F --> G[Sunna]
    G --> H{Kya bola?}
    H -- "tamatar / sabzi" --> S[Sabzi flow]
    H -- "copy / pen / chai" --> K[Budget shopping flow]
    H -- "X ko video call" --> V[Call flow]
    H -- "madad / bachao / emergency" --> SOS[Emergency flow]
    H -- "biryani mangwa do" --> FD[Khana flow]
    H -- "India Gate jaana hai" --> MP[Maps flow]
    H -- "paneer kaise banate hain" --> RC[Recipe flow]
    H -- "bhajan sunao" --> BH[Bhajan flow]
    H -- "naam badalna hai" --> ED[Profile edit]
    H -- samajh nahi aaya --> MISS[Phir se poochna / tasveer wale buttons]
```

---

## 1. App khulte hi kya hota hai

1. **Android par:** sabse pehle Android ka apna dialog: **mic** aur **notifications** ki ijazat. Mic milte hi background service shuru (`BasBoloService`, notification: "Bas Bolo aapke saath hai", button "Band karein").
2. `localStorage` mein `bb.profile` dekha jaata hai:
   - **Nahi hai** → Onboarding (section 2).
   - **Hai** → profile apply hota hai (naam greeting mein; umar 60+ ho to awaaz dheemi aur akshar bade) → Home screen.
3. Web par browser checks: Chrome nahi hai / Brave hai → "Google Chrome mein kholiye"; https/localhost nahi → "Mic ke liye https ya localhost chahiye". Aise mein ⌨ (keyboard) box khul jaata hai.

---

## 2. Onboarding (pehli baar ka welcome)

File: `app/onboarding.js`. 3 kadam, upar "Kadam 1 / 3" aur progress bar. **Sab kuch bolkar ho sakta hai**; tap aur typing sirf backup hai. Har jawab **padhkar sunaya jaata hai** aur "haan" ke baad hi aage badhte hain.

- **Android par** awaaz apne aap shuru hoti hai.
- **Web par** browser tap ke bina awaaz nahi chalne deta, isliye screen par likha hota hai: *"(Sunne ke liye screen par kahin bhi dabaiye)"*.

```mermaid
flowchart TD
    S1["Kadam 1: Bhasha"] --> S2["Kadam 2: Naam + Umar"]
    S2 --> S3["Kadam 3: Helper: rishta, naam, WhatsApp number"]
    S3 -- "Shuru karein" --> SAVE[(bb.profile save)]
    S3 -- "Abhi nahi, baad mein" --> SKIP[(sirf bhasha + naam save, skipped)]
    SAVE --> HOME[Home + greeting, sunna shuru]
    SKIP --> HOME2[Home, greeting nahi bolti]
```

### Kadam 1: Bhasha
- Bas Bolo: *"Namaste! Aap kis bhasha mein baat karna chahenge? Hindi, Hinglish, ya English?"*
- Screen: 3 bade cards: **हिंदी**, **Hinglish**, **English**, aur bada mic.
- User: "Hindi" → *"Aapne Hindi kaha. Sahi hai?"* → "Haan" → Kadam 2.
- "mix" / "dono" → Hinglish; "angrezi" → English.
- ⚠️ Bhasha save hoti hai, **par app abhi bhi Hinglish mein hi bolti hai**.

### Kadam 2: Naam aur umar
- *"Main aapko kis naam se bulaaun?"*
- User: "Mera naam Kamla hai" → filler words hata kar "Kamla" → *"Aapne Kamla kaha. Sahi hai?"* → "Haan".
- *"Dhanyavaad Kamla ji. Aapki umar kitni hai? Ye zaroori nahi hai, 'chhodo' bhi keh sakte hain."*
- Umar ke chips: **50 se kam · 50–60 · 60–70 · 70 se zyada**. "saath saal" → 60–70; "72" → 70 se zyada; "chhodo / nahi batana" → skip.
- *"60 – 70 saal, sahi hai?"* → "Haan" → Kadam 3.
- **60+ umar ka asar:** awaaz ki speed max 0.78 (dheemi), poore app mein akshar bade (`body.big`).

### Kadam 3: Helper (atak gaye to kisse madad maangein)
- *"Atak gaye to main kisse madad maangoon? Woh aapke kaun hain? Beta, beti, pota, ya koi aur?"*
- Chips: **Beta · Beti · Pota · Aur koi** (bahu, damaad, bhai, dost, padosi → "Aur koi").
- *"Unka naam kya hai?"* → "Rahul" → *"Aapne Rahul kaha. Sahi hai?"*
- *"Unka WhatsApp number boliye. Ek ek ank bol sakte hain."*
  - Hindi/English dono ank chalte hain: "nau aath double saat…" → `9877…`
  - "double" / "triple" samajhta hai; aage ka +91 ya 0 hata deta hai.
  - Tukdon mein bhi bol sakte hain: *"Aage ke ank boliye."* (10 ank hone tak)
  - *"Number hai: 9 8 7 6 5 4 3 2 1 0. Sahi hai?"* → "Nahi" bolein to number saaf karke phir se.
- *"Sab taiyaar. 'Shuru karein' dabaiye."*
- Screen par note: *"Order se pehle hum list WhatsApp pe taiyaar kar denge. Bhejne ke liye aap khud 'Send' dabayenge."*
- Number 10 ank ka na ho aur "Shuru karein" dabaya → *"Number mein 10 ank hone chahiye. Ek baar dekh lijiye."*

### Galti / chuppi par
| Situation | Bas Bolo |
|---|---|
| Kuch nahi bola (pehli baar) | *"Main sun rahi hoon. Aaram se boliye."* |
| Phir bhi chup | *"Jab tayyar hon, mic dabaiye. Ya dabakar chuniye."* |
| Samajh nahi aaya | *"Maaf kijiye, theek se samajh nahi paayi. Ek baar phir boliye."* (2 baar tak) |
| 3rd baar bhi nahi | *"Koi baat nahi, aap dabakar ya likhkar bhi bhar sakte hain."* |
| Read-back par na haan na nahi | *"Haan ya nahi boliye."* → phir bhi nahi to *"Theek lage to aage badhein dabaiye, warna mic dabakar phir boliye."* (khud aage nahi badhti) |
| Mic kaam nahi kar raha | *"Mic nahi chal raha. Dabakar ya likhkar bhariye."* |

- Peeche ka arrow = pichhla kadam. Koi chip tap karna ya likhna shuru karna = awaaz turant ruk jaati hai.
- **Kahan save hota hai:** sirf isi phone par (`localStorage` → `bb.profile`). Number sirf `wa.me` link ke liye use hota hai, jo user khud bhejta hai.

### Onboarding ke baad
- `Shuru karein` → greeting: *"Namaste Kamla ji! Aaj main aapki kya seva kar sakti hoon?"* → sunna shuru.
- Skip kiya → home dikhta hai, greeting nahi bolti; mic dabane par bolti hai.

---

## 3. Android permissions (onboarding ke baad)

File: `MainActivity.setupNext()`. **Ek ek karke, har ek sirf ek baar**, aur har ek se pehle Hinglish mein samjhaya jaata hai:

| Kram | Permission | Kab | Kyun (jo dialog mein likha hai) |
|---|---|---|---|
| 1 | Mic + Notifications | App khulte hi | Sunne ke liye; background notification |
| 2 | Doosre apps ke upar dikhna (overlay) | Onboarding ke baad | *"Taaki app chhota karne par bhi Bas Bolo ek gol button ki tarah screen par rahe…"* |
| 3 | Accessibility: **"Bas Bolo: button dikhana"** | Overlay ke baad (ya pehli baar zaroorat padne par) | *"Taaki main WhatsApp, phone, Google Maps, Blinkit aur Zepto mein sahi button par peela gola dikha sakoon… Aapki jagah kuch nahi dabati, payment nahi karti, PIN ya OTP nahi padhti."* |
| 4 | Battery optimisation band | Last mein | Xiaomi/Vivo/Oppo/Realme background app maar dete hain |
| 5 | Contacts | **Sirf** jab kisi aise naam ko call karna ho jo helper nahi hai | *"Phone ke contacts mein naam dhoondhne ke liye ek baar ijazat chahiye. Agle dabbe mein Allow dabaiye."* |

Har dialog par **"Abhi nahi"** ka option hai. Accessibility mana karne par bhi app chalti hai: demo dukaanein ya bina ring ke instructions milti hain (section 21).

**Minimize hone par:** floating bubble (drag karke kahin bhi rakh sakte hain, kinare par chipak jaata hai, caption uske paas dikhta hai). Tap = bolo, long press = app kholo. Jab ring dikh rahi ho to bubble par **"👆 Screen dikhao"** pill aata hai. Guide shuru hote hi Bas Bolo khud saamne aa jaati hai.

---

## 4. Home screen

```
┌──────────────────────────────┐
│ Bas Bolo              [⌨]    │   ← Home button sirf home ke bahar dikhta hai
│ Namaste, Kamla ji 🙏          │
│ Mic dabaiye aur boliye...     │
│ ┌──────────┐ ┌──────────┐    │
│ │🍅 Sabzi   │ │📹 Rahul ko│    │
│ │mangwaiye  │ │video call │    │
│ └──────────┘ └──────────┘    │
│ ┌──────────┐ ┌──────────┐    │
│ │⚠ Emergency│ │🕘 Pichhli │    │
│ │ message   │ │ baar      │    │
│ └──────────┘ └──────────┘    │
│           ( 🎤 )              │
│ 🛡 Bas Bolo kabhi PIN ya OTP   │
│   nahi maangti                │
└──────────────────────────────┘
```

**4 tiles** (tap = wahi sentence bolna):

| Tile | Bolne jaisa | Note |
|---|---|---|
| 🍅 Sabzi mangwaiye | "Ek kilo tamatar chahiye" | |
| 📹 `<helper>` ko video call | "Rahul ko video call karni hai" | Android + helper ka number ho to helper ka naam, warna "Raju" (demo) |
| ⚠ Emergency message (laal) | "Madad chahiye" | Tap = seedha message ki taraf (poochti nahi, tap hi "haan" hai) |
| 4th tile | | History ho to **"Pichhli baar"** (2 rows, tap = dobara wahi). History na ho to: subah 5–11 aur shaam 5–9 baje **"Bhajan suniye"**, baaki time **"Khana banana seekhiye"** |

**Mic orb ki states:** hare ripples = sun rahi hai · bars = bol rahi hai · spinner = soch rahi hai.
Bolte hue mic dabao = Bas Bolo ruk jaati hai aur sunne lagti hai (status: *"Rokna ho to mic dabaiye"*).
Koi flow chal raha ho (search, guide, call) to tiles ka tap ignore hota hai, **sirf Emergency tile hamesha chalti hai**.

---

## 5. Bolna aur sunna: har flow ka base

```mermaid
flowchart LR
    SAY["say(): bolti hai + screen par chhota caption"] --> LISTEN["listenOnce(): hi-IN, 5 alternatives"]
    LISTEN --> HANDLE["handle(): rules"]
    HANDLE -- rules ko samajh aaya --> ACT[Stage ka kaam]
    HANDLE -- "nahi aaya + Claude on" --> AI["/api/brain op=turn"]
    AI --> ACT
    ACT --> SAY
```

- **Bolna:** poora sentence bolti hai, screen par chhota version (`show`) dikhta hai, kyunki log sunte hain, padhte nahi. Bolne se pehle Roman Hinglish ko Devanagari mein badla jaata hai (`voice.js`), taaki Hindi awaaz angrezi jaisi na lage. Awaaz: neural **Swara** (`/api/tts`); na mile to phone ki Hindi awaaz.
- **Sunna:** bolte waqt kabhi nahi sunti (barge-in default OFF hai, kyunki phone par awaaz atak rahi thi).
- **Chuppi:**
  - Pehli baar: *"Main sun rahi hoon, aaram se boliye."*
  - Doosri baar: *"Jab tayyar hon, mic dabaiye aur boliye."* (aur sunna band)
  - Doosre app ke andar guide ke time: 9 sec baad khud madad (nag nahi karti, max 2 baar).
  - Recipe ke time: koi tokna nahi (haath busy hain).
- **Do baar samajh nahi aaya:**
  - Shuru mein → tasveer wale buttons: *"Koi baat nahi. Jo chahiye, uski tasveer par dabaiye."*
  - Budget par → "koi bhi" maan kar dikha deti hai.
  - Quantity par → 1 maan leti hai.
- **Errors:**
  - Speech service se net error → ek baar chupchaap retry; phir *"Awaaz pehchaanne wali service se jud nahi paayi… screen par dabaakar ya neeche likh kar aage badhiye."*
  - Mic ki ijazat nahi → *"Mic ki ijazat nahi mili…"*
  - Koi aur app mic le raha hai → *"Phone ka mic nahi mil raha. Kya koi aur app mic chala raha hai?"*
- **Haath kaanpna:** 1 second ke andar ek hi button par dobara tap ek hi gina jaata hai. Buttons 56–64px+.

---

## 6. Commands jo kahin bhi chalte hain

| User bolta hai | Kya hota hai |
|---|---|
| "home screen", "home par chalo", "shuru se", "main menu" | Sab chhod kar Home (checkout ke beech mein nahi). Header ka **Home** button aur Android ka **back** bhi yahi karte hain (back: pehle home, phir minimize) |
| "ruko", "ek minute" | *"Theek hai, ruk gayi hoon. Jab tayyar hon, mic dabaiye."* |
| "samajh nahi aaya", "phir se", "kya bola" | Pichhli baat dheere (0.7 speed) dobara |
| Gussa / frustration | *"Koi baat nahi, aaram se. Main yahin hoon."* + sawaal dheere dobara |
| Gaali / blocklist | *"Maaf kijiye, is baat mein main madad nahi kar sakti."* (kabhi repeat nahi karti) |
| PIN / OTP / password / CVV bola | *"Main PIN ya OTP kabhi nahi poochti. Ye kisi ko mat bataiye, mujhe bhi nahi."* Screen par ank **••••** ho jaate hain |
| "emergency", "bachao", "gir gayi", "tabiyat kharab"… | **Kahin se bhi** Emergency flow (section 10) |
| "naam galat hai", "number badalna hai" | Profile edit (order / call ke beech mein nahi) |
| "meri jaankari dikhao", "profile kholo" | "Meri jaankari" page (sirf home par) |
| Shopping ke beech: "Raju ko call karo", "India Gate ka raasta", "biryani mangwa do" | Shop chhod kar naya kaam (sirf strong words par, taaki "phone kahan hai" jaisi baat se order na toote) |

---

## 7. Flow: Sabzi / tamatar khareedna

Trigger: "Ek kilo tamatar chahiye", "mummy ko tamatar chahiye", "डेढ़ किलो टमाटर", ya 🍅 tile.
Sabzi items: tamatar, pyaaz, aalu, doodh (bread, agarbatti, diye bhi samajhta hai).

### 7.0 Shuru ka hissa (dono raaston mein same)

```mermaid
flowchart TD
    A["Ek kilo tamatar chahiye"] --> N{Internet hai?}
    N -- Nahi --> NET[Net flow, section 15, phir wapas yahin]
    N -- Haan --> Q{Quantity boli?}
    Q -- Nahi --> QA["Theek hai, tamatar. Kitna chahiye? Jaise 'ek kilo' ya 'aadha kilo'."]
    QA --> R
    Q -- Haan --> R{Android + Blinkit/Zepto installed?}
    R -- "Haan, ring ON" --> REAL[7A: Asli dukaanein]
    R -- "Haan, ring OFF, pehli baar" --> PERM[Accessibility ki ijazat maangna]
    PERM -- on kiya --> REAL
    PERM -- mana kiya --> DEMO
    R -- Nahi / web --> DEMO[7B: Demo dukaanein]
```

- Sirf "sabzi chahiye" bola → *"Ji zaroor. Kaunsi sabzi chahiye? Jaise tamatar, aalu ya pyaaz."* (tasveer wale buttons)
- Quantity chips bhi aate hain. "dedh", "aadha", "paav", "sava", "dhai" sab samajhta hai.

### 7A. Asli Blinkit / Zepto (Android app)

**Step 1: Ijazat (sirf pehli baar, agar ring service band hai)**
> *"Main aapke liye asli Blinkit aur Zepto mein daam dekhna chahti hoon, aur sahi button par peela gola dikhana. Iske liye ek baar ijazat chahiye. Agli screen par 'Bas Bolo: button dikhana' chalu kijiye, phir wapas aaiye."*

Accessibility settings khulti hain. On kiya → aage. Mana kiya → *"Koi baat nahi. Tab tak namoone ki dukaanon ke daam dikhati hoon."* → 7B.

**Step 2: Daam compare karna (rule 1)**
> *"Ji zaroor. Main Blinkit aur Zepto mein 1 kilo tamatar ke daam dekhti hoon. Phone par dukaanein ek ek karke khulengi. Bas ek minute."*

- Har installed app search link ke saath khulti hai (`blinkit.com/s/?q=tomato`, `zeptonow.com/search?query=tomato`). Har ek ke liye max 14 sec.
- Accessibility service screen padhti hai → `realshop.js` products chhaant-ti hai:
  - Naam mein "tomato/tamatar" hona chahiye; ketchup, sauce, puree, soup, chips, cherry tomato wagairah **bahar**; ads aur out-of-stock bhi bahar.
  - Kitne packet lagenge: 1 kg = 500 g ke 2 packet; ~225 g ke pieces = 4 piece.
  - Poori zaroorat ka **total** daam nikaal ke sabse sasta pehle.
- Kisi app ne login maanga → woh app skip.
- Screen par table: har dukaan, product, total, "Sabse sasta" tag.

**Step 3: Salah**
> *"Blinkit par 1 kilo tamatar sabse saste hain: Desi Tomato, 500 gram ke 2 packet, 40 rupaye. Zepto par 44 rupaye. Mere hisaab se aapko Blinkit se order karna chahiye. Kya main Blinkit se order karne mein aapki madad karoon?"*

| User | Result |
|---|---|
| "Haan" / dukaan ki row tap | Sabse sasti dukaan |
| "Zepto se" | Zepto (doosri dukaan ka naam lene se woh) |
| "Nahi" / "rehne do" | *"Theek hai, rehne dete hain. Aur kuch chahiye?"* |
| Kuch aur | *"Kya main Blinkit se order karne mein madad karoon? Haan ya nahi boliye."* |

Kahin nahi mila → *"Maaf kijiye, dukaanon mein 1 kilo tamatar abhi nahi dikh raha. Shayad internet dheema hai. Tab tak namoone ki dukaanon ke daam dikhati hoon."* → 7B.

**Step 4: Dukaan kholna aur product chunna**
> *"Theek hai, Blinkit kholti hoon."*

- Compare wala product mil gaya → seedha Step 5.
- Na mile → 2 sabse saste: *"Blinkit par 1 kilo tamatar ke liye sabse sasta: …, 40 rupaye. Doosra: …. Kaunsa lena hai? Pehla ya doosra?"*
- "pehla", "doosra", "pachchees wala" (daam se), row tap, ya **khud kisi product ka ADD dabana** = wahi chuna gaya.
- 15 sec mein results nahi aaye → demo dukaanein.

**Step 5: ADD (rule 2, user khud dabata hai)**
> *"Theek hai, Desi Tomato. Blinkit mein iske 'ADD' button par peela gola dikh raha hai. Us par dabaiye. 1 kilo tamatar ke liye 2 packet chahiye. Pehle ek baar dabaiye, phir main batati hoon."*

(Zepto mein "gulaabi plus button".)
- Har press ke baad: *"Shabaash! Ab usi peele gole wale plus par ek baar aur dabaiye."*
- **Packet sheet** (Pack of 1 / Pack of 2) khule → sabse sasta jo zaroorat poori kare: *"Yahan alag alag packet hain. 500 gram wala 20 rupaye ka sahi rahega. Uske 'ADD' par dabaiye."* → poora hone par *"Ho gaya. Ab is parde ke upar khaali jagah par dabaiye, ya phone ka peeche wala button."*
- **Pehle se cart mein hai** → dobara nahi dalwati (double na ho): *"1 kilo tamatar pehle se aapke cart mein hai, dobara daalne ki zaroorat nahi."*
- Aadha cart mein hai → *"Ek packet pehle se cart mein hai. Plus wale button par ek baar dabaiye."*

**Step 6: Cart → Pata → Payment se pehle STOP**

| Screen | Ring | Bas Bolo |
|---|---|---|
| Product list | `cart` | *"Shabaash! 1 kilo tamatar cart mein aa gaya. Ab neeche hare 'View cart' button par dabaiye."* |
| Cart | `proceed` | *"Ye aapka cart hai, kul 40 rupaye. Ab neeche hare button par dabaiye, phir ghar ka pata chunenge."* |
| Address | `addr0` | *"Ab pata chuniye. Pehla saved pata 'Home' hai, us par peela gola hai… Naya pata daalna ho to ghar mein kisi se madad lijiye."* |
| Cart (pay button) | `proceed` | *"Pata ho gaya, kul 40 rupaye. Ab neeche hare button par dabaiye. Uske baad payment ka page aayega, wahan main ruk jaungi."* |
| **Payment** | ring hat jaati hai | *"Yahan payment ka kadam hai, kul 40 rupaye. Payment aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochungi."* |

**Step 7: Helper ko WhatsApp (optional)**
> *"Kya main Rahul ko WhatsApp par ye list taiyaar kar doon? Bhejne ke liye Send aap khud dabayenge."*

"Haan" → WhatsApp khulta hai, text likha hua: `Meri list: 1 kilo tamatar, Blinkit pe ₹40. Theek hai?` → *"WhatsApp khul gaya, list likh di hai. Theek lage to neeche hare Send button ko aap khud dabaiye."*
History mein entry: 🍅 "1 kilo tamatar · Blinkit".

**Raaste mein kuch bhi ho to:**

| Situation | Bas Bolo |
|---|---|
| Galat jagah tap | *"Ye nahi. Peele gole ke andar wale button par dabaiye."* (scroll aur 4 sec mein ek galti ignore) |
| 9 sec kuch nahi | *"Main yahin hoon. Blinkit mein peela gola dekhiye…"* (max 2 baar) |
| "kahan hai?" / "dikhao" / bubble ka "Screen dikhao" | Ring dobara + instruction dobara |
| "kar diya" | *"Achha, dekh rahi hoon."* (screen refresh) |
| Login / phone number screen | *"Blinkit pehle aapka phone number maang raha hai. Ye sirf ek baar hota hai. Number aur OTP aap khud daaliye, ya ghar mein kisi se madad lijiye. OTP main kabhi nahi padhti."* |
| Password / PIN box wali screen | Ring hat jaati hai, kuch nahi padhti: *"Is screen par main kuch nahi dekhti. PIN, OTP ya password sirf aap khud daaliye…"* |
| "nahi" / "rehne do" | Dukaan se bahar, *"Theek hai, rehne dete hain."* |

### 7B. Demo dukaanein (web, ya backup)

> *"Ji zaroor, bas ek minute. Teen dukaanon mein daam dekh rahi hoon."*

Table (namoona daam, "DEMO" tag ke saath), 1 kilo tamatar:

| Dukaan | Daam | Time |
|---|---|---|
| **Jhatpat** (Sabse sasta) | ₹20 | 10 minute |
| Turant | ₹24 | 15 minute |
| Pados ki Dukaan | ₹26 | 30 minute |

> *"Jhatpat par sabse sasta hai: 1 kilo tamatar, 20 rupaye, 10 minute mein. Turant par 24 aur Pados ki Dukaan par 26. Kya main Jhatpat kholoon?"*

- "kaunsi dukaan achhi hai?" → *"Teeno dukaanon par ek jaise tamatar milte hain, farak sirf daam aur time ka hai. Jhatpat sabse sasti hai… Meri salah hai Jhatpat se mangwaiye."*
- "Haan" → *"Ji zaroor. Jhatpat se 1 kilo tamatar, 20 rupaye mein. Main aapko step by step le chalti hoon. Main Jhatpat app kholti hoon."*

Demo app khulta hai, Bas Bolo floating bubble ban jaati hai (captions ke saath, button se door hat jaati hai):

| Step | Bas Bolo | User |
|---|---|---|
| search | *"Aapko upar search ka dabba dikh raha hai? Us par dabaiye."* | Search tap |
| (typing) | *"Main aapke liye likh deti hoon."* (khud "tamatar" type karti hai) | – |
| result | *"Maine tamatar likh diya hai. Ab 1 kilo tamatar wale dabbe par dabaiye."* | Product tap |
| add | *"Neeche 'Cart mein daalein' ka button hai, us par dabaiye."* | Add |
| gocart | *"Cart mein daal diya! Ab neeche 'Cart dekhein' dabaiye."* | Cart |
| checkout | *"Yahan kul daam dikh raha hai, 20 rupaye. Ab 'Aage badhein' dabaiye."* | Aage |
| **finish** | *"Bahut badhiya! Aap order ke aakhri kadam tak khud pahunch gaye. Ab sirf paise dene ka kadam bacha hai. Woh aap khud chuniye, Cash on Delivery ya UPI. Main PIN ya OTP kabhi nahi poochungi. Wapas jaane ke liye mujhe dabaiye."* | Bubble tap |
| wapas | *"Aap khud order ke aakhri kadam tak pahunch gaye, shabaash! Aur kuch madad karoon?"* | |

Har sahi tap par taareef: "Badhiya!", "Shabaash!", "Bilkul sahi!". Atakne par "Screen dikhao" (section 18).

---

## 8. Flow: Copy / pen / chai patti (budget wala shopping)

Catalogue (bane hue brands, demo daam): **copy/notebook** (Lekhni, Sahyadri, Akshar, Saral), **pen** (Likho, Rekha, Sulekh), **chai patti** (Assam Gold, Chuski). Claude on ho to koi bhi cheez ("ghar ki chappal").

```mermaid
flowchart TD
    A["Notebook mangwaani thi"] --> B["Theek hai, copy. Kitne rupaye tak ki dekhoon?"]
    B --> C["50-60 rs ki"]
    C --> D{Android + shop app?}
    D -- Haan --> REAL["Asli Blinkit/Zepto, budget ke saath (7A jaisa)"]
    D -- Nahi --> E["Ji zaroor, bas ek minute dijiye..."]
    E --> F{Claude on?}
    F -- Haan --> W["Web search: 2-3 asli products, daam, rating"]
    F -- Nahi --> CAT[Sample catalogue]
    W --> O[Options]
    CAT --> O
    O --> Q["quality kaunsi achhi?"] --> ADV[Salah + tasveerein]
    O --> CH["50 wali book karni hai, kaise karein?"] --> G[Demo Bazaar app mein guide]
    ADV --> CH
```

1. *"Theek hai, copy. Kitne rupaye tak ki dekhoon?"* Chips: ₹50 tak · ₹50 se ₹100 · Koi bhi. ("pachaas saath", "100 tak", "koi bhi" sab samajhta hai.)
2. *"Ji zaroor, bas ek minute dijiye. Main dekh kar batati hoon ki kaun kaun si available hain."* 7 sec baad bhi chal raha ho → *"Bas thoda sa aur. Alag alag dukaanon ke daam mila rahi hoon."*
3. Options: *"Mil gayi! Humare paas Lekhni ki 100 page wali, 50 rupaye ki. Aur Sahyadri ki 200 page wali, 55 rupaye ki. Kaunsi chahiye? Kuch poochhna ho to poochhiye."* Budget mein na mile → *"Aapke budget mein theek wali nahi mili. Sabse paas ye hain:"*
4. "Quality 100 page wale ki achhi hogi na?" → *"Ji, bilkul sahi kaha. Dono alag alag company ki hain. Lekhni ki 100 page wali ka kaagaz mota hai, syahi peeche nahi aati, aur log ise 5 mein se 4.6 star dete hain. Sahyadri wali mein page zyada hain, par kaagaz patla hai…"* + dono ki tasveer side by side.
5. Chunna: daam se ("50 wali"), pages se, brand se, "pehli / doosri", ya tap. Bina "kaise karein" ke → read-back: *"Lekhni ki 100 page wali, 50 rupaye ki. Kya main ise order karne mein aapki madad karoon?"* (kabhi guess nahi karti)
6. "kaise karein / book karni hai" → *"Main aapko step by step le chalti hoon. Main Bazaar app kholti hoon."* → wahi guide jaise 7B (search → result → add → cart → checkout → payment se pehle STOP).

Claude off ho aur anjaan cheez boli → *"Maaf kijiye, abhi main sirf copy, pen aur chai patti dhoondh sakti hoon. Inmein se kuch chahiye?"*

---

## 9. Flow: Video call / phone call

### 9A. Asli call (Android app)

Trigger: "Rahul ko video call karni hai", "beti ko phone lagao", "बेटे को वीडियो कॉल", ya 📹 tile.
"video" shabd ho → WhatsApp video call; warna normal phone call.

```mermaid
flowchart TD
    A["Rahul ko video call karo"] --> H{Helper se match? rishta ya naam}
    H -- Haan --> CF
    H -- Nahi --> CP{Contacts ki ijazat?}
    CP -- Nahi --> ASK["Ek baar ijazat chahiye... Allow dabaiye"] --> CP
    CP -- Haan --> M{Contacts mein kitne mile?}
    M -- 1 --> CF
    M -- "2-3" --> PICK["Kaunse wale? Pehla, doosra ya teesra"] --> CF
    M -- 0 --> WHO["Naam phir se boliye"] --> H
    CF["Rahul ko WhatsApp par video call karoon? Number 4 3 2 1 par khatam hota hai."] -- haan --> NET{Video: internet?}
    NET -- Nahi --> NETF[Net flow]
    NET -- Haan --> G[Ring ki ijazat check]
    G --> WA[WhatsApp chat khulti hai]
    WA --> R1["Ring: call button / menu"]
    R1 --> R2["Ring: Video call"]
    R2 -- user dabata hai --> LIVE[Call shuru: Bas Bolo chup]
    LIVE --> END{Call khatam}
    END -- baat hui --> D1["Rahul se baat ho gayi."]
    END -- nahi uthaya --> D2["Rahul ne call nahi uthaya. Dobara lagaun?"]
```

1. **Kaun:** pehle helper se match (rishta "beta" = helper ka rishta, ya naam sound se match: "राहुल" = "Rahul"). Nahi to phone ke contacts (Devanagari aur Roman naam ko ek "sound skeleton" mein badal ke compare).
   - Kai naam: *"Contacts mein 2 naam mile: Rahul Sharma aur Rahul Office. Kaunse wale? Pehla, doosra ya teesra boliye."*
   - Koi nahi: *"Maaf kijiye, Rahul naam ka number contacts mein nahi mila. Naam ek baar phir boliye, jaise contacts mein likha hai."*
   - Naam hi nahi bola: *"Zaroor. Kisse baat karni hai? Unka naam boliye."* (helper ka chip bhi dikhta hai)
   - Contacts mana: *"Koi baat nahi. Contacts ke bina main sirf aapke helper ko call laga sakti hoon."*
2. **Confirm (kabhi guess nahi):** *"Rahul ko WhatsApp par video call karoon? Unka number 4 3 2 1 par khatam hota hai."* "haan" kahin bhi ho ("haan lagao bhai") to haan. "Nahi" → naam phir se.
3. **Ring ki ijazat** band ho to ek baar maangti hai: *"WhatsApp mein sahi button par peela gola dikhane ke liye mujhe ek baar ijazat chahiye…"*
4. **WhatsApp:** *"Theek hai, WhatsApp kholti hoon. Upar call wale button par peela gola dikhaungi."*
   - Purana WhatsApp (seedha video button): *"WhatsApp mein upar video call wale button par peela gola hai. Use dabaiye, video call lag jaayegi."*
   - Naya WhatsApp (ek phone button jo menu kholta hai): *"WhatsApp khul gaya. Upar right mein phone wale button par peela gola hai. Use dabaiye, ek chhota menu khulega."* → *"Ek chhota menu khula hai. Usme 'Video call' par peela gola hai. Use dabaiye."*
   - Ring nahi ho sakti to: *"Wahan upar right mein phone wala button dabaiye, phir 'Video call' chuniye."*
   - WhatsApp nahi hai → normal phone call par chali jaati hai.
5. **Call lag gayi** → ring hat jaati hai, caption khaali, Bas Bolo **bilkul chup** (video ke upar kuch nahi aata). History mein entry.
6. **Call khatam** → Bas Bolo khud saamne aati hai:
   - Baat hui: *"Rahul se baat ho gayi. Aur kuch madad chahiye to boliye."*
   - Nahi uthaya: *"Rahul ne call nahi uthaya. Kya main dobara call lagaun?"* → "haan" = dobara.
7. 45 sec mein call nahi lagi → ring apne aap hat jaati hai.

**Phone call:** *"Theek hai, phone ka app kholti hoon. Number likh diya hai. Hare call button par peela gola dikhaungi."* → dialer mein number bhara hua → ring `dial` → *"Neeche hare call button par peela gola hai. Use dabaiye, call lag jaayegi."* Call button **user khud** dabata hai.

### 9B. Demo call (web): "Baat-Cheet" app
Log: Raju (pota), Meena (beti), Suresh (beta).
1. *"Zaroor, Raju se video call karte hain. Main aapko step by step le chalti hoon. Main Baat-Cheet app kholti hoon."*
2. *"Ye Baat-Cheet app hai. Isme Raju ka naam dhoondhiye, aur us par dabaiye."*
3. *"Ab upar right mein camera wala button dabaiye. Phone wala nahi, camera wala."*
4. *"Raju ko video call ja rahi hai. Baat khatam ho jaaye, to neeche laal button dabaiye."* (demo timer chalta hai)
5. *"Call khatam. Aapne khud video call kar li, shabaash! Agli baar bas boliye, 'Raju ko video call'."*

---

## 10. Flow: Emergency

Sabse important flow. **Kahin se bhi** chalta hai: beech order mein, beech guide mein, kisi bhi screen par.

**Trigger:**
| Type | Shabd | Kab chalta hai |
|---|---|---|
| Strong | emergency, bachao, ambulance, tabiyat kharab, gir gaya/gayi, chot lag gayi, saans nahi, seene mein dard, chakkar aa, SOS (Hindi Devanagari bhi) | **Hamesha**, kahin bhi |
| Soft | madad chahiye, madad karo, help chahiye/karo | Sirf jab koi guide na chal raha ho (guide mein "madad" ka matlab "is screen par madad" hota hai) |
| Laal tile | "Emergency message" | Hamesha. Tap = "haan", seedha message |

Emergency aate hi sab ruk jaata hai (order, queue sab saaf).

```mermaid
flowchart TD
    T{Trigger} -- laal tile --> HN1{Helper number hai?}
    T -- bolkar --> HN2{Helper number hai?}
    HN1 -- Haan --> SEND
    HN2 -- Haan --> Q["Ghabraiye mat, main yahin hoon. Kya main Rahul ko WhatsApp par emergency message likh doon? Ya 112 par call lagaoon?"]
    HN1 -- Nahi --> NO112
    HN2 -- Nahi --> NO112["Ghabraiye mat, main yahin hoon. Ghar ke kisi ka number mere paas nahi hai. Kya main 112 par call lagaoon?"]
    Q -- "haan / bhejo / message" --> SEND["WhatsApp: message likha hua, ring on Send"]
    Q -- "112 / police / ambulance" --> C112
    NO112 -- haan --> C112["Dialer mein 112, ring on call button"]
    SEND -- user Send dabata hai --> SENT["Message chala gaya. Kya Rahul ko phone bhi lagaoon?"]
    SENT -- haan --> CALL[Rahul ko phone: dialer + ring]
    SENT -- "112" --> C112
```

**Message jo WhatsApp mein likha aata hai (helper ko):**
```
🚨 Madad chahiye! Main Kamla hoon. Mujhe turant madad chahiye. Please jaldi call karo ya ghar aao. (Bas Bolo se bheja)
```

**Dialogues:**
1. Message: *"Theek hai. Rahul ko message likh rahi hoon. WhatsApp mein neeche hare Send button ko aap dabaiye."*
2. Ring: *"Neeche hare Send button par peela gola hai. Use dabaiye, message chala jaayega."*
3. Bhej diya: *"Message chala gaya. Kya Rahul ko phone bhi lagaoon?"* → haan → phone call flow (9A, normal call).
4. 112: *"Theek hai, 112 laga rahi hoon. Phone ke app mein hara call button aap dabaiye."*
5. WhatsApp nahi khula: *"WhatsApp nahi khul paaya. Kya main 112 par call lagaoon?"*
6. Dialer nahi khula: *"Maaf kijiye, phone ka app nahi khul paaya. 1 1 2 par khud call kijiye."*
7. "Nahi" → *"Theek hai. Kuch aur chahiye to mic dabaiye."*

**Screen (laal card):** helper ka naam + number ke last 4 ank + poora message preview. Buttons: **WhatsApp par bhejiye** · (bhejne ke baad) **Rahul ko phone lagaiye** · **112 par call** (hamesha dikhta hai).

**Rules:** message **khud kabhi nahi bhejti**, call **khud kabhi nahi lagati**. Send / call ka button hamesha user dabata hai. Ring 90 sec baad apne aap hat jaati hai.
Web par: WhatsApp `wa.me` link naye tab mein khulta hai, ring nahi hoti, aur Send hone ke baad Bas Bolo ko pata nahi chalta.

---

## 11. Flow: Restaurant se khana (Swiggy / Zomato)

**Sirf Android app.** Web par: *"Restaurant se khana mangwana Bas Bolo ki phone wali app mein hota hai…"*

Trigger: "Biryani mangwa do", "Zomato se pizza order karo", "bahar se khana mangwana hai". 26 dishes pehchaanti hai (biryani, pizza, dosa, thali, momos, chole bhature, paneer tikka…). Sabzi/grocery ("tamatar mangwana") ya Instamart iske andar nahi aate.

| Kadam | Ring | Bas Bolo |
|---|---|---|
| Dish nahi boli | – | *"Kya khana mangwana hai? Jaise biryani, pizza, dosa ya thali."* |
| Koi app nahi | – | *"Is phone mein Swiggy ya Zomato nahi hai. Ghar mein kisi se ek daalwa lijiye…"* |
| App khulna | – | *"Ji zaroor. Swiggy mein biryani dhoondhti hoon. Zomato se chahiye to 'Zomato' boliye."* |
| Zomato search | suggestion | Bas Bolo khud dish type karti hai → *"Upar 'biryani' likh diya hai. Neeche 'Biryani' par peela gola hai, us par dabaiye. Restaurant dikhenge."* |
| Restaurants | 1st resto | Pehle 4 (ads chhod ke) mein se rating se top 2: *"…pehla Biryani Ghar, 4.3 star, 25 se 30 minute mein. Doosra …. Pehle par peela gola hai, us par dabaiye. Doosra chahiye to 'doosra' boliye."* |
| Menu | `dish.add` | *"Biryani Ghar ka menu khul gaya. Chicken Biryani, 299 rupaye. Iske 'ADD' par peela gola hai…"* "doosra" → agli dish |
| Customise sheet | `additem` | *"Yahan size ya kuch extra chun sakte hain. Jo pehle se chuna hai woh theek hai. Neeche 'Add item' wale button par dabaiye."* |
| Doosre resto ka cart | `replace` | *"Aapke cart mein pehle se kisi aur restaurant ka khana pada hai… Theek hai to peele gole wale 'Replace' par dabaiye. Nahi to 'nahi' boliye."* |
| Cart mein aaya | `cart` | *"Shabaash! Chicken Biryani cart mein aa gaya. Ab neeche 'View Cart' par dabaiye."* |
| Cart / address | `proceed` / `addr0` | Pata chunwaana |
| **"Place order / Pay" button** | **koi ring nahi** | *"Ab aakhri kadam hai. Kul 349 rupaye. Neeche wala button dabane se order pakka hoga aur paise lagenge. Pehle pata aur daam dekh lijiye. Payment aap khud chuniye… Main PIN ya OTP kabhi nahi poochungi."* |

- Beech mein "Zomato" bola → app badal jaati hai.
- 20 sec tak restaurant nahi dikhe → *"…Shayad internet dheema hai. Thoda ruk kar 'dikhao' boliye."*
- Menu par bank offers mein "credit card" likha hota hai, isliye wahan payment wale shabd ignore hote hain.

---

## 12. Flow: Raasta (Google Maps)

**Sirf Android app.** Trigger: "India Gate jaana hai", "station ka raasta batao", "मंदिर कैसे जाएं". "paidal" = walk, "bus/metro se" = transit, warna gaadi. "ghar" = Maps mein saved Home.

1. Jagah nahi boli: *"Zaroor. Kahan jaana hai? Jagah ka naam boliye, jaise India Gate ya paas ka hospital."*
2. Confirm: *"India Gate ka raasta dikhaun? Haan ya nahi boliye."* (paidal ho to "paidal wala")
3. Internet check → ring ki ijazat check → *"Theek hai, Google Maps kholti hoon. Raasta ban jaaye to neeche Start button dikhaungi."*
4. Ring `start`: *"Raasta taiyaar hai. Neeche Start button par peela gola hai. Use dabaiye, phir Google Maps bolkar raasta batayega."*
5. Start dabaya → Bas Bolo chup, caption: *"Google Maps raasta bata raha hai…"*. History mein entry. 60 sec baad ring apne aap hat jaati hai.

---

## 13. Flow: Recipe, step by step

Trigger: "Paneer ki sabzi kaise banate hain", "aloo paratha ki recipe", "dal banana sikhao".

- **Claude off** → seedha YouTube search: *"YouTube par paneer ki sabzi ki vidhi khol rahi hoon. Jo pasand aaye, us par dabaiye."*
- **Claude on:**
  1. *"Zaroor! Paneer ki sabzi banana sikhati hoon. Bas ek pal, vidhi taiyaar kar rahi hoon."* (saath mein YouTube videos bhi dhoondhti hai)
  2. Saaman + time: *"Paneer ki sabzi. Ise banane mein lagbhag 30 minute lagte hain. [saaman ki list]. Saaman taiyaar ho jaaye to 'aage' boliye, main pehla step bataungi."*
  3. *"Step 1. … Ho jaaye to 'aage' boliye."* Screen: "Step 1/8: …"

| User | Kya hota hai |
|---|---|
| "aage", "ho gaya", "agla", "phir kya" | Agla step |
| "peeche", "pichla" | Pichla step |
| "phir se", "dobara" | Wahi step dobara |
| "saaman", "kya kya chahiye" | Saaman ki list |
| "video", "dikhao" | *"3 video mile. Pehla chalaoon?"* → YouTube (recipe band nahi hoti, wapas aakar aage chal sakte hain) |
| "bas", "band karo" | Recipe band |
| "namak kitna daalna hai?" | Claude current step ke context se jawab deta hai |
| Chup | Koi tokna nahi (status: *"Agla step: 'aage' boliye"*) |

Aakhir: *"Bas, ho gaya! Paneer ki sabzi taiyaar hai. Garma garam parosiye. Video dekhna ho to 'video dikhao' boliye."*

---

## 14. Flow: Bhajan aur gaane

Trigger: "Bhajan sunaao", "Hanuman chalisa lagao", "Kishore Kumar ke gaane sunao", ya bhajan tile.

1. Bhagwaan nahi bataya: *"Zaroor! Kaunse bhagwaan ka bhajan sunna chahenge? Jaise Hanuman ji, Krishna ji, Shiv ji ya Durga Maa."* Buttons: Hanuman ji, Shri Krishna, Shiv ji, Shri Ram, Ganesh ji, Durga Maa, Sai Baba, Lakshmi Maa. ("bajrangbali", "kanha", "bholenath", "mata rani" sab samajhti hai.)
2. Gaana: *"Kaunsa gaana sunna hai? Gaane ka ya gaayak ka naam boliye, jaise Lata Mangeshkar ya Kishore Kumar."*
3. *"Achha, Hanuman ji ke bhajan. Ek pal, achhe wale dhoondhti hoon."* → Claude YouTube par dhoondhta hai, har link check hota hai. 3 din cache (`bb.yt`).
4. *"5 bhajan mile. Pehla chalaoon? Ya jo pasand ho, us par dabaiye."* → "haan" / "doosra" / tap.
5. *"YouTube khol rahi hoon. Wapas aana ho to mujhe dabaiye."*

Claude off / kuch na mile → YouTube search khulta hai.

---

## 15. Flow: Internet band hai

Jin kaamon ko internet chahiye, unse **pehle** check hota hai: shopping, video call (phone call ko nahi chahiye), Maps, khana, recipe, videos.

```mermaid
flowchart TD
    A[Internet nahi] --> B["Aapka internet dheema ya band lag raha hai. Kripya internet chalu kar lijiye, ya aap kahein to main chalu kar doon?"]
    B -- "haan / tu kar de / chalu kar do" --> C{Android?}
    C -- Haan --> D["Internet panel khulta hai, ring service Wi-Fi ya Mobile data on karti hai"]
    C -- Web --> E["Phone ki settings mein Wi-Fi ya Mobile data chalu kijiye."]
    B -- nahi --> X["Theek hai. Internet chalu ho jaaye to mujhe phir se boliye."]
    D --> P{Har 1 sec check}
    E --> P
    P -- aa gaya --> OK["Internet chalu ho gaya!"] --> RESUME[Jo maanga tha wahi aage chalta hai]
    P -- 25 sec mein nahi --> FAIL["Abhi bhi internet nahi aa raha. Shayad signal kamzor hai..."]
```

- Android par: *"Theek hai, main Wi-Fi chalu kar rahi hoon."* / *"…mobile data chalu kar rahi hoon."* Agar khud nahi dab saka: *"Internet ki settings khol rahi hoon. Wi-Fi ke saamne wala button dabaiye."*
- Dono pehle se on hain phir bhi net nahi: *"Wi-Fi aur mobile data dono chalu hain, phir bhi internet nahi aa raha. Shayad signal kamzor hai."*
- Ye **akela case** hai jahan Bas Bolo khud kuch dabati hai, aur sirf user ke kehne par. Kabhi kuch **band** nahi karti.
- Screen par bhi buttons hain (chalu karein / rehne dein).

---

## 16. Flow: Naam / umar / emergency number badalna

Trigger (badalne wala shabd zaroori hai, taaki "mera naam Kamla hai" ya "Rahul ko phone lagao" se edit shuru na ho):
"Mera naam galat hai", "umar badalni hai", "emergency number change karna hai", "Rahul ka number badlo", "meri jaankari badalni hai".
Order, call, guide ya Maps ke beech mein ye nahi chalta.

| Field | Bas Bolo poochti hai | Read-back | Save hone par |
|---|---|---|---|
| Kya badalna (saaf nahi) | *"Zaroor. Kya badalna hai? Aapka naam, umar, ya emergency wale ka naam ya number?"* | – | – |
| Naam | *"Abhi main aapko Kamla ji bulati hoon. Aapka sahi naam kya hai? Boliye."* | *"Kamla Devi ji, sahi hai?"* | *"Ho gaya! Ab main aapko Kamla Devi ji bulaungi."* |
| Umar | *"Aapki umar kitni hai? Jaise 60 saal, ya 70 saal."* | *"60 – 70 saal, sahi hai?"* | *"Ho gaya! Umar badal di."* |
| Helper ka naam | *"Emergency mein main Rahul se madad maangti hoon. Ab kiska naam rakhun?"* | *"Priya, sahi hai?"* | *"Ho gaya! Ab emergency mein main Priya se madad maangungi."* |
| Helper ka number | *"Rahul ka naya number boliye, ek ek ank karke."* | *"9 8 7 6 5 4 3 2 1 0. Ye number sahi hai?"* | *"Ho gaya! Rahul ka naya number save ho gaya."* |

- "emergency contact badalna hai" → pehle naam, phir number.
- 10 ank nahi → *"Number mein 10 ank hone chahiye. Ek ek ank karke phir se boliye."* 2 galti ke baad keyboard ka option.
- "Nahi" read-back par → phir se boliye. "rehne do" → *"Theek hai, kuch nahi badla."*
- Screen par card: Naam · Umar · Emergency mein madad · Unka number (jo badal raha hai woh highlight).

### 16b. "Meri jaankari" page (dekhna + badalna, tap se)

- **Kholna:** home screen ke upar "**(K) Meri jaankari**" button, jisme naam ka pehla akshar hota hai. Ya bolkar: "meri jaankari dikhao", "profile kholo", "settings" (sirf home par, kisi kaam ke beech mein nahi). Android ka back button ya ← page band karta hai.
- **Kholte hi:** *"Ye aapki jaankari hai. Jo badalna ho, us par dabaiye."*
- **Page par:** naam, umar aur bhasha wala card; *Aapke baare mein* (Naam · Umar · Bhasha); *Atak gaye to madad* (Woh aapke kaun hain · Unka naam · Unka WhatsApp number); privacy note; *Pichhli baar* (kitne kaam yaad hain, "Mitaayein" do baar dabane par).
- **Badalna:** row par "Badlein" → wahin editor khulta hai:
  - Naam / unka naam: likhiye, ya mic dabakar boliye.
  - Number: +91 ke saath likhiye, ya bolkar. Ank kai baar mein bhi bol sakte hain (*"Abhi 3 ank hue. Aage ke ank boliye."*).
  - Umar / bhasha / rishta: chips dabaiye, ya boliye.
  - Jo suna woh dabbe mein aa jaata hai aur padhkar sunaya jaata hai: *"… Sahi hai to 'Save karein' dabaiye."* **Save tabhi hota hai jab "Save karein" dabayein.** "Rehne dein" → kuch nahi badla.
- **Galti:** khaali naam → *"Naam khaali nahi reh sakta…"*. Number 10 ank ka nahi → *"Number mein 10 ank hone chahiye. Ek baar dekh lijiye."*. Pehle jaisa hi ho → *"Ye pehle se yahi hai. Kuch nahi badla."*
- **Save ke baad:** row hari ho jaati hai, aur greeting, home ka video call tile aur akshar ka size (umar 60+ ho to bade) turant badal jaate hain. Code: `app/profile.js`.

---

## 17. Ek saath kai cheezein, aur mann badalna

- **Kai cheezein:** "Copy aur doodh chahiye" → *"Theek hai, pehle copy dekh lete hain, phir doodh."* Pehla khatam hote hi: *"…Ab doodh ki baari."*
- **Mann badla (replace):** "nahi, copy nahi chahiye, doodh bas kar do" → *"Theek hai, copy rehne dete hain. Ab doodh dekhte hain."* (doosre app ke andar se bhi)
- **Joda (add):** "Pyaaz bhi chahiye" → *"Theek hai, copy ke baad pyaaz bhi le lenge."* Aadha order nahi tootta.
- **Rehne do:** current cheez band, list mein agli ho to woh shuru.

---

## 18. "Screen dikhao" aur peela gola (ring)

### Demo app (web)
```mermaid
flowchart LR
    A["Atak gaye: 'samajh nahi aa raha' / 'kahan hai' / 9 sec chup / galat tap"] --> B["Theek hai, main 'Screen dikhao' button chalu karti hoon."]
    B --> C["Ijazat dialog: 'Doosre apps ke upar dikhne ki ijazat' (Phase 2 preview)"]
    C -- "Ijazat dein / haan" --> D["Ho gaya! ... 'Screen dikhao' ka peela button dikhega. Abhi us par dabaiye."]
    C -- "Abhi nahi" --> E["Koi baat nahi. Main bolkar batata rahungi."]
    D --> F[Tap: spotlight sahi button par]
    F --> G["Accha, aapko ek peele rang ka gola dikh raha hai? Uske andar wale button par dabaiye."]
```

| User (ring dikh rahi hai) | Bas Bolo |
|---|---|
| "ye wala na?", "yahi?" | *"Haan haan, wahi! Us par dabaiye."* |
| "kar diya" (par dabaa nahi) | *"Abhi dabaa nahi lagta. Peele gole ke andar ek baar halke se dabaiye."* |
| "aap hi kar do" | *"Ye button aap khud dabaiye, taaki agli baar yaad rahe. Main dikha deti hoon."* |
| "wapas" / back arrow | *"Theek hai, ek kadam peeche."* |
| Galat tap | *"Ye nahi. Peele gole ke andar wale button par dabaiye."* |

### Asli apps (Android)
- `GuideService` (accessibility) screen padhti hai aur `RingView` button ke around pulsing ring banata hai. **Tap kabhi nahi karti.**
- Sirf ye apps dekhti hai: Blinkit, Zepto, Swiggy/Instamart, Zomato, WhatsApp, Google Maps, phone dialer (aur internet ke liye Settings).
- Ring keys: `p0.add`, `cart`, `proceed`, `addr0`, `callmenu`, `video`, `voice`, `dial`, `send`, `start`, `additem`, `replace`, restaurant/dish keys.
- Bubble ka **"👆 Screen dikhao"** → ring dobara + *"Ye dekhiye, peela gola yahan hai…"*
- Flow beech mein kat jaaye to ring reh sakti hai; Home dabane se hatti hai (auto-timeout abhi shopping ke liye nahi bana).

---

## 19. Pichhli baar (history)

- Entry kab banti hai: order cart/payment tak pahuncha, call lagi, raasta shuru hua, recipe load hui, bhajan chala, khana payment tak pahuncha.
- Max 8 entries (`bb.history`), ek hi cheez dobara aaye to upar aa jaati hai.
- Home par 4th tile: icon (🍅 🛍️ 📹 📍 🍲 🎵 🍽️) + title + "Blinkit · kal" / "abhi" / "3 din pehle".
- Row tap = wahi sentence dobara bolna (e.g. "1 kilo tamatar chahiye").

---

## 20. Safety: Bas Bolo kya kabhi nahi karti

| Kabhi nahi | Code mein kaise |
|---|---|
| Payment nahi karti, payment button par ring nahi | Payment screen → ring hatao, flow `done` |
| PIN / OTP / password / CVV nahi maangti, nahi padhti | Password box wali screen = `secure`, kuch nahi padha jaata; bola gaya to ank mask |
| User ki jagah tap nahi karti | Service sirf ring banati hai (internet on karna akela exception, wo bhi kehne par) |
| WhatsApp message khud nahi bhejti | `wa.me` / WhatsApp mein text bhar ke Send par ring; Send user dabata hai |
| Call khud nahi lagati | Dialer / WhatsApp khol ke ring; call button user dabata hai |
| Guess nahi karti | Har chunav, naam, number ka read-back aur "haan" ke baad hi aage |
| Jaldi nahi karti | Dheemi awaaz (60+ ke liye aur dheemi), 9 sec ka sabar, max 2 nudge |
| API key ke bina tootti nahi | Claude optional; rules + sample data |
| Login nahi karwati | *"Number aur OTP aap khud daaliye, ya ghar mein kisi se madad lijiye."* |

---

## 21. Fallback: kuch na mile to kya hota hai

| Kya nahi hai | Kya hota hai |
|---|---|
| Claude key / credits | Rules + sample catalogue (copy, pen, chai patti); recipe/bhajan → YouTube search; anjaan cheez → "abhi main sirf … dhoondh sakti hoon" |
| Android app (sirf web) | Demo dukaanein, Bazaar, Baat-Cheet; khana/Maps nahi; emergency `wa.me` + `tel:112` |
| Blinkit/Zepto installed nahi | Demo dukaanein |
| Accessibility mana | Shopping: demo dukaanein. Call/Maps: bina ring ke bolkar instructions |
| Kisi shop mein product nahi / 15 sec timeout | Demo dukaanein |
| Internet | Section 15 |
| Neural awaaz (`/api/tts`) | Phone/browser ki Hindi awaaz |
| Mic / speech service | ⌨ keyboard box + tap wale buttons |
| Brave / Firefox | "Google Chrome mein kholiye" |
| Helper ka number nahi | Emergency → 112; WhatsApp list ka offer nahi |
| Contacts ki ijazat nahi | Sirf helper ko call |

---

## 22. Phone par kya save hota hai

Sab kuch **sirf isi phone par**, koi server nahi:

| Key | Kya |
|---|---|
| `bb.profile` | bhasha, naam, umar, helper {rishta, naam, number}, done/skipped |
| `bb.history` | pichhle 8 kaam |
| `bb.yt` | YouTube results ka 3 din ka cache |
| Android prefs | `onboarded`, `askedOverlay`, `askedGuide`, `askedBattery` (har permission ek hi baar) |

Server (`/api/brain`, `/api/tts`) ko sirf wahi jaata hai jo us waqt bola gaya (Claude ke liye) ya jo bolna hai (awaaz ke liye).

---

## 23. Abhi tak verify nahi hua

CLAUDE.md ke notes ke hisaab se, ye cheezein **asli phone par test nahi hui**:

- Blinkit ka cart bar, cart screen aur checkout ke ids (regex guess hain)
- Zepto parser aur Blinkit-Zepto comparison
- WhatsApp / dialer mein ring
- Internet toggle (OnePlus par)
- Swiggy menu step, Zomato typing, asli apps mein cart/address
- Barge-in (default OFF hai)
- Chunked voice, naya bubble
- **Instamart:** search deep link nahi mila (`INSTAMART_SEARCH = null`), isliye compare mein nahi aata
- **Amazon:** bana hi nahi
- Bhasha ka chunav save hota hai, par app abhi bhi Hinglish mein hi bolti hai
- Claude credits khatam the (9 Dec) → abhi app rules par chal rahi hai; naye ops (`recipe`, `videos`) ke liye Vercel redeploy chahiye

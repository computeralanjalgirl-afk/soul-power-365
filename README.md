# SOUL POWER 365 – Unique You · IT Teachers Edition

> Not for your phone. For your soul. 💜

SOUL POWER 365 is a static, mobile-first web app. It sits behind the QR code on the 3D-printed keychain. Each visit plays a "soul charging" animation and then shows that day's bilingual (Arabic/English) message. There are 365 messages, one per day.

- No login, no backend, no database, no paid API, no personal data.
- Progress, favourites and settings are saved in the browser (`localStorage`) on the teacher's own phone.
- Works in Android and iPhone browsers. Nothing to install (it can also be added to the Home Screen).

---

## 1. Project structure

```
soul-power-365/
├── index.html              ← all screens (welcome, charging, today, journey, favourites)
├── css/style.css           ← visual identity (palette, glass cards, animations)
├── js/app.js               ← logic: daily calendar, charging, sharing, image export
├── data/messages.json      ← ✏️ THE 365 MESSAGES (edit this file)
├── manifest.webmanifest    ← "Add to Home Screen" support
├── assets/                 ← icons + link-preview image (og-image.jpg)
├── tools/make_qr.py        ← generates the print-ready QR code
└── .nojekyll               ← needed for GitHub Pages
```

## 2. How the daily logic works

| Rule | Implementation |
|---|---|
| The journey starts on the first visit | Pressing **Start Your Journey** saves the start date (Riyadh calendar day) |
| One new message per calendar day | `day = (today − startDay) mod 365 + 1` |
| Saudi time | Fixed **Asia/Riyadh (UTC+3, no daylight saving)**, whatever timezone the phone is set to |
| Unlock at midnight | Midnight in Riyadh. The countdown shows the time left, and an open page switches to the new message by itself |
| Same message all day | Calculated from the date, never random |
| Missed days | The day number follows the calendar, and missed messages appear in *My Energy Journey* |
| No future messages | The journey list only renders unlocked days |
| Day 365 | Celebration with confetti and the closing message |
| Day 366 | A new 365-day cycle starts automatically ("Cycle 2" badge). The gift never expires |
| Storage cleared or new phone | A new journey starts from Day 1 (by design, since there are no accounts) |

## 3. Deploy for free (permanent HTTPS URL)

### Option A: GitHub Pages (recommended)
1. Create a free account at github.com. Then create a **public** repository, e.g. `soul-power-365`.
2. Click **Add file → Upload files**, drag in **everything inside** this folder (keep the folder structure), then click **Commit**.
3. Go to **Settings → Pages**. Under **Source**, choose *Deploy from a branch*, select branch `main` and folder `/ (root)`, then click **Save**.
4. After about a minute your site is live at `https://YOUR-USERNAME.github.io/soul-power-365/`.

### Option B: Netlify
1. Go to app.netlify.com and choose **Add new site → Deploy manually**.
2. Drag this folder onto the page.
3. Under **Site configuration → Change site name**, pick a permanent name, e.g. `soul-power-365` → `https://soul-power-365.netlify.app`.

### Option C: Cloudflare Pages
Go to **Workers & Pages → Create → Pages → Upload assets** and upload the folder. You get `https://<name>.pages.dev`.

> ⚠️ **Choose the final URL before printing.** The QR code points to that URL forever. Don't rename the repository or site afterwards. For extra safety, point a domain you own at the site (all three hosts support free custom domains). Then you can switch hosts later without reprinting.

## 4. Create the QR code (after deployment)

```bash
pip install "qrcode[pil]"
python tools/make_qr.py https://YOUR-USERNAME.github.io/soul-power-365/
```
This creates `tools/qr-soul-power-365.png` (2000 px) and `.svg` with high error correction (H). Before you print eight keychains:
- Print the QR at least **2 cm × 2 cm**, dark on light, and keep the white margin.
- Test scan it with an iPhone camera and an Android camera.

Optional: in `index.html`, change `og:image` to the full URL (`https://…/assets/og-image.jpg`) so WhatsApp link previews show the image.

## 5. Update messages without changing the QR/URL

The QR points to the site address, not to a file. Upload changed files to the same place and the URL stays the same.

1. Open `data/messages.json`. Each entry looks like this:
   ```json
   { "id": "sp365-001", "day": 1, "arabic": "…", "english": "…", "category": "self-worth" }
   ```
2. Edit the `arabic` / `english` text (keep the quotes; use `\"` for a quote inside text).
3. Keep **365 entries with days 1–365**. Day 365 is shown in the celebration.
4. Check that the JSON is valid (e.g. paste it into jsonlint.com).
5. Upload the file again:
   - **GitHub:** open `data/messages.json` → ✏️ Edit → paste → **Commit**.
   - **Netlify/Cloudflare:** drag the folder in again.
6. Changes appear within about 1–10 minutes. The app always asks for the latest file, and teachers keep their journey day.

The same applies to the design: edit `css/style.css` or `index.html` and upload them again.

## 6. Test locally

```bash
cd soul-power-365
python3 -m http.server 8000      # then open http://localhost:8000
```
(Opening `index.html` by double-click won't load the messages file. Use a local server.)

To preview another day, open the browser DevTools console and run:
```js
s = JSON.parse(localStorage['sp365:v1']); s.startDay -= 9; localStorage['sp365:v1'] = JSON.stringify(s); location.reload(); // → Day 10
localStorage.clear(); location.reload();   // reset to the first-visit welcome
```

## 7. Features checklist

- First-scan welcome: fingerprint scan, heart lights up, bilingual letter, 3 feature cards. The welcome shows only once. Revisit it with the ⓘ **About** button.
- Daily charging animation on every visit: battery 0→100% with energy particles, rotating messages, **FULLY CHARGED!**, then the message reveal. There is a Skip button.
- Daily message screen shows the day counter, date, Arabic + English, year progress bar, "Tomorrow, a new message awaits you." and a live countdown.
- **Share Positive Energy** opens WhatsApp with a prefilled message (no contacts access, nothing sent automatically).
- **Save My Message** creates a 1080×1920 branded story image (Share/Save on phones, Download on computers).
- **My Favorites** and **My Energy Journey** (unlocked messages only, plus a locked "next day" card).
- Day 365 celebration with confetti. The cycle restarts on its own.
- Optional sound (off by default; 🔇 button). Respects *Reduce Motion*. Arabic RTL and English LTR. Large touch targets.
- If the messages file can't load (offline), the last cached copy is used.

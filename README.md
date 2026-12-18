# RBT coin community page

Single-page static site for **RBT (Review Booster Token, BNB Smart Chain)**. No build step, no framework, no dependencies, no secrets.

It shows live burn numbers, a Join / Not now form and a Telegram button. All data comes from the Review Booster app's public API.

## Setup

1. Open `app.js` and set the one config line at the top:
   ```js
   const API = "https://YOUR-MAIN-APP-DOMAIN"; // no trailing slash
   ```
2. In Review Booster (Admin → Coin) set the **coin-site origin** to the URL where this site is hosted (used for CORS).
3. In `index.html` change `og:image` and `twitter:image` to the absolute `https://…/assets/og.png` URL so Telegram shows the preview card.
4. Deploy the folder as static files (e.g. Vercel; `vercel.json` has clean URLs and cache headers).

Local preview: `python3 -m http.server 4010` and open http://localhost:4010.

## Pages

- `index.html`: the live page (burn numbers, Join / Not now, Telegram).
- `about.html` (`/about`): what RBT is, how it works, how we grow, the planned coin split and why to join. Static, no API calls. The coin split is marked as a plan; update the copy once the contracts are deployed.

Copy rules for both pages: no promises about price or profit, never say customers are rewarded for reviews (Google forbids it), and don't describe the product as blocking bad reviews.

## API contract (read by `app.js`)

- `GET  /api/public/coin` → `{ enabled, launched, supply, burned, burnedPct, burns:[{day,tokens,txUrl}], contractUrl? }`
- `POST /api/public/coin/join` → body `{ choice: "join"|"not_join", name?, device }`, returns `{ ok, choice, telegramUrl? }`
- `POST /api/public/coin/click` → body `{ device }`
- `GET  /api/public/coin/live` → `{ enabled, now, celebration: { seq, kind, title, message, at } | null }` (polled every 15 s)

The main endpoint also returns `banner` (one line at the top) and `posts` (up to 5 news / event cards). All of it is plain text and is written with `textContent`.

While `launched` is false (or the API is unreachable or the placeholder `API` is unchanged) the page shows **"Launching soon"** and no numbers. The burn feed and contract link only appear once launched. The contract link is shown only if the API sends `contractUrl` (https URL).

The device id is a random value kept in `localStorage`. No email, wallet or IP is collected by this site.

## Celebrations (played from Admin → Coin)

`celebrate.js` + `celebrate.css` hold five full-screen scenes: `treasure` (a chest opens and the coin comes out), `fireworks`, `goldrain`, `rocket` and `burn`. When the admin presses **Play for everyone**, every open page shows it within about 15 seconds, once per click. A visitor who opens the page more than 2 minutes after a click does not see it. `prefers-reduced-motion` gets a still coin and the message card.

Preview any of them yourself, for you only: `/?demo=treasure&t=Big%20title&m=Small%20message`.

## Logo

Files in `assets/`: `coin.svg` (master), `coin-256.png`, `coin-512.png`, `coin-1024.png` (transparent), `og.png` (1200×630), `favicon.png`.

**A token logo is not stored in the contract.** After deployment it must be submitted to BscScan, CoinGecko, CoinMarketCap, PancakeSwap and Trust Wallet. Use the 256 and 512 px PNGs for those submissions.

## Disclaimer

No price, profit or return is promised anywhere. Footer says: "Not financial advice. Crypto is risky."

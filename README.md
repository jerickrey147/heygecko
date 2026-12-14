# 🦎 HeyGecko

**Your Solana gecko analyst.** Paste a token or a wallet and get full, data-grounded analysis: token due diligence, wallet recaps with PnL, a daily market update and a friendly roast. Every figure traces back to the CoinGecko API call that produced it.

Built for the CoinGecko × Superteam **Long Tail** hackathon, **Consumer Apps** track.

> Live demo: https://heygecko.vercel.app/ · Demo video (≤ 3 min): https://www.youtube.com/watch?v=a1CHZWBToIo

HeyGecko is for Solana holders who want a clear answer about a wallet or token without reading a wall of dashboards: paste an address, or connect a wallet, and get it in plain language.

## Screenshots

![HeyGecko home page on desktop](docs/home-desktop.jpg)

<img src="docs/home-mobile.jpg" alt="Gecko trader card deck on a phone" width="320">

## Tools

| Tool | What it does |
| --- | --- |
| **Gecko Analysis** | Address or ticker → price (24h/7d/30d, 1y daily history), market cap, liquidity, pools, 90-day OHLCV candles, recent trades, top holders, mint/freeze authority, GT Score, honeypot flag, a 0-100 risk score and a Gemini-written memo with `[S#]` citations. |
| **Wallet Recap** | A collectible **3D wallet card** (flip it, pick a gecko character, 13 shader finishes, light/dark theme, backgrounds; export front/back PNG or a WebM spin) followed by a **scroll-through story**: value count-up, PnL bars, holdings treemap, trade bars, allocation donut and risk flags, with a scroll-spy nav and a live market ticker. |
| **Roast My Wallet** | Gemini roasts the *portfolio* using only real wallet facts, with a useful tip at the end. |
| **Today's Update** | SOL price, trending and brand-new Solana pools, CoinGecko's own AI insights, and an anchor-style summary. Pools link into Gecko Analysis. |

## Grounding

- Gemini (`GEMINI_MODEL=gemini-3.5-flash-lite`) only receives typed facts and is told to use nothing else.
- A verifier checks every number in the model’s text against the facts. If one can’t be matched, that text is discarded and the rules engine writes the summary instead.
- Without a Gemini key, or if Gemini fails, a deterministic rules engine writes from the same data.
- Each report lists every API call used (the "Sources" panel).

## How CoinGecko API is used (Analyst plan, server-side only)

Base `https://pro-api.coingecko.com/api/v3`, header `x-cg-pro-api-key`.

| Endpoint | Used for |
| --- | --- |
| `/onchain/wallets/{addr}/balances`, `/pnl` | Holdings, values, 24h change, PnL |
| `/coins/markets` | Token logos in the holdings chart |
| `/onchain/networks/solana/tokens/{addr}`, `/info`, `/top_holders`, `/pools` | Market data, security, holders, pools |
| `/onchain/networks/solana/pools/{pool}/ohlcv/day`, `/trades` | Candles and recent trades |
| `/onchain/networks/solana/trending_pools`, `/new_pools` | Today's Update |
| `/onchain/search/pools` | Ticker to token address |
| `/coins/{id}/market_chart` | 1-year daily history |
| `/insights` | CoinGecko AI coin insights |
| `/simple/price`, `/search/trending`, `/ping` | SOL price, trending coins, health |

Calls are cached, de-duplicated, retried on 429 and capped by `CG_MAX_CALLS_PER_HOUR`. Attribution ("Data provided by CoinGecko", "On-chain data provided by GeckoTerminal") appears on every page and the share card.

## How Solana is used

- **On-chain data:** everything runs on network id `solana`: SPL token and wallet data, mint and freeze authority checks, holder analysis and Solscan links.
- **Wallet connect:** Phantom, Solflare or Backpack. Connecting only reads the public address.
- **Record on Solana:** a finished token check can be written on-chain as a memo signed by the user (`HeyGecko check | <mint> | risk N/100 | <date>`). It moves no tokens.
- **Solana Action and Blink:** `GET/POST /api/actions/check?mint=<address>`, with `/actions.json` mapping `/analysis` links to it. Any Blink client can load it. Share buttons use the app’s own `/analysis?q=<address>` link. Unfurling directly on X needs the Action to be registered with Dialect.

## Run it

```bash
npm install
cp .env.example .env.local   # add COINGECKO_API_KEY and GEMINI_API_KEY
npm run dev                  # http://localhost:3000
npm run verify               # typecheck + secret scan
```

Check `/api/health` to confirm both keys are picked up. Deploy to Vercel with the same env vars.

## Project layout

```
src/lib/cg.ts        CoinGecko client (cache, budget, source trace)
src/lib/token.ts     token report + risk engine
src/lib/wallet.ts    wallet recap engine
src/lib/update.ts    market snapshot
src/lib/gemini.ts    Gemini client
src/lib/ground.ts    number verifier
src/lib/writers.ts   memo / roast / recap / news writers (+ rules fallback)
src/app/api/*        wallet, token, update, health
src/lib/card3d/      Three.js card engine, shaders and card art
src/components/      CardStage (3D card + controls), Story (reveals, treemap, scroll-spy)
src/app/*            landing + the four tools
```

## Built during the hackathon

HeyGecko v1 is a new project built from scratch for this hackathon.

## Security

No key is ever sent to the browser. `npm run check:secrets` scans for key-shaped strings. Never commit `.env.local`.

## Design and motion
- Live Three.js night-sky backdrop with a CSS fallback when WebGL is unavailable.
- Gecko trader cards fan out on hover on desktop and work as a tap-through deck on phones.
- `src/components/fx/Fx.tsx` holds the interface effects and `src/app/fx.css` their styles.
- Icons are from [Lucide](https://lucide.dev). Motion respects `prefers-reduced-motion`.

## Roast trophies
`src/lib/trophies.ts` turns wallet facts into Bronze / Silver / Gold trophies (7 families + 1 special badge).
Art lives in `public/trophies/<family>-<tier>.webp`. To tune a threshold, edit the matching rule in `RULES`; to change a
title or caption, edit `FAMILIES`. The top trophy is also passed to the Gemini roast prompt and the rules-engine fallback.

## About `overrides` in package.json
Next.js 15 pins an old `postcss` (8.4.31) that `npm audit` flags. The `overrides` entry forces the patched version, so
`npm install` reports 0 vulnerabilities. Don't run `npm audit fix --force`: it jumps Next.js to v16 (a breaking change).

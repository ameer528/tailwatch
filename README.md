# Tailwatch

**An AI agent that watches the long tail of Solana tokens and tells you which ones are real before you buy.**

- Live app: https://tailwatch-psi.vercel.app
- Demo video: ADD YOUR VIDEO LINK HERE
- Hackathon: Long Tail (CoinGecko API x Superteam), AI Agents track
- Built from scratch during the hackathon window (started 5 December 2026)

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## The problem

Thousands of new Solana tokens launch every day, and many are traps: thin liquidity, whales holding most of the supply, fake volume, pump-and-dump pricing. Tailwatch scores them in plain English before you buy.

## Screenshots

| Feed and risk scores | Swap blocked on a red token |
| --- | --- |
| ![Feed](screenshot-feed.png) | ![Swap blocked](screenshot-swap-blocked.png) |

| Ask the agent | Tail Digest |
| --- | --- |
| ![Ask](screenshot-ask.png) | ![Digest](screenshot-digest.png) |

## What it does

- **Live feed.** New and trending Solana pools, refreshed every minute. Filter by Lower risk, Caution or High risk.
- **Risk score (0-100).** Every token gets a green, yellow or red badge and a "Why?" list in plain English. The [How the score works](https://tailwatch-psi.vercel.app/about) page lists every factor.
- **Check any token.** Paste a Solana token address to score it, even if it is not in the feed.
- **Ask the agent.** Ask questions like "Which tokens under $5M market cap have smart-money wallets accumulating?". The answer comes from live CoinGecko data and cites the tokens it used.
- **Tail Digest.** The top 5 opportunities and top 5 dangers, with a one-tap post for X. One digest is shared by everyone, rebuilt every 4 hours, and refreshed daily by a scheduled job.
- **Check & swap.** Connect a Solana wallet and swap through Jupiter, behind a risk gate: red is blocked, yellow needs a confirmation, green opens the swap box.

## How CoinGecko API is used

CoinGecko data drives the whole product. Every score, answer and digest entry comes from these endpoints, all under `https://pro-api.coingecko.com/api/v3`:

| Endpoint | Used for |
| --- | --- |
| `/onchain/networks/solana/new_pools` | the live feed of new pools |
| `/onchain/networks/solana/trending_pools` | the trending feed |
| `/onchain/networks/solana/pools/{address}` | scoring a single token on the swap page |
| `/onchain/networks/solana/tokens/{address}/pools` | finding the main pool for a pasted token address |
| `/onchain/networks/solana/tokens/{address}/info` | holder count and holder concentration |
| `/onchain/networks/solana/tokens/{address}/top_traders` | the smart-money signal |

The chat agent and the digest answer only from this data and cite the numbers. The API key stays on the server and is never sent to the browser. Responses are cached to protect API limits. "Data by CoinGecko API" appears on every page.

## How Solana is used

- **Onchain data.** All market and holder data is Solana onchain data from CoinGecko's onchain endpoints (network id `solana`).
- **Wallets and swaps.** Users can connect a Solana wallet and swap through Jupiter's embedded Plugin. The user signs every transaction in their own wallet.
- **Risk gate.** Tailwatch checks the token before the swap box appears. Red tokens are blocked.

## How the risk score works

Points add up to a score from 0 (safest) to 100 (riskiest):

| Factor | Points |
| --- | --- |
| Liquidity depth | up to 30 |
| Holder concentration (top 10 holders' share) | up to 25 |
| Volume vs liquidity (wash-trading sign) | up to 20 |
| Extreme 24h price swings (pump-and-dump sign) | up to 20 |
| Token age | up to 15 |
| Number of holders | up to 10 |
| Liquidity vs total value | up to 10 |
| Smart-money signal from top traders | -8 to +6 |
| Verified by GeckoTerminal | -10 |

Green is under 35, yellow is 35 to 54, red is 55 and above.

**Smart money.** CoinGecko does not label wallets as smart money. Tailwatch looks at each token's top 10 traders by realized profit and counts how many are profitable and still net buyers (they have bought more than they sold). Three or more lowers the score. If profitable traders have sold more than they bought, the score goes up. The top-traders endpoint is in beta, so some tokens have no trader data and that factor is skipped.

## Honest limits

- The agent and digest work from a live snapshot (new pools from roughly the last 48 hours plus current trending pools), not weekly history, and the agent says so.
- Risk scores are automated estimates, not financial advice. A green score does not mean a token is safe.
- The AI runs on free tiers. If both are busy, the app falls back to a data-only answer.

## Run it yourself

You need Node.js 18 or newer and a CoinGecko API key.

1. Clone the repo and open the folder.
2. Run `npm install`.
3. Copy `.env.example` to `.env.local` and put your own key in `COINGECKO_API_KEY`. The AI keys are optional.
4. Run `npm run dev` and open http://localhost:3000.

Without an AI key the app still works: the agent falls back to data-only answers and the digest uses a plain headline.

## Tech

Next.js and Tailwind CSS on Vercel. AI answers: Groq (free tier) first, Google Gemini (free tier) as backup. Swaps and wallet connect: Jupiter Plugin. A Vercel Cron job refreshes the digest daily.

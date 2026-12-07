# Tailwatch

**An AI agent that watches the long tail of Solana tokens and tells you which ones are real before you buy.**

- Live app: https://tailwatch-psi.vercel.app
- Demo video: ADD YOUR VIDEO LINK HERE
- Built for the **Long Tail** hackathon (CoinGecko API x Superteam, on Solana)

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## The problem

Thousands of new Solana tokens launch every day, and many are traps: thin liquidity, hidden whales, fake volume, pump-and-dump pricing. Tailwatch scores them in plain English before you buy.

## What it does

- **Live feed.** New and trending Solana pools, refreshed every minute. Filter by Lower risk, Caution or High risk.
- **Risk score (0-100).** Every token gets a green, yellow or red badge and a "Why?" list in plain English. See the [How the score works](https://tailwatch-psi.vercel.app/about) page for every factor.
- **Check any token.** Paste a Solana token address to score it, even if it is not in the feed.
- **Ask the agent.** Ask questions like "Which tokens under $5M market cap have smart-money wallets accumulating?". The answer comes from live CoinGecko data and cites the tokens it used.
- **Tail Digest.** The top 5 opportunities and top 5 dangers, with a one-tap post for X. One digest is shared by everyone, rebuilt every 4 hours, and refreshed daily by a scheduled job.
- **Check & swap (Solana).** Connect a Solana wallet and swap through Jupiter, behind a risk gate:
  - red: the swap is blocked
  - yellow: the person must confirm they understand the risks
  - green: the swap box opens, with a reminder that nothing is risk-free
- **Share card.** Links to the app show a branded preview image on X.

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

## How "smart money" is defined

CoinGecko does not label wallets as smart money. Tailwatch looks at each token's top 10 traders by realized profit and counts how many are profitable and still net buyers (they have bought more than they have sold). Three or more lowers the risk score. If profitable traders have sold more than they bought, the score goes up. The top-traders endpoint is in beta, so some tokens have no trader data and that factor is skipped.

## CoinGecko API endpoints used

All under `https://pro-api.coingecko.com/api/v3`:

- `/onchain/networks/solana/new_pools`
- `/onchain/networks/solana/trending_pools`
- `/onchain/networks/solana/pools/{address}`
- `/onchain/networks/solana/tokens/{address}/pools`
- `/onchain/networks/solana/tokens/{address}/info` (holder count and distribution)
- `/onchain/networks/solana/tokens/{address}/top_traders` (profit and buy/sell flow of top wallets)

The API key stays on the server and is never sent to the browser. Responses are cached to protect API limits.

## Honest limits

- The agent and digest work from a live snapshot (new pools from roughly the last 48 hours plus current trending pools), not weekly history, and the agent says so.
- Risk scores are automated estimates, not financial advice. A green score does not mean a token is safe.
- Top-traders data is beta and may be missing for older tokens.
- The AI runs on free tiers. If both are busy, the app falls back to a data-only answer.
- Wallet connect and swaps are handled by Jupiter's embedded Plugin.

## Tech

- Next.js and Tailwind CSS, hosted on Vercel
- AI answers: Groq (free tier) first, Google Gemini (free tier) as backup
- Swaps and wallet connect: Jupiter Plugin
- Scheduled job: Vercel Cron refreshes the digest daily

## Run it yourself

1. Clone the repo and run `npm install`.
2. Set environment variables:
   - `COINGECKO_API_KEY` (required)
   - `GROQ_API_KEY` (AI, optional)
   - `GEMINI_API_KEY` (AI backup, optional)
3. Run `npm run dev`.

Without an AI key the app still works: the agent falls back to data-only answers and the digest uses a plain headline.

# Tailwatch

**An AI agent that watches the long tail of Solana tokens and tells you which ones are real before you buy.**

Live app: https://tailwatch-psi.vercel.app

Built for the **Long Tail** hackathon (CoinGecko API x Superteam, on Solana).

Data by [CoinGecko API](https://www.coingecko.com/en/api).

## What it does

- **Live feed.** New and trending Solana pools, refreshed every minute.
- **Risk score (0-100).** Every token gets a green, yellow or red badge and a plain-English "Why?". The score combines:
  - liquidity depth
  - holder concentration and holder count
  - volume vs liquidity (a wash-trading sign)
  - token age
  - extreme 24h price swings (a pump-and-dump sign)
  - liquidity vs total value
  - a bonus for tokens verified by GeckoTerminal
- **Ask the agent.** Ask questions like "Which tokens under $5M market cap have smart-money wallets accumulating?". The answer uses live CoinGecko data and cites the tokens it used.
- **Tail Digest.** A daily summary of the top 5 opportunities and top 5 dangers, with a one-tap copy button for X.

## CoinGecko API endpoints used

All under `https://pro-api.coingecko.com/api/v3`:

- `/onchain/networks/solana/new_pools`
- `/onchain/networks/solana/trending_pools`
- `/onchain/networks/solana/tokens/{address}/info` (holder count and distribution)
- `/onchain/networks/solana/tokens/{address}/top_traders` (profitable wallets and net buyers)

## How "smart money" is defined

CoinGecko does not label wallets as smart money. Tailwatch looks at each token's top 10 traders and counts how many are profitable, still holding, and net buyers. The agent reports those counts, nothing more.

## Honest limits

- The agent works from a live snapshot of roughly the last 48 hours, not weekly history, and says so.
- Risk scores are automated estimates, not financial advice.
- The AI uses a free tier. If it is busy, the app falls back to a data-only answer.

## Tech

Next.js, Tailwind CSS, Vercel. AI answers by Google Gemini (free tier). The CoinGecko API key stays server-side and is never sent to the browser. Responses are cached to protect API limits.

## Run it yourself

1. Clone the repo and run `npm install`.
2. Set environment variables:
   - `COINGECKO_API_KEY`
   - `GEMINI_API_KEY`
3. Run `npm run dev`.# tailwatch

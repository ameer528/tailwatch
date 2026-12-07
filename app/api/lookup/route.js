// Server-side only. Turns a pasted Solana token address into its main pool address.
const BASE = "https://pro-api.coingecko.com/api/v3";

export const maxDuration = 30;

export async function GET(request) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) return Response.json({ error: "Server is missing COINGECKO_API_KEY." }, { status: 500 });
  const headers = { "x-cg-pro-api-key": key, accept: "application/json" };

  const address = (new URL(request.url).searchParams.get("address") || "").trim();
  if (!/^[1-9A-HJ-NP-Za-km-z]{32,44}$/.test(address)) {
    return Response.json({ error: "That does not look like a Solana address." }, { status: 400 });
  }

  // 1. Treat it as a token address. CoinGecko ranks its pools by liquidity and volume.
  try {
    const res = await fetch(`${BASE}/onchain/networks/solana/tokens/${address}/pools?page=1`, {
      headers,
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) {
      const json = await res.json();
      const pools = json.data || [];
      // Prefer a pool where this token is the main (base) token, so the score is about this token.
      const best =
        pools.find((p) => p.relationships?.base_token?.data?.id === "solana_" + address) || pools[0];
      const poolAddress = best?.attributes?.address;
      if (poolAddress) return Response.json({ poolAddress });
    }
  } catch (e) {
    // fall through to the next check
  }

  // 2. Maybe they pasted a pool address instead.
  try {
    const res = await fetch(`${BASE}/onchain/networks/solana/pools/${address}`, {
      headers,
      next: { revalidate: 60 },
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return Response.json({ poolAddress: address });
  } catch (e) {
    // fall through
  }

  return Response.json(
    { error: "We could not find that token on Solana. Check the address and try again." },
    { status: 404 }
  );
                            }

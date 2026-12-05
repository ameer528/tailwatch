// Server-side only. The API key lives in the COINGECKO_API_KEY environment variable.
const BASE = "https://pro-api.coingecko.com/api/v3";

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

export async function GET(request) {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) {
    return Response.json(
      { error: "Server is missing COINGECKO_API_KEY." },
      { status: 500 }
    );
  }

  const { searchParams } = new URL(request.url);
  const mode = searchParams.get("mode") === "trending" ? "trending_pools" : "new_pools";
  const url = `${BASE}/onchain/networks/solana/${mode}?include=base_token,dex&page=1`;

  try {
    const res = await fetch(url, {
      headers: { "x-cg-pro-api-key": key, accept: "application/json" },
      // Cache for 60 seconds so we do not burn API credits.
      next: { revalidate: 60 },
    });

    if (!res.ok) {
      const text = await res.text();
      return Response.json(
        { error: `CoinGecko returned ${res.status}`, detail: text.slice(0, 300) },
        { status: 502 }
      );
    }

    const json = await res.json();
    const included = json.included || [];
    const byId = Object.fromEntries(included.map((i) => [i.type + ":" + i.id, i]));

    const pools = (json.data || []).map((p) => {
      const a = p.attributes || {};
      const rel = p.relationships || {};
      const token = byId["token:" + rel.base_token?.data?.id]?.attributes || {};
      const dex = byId["dex:" + rel.dex?.data?.id]?.attributes || {};
      const tx = a.transactions?.h24 || {};
      return {
        id: p.id,
        address: a.address,
        tokenAddress: token.address || null,
        name: token.name || (a.name || "").split(" / ")[0],
        symbol: token.symbol || "?",
        image: token.image_url || null,
        dex: dex.name || null,
        priceUsd: num(a.base_token_price_usd),
        fdvUsd: num(a.fdv_usd),
        marketCapUsd: num(a.market_cap_usd),
        liquidityUsd: num(a.reserve_in_usd),
        volume24h: num(a.volume_usd?.h24),
        change1h: num(a.price_change_percentage?.h1),
        change24h: num(a.price_change_percentage?.h24),
        buys24h: tx.buys ?? null,
        sells24h: tx.sells ?? null,
        createdAt: a.pool_created_at || null,
      };
    });

    return Response.json({ pools, source: "CoinGecko API", fetchedAt: new Date().toISOString() });
  } catch (e) {
    return Response.json({ error: "Could not reach CoinGecko." }, { status: 502 });
  }
        }

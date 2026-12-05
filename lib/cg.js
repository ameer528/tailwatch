// Shared CoinGecko helpers. Server-side only.
import { scoreRisk } from "./risk";

const BASE = "https://pro-api.coingecko.com/api/v3";

function hdrs() {
  const key = process.env.COINGECKO_API_KEY;
  if (!key) throw new Error("Server is missing COINGECKO_API_KEY.");
  return { "x-cg-pro-api-key": key, accept: "application/json" };
}

const num = (v) => {
  const n = parseFloat(v);
  return Number.isFinite(n) ? n : null;
};

async function getTokenInfo(address) {
  if (!address) return null;
  try {
    const res = await fetch(`${BASE}/onchain/networks/solana/tokens/${address}/info`, {
      headers: hdrs(),
      next: { revalidate: 300 },
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data?.attributes || null;
  } catch (e) {
    return null;
  }
}

// mode: "new" or "trending". Returns pools with a risk score attached.
export async function getScoredPools(mode) {
  const path = mode === "trending" ? "trending_pools" : "new_pools";
  const url = `${BASE}/onchain/networks/solana/${path}?include=base_token,dex&page=1`;
  const res = await fetch(url, { headers: hdrs(), next: { revalidate: 60 } });
  if (!res.ok) throw new Error(`CoinGecko returned ${res.status}`);
  const json = await res.json();
  const included = json.included || [];
  const byId = Object.fromEntries(included.map((i) => [i.type + ":" + i.id, i]));

  const base = (json.data || []).map((p) => {
    const a = p.attributes || {};
    const rel = p.relationships || {};
    const token = byId["token:" + rel.base_token?.data?.id]?.attributes || {};
    const dex = byId["dex:" + rel.dex?.data?.id]?.attributes || {};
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
      change24h: num(a.price_change_percentage?.h24),
      createdAt: a.pool_created_at || null,
      source: mode,
    };
  });

  return Promise.all(
    base.map(async (pool) => {
      const info = await getTokenInfo(pool.tokenAddress);
      const risk = scoreRisk({
        pool,
        holders: info?.holders || null,
        verified: info?.gt_verified === true,
      });
      return { ...pool, risk };
    })
  );
}

// Looks at a token's top 10 traders (by realized profit) and summarizes them.
export async function getSmartMoney(address) {
  if (!address) return null;
  try {
    const url =
      `${BASE}/onchain/networks/solana/tokens/${address}/top_traders` +
      `?traders=10&sort=realized_pnl_usd_desc&include_address_label=true`;
    const res = await fetch(url, { headers: hdrs(), next: { revalidate: 300 } });
    if (!res.ok) return null;
    const json = await res.json();
    const traders = json.data?.attributes?.traders || [];
    if (!traders.length) return null;

    let profitable = 0;
    let stillHolding = 0;
    let netBuyers = 0;
    let realized = 0;
    const labeled = [];
    for (const t of traders) {
      const r = num(t.realized_pnl_usd) ?? 0;
      const bal = num(t.token_balance) ?? 0;
      const buy = num(t.total_buy_usd);
      const sell = num(t.total_sell_usd);
      realized += r;
      if (r > 0) profitable++;
      if (r > 0 && bal > 0) stillHolding++;
      if (buy != null && sell != null && buy > sell) netBuyers++;
      const tag = t.label || t.name;
      if (tag && labeled.length < 3) labeled.push(tag);
    }
    return {
      tradersChecked: traders.length,
      profitableTraders: profitable,
      profitableAndStillHolding: stillHolding,
      netBuyers,
      totalRealizedPnlUsd: Math.round(realized),
      labeledWallets: labeled,
    };
  } catch (e) {
    return null;
  }
  }

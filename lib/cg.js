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

// Some tokens have a symbol like "{}". Fall back to the first word of the name.
function cleanSymbol(symbol, name) {
  if (symbol && /[A-Za-z0-9]/.test(symbol)) return symbol;
  const word = String(name || "").trim().split(/\s+/)[0];
  return word ? word.slice(0, 10) : "?";
}

async function getTokenInfo(address) {
  if (!address) return null;
  try {
    const res = await fetch(`${BASE}/onchain/networks/solana/tokens/${address}/info`, {
      headers: hdrs(),
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    return json.data?.attributes || null;
  } catch (e) {
    return null;
  }
}

// Looks at a token's top 10 traders (by realized profit) and summarizes them.
// Uses only fields that are always present: realized profit and total buys vs sells.
// (CoinGecko lists this endpoint as Beta, and old or major tokens may be unsupported.)
export async function getSmartMoney(address) {
  if (!address) return null;
  try {
    const url =
      `${BASE}/onchain/networks/solana/tokens/${address}/top_traders` +
      `?traders=10&sort=realized_pnl_usd_desc&include_address_label=true`;
    const res = await fetch(url, {
      headers: hdrs(),
      next: { revalidate: 300 },
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) return null;
    const json = await res.json();
    const traders = json.data?.attributes?.traders || [];
    if (!traders.length) return null;

    let profitable = 0;
    let profitableNetBuyers = 0;
    let netBuyers = 0;
    let realized = 0;
    const labeled = [];
    for (const t of traders) {
      const r = num(t.realized_pnl_usd) ?? 0;
      const buy = num(t.total_buy_usd);
      const sell = num(t.total_sell_usd);
      const isNetBuyer = buy != null && sell != null && buy > sell;
      realized += r;
      if (r > 0) profitable++;
      if (isNetBuyer) netBuyers++;
      if (r > 0 && isNetBuyer) profitableNetBuyers++;
      const tag = t.label || t.name;
      if (tag && labeled.length < 3) labeled.push(tag);
    }
    return {
      tradersChecked: traders.length,
      profitableTraders: profitable,
      profitableNetBuyers,
      netBuyers,
      totalRealizedPnlUsd: Math.round(realized),
      labeledWallets: labeled,
    };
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
    const name = token.name || (a.name || "").split(" / ")[0];
    return {
      id: p.id,
      address: a.address,
      tokenAddress: token.address || null,
      name,
      symbol: cleanSymbol(token.symbol, name),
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
      // Trader lookups only for tokens with real liquidity, to save API calls.
      const [info, traders] = await Promise.all([
        getTokenInfo(pool.tokenAddress),
        (pool.liquidityUsd || 0) >= 20000 ? getSmartMoney(pool.tokenAddress) : Promise.resolve(null),
      ]);
      const risk = scoreRisk({
        pool,
        holders: info?.holders || null,
        verified: info?.gt_verified === true,
        traders,
      });
      return { ...pool, risk, smartMoney: traders };
    })
  );
}

import { getScoredPools } from "../../../lib/cg";
import { generateText } from "../../../lib/gemini";

export const maxDuration = 30;

// Keep the digest for 15 minutes so we do not burn API credits or AI quota.
let cache = null;
const TTL = 15 * 60 * 1000;

const usd = (n) => {
  if (n == null) return "n/a";
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + Math.round(n);
};

function shape(p, kind) {
  const level = kind === "opp" ? "ok" : "bad";
  const reasons = p.risk.factors.filter((f) => f.level === level).slice(0, 2).map((f) => f.text);
  return {
    symbol: p.symbol,
    name: p.name,
    poolAddress: p.address,
    riskScore: p.risk.score,
    riskLabel: p.risk.label,
    capUsd: p.marketCapUsd ?? p.fdvUsd,
    capType: p.marketCapUsd != null ? "market cap" : "FDV",
    liquidityUsd: p.liquidityUsd,
    volume24h: p.volume24h,
    change24h: p.change24h,
    reason: reasons.join(" "),
  };
}

function buildTweet(date, opps, dangers, origin) {
  for (let n = 5; n >= 1; n--) {
    const lines = [`Tail Digest ${date}`, ""];
    if (opps.length) lines.push(`✅ Worth a look: ${opps.slice(0, n).map((p) => p.symbol).join(", ")}`);
    if (dangers.length) lines.push(`🚩 Danger zone: ${dangers.slice(0, n).map((p) => p.symbol).join(", ")}`);
    lines.push("", "Solana long-tail tokens, risk-scored. Data by @coingecko_api", origin);
    const text = lines.join("\n");
    // X counts every link as 23 characters.
    if (text.length - origin.length + 23 <= 280) return text;
  }
  return `Tail Digest ${date}\nSolana long-tail tokens, risk-scored. Data by @coingecko_api\n${origin}`;
}

function buildFullText(date, headline, opps, dangers, origin) {
  const line = (p) =>
    `- ${p.symbol}: risk ${p.riskScore}/100, ${p.capType} ${usd(p.capUsd)}, liquidity ${usd(p.liquidityUsd)}. ${p.reason}`.trim();
  return [
    `Tail Digest ${date}`,
    headline,
    "",
    "Top 5 opportunities (lowest risk):",
    ...opps.map(line),
    "",
    "Top 5 dangers (high risk, heavy trading):",
    ...dangers.map(line),
    "",
    `Data by CoinGecko API. Not financial advice. ${origin}`,
  ].join("\n");
}

export async function GET(request) {
  if (cache && Date.now() - cache.t < TTL) return Response.json(cache.data);

  try {
    const origin = new URL(request.url).origin;
    const [fresh, trending] = await Promise.all([
      getScoredPools("new"),
      getScoredPools("trending"),
    ]);

    const map = new Map();
    for (const p of [...trending, ...fresh]) {
        const k = p.symbol.toLowerCase();
      if (!map.has(k)) map.set(k, p);
    }
    const all = [...map.values()];

    // Opportunities: lowest risk with real liquidity. Relax the filter if too few pass.
    const byRisk = (a, b) => a.risk.score - b.risk.score || (b.volume24h || 0) - (a.volume24h || 0);
    let opps = all.filter((p) => p.risk.score <= 40 && (p.liquidityUsd || 0) >= 50000).sort(byRisk);
    if (opps.length < 5) {
      const rest = all
        .filter((p) => !opps.includes(p) && p.risk.label !== "red" && (p.liquidityUsd || 0) >= 20000)
        .sort(byRisk);
      opps = [...opps, ...rest];
    }
    opps = opps.slice(0, 5);

    // Dangers: red tokens that real money is flowing through come first.
    const byVolume = (a, b) => (b.volume24h || 0) - (a.volume24h || 0);
    const reds = all.filter((p) => p.risk.label === "red");
    let dangers = [
      ...reds.filter((p) => (p.volume24h || 0) >= 10000).sort(byVolume),
      ...reds.filter((p) => (p.volume24h || 0) < 10000).sort(byVolume),
    ];
    if (dangers.length < 5) {
      const rest = all.filter((p) => !dangers.includes(p)).sort((a, b) => b.risk.score - a.risk.score);
      dangers = [...dangers, ...rest];
    }
    dangers = dangers.slice(0, 5);

    const counts = { green: 0, yellow: 0, red: 0 };
    all.forEach((p) => counts[p.risk.label]++);

    const aiHeadline = await generateText(
      "You write one short market-mood line for a daily Solana token digest. Use only the numbers given. Plain text, maximum 35 words, no markdown, no hype, no advice.",
      JSON.stringify({
        tokensChecked: all.length,
        counts,
        topOpportunities: opps.map((p) => p.symbol),
        topDangers: dangers.map((p) => p.symbol),
      }),
      300
    );
    const headline =
      aiHeadline ||
      `Of ${all.length} Solana tokens checked, ${counts.red} look high risk and ${counts.green} look lower risk.`;

    const date = new Date().toISOString().slice(0, 10);
    const oppsOut = opps.map((p) => shape(p, "opp"));
    const dangersOut = dangers.map((p) => shape(p, "danger"));

    const data = {
      date,
      headline,
      usedAI: !!aiHeadline,
      totalChecked: all.length,
      counts,
      opportunities: oppsOut,
      dangers: dangersOut,
      tweet: buildTweet(date, oppsOut, dangersOut, origin),
      fullText: buildFullText(date, headline, oppsOut, dangersOut, origin),
    };
    cache = { t: Date.now(), data };
    return Response.json(data);
  } catch (e) {
    return Response.json({ error: e.message || "Could not build the digest." }, { status: 502 });
  }
      }

import { getScoredPools } from "../../../lib/cg";
import { generateText } from "../../../lib/gemini";

export const maxDuration = 30;

const SYSTEM = `You are Tailwatch, an analyst for the long tail of Solana tokens.
You answer ONLY from the DATA the user message provides. It is a live snapshot from the CoinGecko API: newly created pools (roughly the last 48 hours) and currently trending pools. It has no weekly history. If a question needs data that is not there (for example "this week"), say so in one sentence, then answer with what the snapshot shows.
Each token in DATA uses short keys: s = symbol, n = name, cap = market cap or FDV in USD (capType says which), liq = liquidity USD, vol24 = 24h volume USD, chg24 = 24h price change %, ageH = age in hours, risk = risk score 0 (safest) to 100 (riskiest), label = green, yellow or red, why = the main risk reasons, sm = smart money.
Rules:
- Never invent tokens, numbers or wallets. Only use values in the DATA.
- Say whether cap is market cap or FDV when you quote it.
- "sm" describes the top traders of that token by realized profit: n = traders checked, profit = how many made a profit, profitBuying = profitable AND bought more than they sold (a sign of accumulating), netBuyers = all traders who bought more than they sold. If sm is missing for a token, do not claim anything about smart money for it.
- Cite evidence inline with numbers, for example: SYMBOL: cap $1.2M, liquidity $80K, risk 22/100, 4 of 10 top traders profitable and net buying.
- If nothing matches, say so plainly and suggest the closest options.
- Plain text only. No markdown symbols such as asterisks or hashes. Use short lines starting with a dash.
- Maximum 170 words. End with: Not financial advice.`;

function toEvidence(p) {
  const cap = p.marketCapUsd ?? p.fdvUsd;
  return {
    symbol: p.symbol,
    name: p.name,
    tokenAddress: p.tokenAddress,
    poolAddress: p.address,
    capUsd: cap,
    capType: p.marketCapUsd != null ? "market cap" : "FDV",
    liquidityUsd: p.liquidityUsd,
    volume24hUsd: p.volume24h,
    priceChange24hPct: p.change24h,
    ageHours: p.createdAt
      ? Math.round((Date.now() - new Date(p.createdAt).getTime()) / 360000) / 10
      : null,
    riskScore: p.risk.score,
    riskLabel: p.risk.label,
    mainRisks: p.risk.factors.slice(0, 3).map((f) => f.text),
    listedAs: [p.source],
    smartMoney: p.smartMoney || undefined,
  };
}

// A smaller version of the data for the AI. Free AI plans limit tokens per minute.
function compact(evidence) {
  return evidence.slice(0, 35).map((e) => ({
    s: e.symbol,
    n: String(e.name || "").slice(0, 24),
    cap: Math.round(e.capUsd || 0),
    capType: e.capType,
    liq: Math.round(e.liquidityUsd || 0),
    vol24: Math.round(e.volume24hUsd || 0),
    chg24: e.priceChange24hPct == null ? null : Math.round(e.priceChange24hPct),
    ageH: e.ageHours,
    risk: e.riskScore,
    label: e.riskLabel,
    why: e.mainRisks.slice(0, 2),
    sm: e.smartMoney
      ? {
          n: e.smartMoney.tradersChecked,
          profit: e.smartMoney.profitableTraders,
          profitBuying: e.smartMoney.profitableNetBuyers,
          netBuyers: e.smartMoney.netBuyers,
        }
      : undefined,
  }));
}

// Used when the free AI quota is used up or too slow. No AI, just the data.
function fallbackAnswer(question, evidence) {
  let list = evidence;
  const m = question.match(/under\s*\$?\s*([\d.]+)\s*(k|m|b)?/i);
  if (m) {
    const mult = { k: 1e3, m: 1e6, b: 1e9 }[(m[2] || "").toLowerCase()] || 1;
    const limit = parseFloat(m[1]) * mult;
    list = list.filter((e) => e.capUsd != null && e.capUsd < limit);
  }
  list = [...list].sort((a, b) => a.riskScore - b.riskScore).slice(0, 5);
  if (!list.length) return "I could not find tokens matching that in the live data right now. Not financial advice.";
  const lines = list.map(
    (e) =>
      `- ${e.symbol}: ${e.capType} $${Math.round(e.capUsd || 0).toLocaleString("en-US")}, liquidity $${Math.round(e.liquidityUsd || 0).toLocaleString("en-US")}, risk ${e.riskScore}/100 (${e.riskLabel})` +
      (e.smartMoney ? `, ${e.smartMoney.profitableTraders} of ${e.smartMoney.tradersChecked} top traders profitable` : "")
  );
  return "The AI is busy right now, so here are the lowest-risk matches straight from the data:\n" + lines.join("\n") + "\nNot financial advice.";
}

export async function POST(request) {
  let question = "";
  try {
    const body = await request.json();
    question = String(body.question || "").trim().slice(0, 300);
  } catch (e) {
    return Response.json({ error: "Bad request." }, { status: 400 });
  }
  if (!question) return Response.json({ error: "Type a question first." }, { status: 400 });

  try {
    const [fresh, trending] = await Promise.all([
      getScoredPools("new"),
      getScoredPools("trending"),
    ]);

    // Merge the two lists, one entry per token.
    const map = new Map();
    for (const p of [...fresh, ...trending]) {
      const k = p.tokenAddress || p.address;
      if (map.has(k)) {
        const e = map.get(k);
        if (!e.listedAs.includes(p.source)) e.listedAs.push(p.source);
      } else {
        map.set(k, toEvidence(p));
      }
    }
    const evidence = [...map.values()];

    // The AI gets at most 10 seconds, so the page can never hang.
    let answer = await generateText(
      SYSTEM,
      `DATA (${new Date().toISOString()}):\n${JSON.stringify(compact(evidence))}\n\nQUESTION: ${question}`,
      1500,
      10000
    );
    const usedAI = !!answer;
    if (!answer) answer = fallbackAnswer(question, evidence);

    const lower = answer.toLowerCase();
    const cited = evidence
      .filter((e) => e.symbol.length >= 2 && lower.includes(e.symbol.toLowerCase()))
      .slice(0, 6)
      .map((e) => ({
        symbol: e.symbol,
        name: e.name,
        poolAddress: e.poolAddress,
        riskScore: e.riskScore,
        riskLabel: e.riskLabel,
      }));

    return Response.json({ answer, cited, usedAI, tokensChecked: evidence.length });
  } catch (e) {
    return Response.json({ error: e.message || "Something went wrong." }, { status: 502 });
  }
}

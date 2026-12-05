import { getScoredPools, getSmartMoney } from "../../../lib/cg";

export const maxDuration = 30;

// Tried in order. You can force one by setting GEMINI_MODEL in Vercel.
const MODELS = [
  process.env.GEMINI_MODEL,
  "gemini-3.8-flash",
  "gemini-3.7-flash",
  "gemini-3.6-flash",
  "gemini-3.5-flash-lite",
].filter(Boolean);

const SYSTEM = `You are Tailwatch, an analyst for the long tail of Solana tokens.
You answer ONLY from the DATA the user message provides. It is a live snapshot from the CoinGecko API: newly created pools (roughly the last 48 hours) and currently trending pools. It has no weekly history. If a question needs data that is not there (for example "this week"), say so in one sentence, then answer with what the snapshot shows.
Rules:
- Never invent tokens, numbers or wallets. Only use values in the DATA.
- "capUsd" is market cap when capType is "market cap", otherwise it is FDV. Say which one you used.
- riskScore runs 0 (safest) to 100 (riskiest). riskLabel is green, yellow or red.
- "smartMoney" shows how the top 10 traders of that token are doing. If it is missing for a token, do not claim anything about smart money for it.
- Cite evidence inline with numbers, for example: SYMBOL: cap $1.2M, liquidity $80K, risk 22/100, 4 of 10 top traders profitable.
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
  };
}

async function askGemini(question, evidence) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  const body = {
    systemInstruction: { parts: [{ text: SYSTEM }] },
    contents: [
      {
        role: "user",
        parts: [
          {
            text: `DATA (${new Date().toISOString()}):\n${JSON.stringify(evidence)}\n\nQUESTION: ${question}`,
          },
        ],
      },
    ],
    generationConfig: { temperature: 0.3, maxOutputTokens: 1500 },
  };
  for (const model of MODELS) {
    try {
      const res = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json", "x-goog-api-key": key },
          body: JSON.stringify(body),
        }
      );
      if (!res.ok) continue;
      const json = await res.json();
      const text = (json.candidates?.[0]?.content?.parts || [])
        .map((p) => p.text || "")
        .join("")
        .trim();
      if (text) return text;
    } catch (e) {
      // try the next model
    }
  }
  return null;
}

// Used when the free AI quota is used up. No AI, just the data.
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

    // Only look up trader data when the question is about wallets.
    if (/smart|whale|trader|accumulat|wallet|insider|profitable/i.test(question)) {
      const candidates = evidence
        .filter((e) => (e.liquidityUsd || 0) >= 10000 && e.tokenAddress)
        .sort((a, b) => b.liquidityUsd - a.liquidityUsd)
        .slice(0, 10);
      const results = await Promise.all(candidates.map((c) => getSmartMoney(c.tokenAddress)));
      candidates.forEach((c, i) => {
        if (results[i]) c.smartMoney = results[i];
      });
    }

    let answer = await askGemini(question, evidence);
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

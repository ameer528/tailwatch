// Risk score: 0 (safest) to 100 (riskiest). Each factor adds risk points.
const usd = (n) => {
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + Math.round(n);
};

export function scoreRisk({ pool, holders, verified, traders }) {
  const factors = [];
  const add = (pts, max, text) => {
    const ratio = pts / max;
    factors.push({ pts, text, level: ratio >= 0.6 ? "bad" : ratio >= 0.25 ? "warn" : "ok" });
  };

  // 1. Liquidity depth (max 30)
  const liq = pool.liquidityUsd;
  if (liq == null) add(15, 30, "Liquidity is unknown.");
  else if (liq < 5000) add(30, 30, `Liquidity is only ${usd(liq)}. Very easy to get stuck.`);
  else if (liq < 25000) add(22, 30, `Liquidity is thin at ${usd(liq)}.`);
  else if (liq < 100000) add(12, 30, `Liquidity is modest at ${usd(liq)}.`);
  else if (liq < 500000) add(5, 30, `Liquidity is decent at ${usd(liq)}.`);
  else add(0, 30, `Liquidity is deep at ${usd(liq)}.`);

  // 2. Holder concentration (max 25)
  const top10 = parseFloat(holders?.distribution_percentage?.top_10);
  if (!Number.isFinite(top10)) add(20, 25, "No holder data yet. Usually means the token is brand new.");
  else if (top10 > 80) add(25, 25, `Top 10 holders own ${top10.toFixed(0)}% of supply.`);
  else if (top10 > 60) add(18, 25, `Top 10 holders own ${top10.toFixed(0)}% of supply.`);
  else if (top10 > 40) add(10, 25, `Top 10 holders own ${top10.toFixed(0)}% of supply.`);
  else if (top10 > 25) add(4, 25, `Top 10 holders own ${top10.toFixed(0)}% of supply.`);
  else add(0, 25, `Supply is well spread: top 10 hold ${top10.toFixed(0)}%.`);

  // 3. Volume vs liquidity, a wash-trading sign (max 20)
  const vol = pool.volume24h;
  if (vol == null || liq == null || liq <= 0) add(5, 20, "Volume vs liquidity can't be checked.");
  else {
    const r = vol / liq;
    if (r > 50) add(20, 20, `24h volume is ${r.toFixed(0)}x liquidity. Possible wash trading.`);
    else if (r > 20) add(14, 20, `24h volume is ${r.toFixed(0)}x liquidity. Looks inflated.`);
    else if (r > 10) add(8, 20, `24h volume is ${r.toFixed(0)}x liquidity. Quite high.`);
    else if (r > 5) add(3, 20, `24h volume is ${r.toFixed(1)}x liquidity.`);
    else add(0, 20, `Volume is healthy vs liquidity (${r.toFixed(1)}x).`);
  }

  // 4. Token age (max 15)
  if (!pool.createdAt) add(8, 15, "Age is unknown.");
  else {
    const hrs = (Date.now() - new Date(pool.createdAt).getTime()) / 3600000;
    if (hrs < 1) add(15, 15, "Created less than 1 hour ago.");
    else if (hrs < 6) add(11, 15, "Created less than 6 hours ago.");
    else if (hrs < 24) add(7, 15, "Created less than 24 hours ago.");
    else if (hrs < 72) add(3, 15, "Created in the last 3 days.");
    else add(0, 15, `Established: about ${Math.round(hrs / 24)} days old.`);
  }

  // 5. Number of holders (max 10)
  const count = holders?.count;
  if (count == null) add(8, 10, "No holder count yet.");
  else if (count < 50) add(10, 10, `Only ${count} holders.`);
  else if (count < 200) add(7, 10, `Only ${count} holders.`);
  else if (count < 1000) add(3, 10, `${count} holders.`);
  else add(0, 10, `${count.toLocaleString("en-US")} holders.`);

  // 6. Extreme price swings, a pump-and-dump sign (max 20)
  const ch = pool.change24h;
  if (ch != null) {
    if (ch > 1000) add(20, 20, `Price jumped +${Math.round(ch)}% in 24h. Classic pump pattern.`);
    else if (ch > 500) add(15, 20, `Price jumped +${Math.round(ch)}% in 24h. Extreme pump.`);
    else if (ch > 200) add(10, 20, `Price jumped +${Math.round(ch)}% in 24h.`);
    else if (ch > 100) add(5, 20, `Price rose +${Math.round(ch)}% in 24h.`);
    else if (ch < -70) add(10, 20, `Price crashed ${Math.round(ch)}% in 24h.`);
    else if (ch < -50) add(5, 20, `Price fell ${Math.round(ch)}% in 24h.`);
  }

  // 7. Liquidity small compared with total value (max 10)
  if (pool.fdvUsd > 0 && liq != null) {
    const share = (liq / pool.fdvUsd) * 100;
    if (share < 3) add(10, 10, `Liquidity is only ${share.toFixed(1)}% of total value. Hard to sell without crashing the price.`);
    else if (share < 8) add(5, 10, `Liquidity is ${share.toFixed(1)}% of total value.`);
  }

  // 8. Smart-money signal from the top 10 traders (can raise or lower the score)
  if (traders && traders.tradersChecked >= 5) {
    if (traders.profitableNetBuyers >= 3) {
      add(
        -8,
        10,
        `${traders.profitableNetBuyers} of the top ${traders.tradersChecked} traders are profitable and still net buying. Smart money looks like it is accumulating.`
      );
    } else if (traders.profitableTraders >= 3 && traders.profitableNetBuyers === 0) {
      add(6, 10, "The profitable top traders have sold more than they bought. Smart money looks like it is leaving.");
    }
  }

  let score = factors.reduce((s, f) => s + f.pts, 0);
  if (verified) {
    score -= 10;
    factors.push({ pts: 0, level: "ok", text: "Token is verified by GeckoTerminal." });
  }
  score = Math.max(0, Math.min(100, Math.round(score)));
  const label = score >= 55 ? "red" : score >= 35 ? "yellow" : "green";

  // Worst factors first
  factors.sort((a, b) => b.pts - a.pts);
  return { score, label, factors };
          }

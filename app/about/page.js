import Link from "next/link";

export const metadata = {
  title: "How Tailwatch scores tokens",
  description: "How the Tailwatch risk score works, what data it uses and what its limits are.",
};

const FACTORS = [
  ["Liquidity depth", "up to 30", "Thin liquidity means you may not be able to sell."],
  ["Holder concentration", "up to 25", "If 10 wallets own most of the supply, they can crash the price."],
  ["Volume vs liquidity", "up to 20", "Volume far above liquidity is a wash-trading sign."],
  ["Token age", "up to 15", "Brand-new tokens have no track record."],
  ["Holder count", "up to 10", "Very few holders means very little demand."],
  ["Price swings", "up to 20", "A huge 24h pump or crash is a pump-and-dump sign."],
  ["Liquidity vs total value", "up to 10", "A tiny pool behind a big valuation is hard to sell into."],
  ["Smart-money signal", "-8 to +6", "Profitable top traders still net buying lowers risk. Profitable traders who have sold out raises it."],
  ["Verified by GeckoTerminal", "-10", "A small bonus for tokens GeckoTerminal has verified."],
];

export default function About() {
  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
      <h1 className="text-3xl font-bold tracking-tight">How the score works</h1>
      <p className="mt-2 text-slate-300">
        Every token gets a risk score from 0 (safest) to 100 (riskiest). Higher points mean more risk. Nothing here is
        hidden: these are all the factors.
      </p>

      <div className="mt-6 space-y-2">
        {FACTORS.map(([name, pts, why]) => (
          <div key={name} className="rounded-xl border border-white/10 bg-[#141a21] p-3">
            <div className="flex items-center justify-between gap-3">
              <span className="font-semibold">{name}</span>
              <span className="shrink-0 text-xs text-teal-300">{pts} pts</span>
            </div>
            <p className="mt-1 text-sm text-slate-300">{why}</p>
          </div>
        ))}
      </div>

      <h2 className="mt-8 text-lg font-semibold">What the colors mean</h2>
      <ul className="mt-2 space-y-2 text-sm text-slate-200">
        <li>
          <span className="font-semibold text-emerald-300">Green (under 35):</span> lower risk. Never risk-free.
        </li>
        <li>
          <span className="font-semibold text-amber-300">Yellow (35 to 54):</span> caution. Swaps need an extra
          confirmation.
        </li>
        <li>
          <span className="font-semibold text-rose-300">Red (55 and above):</span> high risk. Swaps are blocked.
        </li>
      </ul>

      <h2 className="mt-8 text-lg font-semibold">What “smart money” means here</h2>
      <p className="mt-2 text-sm text-slate-300">
        CoinGecko does not label wallets as smart money. Tailwatch looks at each token’s top 10 traders by realized
        profit and counts how many are profitable and still net buyers. That is a signal, not proof. CoinGecko lists
        its top-traders data as beta, so some tokens have none and that factor is skipped.
      </p>

      <h2 className="mt-8 text-lg font-semibold">Honest limits</h2>
      <ul className="mt-2 list-disc space-y-1 pl-5 text-sm text-slate-300">
        <li>Scores are automated estimates from a live snapshot, not financial advice.</li>
        <li>The chat and digest see roughly the last 48 hours of new pools plus current trending pools.</li>
        <li>A green score does not mean a token is safe.</li>
      </ul>

      <Link href="/" className="mt-8 inline-block rounded-xl bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-900">
        Back to the feed
      </Link>

      <footer className="mt-10 text-center text-xs text-slate-400">
        Data by{" "}
        <a href="https://www.coingecko.com/en/api" target="_blank" rel="noreferrer" className="text-teal-300 underline">
          CoinGecko API
        </a>
        . Not financial advice.
      </footer>
    </main>
  );
    }

"use client";

import { useEffect, useState } from "react";

const CHIP = {
  green: "border-emerald-400/40 bg-emerald-400/10 text-emerald-300",
  yellow: "border-amber-400/40 bg-amber-400/10 text-amber-300",
  red: "border-rose-500/40 bg-rose-500/10 text-rose-300",
};

const usd = (n) => {
  if (n == null) return "n/a";
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + Math.round(n);
};

function Row({ p }) {
  return (
    <a
      href={`https://www.geckoterminal.com/solana/pools/${p.poolAddress}`}
      target="_blank"
      rel="noreferrer"
      className="block rounded-xl border border-white/10 bg-[#141a21] p-3 active:bg-[#1a222b]"
    >
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="truncate font-semibold">{p.name}</div>
          <div className="text-xs text-slate-400">
            {p.symbol} · {p.capType} {usd(p.capUsd)} · liq {usd(p.liquidityUsd)}
          </div>
        </div>
        <span className={"shrink-0 rounded-full border px-3 py-1 text-xs font-medium " + CHIP[p.riskLabel]}>
          {p.riskScore}/100
        </span>
      </div>
      {p.reason && <p className="mt-2 text-xs text-slate-300">{p.reason}</p>}
    </a>
  );
}

export default function Digest() {
  const [data, setData] = useState(null);
  const [error, setError] = useState(null);
  const [copied, setCopied] = useState(null);

  useEffect(() => {
    fetch("/api/digest")
      .then((r) => r.json().then((j) => ({ ok: r.ok, j })))
      .then(({ ok, j }) => {
        if (!ok) throw new Error(j.error || "Request failed");
        setData(j);
      })
      .catch((e) => setError(e.message));
  }, []);

  async function copy(text, key) {
    try {
      await navigator.clipboard.writeText(text);
      setCopied(key);
      setTimeout(() => setCopied(null), 2000);
    } catch (e) {
      setCopied("fail");
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
      <h1 className="text-3xl font-bold tracking-tight">Tail Digest</h1>
      <p className="mt-1 text-slate-300">
        The 5 best and 5 most dangerous long-tail Solana tokens right now.
      </p>

      {error && (
        <p className="mt-6 rounded-lg bg-rose-500/15 p-3 text-rose-300">Could not build the digest: {error}</p>
      )}
      {!data && !error && <p className="mt-6 text-slate-400">Building today’s digest from live data…</p>}

      {data && (
        <>
          <p className="mt-5 rounded-xl bg-white/5 p-3 text-sm">{data.headline}</p>

          <h2 className="mt-6 text-lg font-semibold text-emerald-300">Top 5 opportunities</h2>
          <div className="mt-2 space-y-2">
            {data.opportunities.map((p) => (
              <Row key={p.poolAddress} p={p} />
            ))}
          </div>

          <h2 className="mt-6 text-lg font-semibold text-rose-300">Top 5 dangers</h2>
          <div className="mt-2 space-y-2">
            {data.dangers.map((p) => (
              <Row key={p.poolAddress} p={p} />
            ))}
          </div>

          <h2 className="mt-8 text-lg font-semibold">Post it on X</h2>
          <pre className="mt-2 whitespace-pre-wrap rounded-xl border border-white/10 bg-[#141a21] p-3 text-sm">
            {data.tweet}
          </pre>
          <div className="mt-3 flex flex-wrap gap-2">
            <button
              onClick={() => copy(data.tweet, "tweet")}
              className="rounded-xl bg-teal-300 px-4 py-3 text-sm font-semibold text-slate-900"
            >
              {copied === "tweet" ? "Copied!" : "Copy post for X"}
            </button>
            <a
              href={`https://x.com/intent/post?text=${encodeURIComponent(data.tweet)}`}
              target="_blank"
              rel="noreferrer"
              className="rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold"
            >
              Open in X
            </a>
            <button
              onClick={() => copy(data.fullText, "full")}
              className="rounded-xl bg-white/10 px-4 py-3 text-sm font-semibold"
            >
              {copied === "full" ? "Copied!" : "Copy full digest"}
            </button>
          </div>
          {copied === "fail" && (
            <p className="mt-2 text-xs text-amber-300">Copy was blocked. Press and hold the text above to copy it.</p>
          )}
          <p className="mt-1 text-xs text-slate-400">{data.tweet.length} characters</p>
        </>
      )}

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

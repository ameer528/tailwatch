"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

const usd = (n) => {
  if (n == null) return "n/a";
  if (n >= 1e9) return "$" + (n / 1e9).toFixed(2) + "B";
  if (n >= 1e6) return "$" + (n / 1e6).toFixed(2) + "M";
  if (n >= 1e3) return "$" + (n / 1e3).toFixed(1) + "K";
  return "$" + n.toFixed(0);
};

const price = (n) => {
  if (n == null) return "n/a";
  if (n >= 1) return "$" + n.toFixed(2);
  return "$" + n.toPrecision(3);
};

const pct = (n) => (n == null ? "n/a" : (n > 0 ? "+" : "") + n.toFixed(1) + "%");

const age = (iso) => {
  if (!iso) return "n/a";
  const mins = Math.max(0, (Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 60) return Math.round(mins) + "m old";
  if (mins < 1440) return Math.round(mins / 60) + "h old";
  return Math.round(mins / 1440) + "d old";
};

const BADGE = {
  green: { text: "Lower risk", cls: "bg-emerald-400/15 text-emerald-300 border-emerald-400/40" },
  yellow: { text: "Caution", cls: "bg-amber-400/15 text-amber-300 border-amber-400/40" },
  red: { text: "High risk", cls: "bg-rose-500/15 text-rose-300 border-rose-500/40" },
};

const DOT = { ok: "bg-emerald-400", warn: "bg-amber-400", bad: "bg-rose-500" };

function PoolCard({ p }) {
  const [open, setOpen] = useState(false);
  const cap = p.marketCapUsd ?? p.fdvUsd;
  const up = (p.change24h ?? 0) >= 0;
  const b = BADGE[p.risk.label];
  return (
    <div className="rounded-xl border border-white/10 bg-[#141a21] p-4">
      <a
        href={`https://www.geckoterminal.com/solana/pools/${p.address}`}
        target="_blank"
        rel="noreferrer"
        className="block"
      >
        <div className="flex items-center gap-3">
          {p.image ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={p.image} alt="" className="h-9 w-9 rounded-full bg-white/10" />
          ) : (
            <div className="flex h-9 w-9 items-center justify-center rounded-full bg-white/10 text-sm">
              {p.symbol.slice(0, 1)}
            </div>
          )}
          <div className="min-w-0 flex-1">
            <div className="truncate font-semibold">{p.name}</div>
            <div className="text-xs text-slate-400">
              {p.symbol} · {age(p.createdAt)}
              {p.dex ? ` · ${p.dex}` : ""}
            </div>
          </div>
          <div className="text-right">
            <div className="font-medium">{price(p.priceUsd)}</div>
            <div className={"text-xs " + (up ? "text-emerald-400" : "text-rose-400")}>
              {pct(p.change24h)} 24h
            </div>
          </div>
        </div>
        <div className="mt-3 grid grid-cols-3 gap-2 text-xs">
          <Stat label={p.marketCapUsd != null ? "Market cap" : "FDV"} value={usd(cap)} />
          <Stat label="Liquidity" value={usd(p.liquidityUsd)} />
          <Stat label="Volume 24h" value={usd(p.volume24h)} />
        </div>
      </a>

      <div className="mt-3 flex gap-2">
        <button
          onClick={() => setOpen(!open)}
          className={"flex min-w-0 flex-1 items-center justify-between rounded-lg border px-3 py-2 text-sm font-medium " + b.cls}
        >
          <span>
            {b.text} · {p.risk.score}/100
          </span>
          <span className="text-xs opacity-80">{open ? "Hide why" : "Why?"}</span>
        </button>
        <Link
          href={`/swap?pool=${p.address}`}
          className="shrink-0 rounded-lg border border-white/15 bg-white/5 px-4 py-2 text-sm font-medium"
        >
          Check & swap
        </Link>
      </div>

      {open && (
        <ul className="mt-3 space-y-2 text-sm text-slate-200">
          {p.risk.factors.map((f, i) => (
            <li key={i} className="flex gap-2">
              <span className={"mt-1.5 h-2 w-2 shrink-0 rounded-full " + DOT[f.level]} />
              <span>{f.text}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Stat({ label, value }) {
  return (
    <div className="rounded-lg bg-black/25 px-2 py-1.5">
      <div className="text-slate-400">{label}</div>
      <div className="font-medium">{value}</div>
    </div>
  );
}

export default function Home() {
  const [mode, setMode] = useState("new");
  const [pools, setPools] = useState([]);
  const [error, setError] = useState(null);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState("all");
  const [addr, setAddr] = useState("");
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupErr, setLookupErr] = useState(null);
  const router = useRouter();

  async function checkToken() {
    const address = addr.trim();
    if (address.length < 32) {
      setLookupErr("That does not look like a Solana address.");
      return;
    }
    setLookupBusy(true);
    setLookupErr(null);
    try {
      const res = await fetch(`/api/lookup?address=${encodeURIComponent(address)}`);
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Lookup failed");
      router.push(`/swap?pool=${json.poolAddress}`);
    } catch (e) {
      setLookupErr(e.message);
      setLookupBusy(false);
    }
  }

  const counts = { all: pools.length, green: 0, yellow: 0, red: 0 };
  pools.forEach((p) => counts[p.risk.label]++);
  const shown = filter === "all" ? pools : pools.filter((p) => p.risk.label === filter);

  useEffect(() => {
    let alive = true;
    async function load() {
      try {
        const res = await fetch(`/api/pools?mode=${mode}`);
        const json = await res.json();
        if (!alive) return;
        if (!res.ok) throw new Error(json.error || "Request failed");
        setPools(json.pools);
        setError(null);
      } catch (e) {
        if (alive) setError(e.message);
      } finally {
        if (alive) setLoading(false);
      }
    }
    setLoading(true);
    load();
    const t = setInterval(load, 60000);
    return () => {
      alive = false;
      clearInterval(t);
    };
  }, [mode]);

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
      <h1 className="text-3xl font-bold tracking-tight">Live Solana pools, risk-scored</h1>
      <p className="mt-1 text-slate-300">
        Spot which Solana tokens are real before you buy.
      </p>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          checkToken();
        }}
        className="mt-5 rounded-xl border border-white/10 bg-[#141a21] p-3"
      >
        <label className="text-sm font-medium">Check any Solana token</label>
        <div className="mt-2 flex gap-2">
          <input
            value={addr}
            onChange={(e) => setAddr(e.target.value)}
            placeholder="Paste a token address"
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            className="min-w-0 flex-1 rounded-lg border border-white/10 bg-black/30 px-3 py-2 text-sm outline-none focus:border-teal-300"
          />
          <button
            type="submit"
            disabled={lookupBusy}
            className="rounded-lg bg-teal-300 px-4 py-2 text-sm font-semibold text-slate-900 disabled:opacity-50"
          >
            {lookupBusy ? "Checking…" : "Check"}
          </button>
        </div>
        {lookupErr && <p className="mt-2 text-sm text-rose-300">{lookupErr}</p>}
      </form>

      <div className="mt-5 flex gap-2">
        {[
          ["new", "New pools"],
          ["trending", "Trending"],
        ].map(([key, label]) => (
          <button
            key={key}
            onClick={() => setMode(key)}
            className={
              "rounded-full px-4 py-2 text-sm font-medium " +
              (mode === key
                ? "bg-teal-300 text-slate-900"
                : "bg-white/10 text-slate-200")
            }
          >
            {label}
          </button>
        ))}
      </div>

      <div className="mt-3 flex flex-wrap gap-2 text-xs">
        {[
          ["all", "All", "border-white/20 text-slate-200"],
          ["green", "Lower risk", "border-emerald-400/40 text-emerald-300"],
          ["yellow", "Caution", "border-amber-400/40 text-amber-300"],
          ["red", "High risk", "border-rose-500/40 text-rose-300"],
        ].map(([key, label, cls]) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={
              "rounded-full border px-3 py-1.5 font-medium " +
              cls +
              (filter === key ? " bg-white/10" : "")
            }
          >
            {label} · {counts[key]}
          </button>
        ))}
      </div>

      <div className="mt-4 space-y-3">
        {loading && <p className="text-slate-400">Scoring live Solana pools…</p>}
        {error && (
          <p className="rounded-lg bg-rose-500/15 p-3 text-rose-300">
            Could not load pools: {error}
          </p>
        )}
        {!loading && !error && pools.length === 0 && (
          <p className="text-slate-400">No pools returned. Try again in a minute.</p>
        )}
        {!loading && !error && pools.length > 0 && shown.length === 0 && (
          <p className="text-slate-400">No tokens match this filter right now.</p>
        )}
        {shown.map((p) => (
          <PoolCard key={p.id} p={p} />
        ))}
      </div>

      <footer className="mt-10 text-center text-xs text-slate-400">
        Data by{" "}
        <a
          href="https://www.coingecko.com/en/api"
          target="_blank"
          rel="noreferrer"
          className="text-teal-300 underline"
        >
          CoinGecko API
        </a>
        . Risk scores are automated estimates, not financial advice.
      </footer>
    </main>
  );
            }

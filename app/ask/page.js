"use client";

import { useState } from "react";

const SUGGESTIONS = [
  "Which tokens under $5M market cap have smart-money wallets accumulating?",
  "Which new tokens look safest right now?",
  "What are the biggest red flags in trending tokens?",
];

const CHIP = {
  green: "border-emerald-400/40 text-emerald-300",
  yellow: "border-amber-400/40 text-amber-300",
  red: "border-rose-500/40 text-rose-300",
};

export default function Ask() {
  const [q, setQ] = useState("");
  const [messages, setMessages] = useState([]);
  const [busy, setBusy] = useState(false);

  async function send(text) {
    const question = (text ?? q).trim();
    if (!question || busy) return;
    setQ("");
    setBusy(true);
    setMessages((m) => [...m, { role: "user", text: question }]);
    try {
      const res = await fetch("/api/chat", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ question }),
      });
      const json = await res.json();
      if (!res.ok) throw new Error(json.error || "Request failed");
      setMessages((m) => [
        ...m,
        { role: "agent", text: json.answer, cited: json.cited || [], usedAI: json.usedAI },
      ]);
    } catch (e) {
      setMessages((m) => [...m, { role: "agent", text: "Something went wrong: " + e.message, cited: [] }]);
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="mx-auto max-w-2xl px-4 pb-16 pt-8">
      <h1 className="text-3xl font-bold tracking-tight">Ask the agent</h1>
      <p className="mt-1 text-slate-300">
        Ask about Solana tokens. Answers come from live data and show their evidence.
      </p>

      {messages.length === 0 && (
        <div className="mt-6 space-y-2">
          {SUGGESTIONS.map((s) => (
            <button
              key={s}
              onClick={() => send(s)}
              className="block w-full rounded-xl border border-white/10 bg-[#141a21] p-3 text-left text-sm active:bg-[#1a222b]"
            >
              {s}
            </button>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-4">
        {messages.map((m, i) =>
          m.role === "user" ? (
            <div key={i} className="ml-8 rounded-xl bg-teal-300/15 p-3 text-sm">
              {m.text}
            </div>
          ) : (
            <div key={i} className="rounded-xl border border-white/10 bg-[#141a21] p-4">
              <p className="whitespace-pre-wrap text-sm leading-relaxed">{m.text}</p>
              {m.cited && m.cited.length > 0 && (
                <div className="mt-3 flex flex-wrap gap-2">
                  {m.cited.map((c) => (
                    <a
                      key={c.poolAddress}
                      href={`https://www.geckoterminal.com/solana/pools/${c.poolAddress}`}
                      target="_blank"
                      rel="noreferrer"
                      className={"rounded-full border px-3 py-1 text-xs " + CHIP[c.riskLabel]}
                    >
                      {c.symbol} · {c.riskScore}/100
                    </a>
                  ))}
                </div>
              )}
              <p className="mt-3 text-xs text-slate-400">
                Data by CoinGecko API{m.usedAI === false ? " · AI offline, showing raw matches" : ""}
              </p>
            </div>
          )
        )}
        {busy && <p className="text-sm text-slate-400">Checking live CoinGecko data…</p>}
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          send();
        }}
        className="mt-6 flex gap-2"
      >
        <input
          value={q}
          onChange={(e) => setQ(e.target.value)}
          maxLength={300}
          placeholder="Ask about any Solana token…"
          className="min-w-0 flex-1 rounded-xl border border-white/10 bg-[#141a21] px-4 py-3 text-sm outline-none focus:border-teal-300"
        />
        <button
          type="submit"
          disabled={busy}
          className="rounded-xl bg-teal-300 px-5 py-3 text-sm font-semibold text-slate-900 disabled:opacity-50"
        >
          Ask
        </button>
      </form>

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

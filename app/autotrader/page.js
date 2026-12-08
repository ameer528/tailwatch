'use client';
import { useEffect, useRef, useState, useCallback } from 'react';

const KEY = 'tailwatch_autotrader_v1';
const DEFAULTS = {
  settings: { maxRisk: 34, minLiq: 50000, tp: 30, sl: 15, size: 100, maxOpen: 5, on: true },
  cash: 1000,
  positions: [],
  history: [],
};

const money = (n) => '$' + Number(n || 0).toLocaleString('en-US', { maximumFractionDigits: 2 });
const pct = (n) => (n >= 0 ? '+' : '') + Number(n || 0).toFixed(1) + '%';

export default function Autotrader() {
  const [s, setS] = useState(DEFAULTS);
  const [ready, setReady] = useState(false);
  const [status, setStatus] = useState('Waiting for first scan...');
  const ref = useRef(DEFAULTS);

  const save = useCallback((next) => {
    ref.current = next;
    setS(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch (e) {}
  }, []);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      if (raw) {
        const p = JSON.parse(raw);
        const m = { ...DEFAULTS, ...p, settings: { ...DEFAULTS.settings, ...p.settings } };
        ref.current = m;
        setS(m);
      }
    } catch (e) {}
    setReady(true);
  }, []);

  const scan = useCallback(async () => {
    const cur = ref.current;
    if (!cur.settings.on) { setStatus('Paused.'); return; }
    try {
      const r = await fetch('/api/pools', { cache: 'no-store' });
      const d = await r.json();
      const pools = d.pools || [];
      if (!pools.length) { setStatus('No data from the feed.'); return; }
      const st = cur.settings;
      const byAddr = {};
      pools.forEach((p) => { byAddr[p.address] = p; });
      let cash = cur.cash;
      const history = [...cur.history];
      const positions = [];

      for (const p of cur.positions) {
        const pool = byAddr[p.address];
        const price = pool && pool.priceUsd > 0 ? pool.priceUsd : p.last;
        const ret = (price / p.entry - 1) * 100;
        let reason = null;
        if (ret >= st.tp) reason = 'Take profit';
        else if (ret <= -st.sl) reason = 'Stop loss';
        else if (pool && pool.risk && pool.risk.label === 'red') reason = 'Risk turned red';
        if (reason) {
          cash += p.size * (price / p.entry);
          history.unshift({ ...p, last: price, ret, reason, closedAt: Date.now() });
        } else {
          positions.push({ ...p, last: price });
        }
      }

      const held = new Set();
      positions.forEach((p) => { held.add(p.tokenAddress); held.add((p.symbol || '').toLowerCase()); });
      const picks = pools
        .filter((p) => p.risk && p.risk.label !== 'red' && p.risk.score <= st.maxRisk
          && p.liquidityUsd >= st.minLiq && p.priceUsd > 0)
        .sort((a, b) => a.risk.score - b.risk.score);

      let opened = 0;
      for (const p of picks) {
        if (positions.length >= st.maxOpen || cash < st.size) break;
        const sym = (p.symbol || '').toLowerCase();
        if (held.has(p.tokenAddress) || held.has(sym)) continue;
        cash -= st.size;
        held.add(p.tokenAddress);
        held.add(sym);
        opened++;
        positions.push({
          address: p.address,
          tokenAddress: p.tokenAddress,
          symbol: p.symbol,
          name: p.name,
          entry: p.priceUsd,
          last: p.priceUsd,
          size: st.size,
          score: p.risk.score,
          liq: p.liquidityUsd,
          openedAt: Date.now(),
        });
      }

      save({ ...cur, cash, positions, history: history.slice(0, 50) });
      setStatus('Last scan ' + new Date().toLocaleTimeString() + '. Checked ' + pools.length
        + ' tokens, opened ' + opened + '.');
    } catch (e) {
      setStatus('Scan failed. Will retry in 60 seconds.');
    }
  }, [save]);

  useEffect(() => {
    if (!ready) return;
    scan();
    const id = setInterval(scan, 60000);
    return () => clearInterval(id);
  }, [ready, scan]);

  const setSetting = (k, v) => save({ ...ref.current, settings: { ...ref.current.settings, [k]: v } });
  const reset = () => {
    if (window.confirm('Reset the simulation to $1,000?')) {
      save({ ...DEFAULTS, settings: ref.current.settings });
    }
  };

  const open = s.positions.reduce((t, p) => t + p.size * (p.last / p.entry), 0);
  const equity = s.cash + open;
  const pnl = equity - 1000;

  const field = (label, k, step) => (
    <label className="block text-xs text-gray-400">
      {label}
      <input
        type="number"
        step={step || 1}
        value={s.settings[k]}
        onChange={(e) => setSetting(k, Number(e.target.value) || 0)}
        className="mt-1 w-full rounded-lg border border-gray-700 bg-[#0c1014] px-2 py-2 text-sm text-white"
      />
    </label>
  );

  return (
    <main className="mx-auto max-w-2xl px-4 py-6 text-gray-100">
      <h1 className="text-xl font-bold">Autotrader</h1>
      <p className="mt-1 text-sm text-gray-400">
        Paper trading only. No real funds, no wallet. It follows your rules on the live feed.
        Keep this page open for it to trade.
      </p>

      <div className="mt-4 grid grid-cols-3 gap-2">
        <div className="rounded-xl bg-[#141a21] p-3">
          <div className="text-xs text-gray-400">Equity</div>
          <div className="font-semibold">{money(equity)}</div>
        </div>
        <div className="rounded-xl bg-[#141a21] p-3">
          <div className="text-xs text-gray-400">P&amp;L</div>
          <div className={'font-semibold ' + (pnl >= 0 ? 'text-[#5eead4]' : 'text-red-400')}>
            {money(pnl)}
          </div>
        </div>
        <div className="rounded-xl bg-[#141a21] p-3">
          <div className="text-xs text-gray-400">Cash</div>
          <div className="font-semibold">{money(s.cash)}</div>
        </div>
      </div>

      <p className="mt-3 text-xs text-gray-500">{status}</p>

      <section className="mt-4 rounded-xl bg-[#141a21] p-4">
        <div className="grid grid-cols-2 gap-3">
          {field('Max risk score (0-100)', 'maxRisk')}
          {field('Min liquidity ($)', 'minLiq', 1000)}
          {field('Take profit (%)', 'tp')}
          {field('Stop loss (%)', 'sl')}
          {field('Size per trade ($)', 'size', 10)}
          {field('Max open trades', 'maxOpen')}
        </div>
        <div className="mt-4 flex gap-2">
          <button
            onClick={() => setSetting('on', !s.settings.on)}
            className="rounded-lg bg-[#5eead4] px-4 py-2 text-sm font-semibold text-black"
          >
            {s.settings.on ? 'Pause' : 'Start'}
          </button>
          <button onClick={scan} className="rounded-lg border border-gray-600 px-4 py-2 text-sm">
            Scan now
          </button>
          <button onClick={reset} className="rounded-lg border border-gray-600 px-4 py-2 text-sm">
            Reset
          </button>
        </div>
        <p className="mt-3 text-xs text-gray-500">
          Rules: buys only non-red tokens at or under your max risk with enough liquidity. Sells on
          take profit, stop loss, or if the token turns red.
        </p>
      </section>

      <h2 className="mt-6 text-sm font-semibold text-gray-300">Open trades ({s.positions.length})</h2>
      {s.positions.length === 0 && (
        <p className="mt-2 text-sm text-gray-500">
          None yet. The agent waits for a token that passes your rules.
        </p>
      )}
      {s.positions.map((p) => {
        const ret = (p.last / p.entry - 1) * 100;
        return (
          <div key={p.address} className="mt-2 rounded-xl bg-[#141a21] p-3 text-sm">
            <div className="flex justify-between">
              <span className="font-semibold">{p.symbol}</span>
              <span className={ret >= 0 ? 'text-[#5eead4]' : 'text-red-400'}>{pct(ret)}</span>
            </div>
            <div className="mt-1 text-xs text-gray-400">
              Bought with {money(p.size)} at risk score {p.score}, liquidity {money(p.liq)}
            </div>
          </div>
        );
      })}

      <h2 className="mt-6 text-sm font-semibold text-gray-300">Closed trades ({s.history.length})</h2>
      {s.history.map((p, i) => (
        <div key={p.address + i} className="mt-2 rounded-xl bg-[#141a21] p-3 text-sm">
          <div className="flex justify-between">
            <span className="font-semibold">{p.symbol}</span>
            <span className={p.ret >= 0 ? 'text-[#5eead4]' : 'text-red-400'}>{pct(p.ret)}</span>
          </div>
          <div className="mt-1 text-xs text-gray-400">{p.reason}</div>
        </div>
      ))}

      <p className="mt-8 text-center text-xs text-gray-500">
        Simulation only. Not financial advice. Data by{' '}
        <a href="https://www.coingecko.com/en/api" className="underline">CoinGecko API</a>
      </p>
    </main>
  );
        }

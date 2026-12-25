// Perhitungan murni, tanpa DOM.
const DEFAULT_PAIRS = {
  XAUUSD: { size: 100, pip: 0.1 }, XAGUSD: { size: 5000, pip: 0.01 },
  EURUSD: { size: 100000, pip: 0.0001 }, GBPUSD: { size: 100000, pip: 0.0001 },
  AUDUSD: { size: 100000, pip: 0.0001 }, NZDUSD: { size: 100000, pip: 0.0001 },
  USDJPY: { size: 100000, pip: 0.01 }, USDCHF: { size: 100000, pip: 0.0001 },
  USDCAD: { size: 100000, pip: 0.0001 }, BTCUSD: { size: 1, pip: 1 }, ETHUSD: { size: 1, pip: 1 },
  US30: { size: 1, pip: 1 }, NAS100: { size: 1, pip: 1 }, USOIL: { size: 1000, pip: 0.01 }
};
const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;

// Mengembalikan { pnl, pips }. pnl = null bila tidak bisa dihitung otomatis.
function calcTrade({ pair, side, lot, entry, exit, fee }, pairs) {
  const cfg = pairs[pair];
  if (!cfg || !(entry > 0) || !(exit > 0)) return { pnl: null, pips: null };
  const diff = (exit - entry) * (side === 'sell' ? -1 : 1);
  const pips = Math.round((diff / cfg.pip) * 10) / 10;
  if (!(lot > 0)) return { pnl: null, pips };
  let gross = diff * lot * cfg.size;
  const isFx = /^[A-Z]{6}$/.test(pair);
  if (isFx && !pair.endsWith('USD')) {
    if (!pair.startsWith('USD')) return { pnl: null, pips }; // cross pair: perlu kurs lain
    gross /= exit;
  }
  return { pnl: round2(gross - (fee || 0)), pips };
}

function stats(trades) {
  let pnl = 0, win = 0, loss = 0, be = 0;
  const byPair = {};
  for (const t of trades) {
    pnl += t.pnl;
    if (t.pnl > 0) win++; else if (t.pnl < 0) loss++; else be++;
    byPair[t.pair] = (byPair[t.pair] || 0) + t.pnl;
  }
  const best = Object.entries(byPair).sort((a, b) => b[1] - a[1])[0];
  return {
    pnl: round2(pnl), count: trades.length, win, loss, be,
    winrate: win + loss ? Math.round((win / (win + loss)) * 100) : null,
    bestPair: best && best[1] > 0 ? best[0] : null
  };
}

// Titik kumulatif per hari yang ada trade.
function cumulative(trades) {
  const days = {};
  for (const t of trades) days[t.date] = (days[t.date] || 0) + t.pnl;
  let sum = 0;
  return Object.keys(days).sort().map((date) => ({ date, value: (sum = round2(sum + days[date])) }));
}

// Ukuran lot dari risiko. pipValue = nilai 1 pip untuk 1 lot, dalam USD.
function calcLot({ pair, capital, risk, slPips, price }, pairs) {
  const cfg = pairs[pair];
  if (!cfg || !(capital > 0) || !(risk > 0) || !(slPips > 0)) return { error: 'Isi modal, risiko, dan jarak stop loss.' };
  let pipValue = cfg.pip * cfg.size;
  if (/^[A-Z]{6}$/.test(pair) && !pair.endsWith('USD')) {
    if (!pair.startsWith('USD')) return { error: 'Pair silang belum bisa dihitung otomatis.' };
    if (!(price > 0)) return { error: 'Isi harga saat ini untuk pair ini.' };
    pipValue /= price;
  }
  const riskMoney = (capital * risk) / 100;
  const lot = Math.floor((riskMoney / (slPips * pipValue)) * 100 + 1e-9) / 100;
  return { lot, riskMoney: round2(riskMoney), actual: round2(lot * slPips * pipValue), pipValue: round2(pipValue) };
}

function calcRR({ pair, side, entry, sl, tp }, pairs) {
  const cfg = pairs[pair];
  if (!cfg || !(entry > 0) || !(sl > 0) || !(tp > 0)) return { error: 'Isi entry, stop loss, dan take profit.' };
  const dir = side === 'sell' ? -1 : 1;
  const risk = (entry - sl) * dir, reward = (tp - entry) * dir;
  if (risk <= 0 || reward <= 0) return { error: 'Posisi stop loss atau take profit terbalik untuk arah ini.' };
  return { slPips: Math.round((risk / cfg.pip) * 10) / 10, tpPips: Math.round((reward / cfg.pip) * 10) / 10, rr: round2(reward / risk) };
}

// Kalkulator biasa: + - * / dengan urutan operasi, tanpa eval.
function evaluate(expr) {
  const t = expr.match(/\d*\.?\d+|\d+\.|[-+*/]/g);
  if (!t || t.join('') !== expr) return null;
  let i = 0;
  const num = () => (t[i] === '-' ? (i++, -num()) : /\d/.test(t[i] || '') ? parseFloat(t[i++]) : NaN);
  const term = () => { let v = num(); while (t[i] === '*' || t[i] === '/') v = t[i++] === '*' ? v * num() : v / num(); return v; };
  let v = term();
  while (t[i] === '+' || t[i] === '-') v = t[i++] === '+' ? v + term() : v - term();
  return i === t.length && Number.isFinite(v) ? Math.round(v * 1e8) / 1e8 : null;
}

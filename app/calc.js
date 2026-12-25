/* ---------- Halaman kalkulator ---------- */
let calcTab = 'lot';
function calculator(el) {
  const tabs = { lot: 'Lot / risiko', profit: 'Profit', rr: 'Pips dan RR', basic: 'Kalkulator biasa' };
  const pairSel = () => `<label>Pair<select name="pair">${Object.keys(db.settings.pairs).map((p) => `<option>${esc(p)}</option>`).join('')}</select></label>`;
  const num = (n, l, v = '') => `<label>${l}<input name="${n}" type="number" step="any" min="0" value="${v}"></label>`;
  const side = '<label>Buy / Sell<select name="side"><option value="buy">Buy</option><option value="sell">Sell</option></select></label>';
  const body = {
    lot: pairSel() + num('capital', 'Modal / saldo ($)', db.settings.capital || '') + num('risk', 'Risiko (%)', 1) + num('slPips', 'Jarak stop loss (pips)') + num('price', 'Harga saat ini (hanya USDJPY, USDCHF, USDCAD)'),
    profit: pairSel() + side + num('lot', 'Lot') + num('entry', 'Harga entry') + num('exit', 'Harga exit') + num('fee', 'Komisi + swap ($)'),
    rr: pairSel() + side + num('entry', 'Harga entry') + num('sl', 'Stop loss') + num('tp', 'Take profit')
  };
  el.innerHTML = `<h1>Kalkulator</h1><div class="row tabs">${Object.entries(tabs).map(([k, v]) => `<button data-tab="${k}" class="${k === calcTab ? 'primary' : ''}">${v}</button>`).join('')}</div>
    ${calcTab === 'basic'
      ? `<div class="box pad"><input id="screen" inputmode="decimal" aria-label="Hitungan" placeholder="0"><div class="keys">${['C', '⌫', '/', '*', '7', '8', '9', '-', '4', '5', '6', '+', '1', '2', '3', '=', '0', '.'].map((k) => `<button data-key="${k}">${k === '*' ? '×' : k === '/' ? '÷' : k}</button>`).join('')}</div></div>`
      : `<div class="box calc"><form class="form">${body[calcTab]}</form><div id="out" class="result"></div></div>`}`;
  $$('[data-tab]', el).forEach((b) => (b.onclick = () => { calcTab = b.dataset.tab; render(); }));
  if (calcTab === 'basic') {
    const screen = $('#screen', el);
    const run = () => { const v = evaluate(screen.value); screen.value = v === null ? 'Error' : v; };
    $$('[data-key]', el).forEach((b) => (b.onclick = () => {
      const k = b.dataset.key;
      if (screen.value === 'Error') screen.value = '';
      if (k === 'C') screen.value = '';
      else if (k === '⌫') screen.value = screen.value.slice(0, -1);
      else if (k === '=') run();
      else screen.value += k;
    }));
    screen.onkeydown = (e) => { if (e.key === 'Enter') run(); };
    return;
  }
  const form = $('form', el), out = $('#out', el);
  const line = (l, v, c = '') => `<div><small>${l}</small><b class="${c}">${v}</b></div>`;
  const update = () => {
    const f = Object.fromEntries(new FormData(form));
    const o = Object.fromEntries(Object.entries(f).map(([k, v]) => [k, k === 'pair' || k === 'side' ? v : +v]));
    if (calcTab === 'lot') {
      const r = calcLot(o, db.settings.pairs);
      out.innerHTML = r.error ? `<span class="muted">${r.error}</span>` : line('Ukuran lot', r.lot.toFixed(2), 'accent') + line('Batas risiko', '$' + r.riskMoney) + line('Risiko pada lot ini', '$' + r.actual) + line('Nilai 1 pip per 1 lot', '$' + r.pipValue) + (r.lot < 0.01 ? '<span class="down">Risiko terlalu kecil untuk lot minimum 0.01.</span>' : '');
    } else if (calcTab === 'profit') {
      const r = calcTrade(o, db.settings.pairs);
      out.innerHTML = r.pnl === null ? '<span class="muted">Isi lot, entry, dan exit.</span>' : line('Profit / Loss', money(r.pnl), cls(r.pnl)) + line('Pips', r.pips);
    } else {
      const r = calcRR(o, db.settings.pairs);
      out.innerHTML = r.error ? `<span class="muted">${r.error}</span>` : line('Stop loss', r.slPips + ' pips', 'down') + line('Take profit', r.tpPips + ' pips', 'up') + line('Risk : Reward', '1 : ' + r.rr, 'accent');
    }
  };
  form.oninput = update;
  form.onsubmit = (e) => e.preventDefault();
  update();
}

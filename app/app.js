const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];
const MONTHS = ['Januari','Februari','Maret','April','Mei','Juni','Juli','Agustus','September','Oktober','November','Desember'];
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);
const pad = (n) => String(n).padStart(2, '0');
const today = () => { const d = new Date(); return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`; };
const money = (n) => (n > 0 ? '+' : n < 0 ? '-' : '') + '$' + Math.abs(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const cls = (n) => (n > 0 ? 'up' : n < 0 ? 'down' : '');
const dateLabel = (d) => `${+d.slice(8)} ${MONTHS[+d.slice(5, 7) - 1]} ${d.slice(0, 4)}`;

// Di Electron data disimpan sebagai file. Di browser biasa (untuk uji) memakai localStorage.
const store = window.desktop || {
  load: async () => JSON.parse(localStorage.getItem('journex') || 'null'),
  save: async (d) => localStorage.setItem('journex', JSON.stringify(d)),
  imgSave: async (n, u) => localStorage.setItem('img:' + n, u),
  imgLoad: async (n) => localStorage.getItem('img:' + n),
  imgDelete: async (n) => localStorage.removeItem('img:' + n)
};

const blank = () => ({ version: 1, trades: [], settings: { name: '', theme: 'dark', capital: 0, pin: null, pairs: structuredClone(DEFAULT_PAIRS) } });
let db = blank();
const now = new Date();
const nav = { view: 'dashboard', year: now.getFullYear(), month: null, day: null };

const persist = () => store.save(db).catch((e) => alert('Gagal menyimpan: ' + e.message));
const inPeriod = (prefix) => db.trades.filter((t) => t.date.startsWith(prefix));
const years = () => [...new Set([now.getFullYear(), nav.year, ...db.trades.map((t) => +t.date.slice(0, 4))])].sort();

/* ---------- Halaman ---------- */
function render() {
  document.documentElement.dataset.theme = db.settings.theme;
  $('#lockNow').hidden = !db.settings.pin;
  const dark = db.settings.theme === 'dark';
  $('#theme').setAttribute('aria-checked', dark);
  $('#themeText').textContent = dark ? 'Mode gelap' : 'Mode terang';
  $$('nav [data-view]').forEach((b) => b.classList.toggle('on', b.dataset.view === nav.view));
  $('#tip').hidden = true;
  ({ dashboard, journal, calculator, settings })[nav.view]($('#main'));
}

const tile = (label, value, c = '') => `<div class="box"><small>${label}</small><b class="${c}">${value}</b></div>`;
const yearSelect = () => `<select id="year" aria-label="Tahun">${years().concat(Math.max(...years()) + 1).map((y) => `<option ${y === nav.year ? 'selected' : ''}>${y}</option>`).join('')}</select>`;
const monthBoxes = () => `<div class="grid months">${MONTHS.map((m, i) => {
  const s = stats(inPeriod(`${nav.year}-${pad(i + 1)}`));
  return `<button class="box" data-month="${i}"><small>${m}</small><b class="${cls(s.pnl)}">${money(s.pnl)}</b><small>${s.count} trade</small></button>`;
}).join('')}</div>`;

function bindCommon(el) {
  const y = $('#year', el);
  if (y) y.onchange = () => { nav.year = +y.value; render(); };
  $$('[data-month]', el).forEach((b) => (b.onclick = () => { Object.assign(nav, { view: 'journal', month: +b.dataset.month, day: null }); render(); }));
  $$('[data-add]', el).forEach((b) => (b.onclick = () => tradeForm(null, b.dataset.add || today())));
}

function dashboard(el) {
  const d = stats(inPeriod(today()));
  const month = today().slice(0, 7);
  const m = stats(inPeriod(month));
  el.innerHTML = `<div class="head"><h1>Halo${db.settings.name ? ', ' + esc(db.settings.name) : ''}</h1>
    <div class="row"><button id="shareDay">Bagikan PnL harian</button><button id="shareMonth">Bagikan PnL bulanan</button><button class="primary" data-add="">+ Isi jurnal</button></div></div>
    <div class="grid tiles">
      ${tile('PnL hari ini', money(d.pnl), cls(d.pnl))}${tile('PnL bulan ini', money(m.pnl), cls(m.pnl))}
      ${tile('Jumlah trade bulan ini', m.count)}${tile('Win / Loss / BE bulan ini', `${m.win} / ${m.loss} / ${m.be}`)}
      ${tile('Winrate bulan ini', m.winrate === null ? '-' : m.winrate + '%')}
    </div>
    <div class="head" style="margin:24px 0 10px"><h2 style="margin:0">Grafik equity dan rekap bulanan</h2>${yearSelect()}</div>
    <div class="box chart" id="chart"></div><div style="height:10px"></div>${monthBoxes()}`;
  bindCommon(el);
  $('#shareDay').onclick = () => shareCard('day', today());
  $('#shareMonth').onclick = () => shareCard('month', month);
  equityChart($('#chart'), cumulative(inPeriod(String(nav.year))), +db.settings.capital || 0);
}

function equityChart(el, points, capital) {
  if (!points.length) { el.innerHTML = `<span class="muted">Belum ada trade di ${nav.year}.</span>`; return; }
  const pts = [{ date: null, value: 0 }, ...points].map((p) => ({ ...p, value: round2(p.value + capital) }));
  const W = Math.max(el.clientWidth - 28, 300), H = 220, L = 72, B = 20;
  let min = Math.min(...pts.map((p) => p.value)), max = Math.max(...pts.map((p) => p.value));
  if (min === max) { min -= 1; max += 1; }
  const x = (i) => L + (i * (W - L - 8)) / (pts.length - 1);
  const y = (v) => 8 + ((max - v) * (H - B - 16)) / (max - min);
  const fmt = (v) => (capital ? '$' + v.toLocaleString('en-US') : money(v));
  el.innerHTML = `<small>${capital ? 'Equity' : 'PnL kumulatif'} ${nav.year}</small><svg viewBox="0 0 ${W} ${H}" role="img" aria-label="Grafik equity">
    ${[max, (max + min) / 2, min].map((v) => `<line x1="${L}" x2="${W}" y1="${y(v)}" y2="${y(v)}" stroke="var(--line)"/><text x="0" y="${y(v) + 4}">${fmt(round2(v))}</text>`).join('')}
    <text x="${L}" y="${H - 4}">Awal</text><text x="${W}" y="${H - 4}" text-anchor="end">${dateLabel(points.at(-1).date)}</text>
    <polyline fill="none" stroke="var(--accent)" stroke-width="2" points="${pts.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}"/>
    <circle id="dot" r="4" fill="var(--accent)" cx="${x(pts.length - 1)}" cy="${y(pts.at(-1).value)}"/></svg>`;
  const svg = $('svg', el), tip = $('#tip');
  svg.onmousemove = (e) => {
    const r = svg.getBoundingClientRect();
    const px = ((e.clientX - r.left) * W) / r.width;
    const i = Math.max(0, Math.min(pts.length - 1, Math.round(((px - L) / (W - L - 8)) * (pts.length - 1))));
    $('#dot', svg).setAttribute('cx', x(i)); $('#dot', svg).setAttribute('cy', y(pts[i].value));
    tip.textContent = `${pts[i].date ? dateLabel(pts[i].date) : 'Awal'}: ${fmt(pts[i].value)}`;
    tip.style.left = Math.min(e.clientX + 12, innerWidth - 200) + 'px'; tip.style.top = e.clientY + 12 + 'px';
    tip.hidden = false;
  };
  svg.onmouseleave = () => (tip.hidden = true);
}

function journal(el) {
  if (nav.month === null) {
    el.innerHTML = `<div class="head"><h1>Jurnal ${nav.year}</h1><div class="row">${yearSelect()}<button class="primary" data-add="">+ Isi jurnal</button></div></div>${monthBoxes()}`;
    return bindCommon(el);
  }
  const prefix = `${nav.year}-${pad(nav.month + 1)}`;
  if (nav.day) return dayView(el, `${prefix}-${pad(nav.day)}`);
  const s = stats(inPeriod(prefix));
  const offset = (new Date(nav.year, nav.month, 1).getDay() + 6) % 7;
  const total = new Date(nav.year, nav.month + 1, 0).getDate();
  const cells = Array.from({ length: total }, (_, i) => {
    const date = `${prefix}-${pad(i + 1)}`, d = stats(inPeriod(date));
    return `<button class="box ${date === today() ? 'today' : ''}" data-day="${i + 1}"><small>${i + 1}</small>${d.count ? `<b class="${cls(d.pnl)}">${money(d.pnl)}</b><small>${d.count} trade</small>` : ''}</button>`;
  });
  el.innerHTML = `<div class="head"><div class="row"><button id="back">&larr; Semua bulan</button><h1>${MONTHS[nav.month]} ${nav.year}</h1></div>
    <div class="row"><button id="share">Bagikan PnL bulanan</button></div></div>
    <div class="grid tiles">${tile('PnL bulan', money(s.pnl), cls(s.pnl))}${tile('Trade', s.count)}${tile('Win / Loss / BE', `${s.win} / ${s.loss} / ${s.be}`)}${tile('Winrate', s.winrate === null ? '-' : s.winrate + '%')}</div>
    <div style="height:14px"></div><div class="grid days">${['Sen','Sel','Rab','Kam','Jum','Sab','Min'].map((d) => `<div class="dow">${d}</div>`).join('')}${'<div></div>'.repeat(offset)}${cells.join('')}</div>`;
  bindCommon(el);
  $('#back').onclick = () => { nav.month = null; render(); };
  $('#share').onclick = () => shareCard('month', prefix);
  $$('[data-day]', el).forEach((b) => (b.onclick = () => { nav.day = +b.dataset.day; render(); }));
}

function dayView(el, date) {
  const list = inPeriod(date), s = stats(list);
  el.innerHTML = `<div class="head"><div class="row"><button id="back">&larr; ${MONTHS[nav.month]}</button><h1>${dateLabel(date)}</h1></div>
    <div class="row"><button id="share" ${list.length ? '' : 'disabled'}>Bagikan PnL harian</button><button class="primary" data-add="${date}">+ Isi jurnal</button></div></div>
    <div class="grid tiles">${tile('PnL hari ini', money(s.pnl), cls(s.pnl))}${tile('Trade', s.count)}${tile('Win / Loss / BE', `${s.win} / ${s.loss} / ${s.be}`)}</div>
    <h2>Daftar trade</h2>${list.map((t) => `<div class="box trade" data-id="${t.id}">
      <div class="info"><strong>${esc(t.pair)} &middot; ${t.side === 'sell' ? 'SELL' : 'BUY'}</strong> <strong class="${cls(t.pnl)}">${money(t.pnl)}</strong>
      <span class="muted">Lot ${t.lot || '-'} | Entry ${t.entry || '-'} | Exit ${t.exit || '-'} | SL ${t.sl || '-'} | TP ${t.tp || '-'} | Pips ${t.pips ?? '-'}</span>
      <div>${esc(t.note).replace(/\n/g, '<br>')}</div>
      <div class="row" style="margin-top:8px"><button data-edit>Edit</button><button class="danger" data-del>Hapus</button></div></div>
      ${t.image ? '<img alt="Bukti entry" data-img>' : ''}</div>`).join('') || '<span class="muted">Belum ada trade di tanggal ini.</span>'}`;
  bindCommon(el);
  $('#back').onclick = () => { nav.day = null; render(); };
  $('#share').onclick = () => shareCard('day', date);
  $$('[data-id]', el).forEach((row) => {
    const t = db.trades.find((x) => x.id === row.dataset.id);
    $('[data-edit]', row).onclick = () => tradeForm(t);
    $('[data-del]', row).onclick = async () => {
      if (!confirm(`Hapus trade ${t.pair} ${money(t.pnl)}?`)) return;
      db.trades = db.trades.filter((x) => x !== t);
      await persist();
      if (t.image) await store.imgDelete(t.image);
      render();
    };
    const img = $('[data-img]', row);
    if (img) store.imgLoad(t.image).then((u) => { if (u) { img.src = u; img.onclick = () => openDialog(`<img src="${u}" style="width:100%" alt="Bukti entry"><div class="actions"><button data-close>Tutup</button></div>`); } });
  });
}

/* ---------- Dialog ---------- */
function openDialog(html) {
  const d = $('#dialog');
  d.innerHTML = html;
  $$('[data-close]', d).forEach((b) => (b.onclick = () => d.close()));
  if (!d.open) d.showModal();
  return d;
}

async function shrink(file) {
  const bmp = await createImageBitmap(file);
  const k = Math.min(1, 1600 / Math.max(bmp.width, bmp.height));
  const c = Object.assign(document.createElement('canvas'), { width: Math.round(bmp.width * k), height: Math.round(bmp.height * k) });
  c.getContext('2d').drawImage(bmp, 0, 0, c.width, c.height);
  return c.toDataURL('image/jpeg', 0.85);
}

function tradeForm(t, date) {
  const v = t || { date, pair: 'XAUUSD', side: 'buy' };
  const val = (k) => esc(v[k] ?? '');
  const num = (name, label) => `<label>${label}<input name="${name}" type="number" step="any" min="0" value="${val(name)}"></label>`;
  const result = !t ? 'profit' : t.pnl > 0 ? 'profit' : t.pnl < 0 ? 'loss' : 'be';
  const d = openDialog(`<h1>${t ? 'Edit' : 'Isi'} jurnal</h1><form class="form" style="margin-top:12px">
    <label>Tanggal<input name="date" type="date" required value="${val('date')}"></label>
    <label>Pair<input name="pair" list="pairs" required value="${val('pair')}"><datalist id="pairs">${Object.keys(db.settings.pairs).map((p) => `<option value="${esc(p)}">`).join('')}</datalist></label>
    <label>Buy / Sell<select name="side"><option value="buy">Buy</option><option value="sell" ${v.side === 'sell' ? 'selected' : ''}>Sell</option></select></label>
    ${num('lot', 'Lot')}${num('entry', 'Harga entry')}${num('exit', 'Harga exit')}${num('sl', 'Stop loss')}${num('tp', 'Take profit')}
    ${num('fee', 'Komisi + swap ($, opsional)')}
    <label>Jumlah pips<input name="pips" type="number" step="any" value="${val('pips')}"></label>
    <label>Hasil<select name="result"><option value="profit">Profit</option><option value="loss">Loss</option><option value="be">Break even</option></select></label>
    <label>Nominal ($)<input name="nominal" type="number" step="0.01" min="0" required value="${t ? Math.abs(t.pnl) : ''}"></label>
    <div class="full row"><span class="muted" id="hint"></span><button type="button" id="recalc">Hitung otomatis lagi</button></div>
    <label class="full">Bukti entry (gambar)<input name="file" type="file" accept="image/*"></label>
    ${t && t.image ? '<label class="full check"><input type="checkbox" name="dropImage"> Hapus gambar yang tersimpan</label>' : ''}
    <label class="full">Catatan<textarea name="note" rows="3">${val('note')}</textarea></label>
    <div class="full error" id="err"></div>
    <div class="full actions"><button type="button" data-close>Batal</button><button class="primary">Simpan</button></div></form>`);
  const f = $('form', d), el = f.elements;
  el.result.value = result;
  let manual = !!t, manualPips = !!t;
  const input = () => ({ pair: el.pair.value.trim().toUpperCase(), side: el.side.value, lot: +el.lot.value, entry: +el.entry.value, exit: +el.exit.value, fee: +el.fee.value });
  const auto = () => {
    const r = calcTrade(input(), db.settings.pairs);
    if (!manualPips) el.pips.value = r.pips ?? '';
    if (!manual) {
      el.nominal.value = r.pnl === null ? '' : Math.abs(r.pnl);
      if (r.pnl !== null) el.result.value = r.pnl > 0 ? 'profit' : r.pnl < 0 ? 'loss' : 'be';
    }
    if (el.result.value === 'be' && manual) el.nominal.value = 0;
    $('#hint', d).textContent = r.pnl === null ? 'Isi lot, entry, dan exit. Untuk pair di luar daftar, isi nominal sendiri.'
      : `Hitungan software: ${money(r.pnl)}${manual ? ' (nominal diisi manual)' : ''}`;
  };
  ['pair', 'side', 'lot', 'entry', 'exit', 'fee'].forEach((n) => el[n].addEventListener('input', auto));
  el.nominal.addEventListener('input', () => { manual = true; auto(); });
  el.result.addEventListener('change', () => { manual = true; auto(); });
  el.pips.addEventListener('input', () => (manualPips = true));
  $('#recalc', d).onclick = () => { manual = manualPips = false; auto(); };
  auto();

  f.onsubmit = async (e) => {
    e.preventDefault();
    const i = input(), nominal = Math.abs(+el.nominal.value), r = el.result.value;
    if (!i.pair) return ($('#err', d).textContent = 'Pair wajib diisi.');
    if (r !== 'be' && !(nominal > 0)) return ($('#err', d).textContent = 'Isi nominal lebih dari 0, atau pilih Break even.');
    $('button.primary', f).disabled = true;
    try {
      const rec = { id: t ? t.id : uid(), date: el.date.value, pair: i.pair, side: i.side, lot: i.lot || null, entry: i.entry || null, exit: i.exit || null,
        sl: +el.sl.value || null, tp: +el.tp.value || null, fee: i.fee || null, pips: el.pips.value === '' ? null : +el.pips.value,
        pnl: r === 'be' ? 0 : round2(r === 'loss' ? -nominal : nominal), note: el.note.value.trim(), image: t ? t.image || null : null };
      const old = rec.image;
      if (el.dropImage && el.dropImage.checked) rec.image = null;
      if (el.file.files[0]) { rec.image = uid() + '.jpg'; await store.imgSave(rec.image, await shrink(el.file.files[0])); }
      const at = db.trades.findIndex((x) => x.id === rec.id);
      if (at < 0) db.trades.push(rec); else db.trades[at] = rec;
      await store.save(db);
      if (old && old !== rec.image) await store.imgDelete(old);
      Object.assign(nav, { view: 'journal', year: +rec.date.slice(0, 4), month: +rec.date.slice(5, 7) - 1, day: +rec.date.slice(8) });
      d.close(); render();
    } catch (err) {
      $('#err', d).textContent = 'Gagal menyimpan: ' + err.message;
      $('button.primary', f).disabled = false;
    }
  };
}

/* ---------- Card untuk dibagikan ---------- */
function drawCard(c, type, key, hide, mascot, theme) {
  const blue = theme === 'blue', money_ = theme === 'money';
  // Warna teks: gelap di latar biru muda, terang di latar emerald.
  const ink = blue ? '#082a45' : '#ffffff', soft = blue ? '#173d58' : money_ ? '#f6d98a' : '#bfe9d8';
  const list = inPeriod(key), s = stats(list);
  const m = stats(inPeriod(key.slice(0, 7)));
  const g = c.getContext('2d'), W = (c.width = 1080), H = (c.height = 1350);
  const color = s.pnl > 0 ? (blue ? '#044b32' : '#3dffb0') : s.pnl < 0 ? (blue ? '#8f1616' : '#ff6b5e') : ink;
  const font = (size, weight) => `${weight} ${size}px system-ui, "Segoe UI", sans-serif`;
  const text = (str, x, y, size, fill = ink, weight = 400, max = 920) => { g.fillStyle = fill; g.font = font(size, weight); g.fillText(str, x, y, max); };
  if (money_) {
    drawMoneyBg(g, W, H);
  } else if (blue) {
    g.fillStyle = '#8ac5ea'; g.fillRect(0, 0, W, H);
    g.save(); g.globalCompositeOperation = 'screen'; g.filter = 'grayscale(1)'; g.drawImage(cardBg, 0, 0, W, H); g.restore();
  } else {
    g.drawImage(cardBg, 0, 0, W, H);
    g.fillStyle = 'rgba(1,10,7,0.45)'; g.fillRect(0, 0, W, H);
  }
  const wh = (250 * wordmarkImg.height) / wordmarkImg.width;
  const mark = Object.assign(document.createElement('canvas'), { width: 250, height: Math.ceil(wh) }), mg = mark.getContext('2d');
  mg.drawImage(wordmarkImg, 0, 0, 250, wh);
  mg.globalCompositeOperation = 'source-in'; mg.fillStyle = ink; mg.fillRect(0, 0, 250, mark.height);
  g.drawImage(mark, 80, 92);
  text(db.settings.name || 'Trader', 80, 240, 40, ink, 600, 600);
  text(type === 'day' ? 'PnL Harian' : 'PnL Bulanan', 80, 330, 46, ink, 700, 600);
  text(type === 'day' ? dateLabel(key) : `${MONTHS[+key.slice(5) - 1]} ${key.slice(0, 4)}`, 80, 382, 34, soft, 400, 600);
  if (mascot !== 'none') drawMascot(g, mascot, 840, 262, 165, s.pnl >= 0);
  const capital = +db.settings.capital || 0;
  const base = capital + db.trades.filter((t) => t.date < key).reduce((a, t) => a + t.pnl, 0);
  const pct = capital && base > 0 ? (s.pnl / base) * 100 : null;
  const pctText = pct === null ? null : (pct > 0 ? '+' : '') + pct.toFixed(2) + '%';
  text(hide ? (pctText || (s.pnl > 0 ? 'PROFIT' : s.pnl < 0 ? 'LOSS' : 'BREAK EVEN')) : money(s.pnl), 80, 580, 140, color, 800);
  if (!hide && pctText) text(pctText, 80, 650, 50, color, 600);
  if (type === 'month') {
    const pts = [0, ...cumulative(list).map((p) => p.value)];
    const min = Math.min(...pts), span = Math.max(...pts) - min || 1;
    g.strokeStyle = color; g.lineWidth = 7; g.lineJoin = 'round'; g.beginPath();
    pts.forEach((v, i) => g[i ? 'lineTo' : 'moveTo'](80 + (i * 920) / Math.max(pts.length - 1, 1), 920 - ((v - min) / span) * 210));
    g.stroke();
  }
  const panel = (label, value, x, y, w, accent) => {
    g.fillStyle = blue ? 'rgba(255,255,255,0.75)' : money_ ? 'rgba(6,13,40,0.86)' : 'rgba(2,16,11,0.72)'; g.beginPath(); g.roundRect(x, y, w, 140, 24); g.fill();
    g.fillStyle = blue ? '#1673ad' : money_ ? '#f2bd3d' : accent; g.beginPath(); g.roundRect(x + 28, y + 22, 56, 8, 4); g.fill();
    text(label, x + 28, y + 68, 28, soft, 400, w - 56); text(value, x + 28, y + 122, 50, ink, 700, w - 56);
  };
  const top = 975, suffix = type === 'day' ? ' bulan ini' : '';
  panel('Winrate' + suffix, m.winrate === null ? '-' : m.winrate + '%', 80, top, 444, '#3dffb0');
  panel('Jumlah trade' + suffix, String(m.count), 556, top, 444, '#ffffff');
  panel('Pair paling profit' + suffix, m.bestPair || '-', 80, top + 164, 920, '#3dffb0');
}

const download = (href, name) => Object.assign(document.createElement('a'), { href, download: name }).click();
const downloadText = (str, type, name) => {
  const url = URL.createObjectURL(new Blob([str], { type }));
  download(url, name);
  setTimeout(() => URL.revokeObjectURL(url), 30000);
};

const cardBg = Object.assign(new Image(), { src: CARD_BG });
const wordmarkImg = Object.assign(new Image(), { src: WORDMARK });

function shareCard(type, key) {
  if (!inPeriod(key).length) return alert('Belum ada trade pada periode ini.');
  const d = openDialog(`<h1>Bagikan PnL</h1><label class="check"><input type="checkbox" id="hide"> Sembunyikan nominal</label>
    <label class="row">Warna card<select id="cardTheme"><option value="emerald">Emerald</option><option value="blue">Biru muda</option><option value="money">Dollar dan emas</option></select></label>
    <label class="row">Karakter<select id="mascot"><option value="cute">Lucu (Gemmy)</option><option value="fierce">Garang (Serigala)</option><option value="none">Tanpa karakter</option></select></label>
    <canvas class="share"></canvas><div class="actions"><button data-close>Tutup</button><button class="primary" id="png">Simpan PNG</button></div>`);
  const c = $('canvas', d);
  const draw = () => drawCard(c, type, key, $('#hide', d).checked, $('#mascot', d).value, $('#cardTheme', d).value);
  $('#mascot', d).onchange = draw;
  $('#cardTheme', d).onchange = draw;
  $('#hide', d).onchange = draw;
  Promise.all([cardBg.decode(), wordmarkImg.decode()]).then(draw);
  $('#png', d).onclick = () => download(c.toDataURL('image/png'), `Journex-${key}.png`);
}

/* ---------- Pengaturan, backup, export ---------- */
async function backup() {
  const images = {};
  for (const t of db.trades) if (t.image) images[t.image] = await store.imgLoad(t.image);
  const { pin, ...settings } = db.settings;
  downloadText(JSON.stringify({ app: 'journex', version: 1, trades: db.trades, settings, images }), 'application/json', `Journex-backup-${today()}.json`);
}

// Data dari file backup diperiksa dulu; hanya kolom yang dikenal yang dipakai.
function cleanTrade(t) {
  const n = (x) => (x === null || x === undefined || x === '' || !Number.isFinite(+x) ? null : +x);
  if (!t || !/^\d{4}-\d{2}-\d{2}$/.test(t.date) || !t.pair || n(t.pnl) === null) throw new Error('Isi file backup tidak valid.');
  return { id: /^[a-z0-9]+$/.test(t.id) ? t.id : uid(), date: t.date, pair: String(t.pair).toUpperCase(), side: t.side === 'sell' ? 'sell' : 'buy',
    lot: n(t.lot), entry: n(t.entry), exit: n(t.exit), sl: n(t.sl), tp: n(t.tp), fee: n(t.fee), pips: n(t.pips), pnl: n(t.pnl),
    note: String(t.note || ''), image: /^[a-z0-9]+\.jpg$/.test(t.image) ? t.image : null };
}

async function restore(file) {
  try {
    const b = JSON.parse(await file.text());
    if (b.app !== 'journex' || !Array.isArray(b.trades)) throw new Error('Ini bukan file backup Journex.');
    const trades = b.trades.map(cleanTrade);
    if (!confirm(`Ganti semua data sekarang (${db.trades.length} trade) dengan isi backup (${trades.length} trade)?`)) return;
    for (const t of trades) if (t.image && /^data:image\/jpeg;base64,[A-Za-z0-9+/=]+$/.test(b.images?.[t.image])) await store.imgSave(t.image, b.images[t.image]);
    const s = b.settings || {};
    Object.assign(db.settings, { name: String(s.name || ''), capital: +s.capital || 0, theme: s.theme === 'light' ? 'light' : 'dark' });
    for (const [k, p] of Object.entries(s.pairs || {})) if (/^[A-Z0-9._]+$/.test(k) && +p.size > 0 && +p.pip > 0) db.settings.pairs[k] = { size: +p.size, pip: +p.pip };
    db.trades = trades;
    await persist();
    render();
    alert('Data berhasil dipulihkan.');
  } catch (e) { alert('Gagal memulihkan: ' + e.message); }
}

function exportCsv() {
  const q = (x) => { let s = String(x ?? ''); if (typeof x === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s; return `"${s.replace(/"/g, '""')}"`; };
  const cols = ['date', 'pair', 'side', 'lot', 'entry', 'exit', 'sl', 'tp', 'fee', 'pips', 'pnl', 'note'];
  const rows = [...db.trades].sort((a, b) => a.date.localeCompare(b.date)).map((t) => cols.map((c) => q(t[c])).join(','));
  downloadText('\ufeff' + [cols.join(','), ...rows].join('\r\n'), 'text/csv', `Journex-${today()}.csv`);
}

function settings(el) {
  const s = db.settings;
  el.innerHTML = `<h1>Pengaturan</h1>
    <h2>Profil</h2><div class="box form"><label>Nama user<input id="name" value="${esc(s.name)}"></label>
      <label>Modal awal ($, opsional, untuk persentase)<input id="capital" type="number" min="0" step="any" value="${s.capital || ''}"></label></div>
    <h2>Keamanan</h2><div class="box"><span class="muted">${s.pin ? 'PIN aktif.' : 'PIN belum aktif.'} PIN mengunci tampilan aplikasi, tetapi tidak mengenkripsi file data.</span>
      <div class="row" style="margin-top:8px">${s.pin ? '<button id="pinOff">Matikan PIN</button>' : '<button id="pinOn">Aktifkan PIN</button>'}</div></div>
    <h2>Backup dan export</h2><div class="box row"><button id="backup">Backup data</button><label class="row">Pulihkan dari backup<input id="restore" type="file" accept=".json"></label><button id="csv">Export CSV (Excel)</button></div>
    <h2>Pair dan ukuran kontrak</h2><div class="box"><span class="muted">Sesuaikan dengan broker Anda. Ukuran kontrak = jumlah unit dalam 1 lot.</span>
      <table><tr><th>Pair</th><th>Ukuran kontrak</th><th>Nilai 1 pip (harga)</th></tr>${Object.entries(s.pairs).map(([p, c]) => `<tr data-pair="${esc(p)}"><td>${esc(p)}</td><td><input type="number" step="any" data-k="size" value="${c.size}"></td><td><input type="number" step="any" data-k="pip" value="${c.pip}"></td></tr>`).join('')}</table>
      <div class="row"><input id="newPair" placeholder="Pair baru, mis. GBPJPY"><button id="addPair">Tambah pair</button></div></div>`;
  $('#name').onchange = (e) => { s.name = e.target.value.trim(); persist(); };
  $('#capital').onchange = (e) => { s.capital = Math.max(0, +e.target.value || 0); persist(); };
  $('#backup').onclick = backup;
  $('#csv').onclick = exportCsv;
  $('#restore').onchange = (e) => e.target.files[0] && restore(e.target.files[0]);
  $$('tr[data-pair] input', el).forEach((i) => (i.onchange = () => {
    const p = s.pairs[i.closest('tr').dataset.pair];
    if (+i.value > 0) { p[i.dataset.k] = +i.value; persist(); } else i.value = p[i.dataset.k];
  }));
  $('#addPair').onclick = () => {
    const p = $('#newPair').value.trim().toUpperCase();
    if (!/^[A-Z0-9._]+$/.test(p) || s.pairs[p]) return alert('Nama pair kosong, tidak valid, atau sudah ada.');
    const fx = /^[A-Z]{6}$/.test(p);
    s.pairs[p] = { size: fx ? 100000 : 1, pip: p.endsWith('JPY') ? 0.01 : fx ? 0.0001 : 1 };
    persist(); render();
  };
  if ($('#pinOn')) $('#pinOn').onclick = setupPin;
  if ($('#pinOff')) $('#pinOff').onclick = () => {
    const d = openDialog(`<h1>Matikan PIN</h1><form class="form"><label class="full">PIN sekarang<input name="pin" type="password" inputmode="numeric" maxlength="6"></label><div class="full error"></div><div class="full actions"><button type="button" data-close>Batal</button><button class="primary">Matikan</button></div></form>`);
    $('form', d).onsubmit = async (e) => {
      e.preventDefault();
      if ((await hash(e.target.elements.pin.value, s.pin.salt)) !== s.pin.hash) return ($('.error', d).textContent = 'PIN salah.');
      s.pin = null; await persist(); d.close(); render();
    };
  };
}

/* ---------- PIN ---------- */
const hex = (buf) => [...new Uint8Array(buf)].map((b) => b.toString(16).padStart(2, '0')).join('');
async function hash(secret, salt) {
  const key = await crypto.subtle.importKey('raw', new TextEncoder().encode(secret), 'PBKDF2', false, ['deriveBits']);
  return hex(await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: new TextEncoder().encode(salt), iterations: 200000 }, key, 256));
}

function setupPin() {
  const code = hex(crypto.getRandomValues(new Uint8Array(6))).toUpperCase();
  const d = openDialog(`<h1>Aktifkan PIN</h1><form class="form">
    <label>PIN 6 digit<input name="a" type="password" inputmode="numeric" maxlength="6"></label><label>Ulangi PIN<input name="b" type="password" inputmode="numeric" maxlength="6"></label>
    <div class="full">Kode pemulihan (catat sekarang, hanya tampil sekali):<br><strong style="font-size:20px;user-select:all">${code}</strong></div>
    <label class="full check"><input type="checkbox" name="ok"> Kode pemulihan sudah saya catat</label>
    <div class="full error"></div><div class="full actions"><button type="button" data-close>Batal</button><button class="primary">Aktifkan</button></div></form>`);
  $('form', d).onsubmit = async (e) => {
    e.preventDefault();
    const f = e.target.elements, err = $('.error', d);
    if (!/^\d{6}$/.test(f.a.value)) return (err.textContent = 'PIN harus 6 angka.');
    if (f.a.value !== f.b.value) return (err.textContent = 'PIN tidak sama.');
    if (!f.ok.checked) return (err.textContent = 'Catat dulu kode pemulihannya.');
    const salt = uid();
    db.settings.pin = { salt, hash: await hash(f.a.value, salt), recovery: await hash(code, salt) };
    await persist(); d.close(); render();
  };
}

function lock() {
  $('#dialog').close(); $('#dialog').innerHTML = '';
  $('#main').innerHTML = '';
  $('#shell').hidden = true; $('#tip').hidden = true;
  const l = $('#lock');
  l.hidden = false;
  l.innerHTML = `<form><h1>Journex</h1><input name="secret" type="password" placeholder="PIN atau kode pemulihan" autocomplete="off"><div class="error"></div><button class="primary">Buka</button><span class="muted">Lupa PIN? Masukkan kode pemulihan.</span></form>`;
  const f = $('form', l);
  f.elements.secret.focus();
  let wrong = 0;
  f.onsubmit = async (e) => {
    e.preventDefault();
    const value = f.elements.secret.value.trim(), p = db.settings.pin;
    const button = $('button', f);
    button.disabled = true;
    const isPin = (await hash(value, p.salt)) === p.hash;
    const isRecovery = !isPin && (await hash(value.toUpperCase(), p.salt)) === p.recovery;
    if (isPin || isRecovery) {
      if (isRecovery) { db.settings.pin = null; await persist(); alert('PIN dimatikan. Aktifkan PIN baru di Pengaturan.'); }
      l.hidden = true; l.innerHTML = ''; $('#shell').hidden = false; render();
      return;
    }
    wrong++;
    $('.error', f).textContent = 'PIN atau kode salah.';
    setTimeout(() => (button.disabled = false), wrong >= 5 ? 30000 : 500);
  };
}

/* ---------- Mulai ---------- */
$$('nav [data-view]').forEach((b) => (b.onclick = () => { Object.assign(nav, { view: b.dataset.view, month: null, day: null }); render(); }));
$('#theme').onclick = () => { db.settings.theme = db.settings.theme === 'dark' ? 'light' : 'dark'; persist(); render(); };
$('#lockNow').onclick = lock;

(async () => {
  try {
    const saved = await store.load();
    if (saved) db = { ...blank(), ...saved, settings: { ...blank().settings, ...saved.settings, pairs: { ...DEFAULT_PAIRS, ...saved.settings?.pairs } } };
  } catch (e) {
    // Jangan menimpa file yang rusak dengan data kosong.
    document.documentElement.dataset.theme = 'dark';
    document.body.textContent = 'File data tidak bisa dibaca: ' + e.message + '. Aplikasi tidak mengubah apa pun. Salinan sebelumnya ada di journex-data.json.bak.';
    return;
  }
  setTimeout(() => {
    $('#splash').remove();
    if (db.settings.pin) lock(); else { $('#shell').hidden = false; render(); }
  }, 2500);
})();

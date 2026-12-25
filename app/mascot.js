/* Karakter asli Journex untuk card: Gemmy (lucu) dan Serigala (garang). Digambar pada kotak -100..100. */
function drawMascot(g, type, x, y, r, profit) {
  g.save(); g.translate(x, y); g.scale(r / 100, r / 100); g.lineJoin = g.lineCap = 'round';
  const poly = (pts, fill) => { g.beginPath(); pts.forEach(([a, b], i) => g[i ? 'lineTo' : 'moveTo'](a, b)); g.closePath(); g.fillStyle = fill; g.fill(); };
  const dot = (a, b, rad, fill) => { g.beginPath(); g.arc(a, b, rad, 0, Math.PI * 2); g.fillStyle = fill; g.fill(); };
  const stroke = (color, w, fn) => { g.beginPath(); fn(); g.strokeStyle = color; g.lineWidth = w; g.stroke(); };
  const spark = (a, b, s, fill) => poly([[a, b - s], [a + s * 0.28, b - s * 0.28], [a + s, b], [a + s * 0.28, b + s * 0.28], [a, b + s], [a - s * 0.28, b + s * 0.28], [a - s, b], [a - s * 0.28, b - s * 0.28]], fill);
  if (type === 'cute') {
    stroke('#2fd39a', 11, () => { g.moveTo(-66, 18); g.quadraticCurveTo(-94, 20, -92, profit ? -20 : 46); g.moveTo(66, 18); g.quadraticCurveTo(94, 20, 92, profit ? -20 : 46); });
    poly([[-38, -82], [38, -82], [78, -30], [62, 54], [0, 90], [-62, 54], [-78, -30]], '#2fd39a');
    poly([[-38, -82], [38, -82], [22, -46], [-22, -46]], '#a8ffdc');
    poly([[-78, -30], [-38, -82], [-22, -46]], '#6beabb'); poly([[78, -30], [38, -82], [22, -46]], '#18b984');
    poly([[-62, 54], [0, 90], [62, 54], [0, 62]], '#10976b');
    [-27, 27].forEach((e) => { dot(e, -6, 16, '#062018'); dot(e + 5, -12, 6, '#fff'); dot(e - 4, 1, 3, '#fff'); });
    dot(-48, 20, 11, '#ff8fa3'); dot(48, 20, 11, '#ff8fa3');
    if (profit) { g.beginPath(); g.arc(0, 18, 17, 0, Math.PI); g.closePath(); g.fillStyle = '#062018'; g.fill(); dot(0, 29, 6, '#ff6b81'); spark(-82, -68, 17, '#ffd166'); spark(84, -60, 12, '#ffd166'); }
    else { stroke('#062018', 6, () => g.arc(0, 40, 15, Math.PI * 1.15, Math.PI * 1.85)); dot(42, 24, 7, '#7cc8ff'); }
  } else {
    const eye = profit ? '#ffd166' : '#ff5a4f';
    poly([[-82, -96], [-30, -52], [0, -60], [30, -52], [82, -96], [74, -20], [94, 18], [56, 30], [28, 78], [0, 92], [-28, 78], [-56, 30], [-94, 18], [-74, -20]], '#12785a');
    poly([[-72, -80], [-40, -48], [-66, -28]], '#ffd166'); poly([[72, -80], [40, -48], [66, -28]], '#ffd166');
    poly([[0, -60], [30, -52], [16, 6], [0, 20], [-16, 6], [-30, -52]], '#2fd39a');
    poly([[-56, 30], [-20, 14], [0, 20], [20, 14], [56, 30], [28, 78], [0, 92], [-28, 78]], '#e9fff5');
    poly([[-62, -22], [-14, -2], [-24, 12], [-50, 6]], '#03130d'); poly([[62, -22], [14, -2], [24, 12], [50, 6]], '#03130d');
    g.shadowColor = eye; g.shadowBlur = 24;
    poly([[-50, -12], [-22, 0], [-30, 7], [-44, 4]], eye); poly([[50, -12], [22, 0], [30, 7], [44, 4]], eye);
    g.shadowBlur = 0;
    poly([[-18, 30], [18, 30], [0, 46]], '#03130d');
    poly([[-32, 54], [0, 60], [32, 54], [18, 74], [0, 78], [-18, 74]], '#5a0f1c');
    poly([[-28, 55], [-16, 57], [-21, 73]], '#fff'); poly([[28, 55], [16, 57], [21, 73]], '#fff');
    stroke('#03130d', 7, () => { g.moveTo(-64, -34); g.lineTo(-12, -10); g.moveTo(64, -34); g.lineTo(12, -10); });
  }
  g.restore();
}

/* Latar card "Dollar dan emas": navy, segepok uang dan emas melayang. Posisi tetap agar hasilnya selalu sama. */
function drawMoneyBg(g, W, H) {
  const bg = g.createLinearGradient(0, 0, W, H);
  bg.addColorStop(0, '#0b1740'); bg.addColorStop(1, '#040920');
  g.fillStyle = bg; g.fillRect(0, 0, W, H);
  const glow = (x, y, r) => { const gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(240,190,70,0.34)'); gr.addColorStop(1, 'rgba(240,190,70,0)'); g.fillStyle = gr; g.fillRect(0, 0, W, H); };
  glow(880, 300, 520); glow(140, 1180, 520);
  const gold = (x0, y0, x1, y1) => { const gr = g.createLinearGradient(x0, y0, x1, y1); gr.addColorStop(0, '#fff0b0'); gr.addColorStop(0.45, '#f2bd3d'); gr.addColorStop(1, '#a8741a'); return gr; };
  const at = (x, y, s, a, alpha, fn) => { g.save(); g.translate(x, y); g.rotate(a); g.scale(s, s); g.globalAlpha = alpha; g.shadowColor = 'rgba(0,0,0,0.5)'; g.shadowBlur = 18; g.shadowOffsetY = 14; fn(); g.restore(); };
  const box = (x, y, w, h, r, fill) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fillStyle = fill; g.fill(); };
  const bundle = () => {
    for (let i = 4; i >= 0; i--) box(-90, -46 + i * 9, 180, 92, 8, i % 2 ? '#2f7d5a' : '#8fd3a8');
    box(-90, -46, 180, 92, 8, '#57b684');
    g.shadowColor = 'transparent';
    g.strokeStyle = '#d9f5e2'; g.lineWidth = 4; g.strokeRect(-78, -34, 156, 68);
    box(-24, -48, 48, 132, 4, gold(-24, -48, 24, 84));
    g.fillStyle = '#4a3206'; g.font = '800 48px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 0);
  };
  const coin = () => {
    g.beginPath(); g.arc(0, 0, 46, 0, Math.PI * 2); g.fillStyle = gold(-46, -46, 46, 46); g.fill();
    g.shadowColor = 'transparent';
    g.beginPath(); g.arc(0, 0, 34, 0, Math.PI * 2); g.strokeStyle = '#8a5f10'; g.lineWidth = 4; g.stroke();
    g.fillStyle = '#7a520c'; g.font = '800 44px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('$', 0, 2);
  };
  const bar = () => {
    const face = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](x, y)); g.closePath(); g.fillStyle = fill; g.fill(); };
    face([[-80, 34], [-56, -20], [56, -20], [80, 34]], gold(-80, -20, 80, 34));
    g.shadowColor = 'transparent';
    face([[-56, -20], [-38, -38], [74, -38], [56, -20]], '#ffe58f');
    face([[56, -20], [74, -38], [98, 16], [80, 34]], '#a8741a');
  };
  // [bentuk, x, y, skala, sudut, keburaman]
  [[bundle, 610, 100, 0.8, -0.3, 0.9], [coin, 500, 250, 0.6, 0.2, 0.8], [bundle, 1010, 90, 1.05, 0.35, 1], [bar, 1000, 470, 0.9, -0.25, 1], [coin, 620, 360, 0.45, 0, 0.7],
    [bundle, 560, 700, 0.65, -0.3, 0.9], [coin, 870, 640, 0.75, 0.3, 0.9], [bar, 60, 720, 0.8, 0.3, 0.85], [coin, 270, 760, 0.5, -0.3, 0.6], [bundle, 1060, 580, 0.75, 0.4, 0.85],
    [bundle, 150, 1310, 1.2, -0.2, 1], [bar, 520, 1320, 1, 0.15, 1], [bundle, 930, 1300, 1.15, 0.3, 1], [coin, 730, 1315, 0.7, 0, 1], [coin, 60, 470, 0.4, 0, 0.6]
  ].forEach(([fn, x, y, s, a, alpha]) => at(x, y, s, a, alpha, fn));
}

// Everything drawn on the canvas: the carpet, the candles, and the five ghosts.
(function () {
  const E = window.Engine;
  const GHOSTS = [
    { name: 'Bowler', body: '#f6ead2', hat: 'bowler' }, { name: 'Crown', body: '#8fd0f2', hat: 'crown' },
    { name: 'Party', body: '#f7a6c4', hat: 'party' }, { name: 'Bow', body: '#a5e3bd', hat: 'bow' },
    { name: 'Fez', body: '#f5d867', hat: 'fez' }
  ];
  const INK = '#2a0a10';
  function poly(g, pts, fill) { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(...p) : g.moveTo(...p)); g.closePath(); g.fillStyle = fill; g.fill(); g.stroke(); }

  function ghost(g, k, x, y, s, t, look) {
    const G = GHOSTS[k], bob = Math.sin(t * 3 + k * 1.7) * 3;
    g.save(); g.translate(x, y); g.scale(s, s);
    g.fillStyle = 'rgba(30,4,10,.4)'; g.beginPath(); g.ellipse(0, 46, 32, 10, 0, 0, 7); g.fill();
    g.translate(0, bob); g.lineWidth = 5; g.strokeStyle = INK; g.lineJoin = 'round';
    g.beginPath(); g.moveTo(-34, 36); g.lineTo(-34, -8); g.arc(0, -8, 34, Math.PI, 0); g.lineTo(34, 36);
    for (let i = 0; i < 4; i++) { const a = 34 - i * 17; g.quadraticCurveTo(a - 4, 50 + Math.sin(t * 6 + i + k) * 4, a - 8.5, 38); g.quadraticCurveTo(a - 13, 30, a - 17, 36); }
    g.closePath(); g.fillStyle = G.body; g.fill(); g.stroke();
    const [lx, ly] = look || [0, 0]; g.fillStyle = INK;
    for (const e of [-12, 12]) { g.beginPath(); g.ellipse(e + lx * 7, -6 + ly * 5, 5, 7.5, 0, 0, 7); g.fill(); }
    g.beginPath(); g.ellipse(lx * 7, 12 + ly * 5, 5, 4, 0, 0, 7); g.fill();
    if (G.hat === 'bowler') { g.fillStyle = '#4b2a24'; g.beginPath(); g.arc(0, -38, 21, Math.PI, 0); g.closePath(); g.fill(); g.stroke(); g.beginPath(); g.ellipse(0, -38, 33, 6, 0, 0, 7); g.fill(); g.stroke(); }
    if (G.hat === 'crown') poly(g, [[-24, -34], [-26, -62], [-12, -48], [0, -68], [12, -48], [26, -62], [24, -34]], '#ffc24b');
    if (G.hat === 'party') { poly(g, [[-20, -35], [0, -78], [20, -35]], '#2f7f8c'); g.fillStyle = '#f6ead2'; g.beginPath(); g.arc(0, -79, 8, 0, 7); g.fill(); g.stroke(); }
    if (G.hat === 'bow') { poly(g, [[0, -42], [-28, -60], [-28, -26]], '#d8443c'); poly(g, [[0, -42], [28, -60], [28, -26]], '#d8443c'); g.beginPath(); g.arc(0, -42, 7, 0, 7); g.fill(); g.stroke(); }
    if (G.hat === 'fez') { poly(g, [[-23, -34], [-16, -64], [16, -64], [23, -34]], '#c22f36'); g.beginPath(); g.moveTo(0, -64); g.lineTo(24, -58); g.lineTo(25, -42); g.stroke(); }
    g.restore();
  }
  function portrait(k, live) {
    const c = document.createElement('canvas'); c.width = 132; c.height = 150;
    const g = c.getContext('2d'); ghost(g, k, 66, 94, 1.3, 0, live ? [0, 0.4] : null); return c;
  }

  let rug = null;
  function drawRug() { // painted once, then reused every frame
    const c = document.createElement('canvas'); c.width = E.W; c.height = E.H; const g = c.getContext('2d');
    g.fillStyle = '#c98f45'; g.beginPath(); g.roundRect(0, 0, E.W, E.H, 26); g.fill();
    g.fillStyle = '#6e1a27'; g.beginPath(); g.roundRect(14, 14, E.W - 28, E.H - 28, 18); g.fill();
    const diamond = (x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r, y); g.lineTo(x, y + r); g.lineTo(x - r, y); g.fill(); };
    for (let i = 0; i < 20; i++) for (const y of [48, E.H - 48]) { diamond(50 + i * 47.4, y, 17, '#1f5560'); diamond(50 + i * 47.4, y, 7, '#e0b36a'); }
    for (let i = 1; i < 25; i++) for (const x of [50, E.W - 50]) { diamond(x, 48 + i * 48.1, 17, '#1f5560'); diamond(x, 48 + i * 48.1, 7, '#e0b36a'); }
    g.strokeStyle = '#c98f45'; g.lineWidth = 5; g.strokeRect(84, 84, E.W - 168, E.H - 168);
    for (let y = 0; y < 9; y++) for (let x = 0; x < 7; x++) { const a = 146 + x * 118, b = 152 + y * 124.5; diamond(a, b, 30, '#7e2431'); diamond(a, b, 13, '#5c121e'); }
    g.save(); g.translate(500, 650);
    for (const [r, f] of [[215, '#c98f45'], [205, '#1f5560'], [150, '#c98f45'], [142, '#7e2431'], [70, '#e0b36a'], [60, '#1f5560']]) {
      g.fillStyle = f; g.beginPath();
      for (let i = 0; i <= 96; i++) { const a = i / 96 * Math.PI * 2, q = r * (1 + 0.07 * Math.cos(a * 12)); g.lineTo(Math.cos(a) * q, Math.sin(a) * q); }
      g.fill();
    }
    for (let i = 0; i < 12; i++) { g.rotate(Math.PI / 6); g.fillStyle = '#e0b36a'; g.beginPath(); g.ellipse(0, -106, 11, 26, 0, 0, 7); g.fill(); }
    g.restore(); return c;
  }
  function candle(g, c, lit, t, hold) {
    const [x, y] = E.SPOTS[c];
    if (lit) {
      const r = 150 + Math.sin(t * 9 + c * 2) * 8, h = g.createRadialGradient(x, y - 20, 8, x, y - 20, r);
      h.addColorStop(0, 'rgba(255,194,75,.5)'); h.addColorStop(1, 'rgba(255,194,75,0)'); g.fillStyle = h; g.fillRect(x - r, y - 20 - r, r * 2, r * 2);
    }
    g.lineWidth = 4; g.strokeStyle = INK;
    g.fillStyle = '#c98f45'; g.beginPath(); g.ellipse(x, y + 26, 27, 10, 0, 0, 7); g.fill(); g.stroke();
    g.fillStyle = lit ? '#f6ead2' : '#a88f80'; g.beginPath(); g.roundRect(x - 10, y - 10, 20, 36, 4); g.fill(); g.stroke();
    if (lit) {
      const w = Math.sin(t * 11 + c * 3) * 3;
      for (const [f, k] of [['#ff8a2b', 1], ['#ffe9a3', 0.5]]) { g.fillStyle = f; g.beginPath(); g.moveTo(x + w, y - 12 - 38 * k); g.quadraticCurveTo(x + 17 * k, y - 18, x, y - 11); g.quadraticCurveTo(x - 17 * k, y - 18, x + w, y - 12 - 38 * k); g.fill(); }
    }
    if (hold > 0) { g.strokeStyle = '#f6ead2'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 58, -Math.PI / 2, -Math.PI / 2 + Math.min(1, hold) * Math.PI * 2); g.stroke(); }
  }
  function tag(g, x, y, text, hot) {
    g.font = '800 34px "Alegreya Sans",system-ui,sans-serif'; const w = g.measureText(text).width + 26;
    x = E.clamp(x, w / 2 + 6, E.W - w / 2 - 6);
    g.fillStyle = hot ? '#ffc24b' : '#f6ead2'; g.beginPath(); g.roundRect(x - w / 2, y, w, 44, 10); g.fill();
    g.fillStyle = INK; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, x, y + 23);
  }
  window.Art = { GHOSTS, ghost, portrait, candle, tag, rug: () => rug ||= drawRug() };
})();

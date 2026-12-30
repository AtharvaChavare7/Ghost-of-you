// Screens, controls and playback for one player.
(function () {
  const E = Engine, $ = s => document.querySelector(s);
  const bar = $('#bar'), panel = $('#panel'), count = $('#count'), stage = $('#stage'), ctx = stage.getContext('2d');
  const still = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const store = { get() { try { return localStorage.getItem('goy-name') || ''; } catch { return ''; } }, set(v) { try { localStorage.setItem('goy-name', v); } catch {} } };
  // Names come from other people: always text, never markup.
  function el(tag, props = {}, ...kids) {
    const n = Object.assign(document.createElement(tag), props);
    n.append(...kids.flat().filter(k => k != null && k !== false)); return n;
  }
  const show = (...kids) => { panel.replaceChildren(...kids.flat().filter(Boolean)); panel.scrollTop = 0; };
  const btn = (text, onclick, cls = '', props = {}) => el('button', { type: 'button', textContent: text, onclick, className: cls, ...props });

  let link = null;      // { send, close } to whoever is hosting
  let me = null, boss = false, solo = false, code = '', scene = null, lobby = null;
  let attempt = null;   // the connection being tried; cancelled when it changes
  let seated = false;   // already in the running match, so roster changes stay quiet

  // ---------- home ----------
  function home(err = '') {
    link?.close(); link = null; attempt = null; seated = false; me = null; boss = false; lobby = null; count.textContent = '';
    document.body.className = 'home'; bar.replaceChildren(); scene = attract();
    const name = el('input', { id: 'name', maxLength: 12, value: store.get(), placeholder: 'What friends call you', autocomplete: 'nickname' });
    const invited = Net.available && /^#[A-Z]{4}$/i.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
    const codeIn = el('input', { id: 'code', maxLength: 4, value: invited, placeholder: 'Code', autocapitalize: 'characters', autocomplete: 'off', ariaLabel: 'Room code' });
    const note = el('p', { className: 'err', role: 'status', textContent: err });
    const who = () => { const v = name.value.trim(); if (!v) { note.textContent = 'Type your name first.'; name.focus(); return ''; } store.set(v); return v; };
    const goJoin = () => { const n = who(), c = codeIn.value.trim().toUpperCase(); if (!n) return; if (c.length !== 4) { note.textContent = 'Room codes are 4 letters.'; codeIn.focus(); return; } joinRoom(c, n); };
    codeIn.onkeydown = e => e.key === 'Enter' && goJoin();
    show(
      el('p', { textContent: 'Five ghosts drift through a room. Four are recordings. One is your friend, playing right now. Which?' }),
      el('label', {}, 'Your name', name), note,
      Net.available && (invited ? btn('Join room ' + invited, goJoin) : btn('Create a room', () => { const n = who(); if (n) createRoom(n); })),
      Net.available && !invited && el('div', { className: 'row' }, codeIn, btn('Join room', goJoin, 'alt')),
      btn('Practise with bots', () => { const n = name.value.trim() || 'You'; store.set(name.value.trim()); practise(n); }, Net.available ? 'alt' : ''),
      btn('How to play', rules, 'alt'),
      el('a', { className: 'back', href: '../', textContent: 'All games' })
    );
  }
  function rules() {
    show(el('h2', { textContent: 'How to play' }),
      el('p', { textContent: 'First, everyone haunts the room alone for 20 seconds. Those recordings become the fake ghosts.' }),
      el('p', { textContent: 'Then you take turns being alive. Drag to move, and stop beside lit candles to snuff them, while pretending to be a recording.' }),
      el('p', { textContent: 'Everyone else gets one guess. A snuffed candle only goes dark on their screens 2 seconds later, so remember who was near it.' }),
      el('p', { textContent: 'Hunters: 3 points for a right guess in the first 7 seconds, 2 up to 13 seconds, then 1.' }),
      el('p', { textContent: 'Living ghost: 1 per candle, plus 2 per fooled friend, up to 6.' }),
      btn('Got it', () => home()));
  }

  // ---------- connecting ----------
  const local = host => ({ send: m => queueMicrotask(() => host.on('host', m)), close() {} });
  const toMe = m => { const c = structuredClone(m); setTimeout(() => link && on(c)); };
  function practise(name) {
    boss = solo = true; const host = new Host('SOLO');
    link = { ...local(host), close: () => { host.clearTimers(); host.phase = 'closed'; } };
    host.join('host', name, toMe); for (let i = 0; i < 3; i++) host.on('host', { t: 'bot' }); host.on('host', { t: 'start' });
  }
  const busy = text => { show(el('h2', { textContent: text }), btn('Cancel', () => home(), 'alt')); return attempt = {}; };
  async function createRoom(name) {
    const mine = busy('Opening the door…');
    try {
      const r = await Net.open(c => { code = c; return new Host(c); });
      if (attempt !== mine) return r.close();
      boss = true; solo = false; link = { ...local(r.host), close: r.close }; r.host.join('host', name, toMe);
    } catch { if (attempt === mine) home('Couldn’t open a room. Check your connection and try again.'); }
  }
  async function joinRoom(c, name) {
    const mine = busy('Knocking on ' + c + '…'); boss = solo = false; code = c; const early = [];
    try {
      const l = await Net.join(c, name, m => link ? on(m) : early.push(m), () => link && home('The connection to the host was lost.'));
      if (attempt !== mine) return l.close();
      link = l; early.forEach(on);
    } catch { if (attempt === mine) home('Couldn’t reach room ' + c + '. Check the code, and that the host still has the game open.'); }
  }

  // ---------- messages from the host ----------
  function on(m) {
    if (!m) return;
    ({
      hi() { me = m.id; },
      no() { home(m.why); },
      lobby() { lobby = m; if (!m.playing) drawLobby(); else if (!seated) { seated = true; enter(); show(el('h2', { textContent: 'A game is on' }), el('p', { textContent: 'You’ll join in at the next round.' })); } },
      warm() { seated = true; warmUp(m.jobs); },
      wait() { if (scene?.kind === 'warm' && scene.done) $('#waiting').textContent = 'Waiting for ' + m.names.join(', ') + '.'; },
      round() { seated = true; round(m); },
      f() { if (scene?.kind === 'round') scene.frames[m.i] = m.f; },
      out() { if (scene?.kind === 'round') { scene.outs.push([m.i, m.c]); if (scene.mine >= 0) navigator.vibrate?.(40); } },
      locked() { const n = $('#locked'); if (n) n.textContent = `${m.n} of ${m.of} locked in`; },
      reveal() { reveal(m); },
      skip() { enter(); scene = attract(); count.textContent = ''; show(el('h2', { textContent: 'The spirit left' }), el('p', { textContent: 'The living player dropped out, so this round doesn’t count.' }), nextBtn(m)); },
      end() { end(m); }
    })[m.t]?.();
  }
  function enter() { document.body.className = ''; }
  function top(text) { bar.replaceChildren(el('b', { textContent: text }), el('span', { id: 'time' }), btn('Leave', () => home())); }

  function drawLobby() {
    seated = false; enter(); if (scene?.kind !== 'attract') scene = attract(); count.textContent = '';
    top(boss ? 'Your room' : 'You’re in');
    const url = location.origin + location.pathname + location.search + '#' + lobby.code;
    const share = btn('Invite friends', async () => {
      try { if (navigator.share) return await navigator.share({ title: 'Ghost of You', text: 'Join my room: ' + lobby.code, url }); } catch (e) { if (e.name === 'AbortError') return; }
      try { await navigator.clipboard.writeText(url); share.textContent = 'Link copied'; } catch { share.textContent = 'Share the code: ' + lobby.code; }
    }, boss && lobby.players.length < 2 ? '' : 'alt');
    show(!solo && el('h2', { className: 'code', textContent: lobby.code }),
      el('ul', {}, lobby.players.map(p => el('li', {}, el('span', { textContent: p.name + (p.id === me ? ' (you)' : p.bot ? ' (bot)' : '') }), boss && p.id !== me && btn('Remove', () => link.send({ t: 'kick', id: p.id }))))),
      el('div', { className: 'row' }, !solo && share, boss && btn('Add a bot', () => link.send({ t: 'bot' }), 'alt', { disabled: lobby.players.length > 7 })),
      boss ? btn(lobby.players.length < 2 ? 'Need 2 players' : 'Start haunting', () => link.send({ t: 'start' }), '', { disabled: lobby.players.length < 2 }) : el('p', { className: 'soft', textContent: 'Waiting for the host to start.' }));
  }

  // ---------- steering ----------
  const stick = { on: false, bx: 0, by: 0, x: 0, y: 0 }, keys = new Set();
  const KEY = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0], w: [0, -1], s: [0, 1], a: [-1, 0], d: [1, 0] };
  const at = e => { const r = stage.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  stage.addEventListener('pointerdown', e => {
    if (scene?.steer) { stage.setPointerCapture(e.pointerId); const [x, y] = at(e); Object.assign(stick, { on: true, id: e.pointerId, bx: x, by: y, x, y }); }
    else if (scene?.pick) { const [x, y] = at(e); scene.pick((x - view.x) / view.s, (y - view.y) / view.s); }
  });
  stage.addEventListener('pointermove', e => {
    if (!stick.on || e.pointerId !== stick.id) return;
    [stick.x, stick.y] = at(e);
    const dx = stick.x - stick.bx, dy = stick.y - stick.by, d = Math.hypot(dx, dy), R = 52;
    if (d > R) { stick.bx += dx * (1 - R / d); stick.by += dy * (1 - R / d); } // base trails the thumb
  });
  for (const t of ['pointerup', 'pointercancel']) stage.addEventListener(t, e => { if (e.pointerId === stick.id) stick.on = false; });
  addEventListener('keydown', e => { const k = e.key.length === 1 ? e.key.toLowerCase() : e.key; if (KEY[k] && scene?.steer) { keys.add(k); e.preventDefault(); } });
  addEventListener('keyup', e => keys.delete(e.key.length === 1 ? e.key.toLowerCase() : e.key));
  addEventListener('blur', () => { keys.clear(); stick.on = false; });
  function wish() {
    if (stick.on) { const dx = (stick.x - stick.bx) / 52, dy = (stick.y - stick.by) / 52, d = Math.hypot(dx, dy); return d < 0.2 ? [0, 0] : d > 1 ? [dx / d, dy / d] : [dx, dy]; }
    let x = 0, y = 0; for (const k of keys) { x += KEY[k][0]; y += KEY[k][1]; } const d = Math.hypot(x, y) || 1; return [x / d, y / d];
  }

  // A steered ghost: a 3 second countdown, then exactly FRAMES samples.
  function pilot(start, lit, onSample, onDone) {
    let lead = 3.2, acc = 0, i = 0, p = start.slice(), look = [0, 0]; const snuff = E.newSnuff(lit);
    return {
      snuff, get p() { return p; }, get look() { return look; }, get i() { return i; }, get lead() { return lead; },
      step(dt) {
        if (lead > 0) { lead -= dt; return; }
        if (i >= E.FRAMES) return;
        const v = wish(); if (v[0] || v[1]) look = v;
        if (i) p = [E.clamp(p[0] + v[0] * E.SPEED * dt, 50, E.W - 50), E.clamp(p[1] + v[1] * E.SPEED * dt, 70, E.H - 50)];
        acc += dt;
        while (acc >= 1 / E.HZ && i < E.FRAMES) { acc -= 1 / E.HZ; const q = [Math.round(p[0]), Math.round(p[1])]; if (E.stepSnuff(snuff, q) >= 0) onSample.puff?.(); onSample(q, i++); if (i === E.FRAMES) onDone(); }
      }
    };
  }
  function awake() { navigator.wakeLock?.request('screen').catch(() => {}); }

  // ---------- warm-up ----------
  function warmUp(jobs, k = 0) {
    enter(); document.body.classList.add('steer'); awake(); stick.on = false; keys.clear();
    top(jobs.length > 1 ? `Warm-up ${k + 1} of ${jobs.length}` : 'Warm-up');
    const { spawn, lit } = jobs[k], path = [], face = E.rand(E.CAST);
    const rec = q => path.push(q); rec.puff = () => navigator.vibrate?.(40);
    const s = { kind: 'warm', steer: true, lit };
    s.pilot = pilot(E.SPAWNS[spawn], lit, rec, () => {
      link?.send({ t: 'take', path });
      if (k + 1 < jobs.length) return warmUp(jobs, k + 1);
      s.done = true; s.steer = false; document.body.classList.remove('steer');
      show(el('h2', { textContent: 'Your ghost is caught' }), el('p', { id: 'waiting', className: 'soft', textContent: 'Waiting for the others.' }));
    });
    s.draw = (t, dt) => {
      s.pilot.step(dt); const P = s.pilot; lead(P.lead, 'Haunt the room'); clock(P.i);
      for (let c = 0; c < 8; c++) Art.candle(ctx, c, lit.includes(c) && !P.snuff.out.includes(c), t, lit.includes(c) && !P.snuff.out.includes(c) ? (P.snuff.hold[c] || 0) / E.DWELL : 0);
      Art.ghost(ctx, face, ...P.p, 1.25, t, P.look);
    };
    scene = s;
    show(el('p', { textContent: 'Drag anywhere on the carpet to drift. Stop beside a lit candle to snuff it. This recording becomes one of the fakes, so move the way you normally would.' }));
  }
  function lead(s, text) { const v = s > 0 ? (s > 1.9 ? text : s > 1 ? 'Ready' : 'Go') : ''; if (count.textContent !== v) count.textContent = v; }
  function clock(i) { const n = $('#time'); if (n) { const v = Math.ceil((E.FRAMES - i) / E.HZ) + 's'; if (n.textContent !== v) n.textContent = v; } }

  // ---------- a round ----------
  function round(m) {
    enter(); awake(); stick.on = false; keys.clear();
    const mine = m.mine, s = scene = { kind: 'round', mine, frames: [], outs: [], head: 0, going: false, lit: m.lit, pickd: -1, looks: m.at.map(() => [0, 0]) };
    top(`Round ${m.n} of ${m.of}`);
    if (mine >= 0) {
      document.body.classList.add('steer'); s.steer = true;
      s.pilot = pilot(m.at[mine], m.lit, (p, i) => link?.send({ t: 's', i, p }), () => { s.steer = false; });
      show(el('h2', { textContent: `You’re alive, as ${Art.GHOSTS[mine].name}` }), el('p', { textContent: 'Snuff candles, but drift like a recording. The dashed ring only shows on your screen.' }), el('p', { id: 'locked', className: 'soft' }));
    } else {
      const lock = btn('Pick a ghost', () => {
        if (s.pickd < 0 || s.sent || !s.frames.length) return;
        s.sent = true; link.send({ t: 'vote', g: s.pickd, frame: Math.floor(s.head) });
        lock.disabled = true; lock.textContent = 'Locked in: ' + Art.GHOSTS[s.pickd].name; all.forEach(b => b.disabled = true);
      }, '', { disabled: true });
      const choose = k => { if (s.sent) return; s.pickd = k; all.forEach((b, i) => b.setAttribute('aria-pressed', i === k)); lock.disabled = !s.frames.length; lock.textContent = `${Art.GHOSTS[k].name} is alive`; };
      const all = Art.GHOSTS.map((g, k) => { const b = btn('', () => choose(k)); b.setAttribute('aria-pressed', false); b.append(Art.portrait(k), g.name); return b; });
      s.begun = () => { if (s.pickd >= 0 && !s.sent) lock.disabled = false; };
      s.pick = (x, y) => { const d = s.now.map(p => Math.hypot(p[0] - x, p[1] - y)), k = d.indexOf(Math.min(...d)); if (d[k] < 110) choose(k); };
      show(el('p', { id: 'locked', className: 'soft' }), el('div', { className: 'votes' }, all), lock);
    }
    s.now = m.at.map(p => p.slice());
    let wait = 3.2;
    s.draw = (t, dt) => {
      const F = s.frames;
      if (s.pilot) { s.pilot.step(dt); lead(s.pilot.lead, 'Blend in'); }
      else { wait -= dt; if (!s.going) lead(Math.max(wait, F.length ? 0 : 0.5), `Find ${m.live}`); else lead(0); }
      if (!s.going && F.length > 2) { s.going = true; s.begun?.(); }
      if (s.going) { // play slightly behind the host, catching up or holding so nobody sees jitter
        const gap = F.length - 1 - s.head; s.head = Math.min(F.length - 1, s.head + dt * E.HZ * (gap > 8 ? 1.5 : gap > 4 ? 1.12 : 1));
        const i = Math.floor(s.head), a = F[i], b = F[Math.min(i + 1, F.length - 1)], u = s.head - i;
        if (a && b) s.now = a.map((p, k) => { const dx = b[k][0] - p[0], dy = b[k][1] - p[1], d = Math.hypot(dx, dy); if (d > 3) s.looks[k] = [dx / d, dy / d]; return [p[0] + dx * u, p[1] + dy * u]; });
      }
      clock(s.pilot ? s.pilot.i : s.head);
      const out = s.outs.filter(o => o[0] <= s.head).map(o => o[1]);
      for (let c = 0; c < 8; c++) { const lit = m.lit.includes(c) && !out.includes(c) && !(s.pilot?.snuff.out.includes(c)); Art.candle(ctx, c, lit, t, lit && s.pilot ? (s.pilot.snuff.hold[c] || 0) / E.DWELL : 0); }
      const pos = s.now.map((p, k) => k === mine ? s.pilot.p : p);
      [0, 1, 2, 3, 4].sort((a, b) => pos[a][1] - pos[b][1]).forEach(k => {
        if (k === mine || k === s.pickd) { ctx.strokeStyle = '#fff3d6'; ctx.lineWidth = 6; ctx.setLineDash(k === mine ? [16, 12] : []); ctx.beginPath(); ctx.arc(pos[k][0], pos[k][1] - 4, 74, 0, 7); ctx.stroke(); ctx.setLineDash([]); }
        Art.ghost(ctx, k, ...pos[k], 1.25, t, k === mine ? s.pilot.look : s.looks[k]);
      });
    };
  }

  function nextBtn(m) { return boss ? btn(m.last ? 'Final scores' : 'Next round', () => link.send({ t: 'next' })) : el('p', { className: 'soft', textContent: 'Waiting for the host.' }); }
  function reveal(m) {
    enter(); count.textContent = ''; const old = scene, k = m.seat, name = Art.GHOSTS[k].name;
    const pos = (old?.kind === 'round' && (old.frames.at(-1) || old.now)) || m.who.map((_, i) => E.SPAWNS[i]);
    top('The reveal'); let t0 = null;
    const lit = old?.lit || [];
    scene = { kind: 'reveal', draw(t) {
      t0 ??= t; const n = still ? m.trail.length : Math.min(m.trail.length, Math.ceil((t - t0) * 80));
      for (let c = 0; c < 8; c++) Art.candle(ctx, c, lit.includes(c) && !m.out.includes(c), t, 0);
      ctx.lineJoin = ctx.lineCap = 'round';
      for (const [w, col] of [[16, '#2a0a10'], [8, '#ffc24b']]) { ctx.strokeStyle = col; ctx.lineWidth = w; ctx.beginPath(); m.trail.slice(0, n).forEach(p => ctx.lineTo(...p)); ctx.stroke(); }
      const order = [0, 1, 2, 3, 4].sort((a, b) => (a === k) - (b === k));
      for (const i of order) { ctx.globalAlpha = i === k ? 1 : 0.55; const p = i === k ? m.trail[Math.max(0, n - 1)] : pos[i]; Art.ghost(ctx, i, ...p, 1.25, t); ctx.globalAlpha = 1; Art.tag(ctx, p[0], p[1] + 58, i === k ? m.who[i].name : `${m.who[i].name}, ${m.who[i].when}`, i === k); }
    } };
    const n = m.out.length;
    show(el('h2', { textContent: `${m.live} was ${name}` }),
      el('p', { textContent: `Snuffed ${n} candle${n === 1 ? '' : 's'}, fooled ${m.fooled} of ${m.votes.length}. +${m.livePts}` }),
      el('ul', {}, m.votes.map(v => el('li', {}, v.g >= 0 ? Art.portrait(v.g) : '', el('span', { textContent: v.g < 0 ? `${v.name} never guessed` : `${v.name} guessed ${Art.GHOSTS[v.g].name}` }), el('b', { textContent: '+' + v.pts })))),
      nextBtn(m));
  }
  function end(m) {
    enter(); count.textContent = ''; scene = attract(); top('Final scores');
    const r = m.players.slice().sort((a, b) => b.score - a.score), best = r.filter(p => p.score === r[0].score);
    show(el('h2', { textContent: best.length > 1 ? 'A dead heat' : best[0].id === me ? 'You win' : best[0].name + ' wins' }),
      el('ul', {}, r.map(p => el('li', {}, el('span', { textContent: p.name + (p.id === me ? ' (you)' : '') }), el('b', { textContent: p.score })))),
      boss ? el('div', { className: 'row' }, btn('Play again', () => link.send({ t: 'start' })), !solo && btn('Back to lobby', () => link.send({ t: 'lobby' }), 'alt')) : el('p', { className: 'soft', textContent: 'Waiting for the host.' }));
  }

  // ---------- drawing loop ----------
  function attract() {
    const lit = E.pickLit(), paths = [0, 1, 2, 3, 4].map(k => E.botPath(k, lit)); let h = 0, dir = 1; const looks = paths.map(() => [0, 0]);
    return { kind: 'attract', draw(t, dt) {
      if (!still) { h += dt * 7 * dir; if (h > E.FRAMES - 2) { h = E.FRAMES - 2; dir = -1; } if (h < 0) { h = 0; dir = 1; } }
      for (let c = 0; c < 8; c++) Art.candle(ctx, c, lit.includes(c), still ? 0 : t, 0);
      const i = Math.floor(h), u = h - i;
      paths.forEach((p, k) => { const a = p[i], b = p[i + 1], dx = b[0] - a[0], dy = b[1] - a[1], d = Math.hypot(dx, dy); if (d > 3) looks[k] = [dx / d * dir, dy / d * dir]; Art.ghost(ctx, k, a[0] + dx * u, a[1] + dy * u, 1.25, still ? 0 : t, looks[k]); });
    } };
  }
  const view = { x: 0, y: 0, s: 1 }; let last = 0;
  function loop(ms) {
    requestAnimationFrame(loop);
    const t = ms / 1000, dt = Math.min(0.1, t - last); last = t;
    const w = stage.clientWidth, h = stage.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!w || !h) return;
    if (stage.width !== Math.round(w * d) || stage.height !== Math.round(h * d)) { stage.width = Math.round(w * d); stage.height = Math.round(h * d); }
    const full = scene.kind === 'attract';
    view.s = full ? Math.max(w / E.W, h / E.H) : Math.min((w - 12) / E.W, (h - 8) / E.H); view.x = (w - E.W * view.s) / 2; view.y = (h - E.H * view.s) / 2;
    ctx.setTransform(d, 0, 0, d, 0, 0); ctx.fillStyle = '#3d0f18'; ctx.fillRect(0, 0, w, h);
    ctx.save(); ctx.translate(view.x, view.y); ctx.scale(view.s, view.s); ctx.drawImage(Art.rug(), 0, 0); scene.draw(t, dt); ctx.restore();
    if (stick.on && scene.steer) { ctx.lineWidth = 3; ctx.strokeStyle = 'rgba(246,234,210,.7)'; ctx.beginPath(); ctx.arc(stick.bx, stick.by, 52, 0, 7); ctx.stroke(); ctx.fillStyle = 'rgba(246,234,210,.8)'; ctx.beginPath(); ctx.arc(stick.x, stick.y, 20, 0, 7); ctx.fill(); }
  }
  addEventListener('hashchange', () => { if (!link) home(); });
  addEventListener('pagehide', () => link?.close());
  addEventListener('pageshow', e => { if (e.persisted) home(); });
  home(); requestAnimationFrame(loop);
})();

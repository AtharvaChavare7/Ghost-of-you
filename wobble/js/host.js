// The host's phone runs the match. The walker's own phone runs their balance, so tilting feels instant.
(function (root) {
  const R = root.Rules || require('./sim.js');
  const BOTS = ['Dizzy', 'Biscuit', 'Tango', 'Moose', 'Pickle', 'Turbo', 'Noodle'], MAX = 8;
  class Host {
    constructor(code, o = {}) { this.code = code; this.players = new Map(); this.phase = 'lobby'; this.timers = new Set(); this.nb = 0; this.lead = o.lead ?? 4200; this.after = o.after ?? 5200; this.speed = o.speed ?? 1; this.look = 0; }
    later(f, ms) { const t = setTimeout(() => { this.timers.delete(t); f(); }, ms); this.timers.add(t); }
    clearTimers() { for (const t of this.timers) { clearTimeout(t); clearInterval(t); } this.timers.clear(); }
    all(m, but) { for (const p of this.players.values()) if (p.id !== but) p.send?.(m); }
    list() { return [...this.players.values()].map(p => ({ id: p.id, name: p.name, look: p.look, bot: !!p.bot, score: p.score, best: p.best })); }
    lobby() { this.all({ t: 'lobby', code: this.code, players: this.list(), playing: this.phase !== 'lobby' }); }
    freeLook() { const used = this.list().map(p => p.look); for (let i = 0; i < 8; i++) if (!used.includes(i)) return i; return 0; }
    join(id, name, send) {
      if (this.players.size >= MAX) return send({ t: 'no', why: 'That room is full (8 players).' });
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Guest';
      const names = this.list().map(p => p.name); let n = name, k = 2; while (names.includes(n)) n = name.slice(0, 10) + ' ' + k++;
      this.players.set(id, { id, name: n, look: this.freeLook(), send, score: 0, best: 0, e: 5, at: Date.now() });
      send({ t: 'hi', id }); this.lobby();
    }
    leave(id) {
      if (!this.players.delete(id)) return;
      this.order = this.order?.filter((x, i) => i < this.turn || x !== id);
      if (this.phase === 'walk' && this.walker === id) this.finishTurn({ over: 'left', d: this.dist, by: null, pts: 0 });
      this.lobby();
    }
    on(id, m) {
      const p = this.players.get(id); if (!p || !m) return;
      if (m.t === 'st' && this.phase === 'walk' && id === this.walker && Array.isArray(m.s) && m.s.length === 7 && m.s.every(Number.isFinite)) { this.dist = R.clamp(m.s[0], 0, R.LEN); this.beat = Date.now(); this.all({ t: 'st', s: m.s }, id); }
      else if (m.t === 'over' && this.phase === 'walk' && id === this.walker) {
        const d = R.clamp(Number(m.d) || 0, 0, R.LEN), over = ['fall', 'finish', 'time'].includes(m.over) ? m.over : 'fall';
        this.finishTurn({ over, d, side: m.side < 0 ? -1 : 1, by: this.players.has(m.by) && m.by !== id ? m.by : null, pts: R.walkPoints({ over, d, t: R.clamp(Number(m.time) || R.TIME, 15, R.TIME) }) });
      } else if (m.t === 'act') this.act(p, m);
      if (id !== 'host') return;
      if (m.t === 'bot' && this.phase === 'lobby' && this.players.size < MAX) {
        const used = this.list().map(p => p.name), b = 'bot' + this.nb++;
        this.players.set(b, { id: b, name: BOTS.find(n => !used.includes(n)) || 'Bot ' + this.nb, look: this.freeLook(), bot: true, score: 0, best: 0, e: 5, at: Date.now() }); this.lobby();
      } else if (m.t === 'kick' && this.phase === 'lobby' && m.id !== 'host') { this.players.get(m.id)?.send?.({ t: 'no', why: 'The host removed you from the room.' }); this.leave(m.id); }
      else if (m.t === 'start' && (this.phase === 'lobby' || this.phase === 'end')) this.start();
      else if (m.t === 'next' && this.phase === 'result') this.next();
      else if (m.t === 'lobby' && this.phase === 'end') { this.phase = 'lobby'; this.lobby(); }
    }
    start() {
      if (this.players.size < 2) return;
      for (const p of this.players.values()) p.score = p.best = 0;
      const ids = [...this.players.keys()].sort(() => Math.random() - 0.5);
      this.order = this.players.size <= 4 ? ids.concat(ids) : ids; this.turn = 0; this.next();
    }
    next() {
      this.clearTimers();
      if (this.players.size < 2 || this.turn >= this.order.length) { this.phase = 'end'; return this.all({ t: 'end', players: this.list() }); }
      this.walker = this.order[this.turn++]; this.phase = 'walk'; this.dist = 0; this.beat = Date.now() + this.lead; this.open = Date.now() + this.lead + 2800 / this.speed;
      const w = this.players.get(this.walker); for (const p of this.players.values()) { p.e = 4; p.at = this.open; }
      this.all({ t: 'turn', n: this.turn, of: this.order.length, id: w.id, name: w.name, players: this.list() });
      this.sim = null;
      if (w.bot) this.later(() => {
        const s = this.sim = new R.Sim(), think = R.botBrain(); let i = 0;
        const t = setInterval(() => {
          for (let k = 0; k < 4 && !s.over; k++) s.step(1 / 120, ...think(s, 1 / 120));
          if (i++ % 2 === 0) { this.beat = Date.now(); this.dist = s.d; this.all({ t: 'st', s: s.snap() }); }
          if (s.over) { clearInterval(t); this.finishTurn({ over: s.over, d: s.d, side: Math.sign(s.a) || 1, by: s.culprit(), pts: R.walkPoints(s) }); }
        }, 1000 / 30 / this.speed); this.timers.add(t);
      }, this.lead);
      const bots = setInterval(() => { // bot saboteurs save up, then strike
        for (const p of this.players.values()) if (p.bot && p.id !== this.walker && Math.random() < 0.09) {
          const type = ['punch', 'punch', 'punch', 'fake', 'pigeon', 'shake', 'cloud'][Math.floor(Math.random() * 7)]; this.act(p, { type, side: Math.random() < 0.5 ? -1 : 1 });
        }
      }, 300 / this.speed); this.timers.add(bots);
      const watch = setInterval(() => { if (this.phase === 'walk' && Date.now() - this.beat > 9000) this.finishTurn({ over: 'left', d: this.dist, by: null, pts: 0 }); }, 1000); this.timers.add(watch);
    }
    act(p, m) {
      const now = Date.now(), cost = R.COST[m.type];
      if (this.phase !== 'walk' || p.id === this.walker || !Object.hasOwn(R.COST, m.type) || now < this.open) return;
      p.e = Math.min(R.MAXE, p.e + Math.max(0, now - p.at) / 1000 * this.speed * R.regen(this.players.size - 1)); p.at = now;
      if (p.e < cost - 0.35) return p.send?.({ t: 'energy', e: p.e });
      p.e = Math.max(0, p.e - cost); p.send?.({ t: 'energy', e: p.e });
      const a = { t: 'act', type: m.type, side: m.side < 0 ? -1 : 1, by: p.id, name: p.name };
      this.sim?.act(a);
      // Only the culprit's friends learn that a fake is a fake; the walker's phone must know, but shows the same warning.
      this.all(a);
    }
    finishTurn(r) {
      if (this.phase !== 'walk') return;
      this.clearTimers(); this.phase = 'over';
      const w = this.players.get(this.walker), k = r.by && this.players.get(r.by);
      if (w) { w.score += r.pts; w.best = Math.max(w.best, Math.floor(r.d)); } if (k) k.score += R.KO;
      const out = { t: 'over', over: r.over, d: Math.floor(r.d), side: r.side || 1, by: k?.name || null, pts: r.pts, name: w?.name || 'The walker', last: this.turn >= this.order.length, players: this.list() };
      this.all(out);
      this.later(() => { this.phase = 'result'; this.all({ ...out, t: 'result', players: this.list(), last: this.turn >= this.order.length }); }, r.over === 'left' ? 800 : this.after);
    }
    close() { this.clearTimers(); this.all({ t: 'no', why: 'The host closed the room.' }); this.phase = 'closed'; }
  }
  if (typeof module !== 'undefined') module.exports = Host; else root.Host = Host;
})(typeof window !== 'undefined' ? window : globalThis);

// The host's phone runs the match. Every player, the host included, talks to it in messages.
(function (root) {
  const E = root.Engine || require('./engine.js');
  const BOTS = ['Mrs Wick', 'Old Tom', 'Pip', 'The Butler', 'Aunt Vi', 'Moth', 'Cinder'];
  const MAX = 8;

  class Host {
    constructor(code, opts = {}) {
      this.code = code; this.players = new Map(); this.recs = []; this.phase = 'lobby';
      this.lead = opts.lead ?? 3500; this.grace = opts.grace ?? 4000; this.tick = opts.tick ?? 100;
      this.timers = new Set(); this.nbot = 0;
    }
    later(fn, ms) { const t = setTimeout(() => { this.timers.delete(t); fn(); }, ms); this.timers.add(t); return t; }
    every(fn, ms) { const t = setInterval(fn, ms); this.timers.add(t); return t; }
    clearTimers() { for (const t of this.timers) { clearTimeout(t); clearInterval(t); } this.timers.clear(); }
    all(m) { for (const p of this.players.values()) p.send?.(m); }
    list() { return [...this.players.values()].map(p => ({ id: p.id, name: p.name, bot: !!p.bot, score: p.score })); }
    lobby() { this.all({ t: 'lobby', code: this.code, players: this.list(), playing: this.phase !== 'lobby' }); }

    join(id, name, send) {
      if (this.players.size >= MAX) return send({ t: 'no', why: 'That room is full (8 players).' });
      name = String(name || '').replace(/\s+/g, ' ').trim().slice(0, 12) || 'Guest';
      const names = this.list().map(p => p.name); let n = name, k = 2;
      while (names.includes(n)) n = name.slice(0, 10) + ' ' + k++;
      this.players.set(id, { id, name: n, send, score: 0 });
      send({ t: 'hi', id }); this.lobby();
    }
    leave(id) {
      if (!this.players.delete(id)) return;
      this.order = this.order?.filter((x, i) => i < this.turn || x !== id);
      if (this.phase === 'warm') { this.waiting.delete(id); this.checkWarm(); }
      if (this.phase === 'round') {
        this.r.hunters = this.r.hunters.filter(x => x !== id); delete this.r.votes[id];
        if (this.r.live === id) this.abort(); else { this.sendLocked(); this.checkVotes(); }
      }
      this.lobby();
    }
    on(id, m) {
      const p = this.players.get(id); if (!p || !m) return;
      const boss = id === 'host';
      if (m.t === 'take') this.take(p, m);
      else if (m.t === 's') this.sample(id, m);
      else if (m.t === 'vote') this.vote(id, m);
      else if (!boss) return;
      else if (m.t === 'bot' && this.phase === 'lobby' && this.players.size < MAX) {
        const used = this.list().map(p => p.name), id = 'bot' + this.nbot++;
        this.players.set(id, { id, name: BOTS.find(b => !used.includes(b)) || 'Spirit ' + this.nbot, bot: true, score: 0 }); this.lobby();
      } else if (m.t === 'kick' && this.phase === 'lobby' && m.id !== 'host') {
        const k = this.players.get(m.id); k?.send?.({ t: 'no', why: 'The host removed you from the room.' }); this.leave(m.id);
      } else if (m.t === 'start' && (this.phase === 'lobby' || this.phase === 'end')) this.start();
      else if (m.t === 'next' && this.phase === 'reveal') this.next();
      else if (m.t === 'lobby' && this.phase === 'end') { this.phase = 'lobby'; this.lobby(); }
    }

    // --- warm-up: everyone records at once, so round one already has ghosts ---
    start() {
      const n = this.players.size; if (n < 2) return;
      for (const p of this.players.values()) p.score = 0;
      this.recs = []; this.phase = 'warm'; this.takes = n < 4 ? 2 : 1; this.waiting = new Map();
      const each = n <= 3 ? 3 : n <= 5 ? 2 : 1;
      this.order = []; const ids = E.shuffle([...this.players.keys()]);
      for (let i = 0; i < each; i++) this.order.push(...ids);
      this.turn = 0;
      for (const p of this.players.values()) {
        const jobs = Array.from({ length: this.takes }, () => ({ spawn: E.rand(8), lit: E.pickLit() }));
        if (p.bot) for (const j of jobs) this.keep(p, E.botPath(j.spawn, j.lit), 'warm-up');
        else { this.waiting.set(p.id, jobs.length); p.send({ t: 'warm', jobs }); }
      }
      this.later(() => { if (this.phase === 'warm') { this.waiting.clear(); this.checkWarm(); } }, this.takes * 45000);
    }
    keep(p, path, when) { this.recs.push({ by: p.id, name: p.name, when, path }); if (this.recs.length > 60) this.recs.shift(); }
    take(p, m) {
      if (this.phase !== 'warm' || !this.waiting.get(p.id)) return;
      if (goodPath(m.path)) this.keep(p, m.path.map(E.bound), 'warm-up');
      const left = this.waiting.get(p.id) - 1;
      if (left) this.waiting.set(p.id, left); else this.waiting.delete(p.id);
      this.checkWarm();
    }
    checkWarm() {
      if (this.waiting.size) return this.all({ t: 'wait', names: [...this.waiting.keys()].map(i => this.players.get(i)?.name) });
      this.clearTimers(); this.next();
    }

    // --- rounds ---
    next() {
      this.clearTimers();
      if (this.players.size < 2 || this.turn >= this.order.length) return this.finish();
      const live = this.order[this.turn++], p = this.players.get(live);
      const cast = E.makeCast(this.recs, live), lit = E.pickLit();
      this.phase = 'round';
      this.r = { live, cast, lit, snuff: E.newSnuff(lit), path: [], pending: [], votes: {}, hunters: [...this.players.keys()].filter(i => i !== live), over: false };
      const at = cast.seats.map(s => s.live ? E.SPAWNS[cast.spawn] : s.path[0]);
      for (const q of this.players.values()) q.send?.({ t: 'round', n: this.turn, of: this.order.length, live: p.name, lit, at, mine: q.id === live ? cast.live : -1 });
      this.sendLocked();
      if (p.bot) this.later(() => {
        const path = E.botPath(cast.spawn, lit); let i = 0;
        const t = this.every(() => { this.sample(live, { i, p: path[i] }); if (++i >= E.FRAMES) clearInterval(t); }, this.tick);
      }, this.lead);
      for (const h of this.r.hunters) if (this.players.get(h).bot) {
        const when = 60 + E.rand(125);
        this.later(() => {
          const g = Math.random() < 0.4 ? cast.live : E.rand(E.CAST);
          this.vote(h, { g, frame: when });
        }, this.lead + when * this.tick);
      }
      this.alive();
    }
    alive() { // everyone's view is locked to the live player's samples; give up if they stop
      clearTimeout(this.watch); this.timers.delete(this.watch);
      this.watch = this.later(() => this.phase === 'round' && !this.r.over && this.abort(), this.lead + 9000);
    }
    sample(id, m) {
      const r = this.r;
      if (this.phase !== 'round' || id !== r.live || r.over || m.i !== r.path.length || !goodPoint(m.p)) return;
      const i = m.i, p = i ? E.bound(m.p) : E.SPAWNS[r.cast.spawn].slice(); r.path.push(p);
      const c = E.stepSnuff(r.snuff, p);
      if (c >= 0) { r.pending.push([i + E.DELAY, c]); this.players.get(id).send?.({ t: 'out', c, i: 0 }); }
      const f = r.cast.seats.map(s => s.live ? p : s.path[i]);
      this.all({ t: 'f', i, f });
      // Hunters learn about a candle two seconds late, so it hints without giving it away.
      while (r.pending.length && r.pending[0][0] <= i) {
        const [at, c] = r.pending.shift();
        for (const h of r.hunters) this.players.get(h)?.send?.({ t: 'out', c, i: at });
      }
      this.alive();
      if (i === E.FRAMES - 1) { r.over = true; this.later(() => this.reveal(), this.grace); this.checkVotes(); }
    }
    vote(id, m) {
      const r = this.r;
      if (this.phase !== 'round' || !r.hunters.includes(id) || r.votes[id] || !(m.g >= 0 && m.g < E.CAST) || !r.path.length) return;
      // Believe the voter's own screen time, within reason: their view runs slightly behind.
      const now = r.path.length - 1;
      r.votes[id] = { g: m.g | 0, frame: E.clamp(Number(m.frame) || now, now - 25, now) };
      this.sendLocked(); this.checkVotes();
    }
    sendLocked() { this.all({ t: 'locked', n: Object.keys(this.r.votes).length, of: this.r.hunters.length }); }
    checkVotes() { const r = this.r; if (r.over && this.phase === 'round' && r.hunters.every(h => r.votes[h])) { this.clearTimers(); this.later(() => this.reveal(), 1200); } }
    reveal() {
      if (this.phase !== 'round') return;
      this.clearTimers(); this.phase = 'reveal';
      const r = this.r, p = this.players.get(r.live);
      const { pts, fooled } = E.scoreRound({ votes: r.votes, hunters: r.hunters, live: r.live, liveSeat: r.cast.live, candles: r.snuff.out.length });
      for (const id in pts) { const q = this.players.get(id); if (q) q.score += pts[id]; }
      this.keep(p, r.path, 'round ' + this.turn);
      this.all({
        t: 'reveal', live: p.name, seat: r.cast.live, out: r.snuff.out, trail: r.path, fooled, livePts: pts[r.live],
        who: r.cast.seats.map(s => s.live ? { name: p.name, when: 'alive' } : { name: s.name, when: s.when }),
        votes: r.hunters.map(h => ({ name: this.players.get(h)?.name, g: r.votes[h]?.g ?? -1, pts: pts[h] })),
        players: this.list(), last: this.turn >= this.order.length
      });
    }
    abort() { this.clearTimers(); this.phase = 'reveal'; this.all({ t: 'skip', players: this.list(), last: this.turn >= this.order.length }); }
    finish() { this.phase = 'end'; this.all({ t: 'end', players: this.list() }); }
    close() { this.clearTimers(); this.all({ t: 'no', why: 'The host closed the room.' }); this.phase = 'closed'; }
  }
  const goodPoint = p => Array.isArray(p) && Number.isFinite(p[0]) && Number.isFinite(p[1]);
  const goodPath = a => Array.isArray(a) && a.length === E.FRAMES && a.every(goodPoint) && E.spawnAt(a[0]) >= 0;
  if (typeof module !== 'undefined') module.exports = Host; else root.Host = Host;
})(typeof window !== 'undefined' ? window : globalThis);

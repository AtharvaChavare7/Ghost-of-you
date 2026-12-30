// Balance physics and rules. No graphics, no network: runs in the browser and in Node tests.
(function (root) {
  const LEN = 40, LIMIT = 0.8, WARN = 0.75, TIME = 75, MAXE = 10;
  const COST = { punch: 3, fake: 1, pigeon: 4, shake: 3, cloud: 3 };
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

  // The walker is an inverted pendulum: gravity makes any lean worse, steering fights it.
  class Sim {
    constructor(seed = Math.random() * 100) {
      Object.assign(this, { a: 0, w: 0, d: 0, v: 0, t: 0, ctl: 0, seed, queue: [], pigeon: 0, pigeonT: 0, shakeT: 0, last: null, over: null, events: [] });
    }
    act(m) { this.queue.push({ ...m, at: this.t + WARN }); }
    blame(m) { this.last = { by: m.by, t: this.t }; }
    step(dt, ctl, go) {
      if (this.over) return;
      this.t += dt; this.ctl += (clamp(ctl, -1, 1) - this.ctl) * Math.min(1, dt * 14);
      this.v += ((go ? 1.45 : 0) - this.v) * Math.min(1, dt * 3.5); this.d += this.v * dt;
      for (const m of this.queue.filter(m => m.at <= this.t)) {
        if (m.type === 'punch') { this.w += m.side * 1.75; this.blame(m); }
        if (m.type === 'pigeon') { this.pigeon = m.side; this.pigeonT = 6; this.blame(m); }
        if (m.type === 'shake') { this.shakeT = 2.6; this.blame(m); }
        if (m.type === 'cloud' || m.type === 'fake') this.blame(m);
        this.events.push(m);
      }
      this.queue = this.queue.filter(m => m.at > this.t);
      const t = this.t + this.seed, ease = Math.min(1, this.t / 2);
      let f = 3 * Math.min(1, 0.35 + this.t * 0.2) * Math.sin(this.a) + this.ctl * 6;
      f += (Math.sin(t * 1.7) + Math.sin(t * 2.9 + 1)) * (0.3 + 0.55 * this.v) * ease;
      if (this.pigeonT > 0) { this.pigeonT -= dt; f += this.pigeon * 2; if (this.a * this.pigeon < -0.3) this.pigeonT = 0; if (this.pigeonT <= 0) this.pigeon = 0; }
      if (this.shakeT > 0) { this.shakeT -= dt; f += Math.sin(this.t * 7) * 3; }
      this.w += (f - this.w * 1.1) * dt; this.a += this.w * dt;
      if (Math.abs(this.a) > LIMIT) this.over = 'fall';
      else if (this.d >= LEN) { this.d = LEN; this.over = 'finish'; }
      else if (this.t >= TIME) this.over = 'time';
    }
    culprit() { return this.over === 'fall' && this.last && this.t - this.last.t < 3 ? this.last.by : null; }
    snap() { const r = x => Math.round(x * 1000) / 1000; return [r(this.d), r(this.a), r(this.ctl), r(this.v), this.pigeon, r(Math.max(0, this.shakeT)), r(this.t)]; }
  }
  // A bot reacts late and imperfectly, like a person.
  function botBrain(skill = 0.35 + Math.random() * 0.5) {
    let a = 0, w = 0, n = 0;
    return (s, dt) => {
      const k = Math.min(1, dt * (2.6 + skill * 2.4)); a += (s.a - a) * k; w += (s.w - w) * k;
      n += (Math.random() - 0.5) * dt * 9; n *= 0.985;
      return [clamp(-(a * 2.6 + w * 0.9) + n, -1, 1), Math.abs(a) < 0.3 && Math.abs(w) < 0.9];
    };
  }
  const walkPoints = s => Math.floor(s.d) + (s.over === 'finish' ? 20 + Math.round((TIME - s.t) / 2) : 0);
  const regen = attackers => 1.5 / Math.pow(Math.max(1, attackers), 0.6);
  const api = { LEN, LIMIT, WARN, TIME, MAXE, COST, KO: 10, clamp, Sim, botBrain, walkPoints, regen };
  if (typeof module !== 'undefined') module.exports = api; else root.Rules = api;
})(typeof window !== 'undefined' ? window : globalThis);

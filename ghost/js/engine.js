// Pure game rules: no DOM, no network. Runs in the browser and in Node tests.
(function (root) {
  const W = 1000, H = 1300, HZ = 10, FRAMES = 200, CAST = 5;
  const SPEED = 270, REACH = 75, DWELL = 7, DELAY = 20;
  // Spots and spawns are symmetrical, so a mirrored recording still makes sense.
  const SPOTS = [[200,250],[800,250],[200,1050],[800,1050],[500,190],[500,1110],[170,650],[830,650]];
  const SPAWNS = [[300,420],[700,420],[300,880],[700,880],[420,560],[580,560],[420,740],[580,740]];

  const rand = n => Math.floor(Math.random() * n);
  function shuffle(a) {
    a = a.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = rand(i + 1); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const bound = p => [Math.round(clamp(p[0], 50, W - 50)), Math.round(clamp(p[1], 70, H - 50))];
  const mirror = (p, f) => [f & 1 ? W - p[0] : p[0], f & 2 ? H - p[1] : p[1]];
  // y bounds differ slightly top/bottom, so keep mirrored points inside the room.
  const mirrorPath = (path, f) => path.map(p => bound(mirror(p, f)));
  const spawnAt = p => SPAWNS.findIndex(s => s[0] === p[0] && s[1] === p[1]);
  const pickLit = () => shuffle([0,1,2,3,4,5,6,7]).slice(0, 5).sort();

  function newSnuff(lit) { return { lit: lit.slice(), out: [], hold: {} }; }
  // Advance one sample. Returns the candle just put out, or -1.
  function stepSnuff(s, p) {
    for (const c of s.lit) {
      if (s.out.includes(c)) continue;
      const near = Math.hypot(p[0] - SPOTS[c][0], p[1] - SPOTS[c][1]) < REACH;
      s.hold[c] = near ? (s.hold[c] || 0) + 1 : 0;
      if (s.hold[c] >= DWELL) { s.out.push(c); return c; }
    }
    return -1;
  }

  // A believable wander for bots: heads for candles, dawdles, sometimes bluffs.
  function botPath(spawn, lit) {
    let p = SPAWNS[spawn].slice(), wait = 3 + rand(12), hold = 0, target = null, bend = 0;
    let todo = shuffle(lit);
    const out = [];
    for (let i = 0; i < FRAMES; i++) {
      out.push(bound(p));
      if (wait > 0) { wait--; continue; }
      if (!target) {
        if (todo.length && Math.random() < 0.7) {
          todo.sort((a, b) => Math.hypot(SPOTS[a][0]-p[0], SPOTS[a][1]-p[1]) - Math.hypot(SPOTS[b][0]-p[0], SPOTS[b][1]-p[1]));
          target = SPOTS[todo.splice(rand(Math.min(2, todo.length)), 1)[0]]; hold = 8 + rand(7);
        } else { target = [150 + rand(700), 200 + rand(900)]; hold = rand(9); }
        target = [target[0] + rand(60) - 30, target[1] + rand(60) - 30];
        bend = (Math.random() - 0.5) * 1.3;
      }
      const dx = target[0] - p[0], dy = target[1] - p[1], d = Math.hypot(dx, dy), step = SPEED / HZ;
      if (d < step) { p = target; target = null; wait = hold; continue; }
      const a = Math.atan2(dy, dx) + bend * Math.min(1, d / 500);
      p = [p[0] + Math.cos(a) * step, p[1] + Math.sin(a) * step];
    }
    return out;
  }

  // Choose four recordings plus an empty seat for the living player.
  function makeCast(recs, liveId) {
    const own = shuffle(recs.filter(r => r.by === liveId)).slice(0, 2);
    const rest = shuffle(recs.filter(r => !own.includes(r)));
    const chosen = own.concat(rest).slice(0, CAST - 1);
    while (chosen.length < CAST - 1) chosen.push({ by: null, name: 'The house', when: 'stray spirit', path: botPath(rand(8), pickLit()) });
    const used = new Set();
    const cast = chosen.map(r => {
      const f = shuffle([0,1,2,3]).find(f => !used.has(spawnAt(mirror(r.path[0], f)))) ?? 0;
      used.add(spawnAt(mirror(r.path[0], f)));
      return { name: r.name, when: r.when, path: mirrorPath(r.path, f) };
    });
    const spawn = shuffle([0,1,2,3,4,5,6,7]).find(s => !used.has(s));
    const seats = shuffle(cast.concat({ live: true }));
    return { seats, live: seats.findIndex(s => s.live), spawn };
  }

  const guessPoints = frame => frame < 70 ? 3 : frame < 130 ? 2 : 1;
  function scoreRound({ votes, hunters, live, liveSeat, candles }) {
    const pts = {}; let fooled = 0;
    for (const h of hunters) {
      const v = votes[h];
      if (v && v.g === liveSeat) pts[h] = guessPoints(v.frame);
      else { pts[h] = 0; fooled++; }
    }
    pts[live] = candles + Math.min(6, fooled * 2);
    return { pts, fooled };
  }

  const api = { W, H, HZ, FRAMES, CAST, SPEED, REACH, DWELL, DELAY, SPOTS, SPAWNS, rand, shuffle, clamp, bound, mirror,
    mirrorPath, spawnAt, pickLit, newSnuff, stepSnuff, botPath, makeCast, guessPoints, scoreRound };
  if (typeof module !== 'undefined') module.exports = api; else root.Engine = api;
})(typeof window !== 'undefined' ? window : globalThis);

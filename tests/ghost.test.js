const test = require('node:test'), assert = require('node:assert');
const E = require('../ghost/js/engine.js'), Host = require('../ghost/js/host.js');

test('every cast has five different starting places and full-length paths', () => {
  for (let k = 0; k < 500; k++) {
    const recs = Array.from({ length: 4 + E.rand(6) }, (_, i) => ({ by: 'p' + i % 3, name: 'x', when: '', path: E.botPath(E.rand(8), E.pickLit()) }));
    const c = E.makeCast(recs, 'p0');
    const starts = c.seats.map(s => s.live ? c.spawn : E.spawnAt(s.path[0]));
    assert.equal(new Set(starts).size, 5); assert.ok(!starts.includes(-1));
    c.seats.forEach(s => s.live || assert.equal(s.path.length, E.FRAMES));
  }
});
test('candles need a full pause, not a fly-by', () => {
  const s = E.newSnuff([0]), at = E.SPOTS[0];
  for (let i = 0; i < E.DWELL - 1; i++) assert.equal(E.stepSnuff(s, at), -1);
  E.stepSnuff(s, [500, 650]);
  for (let i = 0; i < E.DWELL - 1; i++) assert.equal(E.stepSnuff(s, at), -1);
  assert.equal(E.stepSnuff(s, at), 0); assert.equal(E.stepSnuff(s, at), -1);
});
test('scoring rewards early guesses, candles and fooled friends', () => {
  const { pts, fooled } = E.scoreRound({ votes: { a: { g: 2, frame: 20 }, b: { g: 1, frame: 90 } }, hunters: ['a', 'b', 'c'], live: 'z', liveSeat: 2, candles: 3 });
  assert.deepEqual(pts, { a: 3, b: 0, c: 0, z: 7 }); assert.equal(fooled, 2);
});
test('a whole match runs; hunters are never told which seat is alive', async () => {
  const h = new Host('TEST', { lead: 5, grace: 5, tick: 1 }), seen = [];
  await new Promise(done => {
    h.join('host', 'Me', m => {
      seen.push(m);
      if (m.t === 'warm') m.jobs.forEach(j => setTimeout(() => h.on('host', { t: 'take', path: E.botPath(j.spawn, j.lit) })));
      if (m.t === 'round' && m.mine >= 0) { const p = E.botPath(E.spawnAt(m.at[m.mine]), m.lit); setTimeout(() => p.forEach((q, i) => h.on('host', { t: 's', i, p: q }))); }
      if (m.t === 'reveal') setTimeout(() => h.on('host', { t: 'next' }));
      if (m.t === 'end') done();
    });
    h.on('host', { t: 'bot' }); h.on('host', { t: 'bot' }); h.on('host', { t: 'start' });
  });
  assert.equal(seen.filter(m => m.t === 'reveal').length, 9);
  for (const m of seen) if (m.t === 'round' && m.live !== 'Me') { assert.equal(m.mine, -1); assert.ok(!('seat' in m)); }
  h.close();
});
test('if the living player leaves, the round is skipped and play goes on', () => {
  const h = new Host('T', { lead: 5 }), got = [];
  h.join('host', 'A', m => got.push(m)); h.join('b', 'B', () => {}); h.join('c', 'C', () => {});
  h.start(); h.waiting.clear(); h.order = ['b', 'host']; h.checkWarm();
  h.leave('b'); assert.ok(got.some(m => m.t === 'skip'));
  h.on('host', { t: 'next' }); assert.equal(h.phase, 'round'); h.close();
});

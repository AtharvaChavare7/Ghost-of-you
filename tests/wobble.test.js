const test = require('node:test'), assert = require('node:assert');
const R = require('../wobble/js/sim.js'), Host = require('../wobble/js/host.js');
const run = (s, brain, hook) => { while (!s.over) { hook?.(s); s.step(1 / 120, ...brain(s, 1 / 120)); } return s; };
test('doing nothing means falling', () => { for (let i = 0; i < 30; i++) assert.equal(run(new R.Sim(), () => [0, true]).over, 'fall'); });
test('steady balancing can cross; attacks make it much harder', () => {
  const rate = attack => { let n = 0; for (let i = 0; i < 200; i++) { let next = 3; if (run(new R.Sim(), R.botBrain(0.7), s => { if (attack && s.t > next) { next += 2; s.act({ type: ['punch', 'pigeon', 'shake'][i % 3], side: Math.random() < 0.5 ? -1 : 1, by: 'x' }); } }).over === 'finish') n++; } return n / 200; };
  const calm = rate(false), mean = rate(true); console.log('cross rate', calm, 'attacked', mean); assert.ok(calm > 0.6); assert.ok(mean < calm);
});
test('a punch lands only after its warning, and gets the blame', () => {
  const s = new R.Sim(0); s.act({ type: 'punch', side: 1, by: 'p' }); for (let i = 0; i < 80; i++) s.step(1 / 120, 0, false); assert.equal(s.last, null);
  while (!s.over) s.step(1 / 120, 1, false); assert.equal(s.culprit(), 'p');
});
test('a bot match runs to the end and scores everyone', async () => {
  const h = new Host('T', { lead: 5, after: 5, speed: 60 }); const overs = [];
  await new Promise(done => { h.join('host', 'Me', m => {
    if (m.t === 'turn' && m.id === 'host') setTimeout(() => h.on('host', { t: 'over', over: 'fall', d: 12.7, side: 1, by: 'bot0', time: 20 }), 5);
    if (m.t === 'result') { overs.push(m); setTimeout(() => h.on('host', { t: 'next' })); } if (m.t === 'end') done(); });
    h.on('host', { t: 'bot' }); h.on('host', { t: 'bot' }); h.on('host', { t: 'start' }); });
  assert.equal(overs.length, 6); assert.ok(overs.some(o => o.by === h.players.get('bot0').name)); h.close();
});
test('attacks cost energy', () => {
  const h = new Host('T'); let n = 0; h.join('host', 'A', m => m.t === 'act' && n++); h.join('b', 'B', () => {}); h.start(); h.walker = 'b'; h.open = 0;
  for (let i = 0; i < 20; i++) h.on('host', { t: 'act', type: 'punch', side: 1 }); assert.equal(n, 1); h.close();
});

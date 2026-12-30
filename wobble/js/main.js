// Screens, controls and the link between players.
import { LEN, LIMIT, WARN, MAXE, COST, KO, clamp, Sim, regen } from './rules.js';
import { LOOKS } from './hero.js';
import { Stage } from './stage.js';
import * as snd from './sound.js';
const $ = s => document.querySelector(s), panel = $('#panel'), hud = $('#hud'), big = $('#big'), haze = $('#haze'), gl = $('#gl');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids.flat().filter(k => k != null && k !== false)); return n; };
const btn = (text, onclick, cls = '', props = {}) => el('button', { type: 'button', textContent: text, className: cls, onclick: e => { snd.wake(); onclick(e); }, ...props });
const show = (cls, ...kids) => { panel.className = cls; panel.replaceChildren(...kids.flat().filter(Boolean)); panel.scrollTop = 0; };
const mem = { get(k) { try { return localStorage.getItem('wobble-' + k) || ''; } catch { return ''; } }, set(k, v) { try { localStorage.setItem('wobble-' + k, v); } catch {} } };
const say = t => { if (big.textContent !== t) big.textContent = t; };

let stage, link = null, attempt = null, me = null, boss = false, solo = false, code = '', lobby = null, seated = false, run = null;

// ---------- balance controls: tilt, drag, or keys ----------
const tilt = { ok: false, now: 0, zero: 0 }, touch = { on: false, x0: 0, x: 0 }, keys = new Set();
function onTilt(e) {
  if (e.beta == null || e.gamma == null) return; const b = e.beta * Math.PI / 180, g = e.gamma * Math.PI / 180, x = Math.cos(b) * Math.sin(g), y = -Math.sin(b), turn = screen.orientation?.angle ?? window.orientation ?? 0; // gravity along the screen's own left-right axis
  tilt.now = Math.asin(clamp(turn === 90 ? -y : turn === 270 || turn === -90 ? y : turn === 180 ? -x : x, -1, 1)); tilt.ok = true;
}
async function askTilt() { // iPhones only allow this from a tap
  if (mem.get('steer') === 'drag') return; try { const D = window.DeviceOrientationEvent; if (!D) return; if (D.requestPermission && await D.requestPermission() !== 'granted') return; removeEventListener('deviceorientation', onTilt); addEventListener('deviceorientation', onTilt); } catch {}
}
const useTilt = () => tilt.ok && mem.get('steer') !== 'drag';
gl.addEventListener('pointerdown', e => { snd.wake(); if (!run) return; gl.setPointerCapture(e.pointerId); Object.assign(touch, { on: true, id: e.pointerId, x0: e.clientX, x: e.clientX }); });
gl.addEventListener('pointermove', e => { if (touch.on && e.pointerId === touch.id) touch.x = e.clientX; });
for (const t of ['pointerup', 'pointercancel']) gl.addEventListener(t, e => { if (e.pointerId === touch.id) touch.on = false; });
addEventListener('contextmenu', e => e.target === gl && e.preventDefault());
const kn = e => e.key.length === 1 ? e.key.toLowerCase() : e.key;
addEventListener('keydown', e => { if (run && ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'a', 'd', 'w', ' '].includes(kn(e))) { keys.add(kn(e)); e.preventDefault(); } }); addEventListener('keyup', e => keys.delete(kn(e))); addEventListener('blur', () => { keys.clear(); touch.on = false; });
function control() {
  const k = (keys.has('ArrowRight') || keys.has('d') ? 1 : 0) - (keys.has('ArrowLeft') || keys.has('a') ? 1 : 0), go = touch.on || keys.has('ArrowUp') || keys.has('w') || keys.has(' ');
  return [k || (useTilt() ? clamp((tilt.now - tilt.zero) / .42, -1, 1) : touch.on ? clamp((touch.x - touch.x0) / 85, -1, 1) : 0), go];
}

// ---------- menus ----------
function home(err = '') {
  link?.close(); link = null; attempt = null; me = null; run = null; boss = solo = seated = false; lobby = null; hud.replaceChildren(); say(''); haze.className = ''; stage.menu([{ id: 0, look: 0 }, { id: 1, look: 1 }, { id: 2, look: 2 }]);
  const name = el('input', { id: 'name', maxLength: 12, value: mem.get('name'), placeholder: 'Your name', ariaLabel: 'Your name', autocomplete: 'nickname' }), inv = Net.available && /^#[A-Z]{4}$/i.test(location.hash) ? location.hash.slice(1).toUpperCase() : '';
  const ci = el('input', { id: 'code', maxLength: 4, placeholder: 'Room code', ariaLabel: 'Room code', autocapitalize: 'characters', autocomplete: 'off', value: inv }), note = el('p', { className: 'err', role: 'status', textContent: err });
  const who = () => { const v = name.value.trim(); if (!v) { note.textContent = 'Type your name first.'; name.focus(); return ''; } mem.set('name', v); askTilt(); return v; };
  const join = () => { const n = who(), c = ci.value.trim().toUpperCase(); if (!n) return; if (c.length !== 4) { note.textContent = 'Room codes are 4 letters.'; return; } joinRoom(c, n); }; ci.onkeydown = e => e.key === 'Enter' && join();
  show('', el('h1', { textContent: 'Wobble' }), el('p', { textContent: 'Cross the rope. Your friends will help you fall.' }), name, note,
    Net.available && (inv ? btn('Join room ' + inv, join) : btn('Create a room', () => { const n = who(); if (n) createRoom(n); })), Net.available && !inv && el('div', { className: 'row' }, ci, btn('Join', join, 'alt')),
    el('div', { className: 'row' }, btn('Play with bots', () => { mem.set('name', name.value.trim()); askTilt(); practise(name.value.trim() || 'You'); }, 'alt'), btn('How to play', () => { mem.set('name', name.value.trim()); rules(); }, 'alt')), el('a', { className: 'back', href: '../', textContent: 'All games' }));
}
function rules() {
  const label = () => mem.get('steer') === 'drag' ? 'Steering: drag' : 'Steering: tilt', s = btn(label(), () => { mem.set('steer', mem.get('steer') === 'drag' ? '' : 'drag'); s.textContent = label(); }, 'alt');
  show('', el('h2', { textContent: 'How to play' }), el('p', { textContent: 'On your turn: hold the screen to walk, and tilt your phone to stay upright. Let go to stop and steady yourself. No tilt? Slide your thumb left or right instead.' }), el('p', { textContent: 'On everyone else’s turn: spend energy to knock them off. Every attack gives a short warning, and some warnings are fake.' }), el('p', { textContent: 'If a pigeon lands on your pole, lean away from it to scare it off.' }), el('p', { textContent: `Score 1 point per metre, and a bonus for crossing. Knock someone off for ${KO}.` }), s, btn('Got it', () => home()));
}
const local = host => ({ send: m => queueMicrotask(() => host.on('host', m)), close() {} }), toMe = m => { const c = structuredClone(m); setTimeout(() => link && on(c)); };
function practise(name) { boss = solo = true; const h = new Host('SOLO'); link = { ...local(h), close: () => { h.clearTimers(); h.phase = 'closed'; } }; h.join('host', name, toMe); for (let i = 0; i < 3; i++) h.on('host', { t: 'bot' }); h.on('host', { t: 'start' }); }
const busy = t => { show('', el('h2', { textContent: t }), btn('Cancel', () => home(), 'alt')); return attempt = {}; };
async function createRoom(name) { const mine = busy('Opening the roof…'); try { const r = await Net.open(c => { code = c; return new Host(c); }); if (attempt !== mine) return r.close(); boss = true; solo = false; link = { ...local(r.host), close: r.close }; r.host.join('host', name, toMe); } catch { if (attempt === mine) home('Couldn’t open a room. Check your connection and try again.'); } }
async function joinRoom(c, name) { const mine = busy('Climbing up to ' + c + '…'), early = []; boss = solo = false; code = c; try { const l = await Net.join(c, name, m => link ? on(m) : early.push(m), () => link && home('The connection to the host was lost.')); if (attempt !== mine) return l.close(); link = l; early.forEach(on); } catch { if (attempt === mine) home('Couldn’t reach room ' + c + '. Check the code, and that the host still has the game open.'); } }

function on(m) { if (m && Object.hasOwn(H, m.t)) H[m.t](m); }
const H = {
  hi(m) { me = m.id; }, no(m) { home(m.why); }, lobby(m) { lobby = m; if (!m.playing) drawLobby(); else if (!seated) { seated = true; show('', el('h2', { textContent: 'A game is on' }), el('p', { textContent: 'You’ll join in at the next turn.' })); } },
  turn, st(m) { if (view && !view.mine) { view.buf.push([performance.now(), m.s]); if (view.buf.length > 40) view.buf.shift(); } }, act, energy(m) { if (view) view.e = m.e; }, over, result,
  end(m) { view = run = null; hud.replaceChildren(); say(''); haze.className = ''; stage.menu(m.players.slice().sort((a, b) => b.score - a.score).slice(0, 5)); const r = m.players.slice().sort((a, b) => b.score - a.score), best = r.filter(p => p.score === r[0].score); snd.play.win();
    show('', el('h2', { textContent: best.length > 1 ? 'It’s a tie' : best[0].id === me ? 'You win' : best[0].name + ' wins' }), board(r), boss ? el('div', { className: 'row' }, btn('Play again', () => link.send({ t: 'start' })), !solo && btn('Lobby', () => link.send({ t: 'lobby' }), 'alt'), solo && btn('Quit', () => home(), 'alt')) : el('p', { className: 'soft', textContent: 'Waiting for the host.' })); }
};
const dot = p => el('i', { style: `background:${LOOKS[p.look % 8].ui}` });
const board = ps => el('ul', {}, ps.map(p => el('li', {}, dot(p), el('span', { textContent: p.name + (p.id === me ? ' (you)' : '') }), el('small', { textContent: `best ${p.best} m` }), el('b', { className: 'num', textContent: p.score }))));
function drawLobby() {
  seated = false; view = run = null; hud.replaceChildren(); say(''); stage.menu([...lobby.players.filter(p => p.id === me), ...lobby.players.filter(p => p.id !== me)]);
  const url = location.origin + location.pathname + location.search + '#' + lobby.code, share = btn('Invite friends', async () => { try { if (navigator.share) return await navigator.share({ title: 'Wobble', text: 'Come knock me off a rope. Room ' + lobby.code, url }); } catch (e) { if (e.name === 'AbortError') return; } try { await navigator.clipboard.writeText(url); share.textContent = 'Link copied'; } catch { share.textContent = 'Code: ' + lobby.code; } }, lobby.players.length < 2 ? '' : 'alt'), n = lobby.players.length;
  show('', el('h2', { className: 'code', textContent: lobby.code }), el('ul', {}, lobby.players.map(p => el('li', {}, dot(p), el('span', { textContent: p.name + (p.id === me ? ' (you)' : p.bot ? ' (bot)' : '') }), boss && p.id !== me && btn('Remove', () => link.send({ t: 'kick', id: p.id }))))),
    el('div', { className: 'row' }, share, boss && btn('Add a bot', () => link.send({ t: 'bot' }), 'alt', { disabled: n > 7 })), boss ? btn(n < 2 ? 'Need 2 players' : 'Start', () => link.send({ t: 'start' }), '', { disabled: n < 2 }) : el('p', { className: 'soft', textContent: 'Waiting for the host to start.' }), btn('Leave', () => home(), 'alt'));
}

// ---------- a turn ----------
let view = null;
const ACTS = [['punch', 1, 'Punch →', 'from the left'], ['punch', -1, '← Punch', 'from the right'], ['fake', 0, 'Fake', 'warning only'], ['pigeon', 0, 'Pigeon', 'drags the pole'], ['shake', 0, 'Shake', 'rattles the rope'], ['cloud', 0, 'Cloud', 'hides the view']];
function turn(m) {
  seated = true; const mine = m.id === me; view = { mine, name: m.name, buf: [], e: 4, n: m.players.length - 1, t0: performance.now(), live: false, clouds: 0, s: null }; run = null; haze.className = ''; stage.turn(m.players, m.id); navigator.wakeLock?.request('screen').catch(() => {});
  const mt = btn('Sound', () => mt.textContent = snd.mute() ? 'Muted' : 'Sound');
  hud.replaceChildren(...[el('div', { className: 'top' }, el('div', { className: 'num' }, el('span', { id: 'dist', textContent: '0' }), el('small', { textContent: ` / ${LEN} m` })), el('div', { className: 'row' }, mt, btn('Leave', () => home()))), el('div', { className: 'prog' }, el('i', { id: 'prog' })), mine && el('div', { className: 'lean' }, el('i', { id: 'lean' })), el('div', { id: 'feed' })].filter(Boolean));
  if (mine) { run = { sim: new Sim(), acc: 0, sent: 0 }; touch.on = false; keys.clear(); show('game', el('p', { id: 'tip', style: 'text-align:center;font-size:24px', textContent: useTilt() ? 'Hold your phone comfortably. Hold the screen to walk, tilt to balance.' : 'Hold the screen to walk, slide left and right to balance.' })); }
  else { view.bs = ACTS.map(([type, side, a, b]) => { const x = el('button', { type: 'button', disabled: true }, a, el('small', { textContent: b })); x.dataset.cost = COST[type]; x.onpointerdown = e => { e.preventDefault(); hit(type, side); }; x.onclick = e => { if (e.detail === 0) hit(type, side); }; return x; }); show('game', el('div', { className: 'energy' }, el('i', { id: 'en' })), el('div', { className: 'acts' }, view.bs)); }
}
function hit(type, side) { snd.wake(); if (!view?.live || view.e < COST[type]) return; view.e -= COST[type]; navigator.vibrate?.(15); link.send({ t: 'act', type, side: side || (Math.random() < .5 ? -1 : 1) }); }
function feed(t) { const f = $('#feed'); if (!f) return; f.textContent = t; clearTimeout(feed.t); feed.t = setTimeout(() => f.textContent = '', 1700); }
function act(m) {
  if (!view) return; run?.sim.act(m); stage.act(m); snd.play.warn();
  const names = { punch: 'swings a punch', fake: view.mine ? 'swings a punch' : 'throws a fake', pigeon: 'sends a pigeon', shake: 'shakes the rope', cloud: 'sends a cloud' }; feed(`${m.by === me ? 'You' : m.name} ${m.by === me ? names[m.type].replace(/^(\w+?)s /, '$1 ') : names[m.type]}`);
  const v = view; setTimeout(() => { if (view !== v || v.done) return; if (m.type === 'pigeon') snd.play.coo(); if (m.type === 'cloud' && v.mine) { v.clouds++; haze.className = 'on'; setTimeout(() => { if (view === v && --v.clouds === 0) haze.className = ''; }, 1900); } if (v.mine) navigator.vibrate?.(m.type === 'punch' ? 90 : 25); }, WARN * 1000);
}
function over(m) {
  if (!view || view.done) return; view.done = true; run = null; haze.className = ''; if (m.over === 'left') { say('Walked off'); return; }
  panel.replaceChildren(); $('.lean')?.remove(); if (!view.mine) { Object.assign(stage.st, { d: Math.min(LEN, Math.max(stage.st.d, m.d)) }); stage.over(m.over, m.side); sting(m.over); }
  say(m.over === 'finish' ? 'Crossed it!' : m.over === 'time' ? 'Out of time' : m.by ? `${m.by} got ${view.mine ? 'you' : 'them'}` : 'Lost balance'); const v = view; setTimeout(() => view === v && say(''), 2600);
}
function sting(o) { if (o === 'finish') snd.play.win(); else { snd.play.fall(); setTimeout(snd.play.pop, 2750); } }
function result(m) { say(''); haze.className = ''; hud.replaceChildren(); run = null; const p = m.players.slice().sort((a, b) => b.score - a.score);
  show('', el('h2', { textContent: m.over === 'left' ? `${m.name} left` : `${m.name}: ${m.d} m` }), m.over !== 'left' && el('p', { textContent: `+${m.pts} for ${m.name}` + (m.by ? `, +${KO} for ${m.by}` : '') }), board(p), boss ? btn(m.last ? 'Final scores' : 'Next walker', () => link.send({ t: 'next' })) : el('p', { className: 'soft', textContent: 'Waiting for the host.' })); }

// ---------- every frame ----------
function mix(now) { // friends watch about 0.15 s behind, smoothed between updates
  const b = view.buf; if (!b.length) return null; const t = now - 150; let i = b.length - 1; while (i > 0 && b[i][0] > t) i--; const [ta, a] = b[i], n = b[i + 1]; if (!n) return a; const k = clamp((t - ta) / Math.max(1, n[0] - ta), 0, 1); return a.map((x, j) => j === 4 ? x : x + (n[1][j] - x) * k);
}
const set = (s, a) => Object.assign(s, { d: a[0], a: a[1], ctl: a[2], v: a[3], pigeon: a[4], shake: a[5] });
let last = 0, count = 0;
function loop(now) {
  requestAnimationFrame(loop); const real = Math.min(.1, (now - last) / 1000 || .016); last = now; let dt = real;
  if (view && !view.done) {
    const t = (now - view.t0) / 1000, lead = 4.2, c = Math.ceil(lead - t);
    if (t < lead) { const s = t < 1.3 ? (view.mine ? 'Your walk' : view.name) : String(Math.min(3, c)); if (big.textContent !== s) { say(s); if (t >= 1.3) snd.play.tick(); } if (run && t < 2.5) tilt.zero = tilt.now; else if (run && useTilt()) tilt.zero += (clamp(tilt.now, tilt.zero - .1, tilt.zero + .1) - tilt.zero) * real; }
    else if (!view.go) { view.go = true; say('Go'); snd.play.go(); setTimeout(() => big.textContent === 'Go' && say(''), 700); }
    if (run && t >= lead) {
      const s = run.sim, [ct, go] = control(); run.acc += real; while (run.acc >= 1 / 120 && !s.over) { s.step(1 / 120, ct, go); run.acc -= 1 / 120; }
      set(stage.st, s.snap()); stage.st.scare = s.queue.length ? .6 : 0; $('#lean').style.transform = `translateX(${clamp(s.a / LIMIT, -1, 1) * Math.min(115, innerWidth * .29)}px)`; if (s.d > 1.5) $('#tip')?.remove();
      if (now - run.sent > 66) { run.sent = now; link?.send({ t: 'st', s: s.snap() }); }
      if (s.over) { const m = { t: 'over', over: s.over, d: s.d, side: Math.sign(s.a) || 1, by: s.culprit(), time: s.t }; stage.over(s.over, m.side); sting(s.over); run = null; link?.send(m); }
    } else if (!view.mine) { const a = mix(now); if (a) set(stage.st, a); view.live = t > lead + 3; if (view.live) view.e = Math.min(MAXE, view.e + real * regen(view.n)); $('#en').style.transform = `scaleX(${view.e / MAXE})`; for (const b of view.bs) { const off = !view.live || view.e < +b.dataset.cost; if (b.disabled !== off) b.disabled = off; } }
    const d = $('#dist'); if (d) { const v = String(Math.floor(stage.st.d)); if (d.textContent !== v) d.textContent = v; $('#prog').style.transform = `scaleX(${stage.st.d / LEN})`; }
  }
  if (stage.mode === 'fall' && stage.fallT < .75) dt = real * .3;
  snd.gust(stage.mode === 'fall' ? clamp(1 - Math.max(0, stage.fallT - 2.6), .1, 1) : stage.mode === 'walk' ? .12 + Math.abs(stage.st.a) * .4 : 0); stage.frame(dt, real);
}
addEventListener('hashchange', () => { if (!link) home(); }); addEventListener('pagehide', () => link?.close()); addEventListener('pageshow', e => { if (e.persisted) home(); });
document.fonts.load('italic 800 20px BC').catch(() => {}).then(() => setTimeout(() => {
  try { stage = new Stage(gl); stage.onhit = fake => { if (!fake) snd.play.punch(); }; window.wobble = stage; home(); requestAnimationFrame(loop); } catch (e) { console.error(e); $('#load').textContent = 'This phone or browser can’t show the 3D scene. Try the latest Chrome or Safari.'; }
}, 30));

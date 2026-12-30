// The camera, lights, effects, and everything that happens on the rope.
import * as T from '../vendor/three/three.bundle.min.js';
import { Hero, LOOKS } from './hero.js';
import { buildCity, Rope, SUN } from './city.js';
import { sculpt, ball, egg, cap, join, ring } from './sdf.js';
import { LEN, clamp } from './rules.js';
const v3 = (x = 0, y = 0, z = 0) => new T.Vector3(x, y, z), lerp = T.MathUtils.lerp, ease = x => x * x * (3 - 2 * x);

const Grade = { uniforms: { tDiffuse: { value: null }, t: { value: 0 }, rush: { value: 0 }, fear: { value: 0 }, asp: { value: 1 } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}',
  fragmentShader: `varying vec2 u;uniform sampler2D tDiffuse;uniform float t,rush,fear,asp;float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}
  void main(){vec2 c=u-.5;float r=dot(c*vec2(min(asp*1.3,1.),1.),c*vec2(min(asp*1.3,1.),1.));vec2 k=c*(.0014+.006*fear+.01*rush)*r*4.;vec3 o=vec3(texture2D(tDiffuse,u-k).r,texture2D(tDiffuse,u).g,texture2D(tDiffuse,u+k).b);
  if(rush>.01){for(int i=1;i<8;i++)o+=texture2D(tDiffuse,u-c*float(i)*.018*rush).rgb;o/=8.;}
  float l=dot(o,vec3(.299,.587,.114));o=mix(vec3(l),o,1.1-fear*.25);o=mix(o*vec3(.94,.98,1.08),o*vec3(1.05,1.,.93),smoothstep(.1,.75,l));o=mix(o,o*o*(3.-2.*o),.32);
  o*=1.-r*(.75+fear*1.3);o+=(h(u*913.+fract(t)*7.)-.5)*.022;gl_FragColor=vec4(o,1.);}` };

function drone() { // a flying boxing glove on a spring
  const g = new T.Group(), M = o => new T.MeshPhysicalMaterial(o), sh = M({ color: '#f0ece4', roughness: .3, clearcoat: 1 }), dk = M({ color: '#1c1f25', roughness: .4, metalness: .5 }), lea = M({ color: '#d3202a', roughness: .32, clearcoat: .7, clearcoatRoughness: .25 });
  const add = (geo, m, p = g) => { const e = new T.Mesh(geo, m); e.castShadow = true; p.add(e); return e; };
  add(sculpt(join(.08, egg(0, 0, 0, .27, .13, .2), ...[[1, 1], [1, -1], [-1, 1], [-1, -1]].map(([a, b]) => cap([.1 * a, .02, .08 * b], [.36 * a, .07, .33 * b], .035, .024))), [-.44, -.18, -.42], [.44, .2, .42], .02), sh);
  const rot = []; for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const m = add(new T.CylinderGeometry(.045, .045, .08, 14), dk); m.position.set(.37 * a, .1, .34 * b); const d = add(new T.CylinderGeometry(.21, .21, .006, 26), new T.MeshBasicMaterial({ color: '#dfe6ee', transparent: true, opacity: .2, depthWrite: false })); d.castShadow = false; d.position.set(.37 * a, .15, .34 * b); const bl = add(new T.BoxGeometry(.4, .008, .03), dk); bl.position.copy(d.position); rot.push(bl); }
  const eye = add(new T.SphereGeometry(.07, 18, 12), new T.MeshBasicMaterial({ color: new T.Color(8, 1.2, .3) })); eye.position.set(-.23, .01, 0); eye.scale.set(.5, 1, 1);
  const arm = new T.Group(); arm.position.set(-.16, -.12, 0); g.add(arm); const pts = []; for (let i = 0; i <= 90; i++) { const a = i / 90 * Math.PI * 14; pts.push(v3(-i / 90, Math.cos(a) * .055, Math.sin(a) * .055)); }
  const spring = add(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 150, .011, 6), M({ color: '#cfd5dc', roughness: .2, metalness: 1 }), arm);
  const glove = add(sculpt(join(.03, egg(-.13, .01, 0, .16, .145, .135), egg(-.03, -.03, 0, .11, .11, .115), cap([-.06, .05, .11], [-.17, .06, .13], .045, .04), cap([.05, 0, 0], [.13, 0, 0], .075, .085), ring(0, 0, 0, .001, .001)), [-.34, -.2, -.2], [.26, .22, .22], .013), lea, arm);
  g.userData = { rot, spring, glove }; return g;
}
function pigeon() {
  const g = new T.Group(), body = join(.05, egg(0, .1, 0, .085, .08, .14), egg(0, .2, .1, .048, .055, .052), cap([0, .12, .08], [0, .19, .1], .05, .042), cap([0, .1, -.1], [0, .08, -.25], .045, .022)), geo = sculpt(body, [-.13, -.01, -.32], [.13, .29, .19], .011);
  const p = geo.attributes.position, col = [], c = new T.Color(); for (let i = 0; i < p.count; i++) { const y = p.getY(i), z = p.getZ(i); c.set(y > .155 && z > .02 ? '#4a5568' : z < -.17 ? '#3b4048' : '#9aa3ad'); if (y > .125 && y < .17 && z > .03) c.set('#3f8a72'); col.push(c.r, c.g, c.b); } geo.setAttribute('color', new T.Float32BufferAttribute(col, 3));
  const M = o => new T.MeshPhysicalMaterial(o), add = (q, m) => { const e = new T.Mesh(q, m); e.castShadow = true; g.add(e); return e; }; add(geo, M({ vertexColors: true, roughness: .5, sheen: 1, sheenColor: '#7fd8c0', iridescence: .5 }));
  const bk = add(new T.ConeGeometry(.014, .05, 8), M({ color: '#d99a4e' })); bk.position.set(0, .195, .165); bk.rotation.x = 1.7; for (const x of [1, -1]) { const e = add(new T.SphereGeometry(.013, 10, 8), M({ color: '#ff7a22', emissive: '#ff5500', emissiveIntensity: .5, roughness: .1 })); e.position.set(.041 * x, .215, .115); const l = add(new T.CylinderGeometry(.007, .007, .05, 6), M({ color: '#e0605a' })); l.position.set(.03 * x, .015, 0); }
  const wg = sculpt(egg(.16, 0, -.03, .17, .018, .09), [-.03, -.04, -.14], [.35, .04, .08], .014), wings = [1, -1].map(x => { const h = new T.Group(); h.position.set(.055 * x, .14, .02); h.scale.x = x; const e = new T.Mesh(wg, M({ color: '#7e8894', roughness: .7 })); e.castShadow = true; h.add(e); g.add(h); return h; }); g.userData.wings = wings; return g;
}

export class Stage {
  constructor(canvas) {
    this.canvas = canvas; const r = this.r = new T.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
    r.shadowMap.enabled = true; r.shadowMap.type = T.PCFShadowMap; r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .82;
    this.mobile = matchMedia('(pointer:coarse)').matches; this.scale = 1; this.maxPR = Math.min(devicePixelRatio || 1, this.mobile ? 1.6 : 1.75); this.slow = 0; this.avg = 16;
    this.scene = new T.Scene(); this.cam = new T.PerspectiveCamera(62, 1, .1, 2600); this.city = buildCity(this.scene); this.rope = new Rope(); this.scene.add(this.rope.mesh);
    const sun = this.sun = new T.DirectionalLight('#ffae72', 6); sun.castShadow = true; sun.shadow.mapSize.setScalar(this.mobile ? 1536 : 2048); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 60 }); sun.shadow.bias = -.0004; sun.shadow.normalBias = .02; this.scene.add(sun, sun.target);
    this.fill = new T.DirectionalLight('#b9c4ff', 1.5); this.fill.position.set(3, 4, -6); this.scene.add(this.fill);
    this.bake();
    this.hero = null; this.crowd = []; this.heroes = new Map(); this.fx = []; this.st = { d: 0, a: 0, ctl: 0, v: 0, pigeon: 0, shake: 0, scare: 0 }; this.mode = 'menu'; this.kick = 0; this.t = 0; this.camP = v3(3, 2, -3); this.camL = v3(0, 1, 4); this.roll = 0;
    this.drones = [0, 1, 2].map(() => { const d = drone(); d.visible = false; this.scene.add(d); return d; }); this.bird = pigeon(); this.bird.visible = false; this.scene.add(this.bird); this.particles();
    this.post(); this.size(); addEventListener('resize', () => this.size());
  }
  bake() { // photograph the city once so glass, puddles, metal and eyes reflect it
    const pm = new T.PMREMGenerator(this.r), sc = new T.Scene(), s = this.city.sky; sc.add(s); const rt0 = pm.fromScene(sc, 0, 1, 2000); this.scene.environment = rt0.texture; this.scene.add(s);
    const cube = new T.WebGLCubeRenderTarget(256, { type: T.HalfFloatType, generateMipmaps: true, minFilter: T.LinearMipmapLinearFilter }), cc = new T.CubeCamera(1, 2500, cube); cc.position.set(0, 2.5, LEN / 2); this.scene.add(cc); this.city.update(0, 0, cc.position); this.r.shadowMap.autoUpdate = false; cc.update(this.r, this.scene); this.r.shadowMap.autoUpdate = true; this.scene.remove(cc);
    this.scene.environment = pm.fromCubemap(cube.texture).texture; this.scene.environmentIntensity = .8; rt0.dispose(); cube.dispose(); pm.dispose();
  }
  post() {
    const rt = new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: 4 }); this.fxc = new T.EffectComposer(this.r, rt); this.fxc.addPass(new T.RenderPass(this.scene, this.cam)); this.bloom = new T.UnrealBloomPass(new T.Vector2(4, 4),   .26, .55, 1.35); this.fxc.addPass(this.bloom); this.fxc.addPass(new T.OutputPass()); this.grade = new T.ShaderPass(Grade); this.fxc.addPass(this.grade);
  }
  size() { const w = innerWidth, h = innerHeight; this.cam.aspect = w / h; this.cam.fov = w < h ? 64 : 48; this.cam.updateProjectionMatrix(); const pr = this.maxPR * this.scale; this.r.setPixelRatio(pr); this.r.setSize(w, h, false); this.fxc.setPixelRatio(pr); this.fxc.setSize(w, h); this.grade.uniforms.asp.value = w / h; }
  adapt(ms) { // lower the resolution if the phone can't keep up, raise it when there's room
    this.avg += (Math.min(ms, 100) - this.avg) * .04; this.slow += ms; if (this.slow < 1600) return; this.slow = 0; const s = this.avg > 24 ? this.scale * .86 : this.avg < 15 && this.scale < 1 ? this.scale * 1.06 : this.scale, n = clamp(s, .5, 1); if (Math.abs(n - this.scale) > .01) { this.scale = n; this.size(); }
  }
  particles() { const g = new T.PlaneGeometry(1, 1); this.pm = new T.InstancedMesh(g, new T.MeshStandardMaterial({ side: T.DoubleSide, roughness: .8 }), 90); this.pm.frustumCulled = false; this.ps = Array.from({ length: 90 }, () => ({ l: 0 })); this.pi = 0; this.o = new T.Object3D(); for (let i = 0; i < 90; i++) this.pm.setColorAt(i, new T.Color('#fff')); this.scene.add(this.pm); }
  burst(p, n, cols, sp, size, g = 5) { for (let i = 0; i < n; i++) { const k = this.pi++ % 90, q = this.ps[k]; Object.assign(q, { l: 1.6 + Math.random(), p: p.clone(), v: v3((Math.random() - .5) * sp, Math.random() * sp * .7, (Math.random() - .5) * sp), r: Math.random() * 6, s: size * (.6 + Math.random() * .8), g }); this.pm.setColorAt(k, new T.Color(cols[i % cols.length])); } this.pm.instanceColor.needsUpdate = true; }
  cast(players, walkerId) { // reuse characters between turns
    for (const h of this.heroes.values()) h.root.visible = false; this.crowd = []; let i = 0;
    for (const p of players) { let h = this.heroes.get(p.look); if (!h) { h = new Hero(p.look); this.heroes.set(p.look, h); this.scene.add(h.root); } h.root.visible = true; h.chute.visible = false; h.root.rotation.set(0, 0, 0); h.root.scale.setScalar(1);
      if (p.id === walkerId) this.hero = h; else { const k = i++; h.root.position.set((k % 2 ? 1 : -1) * (1.7 + (k >> 1) * .95), -.98, LEN + 1.2 + (k % 3) * .7); h.root.rotation.y = Math.PI + (k % 2 ? .25 : -.25); this.crowd.push(h); } }
  }
  turn(players, id) { this.cast(players, id); this.mode = 'walk'; this.fx = []; this.drones.forEach(d => d.visible = false); this.bird.visible = false; this.fallT = 0; this.rope.load = 1; this.st = { d: 0, a: 0, ctl: 0, v: 0, pigeon: 0, shake: 0, scare: 0 }; this.hero.s.fear = 0; this.cut = true; }
  menu(players) { this.cast(players?.length ? players : [{ id: 0, look: 0 }], players?.[0]?.id ?? 0); this.mode = 'menu'; this.crowd.forEach((h, i) => { h.root.position.set((i % 2 ? 1 : -1) * (.75 + (i >> 1) * .7), i < 2 ? -.03 : -.03, -1.1 - (i >> 1) * .3); h.root.rotation.y = 0; }); this.cut = true; }
  act(m) { if (m.type === 'punch' || m.type === 'fake') { const d = this.drones.find(d => !d.visible) || this.drones[0]; d.visible = true; this.fx = this.fx.filter(f => f.d !== d); this.fx.push({ k: 'glove', d, side: m.side, fake: m.type === 'fake', t: 0 }); } if (m.type === 'pigeon') { this.bird.visible = true; this.fx = this.fx.filter(f => f.k !== 'bird'); this.fx.push({ k: 'bird', side: m.side, t: 0 }); } }
  over(kind, side) {
    if (this.mode !== 'walk') return; const h = this.hero; this.drones.forEach(d => { if (!this.fx.some(f => f.d === d && f.t > .7)) d.visible = false; });
    if (kind === 'fall' || kind === 'time') { this.mode = 'fall'; this.fallT = 0; this.fs = side || 1; const z = this.st.d; this.fp = v3(0, this.rope.y(z, this.t), z); this.fv = v3(-this.fs * 2.3, 1.2, .5); this.fr = v3(0, 0, this.st.a); this.poleDrop = this.dropPole(); }
    else if (kind === 'finish') { this.mode = 'win'; this.winT = 0; this.burst(v3(0, 2.6, LEN + 1), 80, LOOKS.map(l => l.ui), 6, .075, 3); }
  }
  dropPole() { const p = this.hero.pole, c = p.clone(); p.getWorldPosition(c.position); p.getWorldQuaternion(c.quaternion); if (this.pd) this.scene.remove(this.pd.c); this.scene.add(c); return this.pd = { c, v: v3(this.fs * .8, 1.6, 1), w: v3(.4, .8, -this.fs * 2.4), t: 0 }; }
  frame(dt, real) {
    const t = this.t += dt, S = this.st, C = this.cam, tight = innerWidth < innerHeight; let P = v3(), L = v3(), sp = 6, roll = 0, rush = 0, fear = 0;
    this.kick *= Math.exp(-dt * 7); this.rope.shake += ((S.shake > 0 ? 1 : 0) - this.rope.shake) * Math.min(1, dt * 5); const h = this.hero;
    if (this.mode === 'walk' || this.mode === 'win') {
      let z = S.d, y = this.rope.y(z, t); this.rope.d = z; if (this.mode === 'win') { this.winT += dt; z = LEN + Math.min(1.5, this.winT * 1.2); y = lerp(y, 0, Math.min(1, this.winT * 2)); }
      h.root.position.set(this.rope.x(Math.min(z, LEN), t), y, z); h.root.rotation.set(0, 0, S.a);
      if (this.mode === 'win' && this.winT > 1.1) { h.cheer(t, 1); h.root.rotation.set(0, Math.min(Math.PI, (this.winT - 1.1) * 6), 0); } else h.walk({ ...S, v: this.mode === 'win' ? 1.2 : S.v, d: z }, t, dt);
      fear = h.s.fear * .8; const D = tight ? 5 : 4.3, g = Math.sin(t * .5) * .12;
      P.set(.5 + g - S.a * .5, y + 2.15 + this.kick * .1, z - D); L.set(-S.a * .4, y + .82, z + 3.2); roll = -S.a * .22 + Math.sin(t * 60) * this.kick * .05;
      if (this.mode === 'win' && this.winT > .9) { const k = ease(Math.min(1, (this.winT - .9) / 1.2)); P.lerp(v3(1.6, 1.5, z - 3.6), k); L.lerp(v3(0, 1.05, z), k); }
    } else if (this.mode === 'fall') { // slow motion as they tip, then the long drop, then the parachute
      this.fallT += real; const f = this.fallT, open = clamp((f - 2.7) / .5, 0, 1); this.rope.load *= Math.exp(-dt * 3); this.rope.shake = Math.max(this.rope.shake, Math.exp(-f * 1.5) * .8);
      this.fv.y -= 9.8 * dt; if (open) this.fv.y = lerp(this.fv.y, -3, Math.min(1, dt * 5)); this.fv.y = Math.max(this.fv.y, -24); this.fv.x *= Math.exp(-dt * .3); this.fp.addScaledVector(this.fv, dt);
      this.fr.z += this.fs * dt * (2.3 * (1 - open)); this.fr.x += dt * 1.1 * (1 - open); if (open) { this.fr.x *= Math.exp(-dt * 5); this.fr.z = lerp(this.fr.z, Math.round(this.fr.z / 6.2832) * 6.2832, Math.min(1, dt * 5)); }
      h.root.position.copy(this.fp); h.root.rotation.set(this.fr.x, 0, this.fr.z); h.tumble(t, Math.min(1, f * 1.6)); h.chute.visible = open > 0; h.chute.scale.set(open, lerp(1.6, .62, open), open); h.chute.position.y = 2.5;
      const a = f * .35, k = ease(clamp(f / .7, 0, 1)); P.set(this.fp.x * k + this.fs * (1.7 + a), Math.max(this.fp.y, this.fp.y * .97) + 2.3 + k * .9 + open * 1.6, this.fp.z - lerp(4.6, 3.1 + open * 2.4, k)); L.copy(this.fp).y += .75 + open * .9; sp = 9; rush = clamp(-this.fv.y / 24, 0, 1) * (1 - open) * .8; fear = .35 * (1 - open);
      const p = this.pd; p.t += dt; p.v.y -= 9.8 * dt; p.c.position.addScaledVector(p.v, dt); p.c.rotation.x += p.w.x * dt; p.c.rotation.y += p.w.y * dt; p.c.rotation.z += p.w.z * dt;
    } else if (this.mode === 'menu') { S.d = 0; h.root.position.set(0, -.03, -.55); h.root.rotation.set(0, 0, 0); h.walk({ d: .1, a: Math.sin(t * 1.3) * .06, ctl: Math.sin(t * 1.3 + 1) * .25, v: 0 }, t, dt); this.rope.d = 1; const a = t * .07; P.set(Math.sin(a) * 1.5 + 1.3, 1.75, 3.6); if (tight) P.set(Math.sin(a) * .8 + 1.2, 1.3, 3.9); L.set(innerWidth < 900 ? -.05 : .9, tight ? -.3 : .9, -.6); this.crowd.forEach(c => c.cheer(t, .25)); }
    if (this.mode !== 'menu') this.crowd.forEach(c => c.cheer(t, this.mode === 'fall' || this.mode === 'win' ? 1 : .3 + .3 * Math.max(0, Math.sin(t * .4 + c.seed))));
    this.actions(dt, t); this.rope.update(t);
    for (let i = 0; i < 90; i++) { const q = this.ps[i], o = this.o; if (q.l > 0) { q.l -= dt; q.v.y -= q.g * dt; q.v.multiplyScalar(Math.exp(-dt * 1.4)); q.p.addScaledVector(q.v, dt); q.r += dt * 5; o.position.copy(q.p); o.rotation.set(q.r, q.r * .7, q.r * .4); o.scale.set(q.s, q.s * 1.6, q.s); } else o.scale.setScalar(0); o.updateMatrix(); this.pm.setMatrixAt(i, o.matrix); } this.pm.instanceMatrix.needsUpdate = true;
    const k = this.cut ? 1 : 1 - Math.exp(-real * sp); this.cut = false; this.camP.lerp(P, k); this.camL.lerp(L, k); this.roll = lerp(this.roll, roll, Math.min(1, real * 8)); C.position.copy(this.camP); C.lookAt(this.camL); C.rotateZ(this.roll);
    const f = this.mode === 'menu' ? v3(0, 0, -.5) : h.root.position; this.sun.position.copy(f).addScaledVector(SUN, 25); this.sun.target.position.copy(f); this.city.update(t, dt, C.position);
    const u = this.grade.uniforms; u.t.value = t; u.rush.value = rush; u.fear.value = fear; this.fxc.render(real); this.adapt(real * 1000);
  }
  actions(dt, t) {
    const h = this.hero, S = this.st, base = h.root.position; for (const f of this.fx) { f.t += dt; const q = f.t;
      if (f.k === 'glove') { // side is the way it pushes: +1 sends the walker to the right of the screen (-x)
        const u = f.d.userData, inn = ease(clamp(q / .4, 0, 1)), out = ease(clamp((q - 1.15) / .6, 0, 1)), hit = clamp((q - .68) / .09, 0, 1) * (1 - clamp((q - .86) / .3, 0, 1)) * (f.fake ? .18 : 1), wind = clamp((q - .35) / .3, 0, 1) * (1 - clamp((q - .68) / .05, 0, 1)); f.d.scale.x = 1;
        f.d.rotation.set(Math.sin(t * 9) * .05, f.side > 0 ? 0 : Math.PI, .1 * wind); f.d.position.set(f.side * (lerp(5.5, 1.75, inn) + out * 5), base.y + 1.32 + Math.sin(t * 5) * .05 + out * 2.4 + (1 - inn) * 1.4, base.z + .15);
        const len = .16 - wind * .07 + hit * 1.05; u.spring.scale.x = len; u.glove.position.x = -len; u.rot.forEach((r, i) => r.rotation.y = t * 60 * (i % 2 ? 1 : -1)); if (!f.done && q > .75) { f.done = true; if (!f.fake) { this.kick = 1; this.burst(v3(f.side * .35, base.y + 1.3, base.z + .1), 10, ['#fff', '#ffd23f', '#ff6a3d'], 4, .05, 6); } this.onhit?.(f.fake); } if (q > 1.75) { f.d.visible = false; f.end = true; } }
      if (f.k === 'bird') { const b = this.bird, W = b.userData.wings, end = v3(-f.side * 1.22, .06, 0); h.pole.localToWorld(end); const sit = q > .75 && (S.pigeon === f.side || q < 1.1) && this.mode === 'walk', k = ease(clamp(q / .75, 0, 1)); if (q > 1.1 && !sit && !f.off) { f.off = q; this.burst(b.position, 12, ['#c8d0d8', '#8f99a5', '#fff'], 2.4, .045, 1.2); f.p = b.position.clone(); }
        if (f.off) { const o = q - f.off; b.position.copy(f.p).add(v3(-f.side * o * 3, o * 2.6, o * 2)); if (o > 2) { b.visible = false; f.end = true; } } else b.position.copy(v3(-f.side * 5, base.y + 4, base.z + 5).lerp(end, k)); b.rotation.set(0, f.off ? -f.side : Math.PI + Math.sin(t * 2) * .5, 0); const fl = !sit || f.off; W.forEach((w, i) => { w.rotation.z = (i ? -1 : 1) * (fl ? Math.sin(t * 34) * .9 : 0); w.rotation.y = (i ? -1 : 1) * (fl ? 0 : 1.35); }); if (q > 9) { f.end = true; b.visible = false; } }
    } this.fx = this.fx.filter(f => !f.end);
  }
}

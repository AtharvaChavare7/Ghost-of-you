// The character: sculpted clothes and face, a skeleton, inverse kinematics, and procedural animation.
import * as T from '../vendor/three/three.bundle.min.js';
import { ball, egg, cap, box, ring, join, cut, sculpt } from './sdf.js';
const V = (x, y, z) => new T.Vector3(x, y, z), clamp = T.MathUtils.clamp, lerp = T.MathUtils.lerp;
export const LOOKS = [
  { hood: '#ff5c35', leg: '#26324f', skin: '#c98760', hair: '#2a1a14', shoe: '#f4f1ea', ui: '#ff6a3d' }, { hood: '#1fa6a0', leg: '#3a3431', skin: '#8a5636', hair: '#17110f', shoe: '#ffcf3f', ui: '#23c2ba' },
  { hood: '#f2b632', leg: '#304a3c', skin: '#e3ae8a', hair: '#7b3f1f', shoe: '#e5484d', ui: '#ffc53d' }, { hood: '#e0488b', leg: '#2b2b38', skin: '#b87550', hair: '#1c1420', shoe: '#8fe3ff', ui: '#ff63a5' },
  { hood: '#4a7dff', leg: '#58503f', skin: '#6e4129', hair: '#120d0b', shoe: '#ffffff', ui: '#6b97ff' }, { hood: '#7bb83f', leg: '#2e3550', skin: '#edc3a2', hair: '#c98a3c', shoe: '#333333', ui: '#93d44f' },
  { hood: '#ece7dc', leg: '#7c2f33', skin: '#a56a45', hair: '#241712', shoe: '#ff7a45', ui: '#ffffff' }, { hood: '#8a4bd8', leg: '#23292f', skin: '#d59a75', hair: '#44241a', shoe: '#c8ff5a', ui: '#b07cff' }];
const J = { hips: V(0, .84, 0), spine: V(0, .97, 0), chest: V(0, 1.13, 0), head: V(0, 1.31, .01) };
for (const [s, x] of [['L', 1], ['R', -1]]) Object.assign(J, { ['arm' + s]: V(.165 * x, 1.215, 0), ['fore' + s]: V(.405 * x, 1.215, 0), ['hand' + s]: V(.62 * x, 1.215, 0), ['thigh' + s]: V(.085 * x, .8, 0), ['shin' + s]: V(.09 * x, .445, .01), ['foot' + s]: V(.09 * x, .1, 0) });
const PAR = { spine: 'hips', chest: 'spine', head: 'chest', armL: 'chest', foreL: 'armL', handL: 'foreL', armR: 'chest', foreR: 'armR', handR: 'foreR', thighL: 'hips', shinL: 'thighL', footL: 'shinL', thighR: 'hips', shinR: 'thighR', footR: 'shinR' };
const NAMES = Object.keys(J).sort((a, b) => depth(a) - depth(b)); function depth(n) { let k = 0; while ((n = PAR[n])) k++; return k; }
const UP = .24, FO = .215, TH = .355, SH = .345;

let G = null;
function shapes() { // built once and shared by every character
  const both = f => [f(1), f(-1)];
  const hoodie = cut(.02, join(.07, egg(0, 1.1, 0, .168, .2, .125), egg(0, .93, .005, .165, .13, .128), ...both(s => cap([.13 * s, 1.215, 0], [.4 * s, 1.215, 0], .072, .062)), ...both(s => cap([.4 * s, 1.215, 0], [.585 * s, 1.215, 0], .062, .053))), egg(0, 1.36, .01, .075, .1, .075));
  const top = join(.022, hoodie, ring(0, 1.285, -.012, .092, .036, .28), egg(0, 1.2, -.115, .1, .1, .048), box(0, .985, .118, .1, .055, .02, .018), ring(0, .855, 0, .138, .02), ...both(s => egg(.585 * s, 1.215, 0, .018, .06, .06)));
  const legs = join(.045, egg(0, .83, 0, .142, .1, .115), ...both(s => cap([.082 * s, .78, 0], [.09 * s, .445, .012], .083, .064)), ...both(s => cap([.09 * s, .445, .012], [.09 * s, .15, 0], .062, .054)), ...both(s => ring(.09 * s, .125, 0, .045, .017)));
  const face = cut(.012, join(.03, egg(0, 1.5, 0, .143, .16, .148), egg(0, 1.42, .03, .1, .085, .108), egg(0, 1.375, .06, .045, .03, .04), ball(0, 1.468, .15, .023), egg(0, 1.5, .14, .013, .035, .02), ...both(s => egg(.066 * s, 1.445, .1, .04, .033, .034)), ...both(s => egg(.146 * s, 1.48, -.005, .018, .036, .026)), cap([0, 1.28, -.005], [0, 1.4, -.005], .055)), join(.005, ...both(s => egg(.054 * s, 1.507, .152, .03, .03, .024))));
  const lock = (a, b, r, r2) => cap(a, b, r, r2);
  const hair = cut(.015, join(.028, egg(0, 1.545, -.02, .158, .137, .158), lock([-.1, 1.62, .06], [.03, 1.645, .135], .046, .02), lock([-.03, 1.66, .03], [.105, 1.62, .115], .048, .016), lock([.06, 1.65, -.01], [.15, 1.575, .055], .042, .014), lock([-.11, 1.6, .02], [-.152, 1.54, .07], .035, .013), lock([-.02, 1.67, -.05], [.05, 1.735, -.03], .04, .01), lock([0, 1.42, -.12], [.01, 1.36, -.115], .05, .02)), join(.02, egg(0, 1.46, .1, .128, .125, .13)));
  const fist = join(.014, box(.66, 1.215, 0, .042, .036, .046, .028), ...[-.034, -.0115, .0115, .034].map(z => join(.004, cap([.685, 1.247, z], [.71, 1.215, z], .0135), cap([.71, 1.215, z], [.69, 1.183, z], .0125), cap([.69, 1.183, z], [.66, 1.18, z], .0115))), cap([.645, 1.19, .044], [.69, 1.18, .032], .015, .012), cap([.6, 1.215, 0], [.63, 1.215, 0], .032));
  const upper = join(.025, egg(.09, .066, .055, .05, .042, .1), egg(.09, .1, -.015, .045, .06, .052), egg(.09, .06, .125, .046, .034, .04)), sole = join(.01, box(.09, .022, .045, .052, .02, .118, .018), egg(.09, .03, .15, .05, .024, .035));
  const pack = join(.02, box(0, 1.09, -.185, .105, .14, .055, .04), box(0, 1.04, -.24, .075, .07, .03, .022), box(0, 1.215, -.185, .07, .018, .035, .015)), straps = join(.004, ...both(s => join(.012, cap([.085 * s, 1.27, -.1], [.1 * s, 1.292, .02], .015), cap([.1 * s, 1.292, .02], [.1 * s, 1.21, .108], .015), cap([.1 * s, 1.21, .108], [.1 * s, 1.1, .126], .015), cap([.1 * s, 1.1, .126], [.125 * s, .98, .1], .013), cap([.125 * s, .98, .1], [.15 * s, .97, -.02], .012), cap([.15 * s, .97, -.02], [.11 * s, .97, -.17], .012))));
  G = {
    top: skin(sculpt(top, [-.66, .8, -.2], [.66, 1.36, .19], .0125), ['hips', 'spine', 'chest', 'armL', 'foreL', 'armR', 'foreR']),
    legs: skin(sculpt(legs, [-.19, .07, -.16], [.19, .95, .16], .0125), ['hips', 'thighL', 'shinL', 'thighR', 'shinR']),
    straps: skin(sculpt(straps, [-.18, .92, -.2], [.18, 1.33, .17], .0085), ['spine', 'chest']),
    face: sculpt(face, [-.19, 1.26, -.19], [.19, 1.7, .2], .0085), hair: sculpt(hair, [-.2, 1.31, -.2], [.2, 1.77, .19], .009),
    fist: sculpt(fist, [.55, 1.15, -.075], [.75, 1.28, .075], .0055), upper: sculpt(upper, [.02, 0, -.09], [.16, .19, .2], .008), sole: sculpt(sole, [.02, -.02, -.1], [.16, .07, .21], .0075), pack: sculpt(pack, [-.14, .92, -.29], [.14, 1.27, -.11], .009)
  };
}
function skin(g, bones) {
  const ends = { hips: V(0, .9, 0), spine: J.chest, chest: V(0, 1.25, 0), armL: J.foreL, foreL: J.handL, armR: J.foreR, foreR: J.handR, thighL: J.shinL, shinL: J.footL, thighR: J.shinR, shinR: J.footR };
  const p = g.attributes.position, si = [], sw = [], q = V(0, 0, 0), l = new T.Line3(), c = V(0, 0, 0);
  for (let i = 0; i < p.count; i++) {
    q.fromBufferAttribute(p, i);
    const w = bones.map(b => { l.set(J[b], ends[b]); l.closestPointToPoint(q, true, c); let d = c.distanceTo(q); if (/[LR]$/.test(b) && (b.endsWith('L') ? q.x < 0 : q.x > 0)) d += .3; return [NAMES.indexOf(b), 1 / Math.pow(d + .012, 5)]; }).sort((a, b) => b[1] - a[1]).slice(0, 4);
    while (w.length < 4) w.push([0, 0]); const s = w.reduce((a, b) => a + b[1], 0); for (const [b, k] of w) { si.push(b); sw.push(k / s); }
  }
  g.setAttribute('skinIndex', new T.Uint16BufferAttribute(si, 4)); g.setAttribute('skinWeight', new T.Float32BufferAttribute(sw, 4)); return g;
}
// Cloth and leather detail is computed in the shader from the unposed position, so it never stretches.
function detail(m, glsl, key) {
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRest;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvRest = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vRest;
      float h31(vec3 p){p=fract(p*.1031);p+=dot(p,p.zyx+31.32);return fract((p.x+p.y)*p.z);}
      float n3(vec3 p){vec3 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(mix(h31(i),h31(i+vec3(1,0,0)),f.x),mix(h31(i+vec3(0,1,0)),h31(i+vec3(1,1,0)),f.x),f.y),mix(mix(h31(i+vec3(0,0,1)),h31(i+vec3(1,0,1)),f.x),mix(h31(i+vec3(0,1,1)),h31(i+1.),f.x),f.y),f.z);}
      float bumpH(vec3 p){${glsl}}`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { float h=bumpH(vRest); vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition); vec3 r1=cross(dy,normal),r2=cross(normal,dx); float det=dot(dx,r1); vec3 g=sign(det)*(dFdx(h)*r1+dFdy(h)*r2); normal=normalize(abs(det)*normal-g); }`);
  }; m.customProgramCacheKey = () => key; return m;
}
const KNIT = 'vec3 q=p*420.;float fade=clamp(1.6-length(fwidth(q))*.6,0.,1.);return fade*.0011*(sin(q.x+sin(q.y)*.8)*sin(q.y))+.007*n3(p*vec3(26.,15.,26.))+.0035*n3(p*48.);';
const DENIM = 'vec3 q=p*620.;float fade=clamp(1.6-length(fwidth(q))*.6,0.,1.);return fade*.0007*sin(q.x+q.y+q.z)+.008*n3(p*vec3(20.,30.,20.))+.003*n3(p*70.);';
const SKIN = 'return .00022*n3(p*300.);', HAIR = 'return .006*n3(vec3(p.x*95.,p.y*14.,p.z*60.+p.y*30.));', LEATHER = 'return .0016*n3(p*170.)+.001*n3(p*60.);';

const eyeTex = (() => { let t; return () => { if (t) return t; const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); g.fillStyle = '#f7f3ee'; g.fillRect(0, 0, 256, 256);
  const r = g.createRadialGradient(128, 128, 8, 128, 128, 62); r.addColorStop(0, '#120a06'); r.addColorStop(.3, '#120a06'); r.addColorStop(.38, '#6b3d1c'); r.addColorStop(.85, '#a86a34'); r.addColorStop(1, '#2c170b'); g.fillStyle = r; g.beginPath(); g.arc(128, 128, 62, 0, 7); g.fill();
  g.strokeStyle = 'rgba(255,214,150,.25)'; for (let i = 0; i < 46; i++) { const a = i * .1366; g.beginPath(); g.moveTo(128 + Math.cos(a) * 31, 128 + Math.sin(a) * 31); g.lineTo(128 + Math.cos(a) * 55, 128 + Math.sin(a) * 55); g.stroke(); } t = new T.CanvasTexture(c); t.colorSpace = T.SRGBColorSpace; return t; }; })();

const qa = new T.Quaternion(), qb = new T.Quaternion(), va = V(0, 0, 0), vb = V(0, 0, 0), vc = V(0, 0, 0);
export class Hero {
  constructor(look = 0) {
    if (!G) shapes(); const L = LOOKS[look % LOOKS.length];
    this.root = new T.Group(); this.body = new T.Group(); this.root.add(this.body); this.b = {};
    for (const n of NAMES) { const b = this.b[n] = new T.Bone(); const p = PAR[n]; b.position.copy(J[n]); if (p) { b.position.sub(J[p]); this.b[p].add(b); } else this.body.add(b); }
    this.root.updateMatrixWorld(true); const skel = new T.Skeleton(NAMES.map(n => this.b[n]));
    const M = (o, k, g) => { const m = new T.MeshPhysicalMaterial(o); return g ? detail(m, g, k) : m; };
    const mats = {
      hood: M({ color: L.hood, roughness: .82, sheen: .6, sheenRoughness: .5, sheenColor: new T.Color(L.hood).lerp(new T.Color('#fff'), .4) }, 'knit', KNIT), leg: M({ color: L.leg, roughness: .85, sheen: .35, sheenColor: '#8fa0c8' }, 'denim', DENIM),
      skin: M({ color: L.skin, roughness: .48, sheen: .5, sheenRoughness: .45, sheenColor: '#ff7a4d', clearcoat: .12, clearcoatRoughness: .5 }, 'skin', SKIN), hair: M({ color: L.hair, roughness: .42, sheen: 1, sheenRoughness: .3, sheenColor: new T.Color(L.hair).lerp(new T.Color('#ffb27a'), .35) }, 'hair', HAIR),
      shoe: M({ color: L.shoe, roughness: .42, clearcoat: .35, clearcoatRoughness: .35 }, 'leather', LEATHER), sole: M({ color: '#f1ede4', roughness: .7 }), pack: M({ color: '#30343d', roughness: .66 }, 'denim', DENIM), glove: M({ color: '#22252b', roughness: .55 }, 'leather', LEATHER), dark: M({ color: '#3a0d10', roughness: .5 }), eye: M({ map: eyeTex(), roughness: .25, clearcoat: 1, clearcoatRoughness: .03 }), metal: M({ color: '#d9dde3', roughness: .22, metalness: 1 })
    };
    const put = (g, m, n) => { const e = new T.Mesh(g, m); e.castShadow = e.receiveShadow = true; if (n) { e.position.copy(J[n]).negate(); this.b[n].add(e); } return e; };
    for (const [g, m] of [[G.top, mats.hood], [G.legs, mats.leg], [G.straps, mats.pack]]) { const s = new T.SkinnedMesh(g, m); s.castShadow = s.receiveShadow = true; s.frustumCulled = false; this.body.add(s); s.bind(skel, new T.Matrix4()); }
    put(G.face, mats.skin, 'head'); put(G.hair, mats.hair, 'head'); this.pack = put(G.pack, mats.pack, 'chest');
    for (const [s, x] of [['L', 1], ['R', -1]]) for (const [g, m, n] of [[G.fist, mats.glove, 'hand'], [G.upper, mats.shoe, 'foot'], [G.sole, mats.sole, 'foot']]) { const e = put(g, m, n + s); if (x < 0) { e.scale.x = -1; } }
    const H = this.b.head, at = (o, x, y, z) => { o.position.set(x, y, z).sub(J.head); H.add(o); return o; };
    this.eyes = []; this.lids = []; this.brows = [];
    for (const x of [1, -1]) {
      const e = at(new T.Mesh(new T.SphereGeometry(.0285, 24, 18), mats.eye), .054 * x, 1.507, .121); e.rotation.y = -Math.PI / 2; const holder = new T.Group(); holder.position.copy(e.position); H.add(holder); e.position.set(0, 0, 0); holder.add(e); this.eyes.push(holder);
      const lid = at(new T.Mesh(new T.SphereGeometry(.0312, 20, 10, 0, 7, 0, 1.25), mats.skin), .054 * x, 1.507, .121); this.lids.push(lid);
      const brow = at(new T.Mesh(new T.CapsuleGeometry(.0078, .04, 4, 10), mats.hair), .056 * x, 1.556, .143); brow.rotation.set(.2, x * .35, Math.PI / 2); brow.userData.x = x; this.brows.push(brow);
    }
    this.mouth = at(new T.Mesh(new T.SphereGeometry(.03, 20, 14), mats.dark), 0, 1.415, .139); this.mouth.scale.set(1, .18, .35);
    this.teeth = at(new T.Mesh(new T.BoxGeometry(.034, .009, .008), mats.sole), 0, 1.422, .149);
    for (const x of [1, -1]) { const s = new T.Mesh(new T.CapsuleGeometry(.0045, .09, 3, 6), mats.sole); s.position.set(.034 * x, 1.17, .138).sub(J.chest); s.rotation.x = -.12; this.b.chest.add(s); s.castShadow = true; }
    // carbon balance pole with weighted, glowing ends
    this.pole = new T.Group(); const P = new T.Mesh(new T.CylinderGeometry(.0165, .0165, 2.7, 14), M({ color: '#d8dde4', roughness: .25, metalness: .9, clearcoat: 1 })); P.rotation.z = Math.PI / 2; P.castShadow = true; this.pole.add(P);
    for (const x of [1, -1]) { const e = new T.Mesh(new T.CapsuleGeometry(.034, .13, 6, 14), M({ color: '#111', emissive: L.ui, emissiveIntensity: 2.6, roughness: .3 })); e.rotation.z = Math.PI / 2; e.position.x = 1.36 * x; this.pole.add(e); const g = new T.Mesh(new T.CylinderGeometry(.021, .021, .16, 12), mats.glove); g.rotation.z = Math.PI / 2; g.position.x = .3 * x; this.pole.add(g); }
    this.body.add(this.pole);
    const cg = new T.SphereGeometry(1.5, 32, 12, 0, Math.PI * 2, 0, 1.25).toNonIndexed(), cc = [], a1 = new T.Color(L.hood), a2 = new T.Color('#fff3e4'), cp = cg.attributes.position; // striped panels
    for (let i = 0; i < cp.count; i += 3) { const x = (cp.getX(i) + cp.getX(i + 1) + cp.getX(i + 2)), z = (cp.getZ(i) + cp.getZ(i + 1) + cp.getZ(i + 2)), c = Math.floor((Math.atan2(z, x) + Math.PI) / Math.PI * 4) % 2 ? a1 : a2; for (let k = 0; k < 3; k++) cc.push(c.r, c.g, c.b); }
    cg.setAttribute('color', new T.Float32BufferAttribute(cc, 3)); this.chute = new T.Mesh(cg, new T.MeshPhysicalMaterial({ vertexColors: true, side: T.DoubleSide, roughness: .7, sheen: 1 })); const cl = []; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; cl.push(V(Math.cos(a) * 1.42, .47, Math.sin(a) * 1.42), V(Math.sign(Math.cos(a) || 1) * .1, -2, -.05)); } this.chute.add(new T.LineSegments(new T.BufferGeometry().setFromPoints(cl), new T.LineBasicMaterial({ color: '#e9e2d6' }))); this.chute.visible = false; this.root.add(this.chute);
    this.s = { bend: 0, twist: 0, fear: 0, blink: 2, pole: 0, look: 0 }; this.seed = Math.random() * 9;
  }
  aim(n, rest, dir) { // point a bone along dir, given in body space
    const b = this.b[n]; qa.identity(); let p = b.parent; const chain = []; while (p && p !== this.body) { chain.push(p); p = p.parent; } for (let i = chain.length; i--;) qa.multiply(chain[i].quaternion);
    va.copy(dir).applyQuaternion(qa.invert()).normalize(); b.quaternion.setFromUnitVectors(rest, va);
  }
  at(n, out) { // joint position in body space
    out.set(0, 0, 0); let b = this.b[n]; while (b && b !== this.body) { out.applyQuaternion(b.quaternion).add(b.position); b = b.parent; } return out;
  }
  reach(a, b, rest, target, l1, l2, hint) { // two-bone inverse kinematics
    const o = this.at(a, vb), d = vc.copy(target).sub(o), L = clamp(d.length(), .08, (l1 + l2) * .998); d.normalize();
    const c = (l1 * l1 + L * L - l2 * l2) / (2 * l1 * L), s = Math.sqrt(Math.max(0, 1 - c * c)), h = hint.clone().addScaledVector(d, -hint.dot(d)).normalize();
    const e = d.clone().multiplyScalar(c * l1).addScaledVector(h, s * l1), f = d.clone().multiplyScalar(L).sub(e); this.aim(a, rest, e); this.aim(b, rest, f);
  }
  face(t, fear, gx = 0, gy = 0) {
    const s = this.s; s.blink -= .016; const shut = s.blink < 0 ? Math.sin(clamp(-s.blink / .15, 0, 1) * Math.PI) : 0; if (s.blink < -.15) s.blink = 1.5 + Math.random() * 3;
    this.eyes.forEach(e => e.rotation.set(gy, gx, 0)); this.lids.forEach(l => l.rotation.x = lerp(-.95 - fear * .3, 1.0, shut));
    this.brows.forEach(b => { b.position.y = 1.556 + fear * .017 - J.head.y; b.rotation.z = Math.PI / 2 + b.userData.x * (-.12 + fear * .42); });
    this.mouth.scale.set(1 - fear * .25, .2 + fear * .85, .35); this.mouth.position.y = 1.415 - fear * .008 - J.head.y; this.teeth.position.y = 1.422 + fear * .014 - J.head.y;
  }
  walk(st, t, dt) { // st: { d, a, ctl, v, pigeon }
    const s = this.s, k = Math.min(1, dt * 9), B = this.b; const danger = clamp(Math.abs(st.a) / .62, 0, 1);
    s.bend += (-st.a * .75 - st.ctl * .16 - s.bend) * k; s.pole += (-st.ctl * .5 - st.a * .45 - s.pole) * k; s.fear += (Math.max(danger, st.scare || 0) - s.fear) * k;
    const step = st.d / .92, ph = step - Math.floor(step), tremble = Math.sin(t * 23) * .02 * s.fear; this.body.quaternion.identity(); this.body.position.set(0, 0, 0);
    const lift = .012 * Math.sin(step * Math.PI * 4) * Math.min(1, st.v);
    B.hips.position.set(Math.sin(step * Math.PI * 2) * .018 + st.a * .05, .775 - s.fear * .07 + lift, -.01); B.hips.rotation.set(.1 + s.fear * .1, Math.sin(step * Math.PI * 2) * .09, s.bend * .25 + tremble);
    B.spine.rotation.set(.06 + Math.sin(t * 2.1) * .012, 0, s.bend * .42); B.chest.rotation.set(-.02, -Math.sin(step * Math.PI * 2) * .07, s.bend * .4);
    B.head.rotation.set(.1 - s.fear * .16, Math.sin(t * .7 + this.seed) * .08, s.bend * -.05 - st.a * .5);
    this.pole.position.set(0, .985 + s.fear * .05, .3); this.pole.rotation.set(0, 0, s.pole + tremble); this.pole.visible = true;
    for (const [S, x] of [['L', 1], ['R', -1]]) {
      const rest = V(x, 0, 0), g = V(.3 * x, 0, 0).applyEuler(this.pole.rotation).add(this.pole.position); g.z -= .035; g.y -= .0;
      this.reach('arm' + S, 'fore' + S, rest, g, UP, FO + .055, V(x * .75, -1, -.35)); B['hand' + S].quaternion.identity();
      let u = (ph + (x > 0 ? 0 : .5)) % 1, z, y = 0, xo = 0; // half the cycle planted on the rope, half swinging forward
      if (u < .5) z = lerp(.24, -.22, u * 2); else { const w = (u - .5) * 2, e = w * w * (3 - 2 * w); z = lerp(-.22, .24, e); y = Math.sin(w * Math.PI) * .085; xo = Math.sin(w * Math.PI) * .11 * x; }
      this.reach('thigh' + S, 'shin' + S, V(0, -1, 0), V(xo, .1 + y, z - .02), TH, SH, V(x * .3, .05, 1)); this.aim('foot' + S, V(0, 0, 1), V(x * .3, -y * 2.2, 1));
    }
    this.face(t, s.fear, Math.sin(t * .9) * .12, .1 * (1 - s.fear));
  }
  cheer(t, e = 1) { // spectators and winners
    const B = this.b, h = Math.max(0, Math.sin(t * 7 + this.seed)) * e, w = Math.sin(t * 3.3 + this.seed); this.pole.visible = false; this.body.position.set(0, h * .13, 0);
    B.hips.position.set(w * .02, .8 - (1 - h) * .05 * e, 0); B.hips.rotation.set(0, w * .12, 0); B.spine.rotation.set(-.05, 0, w * .06); B.chest.rotation.set(-.04, w * .1, w * .05); B.head.rotation.set(-.05, w * .15, -w * .08);
    for (const [S, x] of [['L', 1], ['R', -1]]) { const up = e > .5; this.reach('arm' + S, 'fore' + S, V(x, 0, 0), up ? V(x * (.27 + .08 * w * x), 1.62 + .1 * Math.sin(t * 9 + this.seed + x), .1) : V(x * .24, .84, .08), UP, FO, V(x, -.4, -.2)); B['hand' + S].quaternion.identity(); this.reach('thigh' + S, 'shin' + S, V(0, -1, 0), V(x * .11, .1 - h * .02, 0), TH, SH, V(x * .2, 0, 1)); this.aim('foot' + S, V(0, 0, 1), V(x * .25, -h * .5, 1)); }
    this.face(t, .35 * h * e, 0, 0);
  }
  tumble(t, k) { // limbs flail against the air; k eases from pose to full panic
    const B = this.b, S = this.seed, f = (a, b) => Math.sin(t * a + b + S); this.pole.visible = false;
    B.hips.position.set(0, .8, 0); B.hips.rotation.set(.2 * k, 0, 0); B.spine.rotation.set(.25 * f(5, 0) * k, .2 * f(6, 1) * k, .2 * f(4, 2) * k); B.chest.rotation.set(.15 * f(7, 3) * k, .2 * f(5, 1) * k, 0); B.head.rotation.set(-.35 * k, .4 * f(5, 2) * k, 0);
    for (const [s, x] of [['L', 1], ['R', -1]]) { const p = x > 0 ? 0 : 2.4; this.reach('arm' + s, 'fore' + s, V(x, 0, 0), V(x * (.42 + .08 * f(11, p)), 1.3 + .3 * f(12, p), .1 + .25 * f(12, p + 1.6)), UP, FO, V(x, -.3, -.6)); B['hand' + s].quaternion.identity(); this.reach('thigh' + s, 'shin' + s, V(0, -1, 0), V(x * .2, .3 + .13 * f(9, p + 1), .24 * f(9, p)), TH, SH, V(x * .4, 0, 1)); this.aim('foot' + s, V(0, 0, 1), V(0, -.5 + .3 * f(9, p), 1)); }
    this.face(t, k, 0, .1);
  }
}

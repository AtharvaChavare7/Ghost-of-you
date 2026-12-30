// Sculpting with signed distance fields: blend smooth shapes, then skin them with a mesh (surface nets).
import * as T from '../vendor/three/three.bundle.min.js';
const { hypot, max, min, abs, sqrt } = Math;
export const ball = (x, y, z, r) => p => hypot(p[0] - x, p[1] - y, p[2] - z) - r;
export const egg = (x, y, z, a, b, c) => p => { const u = (p[0] - x) / a, v = (p[1] - y) / b, w = (p[2] - z) / c, k = hypot(u, v, w), g = hypot(u / a, v / b, w / c); return g ? k * (k - 1) / g : -min(a, b, c); };
export const cap = (a, b, r, r2 = r) => p => { // tapered capsule
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2], px = p[0] - a[0], py = p[1] - a[1], pz = p[2] - a[2];
  const h = max(0, min(1, (px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz))); return hypot(px - bx * h, py - by * h, pz - bz * h) - (r + (r2 - r) * h); };
export const box = (x, y, z, a, b, c, r) => p => { const u = abs(p[0] - x) - a + r, v = abs(p[1] - y) - b + r, w = abs(p[2] - z) - c + r; return hypot(max(u, 0), max(v, 0), max(w, 0)) + min(max(u, v, w), 0) - r; };
export const ring = (x, y, z, R, r, tilt = 0) => p => { const c = Math.cos(tilt), s = Math.sin(tilt), a = p[0] - x, b = (p[1] - y) * c - (p[2] - z) * s, d = (p[1] - y) * s + (p[2] - z) * c; return hypot(hypot(a, d) - R, b) - r; };
export const join = (k, ...f) => p => { let d = f[0](p); for (let i = 1; i < f.length; i++) { const e = f[i](p), h = max(k - abs(d - e), 0) / k; d = min(d, e) - h * h * k * 0.25; } return d; };
export const cut = (k, a, b) => p => { const d = a(p), e = -b(p), h = max(k - abs(d - e), 0) / k; return max(d, e) + h * h * k * 0.25; };

export function sculpt(f, lo, hi, s) {
  const n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / s) + 1), [X, Y, Z] = n, val = new Float32Array(X * Y * Z), id = (x, y, z) => x + X * (y + Y * z);
  for (let z = 0; z < Z; z++) for (let y = 0; y < Y; y++) for (let x = 0; x < X; x++) val[id(x, y, z)] = f([lo[0] + x * s, lo[1] + y * s, lo[2] + z * s]);
  const vid = new Int32Array(X * Y * Z).fill(-1), pos = [], idx = [];
  const C = [[0,0,0],[1,0,0],[0,1,0],[1,1,0],[0,0,1],[1,0,1],[0,1,1],[1,1,1]], E = [[0,1],[2,3],[4,5],[6,7],[0,2],[1,3],[4,6],[5,7],[0,4],[1,5],[2,6],[3,7]];
  for (let z = 0; z < Z - 1; z++) for (let y = 0; y < Y - 1; y++) for (let x = 0; x < X - 1; x++) {
    const v = C.map(c => val[id(x + c[0], y + c[1], z + c[2])]); let m = 0; for (const q of v) if (q < 0) m++; if (!m || m === 8) continue;
    let a = 0, b = 0, c = 0, k = 0;
    for (const [i, j] of E) if ((v[i] < 0) !== (v[j] < 0)) { const t = v[i] / (v[i] - v[j]); a += C[i][0] + (C[j][0] - C[i][0]) * t; b += C[i][1] + (C[j][1] - C[i][1]) * t; c += C[i][2] + (C[j][2] - C[i][2]) * t; k++; }
    vid[id(x, y, z)] = pos.length / 3; pos.push(lo[0] + (x + a / k) * s, lo[1] + (y + b / k) * s, lo[2] + (z + c / k) * s);
  }
  const quad = (a, b, c, d, flip) => flip ? idx.push(a, c, b, a, d, c) : idx.push(a, b, c, a, c, d);
  for (let z = 1; z < Z - 1; z++) for (let y = 1; y < Y - 1; y++) for (let x = 1; x < X - 1; x++) {
    const i = val[id(x, y, z)] < 0, V = (a, b, c) => vid[id(x - a, y - b, z - c)];
    if (i !== val[id(x + 1, y, z)] < 0) quad(V(0,1,1), V(0,0,1), V(0,0,0), V(0,1,0), !i);
    if (i !== val[id(x, y + 1, z)] < 0) quad(V(1,0,1), V(1,0,0), V(0,0,0), V(0,0,1), !i);
    if (i !== val[id(x, y, z + 1)] < 0) quad(V(1,1,0), V(0,1,0), V(0,0,0), V(1,0,0), !i);
  }
  const nor = [], e = s * 0.4;
  for (let i = 0; i < pos.length; i += 3) { const p = [pos[i], pos[i + 1], pos[i + 2]], g = [0, 1, 2].map(k => { const a = p.slice(), b = p.slice(); a[k] += e; b[k] -= e; return f(a) - f(b); }), l = sqrt(g[0] ** 2 + g[1] ** 2 + g[2] ** 2) || 1; nor.push(g[0] / l, g[1] / l, g[2] / l); }
  const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setIndex(idx); return geo;
}

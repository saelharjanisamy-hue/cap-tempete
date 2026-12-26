// Nature et mobilier d'extérieur : rochers et falaises déformés par bruit, essences d'arbres, plantes du sol, poteaux, grue du quai.
import * as T from "./lib/three.module.js";
import { height, HALF, rounds, details, rng } from "./carte.js";
import { Amas, paint } from "./materiau.js";

const UP = new T.Vector3(0, 1, 0);
/* ---------- Bruit ---------- */
const h3 = (x, y, z) => { const v = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return v - Math.floor(v); };
function bruit(x, y, z) { const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z), f = x - i, g = y - j, h = z - k, u = f * f * (3 - 2 * f), v = g * g * (3 - 2 * g), w = h * h * (3 - 2 * h), L = (a, b, t) => a + (b - a) * t;
  return L(L(L(h3(i, j, k), h3(i + 1, j, k), u), L(h3(i, j + 1, k), h3(i + 1, j + 1, k), u), v), L(L(h3(i, j, k + 1), h3(i + 1, j, k + 1), u), L(h3(i, j + 1, k + 1), h3(i + 1, j + 1, k + 1), u), v), w); }
const fbm = (x, y, z) => bruit(x, y, z) * .55 + bruit(x * 2.1 + 7, y * 2.1, z * 2.1) * .3 + bruit(x * 4.3, y * 4.3 + 3, z * 4.3) * .15;

/* ---------- Rochers ---------- */
// Six formes : 0 bloc rond, 1 dalle, 2 éclat anguleux, 3 pan de falaise, 4 ressaut de falaise, 5 pierre dressée.
const ROCS = [
  { d: 3, e: [1.1, .8, 1], amp: .34, f: 1.5, lisse: 1, mousse: 1, c: [0x8d867c, 0x6f6a64] },
  { d: 3, e: [1.25, .42, 1.05], amp: .28, f: 1.9, lisse: 1, mousse: 1, c: [0x8a8478, 0x77726a] },
  { d: 2, e: [1, .9, .85], amp: .5, f: 1.2, mousse: .6, c: [0x7d7a76, 0x5f5c5a] },
  { d: 2, e: [1.05, 1.5, .9], amp: .55, f: 1.1, strate: 1, c: [0x857d74, 0x5e5852] },
  { d: 3, e: [1.2, 1.15, 1], amp: .5, f: 1.3, strate: 1, marche: 1, c: [0x7c766f, 0x595552] },
  { d: 2, e: [.62, 2.3, .5], amp: .3, f: 1.6, mousse: .5, c: [0x77736e, 0x5a5855] },
];
function roc(t) {
  const R = ROCS[t], g = new T.IcosahedronGeometry(1, R.d), P = g.attributes.position, v = new T.Vector3(), o = t * 13.7;
  const pos = (d, out) => { let s = 1 + R.amp * (fbm(d.x * R.f + o, d.y * R.f, d.z * R.f + o) - .5) * 2; s -= .16 * Math.abs(Math.sin(d.x * 2.6 + d.y * 1.7 + o)); out.copy(d).multiplyScalar(s);
    if (R.marche) out.y = Math.round(out.y * 3.2) / 3.2 * .6 + out.y * .4; out.x *= R.e[0]; out.y *= R.e[1]; out.z *= R.e[2]; const b = -.3 * R.e[1]; if (out.y < b) out.y = b + (out.y - b) * .15; if (t === 5) { out.x += out.y * .08; } return out; };
  const a = new T.Vector3(), b = new T.Vector3(), c = new T.Vector3(), t1 = new T.Vector3(), t2 = new T.Vector3(), N = [], cols = [], k = new T.Color(), k2 = new T.Color();
  for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i).normalize(); pos(v, a); P.setXYZ(i, a.x, a.y, a.z);
    if (R.lisse) { t1.set(v.y, -v.x, 0); if (t1.lengthSq() < .01) t1.set(0, v.z, -v.y); t1.normalize(); t2.crossVectors(v, t1); pos(b.copy(v).addScaledVector(t1, .06).normalize(), b); pos(c.copy(v).addScaledVector(t2, .06).normalize(), c); b.sub(a); c.sub(a); t1.crossVectors(b, c).normalize(); if (t1.dot(v) < 0) t1.negate(); N.push(t1.x, t1.y, t1.z); } }
  if (R.lisse) g.setAttribute("normal", new T.Float32BufferAttribute(N, 3)); else g.computeVertexNormals();
  const Nn = g.attributes.normal; for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i), z = P.getZ(i), n = fbm(x * 2.3 + o, y * 2.3, z * 2.3), ny = Nn.getY(i);
    k.set(R.c[0]).lerp(k2.set(R.c[1]), n * 1.3 - .15); if (R.strate) k.multiplyScalar(.82 + .3 * bruit(o, y * 5.5 + n * 1.5, 0)); k.lerp(k2.set(0xa39a86), Math.max(0, bruit(x * 6, y * 6, z * 6 + o) - .72) * 2.2); // lichen clair
    if (R.mousse && ny > .55) k.lerp(k2.set(0x5a7340), Math.min(1, (ny - .55) * 3.2) * R.mousse * (.4 + .6 * n)); k.multiplyScalar(.6 + .42 * Math.min(1, Math.max(0, (y + .3 * R.e[1]) / (.9 * R.e[1])))); cols.push(k.r, k.g, k.b); }
  g.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); g.setAttribute("mat", new T.Float32BufferAttribute(new Float32Array(P.count).fill(1), 1)); g.deleteAttribute("uv"); return g;
}
// Instances regroupées par zone de 100 m, pour le masquage par distance.
function semer(scene, out, geo, mat, list, mk, opt = {}) {
  const zones = new Map(); for (const o of list) { const x = o.x ?? o[0], z = o.z ?? o[1], k = Math.floor((x + HALF) / 100) + 9 * Math.floor((z + HALF) / 100); zones.has(k) || zones.set(k, []); zones.get(k).push(o); }
  for (const L of zones.values()) { const m = new T.InstancedMesh(geo, mat, L.length), c = new T.Color(); L.forEach((o, i) => { m.setMatrixAt(i, mk(o, i)); if (opt.teinte) m.setColorAt(i, opt.teinte(o, i, c)); });
    m.castShadow = !!opt.ombre; m.receiveShadow = true; m.computeBoundingSphere(); m.userData.c = m.boundingSphere.center.clone(); m.userData.feuilles = !opt.petit; m.userData.petit = !!opt.petit; m.userData.sansOmbre = !opt.ombre; m.userData.garde = !!opt.garde; scene.add(m); out.push(m); }
}
const q = new T.Quaternion(), e = new T.Euler(), Mx = (x, y, z, ry, sx, sy = sx, sz = sx, rx = 0, rz = 0) => new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(rx, ry, rz, "YXZ")), new T.Vector3(sx, sy, sz));
export function rochers(scene, out) {
  const L = rounds.filter((o) => o.kind === "rocher"), r = rng(77);
  for (let t = 0; t < 6; t++) semer(scene, out, roc(t), paint, L.filter((o) => (o.t || 0) === t), (o) => { const s = o.r * (t === 5 ? 1.25 : t > 2 ? 1.18 : 1.12); return Mx(o.x, height(o.x, o.z) + (t === 5 ? .25 * s : .12 * s), o.z, o.a, s, s * (t === 5 ? 1 : .9 + r() * .25), s, t === 5 ? 0 : (r() - .5) * .3, t === 5 ? (r() - .5) * .16 : (r() - .5) * .3); }, { ombre: 1, teinte: (o, i, c) => c.setScalar(.86 + r() * .28) });
  const petit = new T.IcosahedronGeometry(1, 1), P = petit.attributes.position, cols = []; for (let i = 0; i < P.count; i++) { const s = .75 + .5 * h3(P.getX(i) * 3, P.getY(i) * 3, P.getZ(i) * 3); P.setXYZ(i, P.getX(i) * s, Math.max(-.25, P.getY(i) * s * .7), P.getZ(i) * s); const k = .5 + .3 * h3(i, 1, 2); cols.push(k * 1.02, k, k * .95); }
  petit.computeVertexNormals(); petit.setAttribute("color", new T.Float32BufferAttribute(cols, 3)); petit.setAttribute("mat", new T.Float32BufferAttribute(new Float32Array(P.count).fill(1), 1)); petit.deleteAttribute("uv");
  semer(scene, out, petit, paint, details.cailloux, (o) => Mx(o[0], height(o[0], o[1]) + o[2] * .1, o[1], o[3], o[2], o[2] * (.6 + r() * .5), o[2] * (.7 + r() * .6)), { petit: 1, teinte: (o, i, c) => c.setScalar(.8 + r() * .35) });
}

/* ---------- Arbres : bouleau, arbre mort, grand chêne ---------- */
const cyl = (A, r0, r1, L, c, m, n = 6, ao) => A.add(new T.CylinderGeometry(r1, r0, L, n, 2, true).translate(0, L / 2, 0), c, m, 0, ao);
const brn = (x, y, z, rz, ry) => new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, rz, "YXZ")), new T.Vector3(1, 1, 1));
export function essences(touffes, r) {
  // bouleau : fût clair marqué de noir, houppier léger
  const bou = new Amas(); bou.add(new T.CylinderGeometry(.06, .15, 6.6, 7, 12, true).translate(0, 3.2, 0), 0xd8d3c6, null, 0, (x, y, z) => (h3(Math.round(y * 2.4), Math.round(Math.atan2(x, z) * 1.2), 3) > .7 ? .3 : 1));
  for (const [y, rz, ry, L] of [[3.4, .9, .4, 1.5], [4.2, -.8, 2.2, 1.4], [5, .7, 4, 1.2], [5.6, -.6, 5.3, 1]]) cyl(bou, .045, .02, L, 0xb9b4a6, brn(0, y, 0, rz, ry), 5);
  const bouF = touffes([[0, 5.4, 0, 1.15, 14, 0x86a04a], [.75, 4.5, .3, .85, 9, 0x7a9744], [-.7, 4.9, -.4, .9, 9, 0x94a850], [.1, 6.6, -.1, .8, 8, 0x8fa84e], [-.2, 3.8, .7, .7, 6, 0x7f9a46]], r, .5);
  // arbre mort : branches nues
  const mort = new Amas(), G = 0x6e665d; cyl(mort, .3, .12, 5.2, G, null, 7); cyl(mort, .5, .3, .5, G, brn(0, -.1, 0, 0, 0), 7);
  for (const [y, rz, ry, L, r0] of [[2.6, 1, .3, 2.2, .1], [3.3, -.9, 2.4, 2.6, .1], [4.1, .7, 4.2, 2, .08], [4.8, -.5, 1.2, 1.8, .07], [5.1, .3, 5.2, 1.6, .07]]) { const m = brn(0, y, 0, rz, ry); cyl(mort, r0, .03, L, G, m, 5); cyl(mort, .04, .015, L * .5, G, m.clone().multiply(brn(0, L * .55, 0, .8, 1)), 4); }
  // grand chêne : fût large, empattement, charpentières, large houppier
  const che = new Amas(), B = 0x5d4a38; cyl(che, .62, .36, 3.9, B, null, 10); cyl(che, .95, .6, .7, B, brn(0, -.12, 0, 0, 0), 10); for (let i = 0; i < 5; i++) cyl(che, .2, .05, 1.3, B, brn(Math.cos(i * 1.26) * .45, .5, Math.sin(i * 1.26) * .45, 1.95, -i * 1.26 + Math.PI), 5);
  for (const [y, rz, ry, L] of [[3, .85, .2, 3], [3.3, -.9, 1.9, 3], [3.5, .8, 3.6, 2.8], [3.2, -.75, 5.1, 2.8], [3.7, .15, 0, 2.6]]) cyl(che, .2, .08, L, B, brn(0, y, 0, rz, ry), 6);
  const D = [0x47703a, 0x3d6634, 0x557c3e, 0x4a7438];
  const cheF = touffes([[0, 6.1, 0, 2.5, 30, D[0]], [2.3, 5.3, .6, 1.9, 18, D[1]], [-2.2, 5.5, -.8, 2, 18, D[2]], [.3, 5.4, 2.3, 1.8, 16, D[3]], [-.4, 5.6, -2.3, 1.8, 16, D[1]], [0, 7.9, 0, 2, 18, D[2]], [1.5, 7.1, -1.4, 1.5, 12, D[0]], [-1.5, 7, 1.3, 1.5, 12, D[3]]], r, .6);
  return { bou: bou.geometry(), bouF, mort: mort.geometry(), che: che.geometry(), cheF };
}

/* ---------- Plantes du sol ---------- */
function rubans() { const p = [], n = [], c = [], k = new T.Color(), k2 = new T.Color(), A = new T.Vector3(), B = new T.Vector3(), S = new T.Vector3();
  return { // ruban le long de points, de largeur variable, coloré de c0 (pied) à c1 (pointe)
    ruban(pts, larg, c0, c1) { for (let i = 0; i < pts.length - 1; i++) { A.set(...pts[i]); B.set(...pts[i + 1]); S.subVectors(B, A).cross(UP).normalize(); if (!S.lengthSq()) S.set(1, 0, 0); const w0 = larg(i / (pts.length - 1)), w1 = larg((i + 1) / (pts.length - 1)), t0 = i / (pts.length - 1), t1 = (i + 1) / (pts.length - 1), V = [[A, -w0, t0], [A, w0, t0], [B, w1, t1], [A, -w0, t0], [B, w1, t1], [B, -w1, t1]];
        for (const [P, w, t] of V) { p.push(P.x + S.x * w, P.y, P.z + S.z * w); n.push(0, 1, 0); k.set(c0).lerp(k2.set(c1), t); c.push(k.r, k.g, k.b); } } },
    boule(x, y, z, R, col) { const g = new T.OctahedronGeometry(R, 1), P = g.attributes.position; k.set(col); for (let i = 0; i < P.count; i++) { p.push(P.getX(i) + x, P.getY(i) * .8 + y, P.getZ(i) + z); n.push(0, 1, 0); const f = .75 + .35 * (P.getY(i) / R * .5 + .5); c.push(k.r * f, k.g * f, k.b * f); } },
    geo() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); return g; } }; }
function plantesGeo(r) {
  const fou = rubans(); for (let f = 0; f < 9; f++) { const a = f * .7 + r() * .3, L = .75 + r() * .35, pts = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push([Math.cos(a) * t * L, Math.sin(t * 2.3) * .5 * L + .03, Math.sin(a) * t * L]); } fou.ruban(pts, (t) => .17 * Math.sin(Math.PI * (t * .88 + .1)), 0x3c6630, 0x6c9444); }
  const hau = rubans(); for (let f = 0; f < 16; f++) { const a = r() * 6.283, d = r() * .3, L = .7 + r() * .55, co = r() * .35, pts = []; for (let i = 0; i <= 3; i++) { const t = i / 3; pts.push([Math.cos(a) * (d + t * t * co), t * L, Math.sin(a) * (d + t * t * co)]); } hau.ruban(pts, (t) => .035 * (1 - t) + .006, 0x5f7a38, f % 3 ? 0xa8a85c : 0xc2b574); }
  const ros = rubans(); for (let f = 0; f < 10; f++) { const a = r() * 6.283, d = r() * .45, L = 1.5 + r() * .8, x = Math.cos(a) * d, z = Math.sin(a) * d, lx = (r() - .5) * .3; ros.ruban([[x, 0, z], [x + lx * .4, L * .6, z], [x + lx, L, z]], () => .022, 0x66783a, 0x9a9a52); if (f % 2) { ros.ruban([[x + lx, L - .02, z - .035], [x + lx, L + .28, z - .035]], () => .035, 0x4f3828, 0x5e4530); ros.ruban([[x + lx - .035, L - .02, z], [x + lx - .035, L + .28, z + .001]], () => .035, 0x4f3828, 0x5e4530); } else ros.ruban([[x, .1, z], [x + lx + .3, L * .7, z + .2]], (t) => .03 * (1 - t), 0x66783a, 0x8f9a4e); }
  const fle = [[0xe6e1cf, 0xd9b53a], [0xd3a93a, 0x8a6a2a], [0x8d74b3, 0xd8d0e6], [0xb9566f, 0xe6c9a8]].map(([c1, c2]) => { const F = rubans(); for (let f = 0; f < 6; f++) { const a = r() * 6.283, d = r() * .32, L = .28 + r() * .3, x = Math.cos(a) * d, z = Math.sin(a) * d; F.ruban([[x, 0, z], [x + .02, L, z]], () => .012, 0x4f7034, 0x6a8a40); F.ruban([[x, .02, z], [x + Math.cos(a) * .14, .16, z + Math.sin(a) * .14]], (t) => .04 * (1 - t) + .005, 0x4f7034, 0x62863c); F.boule(x + .02, L + .03, z, .055, c1); F.boule(x + .02, L + .07, z, .025, c2); } return F.geo(); });
  return { fou: fou.geo(), hau: hau.geo(), ros: ros.geo(), fle };
}
export function sousBois(scene, out, palme, r) {
  const G = plantesGeo(r), vert = (o, i, c) => c.setHSL(.24 + r() * .06, .3, .78 + r() * .2), Y = (o) => height(o[0], o[1]);
  semer(scene, out, G.fou, palme, details.fougeres, (o) => Mx(o[0], Y(o) - .03, o[1], o[3], o[2]), { petit: 1, teinte: vert });
  semer(scene, out, G.hau, palme, details.hautes, (o) => Mx(o[0], Y(o) - .03, o[1], o[3], o[2]), { petit: 1, teinte: (o, i, c) => c.setHSL(.17 + r() * .08, .25, .8 + r() * .18) });
  semer(scene, out, G.ros, palme, details.roseaux, (o) => Mx(o[0], Math.max(Y(o), -.25) - .05, o[1], o[3], o[2]), { petit: 1, teinte: vert, garde: 1 });
  for (let k = 0; k < 4; k++) semer(scene, out, G.fle[k], palme, details.fleurs.filter((o) => o[3] === k), (o, i) => Mx(o[0], Y(o) - .02, o[1], i * 1.7, o[2]), { petit: 1 });
  // troncs couchés et souches
  const ec = 0x54443a, bois = 0xb39a72, tr = new Amas(); tr.add(new T.CylinderGeometry(.27, .32, 3.4, 9, 3, true).rotateZ(Math.PI / 2), ec, new T.Matrix4().makeTranslation(0, .26, 0), 3, (x, y) => .6 + .5 * Math.max(0, y / .5));
  for (const s of [-1, 1]) { tr.add(new T.CircleGeometry(s > 0 ? .27 : .32, 9).rotateY(s * Math.PI / 2), bois, new T.Matrix4().makeTranslation(s * 1.7, .26, 0), 3); tr.add(new T.CircleGeometry(.12, 7).rotateY(s * Math.PI / 2), 0x8a7250, new T.Matrix4().makeTranslation(s * 1.705, .26, 0), 3); }
  cyl(tr, .09, .05, .7, ec, brn(.5, .4, 0, .5, 1.2), 5); cyl(tr, .08, .04, .5, ec, brn(-.7, .4, .1, -.7, -1), 5);
  for (const [x, z, s] of [[-.6, .05, .34], [.4, -.08, .28], [1.1, .06, .22]]) tr.add(new T.SphereGeometry(1, 7, 4), 0x56733c, new T.Matrix4().makeScale(s * 1.5, .09, s).setPosition(x, .55, z), 0);
  semer(scene, out, tr.geometry(), paint, details.troncs, (o) => Mx(o[0], Y(o) - .06, o[1], o[3], o[2]), { petit: 1, ombre: 1 });
  const so = new Amas(); so.add(new T.CylinderGeometry(.3, .4, .55, 9, 1, true), ec, new T.Matrix4().makeTranslation(0, .25, 0), 3); so.add(new T.CircleGeometry(.3, 9).rotateX(-Math.PI / 2), bois, new T.Matrix4().makeTranslation(0, .525, 0), 3); so.add(new T.CircleGeometry(.13, 7).rotateX(-Math.PI / 2), 0x8a7250, new T.Matrix4().makeTranslation(.03, .53, 0), 3);
  for (let i = 0; i < 4; i++) cyl(so, .13, .04, .7, ec, brn(Math.cos(i * 1.6) * .28, .12, Math.sin(i * 1.6) * .28, 1.75, -i * 1.6 + Math.PI), 5);
  semer(scene, out, so.geometry(), paint, details.souches, (o) => Mx(o[0], Y(o) - .05, o[1], o[3], o[2]), { petit: 1, ombre: 1 });
}

/* ---------- Poteaux, lampadaires, lignes, grue ---------- */
export function poteaux(at) {
  const P = rounds.filter((o) => o.kind === "poteau"), BOIS = 0x5e4d3c;
  for (const o of P) { const A = at(o.x, o.z), y = height(o.x, o.z), ry = Math.atan2(-o.nz, o.nx);
    if (o.ville) continue; if (0) { A.add(new T.CylinderGeometry(.07, .11, 5.6, 8), 0x2f343a, new T.Matrix4().makeTranslation(o.x, y + 2.8, o.z), 6); A.add(new T.CylinderGeometry(.16, .18, .5, 8), 0x2a2e33, new T.Matrix4().makeTranslation(o.x, y + .25, o.z), 6); A.box(o.x + o.nx * .9, y + 5.6, o.z + o.nz * .9, 2, .08, .08, 0x2f343a, { mat: 6, ry }); A.box(o.x + o.nx * 1.7, y + 5.52, o.z + o.nz * 1.7, .7, .1, .3, 0x3a4048, { mat: 6, ry }); A.box(o.x + o.nx * 1.7, y + 5.46, o.z + o.nz * 1.7, .56, .04, .22, 0xffe6b0, { mat: 7, ry }); continue; }
    A.add(new T.CylinderGeometry(.1, .16, 7.6, 8), BOIS, new T.Matrix4().makeTranslation(o.x, y + 3.7, o.z), 3);
    A.box(o.x, y + 6.9, o.z, 1.9, .11, .11, BOIS, { mat: 3, ry }); A.box(o.x, y + 6.3, o.z, 1.2, .09, .09, BOIS, { mat: 3, ry });
    for (const s of [-.85, 0, .85]) A.add(new T.CylinderGeometry(.045, .06, .18, 6), 0xb9b6a8, new T.Matrix4().makeTranslation(o.x + o.nx * s, y + 7.04, o.z + o.nz * s), 1);
    if (o.lampe) { A.box(o.x + o.nx * .8, y + 5.9, o.z + o.nz * .8, 1.6, .07, .07, 0x3a4048, { mat: 6, ry }); A.box(o.x + o.nx * 1.55, y + 5.82, o.z + o.nz * 1.55, .5, .12, .26, 0x3a4048, { mat: 6, ry }); A.box(o.x + o.nx * 1.55, y + 5.75, o.z + o.nz * 1.55, .4, .04, .2, 0xffe2a8, { mat: 7, ry }); }
    else if (((o.x * 7 + o.z * 3) | 0) % 3 === 0) { A.add(new T.CylinderGeometry(.24, .24, .7, 10), 0x6f767c, new T.Matrix4().makeTranslation(o.x - o.nx * .32, y + 6, o.z - o.nz * .32), 6); A.add(new T.CylinderGeometry(.26, .26, .05, 10), 0x4a5056, new T.Matrix4().makeTranslation(o.x - o.nx * .32, y + 6.37, o.z - o.nz * .32), 6); }
  }
  // lignes entre poteaux voisins d'une même route : deux brins qui pendent
  for (let i = 0; i + 1 < P.length; i++) { const a = P[i], b = P[i + 1]; if (a.ville || b.ville || a.rt !== b.rt) continue; const D = Math.hypot(b.x - a.x, b.z - a.z); if (D > 80) continue; const ya = height(a.x, a.z) + 7.1, yb = height(b.x, b.z) + 7.1, sg = a.nx * b.nx + a.nz * b.nz < 0 ? -1 : 1;
    for (const s of [-.85, .85]) { let px = a.x + a.nx * s, py = ya, pz = a.z + a.nz * s; const N = 6; for (let k = 1; k <= N; k++) { const t = k / N, x = a.x + a.nx * s + (b.x + b.nx * s * sg - a.x - a.nx * s) * t, z = a.z + a.nz * s + (b.z + b.nz * s * sg - a.z - a.nz * s) * t, y = ya + (yb - ya) * t - Math.sin(Math.PI * t) * D * .028, dx = x - px, dy = y - py, dz = z - pz, L = Math.hypot(dx, dy, dz);
        at((px + x) / 2, (pz + z) / 2).box((px + x) / 2, (py + y) / 2, (pz + z) / 2, .035, .035, L, 0x1e2024, { ry: Math.atan2(dx, dz), rx: -Math.atan2(dy, Math.hypot(dx, dz)) }); px = x; py = y; pz = z; } } }
}
export function grue(at) {
  const L = rounds.filter((o) => o.kind === "grue"); if (!L.length) return; const cx = L.reduce((s, o) => s + o.x, 0) / L.length, cz = L.reduce((s, o) => s + o.z, 0) / L.length, y = height(cx, cz), A = at(cx, cz), J = 0xa98a34, J2 = 0x8a6f2c, N = 0x23272d, H = 15;
  const hx = Math.max(...L.map((o) => Math.abs(o.x - cx))), hz = Math.max(...L.map((o) => Math.abs(o.z - cz)));
  for (const o of L) { const gy = height(o.x, o.z); A.box(o.x, gy + H / 2, o.z, .7, H, .7, J, { mat: 6, ao: .7 }); A.box(o.x, gy + .3, o.z, 1.5, .6, 2.2, N, { mat: 6 }); for (const s of [-.7, .7]) A.add(new T.CylinderGeometry(.3, .3, .3, 10).rotateZ(Math.PI / 2), 0x1a1c20, new T.Matrix4().makeTranslation(o.x, gy + .3, o.z + s), 6); for (let k = 0; k < 4; k++) A.box(o.x, gy + .9 + k * .5, o.z, .72, .22, .72, k % 2 ? N : 0xd0b040, { mat: 6 }); }
  for (const s of [-1, 1]) { A.box(cx + s * hx, y + H - .4, cz, .6, .8, hz * 2 + .7, J, { mat: 6 }); A.box(cx + s * hx, y + 6, cz, .4, .5, hz * 2, J2, { mat: 6 }); const D = Math.hypot(hz * 2, H - 7); for (const t of [-1, 1]) A.box(cx + s * hx, y + 6 + (H - 7) / 2 + .3, cz, .22, .22, D, J2, { mat: 6, rx: t * Math.atan2(H - 7, hz * 2) }); A.box(cx, y + H - .4, cz + s * hz, hx * 2, .5, .5, J, { mat: 6 }); }
  // flèche, chariot, cabine, palonnier et conteneur suspendu
  const bl = 30, bx = cx - 6; for (const s of [-1, 1]) { A.box(bx, y + H + .5, cz + s * 1.6, bl, .9, .5, J, { mat: 6 }); A.box(bx, y + H + 2.6, cz + s * 1.6, bl * .7, .3, .3, J2, { mat: 6 }); for (let i = -6; i <= 6; i++) A.box(bx + i * bl * .055, y + H + 1.55, cz + s * 1.6, .16, 2.2, .16, J2, { mat: 6, rz: i % 2 ? .6 : -.6 }); }
  for (let i = -7; i <= 7; i++) A.box(bx + i * 2, y + H + .2, cz, .3, .3, 3.2, J2, { mat: 6 }); A.box(cx, y + H + 5.5, cz, .5, 9, .5, J, { mat: 6 }); for (const s of [-1, 1]) A.box(cx + s * 7, y + H + 5.6, cz, 15.6, .16, .16, N, { mat: 6, rz: -s * .5 });
  A.box(cx + 7.5, y + H + 1.6, cz, 3, 2.4, 3.6, 0x4f565e, { mat: 6 }); const tx = cx - 13; A.box(tx, y + H - .3, cz, 3.2, .7, 3.6, N, { mat: 6 }); A.box(tx + 1, y + H - 1.7, cz + 2.3, 2.2, 2.1, 1.8, 0x8f8a7c, { mat: 6 }); A.box(tx + 1, y + H - 1.5, cz + 3.22, 1.9, 1.2, .04, 0x2f556b, { mat: 5 }); A.box(tx - .12, y + H - 1.5, cz + 2.3, .04, 1.2, 1.5, 0x2f556b, { mat: 5 });
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.box(tx + i * 1.2, y + H - 4.4, cz + j * .9, .05, 7.6, .05, 0x15171a, { mat: 6 }); A.box(tx, y + H - 8.3, cz, 6.2, .3, 2.5, 0xd0b040, { mat: 6 }); A.box(tx, y + H - 9.8, cz, 6, 2.6, 2.44, 0x7d3d33, { mat: 6 }); for (let i = -5; i <= 5; i++) A.box(tx + i * .55, y + H - 9.8, cz, .12, 2.5, 2.5, 0x6d342c, { mat: 6 });
  // échelle et rails au sol
  for (let k = 0; k < 28; k++) A.box(cx + hx + .45, y + .6 + k * .5, cz + hz, .06, .05, .5, N, { mat: 6 }); for (const s of [-.25, .25]) A.box(cx + hx + .45, y + H / 2, cz + hz + s, .05, H, .05, N, { mat: 6 });
  for (const s of [-1, 1]) A.box(cx + s * hx, y + .06, cz, .16, .12, 46, 0x4a4f55, { mat: 6 });
}

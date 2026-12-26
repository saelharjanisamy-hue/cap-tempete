// Architecture : immeubles par style (verre, pierre, brique) et bâtiments où l'on entre (murs percés, étage, escalier, mobilier).
import * as T from "./lib/three.module.js";
import { height, rng } from "./carte.js";

const VITRE = [0x27465a, 0x2f556b, 0x21394b, 0x3a6076, 0x2a4c55], SOMBRE = 0x2a3038, ACIER = 0x4a525c, ARDOISE = 0x474d57, ZINC = 0x7d8790, PIERRE = 0xb9b1a2, BOIS = 0x6f4e33, BOISC = 0x9a7650, FER = 0x23272d;
const STORES = [0x33513f, 0x6e2f2c, 0x2c3f5c, 0xa3772e, 0x4a4a4f], TUILES = [0x9a5038, 0x86452f, 0x4b525c, 0x6d4a38, 0x55606a];
const teinte = (c, k) => new T.Color(c).multiplyScalar(k).getHex(), vers = (c, d, k) => new T.Color(c).lerp(new T.Color(d), k).getHex();
// Demi-disque debout (arc au-dessus d'une baie), axe vers l'extérieur du mur.
const arc = (r, t, n = 10) => new T.CylinderGeometry(r, r, t, n, 1, false, -Math.PI / 2, Math.PI).rotateX(-Math.PI / 2);
const Mt = (x, y, z, ry = 0, sx = 1, sy = 1, sz = 1) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), ry), new T.Vector3(sx, sy, sz));

// Une façade : u le long du mur, y la hauteur, o la sortie du mur (négatif = en retrait).
function face(A, x, z, hx, hz, s) {
  const sg = s < 2 ? 1 : -1, X = s % 2 === 1, al = (X ? hz : hx) * 2, of = X ? hx : hz, P = (u, o) => X ? [x + sg * (of + o), z + u] : [x + u, z + sg * (of + o)];
  return { al, X, sg, s, P,
    box: (u, y, o, bw, bh, t, c, k = {}) => { const [px, pz] = P(u, o); return X ? A.box(px, y, pz, t, bh, bw, c, k) : A.box(px, y, pz, bw, bh, t, c, k); },
    pan: (u, y, o, bw, bh, c, mat, ao) => { const [px, pz] = P(u, o); A.add(new T.PlaneGeometry(bw, bh), c, new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(px, y, pz), mat, ao); },
    geo: (g, u, y, o, c, mat = 0) => { const [px, pz] = P(u, o); A.add(g, c, new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(px, y, pz), mat); },
    incl: (a) => X ? { rz: -sg * a } : { rx: sg * a } };
}
const vitre = (f, u, y, o, w, h, r) => f.pan(u, y, o, w, h, VITRE[(r() * VITRE.length) | 0], 5, (a, yy) => .62 + .7 * Math.max(0, Math.min(1, (yy - y + h / 2) / h)));

/* ---------- Immeubles pleins ---------- */
// b : boîte de collision (x, z, hx, hz, y0, y1). bas : hauteur d'où part la façade (le sol, ou le dessus d'un rez-de-chaussée ouvert).
export function immeuble(A, b, r, M, o = {}) {
  const sol = b.plein ? b.y0 : height(b.x, b.z), H = b.y1 - sol, w = b.hx * 2, d = b.hz * 2, st = b.style === "commerce" ? (new T.Color(b.color).r > new T.Color(b.color).b * 1.25 && new T.Color(b.color).g < .5 ? "brique" : "pierre") : b.style, rdc = !b.plein;
  if (H < 3) { // simple attique au-dessus d'une boutique : bandeau, corniche, acrotère
    A.box(b.x, sol + H / 2, b.z, w, H, d, b.color, { mat: 1 }); A.box(b.x, sol + .12, b.z, w + .3, .24, d + .3, teinte(b.color, .82), { mat: 1 }); A.box(b.x, b.y1 - .1, b.z, w + .36, .2, d + .36, PIERRE, { mat: 1 }); A.box(b.x, b.y1 - .22, b.z, w - .8, .1, d - .8, 0x55585c, { mat: 1 }); toiture(A, b, r, M, "plat"); return; }
  if (st === "moderne") return tourVerre(A, b, r, M, sol, H);
  const C = A; if (o.F) A = o.F; // o.F : la peau de façade à part, remplacée de près par les modules 3D de zone.js
  const brique = st === "brique", mur = b.color, clair = brique ? 0xc9c1b2 : vers(mur, 0xffffff, .28), fonce = teinte(mur, .74), hE = 3.2, N = Math.max(1, Math.round(H / hE)), e = H / N, T0 = .32;
  // noyau sombre derrière les vitres, puis la peau en pierre posée devant : les fenêtres sont réellement en retrait
  C.box(b.x, (b.plein ? sol : b.y0) / 2 + b.y1 / 2, b.z, w - T0 * 2, b.y1 - (b.plein ? sol : b.y0), d - T0 * 2, 0x161b22);
  if (rdc) A.box(b.x, sol + .25, b.z, w + .3, 1.3, d + .3, teinte(PIERRE, .78), { mat: 2, ao: .6 });
  for (let s = 0; s < 4; s++) {
    const f = face(A, b.x, b.z, b.hx, b.hz, s), n = Math.max(1, Math.round((f.al - 1.2) / (brique ? 2.9 : 2.7))), pas = (f.al - 1.2) / n, pw = brique ? .78 : .95, fw = pas - pw;
    for (let i = 0; i <= n; i++) { const u = (i - n / 2) * pas, coin = i === 0 || i === n; f.box(u + (coin ? (i ? .3 : -.3) : 0), sol + H / 2, -T0 / 2, coin ? pw + .6 : pw, H, T0, mur, { mat: brique ? 2 : 1, ao: .78 }); }
    if (!brique) for (const u of [-f.al / 2 + .32, f.al / 2 - .32]) for (let y = .4; y < H - .6; y += .8) f.box(u, sol + y, .03, ((y / .8) | 0) % 2 ? .7 : .5, .5, .08, clair, { mat: 2 }); // chaînes d'angle
    for (let k = 0; k < N; k++) {
      const y0 = sol + k * e, bas = rdc && k === 0, fh = bas ? 2.5 : Math.min(2.05, e - 1.15), ya = y0 + (bas ? .55 : .95), yc = ya + fh / 2, noble = !brique && k === (rdc ? 1 : 0);
      f.box(0, y0 + (ya - y0) / 2, -T0 / 2, f.al - .9, ya - y0, T0, bas && !brique ? teinte(mur, .9) : mur, { mat: brique ? 2 : 1 });                     // allège
      f.box(0, (ya + fh + y0 + e) / 2, -T0 / 2, f.al - .9, y0 + e - ya - fh, T0, mur, { mat: brique ? 2 : 1 });                                           // linteau
      if (k) f.box(0, y0 + .02, .05, f.al + .1, brique ? .14 : .22, .12, clair, { mat: 1 });                                                               // bandeau d'étage
      if (bas && !brique) for (let y = .7; y < e - .2; y += .55) f.box(0, y0 + y, .015, f.al + .04, .07, .05, teinte(mur, .62));                           // refends du soubassement
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * pas, porte = bas && i === (n >> 1) && s % 2 === 0;
        vitre(f, u, yc, -T0 + .06, fw, fh, r);
        if (porte) { f.box(u, y0 + 1.25, -T0 + .1, Math.min(1.5, fw - .1), 2.5, .08, brique ? 0x2f3a33 : 0x3a2c22, { mat: 3 }); f.box(u, y0 + .12, .3, fw + .5, .24, 1, PIERRE, { mat: 1 }); f.box(u + .45, y0 + 1.15, -T0 + .16, .06, .3, .06, 0xb9a06a, { mat: 6 }); }
        else if (brique) { for (const q of [-.33, .33]) f.box(u + q * fw, yc, -T0 + .1, .05, fh, .05, FER, { mat: 6 }); for (const q of [-.25, .25]) f.box(u, yc + q * fh, -T0 + .1, fw, .05, .05, FER, { mat: 6 }); }
        else { f.box(u, yc, -T0 + .1, .07, fh, .06, 0xe6e0d2); f.box(u, yc + fh * .22, -T0 + .1, fw, .07, .06, 0xe6e0d2); }
        f.box(u, ya - .07, .06, fw + .24, .14, .34, clair, { mat: 1 });                                                                                   // appui
        if (brique) { f.geo(arc(fw / 2 + .12, .16, 8).scale(1, .32, 1), u, ya + fh - .02, -.06, clair, 1); }
        else { f.box(u, ya + fh + .1, .04, fw + .34, .2, .2, clair, { mat: 1 }); for (const q of [-1, 1]) f.box(u + q * (fw / 2 + .09), yc, .02, .16, fh + .1, .1, clair, { mat: 1 });
          if (noble) { f.box(u, ya + fh + .34, .1, fw + .6, .12, .34, clair, { mat: 1 }); f.geo(arc(fw / 2 + .1, .14, 8).scale(1, .38, 1), u, ya + fh + .4, .05, clair, 1); }
          if (bas) f.geo(arc(fw / 2, .2, 10).scale(1, .5, 1), u, ya + fh - .02, -T0 + .16, 0x1c232b, 5); }
        if (!bas && !brique && (noble || (k + i + s) % 4 === 0) && fw > 1.1) { // balconnet en ferronnerie
          f.box(u, ya - .2, .34, fw + .5, .12, .62, clair, { mat: 1 }); for (const q of [-1, 1]) f.box(u + q * (fw / 2 + .2), ya - .32, .3, .14, .22, .5, clair, { mat: 1 });
          f.box(u, ya + .72, .62, fw + .5, .05, .05, FER, { mat: 6 }); for (let q = -3; q <= 3; q++) f.box(u + q * (fw + .4) / 6, ya + .28, .62, .03, .86, .03, FER, { mat: 6 }); for (const q of [-1, 1]) f.box(u + q * (fw / 2 + .22), ya + .72, .34, .05, .05, .6, FER, { mat: 6 }); }
      }
    }
    // corniche à modillons
    f.box(0, b.y1 - .5, .1, f.al + .3, .16, .26, clair, { mat: 1 }); f.box(0, b.y1 - .14, .22, f.al + .56, .28, .5, clair, { mat: 1 }); for (let u = -f.al / 2 + .3; u < f.al / 2; u += .62) f.box(u, b.y1 - .36, .2, .16, .2, .34, clair, { mat: 1 });
    if (brique && s === 1 && H > 6) secours(A, f, sol, e, N, rdc);
    if (!brique && s % 2 === 0) for (const u of [-f.al / 2 + .2, f.al / 2 - .2]) { A.add(new T.CylinderGeometry(.07, .07, H - .6, 6), ZINC, new T.Matrix4().makeTranslation(...[f.P(u, .1)[0], sol + H / 2 - .3, f.P(u, .1)[1]]), 6); } // descentes d'eau
  }
  toiture(C, b, r, M, o.sansToit ? "aucun" : brique ? "plat" : H < 34 ? "mansarde" : "plat", clair);
}
// Escalier de secours en acier : paliers, garde-corps, volées.
function secours(A, f, sol, e, N, rdc) {
  const u0 = -f.al / 2 + 2.6, L = 3.6, c = FER;
  for (let k = rdc ? 1 : 0; k < N; k++) { const y = sol + k * e + .7;
    f.box(u0, y, .62, L, .07, 1.1, 0x3a4048, { mat: 6 }); f.box(u0, y + 1, 1.16, L, .05, .05, c, { mat: 6 }); f.box(u0, y + .5, 1.16, L, .04, .04, c, { mat: 6 });
    for (let q = 0; q <= 6; q++) f.box(u0 - L / 2 + q * L / 6, y + .5, 1.16, .04, 1, .04, c, { mat: 6 }); for (const q of [-1, 1]) { f.box(u0 + q * L / 2, y + 1, .62, .05, .05, 1.1, c, { mat: 6 }); f.box(u0 + q * (L / 2 - .1), y - .22, .3, .06, .4, .06, c, { mat: 6 }); }
    if (k < N - 1) { const dir = k % 2 ? -1 : 1, a = Math.atan2(e, 2.4); f.box(u0, y + e / 2, .85, Math.hypot(e, 2.4), .08, .5, 0x343a42, f.X ? { mat: 6, rx: dir * f.sg * a } : { mat: 6, rz: dir * a }); } }
}
function tourVerre(A, b, r, M, sol, H) {
  const w = b.hx * 2, d = b.hz * 2, hE = 3.2, N = Math.round(H / hE), e = H / N, cadre = 0x30373f, beton = 0x9a9d9f, teinteV = (r() * 3) | 0;
  A.box(b.x, (b.y0 + b.y1) / 2, b.z, w - .5, b.y1 - b.y0, d - .5, 0x121820);
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.add(new T.CylinderGeometry(.55, .55, H, 12), beton, new T.Matrix4().makeTranslation(b.x + i * (b.hx - .3), sol + H / 2, b.z + j * (b.hz - .3)), 1); // angles arrondis
  A.box(b.x, sol + .12, b.z, w + .8, .5, d + .8, 0x6d7073, { mat: 1, ao: .7 });
  for (let s = 0; s < 4; s++) {
    const f = face(A, b.x, b.z, b.hx, b.hz, s), n = Math.max(2, Math.round((f.al - 1.4) / 1.9)), pas = (f.al - 1.4) / n, plein = s === 3;
    // hall sur deux niveaux : poteaux ronds, verre du sol au plafond, auvent
    const hh = e * 2; for (let i = 0; i <= n; i += 2) { const [px, pz] = f.P((i - n / 2) * pas, -.05); A.add(new T.CylinderGeometry(.24, .24, hh, 10), beton, new T.Matrix4().makeTranslation(px, sol + hh / 2, pz), 1); }
    f.pan(0, sol + hh / 2 + .2, -.2, f.al - 1.2, hh - .4, 0x1d3340, 5, (a, yy) => .7 + .5 * (yy - sol) / hh); f.box(0, sol + hh - .12, .02, f.al - .6, .34, .2, cadre, { mat: 6 });
    if (s % 2 === 0) { f.box(0, sol + 3.05, 1.1, 5.4, .14, 2.3, cadre, { mat: 6 }); f.box(0, sol + 2.96, 1.1, 5, .05, 2, 0xdfe6ea, { mat: 7 }); for (const q of [-1, 1]) f.box(q * 2.5, sol + 1.5, 2.1, .1, 3, .1, cadre, { mat: 6 }); f.box(0, sol + 1.2, -.14, 2, 2.3, .06, 0x3d6272, { mat: 5 }); f.box(0, sol + 1.2, -.1, .05, 2.3, .06, cadre, { mat: 6 }); }
    for (let k = 2; k < N; k++) { const y0 = sol + k * e;
      f.box(0, y0 + .2, 0, f.al - 1, .44, .12, plein ? beton : 0x2b3742, { mat: plein ? 1 : 6 });
      if (plein && k % 3) { f.box(0, y0 + e / 2 + .2, -.02, f.al - 1, e - .44, .1, beton, { mat: 1 }); for (let i = 0; i < n; i += 3) vitre(f, (i - (n - 1) / 2) * pas, y0 + e / 2 + .3, .04, pas - .3, e - 1.3, r); continue; }
      for (let i = 0; i < n; i++) f.pan((i - (n - 1) / 2) * pas, y0 + e / 2 + .22, -.06, pas - .07, e - .44, VITRE[(teinteV + ((i * 7 + k * 3 + s) % 5 === 0 ? 2 : (k + i) % 2)) % VITRE.length], 5, (a, yy) => .7 + .55 * Math.max(0, Math.min(1, (yy - y0) / e)));
    }
    for (let i = 0; i <= n; i++) f.box((i - n / 2) * pas, sol + hh + (H - hh) / 2, .04, .09, H - hh, .2, cadre, { mat: 6 }); // montants
    if (s % 2 === 0) for (const q of [-1, 1]) f.box(q * (f.al / 2 - 1.3), sol + H / 2 + 2, .3, .16, H - 4, .6, 0x8c9299, { mat: 6 }); // lames verticales
    f.box(0, b.y1 + .5, -.1, f.al - .2, 1.1, .1, 0x7fa3b4, { mat: 5 }); f.box(0, b.y1 + 1.06, -.1, f.al - .2, .06, .14, cadre, { mat: 6 });
  }
  // couronnement : étage en retrait, locaux techniques, mât
  A.box(b.x, b.y1 + .1, b.z, w - .3, .24, d - .3, 0x54585c, { mat: 1 }); A.box(b.x + .8, b.y1 + 1.7, b.z - .6, w * .52, 3.2, d * .5, 0x39424c, { mat: 6 }); A.box(b.x + .8, b.y1 + 3.4, b.z - .6, w * .56, .2, d * .54, 0x8c9299, { mat: 6 });
  for (let s = 0; s < 4; s++) { const f = face(A, b.x + .8, b.z - .6, w * .26, d * .25, s); f.pan(0, b.y1 + 1.8, .02, f.al - .6, 2.2, VITRE[s], 5); }
  A.modele(M.fixe("clim"), Mt(b.x - b.hx + 2.2, b.y1 + .22, b.z + b.hz - 2.4, 1.57)); A.modele(M.fixe("clim2"), Mt(b.x - b.hx + 2, b.y1 + .22, b.z - 1)); A.modele(M.fixe("parabole"), Mt(b.x + b.hx - 2, b.y1 + .22, b.z + b.hz - 2, .7));
  A.add(new T.CylinderGeometry(.05, .12, 9, 6), 0xb9c0c6, new T.Matrix4().makeTranslation(b.x + .8, b.y1 + 8, b.z - .6), 6); A.add(new T.SphereGeometry(.16, 8, 6), 0xff4030, new T.Matrix4().makeTranslation(b.x + .8, b.y1 + 12.5, b.z - .6), 7);
}
// Toits : mansarde en ardoise à lucarnes, ou terrasse avec acrotère, édicule, réservoir, équipements.
export function toiture(A, b, r, M, type, clair = PIERRE) {
  const w = b.hx * 2, d = b.hz * 2, y = b.y1;
  if (type === "aucun") return;
  if (type === "mansarde") {
    const h = 2.6, k = .72, g = new T.CylinderGeometry(Math.SQRT2 * k, Math.SQRT2, h, 4, 1).rotateY(Math.PI / 4); A.add(g, ARDOISE, new T.Matrix4().makeScale(b.hx + .1, 1, b.hz + .1).setPosition(b.x, y + h / 2, b.z), 4);
    A.box(b.x, y + h + .08, b.z, w * k + .3, .16, d * k + .3, ZINC, { mat: 6 });
    for (let s = 0; s < 4; s++) { const f = face(A, b.x, b.z, b.hx, b.hz, s), n = Math.max(1, Math.round(f.al / 3.4)); for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * (f.al - 2) / n; f.box(u, y + 1.25, -.55, 1.2, 1.5, 1.1, clair, { mat: 1 }); f.pan(u, y + 1.25, .01, .8, 1.05, VITRE[(i + s) % 5], 5); f.box(u, y + 2.06, -.5, 1.4, .12, 1.3, ZINC, { mat: 6 }); f.geo(arc(.6, 1.1, 8).scale(1, .5, 1), u, y + 2.1, -.5, ZINC, 6); } }
    for (const [i, j] of [[-.3, .28], [.32, -.25]]) { A.box(b.x + i * w, y + h + .9, b.z + j * d, .9, 1.9, .6, 0x8a5a48, { mat: 2 }); A.box(b.x + i * w, y + h + 1.9, b.z + j * d, 1.06, .14, .76, PIERRE, { mat: 1 }); for (const q of [-.22, .22]) A.add(new T.CylinderGeometry(.1, .12, .4, 8), 0x7a4a38, new T.Matrix4().makeTranslation(b.x + i * w + q, y + h + 2.15, b.z + j * d), 1); }
    return; }
  A.box(b.x, y + .02, b.z, w - .5, .1, d - .5, 0x4f5357, { mat: 1 });
  for (const s of [-1, 1]) { A.box(b.x + s * (b.hx - .14), y + .34, b.z, .3, .7, d, clair, { mat: 1 }); A.box(b.x, y + .34, b.z + s * (b.hz - .14), w, .7, .3, clair, { mat: 1 }); A.box(b.x + s * (b.hx - .14), y + .72, b.z, .42, .08, d + .12, 0x8c9299, { mat: 6 }); A.box(b.x, y + .72, b.z + s * (b.hz - .14), w + .12, .08, .42, 0x8c9299, { mat: 6 }); }
  if (w > 9 && d > 6) { const ex = b.x - b.hx + 2.2, ez = b.z - b.hz + 2; A.box(ex, y + 1.2, ez, 2.6, 2.3, 2.2, 0x8f8a80, { mat: 1 }); A.box(ex, y + 2.4, ez, 2.9, .14, 2.5, 0x55585c, { mat: 1 }); A.box(ex + .6, y + 1.05, ez + 1.12, .9, 1.9, .06, 0x3a4048, { mat: 6 }); }
  if (w > 6) { A.modele(M.fixe("clim"), Mt(b.x + b.hx - 2, y + .08, b.z + b.hz * .2, 1.57)); if (r() < .7) A.modele(M.fixe("clim2"), Mt(b.x + .6, y + .08, b.z + b.hz - 1.5)); }
  if (r() < .55 && w > 6) { // réservoir d'eau sur pieds
    const cx = b.x + b.hx * .3, cz = b.z - b.hz * .35; for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.box(cx + i * .7, y + 1, cz + j * .7, .1, 2, .1, FER, { mat: 6 });
    A.add(new T.CylinderGeometry(1.1, 1.1, 1.9, 14), 0x7a5a40, new T.Matrix4().makeTranslation(cx, y + 2.9, cz), 3); A.add(new T.ConeGeometry(1.25, .7, 14), 0x5a4a40, new T.Matrix4().makeTranslation(cx, y + 4.2, cz), 6); for (const q of [2.3, 3.4]) A.add(new T.CylinderGeometry(1.13, 1.13, .08, 14), FER, new T.Matrix4().makeTranslation(cx, y + q, cz), 6); }
  for (let i = 0; i < 3; i++) if (r() < .6) { const px = b.x + (r() - .5) * (w - 3), pz = b.z + (r() - .5) * (d - 3); A.add(new T.CylinderGeometry(.14, .14, .9, 8), ZINC, new T.Matrix4().makeTranslation(px, y + .5, pz), 6); A.add(new T.ConeGeometry(.24, .2, 8), ZINC, new T.Matrix4().makeTranslation(px, y + 1.05, pz), 6); }
}

/* ---------- Bâtiments où l'on entre ---------- */
const MUR = { maison: 1, vieux: 2, cabane: 3, commerce: 1, brique: 2, industriel: 1 };
export function batisse(A, B, L, r, M, AI = A) { // AI : amas à part pour l'intérieur (meubles, escaliers, planchers), masqué de loin
  const { x, z, w, d, Y, hE, style } = B, mat = MUR[style] || 1, c = B.color, int = style === "cabane" ? teinte(c, 1.15) : vers(c, 0xe9e2d2, .45), soub = style === "cabane" ? 0x5a5650 : teinte(vers(c, 0x8a857c, .6), .8), q = rng((x * 13 + z * 7) | 0);
  const cadre = style === "commerce" || style === "brique" ? 0x2b3138 : style === "cabane" ? 0x4a3524 : 0xe3dccb, sol = style === "commerce" ? 0x8b8478 : style === "brique" ? 0x6b665f : BOISC, volet = [0x41584a, 0x4a5a70, 0x7a3b33, 0x5b4a39][(q() * 4) | 0];
  // soubassement et sol
  A.box(x, (B.g - 1 + Y) / 2 - .01, z, w + .24, Y - B.g + 1, d + .24, soub, { mat: 2 }); A.box(x, Y + .01, z, w - .5, .04, d - .5, sol, { mat: style === "commerce" || style === "brique" ? 1 : 3 });
  for (const b of L) {
    const bw = b.hx * 2, bd = b.hz * 2, h = b.y1 - b.y0, y = (b.y0 + b.y1) / 2;
    if (b.dalle || b.plein || b.meuble) continue;
    if (b.escalier) { escalier(AI, b, style); continue; }
    if (b.perron) { const X = b.rampe.ax === "x", s = b.rampe.s, n = Math.max(2, Math.ceil(h / .22)); for (let i = 0; i < n; i++) { const t = (i + .5) / n, hh = (b.y1 - b.y0) * (i + 1) / n; X ? A.box(b.x + s * (t * 2 - 1) * b.hx, b.y0 + hh / 2, b.z, bw / n + .02, hh, bd, PIERRE, { mat: 1 }) : A.box(b.x, b.y0 + hh / 2, b.z + s * (t * 2 - 1) * b.hz, bw, hh, bd / n + .02, PIERRE, { mat: 1 }); } continue; }
    if (b.plancher) { AI.box(b.x, y, b.z, bw, h, bd, BOISC, { mat: 3 }); continue; }
    if (b.couv) { couverture(A, B, b, q, M); continue; }
    if (b.kind === "mur") { // mur : parement dehors, enduit clair dedans (deux épaisseurs)
      const X = b.hx < b.hz, sg = X ? Math.sign(b.x - x) : Math.sign(b.z - z), e = .14;
      X ? (A.box(b.x + sg * e / 2 + sg * .01, y, b.z, bw - e, h, bd, c, { mat, ao: .8 }), A.box(b.x - sg * (bw - e) / 2, y, b.z, e, h, bd - .02, int, { mat: style === "cabane" ? 3 : 1 })) : (A.box(b.x, y, b.z + sg * e / 2 + sg * .01, bw, h, bd - e, c, { mat, ao: .8 }), A.box(b.x, y, b.z - sg * (bd - e) / 2, bw - .02, h, e, int, { mat: style === "cabane" ? 3 : 1 }));
    }
  }
  // angles, bandeaux
  for (const [i, j] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) A.box(x + i * (w / 2 - .1), Y + B.niv * hE / 2, z + j * (d / 2 - .1), .42, B.niv * hE, .42, style === "cabane" ? 0x4f3a28 : style === "vieux" ? teinte(c, .82) : vers(c, 0xffffff, .2), { mat: style === "cabane" ? 3 : 2 });
  for (let k = 1; k <= B.niv; k++) for (let s = 0; s < 4; s++) { const f = face(A, x, z, w / 2, d / 2, s); f.box(0, Y + k * hE - .1, .04, f.al + .1, .18, .1, style === "cabane" ? 0x4f3a28 : vers(c, 0xffffff, .25), { mat: style === "cabane" ? 3 : 1 }); }
  // baies : encadrements, croisées, volets, portes ouvertes
  for (const o of B.ouv) {
    const f = face(A, x, z, w / 2, d / 2, o.s), y0 = Y + o.k * hE, ya = y0 + o.a, h = o.b - o.a, yc = ya + h / 2, ep = .36;
    for (const s of [-1, 1]) f.box(o.u + s * (o.l / 2 - .04), yc, -ep / 2, .1, h, ep + .1, cadre, { mat: 3 }); f.box(o.u, y0 + o.b - .04, -ep / 2, o.l, .1, ep + .1, cadre, { mat: 3 });
    if (o.porte) {
      f.box(o.u, y0 + o.b + .16, .05, o.l + .5, .2, .16, style === "cabane" ? 0x4f3a28 : PIERRE, { mat: 1 }); f.box(o.u, y0 + .02, .25, o.l + .3, .1, .9, PIERRE, { mat: 1 });
      // battant ouvert vers l'intérieur, plaqué contre le mur
      if (!o.fige) { /* les battants sont désormais mobiles : dessinés par interactif.js */ } else if (style === "commerce") { f.box(o.u - o.l / 2 - .45, y0 + 1.15, -ep - .08, .95, 2.2, .05, 0x34505c, { mat: 5 }); f.box(o.u - o.l / 2 - .45, y0 + 1.15, -ep - .08, 1, .06, .07, cadre, { mat: 6 }); }
      else { f.box(o.u - o.l / 2 - .5, y0 + 1.14, -ep - .06, 1, 2.2, .07, style === "cabane" ? 0x5a4129 : volet, { mat: 3 }); f.box(o.u - o.l / 2 - .14, y0 + 1.1, -ep - .12, .05, .14, .08, 0xb9a06a, { mat: 6 }); }
      if (style !== "commerce" && style !== "industriel") { f.box(o.u, y0 + o.b + .62, .5, o.l + 1.1, .08, 1.1, style === "cabane" ? 0x4a3524 : TUILES[(q() * 5) | 0], { mat: 4, ...f.incl(.32) }); for (const s of [-1, 1]) f.box(o.u + s * (o.l / 2 + .4), y0 + o.b + .3, .45, .07, .07, .95, BOIS, { mat: 3, ...f.incl(-.6) }); f.box(o.u + o.l / 2 + .45, y0 + 2, .1, .16, .22, .16, 0xffe2a8, { mat: 7 }); }
    } else {
      f.box(o.u, ya - .06, .06, o.l + .26, .12, .3 + ep * 0, style === "cabane" ? 0x4a3524 : PIERRE, { mat: 1 }); f.box(o.u, ya + .03, -ep / 2, o.l, .06, ep + .06, cadre, { mat: 3 });
      if (style === "commerce" && !o.k) { for (const s of [-.5, .5]) if (o.l > 1.8) f.box(o.u + s * o.l / 3, yc, -ep / 2, .05, h, .06, cadre, { mat: 6 }); f.box(o.u, ya + h * .78, -ep / 2, o.l, .05, .06, cadre, { mat: 6 }); }
      else { f.box(o.u, yc, -ep / 2, .05, h, .05, cadre, { mat: 3 }); f.box(o.u, yc + h * .16, -ep / 2, o.l, .05, .05, cadre, { mat: 3 }); }
      if (style === "maison" || style === "vieux") { const ouvert = q() < .7; for (const s of [-1, 1]) if (ouvert || s < 0) f.box(o.u + s * (o.l / 2 + o.l / 4 + .04), yc, .05, o.l / 2, h + .06, .05, volet, { mat: 3 }); if (style === "maison" && o.k === 0 && q() < .45) { f.box(o.u, ya - .28, .2, o.l, .2, .26, BOIS, { mat: 3 }); for (let i = -2; i <= 2; i++) f.geo(new T.IcosahedronGeometry(.13, 1), [0x9a4a52, 0xb89a3a, 0x4f7a3c, 0xd8d2c0][(q() * 4) | 0], o.u + i * .24, ya - .1, .2); } }
      if (style === "brique") f.geo(arc(o.l / 2 + .1, .12, 8).scale(1, .3, 1), o.u, y0 + o.b, .02, PIERRE, 1);
    }
  }
  // enseigne, stores et vitrine des commerces
  if (style === "commerce") for (const o of B.ouv) if (o.porte && o.s % 2 === 0) { const f = face(A, x, z, w / 2, d / 2, o.s), st = STORES[((B.enseigne || 0) + o.s) % 5], y = Y + hE; f.box(o.u, y - .42, .12, 5.2, .7, .16, teinte(st, .7), { mat: 1 }); f.box(o.u, y - .42, .22, 3.2, .26, .04, 0xe9e2d0, { mat: 7 }); const n = 8; for (let i = 0; i < n; i++) f.box(o.u + (i - (n - 1) / 2) * .65, y - 1.2, .85, .65, .05, 1.6, i % 2 ? vers(st, 0xd9d2c0, .75) : st, { ...f.incl(.42) }); f.box(o.u, y - 1.55, 1.58, 5.2, .22, .04, st); for (const s of [-1, 1]) f.box(o.u + s * 2.6, y - 1.2, .8, .04, .04, 1.6, FER, { mat: 6, ...f.incl(.42) }); }
  // gouttière et descente
  if (!B.haut && B.toit === "pente") { const f = face(A, x, z, w / 2, d / 2, w >= d ? 0 : 1); A.add(new T.CylinderGeometry(.06, .06, B.niv * hE, 6), ZINC, new T.Matrix4().makeTranslation(...[f.P(f.al / 2 - .25, .1)[0], Y + B.niv * hE / 2, f.P(f.al / 2 - .25, .1)[1]]), 6); }
  for (const m of B.meubles) meuble(AI, m, q);
}
function escalier(A, b, style) {
  const X = b.rampe.ax === "x", L = (X ? b.hx : b.hz) * 2, l = (X ? b.hz : b.hx) * 2, H = b.y1 - b.y0, n = 14, bois = style === "commerce" || style === "brique" ? 0x4a4f57 : BOIS, mt = bois === BOIS ? 3 : 6;
  for (let i = 0; i < n; i++) { const t = (i + .5) / n, u = (t - .5) * L, y = b.y0 + H * (i + 1) / n; X ? A.box(b.x + u, y - .04, b.z, L / n + .05, .08, l, BOISC, { mat: 3 }) : A.box(b.x, y - .04, b.z + u, l, .08, L / n + .05, BOISC, { mat: 3 }); X ? A.box(b.x + u, y - H / n / 2 - .06, b.z, .04, H / n, l - .1, bois, { mat: mt }) : A.box(b.x, y - H / n / 2 - .06, b.z + u, l - .1, H / n, .04, bois, { mat: mt }); }
  const a = Math.atan2(H, L), D = Math.hypot(H, L); for (const s of [-1, 1]) { X ? A.box(b.x, b.y0 + H / 2 - .12, b.z + s * (l / 2 - .04), D, .26, .07, bois, { mat: mt, rz: a }) : A.box(b.x + s * (l / 2 - .04), b.y0 + H / 2 - .12, b.z, .07, .26, D, bois, { mat: mt, rx: -a }); }
  // main courante côté pièce
  X ? A.box(b.x, b.y0 + H / 2 + .95, b.z, D, .06, .06, bois, { mat: mt, rz: a }) : A.box(b.x, b.y0 + H / 2 + .95, b.z, .06, .06, D, bois, { mat: mt, rx: -a });
  for (let i = 0; i <= 4; i++) { const t = i / 4, u = (t - .5) * L * .98, y = b.y0 + H * t; X ? A.box(b.x + u, y + .5, b.z, .05, 1, .05, bois, { mat: mt }) : A.box(b.x, y + .5, b.z + u, .05, 1, .05, bois, { mat: mt }); }
}
// Toit d'une maison : deux pans de tuiles, pignons, faîtage, cheminée ; ou terrasse.
function couverture(A, B, b, q, M) {
  const y = b.y1, style = B.style;
  A.box(b.x, (b.y0 + b.y1) / 2, b.z, b.hx * 2 - 1.1, b.y1 - b.y0, b.hz * 2 - 1.1, style === "cabane" ? 0x7a5a3c : 0xcfc7b6, { mat: 3 });
  if (!b.pente) { A.box(b.x, y + .03, b.z, b.hx * 2, .1, b.hz * 2, 0x4f5357, { mat: 1 }); for (const s of [-1, 1]) { A.box(b.x + s * (b.hx - .12), y + .3, b.z, .26, .6, b.hz * 2, PIERRE, { mat: 1 }); A.box(b.x, y + .3, b.z + s * (b.hz - .12), b.hx * 2, .6, .26, PIERRE, { mat: 1 }); } A.modele(M.fixe("clim"), Mt(b.x + b.hx * .4, y + .08, b.z, 1.57)); return; }
  const X = b.pente.ax === "x", hw = X ? b.hx : b.hz, hl = X ? b.hz : b.hx, h = b.pente.h, an = Math.atan2(h, hw), L = Math.hypot(hw, h) + .12, tu = style === "cabane" ? 0x4d4a44 : style === "vieux" ? TUILES[3 + ((q() * 2) | 0)] : TUILES[(q() * 5) | 0], mur = B.color, mm = MUR[style] || 1;
  for (const s of [-1, 1]) { const o = s * hw / 2, yy = y + h / 2 + .06;
    X ? A.box(b.x + o, yy, b.z, L, .16, hl * 2, tu, { rz: -s * an, mat: 4 }) : A.box(b.x, yy, b.z + o, hl * 2, .16, L, tu, { rx: s * an, mat: 4 });
    X ? A.box(b.x + s * (hw - .02), y + .02, b.z, .14, .14, hl * 2 + .1, ZINC, { mat: 6 }) : A.box(b.x, y + .02, b.z + s * (hw - .02), hl * 2 + .1, .14, .14, ZINC, { mat: 6 });
    for (const e of [-1, 1]) X ? A.box(b.x + o, yy - .02, b.z + e * (hl - .04), L, .24, .1, 0xd9d2c2, { rz: -s * an, mat: 3 }) : A.box(b.x + e * (hl - .04), yy - .02, b.z + o, .1, .24, L, 0xd9d2c2, { rx: s * an, mat: 3 }); }
  X ? A.box(b.x, y + h + .14, b.z, .34, .16, hl * 2 + .04, teinte(tu, .8), { mat: 4 }) : A.box(b.x, y + h + .14, b.z, hl * 2 + .04, .16, .34, teinte(tu, .8), { mat: 4 });
  // pignons au droit des murs
  const iw = hw - .55, ih = h * iw / hw, tri = new T.BufferGeometry(), z0 = hl - .55 - .01, P = []; for (const s of [1, -1]) { P.push(...(s > 0 ? [-iw, 0, z0, iw, 0, z0, 0, ih, z0] : [iw, 0, -z0, -iw, 0, -z0, 0, ih, -z0])); P.push(...(s > 0 ? [iw, 0, z0 - .3, -iw, 0, z0 - .3, 0, ih, z0 - .3] : [-iw, 0, -z0 + .3, iw, 0, -z0 + .3, 0, ih, -z0 + .3])); }
  tri.setAttribute("position", new T.Float32BufferAttribute(P, 3)); tri.computeVertexNormals(); A.add(tri, mur, Mt(b.x, y, b.z, X ? 0 : Math.PI / 2), mm);
  if (style !== "cabane") { const cx = b.x + (X ? hw * .4 : hl * .45), cz = b.z + (X ? hl * .45 : hw * .4); A.box(cx, y + h * .75, cz, .7, h * 1.2, .7, 0x8a5a48, { mat: 2 }); A.box(cx, y + h * 1.36, cz, .88, .14, .88, PIERRE, { mat: 1 }); A.add(new T.CylinderGeometry(.13, .16, .4, 8), 0x7a4a38, new T.Matrix4().makeTranslation(cx, y + h * 1.36 + .26, cz), 1); }
  else { const cx = b.x + (X ? hw * .4 : hl * .5), cz = b.z + (X ? hl * .5 : hw * .4); A.add(new T.CylinderGeometry(.11, .11, h * 1.3, 8), 0x3a3d42, new T.Matrix4().makeTranslation(cx, y + h * .8, cz), 6); A.add(new T.ConeGeometry(.2, .16, 8), 0x3a3d42, new T.Matrix4().makeTranslation(cx, y + h * 1.5, cz), 6); }
}
function meuble(A, m, q) {
  const { x, z, y, long } = m, B = (a, b, yy, la, lb, h, c, k) => long ? A.box(x + a, y + yy, z + b, la, h, lb, c, k) : A.box(x + b, y + yy, z + a, lb, h, la, c, k), w = m.ha * 2, d = m.hb * 2;
  if (m.t === "table") { B(0, .73, 0, w, .06, d, BOISC, { mat: 3 }); for (const i of [-1, 1]) for (const j of [-1, 1]) B(i * (m.ha - .08), .35, j * (m.hb - .08), .07, .7, .07, BOIS, { mat: 3 }); B(.2, .82, .05, .22, .12, .22, 0xb9b3a4); B(-.3, .79, -.1, .3, .05, .2, 0x6f7f8a); for (const j of [-1, 1]) { B(j * .2, .45, j * (m.hb + .32), .42, .05, .42, BOISC, { mat: 3 }); B(j * .2, .22, j * (m.hb + .32), .36, .44, .36, BOIS, { mat: 3 }); } }
  else if (m.t === "etagere") { const X = w < d, L = Math.max(w, d), e = Math.min(w, d); for (const s of [-1, 1]) X ? B(0, m.h / 2, s * (L / 2 - .03), e, m.h, .05, BOIS, { mat: 3 }) : B(s * (L / 2 - .03), m.h / 2, 0, .05, m.h, e, BOIS, { mat: 3 });
    for (let k = 0; k < 5; k++) { const yy = .08 + k * (m.h - .12) / 4; X ? B(0, yy, 0, e, .04, L, BOISC, { mat: 3 }) : B(0, yy, 0, L, .04, e, BOISC, { mat: 3 }); if (k < 4) for (let i = 0; i < 3; i++) if (q() < .7) { const u = (i - 1) * L * .3, hh = .16 + q() * .2, c = [0x7a3b33, 0x41584a, 0x3f5670, 0xb9a06a, 0x8c8478][(q() * 5) | 0]; X ? B(0, yy + hh / 2 + .02, u, e * .7, hh, L * .2, c) : B(u, yy + hh / 2 + .02, 0, L * .2, hh, e * .7, c); } } }
  else if (m.t === "comptoir") { B(0, .48, 0, w, .96, d, 0x5b4a39, { mat: 3 }); B(0, .99, 0, w + .12, .06, d + .14, 0x2f3338, { mat: 6 }); B(w * .25, 1.14, 0, .36, .24, .34, 0x3a3f46, { mat: 6 }); B(w * .25, 1.3, -.06, .3, .1, .05, 0x9fd0c0, { mat: 7 }); B(-w * .2, 1.08, .05, .3, .12, .22, 0xb9b3a4); }
  else if (m.t === "lit") { B(0, .16, 0, w, .22, d, BOIS, { mat: 3 }); B(0, .36, 0, w - .06, .2, d - .06, 0xd3cdbf); B(-.05, .5, 0, w * .62, .1, d - .04, [0x4a5a70, 0x7a3b33, 0x55604a][(q() * 3) | 0]); B(w / 2 - .22, .5, 0, .34, .12, d * .6, 0xe9e4d8); B(w / 2 - .02, .5, 0, .06, .9, d, BOIS, { mat: 3 }); }
  else if (m.t === "palette") { for (let k = 0; k < 2; k++) { for (const j of [-1, 0, 1]) B(0, .05 + k * .16, j * (m.hb - .08), w, .09, .1, BOIS, { mat: 3 }); for (let i = -3; i <= 3; i++) B(i * w / 7, .13 + k * .16, 0, w / 9, .03, d, BOISC, { mat: 3 }); } B(-.1, .62, 0, w * .7, .56, d * .8, 0x9a7a4c, { mat: 3 }); B(.3, .46, .1, .3, .3, .3, 0x4a5a70, { mat: 6 }); }
  else { B(0, .86, 0, w, .08, d, BOISC, { mat: 3 }); for (const i of [-1, 1]) B(i * (m.ha - .06), .42, 0, .08, .84, d - .06, ACIER, { mat: 6 }); B(0, .3, 0, w - .2, .04, d - .1, ACIER, { mat: 6 }); B(w * .3, 1, 0, .2, .2, .16, 0x7a3b33, { mat: 6 }); B(-w * .2, .95, .05, .4, .1, .12, 0x8c9299, { mat: 6 }); }
}
// Clôture en bois : poteaux, lisses, lattes inégales.
export function cloture(A, b) {
  const X = b.hx < b.hz, L = (X ? b.hz : b.hx) * 2, n = Math.max(1, Math.round(L / 1.7)), q = rng((b.x * 5 + b.z * 3) | 0);
  for (let i = 0; i <= n; i++) { const u = (i / n - .5) * L, px = X ? b.x : b.x + u, pz = X ? b.z + u : b.z, y = height(px, pz); A.box(px, y + .6, pz, .12, 1.25, .12, 0x6a5440, { mat: 3 });
    if (i < n) { const u2 = ((i + .5) / n - .5) * L, mx = X ? b.x : b.x + u2, mz = X ? b.z + u2 : b.z, y2 = height(mx, mz), dy = Math.atan2(height(X ? b.x : b.x + u + L / n, X ? b.z + u + L / n : b.z) - y, L / n); for (const hh of [.4, .92]) X ? A.box(mx, y2 + hh, mz, .05, .1, L / n, 0x7d6650, { mat: 3, rx: -dy }) : A.box(mx, y2 + hh, mz, L / n, .1, .05, 0x7d6650, { mat: 3, rz: dy });
      for (let k = 0; k < 6; k++) { const t = (k + .5) / 6, ux = X ? b.x + .04 : b.x + u + t * L / n, uz = X ? b.z + u + t * L / n : b.z + .04, hh = .95 + q() * .16; if (q() < .93) A.box(ux, height(ux, uz) + hh / 2 + .08, uz, X ? .03 : .16, hh, X ? .16 : .03, [0x8c745c, 0x7d6650, 0x968068][(q() * 3) | 0], { mat: 3 }); } } }
}

import { TEL } from "./leger.js";
// L'île affichée : sol, mer, ville, végétation, ciel.
import * as T from "./lib/three.module.js";
import { height, HALF, CELL, N, TX, TZ, ROAD, ROUTES, BLOCKS, boxes, rounds, objets, buissons, rng, QG, SENTIERS, LIEUX, BATIS, ZONE, details } from "./carte.js";
import { immeuble, batisse, cloture } from "./batis.js";
import { zone } from "./zone.js";
import { rochers, essences, sousBois, poteaux, grue } from "./nature.js";
import { arbres, ESSENCES_REELLES, semis, foule, FOULE } from "./arbres.js";
import { Amas, paint, paintQG, planQG, monde, temps, grain, AIR, SOLEIL, ATMOS } from "./materiau.js";

const UP = new T.Vector3(0, 1, 0), Mat = (x, y, z, ry = 0, s = 1, sy = s) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromAxisAngle(UP, ry), new T.Vector3(s, sy, s));
const VILLE = [-48, -38, 156]; // coin x, coin z, côté : zone peinte plus finement

/* ---------- Sol peint ---------- */
function base() { // couleurs selon la hauteur et la pente, et part d'herbe
  const S = 1024, a = document.createElement("canvas"), h = document.createElement("canvas"); a.width = a.height = h.width = h.height = S; const g = a.getContext("2d"), gh = h.getContext("2d"), im = g.createImageData(S, S), ih = gh.createImageData(S, S), C = (h) => [h >> 16, (h >> 8) & 255, h & 255];
  const sand = C(0xd8c69a), wet = C(0xa9966e), grass = C(0x6b9442), dark = C(0x44753a), dry = C(0x98a056), rock = C(0x8b8379), neige = C(0xeef1f4), fond = C(0x0d5870), roc2 = C(0x6e6c70), foret = C(0x38683a), mix = (p, q, t) => p.map((v, i) => v + (q[i] - v) * Math.max(0, Math.min(1, t)));
  for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) {
    const x = (i + .5) / S * 2 * HALF - HALF, z = (j + .5) / S * 2 * HALF - HALF, h = height(x, z), s = Math.hypot(height(x + 2, z) - h, height(x, z + 2) - h) / 2, o = (j * S + i) * 4;
    const w = Math.sin(x * .045 + Math.sin(z * .06) * 2), w2 = Math.sin(z * .083 + Math.sin(x * .05) * 1.7), gk = Math.max(0, Math.min(1, (h - 1.45 + w2 * .25) * 2.2)), alt = Math.max(0, Math.min(1, (h - 30 + w * 5) / 14)), ng = Math.max(0, Math.min(1, (h - 54 + w2 * 4) / 6)) * Math.max(0, Math.min(1, 1.5 - s * 1.1)), rk = Math.max(Math.max(0, Math.min(1, (s - .5) * 3.4)), alt * .85);
    let c = mix(wet, sand, h / .7); c = mix(c, mix(mix(grass, dark, .45 + .5 * w), dry, w2 * .5 - .1), gk); c = mix(c, foret, gk * Math.max(0, Math.min(.55, (h - 6) / 22)) * (.6 + .4 * w)); c = mix(c, mix(rock, roc2, alt * (.5 + .5 * w2)), rk); c = mix(c, neige, ng); c = mix(c, fond, (-1.2 - h) / 3); for (let k = 0; k < 3; k++) { im.data[o + k] = c[k]; ih.data[o + k] = k ? 0 : 255 * gk * (1 - rk) * (1 - ng); } im.data[o + 3] = ih.data[o + 3] = 255;
  }
  g.putImageData(im, 0, 0); gh.putImageData(ih, 0, 0); return [a, h];
}
// Peint une vue carrée du sol. masque : rouge = herbe, vert = goudron, bleu = dalles.
function peindre(src, S, x0, z0, side, masque) {
  const b = document.createElement("canvas"); b.width = b.height = S; const q = b.getContext("2d"), k = S / side, C = masque ? { terre: "#000", route: "#0f0", dalle: "#00f", pelouse: "#f00", cour: "#00f", sable: "#0ff" } : { terre: "#9a8a6a", route: "#3f4147", dalle: "#a9a59c", pelouse: "#638e40", cour: "#a39b8c", sable: "#8f877b" };
  q.imageSmoothingQuality = "high"; q.scale(k, k); q.translate(-x0, -z0); q.drawImage(src, -HALF, -HALF, 2 * HALF, 2 * HALF); q.lineJoin = q.lineCap = "round";
  const line = (pts, w, c, dash = []) => { q.beginPath(); pts.forEach((p, i) => (i ? q.lineTo(...p) : q.moveTo(...p))); q.lineWidth = w; q.strokeStyle = c; q.setLineDash(dash); q.stroke(); };
  for (const r of SENTIERS) line(r, 4.4, masque ? "#000" : "#9c8a66"); if (!masque) for (const r of SENTIERS) line(r, 2.6, "#b3a27c"); for (const l of LIEUX) if (/Brisants|Cuves/.test(l.nom)) { q.fillStyle = masque ? "#00000090" : "#cdb98a70"; q.beginPath(); q.arc(l.x, l.z, l.r * .7, 0, 7); q.fill(); }
  for (const r of ROUTES) line(r, 9.8, C.terre); for (const r of ROUTES) line(r, 7.6, C.route);
  const [a0, a1, c0, c1] = [TX[0], TX.at(-1), TZ[0], TZ.at(-1)], P = ROAD + 2.4; q.fillStyle = C.dalle; q.fillRect(a0 - P, c0 - P, a1 - a0 + 2 * P, c1 - c0 + 2 * P); q.lineCap = "butt";
  const st = [...TX.map((x) => [[x, c0 - ROAD], [x, c1 + ROAD]]), ...TZ.map((z) => [[a0 - ROAD, z], [a1 + ROAD, z]])]; if (!masque) for (const s of st) line(s, ROAD * 2 + .5, "#8f8b86"); for (const s of st) line(s, ROAD * 2, C.route);
  for (const b2 of BLOCKS) { q.fillStyle = b2.type === "parc" || b2.type === "maisons" ? C.pelouse : C.cour; q.fillRect(b2.x - 13, b2.z - 13, 26, 26); if (!masque) { q.strokeStyle = "#a49c90"; q.lineWidth = .3; q.setLineDash([]); q.strokeRect(b2.x - 13, b2.z - 13, 26, 26); } if (b2.type === "parc") { q.fillStyle = C.sable; q.beginPath(); q.arc(b2.x, b2.z, 6.6, 0, 7); q.fill(); line([[b2.x - 13, b2.z], [b2.x + 13, b2.z]], 2, C.sable); line([[b2.x, b2.z - 13], [b2.x, b2.z + 13]], 2, C.sable); } if (b2.type === "maisons") { line([[b2.x - 13, b2.z], [b2.x + 13, b2.z]], 2.2, C.cour); line([[b2.x, b2.z - 13], [b2.x, b2.z + 13]], 2.2, C.cour); } }
  if (masque) { q.fillStyle = "#000"; for (const o of boxes) if (o.kind !== "objet") q.fillRect(o.x - o.hx - .3, o.z - o.hz - .3, o.hx * 2 + .6, o.hz * 2 + .6); return b; }
  for (const r of ROUTES) { line(r, 7.2, "#00000014"); line(r, 2.4, "#ffffff0a"); for (const s of [0]) line(r, .2, "#c9b25ab0", [2.4, 3.2]); }
  { const R = rng(55); for (const r of ROUTES) for (let i = 2; i < r.length - 1; i += 2) { const [x, z] = r[i], a = Math.atan2(r[i + 1][1] - z, r[i + 1][0] - x); q.save(); q.translate(x, z); q.rotate(a); if (R() < .5) { q.fillStyle = R() < .5 ? "#2f313690" : "#55575c70"; q.fillRect(-2 - R() * 3, -3 + R() * 3, 2 + R() * 4, 1 + R() * 2); } q.strokeStyle = "#1c1d2090"; q.lineWidth = .06; q.setLineDash([]); q.beginPath(); let cx = -3, cz = (R() - .5) * 5; q.moveTo(cx, cz); for (let k = 0; k < 6; k++) { cx += R() * 1.6; cz += (R() - .5) * 1.2; q.lineTo(cx, cz); } q.stroke(); q.restore(); }
    q.strokeStyle = "#8f8b8380"; q.lineWidth = .05; q.setLineDash([]); q.beginPath(); for (let x = TX[0] - P; x < TX[3] + P; x += 1.5) { q.moveTo(x, TZ[0] - P); q.lineTo(x, TZ[3] + P); } for (let z = TZ[0] - P; z < TZ[3] + P; z += 1.5) { q.moveTo(TX[0] - P, z); q.lineTo(TX[3] + P, z); } q.stroke();
    for (const s of st) line(s, ROAD * 2, "#3f4147"); for (const s of st) { line(s, ROAD * 2 + .3, "#c9c5bb", []); line(s, ROAD * 2, "#3f4147"); line(s, 5.2, "#00000018"); }
    for (const x of TX) for (const z of TZ) for (const [dx, dz] of [[12 + R() * 14, 1.8], [1.8, 12 + R() * 14]]) { q.fillStyle = "#2b2c30"; q.beginPath(); q.arc(x + dx, z + dz, .42, 0, 7); q.fill(); q.strokeStyle = "#5b5d62"; q.lineWidth = .07; q.stroke(); q.fillStyle = R() < .5 ? "#33353a90" : "#4c4e5380"; q.fillRect(x + dx * (dz < 2 ? 1 : -.4) - 2, z + dz * (dx < 2 ? 1 : -.4) - 1.6, 3 + R() * 3, 1.4 + R() * 2); } }
  for (let i = 0; i < 3; i++) { for (const x of TX) { line([[x, TZ[i] + 7.5], [x, TZ[i + 1] - 7.5]], .18, "#d8d2c2c0", [2.4, 2.4]); for (const s of [-4.2, 4.2]) line([[x + s, TZ[i] + 7.5], [x + s, TZ[i + 1] - 7.5]], .12, "#d8d2c270"); } for (const z of TZ) { line([[TX[i] + 7.5, z], [TX[i + 1] - 7.5, z]], .18, "#d8d2c2c0", [2.4, 2.4]); for (const s of [-4.2, 4.2]) line([[TX[i] + 7.5, z + s], [TX[i + 1] - 7.5, z + s]], .12, "#d8d2c270"); } }
  q.fillStyle = "#d8d2c2b0"; for (const x of TX) for (const z of TZ) for (let i = -3.85; i <= 3.9; i += 1.1) { q.fillRect(x + i - .3, z - 7.2, .6, 2); q.fillRect(x + i - .3, z + 5.2, .6, 2); q.fillRect(x - 7.2, z + i - .3, 2, .6); q.fillRect(x + 5.2, z + i - .3, 2, .6); }
  // Ombre douce au pied des murs : les bâtiments sont posés, pas collés.
  q.fillStyle = "#1a203012"; for (const o of boxes) if (/bat|conteneur|mur/.test(o.kind)) for (let e = .15; e < 1.3; e += .22) q.fillRect(o.x - o.hx - e, o.z - o.hz - e, o.hx * 2 + 2 * e, o.hz * 2 + 2 * e);
  return b;
}
const toile = (c, srgb, aniso) => { const t = new T.CanvasTexture(c); if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = aniso; t.flipY = false; return t; };

/* ---------- Bâtiments ---------- */
const VITRE = [0x27465a, 0x2f556b, 0x21394b, 0x3a6076], CREME = 0xe3dccb, GRIS = 0x7f7b76, SOMBRE = 0x2a3038, BOIS = 0x6f4e33, TUILES = [0x9a5038, 0x86452f, 0x4b525c, 0x6d4a38], ENSEIGNE = [0x8a3b33, 0xa3772e, 0x33513f, 0x6e4a5a, 0x2c3f5c];
function batiment(A0, b, r, M, D) {
  let A = D || A0;
  const w = b.hx * 2, d = b.hz * 2, gy = height(b.x, b.z), H = b.y1 - gy, mur = b.color, clair = new T.Color(mur).lerp(new T.Color(0xffffff), .45), fonce = new T.Color(mur).multiplyScalar(.68), any = (a) => a[(r() * a.length) | 0], maison = !!b.pente, tour = H > 14, brique = r() < .4;
  // F(côté) pose des boîtes le long d'une façade : u le long du mur, y hauteur, o sortie du mur
  const F = (s) => { const sg = s < 2 ? 1 : -1, al = s % 2 ? d : w, of = s % 2 ? b.hx : b.hz; return { al, box: (u, y, o, bw, bh, t, c, k = {}) => s % 2 ? A.box(b.x + sg * (of + o), y, b.z + u, t, bh, bw, c, k) : A.box(b.x + u, y, b.z + sg * (of + o), bw, bh, t, c, k), pan: (u, y, o, bw, bh, c, mat, ao) => A.add(new T.PlaneGeometry(bw, bh), c, new T.Matrix4().makeRotationY(s * Math.PI / 2).setPosition(s % 2 ? b.x + sg * (of + o) : b.x + u, y, s % 2 ? b.z + u : b.z + sg * (of + o)), mat, ao) }; };
  A.box(b.x, (b.y0 + b.y1) / 2, b.z, w, b.y1 - b.y0, d, mur, { mat: brique ? 2 : 1, ao: .72 });
  if (D) A0.box(b.x, (b.y0 + b.y1) / 2, b.z, w - .64, b.y1 - b.y0, d - .64, 0x161b22);
  for (const x of [-1, 1]) for (const z of [-1, 1]) A.box(b.x + x * (b.hx - .12), gy + H / 2 - .4, b.z + z * (b.hz - .12), .5, H + .8, .5, clair, { mat: 1, ao: .7 });
  A.box(b.x, gy + .1, b.z, w + .22, 1.1, d + .22, GRIS, { mat: 2, ao: .6 });
  const etages = []; for (let y = 0; y + 2.9 < H + .3; y += 3.2) etages.push(y);
  const bande = tour && r() < .45, balcon = !maison && r() < .75, volet = any([0x2f8f86, 0x3f6fb5, 0xb5493d, 0x5d8a3a]);
  for (let s = 0; s < 4; s++) {
    const f = F(s), n = Math.max(1, Math.floor((f.al - 1.1) / 2.6)), pas = (f.al - 1.1) / n, mid = n >> 1;
    etages.forEach((e, k) => {
      if (!k && !maison) { // vitrines au rez-de-chaussée
        if (f.al < 8) { fen(f, 0, gy + 1.75, 2.2, 1.9); return; }
        f.box(0, gy + 1.75, .03, f.al - 1.6, 2.5, .1, SOMBRE); const m = Math.max(2, Math.round((f.al - 1.8) / 2.5)), p2 = (f.al - 1.8) / m; for (let i = 0; i < m; i++) { const u = (i - (m - 1) / 2) * p2, porte = i === (m >> 1) && s % 2 === 0; f.pan(u, gy + 1.75, .09, p2 - .16, porte ? 2.42 : 2.3, porte ? 0x5b9fb8 : any(VITRE), 5); if (porte) { f.box(u - .1, gy + 1.5, .12, .06, 1, .08, 0xf2d38a, { mat: 6 }); f.box(u, gy + .42, .5, p2, .28, 1, GRIS, { mat: 1 }); } }
        const c = any(ENSEIGNE); f.box(0, gy + 3.12, .16, f.al - 1.2, .5, .3, c); f.box(0, gy + 3.12, .33, f.al * .32, .24, .05, 0xffffff, { mat: 7 });
        if (s % 2 === 0) { const nb = Math.round((f.al - 1.6) / .7), lb = (f.al - 1.6) / nb; for (let i = 0; i < nb; i++) for (const [q, rx, dy] of [[.62, .38, 0], [1.26, 1.2, -.29]]) { const u = (i - (nb - 1) / 2) * lb, sg = s ? -1 : 1; A.box(b.x + u, gy + 2.78 + dy, b.z + sg * (b.hz + q), lb, .05, q < 1 ? 1.35 : .36, i % 2 ? CREME : c, { rx: sg * rx }); } }
        return;
      }
      const yy = gy + e + 1.9; if (k) f.box(0, gy + e + .02, .07, f.al + .14, .2, .14, clair, { mat: 1 });
      if (bande && k) { f.box(0, yy, .02, f.al - 1.3, 1.75, .1, SOMBRE, { mat: 6 }); for (let i = 0; i < n; i++) f.pan((i - (n - 1) / 2) * pas, yy, .08, pas - .14, 1.55, any(VITRE), 5, (x, y) => .75 + .5 * Math.max(0, Math.min(1, (y - yy + .8) / 1.6))); return; }
      for (let i = 0; i < n; i++) {
        const u = (i - (n - 1) / 2) * pas;
        if (!k && maison && i === mid && s % 2 === 0) { f.box(u, gy + 1.2, .05, 1.5, 2.6, .16, CREME); f.box(u, gy + 1.12, .1, 1.12, 2.24, .14, volet, { mat: 3 }); f.pan(u, gy + 1.75, .175, .7, .5, 0xffe3a0, 7); f.box(u + .4, gy + 1.05, .2, .1, .1, .1, 0xf2d38a, { mat: 6 }); f.box(u, gy + .08, .62, 2, .3, 1.2, GRIS, { mat: 1 }); f.box(u, gy + 2.72, .6, 2.1, .14, 1.3, any(TUILES), { mat: 4 }); for (const z of [-.9, .9]) f.box(u + z, gy + 1.4, 1.1, .12, 2.6, .12, CREME); continue; }
        fen(f, u, yy, 1.25, 1.5); if (maison) for (const z of [-.86, .86]) f.box(u + z, yy, .07, .42, 1.62, .08, volet, { mat: 3 });
        if (maison && k && i % 2 === 0) { f.box(u, yy - .98, .24, 1.3, .26, .34, BOIS, { mat: 3 }); for (let q = -2; q < 3; q++) A.add(new T.IcosahedronGeometry(.17, 0), any([0xff6f91, 0xffd23f, 0x4fae4a, 0xffffff]), s % 2 ? Mat(b.x + (s < 2 ? 1 : -1) * (b.hx + .26), yy - .78, b.z + u + q * .26) : Mat(b.x + u + q * .26, yy - .78, b.z + (s < 2 ? 1 : -1) * (b.hz + .26))); }
        if (balcon && k && i % 3 === 1) { f.box(u, yy - 1.12, .6, 2.1, .16, 1.2, clair, { mat: 1 }); f.box(u, yy - .16, 1.17, 2.1, .08, .08, SOMBRE, { mat: 6 }); for (const z of [-1, 1]) f.box(u + z, yy - .16, .6, .08, .08, 1.2, SOMBRE, { mat: 6 }); f.pan(u, yy - .62, 1.17, 2, .8, 0x9fd3de, 5); for (const z of [-1, 0, 1]) f.box(u + z, yy - .6, 1.17, .07, .95, .07, SOMBRE, { mat: 6 }); }
      }
    });
  }
  function fen(f, u, y, fw, fh) { const v = any(VITRE); f.pan(u, y, .03, fw, fh, v, 5, (a, yy) => .7 + .6 * Math.max(0, Math.min(1, (yy - y + fh / 2) / fh))); for (const z of [-1, 1]) f.box(u + z * (fw / 2 + .05), y, .06, .13, fh + .22, .16, CREME); f.box(u, y + fh / 2 + .06, .08, fw + .36, .17, .22, CREME); f.box(u, y - fh / 2 - .08, .13, fw + .46, .15, .34, clair, { mat: 1 }); f.box(u, y, .04, .07, fh, .06, CREME); f.box(u, y + fh * .14, .04, fw, .07, .06, CREME); }
  A = A0;
  if (maison) {
    const X = b.pente.ax === "x", hw = X ? b.hx : b.hz, hl = X ? b.hz : b.hx, h = b.pente.h, an = Math.atan2(h, hw), dep = .55, L = Math.hypot(hw + dep, (hw + dep) * h / hw), tu = any(TUILES);
    const tri = new T.BufferGeometry(); { const q = [], z = hl; for (const s of [1, -1]) q.push(...(s > 0 ? [-hw, 0, z, hw, 0, z, 0, h, z] : [hw, 0, -z, -hw, 0, -z, 0, h, -z])); tri.setAttribute("position", new T.Float32BufferAttribute(q, 3)); tri.computeVertexNormals(); } A.add(tri, mur, Mat(b.x, b.y1, b.z, X ? 0 : Math.PI / 2), brique ? 2 : 1);
    for (const s of [-1, 1]) { const o = s * (hw + dep) / 2, y = b.y1 + h - (hw + dep) / 2 * h / hw + .03, k = X ? { rz: -s * an } : { rx: s * an }; if (X) { A.box(b.x + o, y, b.z, L, .2, hl * 2 + 1.1, tu, { ...k, mat: 4 }); A.box(b.x + s * (hw + dep), b.y1 - dep * h / hw, b.z, .16, .26, hl * 2 + 1.16, CREME); } else { A.box(b.x, y, b.z + o, hl * 2 + 1.1, .2, L, tu, { ...k, mat: 4 }); A.box(b.x, b.y1 - dep * h / hw, b.z + s * (hw + dep), hl * 2 + 1.16, .26, .16, CREME); }
      for (const e of [-1, 1]) X ? A.box(b.x + o, y + .03, b.z + e * (hl + .56), L, .3, .1, CREME, k) : A.box(b.x + e * (hl + .56), y + .03, b.z + o, .1, .3, L, CREME, k); }
    X ? A.box(b.x, b.y1 + h + .1, b.z, .4, .22, hl * 2 + 1.1, tu, { mat: 4 }) : A.box(b.x, b.y1 + h + .1, b.z, hl * 2 + 1.1, .22, .4, tu, { mat: 4 });
    { const cx = b.x + (X ? hw * .45 : hl * .5), cz = b.z + (X ? hl * .5 : hw * .45); A.box(cx, b.y1 + h * .8, cz, .8, h * 1.1, .8, 0xc96f52, { mat: 2 }); A.box(cx, b.y1 + h * 1.37, cz, 1, .2, 1, GRIS); }
  } else {
    A.box(b.x, b.y1 - .03, b.z, w - .5, .1, d - .5, 0xb8b2a8, { mat: 1 }); for (const s of [-1, 1]) { A.box(b.x + s * (b.hx - .05), b.y1 + .1, b.z, .5, .62, d + .5, clair, { mat: 1 }); A.box(b.x, b.y1 + .1, b.z + s * (b.hz - .05), w + .5, .62, .5, clair, { mat: 1 }); A.box(b.x + s * (b.hx + .1), b.y1 - .4, b.z, .24, .2, d + .44, fonce); A.box(b.x, b.y1 - .4, b.z + s * (b.hz + .1), w + .44, .2, .24, fonce); }
  }
}

// Amas qui met de côté les petites pièces (cadres, barreaux, moulures) : elles ne sont dessinées que de près.
class AmasTri extends Amas {
  petit = new Amas();
  add(g, color, m, mat = 0, ao = null) { if (!g.boundingBox) g.computeBoundingBox(); const b = g.boundingBox, d = [b.max.x - b.min.x, b.max.y - b.min.y, b.max.z - b.min.z].sort((u, v) => v - u); if ((d[0] < 1.3 && d[1] < .5) || (d[1] < .17 && d[0] < 5)) { this.petit.add(g, color, m, mat, ao); return this; } return super.add(g, color, m, mat, ao); }
}
function ville(scene, M) {
  const qg = { A: new AmasTri() }, proc = new Amas(), r = rng(8), chunks = new Map(), at = (x, z) => { const k = x > -48 && x < 108 && z > -38 && z < 118 ? "v" + Math.floor((x + 48) / 52) + Math.floor((z + 38) / 52) : "c" + Math.floor((x + HALF) / 134) + "_" + Math.floor((z + HALF) / 134); chunks.has(k) || chunks.set(k, new AmasTri()); return chunks.get(k); };
  for (const b of boxes) {
    const A = at(b.x, b.z), w = b.hx * 2, d = b.hz * 2, h = b.y1 - b.y0, y = (b.y0 + b.y1) / 2;
    if (b.kind === "caisse") { /* vraies caisses : voir le semis plus bas */ }
    else if (b.kind === "conteneur") { const L = w > d, m = new T.Matrix4().makeRotationY(L ? 0 : Math.PI / 2).setPosition(b.x, Math.max(b.y0, b.y1 - 3), b.z).multiply(new T.Matrix4().makeScale(Math.max(w, d), Math.min(h, 3), Math.min(w, d))); if (h > 3.2) A.box(b.x, b.y0 + .5, b.z, w - .1, 1.1, d - .1, SOMBRE); A.modele(M.fixe("conteneur"), m, b.color); }
    else if (b.bt) { if (b.plein) immeuble(A, b, r, M, { F: b.y1 - b.y0 >= 3 && Math.hypot(b.x - ZONE.x, b.z - ZONE.z) < ZONE.r ? proc : null }); }
    else if (b.cloture) cloture(A, b);
    else if (b.kind === "bat" && b.x === QG.x && b.z === QG.z) { qg.b = b; immeuble(qg.A, b, r, M); }
    else if (b.kind === "bat") { const z = Math.hypot(b.x - ZONE.x, b.z - ZONE.z) < ZONE.r && b.style !== "moderne" ? proc : null; b.pente ? batiment(A, b, r, M, z) : immeuble(A, b, r, M, { F: z }); }
    else if (b.kind === "mur" && b.vieux) { A.box(b.x, y, b.z, w, h, d, b.color, { mat: 2, ao: .7 }); A.box(b.x, b.y1 + .04, b.z, w + .12, .12, d + .12, 0x8c7a66, { mat: 3 }); if (h > 2) A.box(b.x, b.y0 + 1.3, b.z, w + .1, .6, d + .1, 0x9a8f80, { mat: 1 }); }
    else if (b.kind === "toit" && b.vieux) { A.box(b.x, y, b.z, w, h, d, b.color, { mat: 3 }); for (let i = -w / 2 + .5; i < w / 2; i += 1.1) A.box(b.x + i, b.y1 + .05, b.z, .5, .1, d + .16, new T.Color(b.color).multiplyScalar(.8).getHex(), { mat: 3 }); }
    else if (b.kind === "mur") { A.box(b.x, y, b.z, w, h, d, 0xb9c4cc, { mat: 1, ao: .7 }); const L = Math.max(w, d); for (let i = -L / 2 + .4; i < L / 2; i += .8) w > d ? A.box(b.x + i, y, b.z, .22, h, d + .16, 0x9fadb8, { mat: 6 }) : A.box(b.x, y, b.z + i, w + .16, h, .22, 0x9fadb8, { mat: 6 }); }
    else if (b.kind === "toit") { A.box(b.x, y, b.z, w, h, d, b.color, { mat: 1 }); for (let i = -w / 2 + .4; i < w / 2; i += .8) A.box(b.x + i, b.y1, b.z, .22, .14, d + .1, 0xd9553f); A.box(b.x, b.y0 - .1, b.z + d / 2 - .3, w, .5, .3, ENSEIGNE[1]); }
  }
  const dedans = new Map(), ati = (x, z) => { const k = Math.floor(x / 26) + "_" + Math.floor(z / 26); dedans.has(k) || dedans.set(k, new Amas()); return dedans.get(k); }; // intérieurs à part : masqués de loin
  for (const B of BATIS) batisse(at(B.x, B.z), B, boxes.filter((b) => b.bt === B), r, M, ati(B.x, B.z));
  poteaux(at); grue(at);
  for (const o of objets) at(o.x, o.z).modele(M.fixe(o.m), Mat(o.x, o.y, o.z, o.a));
  for (const o of rounds) if (o.kind === "cuve") { const A = at(o.x, o.z), y = height(o.x, o.z), H = o.y1 - y; A.add(new T.CylinderGeometry(o.r, o.r, H, 20), 0xd9dde2, new T.Matrix4().makeTranslation(o.x, y + H / 2 - .2, o.z), 6); for (const k of [.25, .6, .92]) A.add(new T.CylinderGeometry(o.r + .06, o.r + .06, .22, 20), 0xe0603f, new T.Matrix4().makeTranslation(o.x, y + H * k, o.z), 1); A.add(new T.CylinderGeometry(.5, o.r, .7, 20), 0xb9c0c8, new T.Matrix4().makeTranslation(o.x, y + H + .15, o.z), 6); A.box(o.x + o.r + .2, y + H / 2, o.z, .12, H, .5, SOMBRE, { mat: 6 }); }
    else if (o.kind === "puits") { const A = at(o.x, o.z), y = height(o.x, o.z); A.add(new T.CylinderGeometry(1.5, 1.6, 1.1, 14), 0xa39a8e, new T.Matrix4().makeTranslation(o.x, y + .5, o.z), 2); A.add(new T.CylinderGeometry(1.15, 1.15, .1, 14), 0x1c2a33, new T.Matrix4().makeTranslation(o.x, y + 1.02, o.z), 1); for (const s of [-1, 1]) A.box(o.x + s * 1.3, y + 1.9, o.z, .2, 2, .2, BOIS, { mat: 3 }); A.box(o.x, y + 3, o.z, 3.4, .16, 1.8, 0x8a6a4a, { mat: 3, rx: .2 }); }
  for (const o of rounds) if (o.kind === "fontaine") { const A = at(o.x, o.z), y = height(o.x, o.z), P = new T.Matrix4().makeTranslation(o.x, y, o.z), tour = (pts, c, mat, n = 40) => A.add(new T.LatheGeometry(pts.map(([r, h]) => new T.Vector2(r, h)), n), c, P, mat), PIERRE = 0xb9b1a3, EAU = 0x3f9fb4;
    tour([[0, 0], [3.3, 0], [3.3, .12], [3.18, .16], [3.14, .62], [3.24, .68], [3.28, .8], [3.2, .88], [2.92, .88], [2.86, .8], [2.82, .3], [0, .3]], PIERRE, 8); // margelle moulurée
    for (let k = 0; k < 8; k++) { const a = k * .785; A.box(o.x + Math.cos(a) * 3.26, y + .45, o.z + Math.sin(a) * 3.26, .16, .82, .5, 0xa8a094, { mat: 8, ry: -a }); }
    A.add(new T.CylinderGeometry(2.84, 2.84, .06, 40), EAU, new T.Matrix4().makeTranslation(o.x, y + .72, o.z), 5);
    tour([[0, .3], [.62, .3], [.6, .42], [.44, .5], [.36, .9], [.3, 1.5], [.4, 1.62], [.34, 1.7], [.28, 2.05], [.5, 2.2], [1.25, 2.42], [1.42, 2.5], [1.42, 2.58], [1.3, 2.58], [1.22, 2.5], [.2, 2.38], [0, 2.38]], PIERRE, 8); // fût et vasque haute
    A.add(new T.CylinderGeometry(1.22, 1.22, .04, 32), EAU, new T.Matrix4().makeTranslation(o.x, y + 2.53, o.z), 5);
    tour([[0, 2.38], [.2, 2.38], [.16, 2.7], [.24, 2.8], [.2, 2.9], [.1, 3.08], [.16, 3.16], [0, 3.3]], PIERRE, 8, 16); }
  for (const x of TX) for (const z of TZ) { const X = x + 5.9, Z = z + 5.9; at(X, Z).modele(M.fixe("reverbere"), Mat(X, height(X, Z), Z, -2.36)); }
  // sphère englobante sans les points rejetés au loin (sinon le morceau n'est jamais écarté du champ) ; l : morceaux masqués selon la distance
  const morceaux = [], cerne = (g) => { const P = g.attributes.position, b = new T.Box3(), v = new T.Vector3(); let n = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (Math.abs(v.x) < 5e3 && Math.abs(v.z) < 5e3 && Math.abs(v.y) < 5e3) { b.expandByPoint(v); n++; } } if (!n) return g.computeBoundingSphere(); const c = b.getCenter(new T.Vector3()); let r = 0; for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (Math.abs(v.x) < 5e3 && Math.abs(v.z) < 5e3 && Math.abs(v.y) < 5e3) r = Math.max(r, v.distanceToSquared(c)); } g.boundingSphere = new T.Sphere(c, Math.sqrt(r)); g.boundingBox = b; };
  for (const [A, int] of [...[...chunks.values()].flatMap((A) => [[A, 0], [A.petit, 2]]), ...[...dedans.values()].map((A) => [A, 1])]) { if (!A.p.length) continue; const m = new T.Mesh(A.geometry(), paint); cerne(m.geometry); m.castShadow = !int; m.receiveShadow = true; m.userData.int = int; scene.add(m); morceaux.push(m); }
  { const m = new T.Mesh(proc.geometry(), paint); m.castShadow = false; m.receiveShadow = true; scene.add(m); qg.proc = m; }
  // Le quartier général se coupe à la hauteur gagnée ; un chantier coiffe le dernier étage.
  const b = qg.b, m = new T.Mesh(qg.A.geometry(), paintQG); m.castShadow = m.receiveShadow = true; scene.add(m); if (qg.A.petit.p.length) { const pm = new T.Mesh(qg.A.petit.geometry(), paintQG); cerne(pm.geometry); pm.receiveShadow = true; pm.userData.int = 2; scene.add(pm); morceaux.push(pm); }
  const C = new Amas(), w = b.hx * 2, d = b.hz * 2, BETON = 0xb8b2a8, ROUILLE = 0x8a4a2f, JAUNE = 0xffc62e, TUBE = 0x5a6170;
  C.box(0, .04, 0, w - .2, .2, d - .2, BETON, { mat: 1 }); for (const s of [-1, 1]) { C.box(s * (b.hx - .2), .42, 0, .4, .6, d, 0xa9a39a, { mat: 2 }); C.box(0, .42, s * (b.hz - .2), w, .6, .4, 0xa9a39a, { mat: 2 }); }
  for (let i = -3; i <= 3; i++) for (const s of [-1, 1]) { C.box(i * (w - 1) / 6, 1.05 + (i * i % 3) * .2, s * (b.hz - .45), .09, 1.5 + (i * i % 3) * .4, .09, ROUILLE, { mat: 6 }); C.box(s * (b.hx - .45), 1.05 + ((i + 5) % 3) * .2, i * (d - 1) / 6, .09, 1.5 + ((i + 5) % 3) * .4, .09, ROUILLE, { mat: 6 }); }
  for (const s of [-1, 1]) { for (let i = -2; i <= 2; i++) { C.box(i * (w + .6) / 4, -.6, s * (b.hz + .75), .11, 3.9, .11, TUBE, { mat: 6 }); C.box(i * (w + .6) / 4, -.6, s * (b.hz + 1.65), .11, 3.9, .11, TUBE, { mat: 6 }); }
    for (const y of [-2.4, .8]) { C.box(0, y, s * (b.hz + 1.2), w + .9, .1, 1.05, 0xc98d4c, { mat: 3 }); C.box(0, y + 1, s * (b.hz + 1.68), w + .9, .08, .08, JAUNE, { mat: 6 }); } }
  C.box(-3.2, .55, 2.6, 1.6, .8, 1.2, 0xc98d4c, { mat: 3 }); C.box(-3.2, 1.2, 2.4, 1.1, .5, 1, 0xa9743d, { mat: 3 }); C.box(3.4, .34, -3, 2.2, .4, 1.3, 0x9aa3ad, { mat: 1 }); C.box(2.2, .5, 3.6, .7, .7, .7, 0x4f7fb5, { mat: 6 });
  C.box(4.6, 4.2, -4.6, .34, 8.2, .34, JAUNE, { mat: 6 }); C.box(1.6, 8.1, -4.6, 9.4, .3, .3, JAUNE, { mat: 6 }); C.box(6.6, 7.7, -4.6, 1.2, .9, .9, 0x4a4f5c, { mat: 1 }); C.box(-2.4, 6.3, -4.6, .05, 3.4, .05, 0x2c2c34); C.box(-2.4, 4.4, -4.6, 1.1, .5, 1.1, BETON, { mat: 1 });
  const cap = new T.Mesh(C.geometry(), paint); cap.castShadow = cap.receiveShadow = true; cap.position.set(b.x, b.y1, b.z); scene.add(cap);
  return { plan: planQG, cap, sol: height(b.x, b.z), haut: b.y1, proc: qg.proc, morceaux, tour: m };
}

/* ---------- Végétation ---------- */
function feuillage() {
  const S = 256, c = document.createElement("canvas"); c.width = c.height = S; const g = c.getContext("2d"), r = rng(5); g.clearRect(0, 0, S, S);
  for (let i = 0; i < 95; i++) { const a = r() * 6.283, d = Math.sqrt(r()) * 96 * (1 - i / 260), x = 128 + Math.cos(a) * d, y = 128 + Math.sin(a) * d, l = 21 + r() * 15, v = 128 + i * .9 + r() * 40; g.save(); g.translate(x, y); g.rotate(a + (r() - .5) * 1.6); g.fillStyle = `rgb(${v},${v},${v})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * .75, l, 0); g.quadraticCurveTo(0, l * .75, -l, 0); g.fill(); g.strokeStyle = `rgb(${v + 35},${v + 35},${v + 35})`; g.lineWidth = 1.5; g.beginPath(); g.moveTo(-l * .8, 0); g.lineTo(l * .8, 0); g.stroke(); g.restore(); }
  // Même teinte sous les bords transparents : pas de liseré sombre autour des feuilles.
  const im = g.getImageData(0, 0, S, S), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 200) { d[i] = d[i + 1] = d[i + 2] = 165; } const t = new T.DataTexture(new Uint8Array(d.buffer), S, S, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.needsUpdate = true; return t;
}
function touffes(blobs, r, taille) { // cartes de feuilles posées sur des boules, éclairées comme des boules
  const p = [], n = [], c = [], uv = [], idx = [], q = new T.Quaternion(), v = new T.Vector3(), nn = new T.Vector3(), a = new T.Color(), lo = Math.min(...blobs.map((b) => b[1] - b[3])), hi = Math.max(...blobs.map((b) => b[1] + b[3]));
  for (const [bx, by, bz, R, nb, col] of blobs) for (let i = 0; i < nb; i++) {
    const y = 1 - (i + .5) / nb * 1.75, w = Math.sqrt(Math.max(0, 1 - y * y)), f = i * 2.39996 + bx; nn.set(Math.cos(f) * w, y, Math.sin(f) * w); q.setFromUnitVectors(new T.Vector3(0, 0, 1), nn.clone().add(new T.Vector3((r() - .5) * .9, (r() - .5) * .9, (r() - .5) * .9)).normalize()).multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 0, 1), r() * 6.28));
    const s = taille * R * (.8 + r() * .4), k = p.length / 3, cx = bx + nn.x * R * .72, cy = by + nn.y * R * .66, cz = bz + nn.z * R * .72;
    for (const [ux, uy] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(ux * s, uy * s, 0).applyQuaternion(q); const X = cx + v.x, Y = cy + v.y, Z = cz + v.z, t = Math.max(0, Math.min(1, (Y - lo) / (hi - lo))); p.push(X, Y, Z); v.set(X - bx * .4, (Y - (by - R * .5)) * 1.1, Z - bz * .4).normalize(); n.push(v.x, v.y, v.z); a.set(col).multiplyScalar(.42 + .95 * t); c.push(a.r, a.g, a.b); uv.push(ux * .5 + .5, uy * .5 + .5); } idx.push(k, k + 1, k + 2, k, k + 2, k + 3);
  }
  const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("color", new T.Float32BufferAttribute(c, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(idx); return g;
}
const VENT = `{vec3 o=vec3(0.);\n#ifdef USE_INSTANCING\no=instanceMatrix[3].xyz;\n#endif\nfloat k=max(position.y-1.,0.)*.018,a=temps*1.5+o.x*.12+o.z*.09;transformed.x+=(sin(a)+.5*sin(a*2.3+position.y))*k;transformed.z+=cos(a*.8)*k;transformed+=normal*sin(temps*3.1+position.x*4.+position.y*3.+o.x)*.018;}`;
function plantes(scene) {
  const r = rng(21), feuille = monde(new T.MeshStandardMaterial({ map: feuillage(), vertexColors: true, alphaTest: .42, side: T.DoubleSide, roughness: .9 }), "feuille", { vPos: VENT, flat: true, fColor: "{float r=length(vWp-cameraPosition),k=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(smoothstep(2.6,4.6,r)<=k&&r<4.6)discard;}", fEnd: "outgoingLight+=diffuseColor.rgb*.16;" }), tronc = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .95 }), "tronc", { vPos: VENT, fColor: "diffuseColor.rgb*=.55+texture2D(grain,vec2(atan(vWn.x,vWn.z)*.3,vWp.y*.12)).b*.95;" }), palme = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, side: T.DoubleSide }), "palme", { vPos: VENT, flat: true, fColor: "{float r=length(vWp-cameraPosition),k=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(smoothstep(2.6,4.6,r)<=k&&r<4.6)discard;}", fEnd: "outgoingLight+=diffuseColor.rgb*.12;" });
  const V = [0x4f8a3a, 0x3f7a38, 0x6f9a44, 0x5a8f40], arbre = touffes([[0, 4.5, 0, 1.9, 24, V[0]], [1.3, 3.9, .5, 1.35, 15, V[1]], [-1.2, 4, -.6, 1.4, 15, V[2]], [.1, 5.9, -.1, 1.45, 16, V[3]], [-.3, 4, 1.35, 1.2, 12, V[1]]], r, .62), pied = new Amas();
  pied.add(new T.CylinderGeometry(.2, .42, 3.4, 8, 2, true), 0x8a5b38, Mat(0, 1.5, 0)).add(new T.CylinderGeometry(.09, .16, 1.8, 5, 1, true), 0x8a5b38, new T.Matrix4().makeRotationZ(-.8).setPosition(.7, 3.2, .2)).add(new T.CylinderGeometry(.09, .16, 1.8, 5, 1, true), 0x8a5b38, new T.Matrix4().makeRotationZ(.8).setPosition(-.65, 3.3, -.2));
  const pal = new Amas(); let px = 0; { const pts = []; for (let i = 0; i <= 9; i++) { px = .75 * (i / 9) ** 2; pts.push([px, i * .66]); } for (let i = 0; i < 9; i++) { const [x0, y0] = pts[i], [x1, y1] = pts[i + 1]; pal.add(new T.CylinderGeometry(.24 - i * .012, .19 - i * .01, .72, 7, 1, true), i % 2 ? 0xa87a4c : 0xbd8f5d, new T.Matrix4().makeRotationZ(-Math.atan2(x1 - x0, y1 - y0)).setPosition((x0 + x1) / 2, (y0 + y1) / 2, 0)); } for (let i = 0; i < 4; i++) pal.add(new T.IcosahedronGeometry(.17, 0), 0x6b4426, Mat(px + Math.cos(i * 1.6) * .24, 5.75, Math.sin(i * 1.6) * .24)); }
  const fr = { p: [], n: [], c: [] }, k = new T.Color(); for (let f = 0; f < 11; f++) { const a = f / 11 * 6.283 + (f % 2) * .15, up = f % 2 ? .75 : .3, ca = Math.cos(a), sa = Math.sin(a), rib = (t) => [t * 2.9, up * Math.sin(t * 2.2) * 1.2 - t * t * (f % 2 ? 1.7 : 2.3)]; for (let i = 0; i < 11; i++) for (const s of [-1, 1]) { const t = (i + .6) / 11.5, [d, y] = rib(t), [d2, y2] = rib(t + .085), l = Math.sin(Math.min(1, t * 1.15 + .12) * Math.PI) * .95 + .12, put = (q, yy, w) => { fr.p.push(px + ca * q - sa * w, 5.95 + yy, sa * q + ca * w); const h = Math.hypot(q, 1.6); fr.n.push(ca * q / h * .5, .9, sa * q / h * .5); }; put(d, y, 0); put(d2, y2, 0); put(d + l * .62, y - l * .38, s * l); k.set(i % 2 ? 0x46a83f : 0x63bd45).multiplyScalar(.75 + t * .5); for (let q = 0; q < 3; q++) fr.c.push(k.r, k.g, k.b); } }
  const frondes = new T.BufferGeometry(); for (const [n, a] of [["position", fr.p], ["normal", fr.n], ["color", fr.c]]) frondes.setAttribute(n, new T.Float32BufferAttribute(a, 3));
  const buisson = touffes([[0, .45, 0, .8, 14, V[1]], [.5, .3, .3, .55, 8, V[0]], [-.45, .3, -.2, .55, 8, V[2]]], r, .66), out = [];
  const sapin = touffes([[0, 2.9, 0, 1.75, 20, 0x2c5f3c], [0, 4.5, 0, 1.35, 15, 0x285638], [0, 6, 0, 1, 11, 0x316a40], [0, 7.3, 0, .62, 7, 0x3a7446]], r, .5), fut = new Amas().add(new T.CylinderGeometry(.14, .34, 4.6, 7, 1, true), 0x6f4a30, Mat(0, 2, 0)).geometry();
  const pose = (geo, mat, list, rem = 0) => { const zones = new Map(); for (const o of list) { const k = Math.floor((o.x + HALF) / 100) + 9 * Math.floor((o.z + HALF) / 100); zones.has(k) || zones.set(k, []); zones.get(k).push(o); } for (const L of zones.values()) { const m = new T.InstancedMesh(geo, mat, L.length), c = new T.Color(); L.forEach((o, i) => { m.setMatrixAt(i, Mat(o.x, height(o.x, o.z) - .12, o.z, i * 2.4, o.s)); if (mat !== tronc) m.setColorAt(i, c.setHSL(.27 + (r() - .5) * .07, .25, .82 + r() * .14)); }); m.castShadow = m.receiveShadow = true; m.computeBoundingSphere(); m.userData.c = m.boundingSphere.center.clone(); m.userData.feuilles = mat !== tronc; m.userData.remplace = rem; scene.add(m); out.push(m); } };
  const T0 = rounds.filter((o) => o.kind === "arbre"); pose(arbre, feuille, T0.filter((o) => o.v === 1), 1); pose(pied.geometry(), tronc, T0.filter((o) => o.v === 1), 1); pose(sapin, feuille, T0.filter((o) => o.v === 2), 1); pose(fut, tronc, T0.filter((o) => o.v === 2), 1); pose(frondes, palme, T0.filter((o) => !o.v)); pose(pal.geometry(), tronc, T0.filter((o) => !o.v)); pose(buisson, feuille, buissons.map(([x, z, s]) => ({ x, z, s })), 2);
  { const E = essences(touffes, r); pose(E.bouF, feuille, T0.filter((o) => o.v === 3), 1); pose(E.bou, tronc, T0.filter((o) => o.v === 3), 1); pose(E.mort, tronc, T0.filter((o) => o.v === 4)); pose(E.cheF, feuille, T0.filter((o) => o.v === 5), 1); pose(E.che, tronc, T0.filter((o) => o.v === 5), 1); }
  { const i0 = out.length; rochers(scene, out); for (let i = i0; i < out.length; i++) out[i].userData.remplace = out[i].userData.petit ? 2 : 3; const i1 = out.length; sousBois(scene, out, palme, r); for (let i = i1; i < out.length; i++) if (!out[i].userData.garde) out[i].userData.remplace = 2; }
  return out;
}
function touffes4() { // quatre touffes de brins fins, peintes une fois
  const W = 512, H = 256, c = document.createElement("canvas"); c.width = W; c.height = H; const g = c.getContext("2d"), r = rng(47);
  for (let t = 0; t < 4; t++) { const cx = t * 128 + 64, nb = 34 + t * 8; for (let i = 0; i < nb; i++) { const bx = cx + (r() - .5) * 46, h = (70 + r() * 150) * (t === 3 ? 1.08 : .8 + t * .08), lean = (r() - .5) * 1.1 + (bx - cx) / 60, tx = Math.max(t * 128 + 4, Math.min(t * 128 + 124, bx + lean * h * .55)), ty = H - h, mx = bx + lean * h * .12, my = H - h * .55, w = 1.6 + r() * 2.4, hue = 72 + r() * 34, li = 20 + r() * 16;
      const gr = g.createLinearGradient(0, H, 0, ty); gr.addColorStop(0, `hsl(${hue},45%,${li * .62}%)`); gr.addColorStop(.6, `hsl(${hue},48%,${li}%)`); gr.addColorStop(1, `hsl(${hue - 14},50%,${li + 15}%)`); g.fillStyle = gr;
      g.beginPath(); g.moveTo(bx - w, H); g.quadraticCurveTo(mx - w * .7, my, tx, ty); g.quadraticCurveTo(mx + w * .7, my, bx + w, H); g.closePath(); g.fill();
      if (t === 3 && i % 6 === 0) { g.fillStyle = `hsl(48,38%,${42 + r() * 14}%)`; g.beginPath(); g.ellipse(tx, ty + 9, 2.6, 11, lean * .5, 0, 7); g.fill(); } } }
  const im = g.getImageData(0, 0, W, H), d = im.data; for (let i = 0; i < d.length; i += 4) if (d[i + 3] < 160) { d[i] = 70; d[i + 1] = 92; d[i + 2] = 40; }
  const t = new T.DataTexture(new Uint8Array(d.buffer), W, H, T.RGBAFormat); t.colorSpace = T.SRGBColorSpace; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.flipY = false; t.needsUpdate = true; return t;
}
function herbe(scene, uniforms) {
  const NB = 9000, side = 58, r = rng(31), p = [], n = [], uv = [], o = [], g = new T.InstancedBufferGeometry(); // une touffe : trois plans croisés
  for (let b = 0; b < 3; b++) { const a = b * 1.047 + .2, cx = Math.cos(a) * .5, cz = Math.sin(a) * .5; for (const [u, v] of [[0, 0], [1, 0], [1, 1], [0, 0], [1, 1], [0, 1]]) { p.push((u * 2 - 1) * cx, v, (u * 2 - 1) * cz); n.push(0, 1, 0); uv.push(u, v); } }
  for (let i = 0; i < NB; i++) o.push(r() * side, r() * side, r()); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setAttribute("semis", new T.InstancedBufferAttribute(new Float32Array(o), 3));
  const m = new T.Mesh(g, monde(new T.MeshStandardMaterial({ roughness: .9, side: T.DoubleSide }), "herbe", { uniforms: { ...uniforms, touffe: { value: touffes4() }, foule: FOULE }, flat: true,
    vDecl: `attribute vec3 semis;varying vec3 vCol;varying vec2 vT;uniform sampler2D hauteur,masque,sol;uniform vec2 oeil;uniform vec4 aVent,foule[6];`,
    vPos: `{float S=${side}.;vec2 b=mod(semis.xy-oeil+S*.5,S)-S*.5+oeil,uvm=(b+${HALF}.)/${2 * HALF}.;float d=length(b-oeil)/(S*.5),e=texture2D(masque,uvm).r,gy=textureLod(hauteur,uvm,0.).r;float s=smoothstep(.45,.8,e)*(1.-smoothstep(.72,1.,d))*(.3+.5*semis.z*semis.z)*smoothstep(.6,2.2,d*S*.5);float c=cos(semis.z*40.),n=sin(semis.z*40.);vec3 q=position;q.xz=mat2(c,n,-n,c)*q.xz*1.15;q*=s;
float ph=aVent.w*2.2+b.x*.35+b.y*.22,w=(sin(ph)+.4*sin(ph*2.3+b.x))*(.05+.2*aVent.z)*position.y*position.y*s;q.xz+=aVent.xy*w;
for(int i=0;i<6;i++){vec2 f=b-foule[i].xz;float k=max(0.,1.-length(f)/1.05)*foule[i].w*step(abs(gy-foule[i].y),1.6);q.xz+=normalize(f+vec2(.001))*k*q.y*.9;q.y*=1.-.55*k;}
transformed=vec3(b.x,gy-.02,b.y)+q;if(s<.02)transformed=vec3(0.,-60.,0.);vec3 g=textureLod(sol,uvm,2.).rgb;float sec=smoothstep(.35,.75,fract(sin(dot(floor(b*.11),vec2(12.9,78.2)))*437.5)*.6+fract(semis.z*17.)*.5);vCol=mix(g*1.25,g*2.1+vec3(.02,.025,0.),position.y)*mix(vec3(1.),vec3(1.25,1.08,.7),sec*.7);vT=vec2((floor(semis.z*3.999)+.03+.94*uv.x)*.25,1.-uv.y);}`,
    fDecl: "varying vec3 vCol;varying vec2 vT;uniform sampler2D touffe;", fColor: "{vec4 tx=texture2D(touffe,vT);float r=length(vWp-cameraPosition);if(tx.a*(1.+r*.06)<.34)discard;diffuseColor.rgb=tx.rgb*vCol*1.9;}" })); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); return { m, NB };
}

/* ---------- Ciel et mer ---------- */
function cielScene(renderer, scene) {
  // Le ciel est dessiné à chaque image (soleil, lune, étoiles, nuages qui dérivent) ; les reflets sont recalculés de temps en temps.
  const vs = "varying vec3 d;void main(){d=position;gl_Position=(projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.)).xyww;}", fs = `varying vec3 d;uniform float soleil,temps;uniform sampler2D grain;${AIR.split("vec3 air")[0]}
float nz(vec2 p){return texture2D(grain,p).r;}
float nu(vec2 p,vec2 w){return nz(p*.031+w)*.56+nz(p*.083+w*1.7)*.29+nz(p*.21+w*2.6)*.15;}
void main(){vec3 n=normalize(d);vec3 c=ciel(n);float s=dot(n,aSol),l=dot(n,aLune);
c+=soleil*aSolC*(16.*smoothstep(.99952,.9998,s)+.5*pow(max(s,0.),420.));
c+=vec3(.82,.9,1.)*(soleil*2.2*smoothstep(.99962,.99978,l)+.06*pow(max(l,0.),160.))*aP.w;
if(aP.w>.01&&n.y>0.){vec3 q=n*170.,ce=floor(q);float h=fract(sin(dot(ce,vec3(12.98,78.23,37.72)))*43758.5);c+=vec3(.9,.95,1.)*step(.988,h)*smoothstep(.34,.05,length(fract(q)-.5))*aP.w*smoothstep(0.,.3,n.y)*(.6+1.6*fract(h*71.));}
if(n.y>.012){vec2 p=n.xz/(n.y+.17),w=vec2(temps*.0017,temps*.0009);float q=nu(p,w),e=nu(p+aSol.xz*.9,w);float sv=.535-.31*aM.z;float k=smoothstep(sv,sv+.125,q)*smoothstep(.012,.13,n.y);float om=clamp((e-q)*4.5+.3+.4*smoothstep(.6,.74,q),0.,1.);
vec3 cl=mix(aSolC*1.05+aHor*.55,mix(aZen,aHor,.55)*.62+aSolC*.04,om);cl+=aSolC*.9*pow(max(s,0.),12.)*(1.-smoothstep(.52,.66,q));cl=mix(cl,aHor,.55*(1.-smoothstep(.0,.22,n.y)));cl=mix(cl,cl*(.55-.2*aM.z*om),aM.z);cl+=aM.w*vec3(.75,.82,1.)*(.5+nz(p*.05+3.));c=mix(c,cl,k*.94);}
c=mix(c,aBrume,aM.y*.8*(1.-smoothstep(0.,.5,n.y)*.5));
if(n.y<0.)c=mix(c,aBrume*.5,min(1.,-n.y*5.));gl_FragColor=vec4(c,1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
  const g = new T.SphereGeometry(50, 40, 20), mat = (sol) => new T.ShaderMaterial({ side: T.BackSide, depthWrite: false, uniforms: { soleil: { value: sol }, temps, grain: { value: grain }, ...ATMOS }, vertexShader: vs, fragmentShader: fs });
  const dome = new T.Mesh(g, mat(1)); dome.frustumCulled = false; dome.renderOrder = TEL ? 10 : -10; scene.add(dome);
  if (TEL) return () => {}; const s = new T.Scene(); s.add(new T.Mesh(g, mat(0))); const pm = new T.PMREMGenerator(renderer); let cible = null;
  return () => { const tm = renderer.toneMapping; renderer.toneMapping = T.NoToneMapping; const n = pm.fromScene(s, .03, .1, 100, { size: 96 }); renderer.toneMapping = tm; scene.environment = n.texture; cible?.dispose(); cible = n; };
}
function mer(scene, uniforms) {
  const m = new T.Mesh(new T.CircleGeometry(1600, 64).rotateX(-Math.PI / 2), new T.ShaderMaterial({ transparent: true, uniforms: { ...uniforms, temps, grain: { value: grain }, ...ATMOS }, vertexShader: "varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}", fragmentShader: `varying vec3 w;uniform sampler2D hauteur,grain;uniform float temps;${AIR}
float g(vec2 p){return texture2D(grain,p).r;}
void main(){vec2 u=(w.xz+${HALF}.)/${2 * HALF}.;float in1=step(0.,u.x)*step(u.x,1.)*step(0.,u.y)*step(u.y,1.);float h=in1>.5?texture2D(hauteur,u).r:-13.;float dp=max(-h,0.);float t=temps;vec3 v=cameraPosition-w;float r=length(v);v/=r;
vec2 a=w.xz*.022+vec2(t*.006,t*.004),b=w.xz*.057-vec2(t*.009,-t*.005);float k=(1.-smoothstep(60.,420.,r));vec2 e=vec2(.012,0.);vec2 gr=vec2(g(a+e)-g(a-e)+g(b+e)-g(b-e),g(a+e.yx)-g(a-e.yx)+g(b+e.yx)-g(b-e.yx));vec3 n=normalize(vec3(-gr.x*(.35+.9*k),1.,-gr.y*(.35+.9*k)));
float lum=.16+.84*aP.x;vec3 c=mix(vec3(.2,.5,.47),vec3(.035,.24,.33),smoothstep(.15,2.6,dp));c=mix(c,vec3(.012,.1,.2),smoothstep(2.4,6.,dp));c*=(.85+.5*(g(a*2.)-.5))*lum*(.55+.45*aSolC);
float f=.025+.975*pow(1.-max(dot(n,v),0.),5.);vec3 q=reflect(-v,n);q.y=abs(q.y);c=mix(c,ciel(q),f*.86);float s=max(dot(q,aSol),0.),sl=max(dot(q,aLune),0.);c+=aSolC*(2.4*pow(s,260.)+.2*pow(s,22.))*smoothstep(-.02,.06,aSol.y)+vec3(.5,.6,.8)*(.9*pow(sl,200.)+.05*pow(sl,20.))*aP.w;
float wv=g(w.xz*.05+t*.01)*.55+g(w.xz*.16-t*.02)*.45;float ec=smoothstep(.62,.0,dp-.28*sin(t*.9+wv*9.))*step(.36,wv+.22*(1.-dp));float l=smoothstep(.10,.0,abs(fract(dp*.85-t*.11+wv*.5)-.5)-.02)*smoothstep(1.9,.3,dp)*step(.47,wv);ec=max(ec,l*.7);c=mix(c,(aHor*.5+aSolC*.5)*(.25+.75*aP.x)+.04,clamp(ec,0.,1.)*.85);
float al=mix(.5,.94,smoothstep(0.,2.4,dp));al=max(max(al,f),ec);c=air(c,w);gl_FragColor=vec4(c,al);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` })); scene.add(m);
  const bed = new T.Mesh(new T.CircleGeometry(1600, 48).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ color: 0x06222e })); bed.position.y = -13.4; scene.add(bed);
  const A = new Amas(), r = rng(12); for (let i = 0; i < 9; i++) { const a = i * .7 + r() * .3, d = 560 + r() * 330, g = new T.ConeGeometry(1, 1, 14, 5), p = g.attributes.position; for (let j = 0; j < p.count; j++) { const y = p.getY(j) + .5, s = 1 + .28 * Math.sin(Math.atan2(p.getZ(j), p.getX(j)) * 3 + i + y * 4) + .15 * Math.sin(y * 9); p.setXYZ(j, p.getX(j) * s, Math.pow(y, .8), p.getZ(j) * s); } g.computeVertexNormals(); const R = 60 + r() * 90, H = 28 + r() * 60; A.add(g, 0x4f9a4c, new T.Matrix4().makeScale(R, H, R * .8).setPosition(Math.cos(a) * d, -3, Math.sin(a) * d), 1, (x, y) => .6 + y / H * .6); } scene.add(new T.Mesh(A.geometry(), paint));
}

export function makeDecor(scene, renderer, M) {
  const aniso = Math.min(TEL ? 2 : 8, renderer.capabilities.getMaxAnisotropy()), [b, h] = base(), monde1 = peindre(b, 2048, -HALF, -HALF, 2 * HALF, false), fin = peindre(b, 2048, ...VILLE, false), mq = peindre(h, 1024, -HALF, -HALF, 2 * HALF, true);
  const S = 512, hd = new Uint16Array(S * S); for (let j = 0; j < S; j++) for (let i = 0; i < S; i++) hd[j * S + i] = T.DataUtils.toHalfFloat(height((i + .5) / S * 2 * HALF - HALF, (j + .5) / S * 2 * HALF - HALF)); const ht = new T.DataTexture(hd, S, S, T.RedFormat, T.HalfFloatType); ht.magFilter = ht.minFilter = T.LinearFilter; ht.needsUpdate = true;
  const U = { hauteur: { value: ht }, masque: { value: toile(mq, false, 1) }, sol: { value: toile(monde1, true, aniso) }, fin: { value: toile(fin, true, aniso) }, oeil: { value: new T.Vector2() } };
  const g = new T.PlaneGeometry(2 * HALF, 2 * HALF, N, N); g.rotateX(-Math.PI / 2); const p = g.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i))); g.computeVertexNormals();
  // Sol : la couleur peinte donne le type de terrain ; de vraies matières (herbe, terre, litière, roche, sable, galets, asphalte, dalles, pavés) y ajoutent grain, relief et rugosité selon la pente, l'altitude et le type.
  { const ZS = 256, zf = new Float32Array(ZS * ZS), zk = ZS / (2 * HALF); for (const o of rounds) if (o.kind === "arbre" && o.v) { const cx = (o.x + HALF) * zk, cz = (o.z + HALF) * zk, R = 3; for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(ZS - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(ZS - 1, cx + R); i++) zf[j * ZS + i] += Math.max(0, 1 - Math.hypot(i + .5 - cx, j + .5 - cz) / R) * .55; }
    const zd = new Uint8Array(ZS * ZS * 4); for (let i = 0; i < ZS * ZS; i++) zd[i * 4] = Math.min(255, zf[i] * 255); const zt = new T.DataTexture(zd, ZS, ZS, T.RGBAFormat); zt.magFilter = zt.minFilter = T.LinearFilter; zt.needsUpdate = true; U.zones = { value: zt }; }
  const land = new T.Mesh(g, monde(new T.MeshStandardMaterial({ roughness: .95 }), "sol", { uniforms: U, fDecl: "uniform sampler2D sol,fin,masque,zones;vec2 sN=vec2(0.);float sR=.95;", fColor: `{if(vWp.y<-6.5)discard;vec2 u=(vWp.xz+${HALF}.)/${2 * HALF}.,f=(vWp.xz-vec2(${VILLE[0]}.,${VILLE[1]}.))/${VILLE[2]}.;vec3 c=texture2D(sol,u).rgb;vec3 c2=texture2D(fin,f).rgb;vec2 e=smoothstep(0.,.02,f)*smoothstep(0.,.02,1.-f);c=mix(c,c2,e.x*e.y);vec3 k=texture2D(masque,u).rgb;float a=texture2D(grain,vWp.xz*.31).r,b=texture2D(grain,vWp.xz*.043).r,b2=texture2D(grain,vWp.xz*.0091).g;float r=length(vWp-cameraPosition),pr=1.-smoothstep(28.,130.,r);
vec3 N=normalize(vWn);float pente=1.-N.y,dur=max(k.g,k.b),pave=k.g*k.b,route=k.g*(1.-k.b),dalle=k.b*(1.-k.g);
float wRoc=smoothstep(.12,.28,pente+(b-.5)*.08)*(1.-dur),wSab=(1.-smoothstep(1.,2.4,vWp.y+(b-.5)*.8))*(1.-dur),wGal=1.-smoothstep(-1.,-.15,vWp.y),wFor=clamp(texture2D(zones,u).r*1.3,0.,1.)*(1.-dur)*(1.-wSab);
c*=1.+(b-.5)*.5;c*=.86+.3*b2;c=mix(c,vec3(.2,.125,.062)*(.7+.6*b),wFor*.5*(1.-wRoc));c=mix(c,vec3(.33,.3,.26)*(.7+.6*b),wGal*.75);c=mix(c,vec3(.36,.33,.3)*(.75+.5*b),wRoc*.35);
if(route>.3){float lum=dot(c,vec3(.33));float us=texture2D(grain,vWp.xz*.55).g;c=mix(c,vec3(.085,.088,.094),smoothstep(.2,.4,lum)*smoothstep(.42,.72,us)*.8);}
if(tOk>.5&&pr>.01){vec2 p=vWp.xz;vec3 q=vec3(p*.27,14.),ca=texture(tCol,q).rgb,cr=${TEL ? "vec3(.5,.5,.9)" : "texture(tRel,q).rgb"},a2,r2;
#define COUCHE(w,qq) if((w)>.02){q=qq;a2=texture(tCol,q).rgb;ca=mix(ca,a2,w);${TEL ? "" : "r2=texture(tRel,q).rgb;cr=mix(cr,r2,w);"}}
COUCHE(k.r*(1.-dur),vec3(p*.33,8.))
COUCHE(wFor*.8,vec3(p*.24,13.))
COUCHE(wSab,vec3(p*.3,10.))
COUCHE(wGal,vec3(p*.33,16.))
COUCHE(wRoc,vec3((pente>.45?(abs(N.x)>abs(N.z)?vWp.zy:vWp.xy):p)*.13,9.))
COUCHE(route,vec3(p*.21,11.))
COUCHE(dalle,vec3(p*.36,4.))
COUCHE(pave,vec3(p*.4,15.))
c*=mix(vec3(1.),ca*ca*2.,.25+.75*pr);sN=(cr.rg*2.-1.)*pr;sR=mix(.95,cr.b,pr);}
else{float d=texture2D(grain,vWp.xz*1.3).r;c*=1.+(a-.5)*(.35+.35*k.r);}
vec2 t=abs(fract(vWp.xz/1.3)-.5);float j=smoothstep(.455,.49,max(t.x,t.y));c*=1.-j*dalle*.42*(1.-smoothstep(25.,90.,r));vec2 ti=floor(vWp.xz/1.3);c*=1.+(fract(sin(dot(ti,vec2(12.98,78.2)))*43758.5)-.5)*.14*dalle;diffuseColor.rgb=c;}`,
    fRough: "roughnessFactor=clamp(sR,.3,1.);", fNormal: "normal=normalize(normal+mat3(viewMatrix)*(vec3(1.,0.,0.)*sN.x-vec3(0.,0.,1.)*sN.y)*1.15);" })); land.receiveShadow = true; scene.add(land);
  // le sol est découpé en 25 dalles (mêmes sommets, même matière) : seules celles du champ de vision sont dessinées
  { const K = 5, pas = N / K, src = g.index.array, P = g.attributes.position, v = new T.Vector3();
    for (let j = 0; j < K; j++) for (let i = 0; i < K; i++) { const ix = [], bx = new T.Box3(); for (let b = j * pas; b < (j + 1) * pas; b++) for (let a = i * pas; a < (i + 1) * pas; a++) { const o = (b * N + a) * 6; for (let k = 0; k < 6; k++) { ix.push(src[o + k]); bx.expandByPoint(v.fromBufferAttribute(P, src[o + k])); } }
      const tg = new T.BufferGeometry(); for (const n in g.attributes) tg.setAttribute(n, g.attributes[n]); tg.setIndex(ix); tg.boundingBox = bx; tg.boundingSphere = bx.getBoundingSphere(new T.Sphere());
      if (i === 2 && j === 2) { land.geometry = tg; land.frustumCulled = false; } else { const t = new T.Mesh(tg, land.material); t.receiveShadow = true; scene.add(t); } } }
  { const B = new Amas(), y = height(30, 40), col = 0x9d988f; for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) { const x0 = TX[i] + ROAD, x1 = TX[i + 1] - ROAD, z0 = TZ[j] + ROAD, z1 = TZ[j + 1] - ROAD, w = .3, h = .2;
      for (const [cx, cz, lx, lz] of [[(x0 + x1) / 2, z0 + w / 2, x1 - x0, w], [(x0 + x1) / 2, z1 - w / 2, x1 - x0, w], [x0 + w / 2, (z0 + z1) / 2, w, z1 - z0 - 2 * w], [x1 - w / 2, (z0 + z1) / 2, w, z1 - z0 - 2 * w]]) B.box(cx, y + .03, cz, lx, h, lz, col, { mat: 8 }); }
    const bm = new T.Mesh(B.geometry(), paint); bm.receiveShadow = true; scene.add(bm); }
  const majCiel = cielScene(renderer, scene); majCiel(); scene.environmentIntensity = .62;
  mer(scene, U); const qg = ville(scene, M); const massifs = plantes(scene), Z = zone(scene, qg.proc, VENT); const H = herbe(scene, U);
  // vrais arbres sur toute l'île, plus de jeunes pousses au pied des sapins
  const AL = rounds.filter((o) => o.kind === "arbre" && ESSENCES_REELLES(o.v)), hz = (x, z, k) => { const s = Math.sin(x * 12.9 + z * 78.2 + k * 37.7) * 43758.5; return s - Math.floor(s); };
  for (const o of rounds) if (o.kind === "arbre" && o.v === 2) for (let k = 0; k < 2; k++) if (hz(o.x, o.z, k) < .55) { const a = hz(o.x, o.z, k + 5) * 6.283, d = 2.2 + hz(o.x, o.z, k + 9) * 3.5, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (Math.abs(height(x, z) - height(o.x, o.z)) < 1.6) AL.push({ x, z, v: 9, s: .6 + hz(x, z, 3) * 1.3 }); }
  // plantes basses, rochers, souches : vrais modèles semés (les formes fabriquées par le code restent tant qu'ils ne sont pas chargés)
  const ROC = [110, 150, 200], defs = [], teinte = (x, z) => { const t = hz(x, z, 21), u = hz(x, z, 22); return [.84 + .3 * t, .9 + .2 * u, .8 + .25 * t * u]; }, gris = (x, z) => { const t = .82 + .32 * hz(x, z, 23); return [t * 1.02, t, t * .96]; };
  const seme = (f, items, o) => items.length && defs.push({ f, items, taille: 1, mode: "h", R: [28, 48, 72], souple: 0, ombre: 0, enfonce: .03, ...o });
  [["buisson1", 1.5], ["buisson2", 1.7], ["buisson3", 1.4]].forEach(([f, t], k) => seme(f, buissons.filter((b, i) => i % 3 === k).map(([x, z, s]) => ({ x, z, s, a: hz(x, z, 1) * 6.283, c: teinte(x, z) })), { taille: t, R: [40, 65, 95], souple: .05, ombre: 1 }));
  const dz = (L, f) => L.filter(f).map(([x, z, s, a]) => ({ x, z, s, a, c: teinte(x, z) })), D2 = details;
  seme("fern_02#fern_02_a", dz(D2.fougeres, (o, i) => i % 4 === 1 || i % 4 === 2), { taille: .7, souple: .12, R: [22, 36, 52] }); seme("fern_02#fern_02_c", dz(D2.fougeres, (o, i) => i % 4 === 3), { taille: .7, souple: .12, R: [22, 36, 52] }); seme("calathea", dz(D2.fougeres, (o, i) => i % 4 === 0), { taille: .6, souple: .1 , R: [22, 36, 52] });
  seme("herbe2", dz(D2.hautes, (o, i) => i % 3 !== 0), { taille: .8, souple: .2 }); seme("adventice", dz(D2.hautes, (o, i) => i % 3 === 0), { taille: .55, souple: .16 });
  ["pissenlit", "ursinia", "pervenche", "flower_gazania#gazania_a"].forEach((f, k) => seme(f, D2.fleurs.filter((o) => o[3] === k).map(([x, z, s]) => ({ x, z, s, a: hz(x, z, 2) * 6.283 })), { taille: [.28, .32, .24, .24][k], souple: .15, R: [18, 30, 44] }));
  { const orties = []; for (const o of rounds) if (o.kind === "arbre" && (o.v === 1 || o.v === 5) && hz(o.x, o.z, 31) < .4) { const a = hz(o.x, o.z, 32) * 6.283, d = 1.3 + hz(o.x, o.z, 33) * 2.2, x = o.x + Math.cos(a) * d, z = o.z + Math.sin(a) * d; if (U.zones && Math.abs(height(x, z) - height(o.x, o.z)) < 1 && !(x > TX[0] - 12 && x < TX[3] + 12 && z > TZ[0] - 12 && z < TZ[3] + 12)) orties.push({ x, z, s: .8 + hz(x, z, 34) * .6, a: a * 3, c: teinte(x, z) }); } seme("ortie", orties, { taille: .75, souple: .12 }); }
  ["roc2", "roc3", "roc5#rock01", "roc5#rock03"].forEach((f, k) => seme(f, D2.cailloux.filter((o, i) => i % 4 === k).map(([x, z, s, a]) => ({ x, z, s: s * 1.15, a, sy: .65 + hz(x, z, 4) * .5, c: gris(x, z) })), { mode: "r", R: [32, 55, 85], enfonce: .3 }));
  { const RO = rounds.filter((o) => o.kind === "rocher"); ["roc2", "roc3", "roc4", "roc5#rock02", "roc5#rock04"].forEach((f, k) => seme(f, RO.filter((o, i) => i % 5 === k).map((o) => ({ x: o.x, z: o.z, s: o.r, a: (o.a || 0) + k, sy: .85 + hz(o.x, o.z, 5) * .35, rx: (hz(o.x, o.z, 6) - .5) * .3, rz: (hz(o.x, o.z, 7) - .5) * .3, c: gris(o.x, o.z) })), { mode: "r", taille: 1.16, R: ROC, enfonce: .22, ombre: 1, dh: [8, 18, 36] })); }
  seme("tronc_mort", D2.troncs.map(([x, z, s, a]) => ({ x, z, s, a })), { mode: "r", taille: 1.7, R: [50, 85, 130], ombre: 1, enfonce: .06, dh: [5, 12, 26] }); seme("souche", D2.souches.map(([x, z, s, a]) => ({ x, z, s, a })), { taille: .6, R: [50, 85, 130], ombre: 1 });
  { const C = boxes.filter((b) => b.kind === "caisse"); ["caisse1", "caisse2", "caisse3#_a"].forEach((f, k) => seme(f, C.filter((b, i) => i % 3 === k).map((b) => ({ x: b.x, z: b.z, y: b.y0, s: 1, kx: b.hx * 2, sy: b.y1 - b.y0, kz: b.hz * 2, a: 0, c: [1.25, 1.2, 1.15] })), { mode: "b", R: [150, 260, 400], ombre: 1, enfonce: 0, dh: [6, 14, 30] })); }
  const SM = semis(scene, defs);
  const AR = arbres(scene, renderer, AL); let camVue = null; land.onBeforeRender = (r, s, c) => { if (c.isPerspectiveCamera) camVue = c; };
  const mini = document.createElement("canvas"); const MS = 1024, mk = MS / (2 * HALF); mini.width = mini.height = MS; const c = mini.getContext("2d"); c.drawImage(monde1, 0, 0, MS, MS); const im = c.getImageData(0, 0, MS, MS); for (let j = 0; j < MS; j++) for (let i = 0; i < MS; i++) { const y = height(i / mk - HALF, j / mk - HALF); if (y < 0) { const o = (j * MS + i) * 4, k = Math.max(0, 1 + y / 3); im.data[o] = 24 + 50 * k; im.data[o + 1] = 140 + 60 * k; im.data[o + 2] = 170 + 25 * k; } } c.putImageData(im, 0, 0); c.scale(mk, mk);
  for (const b2 of boxes) if (!/caisse|objet/.test(b2.kind)) { c.fillStyle = "#" + new T.Color(b2.color).getHexString(); c.fillRect(b2.x - b2.hx + HALF, b2.z - b2.hz + HALF, b2.hx * 2, b2.hz * 2); }
  return { mini, U, qg, majCiel, zone: Z, arbres: AR, semis: SM, foule, loin: (x, z, n) => { Z.maj(x, z, n); for (const m of qg.morceaux) { const s = m.geometry.boundingSphere, dd = Math.hypot(s.center.x - x, s.center.z - z) - s.radius; const t = m.userData.int; m.visible = (t === 2 ? dd + s.radius * .55 : dd) < (t === 2 ? [20, 42, 125][n] : t ? [26, 42, 70][n] : [300, 480, 900][n]); m.castShadow = t === 2 ? n > 1 && dd < 14 : !t && dd < 62; } AR.maj(x, z, n, camVue); SM.maj(x, z, n, camVue); const L = [190, 300, 520][n]; for (const m of massifs) { const c = m.userData.c, dd = Math.hypot(c.x - x, c.z - z) - 70; m.visible = !(m.userData.remplace === 1 && AR.pret) && !(m.userData.remplace === 2 && SM.pret) && !(m.userData.remplace === 3 && SM.pret && dd < ROC[n] - 140) && dd < (m.userData.petit ? [35, 65, 105][n] : m.userData.feuilles ? L : L * .6); m.castShadow = dd < 60 && !m.userData.sansOmbre; } }, herbe: (k) => { H.m.visible = k > 0; H.m.geometry.instanceCount = Math.floor(H.NB * k); } };
}

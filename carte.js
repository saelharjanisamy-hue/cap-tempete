// La carte : relief, ville, routes, obstacles. Aucun affichage ici.
export const HALF = 400, CELL = 4, N = 200, BORD = 388; // BORD : rayon que personne ne dépasse
export const rng = (s) => () => { s = (s + 0x6d2b79f5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
const smooth = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
export const TX = [-30, 10, 50, 90], TZ = [-20, 20, 60, 100], ROAD = 4.6;

const HILLS = [[-95, -72, 24, 34], [98, -98, 15, 27], [-55, 128, 7, 22], [150, -205, 12, 40], [70, 245, 9, 46], [-262, 96, 11, 40], [262, -96, 15, 36], [10, -262, 8, 44]];
// Les Dents du Noroît : [x, z, hauteur, largeur]. Deux cols à pied entre les sommets.
const PICS = [[-262, -78, 46, 30], [-232, -118, 30, 26], [-214, -166, 74, 33], [-188, -212, 34, 26], [-150, -244, 56, 30], [-236, -150, 40, 22], [-176, -176, 30, 30]];
export const LAC = { x: 226, z: 40, r: 36 }, RIVIERE = [[226, 40], [262, 84], [276, 128], [306, 160], [352, 186]];
const ILOT = [-36, 362, 13], PLATS = [[-186, 222, 46, 3.2], [-150, 76, 34, 2.6], [196, -228, 20, 6], [96, 262, 14, 5.2], [-214, -166, 7, 71]]; // x, z, rayon, niveau
const seg = (x, z, P) => { let m = 1e9; for (let i = 0; i < P.length - 1; i++) { const [ax, az] = P[i], [bx, bz] = P[i + 1], ux = bx - ax, uz = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ux + (z - az) * uz) / (ux * ux + uz * uz))); m = Math.min(m, Math.hypot(x - ax - ux * t, z - az - uz * t)); } return m; };
// Maisons et cabanes isolées : le terrain est aplani dessous. [x, z] et, pour les cabanes, ruine ou non.
const MAISONS = [[-118, 34], [-70, -126], [62, -118], [126, -72], [-40, 128], [-112, -14], [0, -72], [152, 26], [30, 134], [-92, -72], [98, -98], [-20, -150]];
const CABANES = [[150, -150, 0], [228, -24, 1], [286, 60, 0], [200, 140, 1], [20, 220, 0], [-90, 250, 1], [-250, 30, 0], [-270, 150, 1], [-120, -190, 0], [60, -240, 1], [250, -150, 0], [150, 250, 1], [-20, -230, 0], [300, -20, 1]];
let SITES = [];
function rawHeight(x, z) { let h = relief(x, z); for (const [px, pz, R, y] of SITES) { const q = Math.hypot(x - px, z - pz); if (q < R * 1.7) h += (y - h) * smooth(R * 1.7, R * .8, q); } return h; }
function relief(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x), edge = 322 + 20 * Math.sin(3 * a + 1) + 13 * Math.sin(5 * a) + 9 * Math.sin(8 * a + 2) + 5 * Math.sin(13 * a) - 34 * Math.exp(-((a - 2.2) ** 2) * 9) - 28 * Math.exp(-((a + .55) ** 2) * 12);
  const land = smooth(0, 46, edge - r), out = Math.max(TX[0] - x, x - TX[3], TZ[0] - z, z - TZ[3]), wild = smooth(8, 42, out), loin = smooth(150, 215, r);
  let h = -5 + land * 7.2 - 8 * smooth(15, 85, r - edge);
  for (const [hx, hz, H, s] of HILLS) h += H * Math.exp(-((x - hx) ** 2 + (z - hz) ** 2) / (2 * s * s)) * wild * land;
  h += wild * land * (Math.sin(x * .06) * Math.cos(z * .05) * 1.1 + Math.sin(x * .13 + z * .1) * .35);
  h += loin * land * (Math.sin(x * .031 + 1.3) * Math.sin(z * .027) * 2.6 + Math.sin(x * .017 - z * .022) * 2.2 + 1.2);
  let m = 0; for (const [px, pz, H, s] of PICS) m += .64 * H * Math.exp(-((x - px) ** 2 + (z - pz) ** 2) / (2 * s * s));
  if (m > .3) { const k = Math.min(1, m / 14), cr = 1 - Math.abs(Math.sin(x * .043 + z * .031 + 1.7 * Math.sin(z * .021))), cr2 = 1 - Math.abs(Math.sin(x * .071 - z * .083)); h += land * (m * (.74 + .34 * cr * cr + .1 * cr2) + k * (3.2 * cr2 - 1.6 + 1.3 * Math.sin(x * .21 + z * .17))); }
  for (const [px, pz, R, y] of PLATS) { const k = smooth(R * 1.6, R * .75, Math.hypot(x - px, z - pz)); h += (y - h) * k; }
  const dl = Math.hypot(x - LAC.x, z - LAC.z) + 7 * Math.sin(Math.atan2(z - LAC.z, x - LAC.x) * 3 + 1); h += (-2.6 - h) * smooth(LAC.r + 9, LAC.r - 12, dl) * land;
  h += (Math.min(h, -1.15) - h) * smooth(11, 4, seg(x, z, RIVIERE));
  return Math.max(h, -5 + 9.5 * Math.exp(-((x - ILOT[0]) ** 2 + (z - ILOT[1]) ** 2) / (2 * ILOT[2] ** 2)));
}
SITES = [...MAISONS, ...CABANES].map(([x, z]) => [x, z, 8, relief(x, z)]).filter((q) => q[3] > 1.7);
const H = new Float32Array((N + 1) * (N + 1));
for (let j = 0; j <= N; j++) for (let i = 0; i <= N; i++) H[j * (N + 1) + i] = rawHeight(i * CELL - HALF, j * CELL - HALF);
// Même découpage en triangles que le maillage affiché : les pieds touchent toujours le sol.
export function height(x, z) {
  const u = Math.max(0, Math.min(N - .001, (x + HALF) / CELL)), v = Math.max(0, Math.min(N - .001, (z + HALF) / CELL)), i = u | 0, j = v | 0, fx = u - i, fz = v - j, k = j * (N + 1) + i;
  const a = H[k], d = H[k + 1], b = H[k + N + 1], c = H[k + N + 2];
  return fx + fz < 1 ? a + (d - a) * fx + (b - a) * fz : c + (b - c) * (1 - fx) + (d - c) * (1 - fz);
}

function curve(pts) {
  const out = [], P = (i) => pts[Math.max(0, Math.min(pts.length - 1, i))];
  for (let i = 0; i < pts.length - 1; i++) for (let s = 0; s < 14; s++) {
    const t = s / 14, [a, b, c, d] = [P(i - 1), P(i), P(i + 1), P(i + 2)];
    out.push([0, 1].map((k) => .5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t ** 3)));
  }
  return [...out, pts.at(-1)];
}
export const ROUTES = [
  curve([[-30, 20], [-80, 32], [-132, 8], [-146, -50], [-116, -118], [-50, -145], [20, -118], [50, -70], [50, -20]]),
  curve([[90, 20], [134, 8], [142, -48], [104, -136], [20, -118]]),
  curve([[10, 100], [0, 140], [-60, 146], [-118, 92], [-132, 8]]),
  curve([[-118, 92], [-142, 138], [-160, 182], [-184, 214]]),
  curve([[134, 8], [176, 4], [206, -24], [246, -66], [262, -122]]),
];
// Chemins de terre entre les lieux.
export const SENTIERS = [
  curve([[-146, -50], [-190, -92], [-222, -134], [-218, -156], [-214, -166]]), curve([[-116, -118], [-156, -150], [-178, -176], [-200, -196], [-168, -226]]),
  curve([[104, -136], [140, -176], [176, -214], [196, -228]]), curve([[176, 4], [200, 30]]), curve([[30, 134], [50, 190], [84, 240], [96, 262]]),
  curve([[-184, 214], [-140, 262], [-80, 300], [-44, 330]]), curve([[-132, 8], [-200, 40], [-262, 96]]), curve([[262, -122], [230, -190], [196, -228]]), curve([[0, 140], [60, 200], [150, 210], [262, 84]]),
];
export const LIEUX = [{ nom: "Fort-Corail", x: 30, z: 40, r: 85 }, { nom: "Quai des Cuves", x: -128, z: 70, r: 55 }, { nom: "Vieux-Brisants", x: -186, z: 222, r: 50 }, { nom: "Dents du Noroît", x: -214, z: -166, r: 95 }, { nom: "Lac Miroir", x: 226, z: 40, r: 52 },
  { nom: "Bois des Murmures", x: 160, z: -200, r: 75 }, { nom: "Futaie du Sud", x: 80, z: 240, r: 75 }, { nom: "Bois Penché", x: -255, z: 80, r: 60 }, { nom: "Cercle des Géants", x: 196, z: -228, r: 16, secret: true }, { nom: "Vigie du Noroît", x: -214, z: -166, r: 8, secret: true }, { nom: "Îlot du Naufragé", x: -36, z: 362, r: 14, secret: true }, { nom: "Abri 12", x: 96, z: 262, r: 10, secret: true }];

export const boxes = [], rounds = [], objets = [], buissons = [], chestSpots = [], carSpots = [], spots = [];
const R = rng(11), pick = (a) => a[(R() * a.length) | 0];
const WALLS = [0xb9a78c, 0xcfc6b6, 0x9a604b, 0xa9a59c, 0xd9cfba, 0x8f9a92, 0x84705e]; // enduit ocre, pierre claire, brique, béton, crème, gris-vert, brun
const CONT = [0x8d3d33, 0x2f5f7c, 0x3f6d52, 0xb17d2c, 0x6b7077, 0x8b4c30, 0x375e70]; // tôles de conteneurs
function box(kind, x, z, w, d, h, color, lift = 0) {
  const g = Math.min(height(x - w / 2, z - d / 2), height(x + w / 2, z - d / 2), height(x - w / 2, z + d / 2), height(x + w / 2, z + d / 2), height(x, z));
  const base = height(x, z) + lift;
  const b = { kind, x, z, hx: w / 2, hz: d / 2, y0: lift ? base : g - 1, y1: base + h, color }; boxes.push(b); return b;
}
const roof = (b, k) => { b.pente = b.hx >= b.hz ? { ax: "z", h: b.hz * k } : { ax: "x", h: b.hx * k }; return b; };
const crate = (x, z, s = 1.5) => box("caisse", x, z, s, s, s, 0xb9793f);
const chest = (x, z) => chestSpots.push([x, z]);

// Bâtiment où l'on entre : dalle, murs fins percés de portes et de fenêtres, étage avec escalier, toit, étages pleins au-dessus (haut).
// Côtés : 0 +z, 1 +x, 2 -z, 3 -x. Chaque bâtiment est décrit dans BATIS pour l'affichage.
export const BATIS = [];
function batisse(x, z, w, d, o = {}) {
  const { niv = 1, hE = 3.2, style = "maison", color = 0xcfc6b6, toit = "pente", haut = 0, portes = [[0, 0]], lp = 1.7, coffres = 1, meubles = true } = o, e = .36, Q = rng((x * 37 + z * 19 + 5) | 0);
  const coins = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([i, j]) => height(x + i * w / 2, z + j * d / 2)), g = Math.min(...coins, height(x, z)), Y = Math.max(...coins, height(x, z)) + .12;
  const B = { x, z, w, d, Y, g, niv: Math.max(1, niv), hE, style, color, toit, haut, ouv: [], meubles: [], esc: null, tc: o.tc, enseigne: o.enseigne }; BATIS.push(B);
  const mk = (kind, cx, cz, hx, hz, y0, y1, k = {}) => { const b = { kind, x: cx, z: cz, hx, hz, y0, y1, color, bt: B, ...k }; boxes.push(b); return b; };
  mk(style === "maison" || style === "cabane" || style === "vieux" ? "toit" : "bat", x, z, w / 2, d / 2, g - 1, Y, { dalle: 1 });
  const long = w >= d, Li = (long ? w : d) - 2 * e, li = (long ? d : w) - 2 * e, etage = B.niv > 1 && Li >= 5.9 && li >= 3.2, fond = (portes[0][0] + 2) % 4; if (!etage) B.niv = 1;
  // local (a le long du grand côté, b en travers) vers le monde
  const W = (a, b) => long ? [x + a, z + b] : [x + b, z + a], sb = long ? (fond === 0 ? 1 : fond === 2 ? -1 : 1) : (fond === 1 ? 1 : fond === 3 ? -1 : 1);
  for (let k = 0; k < B.niv; k++) {
    const y0 = Y + k * hE, y1 = y0 + hE;
    for (let s = 0; s < 4; s++) {
      const X = s % 2 === 1, L = X ? d - e : w + e, sg = s < 2 ? 1 : -1, O = [];
      if (!k) for (const [c, u] of portes) if (c === s) O.push({ u, l: lp, a: 0, b: 2.35, porte: 1 });
      const n = Math.max(1, Math.round((L - 1.6) / 3.1)), pas = (L - 1.6) / n; for (let i = 0; i < n; i++) { const u = (i - (n - 1) / 2) * pas; if (!O.some((q) => Math.abs(q.u - u) < (q.l + 1.5) / 2 + .35) && !(style === "industriel" && k === 0 && i % 2)) O.push({ u, l: style === "commerce" && !k ? Math.min(2.4, pas - .7) : 1.25, a: style === "commerce" && !k ? .6 : .95, b: style === "commerce" && !k ? 2.6 : 2.3 }); }
      O.sort((p, q) => p.u - q.u); let c = -L / 2;
      const seg = (u0, u1, a, b) => { if (u1 - u0 < .06 || b - a < .06) return; const m = (u0 + u1) / 2, h = (u1 - u0) / 2; X ? mk("mur", x + sg * (w - e) / 2, z + m, e / 2, h, y0 + a, y0 + b) : mk("mur", x + m, z + sg * (d - e) / 2, h, e / 2, y0 + a, y0 + b); };
      for (const q of O) { seg(c, q.u - q.l / 2, k ? 0 : -.2, hE); seg(q.u - q.l / 2, q.u + q.l / 2, k ? 0 : -.2, q.a); seg(q.u - q.l / 2, q.u + q.l / 2, q.b, hE); c = q.u + q.l / 2; B.ouv.push({ s, u: q.u, l: q.l, a: q.a, b: q.b, k, porte: q.porte || 0 }); }
      seg(c, L / 2, k ? 0 : -.2, hE);
    }
    if (k) { // plancher de l'étage, troué au-dessus de l'escalier
      const a0 = -Li / 2 + .15, a1 = a0 + 4.4, b0 = sb * (li / 2 - 1.45), b1 = sb * li / 2, dalle = (aa, ab, ba, bb) => { if (Math.abs(ab - aa) < .3 || Math.abs(bb - ba) < .3) return; const [cx, cz] = W((aa + ab) / 2, (ba + bb) / 2), ha = Math.abs(ab - aa) / 2, hb = Math.abs(bb - ba) / 2; mk("toit", cx, cz, long ? ha : hb, long ? hb : ha, y0 - .24, y0, { plancher: 1 }); };
      dalle(-Li / 2 - e, Li / 2 + e, -sb * (li / 2 + e), b0); dalle(a1, Li / 2 + e, b0, b1 + sb * e); dalle(-Li / 2 - e, a0, b0, b1 + sb * e);
      const [cx, cz] = W((a0 + a1) / 2, (b0 + b1) / 2); B.esc = mk("mur", cx, cz, long ? 2.2 : .7, long ? .7 : 2.2, Y, Y + hE, { rampe: { ax: long ? "x" : "z", s: 1 }, bas: Y - .2, escalier: 1 });
    }
  }
  const Yt = Y + B.niv * hE;
  if (haut) mk("bat", x, z, w / 2, d / 2, Yt, Yt + haut, { plein: 1, style });
  else if (toit === "pente") roof(mk("toit", x, z, w / 2 + .55, d / 2 + .55, Yt, Yt + .22, { couv: 1 }), .62);
  else mk("toit", x, z, w / 2 + .15, d / 2 + .15, Yt, Yt + .3, { couv: 1 });
  // marche devant chaque porte quand le sol est plus bas que la dalle
  for (const [c, u] of portes) { const X = c % 2 === 1, sg = c < 2 ? 1 : -1, px = X ? x + sg * (w / 2 + .9) : x + u, pz = X ? z + u : z + sg * (d / 2 + .9), gy = height(X ? x + sg * (w / 2 + 1.9) : px, X ? pz : z + sg * (d / 2 + 1.9)); if (Y - gy > .3) mk("mur", px, pz, X ? .9 : lp / 2 + .2, X ? lp / 2 + .2 : .9, gy - .6, Y, { rampe: { ax: X ? "x" : "z", s: -sg }, bas: gy - .6, perron: 1 }); spots.push([X ? x + sg * (w / 2 + 3) : px, X ? pz : z + sg * (d / 2 + 3)]); }
  // mobilier : petits obstacles bas, coffres au fond
  const pose = (t, a, b, ha, hb, h, ang = 0, k = 0) => { const [cx, cz] = W(a, b); mk("objet", cx, cz, long ? ha : hb, long ? hb : ha, Y + k * hE, Y + k * hE + h, { meuble: 1 }); B.meubles.push({ t, x: cx, z: cz, y: Y + k * hE, long, ang, ha, hb, h }); };
  if (meubles) { const A = Li / 2, C = li / 2;
    if (style === "commerce") { pose("comptoir", A - 2.2, -sb * (C - 1.6) * 0, 1.2, .38, 1.02); pose("etagere", -A + 1.4, sb * (C - .32), 1.1, .24, 1.9); pose("etagere", 0, sb * (C - .32), 1.1, .24, 1.9); }
    else if (style === "industriel") { pose("palette", A - 1.4, sb * (C - 1.2), .7, .6, .9); pose("etabli", -A + 1.3, -sb * (C - .5) * (etage ? -1 : 1) * (etage ? 0 : 1) + (etage ? -sb * (C - .5) : 0), 1, .36, .92); }
    else { pose("table", A - 1.5, -sb * (C - 1.1), .7, .45, .76); if (Li > 6.4) pose("etagere", A - .3 - .22, sb * (C - 1.3) * (etage ? 0 : 1), .24, .8, 1.8); if (etage) pose("lit", A - 1.2, -sb * (C - .62), 1, .52, .5, 0, 1); else if (li > 4.4) pose("lit", -A + 1.15, sb * (C - .62), 1, .52, .5); } }
  for (let i = 0; i < coffres; i++) { const A = Li / 2, C = li / 2, [cx, cz] = W(etage ? A - .8 : style === "commerce" ? (i ? -A + 3.4 : A - .9) : i * 1.6, sb * (C - .7)); chest(cx, cz); }
  { const [cx, cz] = W(0, -sb * .4); spots.push([cx, cz]); }
  return B;
}

const PLAN = ["maisons", "tour", "marche", "tour", "parc", "maisons", "maisons", "marche", "tour"];
export const BLOCKS = [];
PLAN.forEach((type, i) => {
  const cx = TX[i % 3] + 20, cz = TZ[(i / 3) | 0] + 20; BLOCKS.push({ type, x: cx, z: cz }); spots.push([cx, cz]);
  if (type === "maisons") {
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const b = roof(box("bat", cx + sx * 7.6, cz + sz * 7.6, 9, 9, 4 + ((R() * 3) | 0) * 3.2, pick(WALLS)), .78); if (sx === sz) b.pente.ax = "x"; b.style = "maison"; }
    crate(cx + 1, cz - 1); chest(cx, cz + 8); chest(cx - 8, cz);
  } else if (type === "tour") {
    { const k = (R() * 4) | 0, qg = i === 1; Object.assign(box("bat", cx - 4.5, cz - 4.5, qg ? 17 : 15, qg ? 17 : 15, qg ? 45.8 : 26.6 + k * 3.2, qg ? 0xc9c0b0 : i === 3 ? 0x7f8c94 : 0xb9ab95), { style: qg ? "pierre" : i === 3 ? "moderne" : "pierre" }); pick(WALLS); } pick(WALLS); batisse(cx + 9, cz + 6, 7, 11, { hE: 3.6, style: "brique", color: 0x8f5a47, haut: 7, portes: [[1, -2.2], [2, 0]], toit: "plat" });
    crate(cx - 2, cz + 7); crate(cx - .4, cz + 7.3, 1.2); crate(cx + 9, cz - 6); chest(cx - 7, cz + 6); chest(cx + 6, cz - 9);
  } else if (type === "marche") {
    pick(WALLS); pick(WALLS); batisse(cx, cz - 9, 24, 7.5, { hE: 4, style: "commerce", color: i === 2 ? 0xc9bfae : 0xb3a089, haut: 1.6, portes: [[0, -6], [0, 6], [2, 0]], lp: 2.2, toit: "plat", enseigne: i }); batisse(cx, cz + 9, 24, 7.5, { hE: 3.7, style: "commerce", color: i === 2 ? 0x94604c : 0xa7a298, haut: 8.7, portes: [[2, -6], [2, 6], [0, 0]], lp: 2.2, coffres: 2, toit: "plat", enseigne: i + 3 });
    for (const k of [-7, 0, 7]) crate(cx + k, cz + (R() - .5) * 5, 1.4); chest(cx + 3, cz); chest(cx - 10.5, cz + 2);
  } else {
    rounds.push({ kind: "fontaine", x: cx, z: cz, r: 3, y1: height(cx, cz) + .9 });
    for (let k = 0; k < 9; k++) { const a = k / 9 * 6.283; rounds.push({ kind: "arbre", x: cx + Math.cos(a) * 9.5, z: cz + Math.sin(a) * 9.5, r: .45, y1: height(cx, cz) + 7, s: .9 + R() * .3, v: 1 }); }
    chest(cx + 5, cz + 1);
  }
});
MAISONS.forEach(([x, z]) => {
  { const c = pick(WALLS), n = BATIS.length; batisse(x, z, n % 3 === 1 ? 9 : 8, 6.4, { niv: n % 3 === 1 ? 2 : 1, style: "maison", color: c, portes: [[0, n % 2 ? 1.4 : -1.4]] }); } crate(x + 6, z + 1); crate(x - 5.4, z - 2, 1.2); spots.push([x + 2, z + 7]);
});
[[-112, 62, 12, 3], [-112, 65, 12, 3], [-98, 60, 3, 12], [-104, 74, 12, 3], [-90, 67, 3, 9], [-94, 78, 12, 3]].forEach(([x, z, w, d], i) => { box("conteneur", x, z, w, d, 3, CONT[i]); if (i % 3 === 0) box("conteneur", x, z, w, d, 3, CONT[i + 2], 3); });
chest(-112, 71); chest(-104, 66); spots.push([-108, 70]);
// Hangar : trois murs et un toit, on peut entrer dedans, même en voiture.
{ const x = -72, z = 74; box("mur", x, z - 8, 20, .6, 5.5, 0xd9d2c4); box("mur", x - 10, z, .6, 16, 5.5, 0xd9d2c4); box("mur", x + 10, z, .6, 16, 5.5, 0xd9d2c4); box("toit", x, z, 21, 17, .5, 0xf26b5b, 5.5); chest(x - 7, z - 5); chest(x + 7, z - 5); spots.push([x, z + 2]); }

// Maison où l'on entre : quatre murs fins, une porte, un toit ou non (ruine). cote : 0 +z, 1 +x, 2 -z, 3 -x.
function maison(x, z, w, d, h, cote, c, ruine = 0) {
  const e = .5, P = 1.8, Q = rng((x * 31 + z * 17) | 0), mur = (mx, mz, mw, md, k) => { const hh = ruine ? h * (.35 + Q() * .6) : h; if (mw > .3 || md > .3) Object.assign(box("mur", mx, mz, mw, md, k ? .8 : hh, c, k ? h - .8 : 0), { vieux: 1 }); };
  [[0, d / 2, 0], [w / 2, 0, 1], [0, -d / 2, 0], [-w / 2, 0, 1]].forEach(([ox, oz, v], i) => { const L = v ? d : w;
    if (i !== cote) return mur(x + ox, z + oz, v ? e : L, v ? L : e);
    const l = (L - P) / 2; for (const s of [-1, 1]) { const o = s * (P / 2 + l / 2); mur(x + ox + (v ? 0 : o), z + oz + (v ? o : 0), v ? e : l, v ? l : e); } if (!ruine) mur(x + ox, z + oz, v ? e : P, v ? P : e, 1); });
  if (!ruine) Object.assign(box("toit", x, z, w + 1, d + 1, .4, 0x8a6a4a, h), { vieux: 1 }); spots.push([x + [0, w / 2 + 3, 0, -w / 2 - 3][cote], z + [d / 2 + 3, 0, -d / 2 - 3, 0][cote]]);
}
// Vieux-Brisants : le village abandonné.
{ const X = -186, Z = 222, V = [0xcdbb9c, 0xb7a58a, 0xd9c9b0, 0xa9b3a8, 0xc7a98f];
  [[-22, -14, 9, 7, 0, 0], [-4, -20, 8, 8, 0, 0], [16, -14, 10, 7, 3, 1], [-24, 8, 8, 9, 1, 0], [20, 10, 9, 8, 3, 0], [-6, 22, 11, 7, 2, 0], [10, 26, 7, 7, 2, 1], [-30, 26, 7, 6, 1, 1], [32, -4, 6, 6, 3, 1]].forEach(([dx, dz, w, d, c, ru], i) => { if (ru) { maison(X + dx, Z + dz, w, d, 3.4, c, V[i % 5], ru); if (i % 3 !== 2) chest(X + dx - w / 2 + 1.6, Z + dz - d / 2 + 1.6); } else batisse(X + dx, Z + dz, w + (i === 5 ? 0 : 0), d, { niv: i === 5 || i === 2 ? 2 : 1, hE: 3.1, style: "vieux", color: V[i % 5], portes: [[c, 0]], coffres: i % 3 !== 2 ? 1 : 0 }); });
  rounds.push({ kind: "puits", x: X, z: Z + 2, r: 1.5, y1: height(X, Z + 2) + 1.1 }); crate(X + 5, Z + 4); crate(X - 8, Z - 3, 1.2); crate(X + 3, Z - 8, 1.3); chest(X + 2, Z + 8); spots.push([X, Z - 6], [X + 10, Z + 2], [X - 12, Z + 14]); carSpots.push([X + 6, Z - 30, 1.2]); }
// Quai des Cuves : entrepôt ouvert, cuves, conteneurs.
{ const x = -152, z = 56, c = 0xc9cdd2; box("mur", x, z - 9, 24, .6, 7, c); box("mur", x - 12, z, .6, 18, 7, c); box("mur", x + 12, z - 5.5, .6, 7, 7, c); box("mur", x + 12, z + 5.5, .6, 7, 7, c); box("toit", x, z, 25, 19, .5, 0x3f7fa6, 7);
  crate(x - 8, z - 5); crate(x - 6.4, z - 5.2, 1.2); crate(x + 6, z + 4); box("conteneur", x - 2, z - 4, 12, 3, 3, CONT[2]); chest(x + 8, z - 6); chest(x - 9, z + 5); spots.push([x + 16, z], [x, z + 13]);
  for (const [cx, cz, cr] of [[-150, 86, 3.4], [-159, 93, 3.4], [-146, 97, 2.6], [-170, 78, 3]]) rounds.push({ kind: "cuve", x: cx, z: cz, r: cr, y1: height(cx, cz) + 7.5 });
  [[-168, 62, 3, 12], [-172, 62, 3, 12], [-136, 34, 12, 3], [-160, 106, 12, 3]].forEach(([bx, bz, w, d], i) => { box("conteneur", bx, bz, w, d, 3, CONT[(i + 3) % 7]); if (i === 0) box("conteneur", bx, bz, w, d, 3, CONT[5], 3); }); chest(-164, 86); chest(-140, 40); spots.push([-156, 82], [-142, 44]); carSpots.push([-134, 60, 0]); }
// Lieux secrets.
{ const [cx, cz] = [196, -228]; for (let i = 0; i < 9; i++) if (i !== 2) { const a = i / 9 * 6.283, x = cx + Math.cos(a) * 11, z = cz + Math.sin(a) * 11, rr = 2.6 + (i % 3) * .7; rounds.push({ kind: "rocher", x, z, r: rr, y1: height(x, z) + rr * 1.1, a: i }); } chest(cx, cz); chest(cx + 3, cz - 2); spots.push([cx + 2, cz + 3]); }
{ const [x, z] = [-214, -166]; maison(x, z - 1, 5, 4, 3, 0, 0xd8d2c6); chest(x, z - 1.4); chest(x + 3.6, z + 3); spots.push([x - 2, z + 5]); }
{ chest(ILOT[0], ILOT[1]); chest(ILOT[0] + 3, ILOT[1] - 2); crate(ILOT[0] - 3, ILOT[1] + 2); spots.push([ILOT[0] + 1, ILOT[1] + 4]); }
{ const [x, z] = [96, 262], c = 0x6f7a63; box("mur", x, z - 4, 9, .6, 2.6, c); box("mur", x - 4.5, z, .6, 8, 2.6, c); box("mur", x + 4.5, z, .6, 8, 2.6, c); box("mur", x - 2.9, z + 4, 3.2, .6, 2.6, c); box("mur", x + 2.9, z + 4, 3.2, .6, 2.6, c); Object.assign(box("toit", x, z, 10.4, 9.4, .5, 0x5f9a3c, 2.6), { vieux: 1 }); chest(x - 2.4, z - 2); chest(x + 2.4, z - 2); crate(x + 2.6, z + 1.6, 1.2); spots.push([x, z + 8]); }
// Cabanes et ruines isolées dans les nouveaux coins.
CABANES.forEach(([x, z, ru], i) => { if (height(x, z) < 1.6) return; if (ru) { maison(x, z, 7, 6, 3.2, i % 4, WALLS[(i * 3) % 7], ru); chest(x - 1.6, z - 1); } else batisse(x, z, 7, 6, { style: "cabane", color: 0x7a5a3c, hE: 3, portes: [[i % 4, 0]] }); if (i % 2) crate(x + 5.4, z + 1); });
for (const [x, z, a] of [[150, 2, 1.57], [244, -70, .6], [-150, 150, .3], [40, 200, 0]]) carSpots.push([x, z, a]);

for (const [x, z, a] of [[-27.4, 40, 0], [12.6, 0, 0], [52.5, 80, 0], [30, 17.4, 1.57], [70, 62.6, 1.57], [87.4, 34, 0], [-72, 72, 3.14], [-131, 0, 0], [52, -66, 0], [0, 137, 1.2]]) carSpots.push([x, z, a]);
// Véhicules : type de chaque emplacement, stations-service (pompes : on y fait le plein) et garages (on y entre pour réparer).
["toutterrain", "camion", "pickup", "toutterrain", "moto", "suv", "berline", "sportive", "camionnette", "moto", "suv", "supercar", "pickup", "berline", "camionnette", "sportive"].forEach((t, i) => carSpots[i]?.push(t));
export const STATIONS = [], GARAGES = [{ nom: "Hangar du Quai", x: -72, z: 74, hx: 9.4, hz: 7.6 }];
function station(nom, x, z, garage) {
  const S = { nom, x, z, hx: 9, hz: 6.5, y: height(x, z), pompes: [[x - 3, z], [x + 3, z]] }; STATIONS.push(S);
  box("toit", x, z, 13, 7.5, .45, 0xe8eaec, 4.3).auvent = true; for (const k of [-5.6, 5.6]) box("mur", x + k, z, .45, .45, 4.3, 0xcfd4d8).pilier = true;
  for (const [px, pz] of S.pompes) rounds.push({ kind: "pompe", x: px, z: pz, r: .5, y1: height(px, pz) + 1.7 });
  box("mur", x, z - 12.2, 8, .5, 3.2, 0xd9d2c4); box("mur", x - 4, z - 10, .5, 4.6, 3.2, 0xd9d2c4); box("mur", x + 4, z - 10, .5, 4.6, 3.2, 0xd9d2c4); box("toit", x, z - 10, 9, 5.6, .4, 0x2f6b8f, 3.2); chest(x - 2, z - 10.6); spots.push([x + 2, z - 5]);
  if (garage) { const [gx, gz] = garage, A = { nom: "Garage " + nom, x: gx, z: gz, hx: 4.4, hz: 5.2 }; GARAGES.push(A); box("mur", gx, gz - 5.6, 10, .5, 4.4, 0xc9c2b4); box("mur", gx - 5, gz, .5, 11.2, 4.4, 0xc9c2b4); box("mur", gx + 5, gz, .5, 11.2, 4.4, 0xc9c2b4); box("toit", gx, gz, 11, 12, .45, 0x8f3b2f, 4.4); }
  return S;
}
station("du Cap", 120, -20, [103, -22]); station("du Nord", 2, 153, null);
for (const s of [[128, -12, 1.57, "berline"], [103, -22, 0, "toutterrain"], [11, 150, 0, "camion"], [-140, -46, .4, "moto"], [140, -60, .2, "sportive"], [-100, 118, 2.4, "pickup"]]) carSpots.push(s);

// Mobilier : chaque objet a son propre obstacle. [modèle, x, z, angle, largeur, profondeur, hauteur, étage]
const put1 = (m, x, z, a, w, d, h, lift = 0) => { const b = box("objet", x, z, w, d, h, 0, lift); objets.push({ m, x, z, a, y: lift ? b.y0 : height(x, z) }); };
BLOCKS.forEach(({ type, x, z }, i) => {
  for (const [k, u] of [[0, -5.5], [1, 5.5], [2, -5.5], [3, 5.5]]) { const a = k * Math.PI / 2, px = x + Math.sin(a) * 14.5 + Math.cos(a) * u, pz = z + Math.cos(a) * 14.5 - Math.sin(a) * u; if ((i + k) % 3) rounds.push({ kind: "arbre", x: px, z: pz, r: .28, y1: height(px, pz) + 6, s: .82 + (i * 7 + k * 3) % 5 * .05, v: (i + k) % 2 ? 0 : 1 }); }
  if (type === "tour") { put1("benne", x + 11.55, z - .75, 0, 1.8, 2.4, 1.35); put1("banc", x + 2, z + 11.6, 0, 1.4, .6, .55); const t = boxes.find((b) => b.kind === "bat" && b.x === x - 4.5 && b.z === z - 4.5), H = t.y1 - height(t.x, t.z); put1("clim2", t.x + 3.4, t.z + 4, 0, 1.5, .8, .8, H); put1("clim", t.x - 4.6, t.z + 4.2, 1.57, 1.3, 1.7, 1.1, H); put1("parabole", t.x + 5, t.z - 5, .6, .9, .9, 1.3, H); }
  if (type === "marche") { for (const k of [-1, 1]) put1("parasol", x + k * 4, z + 2.3 * k, k, .5, .5, 2.7); put1("benne", x + 12.4, z - 2, 0, 1.6, 2.2, 1.35); }
  if (type === "parc") for (const k of [0, 1, 2, 3]) { const a = k * 1.571 + .785; put1("banc", x + Math.cos(a) * 5.4, z + Math.sin(a) * 5.4, 1.571 - a, .9, .9, .55); }
});
for (const [x, z] of [[-26, 24.8], [-25, 25.6], [94.6, 56], [94.9, 57.2]]) put1("cone", x, z, 0, .4, .4, .75);

// Quartier général du mode Siège : le grand immeuble et ses trois portes barricadées ; nids d'où sortent les zombies.
export const QG = { x: 25.5, z: -4.5, hx: 8.5, hz: 8.5, h: 45.8, portes: [[0, 1], [-1, 0], [0, -1]].map(([nx, nz]) => ({ x: 25.5 + nx * 8.5, z: -4.5 + nz * 8.5, nx, nz })) };
export const NIDS = [[-30, -20], [90, -20], [10, 60], [50, 60], [-30, 20], [90, 20], [10, -62], [50, -58]];
const roadPts = ROUTES.flat(), pathPts = SENTIERS.flat().filter((_, i) => i % 2 === 0);
const pente = (x, z) => Math.hypot(height(x + 2, z) - height(x - 2, z), height(x, z + 2) - height(x, z - 2)) / 4;
// Grille de travail pour ne pas comparer chaque arbre à tous les autres.
const occ = new Map(), ok = (x, z) => ((x / 8) | 0) * 1000 + ((z / 8) | 0), occPut = (x, z, r) => { for (let i = Math.floor((x - r) / 8); i <= Math.floor((x + r) / 8); i++) for (let j = Math.floor((z - r) / 8); j <= Math.floor((z + r) / 8); j++) { const k = i * 1000 + j; occ.has(k) || occ.set(k, []); occ.get(k).push([x, z, r]); } };
boxes.forEach((b) => occPut(b.x, b.z, Math.max(b.hx, b.hz) + 3)); rounds.forEach((o) => occPut(o.x, o.z, o.r + 2.4)); chestSpots.forEach((c) => occPut(c[0], c[1], 3)); roadPts.forEach((p) => occPut(p[0], p[1], 6)); pathPts.forEach((p) => occPut(p[0], p[1], 2.6));
const pris = (x, z, m) => (occ.get(Math.floor(x / 8) * 1000 + Math.floor(z / 8)) || []).some((o) => Math.abs(x - o[0]) < o[2] + m && Math.abs(z - o[1]) < o[2] + m && (o[2] > 8 || Math.hypot(x - o[0], z - o[1]) < o[2] + m));
const free = (x, z, m) => height(x, z) > 1.3 && !(x > TX[0] - 9 && x < TX[3] + 9 && z > TZ[0] - 9 && z < TZ[3] + 9) && !pris(x, z, m);
const boisAt = (x, z) => Math.max(...[[160, -200, 78], [80, 240, 78], [-255, 80, 62], [-60, -215, 50], [250, 150, 45], [-120, 170, 34]].map(([fx, fz, fr]) => 1 - Math.hypot(x - fx, z - fz) / fr), 0) * (1 - .9 * Math.max(0, ...[[196, -228, 20], [96, 262, 15], [130, -190, 16], [60, 215, 14], [-262, 96, 13]].map(([cx, cz, cr]) => 1 - Math.hypot(x - cx, z - cz) / cr > 0 ? 1 : 0)));
// Essences : 0 palmier, 1 feuillu, 2 sapin, 3 bouleau, 4 arbre mort, 5 grand chêne.
const hasard = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
const arbre = (x, z, s) => { const y = height(x, z), k = hasard(x, z); let v = y < 3.4 && boisAt(x, z) < .2 ? 0 : y > 22 || (y > 12 && R() < .7) ? 2 : 1; if (v === 1) { if (k < .2) v = 3; else if (k < .3) { v = 5; s *= 1.3; } else if (k < .34 && boisAt(x, z) < .5) v = 4; } else if (v === 2 && k < .1) v = 4; rounds.push({ kind: "arbre", x, z, r: (v === 5 ? .62 : v === 3 ? .26 : .4) * s, y1: y + 7 * s, s, v }); occPut(x, z, .4 * s + 2.2); };
for (let i = 0, n = 0; n < 330 && i < 9000; i++) { const x = (R() - .5) * 740, z = (R() - .5) * 740; if (height(x, z) < 44 && pente(x, z) < .75 && free(x, z, .5)) { arbre(x, z, .8 + R() * .7); n++; } }
for (let i = 0, n = 0; n < 620 && i < 60000; i++) { const x = (R() - .5) * 740, z = (R() - .5) * 740, k = boisAt(x, z); if (R() < k * 1.6 && pente(x, z) < .8 && free(x, z, -1)) { arbre(x, z, .85 + R() * .8); n++; } }
for (let i = 0, n = 0; n < 150 && i < 8000; i++) { const x = (R() - .5) * 740, z = (R() - .5) * 740, y = height(x, z), r = 1.1 + R() * 1.9 + (y > 20 ? R() * 1.6 : 0); if ((y > 16 || R() < .22) && y < 68 && free(x, z, r)) { rounds.push({ kind: "rocher", x, z, r, y1: y + r * 1.1, a: R() * 6, t: (hasard(x, z) * 3) | 0 }); occPut(x, z, r + 2.4); n++; } }
for (let i = 0; spots.length < 116 && i < 6000; i++) { const x = (R() - .5) * 660, z = (R() - .5) * 660; if (height(x, z) < 40 && pente(x, z) < .5 && free(x, z, 1)) spots.push([x, z]); }
{ const extra = spots.filter(([x, z]) => Math.hypot(x, z) > 60 && !chestSpots.some((c) => Math.hypot(c[0] - x, c[1] - z) < 14) && !pris(x + 1.5, z, .6) && height(x + 1.5, z) > 1.3); for (let i = 0; i < extra.length && chestSpots.length < 72; i += 2) chest(extra[i][0] + 1.5, extra[i][1]); }

{ const Q = rng(77); for (let i = 0, n = 0; n < 520 && i < 12000; i++) { const x = (Q() - .5) * 720, z = (Q() - .5) * 720; if (height(x, z) < 40 && free(x, z, -.6)) { buissons.push([x, z, .6 + Q() * .8]); n++; } }
  for (const b of boxes) if (b.kind === "bat" && b.pente) for (const [i, j] of [[-1, 1], [1, 1], [1, -1]]) if (Q() < .7) buissons.push([b.x + i * (b.hx + .55), b.z + j * (b.hz - 1.2), .5 + Q() * .3]); }

// Blocs de falaise sur les pentes raides des montagnes, poteaux le long des routes, clôtures, grue du quai.
{ const Q = rng(303); for (let i = 0, n = 0; n < 170 && i < 30000; i++) { const x = (Q() - .5) * 720, z = (Q() - .5) * 720, y = height(x, z), p = pente(x, z); if (y > 14 && y < 80 && p > .55 && p < 1.5 && !pris(x, z, 1.5)) { const r = 1.8 + Q() * 3.2; rounds.push({ kind: "rocher", x, z, r, y1: y + r * 1.25, a: Q() * 6, t: 3 + ((Q() * 2) | 0), f: 1 }); occPut(x, z, r + 1.2); n++; } }
  for (const [x, z] of [[196, -228]]) for (const o of rounds) if (o.kind === "rocher" && Math.hypot(o.x - x, o.z - z) < 14) { o.t = 5; o.y1 = height(o.x, o.z) + o.r * 2.3; } // les Géants : pierres dressées
  ROUTES.forEach((r, ri) => { for (let i = 6, k = 0; i < r.length - 4; i += 5, k++) { const [ax, az] = r[i], [bx, bz] = r[i + 1], l = Math.hypot(bx - ax, bz - az) || 1, sd = k % 2 ? 1 : -1, x = ax - (bz - az) / l * 6.3 * sd, z = az + (bx - ax) / l * 6.3 * sd; if (height(x, z) < 1.4 || pris(x, z, .2) || (x > TX[0] - 12 && x < TX[3] + 12 && z > TZ[0] - 12 && z < TZ[3] + 12)) continue; rounds.push({ kind: "poteau", x, z, r: .17, y1: height(x, z) + 7.4, a: Math.atan2(bx - ax, bz - az), lampe: (k + ri) % 3 === 0, rt: ri, nx: (bz - az) / l * sd, nz: -(bx - ax) / l * sd }); occPut(x, z, 1.2); } });
  for (const x of TX.slice(0, 3)) for (const z of TZ.slice(0, 3)) for (const [dx, dz] of [[20, 5.9], [5.9, 20]]) { const X = x + dx, Z = z + dz; rounds.push({ kind: "poteau", x: X, z: Z, r: .15, y1: height(X, Z) + 6, a: dx > dz ? 0 : 1.57, lampe: true, ville: 1, nx: dx > dz ? 0 : -1, nz: dx > dz ? -1 : 0 }); }
  MAISONS.forEach(([x, z], i) => { if (i % 2) return; const B = BATIS.find((b) => b.x === x && b.z === z); if (!B) return; const hx = B.w / 2 + 3.4, hz = B.d / 2 + 3.2, y = B.Y - .1, cl = (cx, cz, a, b) => { if (!pris(cx, cz, -2.6) || true) boxes.push({ kind: "mur", x: cx, z: cz, hx: a, hz: b, y0: Math.min(height(cx - a, cz - b), height(cx + a, cz + b)) - .5, y1: Math.max(height(cx, cz), y) + 1.05, color: 0x8c7a66, cloture: 1 }); };
    cl(x, z - hz, hx, .08); cl(x - hx, z - hz / 2 + .6, .08, hz / 2 + .6); cl(x + hx, z - hz / 2 + .6, .08, hz / 2 + .6); });
  for (const [dx, dz] of [[-5, -6], [5, -6], [-5, 6], [5, 6]]) rounds.push({ kind: "grue", x: -176 + dx, z: 96 + dz, r: .45, y1: height(-176, 96) + 15, pied: 1 }); }

// Zone de référence (Fort-Corail) : objets posés à la main, affichés par zone.js avec de vrais modèles. r, h : collision ronde ; w, d, h : boîte.
export const ZONE = { x: 30, z: 40, r: 95 }, decorZone = [];
{ const P = (m, x, z, a = 0, s = 1, c = {}) => { const y = c.y ?? height(x, z), o = { m, x, z, y, a, s }; decorZone.push(o); if (c.r) rounds.push({ kind: "objet", x, z, r: c.r, y1: y + c.h, zone: o, casse: c.casse }); if (c.w) boxes.push({ kind: "objet", x, z, hx: c.w / 2, hz: c.d / 2, y0: y, y1: y + c.h, zone: o, casse: c.casse }); return o; };
  for (const o of rounds) if (o.kind === "poteau" && o.ville) decorZone.push({ m: "street_lamp_01", x: o.x, z: o.z, y: height(o.x, o.z), a: Math.atan2(o.nx, o.nz), s: 1.45 });
  for (const o of rounds) if (o.kind === "arbre" && Math.hypot(o.x - 30, o.z - 40) < 16) { o.zone = 1; decorZone.push({ m: decorZone.length % 2 ? "tree_small_02" : "island_tree_02", x: o.x, z: o.z, y: height(o.x, o.z), a: o.x * 3.1 + o.z, s: o.s, arbre: 1 }); }
  // la place : chariot à café, terrasse, bacs, poubelles
  P("CoffeeCart_01", 38.6, 31.4, -.8, 1, { w: 2, d: 2, h: 1.7 }); P("outdoor_table_chair_set_01", 35.2, 30.6, .4, 1, { r: .75, h: .8 }); P("outdoor_table_chair_set_01", 40.6, 35.2, 2.2, 1, { r: .75, h: .8 }); P("outdoor_table_chair_set_01", 21.4, 49.2, 1.1, 1, { r: .75, h: .8 });
  for (const [x, z, a] of [[30, 28.4, 0], [30, 51.6, 3.14], [18.4, 40, 1.57], [41.6, 40, -1.57]]) { P("planter_box_01", x - 1.9 * Math.cos(a), z + 1.9 * Math.sin(a), a, 1.5, { r: .5, h: .6 }); P("planter_box_01", x + 1.9 * Math.cos(a), z - 1.9 * Math.sin(a), a, 1.5, { r: .5, h: .6 }); }
  for (const [x, z] of [[23.2, 33.4], [36.8, 46.6], [44.2, 27.4], [15.6, 52.2], [56.2, 14.2], [3.8, 65.6], [64.2, 25.6], [43.8, 65.8]]) P("metal_trash_can", x, z, x, 1, { r: .32, h: .95, casse: 1 });
  for (const [x, z, a] of [[15.7, 28], [55.7, 31], [4.3, 71], [44.3, 9], [84.3, 52]]) P("fire_hydrant", x, z, a || x, 1.1, { r: .2, h: .85 });
  for (const [x, z, a] of [[15.9, 33.5, 1.57], [44.1, 71.5, -1.57], [55.9, -8, 1.57]]) P("utility_box_01", x, z, a, 1, { r: .35, h: 1.15 });
  for (const [x, z] of [[10, 35], [48.6, 44], [33, 20.8], [26, 61.4], [50, 8], [71, 19.2], [10.8, 76]]) P("water_manhole_cover", x, z, x, 1, { y: height(x, z) + .012 });
  // la ruelle du marché (entre les deux rangées de boutiques) et la cour de l'immeuble
  for (const [x, z, a] of [[58.6, -2.8, .1], [60.3, -3.1, -.05]]) P("concrete_road_barrier", x, z, a, 1, { w: 1.6, d: .7, h: .85 });
  for (const [x, z, s] of [[79.5, 2.6, 1], [80.4, 3.3, 1], [79.9, 2.9, 1]]) P("Barrel_01", x, z, x * 5, s, { r: .3, h: .9, casse: 1 }); decorZone.at(-1).y += .9; rounds.pop();
  for (const [x, z, a, s] of [[62.4, 3.4, .3, 1.5], [63.1, 3.6, 1.2, 1.2], [62.7, 3.5, 2, 1.1], [76.2, -3.2, .8, 1.5]]) P("cardboard_box_01", x, z, a, s, { r: .32, h: .5 * s, casse: 1 }); decorZone.at(-2).y += .75; rounds.splice(-2, 1);
  P("covered_car", 1.2, 31.2, .06, 1, { w: 2, d: 4.5, h: 1.45 }); P("metal_tool_chest", 5.2, 33.4, .5, 1, { r: .4, h: .45 });
  for (const [x, z, a] of [[61, 67.2, 0], [70, 67.2, 0], [21.6, 66.6, 0], [38.4, 66.6, 0], [63.4, 9.6, 3.14], [76.6, 9.6, 3.14]]) P("potted_plant_02", x, z, a + x, 1.6, { r: .35, h: .9 }); }

// Petits détails du sol, sans collision : [x, z, taille, angle].
export const details = { fougeres: [], fleurs: [], roseaux: [], troncs: [], souches: [], cailloux: [], hautes: [] };
{ const Q = rng(404), D = details, A = rounds.filter((o) => o.kind === "arbre" && o.v && o.v !== 3), libre = (x, z) => height(x, z) > 1.3 && !pris(x, z, -.6) && floorAt0(x, z);
  function floorAt0(x, z) { for (const b of boxes) if (Math.abs(x - b.x) < b.hx + .4 && Math.abs(z - b.z) < b.hz + .4) return false; return true; }
  const ville = (x, z) => x > TX[0] - 10 && x < TX[3] + 10 && z > TZ[0] - 10 && z < TZ[3] + 10;
  for (let i = 0; i < 900; i++) { const t = A[(Q() * A.length) | 0], a = Q() * 6.283, d = 1.2 + Q() * 3.5, x = t.x + Math.cos(a) * d, z = t.z + Math.sin(a) * d; if (boisAt(x, z) > .08 && height(x, z) > 1.5) D.fougeres.push([x, z, .7 + Q() * .7, Q() * 6.283]); }
  for (let i = 0; i < 70; i++) { const t = A[(Q() * A.length) | 0], a = Q() * 6.283, x = t.x + Math.cos(a) * 3.2, z = t.z + Math.sin(a) * 3.2; if (boisAt(x, z) > .1 && pente(x, z) < .45 && height(x, z) > 1.6) (i % 3 ? D.troncs : D.souches).push([x, z, .8 + Q() * .5, Q() * 6.283]); }
  for (let i = 0, n = 0; n < 150 && i < 5000; i++) { const cx = (Q() - .5) * 700, cz = (Q() - .5) * 700, h = height(cx, cz); if (h < 2 || h > 26 || pente(cx, cz) > .35 || boisAt(cx, cz) > .45 || ville(cx, cz)) continue; n++; for (let k = 0; k < 9; k++) { const a = Q() * 6.283, d = Math.sqrt(Q()) * 5, x = cx + Math.cos(a) * d, z = cz + Math.sin(a) * d; if (libre(x, z)) D.fleurs.push([x, z, .7 + Q() * .6, n % 4]); } }
  for (let i = 0, n = 0; n < 700 && i < 20000; i++) { const x = (Q() - .5) * 740, z = (Q() - .5) * 740, h = height(x, z); if (h < 1.6 || h > 30 || pente(x, z) > .6 || ville(x, z) || !libre(x, z)) continue; D.hautes.push([x, z, .7 + Q() * .8, Q() * 6.283]); n++; }
  for (let i = 0, n = 0; n < 260 && i < 60000; i++) { const lac = i % 2, a = Q() * 6.283, d = lac ? LAC.r * (.75 + Q() * .5) : 0, x = lac ? LAC.x + Math.cos(a) * d : (Q() - .5) * 740, z = lac ? LAC.z + Math.sin(a) * d : (Q() - .5) * 740, h = height(x, z), bord = Math.hypot(x, z) > 330; if (h > -.35 && h < .5 && !bord && !ville(x, z)) { D.roseaux.push([x, z, .8 + Q() * .6, Q() * 6.283]); n++; } }
  for (let i = 0, n = 0; n < 900 && i < 20000; i++) { const x = (Q() - .5) * 760, z = (Q() - .5) * 760, h = height(x, z), p = pente(x, z); if (h < .3 || ville(x, z) || !libre(x, z) || (p < .3 && h < 20 && Q() < .7)) continue; D.cailloux.push([x, z, .18 + Q() * Q() * .7, Q() * 6.283]); n++; } }

const grid = new Map(), key = (i, j) => i * 100 + j, G = 16;
const put = (o, hx, hz) => { for (let i = Math.floor((o.x - hx) / G); i <= Math.floor((o.x + hx) / G); i++) for (let j = Math.floor((o.z - hz) / G); j <= Math.floor((o.z + hz) / G); j++) { const k = key(i, j); grid.has(k) || grid.set(k, []); grid.get(k).push(o); } };
boxes.forEach((b) => put(b, b.hx + 2, b.hz + 2)); rounds.forEach((o) => put(o, o.r + 2, o.r + 2));
const near = (x, z) => grid.get(key(Math.floor(x / G), Math.floor(z / G))) || [];
export const autour = near;
// Constructions du joueur et des robots : obstacles ajoutés et retirés en cours de partie.
export function ajoute(b) { (b.hx ? boxes : rounds).push(b); put(b, (b.hx ?? b.r) + 2, (b.hz ?? b.r) + 2); return b; }
export function retire(b) { const L = b.hx ? boxes : rounds, i = L.indexOf(b); if (i >= 0) L.splice(i, 1); for (const l of grid.values()) { const j = l.indexOf(b); if (j >= 0) l.splice(j, 1); } }

// Portes et vitres des bâtiments où l'on entre. Une porte fermée est un obstacle fin ; une vitre n'arrête personne
// (on n'y passe qu'en l'enjambant) mais se brise sous les tirs : elle a sa propre grille, lue par rayVitre.
export const PORTES = [], VITRES = []; const gv = new Map();
for (const B of BATIS) for (const o of B.ouv) {
  const X = o.s % 2 === 1, sg = o.s < 2 ? 1 : -1, x = X ? B.x + sg * (B.w - .36) / 2 : B.x + o.u, z = X ? B.z + o.u : B.z + sg * (B.d - .36) / 2, y = B.Y + o.k * B.hE;
  if (o.porte) PORTES.push({ x, z, y, X, sg, l: o.l, h: o.b, ouverte: true, style: B.style, box: { kind: "porte", porte: 1, x, z, hx: X ? .07 : o.l / 2, hz: X ? o.l / 2 : .07, y0: y, y1: y + o.b } });
  else { const v = { x, z, X, sg, l: o.l, hx: X ? .04 : o.l / 2, hz: X ? o.l / 2 : .04, y0: y + o.a, y1: y + o.b, cassee: false, i: VITRES.length }; VITRES.push(v); const k = key(Math.floor(x / G), Math.floor(z / G)); gv.has(k) || gv.set(k, []); gv.get(k).push(v); }
}
export function porte(d, ouverte) { if (d.ouverte === ouverte) return; d.ouverte = ouverte; if (ouverte) retire(d.box); else ajoute(d.box); }
// Première vitre entière sur le rayon, avant la distance max : { v, t } ou null.
export function rayVitre(ox, oy, oz, dx, dy, dz, max) {
  let best = null, t = max, i = Math.floor(ox / G), j = Math.floor(oz / G); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(dx) > 1e-9 ? G / Math.abs(dx) : 1e9, tj = Math.abs(dz) > 1e-9 ? G / Math.abs(dz) : 1e9;
  let ni = Math.abs(dx) > 1e-9 ? ((dx > 0 ? (i + 1) * G : i * G) - ox) / dx : 1e9, nj = Math.abs(dz) > 1e-9 ? ((dz > 0 ? (j + 1) * G : j * G) - oz) / dz : 1e9;
  for (let pas = 0, t0 = 0; pas < 80 && t0 <= t; pas++) {
    const l = gv.get(key(i, j)); if (l) for (const v of l) { if (v.cassee) continue; const u = rayBoite(ox, oy, oz, dx, dy, dz, v, t); if (u < t) { t = u; best = v; } }
    if (ni < nj) { t0 = ni; ni += ti; i += si; } else { t0 = nj; nj += tj; j += sj; }
  }
  return best && { v: best, t };
}
export function vitrePres(x, z, y, r) { let best = null; for (const v of gv.get(key(Math.floor(x / G), Math.floor(z / G))) || []) if (!v.cassee && y + 1.2 > v.y0 && y < v.y1 && Math.abs(x - v.x) < v.hx + r && Math.abs(z - v.z) < v.hz + r) best = v; return best; }
// Obstacle qui occupe la tranche [y0, y1] à moins de r du point : sert à savoir si l'on peut se relever ou se hisser.
export function gene(x, z, y0, y1, r = .3) {
  for (const o of near(x, z)) { const b = o.rampe ? o.bas : o.y0 ?? -99, t = o.rampe ? top(o, x, z) : o.y1; if (t <= y0 || b >= y1) continue; if (o.hx ? Math.abs(x - o.x) < o.hx + r && Math.abs(z - o.z) < o.hz + r : Math.hypot(x - o.x, z - o.z) < o.r + r) return o; }
  return null;
}
export let touche = null; // dernier obstacle arrêté par rayWorld (null : rien, ou le relief)

// Sort un corps rond des murs. Renvoie la poussée subie [x, z].
export function pushOut(e, r, tall = 1.7, stepUp = .5) {
  const x0 = e.x, z0 = e.z;
  for (let pass = 0; pass < 2; pass++) for (const o of near(e.x, e.z)) {
    if ((o.rampe ? top(o, e.x, e.z) : o.y1) <= e.y + stepUp || (o.rampe ? o.bas : o.y0 ?? -99) >= e.y + tall) continue;
    if (o.hx) {
      const cx = Math.max(o.x - o.hx, Math.min(e.x, o.x + o.hx)), cz = Math.max(o.z - o.hz, Math.min(e.z, o.z + o.hz)); let dx = e.x - cx, dz = e.z - cz; const d = Math.hypot(dx, dz);
      if (d >= r) continue;
      if (d > 1e-6) { e.x = cx + dx / d * r; e.z = cz + dz / d * r; }
      else { const px = o.hx + r - Math.abs(e.x - o.x), pz = o.hz + r - Math.abs(e.z - o.z); if (px < pz) e.x += px * (e.x < o.x ? -1 : 1); else e.z += pz * (e.z < o.z ? -1 : 1); }
    } else { const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz) || .01; if (d < o.r + r) { e.x = o.x + dx / d * (o.r + r); e.z = o.z + dz / d * (o.r + r); } }
  }
  return [e.x - x0, e.z - z0];
}
const top = (b, x, z) => { if (b.rampe) { const R = b.rampe, X = R.ax === "x", u = ((X ? x - b.x : z - b.z) * R.s / (X ? b.hx : b.hz) + 1) / 2; return b.y0 + (b.y1 - b.y0) * Math.max(0, Math.min(1, u)); } if (!b.pente) return b.y1; const d = b.pente.ax === "z" ? Math.abs(z - b.z) / b.hz : Math.abs(x - b.x) / b.hx; return b.y1 + b.pente.h * Math.max(0, 1 - d); };
export function floorAt(x, z, y, r = .25) {
  let f = height(x, z);
  for (const o of near(x, z)) if ((o.rampe ? top(o, x, z) : o.y1) <= y + .55 && (o.hx ? Math.abs(x - o.x) < o.hx + r && Math.abs(z - o.z) < o.hz + r : o.kind !== "arbre" && Math.hypot(x - o.x, z - o.z) < o.r)) f = Math.max(f, o.hx ? top(o, x, z) : o.y1);
  return f;
}
export function rayRound(ox, oy, oz, dx, dy, dz, o, r, y0, y1, max) {
  const x = ox - o.x, z = oz - o.z, a = dx * dx + dz * dz, b = x * dx + z * dz, c = x * x + z * z - r * r, D = b * b - a * c;
  if (D < 0 || a < 1e-9) return max;
  const t = (-b - Math.sqrt(D)) / a; if (t < 0 || t >= max) return max; const y = oy + dy * t; return y > y0 && y < y1 ? t : max;
}
function rayRoof(ox, oy, oz, dx, dy, dz, b, max) {
  const X = b.pente.ax === "x", H = b.pente.h, w = X ? b.hx : b.hz, l = X ? b.hz : b.hx, op = X ? ox - b.x : oz - b.z, dp = X ? dx : dz, oq = X ? oz - b.z : ox - b.x, dq = X ? dz : dx, k = H / w; let t = max;
  const ok = (s) => { if (!(s > 0 && s < t)) return; const p = Math.abs(op + dp * s), q = Math.abs(oq + dq * s), y = oy + dy * s - b.y1; if (p <= w + .001 && q <= l + .001 && y >= -.001 && y <= H * (1 - p / w) + .01) t = s; };
  for (const s of [-1, 1]) { const D = dy + s * k * dp; if (Math.abs(D) > 1e-9) ok((b.y1 + H - oy - s * k * op) / D); if (Math.abs(dq) > 1e-9) ok((s * l - oq) / dq); } return t;
}
// Distance au premier mur, arbre ou relief. Parcourt la grille case par case le long du rayon.
let tampon = 0;
function rayBoite(ox, oy, oz, dx, dy, dz, b, t) {
  let a = 0, c = t; const O = [ox, oy, oz], D = [dx, dy, dz], lo = [b.x - b.hx, b.y0, b.z - b.hz], hi = [b.x + b.hx, b.y1, b.z + b.hz];
  for (let k = 0; k < 3 && a < c; k++) { if (Math.abs(D[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi[k]) c = -1; continue; } let p = (lo[k] - O[k]) / D[k], q = (hi[k] - O[k]) / D[k]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); c = Math.min(c, q); }
  if (b.rampe) { if (a < c && a < t) { const R = b.rampe, X = R.ax === "x", k = (b.y1 - b.y0) / (2 * (X ? b.hx : b.hz)) * R.s, op = X ? ox - b.x : oz - b.z, dp = X ? dx : dz, h0 = (b.y0 + b.y1) / 2, sous = (s) => oy + dy * s < h0 + k * (op + dp * s) + .001; if (sous(a)) t = a; else { const D2 = dy - k * dp, s = Math.abs(D2) > 1e-9 ? (h0 + k * op - oy) / D2 : -1; if (s > a && s < c && s < t) t = s; } } return t; }
  if (a < c && a < t) t = a;
  return b.pente ? rayRoof(ox, oy, oz, dx, dy, dz, b, t) : t;
}
export function rayWorld(ox, oy, oz, dx, dy, dz, max, ground = true) {
  let t = max, hit = null; const id = ++tampon, hd = Math.hypot(dx, dz);
  let i = Math.floor(ox / G), j = Math.floor(oz / G); const si = dx > 0 ? 1 : -1, sj = dz > 0 ? 1 : -1, ti = Math.abs(dx) > 1e-9 ? G / Math.abs(dx) : 1e9, tj = Math.abs(dz) > 1e-9 ? G / Math.abs(dz) : 1e9;
  let ni = Math.abs(dx) > 1e-9 ? ((dx > 0 ? (i + 1) * G : i * G) - ox) / dx : 1e9, nj = Math.abs(dz) > 1e-9 ? ((dz > 0 ? (j + 1) * G : j * G) - oz) / dz : 1e9;
  for (let pas = 0, t0 = 0; pas < 80 && t0 <= t; pas++) {
    const l = grid.get(key(i, j)); if (l) for (const o of l) { if (o.vu === id) continue; o.vu = id; const u = o.hx ? rayBoite(ox, oy, oz, dx, dy, dz, o, t) : rayRound(ox, oy, oz, dx, dy, dz, o, o.rv > o.r ? o.rv : o.r, -9, o.y1, t); if (u < t) { t = u; hit = o; } }
    if (hd < 1e-9) break; if (ni < nj) { t0 = ni; ni += ti; i += si; } else { t0 = nj; nj += tj; j += sj; }
  }
  if (ground) for (let s = 1.5; s < t; s += 1.5) if (oy + dy * s < height(ox + dx * s, oz + dz * s)) { touche = null; return Math.max(0, s - .75); }
  touche = hit; return t;
}

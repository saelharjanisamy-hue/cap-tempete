// Équipement des personnages : gilet, ceinture, sac, coiffes, bottes, ajoutés à la géométrie taillée par humains.js.
import * as T from "./lib/three.module.js";

// ---------- Équipement des humains : formes ajoutées à la géométrie du personnage (voir humains.js) ----------
// Repère au repos : y vers le haut, z vers l'avant, x vers la gauche du personnage. Zones : 1 tissu, 4 cuir et toile épaisse, 5 métal, 6 lueur.
const TISSU = 1, CUIR = 4, METAL = 5, LUEUR = 6;
// Boîte aux arêtes arrondies.
export function ronde(w, h, d, r = .012, n = 3) {
  const g = new T.BoxGeometry(w, h, d, n, n, n), P = g.attributes.position, N = g.attributes.normal, a = new T.Vector3(), b = new T.Vector3(); r = Math.min(r, w / 2, h / 2, d / 2);
  for (let i = 0; i < P.count; i++) { a.fromBufferAttribute(P, i); b.set(Math.max(-w / 2 + r, Math.min(w / 2 - r, a.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, a.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, a.z))); a.sub(b); if (a.lengthSq() > 1e-12) { a.normalize(); N.setXYZ(i, a.x, a.y, a.z); P.setXYZ(i, b.x + a.x * r, b.y + a.y * r, b.z + a.z * r); } }
  return g;
}
const pose = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(sx, sy, sz));

export function equipe(t, L, R) {
  const E = L.equip || {}, S = t.S, P = S.P, nv = S.parts.corps.nv, { bassin, genou, cheville, epaule, coude, poignet, cou, ceint, X } = R, sommet = S.haut, tete = X("Head");
  // surface du corps la plus en avant (s = 1) ou en arrière (s = -1) près de (x, y)
  const face = (x, y, s = 1, r = .035) => { let b = -9; for (let i = 0; i < nv; i++) if (Math.abs(P[i * 3] - x) < r && Math.abs(P[i * 3 + 1] - y) < r && Math.abs(P[i * 3]) < .3) b = Math.max(b, P[i * 3 + 2] * s); return b < -8 ? 0 : b * s; };
  // bord du corps le plus à l'extérieur (côté s) à la hauteur y, pour les jambes
  const flanc = (y, s, zc = null) => { let b = 0; for (let i = 0; i < nv; i++) if (Math.abs(P[i * 3 + 1] - y) < .03 && S.wJambe[i] > .5 && P[i * 3] * s > 0 && (zc === null || Math.abs(P[i * 3 + 2] - zc) < .05)) b = Math.max(b, P[i * 3] * s); return b * s; };
  const haut = cou - .05, min = Math.min, dans = (v, a, b) => min(v - a, b - v), tronc = (i) => min(.3 - S.wTete[i], .12 - S.wMain[i]), ey = X("upperarm_l").y;
  if (E.gilet) { const c = E.gilet.c, yb = bassin + .14, c2 = E.gilet.c2 ?? c;
    t.coque((x, y, z, i) => min(dans(y, yb, haut + .03), tronc(i), epaule - .028 - Math.abs(x), Math.hypot(Math.abs(x) - epaule - .02, y - ey + .05) - .12, Math.hypot(x, y - haut - .05) - .1), .041, c, CUIR, 3);
    for (const [k, x] of [-.095, 0, .095].entries()) { const y = yb + .075, z = face(x, y) + .064; t.forme(ronde(.082, .11, .042, .014), pose(x, y, z, -.05, 0, 0), k === 1 ? c2 : c, CUIR); t.forme(ronde(.084, .03, .046, .01), pose(x, y + .046, z + .001, -.05), c2, CUIR); }
    { const y = haut - .17, z = face(.07, y) + .049; t.forme(ronde(.1, .035, .012, .005), pose(.075, y, z, -.2, .15), E.gilet.accent ?? c, E.gilet.lueur ? LUEUR : CUIR); t.forme(ronde(.05, .075, .03, .01), pose(-.085, y - .01, z + .006, -.15, -.15), c2, CUIR); t.forme(new T.CylinderGeometry(.006, .006, .09, 6), pose(-.1, y + .06, z + .004, -.15), 0x15171c, METAL); }
    { const y = yb + .19, z = face(0, y, -1) - .054; t.forme(ronde(.25, .3, .03, .014), pose(0, y, z), c2, CUIR); t.forme(ronde(.12, .05, .012, .005), pose(0, y + .08, z - .018), E.gilet.accent ?? c, E.gilet.lueur ? LUEUR : CUIR); }
  }
  if (E.ceinture) { const c = E.ceinture.c ?? E.ceinture;
    t.coque((x, y, z, i) => min(dans(y, ceint - .05, ceint + .008), .12 - S.wMain[i], .3 - Math.abs(x)), .034, c, CUIR, 3);
    { const z = face(0, ceint - .02) + .038; t.forme(ronde(.05, .04, .012, .004), pose(0, ceint - .02, z), 0x8b8f98, METAL); }
    for (const s of [-1, 1]) { const y = ceint - .06, x = flanc(y, s) + s * .03; t.forme(ronde(.045, .1, .085, .014), pose(x, y, -.01, 0, 0, s * -.06), E.ceinture.c2 ?? c, CUIR); }
    { const y = ceint - .05, z = face(0, y, -1) - .035; t.forme(ronde(.12, .075, .045, .016), pose(0, y, z), E.ceinture.c2 ?? c, CUIR); }
  }
  if (E.etui) { const y = bassin - .17, x = flanc(y, -1) - .028, c = E.etui.c ?? E.etui; t.coque((xx, yy, z, i) => min(-xx, .02 - Math.abs(yy - y - .03), S.wJambe[i] - .6), .023, c, CUIR, 2); t.coque((xx, yy, z, i) => min(-xx, .018 - Math.abs(yy - y + .07), S.wJambe[i] - .6), .023, c, CUIR, 2); t.forme(ronde(.04, .19, .1, .014), pose(x, y - .02, .0, .12, 0, .04), c, CUIR); t.forme(ronde(.03, .07, .04, .01), pose(x - .004, y + .09, -.035, .12), 0x1b1d22, METAL); }
  if (E.poches) for (const s of [-1, 1]) { const y = bassin - .22, x = flanc(y, s) + s * .014; t.forme(ronde(.03, .13, .11, .012), pose(x, y, .0, 0, 0, s * -.05), E.poches, TISSU); t.forme(ronde(.034, .035, .114, .008), pose(x + s * .002, y + .055, 0, 0, 0, s * -.05), E.poches, TISSU); }
  if (E.genoux) { const c = E.genoux; t.coque((x, y, z, i) => min(.03 - Math.abs(y - genou - .005), S.wJambe[i] - .6), .034, 0x15171c, CUIR, 3);
    for (const s of [-1, 1]) { const g = X(s > 0 ? "calf_l" : "calf_r"), z = face(g.x, genou + .01, 1, .04) + .022; t.forme(new T.SphereGeometry(1, 12, 8), pose(g.x, genou + .012, z - .018, 0, 0, 0, .058, .075, .04), c, CUIR); } }
  if (E.epaules) for (const s of [-1, 1]) { const e = X(s > 0 ? "upperarm_l" : "upperarm_r"); t.forme(new T.SphereGeometry(1, 12, 8, 0, Math.PI * 2, 0, Math.PI * .55), pose(e.x + s * .03, e.y + .02, e.z, 0, 0, s * -.45, .075, .045, .072), E.epaules, CUIR); }
  if (E.brassard) t.coque((x, y, z, i) => min(dans(x, epaule + .075, epaule + .135), .1 - S.wMain[i]), .018, E.brassard, E.lueur ? LUEUR : TISSU, 2);
  if (E.brassards) for (const s of [-1, 1]) t.coque((x, y, z, i) => min(dans(x * s, epaule + .075, epaule + .135), .1 - S.wMain[i]), .018, E.brassards, TISSU, 2);
  if (E.montre) { t.coque((x) => dans(x, poignet - .06, poignet - .035), .014, 0x15171c, CUIR); t.forme(ronde(.034, .012, .034, .005), pose(poignet - .047, X("hand_l").y + .04, X("hand_l").z), 0x9aa3ad, METAL, "lowerarm_l"); }
  if (E.foulard) t.coque((x, y, z, i) => min(dans(y, cou - .055, cou + .07), .12 - S.wMain[i], .15 - Math.abs(x)), (x, y, z) => .018 + (z > 0 ? .012 : .004), E.foulard, TISSU, 3);
  if (E.sac) { const c = E.sac.c ?? E.sac, c2 = E.sac.c2 ?? c, y = bassin + .34, z = face(0, y, -1) - (E.gilet ? .135 : .1);
    t.forme(ronde(.27, .38, .15, .05, 4), pose(0, y, z, .04), c, CUIR, "spine_02"); t.forme(ronde(.2, .15, .06, .025), pose(0, y - .08, z - .09, .04), c2, CUIR, "spine_02"); t.forme(new T.CapsuleGeometry(.05, .2, 4, 10), pose(0, y + .21, z + .005, 0, 0, Math.PI / 2), c2, CUIR, "spine_02");
    for (const s of [-1, 1]) { t.forme(ronde(.05, .16, .09, .022), pose(s * .155, y - .06, z, .04), c2, CUIR, "spine_02"); t.coque((x, yy, zz, i) => min(dans(x * s, .085, .13), yy - bassin - .2, zz + .1, tronc(i), haut + .1 - yy), E.gilet ? .036 : .024, c2, CUIR, 2); } }
  // --- tête ---
  let hx = 0, z0 = 9, z1 = -9; for (let i = 0; i < nv; i++) if (S.wTete[i] > .9 && P[i * 3 + 1] > sommet - .17) { hx = Math.max(hx, Math.abs(P[i * 3])); z0 = min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); }
  const hy = sommet - .1, hz = (z0 + z1) / 2, hd = (z1 - z0) / 2, K = 1;
  if (E.casque) { const c = E.casque.c ?? E.casque;
    t.forme(new T.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * .56), pose(0, hy + .012, hz - .004, -.1, 0, 0, hx + .024, .112, hd + .026), c, CUIR, "Head"); t.forme(new T.TorusGeometry(1, .055, 6, 26), pose(0, hy + .01, hz - .002, Math.PI / 2 - .1, 0, 0, hx + .026, hd + .028, .2), E.casque.bord ?? c, CUIR, "Head");
    for (const s of [-1, 1]) t.forme(ronde(.03, .075, .06, .014), pose(s * (hx + .016), hy - .03, hz - .01), E.casque.c2 ?? 0x1a1c22, CUIR, "Head");
    if (E.casque.bande) t.forme(new T.TorusGeometry(1, .03, 5, 26), pose(0, hy + .055, hz - .008, Math.PI / 2 - .1, 0, 0, hx + .016, hd + .018, .5), E.casque.bande, E.casque.lueur ? LUEUR : CUIR, "Head");
    if (E.casque.lunettes) { t.forme(ronde(.15, .05, .04, .02), pose(0, hy + .07, hz + hd - .004, -.5), 0x15171c, CUIR, "Head"); t.forme(ronde(.13, .034, .012, .006), pose(0, hy + .078, hz + hd + .012, -.5), E.casque.lunettes, METAL, "Head"); }
  }
  if (E.casquette) { const c = E.casquette.c ?? E.casquette; { const g = new T.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * .5), Pg = g.attributes.position; for (let i = 0; i < Pg.count; i++) { const y = Pg.getY(i), z = Pg.getZ(i); Pg.setY(i, Math.pow(y, .8) * (z > 0 ? 1 + .12 * z : 1)); } g.computeVertexNormals(); t.forme(g, pose(0, hy + .034, hz - .002, -.05, 0, 0, hx + .007, .072, hd + .01), c, TISSU, "Head"); }
    t.forme(new T.TorusGeometry(1, .05, 5, 26), pose(0, hy + .038, hz - .002, Math.PI / 2 - .05, 0, 0, hx + .008, hd + .011, .16), c, TISSU, "Head");
    { const g = new T.CylinderGeometry(1, 1, 1, 20, 1, false, -Math.PI / 2, Math.PI), Pg = g.attributes.position; for (let i = 0; i < Pg.count; i++) Pg.setY(i, Pg.getY(i) - .9 * Pg.getX(i) * Pg.getX(i)); g.computeVertexNormals(); t.forme(g, pose(0, hy + .036, hz + hd - .035, .2, 0, 0, hx - .004, .009, .095), c, TISSU, "Head"); } t.forme(new T.SphereGeometry(.012, 8, 6), pose(0, hy + .116, hz - .012), E.casquette.c2 ?? c, TISSU, "Head"); }
  if (E.bonnet) { t.forme(new T.SphereGeometry(1, 20, 10, 0, Math.PI * 2, 0, Math.PI * .56), pose(0, hy + .02, hz - .008, -.2, 0, 0, hx + .014, .104, hd + .016), E.bonnet, TISSU, "Head"); t.forme(new T.TorusGeometry(1, .09, 6, 24), pose(0, hy + .016, hz - .008, Math.PI / 2 - .2, 0, 0, hx + .012, hd + .014, .14), E.bonnet, TISSU, "Head"); }
  if (E.ecouteurs) { const c = E.ecouteurs; t.forme(new T.TorusGeometry(hx + .02, .009, 6, 20, Math.PI), pose(0, hy - .01, hz - .012), c, CUIR, "Head"); for (const s of [-1, 1]) t.forme(new T.CylinderGeometry(.036, .04, .034, 14), pose(s * (hx + .012), hy - .03, hz - .012, 0, 0, Math.PI / 2), c, CUIR, "Head"); t.forme(new T.CylinderGeometry(.004, .004, .1, 5), pose(hx + .002, hy - .075, hz + .05, 1.1, -.5), 0x15171c, METAL, "Head"); t.forme(new T.SphereGeometry(.011, 8, 6), pose(hx - .022, hy - .095, hz + .092), 0x15171c, CUIR, "Head"); }
  if (E.lunettes) { const o = S.parts.oeil; let y = 0, z = -9; for (let i = o.v; i < o.v + o.nv; i++) { y += P[i * 3 + 1] / o.nv; z = Math.max(z, P[i * 3 + 2]); } const c = E.lunettes.c ?? E.lunettes; for (const s of [-1, 1]) t.forme(ronde(.052, .034, .01, .005), pose(s * .033, y, z + .012, 0, s * .12), c, METAL, "Head"); t.forme(ronde(.02, .006, .006, .003), pose(0, y + .006, z + .014), 0x15171c, METAL, "Head"); for (const s of [-1, 1]) t.forme(ronde(.005, .006, .1, .002), pose(s * .066, y + .004, z - .04, 0, s * -.1), 0x15171c, METAL, "Head"); }
  if (E.masque) t.coque((x, y, z, i) => min(S.wTete[i] - .5, dans(y, cou + .03, hy), z - tete.z - .01, .08 - Math.abs(x)), .006, E.masque, TISSU);
  // --- semelles : talon sur le pied, avant sur les orteils ---
  if (L.bottes) for (const s of [-1, 1]) { let x0 = 9, x1 = -9, z0 = 9, z1 = -9; for (let i = 0; i < nv; i++) if (P[i * 3] * s > 0 && P[i * 3 + 1] < .045 && S.wJambe[i] > .5) { x0 = Math.min(x0, P[i * 3]); x1 = Math.max(x1, P[i * 3]); z0 = Math.min(z0, P[i * 3 + 2]); z1 = Math.max(z1, P[i * 3 + 2]); } const zb = X(s > 0 ? "ball_l" : "ball_r").z, w = x1 - x0 + .03, c = L.bottes.semelle ?? 0x16171b, xm = (x0 + x1) / 2;
    t.forme(ronde(w, .04, zb - z0 + .05, .014), pose(xm, .004, (z0 + zb) / 2 - .014), c, CUIR, s > 0 ? "foot_l" : "foot_r"); t.forme(ronde(w, .036, z1 - zb + .04, .014), pose(xm, .003, (zb + z1) / 2 + .012), c, CUIR, s > 0 ? "ball_l" : "ball_r");
    t.coque((x, y, z, i) => min(x * s, .016 - Math.abs(y - R.tige + .014), S.wJambe[i] - .5), .03, L.bottes.c2 ?? L.bottes.c, CUIR, 3);
    { const os = s > 0 ? "foot_l" : "foot_r", ob = s > 0 ? "ball_l" : "ball_r", cu = L.bottes.c, yp = cheville * .5 + .02; t.forme(new T.SphereGeometry(1, 12, 8), pose(xm, .042, z1 - .035, 0, 0, 0, w * .52, .042, .062), cu, CUIR, ob); t.forme(ronde(w * .92, .075, .06, .028), pose(xm, .05, z0 + .028), L.bottes.c2 ?? cu, CUIR, os); t.forme(ronde(w * .5, .02, .11, .008), pose(xm, yp + .055, (zb + z0) / 2 + .05, -.75), L.bottes.c2 ?? cu, CUIR, os); for (let k = 0; k < 3; k++) t.forme(ronde(w * .62, .007, .008, .003), pose(xm, yp + .04 + k * .022, (zb + z0) / 2 + .075 - k * .022, -.75), 0x0f1013, CUIR, os); } }
}

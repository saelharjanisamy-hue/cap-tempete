// Affichage du battle royale : butin au sol, constructions, aperçu de la pièce à poser.
import * as T from "./lib/three.module.js";
import { Amas } from "./materiau.js";
import { RARETES, MATS } from "./royale.js";
import { objets, acier } from "./armesvue.js";

const MUNC = { leger: 0xf0c84a, moyen: 0x5aa2ff, cart: 0xff6a4a, lourd: 0xb56bff, orbe: 0x4be0c8 };
const teinte = (c, k) => new T.Color(c).multiplyScalar(k).getHex();

// Géométrie d'une pièce, origine au pied de la pièce (x, y0, z).
function forme(p) {
  const A = new Amas(), c = MATS[p.m].c, H = p.y1 - p.y0, mat = p.m === "bois" ? 1 : p.m === "pierre" ? 2 : 6, X = p.hx < 1;
  const B = (u, y, v, su, sy, sv, k = 1, o = {}) => X ? A.box(v, y, u, sv, sy, su, teinte(c, k), { mat, ...o }) : A.box(u, y, v, su, sy, sv, teinte(c, k), { mat, ...o });
  const pan = (u0, u1, y0, y1) => {
    const w = u1 - u0, h = y1 - y0, u = (u0 + u1) / 2;
    if (p.m === "bois") { const n = Math.max(1, Math.round(w / .8)); for (let i = 0; i < n; i++) B(u0 + (i + .5) * w / n, y0 + h / 2, 0, w / n - .04, h, .16, .86 + ((i * 7 + (u0 > 0 ? 3 : 0)) % 4) * .06); B(u, y1 - .3, 0, w, .2, .26, .7); if (h > 1.4) B(u, y0 + .35, 0, w, .2, .26, .7); }
    else if (p.m === "pierre") { const rows = Math.max(1, Math.round(h / .6)); for (let j = 0; j < rows; j++) { const n = Math.max(1, Math.round(w / 1)), dec = j % 2 ? .5 : 0; for (let i = -1; i < n; i++) { const a = Math.max(u0, u0 + (i + dec) * w / n), b = Math.min(u1, u0 + (i + 1 + dec) * w / n); if (b - a > .08) B((a + b) / 2, y0 + (j + .5) * h / rows, 0, b - a - .04, h / rows - .04, .3, .82 + ((i * 5 + j * 3 + 8) % 5) * .055); } } }
    else { B(u, y0 + h / 2, 0, w, h, .1, .92); for (const e of [u0 + .07, u1 - .07]) B(e, y0 + h / 2, 0, .14, h, .2, .7); for (let y = y0 + .15; y < y1; y += .7) B(u, y, 0, w, .1, .18, 1.12); }
  };
  if (p.type === "mur") { if (p.porte) { pan(-2, -.7, 0, H); pan(.7, 2, 0, H); pan(-.7, .7, H - .75, H); } else pan(-2, 2, 0, H); }
  else if (p.type === "rampe") {
    const R = p.rampe, L = Math.hypot(4, H), a = Math.atan2(H, 4) * R.s, o = R.ax === "x" ? { rz: a } : { rx: -a }, k = (v) => teinte(c, v);
    A.box(0, H / 2 - .1, 0, R.ax === "x" ? L : 3.9, .2, R.ax === "x" ? 3.9 : L, k(.95), { mat, ...o });
    for (let i = -3; i <= 3; i++) { const u = i * .57 * 4 / L, y = H / 2 + i * .57 * H / L * R.s + .03; R.ax === "x" ? A.box(u, y, 0, .12, .1, 3.9, k(.72), { mat, ...o }) : A.box(0, y, u, 3.9, .1, .12, k(.72), { mat, ...o }); }
    for (const s of [-1, 1]) { const h2 = H * .78, d = 1.2 * R.s; R.ax === "x" ? A.box(d, h2 / 2 - .2, s * 1.8, .2, h2, .2, k(.66), { mat }) : A.box(s * 1.8, h2 / 2 - .2, d, .2, h2, .2, k(.66), { mat }); }
  } else {
    const k = (v) => teinte(c, v); for (let i = 0; i < 5; i++) A.box(-1.6 + i * .8, H / 2, 0, .76, H, 4, k(.86 + (i % 3) * .07), { mat }); for (const s of [-1, 1]) A.box(0, H / 2 - .06, s * 1.9, 4, H + .1, .16, k(.68), { mat });
    if (p.type === "toit") { const h = 1.3, L = Math.hypot(2, h) + .15, a = Math.atan2(h, 2), ax = p.pente?.ax === "z"; for (const s of [-1, 1]) ax ? A.box(0, H + h / 2, s * 1, 4.2, .16, L, k(s > 0 ? .8 : .95), { mat, rx: s * a }) : A.box(s * 1, H + h / 2, 0, L, .16, 4.2, k(s > 0 ? .8 : .95), { mat, rz: -s * a }); ax ? A.box(0, H + h + .02, 0, 4.3, .14, .22, k(.6), { mat }) : A.box(0, H + h + .02, 0, .22, .14, 4.3, k(.6), { mat }); }
  }
  return A.geometry();
}
const cle = (p) => `${p.type}${p.porte ? 1 : 0}${p.rampe ? p.rampe.ax + p.rampe.s : ""}${p.m}${p.x},${p.z},${p.y0.toFixed(2)},${p.y1.toFixed(2)}`;

export function makeRoyale({ scene, ombre, peau, paint, geoArme, M, J, GUNS }) {
  const O = new T.Object3D(), col = new T.Color(), simple = new T.MeshStandardMaterial({ vertexColors: true, roughness: .55, metalness: .1 }), N = 28;
  const inst = (g, m, n = N) => { const q = ombre(new T.InstancedMesh(g, m, n)); q.count = 0; return q; };
  const armes = Object.fromEntries(Object.keys(GUNS).filter((k) => k !== "pioche").map((k) => [k, inst(geoArme(k), acier, 20)]));
  const soin = inst(M.fixe("soin"), paint);
  const boite = inst(new Amas().box(0, .13, 0, .42, .26, .28, 0xffffff).box(0, .285, 0, .44, .05, .3, 0x8a8f98).box(0, .13, .143, .3, .1, .01, 0x1b1f29).geometry(), simple);
  const fiole = inst(new Amas().add(new T.CylinderGeometry(.13, .15, .26, 12), 0x3da8ff, new T.Matrix4().makeTranslation(0, .15, 0), 7).add(new T.CylinderGeometry(.055, .09, .12, 10), 0xbfe6ff, new T.Matrix4().makeTranslation(0, .34, 0)).add(new T.CylinderGeometry(.065, .065, .05, 10), 0x7a5a3a, new T.Matrix4().makeTranslation(0, .42, 0)).geometry(), simple);
  const gren = inst(new Amas().add(new T.SphereGeometry(.13, 12, 9), 0x3f5a3a, new T.Matrix4().makeTranslation(0, .16, 0)).add(new T.CylinderGeometry(.05, .05, .09, 8), 0x9aa3ad, new T.Matrix4().makeTranslation(0, .32, 0)).box(.07, .3, 0, .03, .14, .05, 0xc9ced6).geometry(), simple);
  const tas = inst(new Amas().box(0, .06, 0, .5, .1, .16, 0xffffff).box(0, .06, .19, .5, .1, .16, 0xe6e6e6).box(0, .06, -.19, .5, .1, .16, 0xd6d6d6).box(0, .17, .09, .5, .1, .16, 0xf4f4f4).box(0, .17, -.1, .5, .1, .16, 0xdedede).geometry(), simple);
  const hg = new T.CylinderGeometry(.4, .3, 1.5, 16, 1, true).translate(0, .78, 0); { const p = hg.attributes.position, c = new Float32Array(p.count * 3); for (let i = 0; i < p.count; i++) { const v = Math.pow(1 - Math.min(1, p.getY(i) / 1.5), 2) * .55; c[i * 3] = c[i * 3 + 1] = c[i * 3 + 2] = v; } hg.setAttribute("color", new T.BufferAttribute(c, 3)); }
  const halo = new T.InstancedMesh(hg, new T.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: T.AdditiveBlending, depthWrite: false, side: T.DoubleSide, toneMapped: false }), 90); halo.frustumCulled = false; halo.count = 0; scene.add(halo);
  const socle = new T.InstancedMesh(new T.RingGeometry(.24, .36, 20).rotateX(-Math.PI / 2), new T.MeshBasicMaterial({ transparent: true, opacity: .8, blending: T.AdditiveBlending, depthWrite: false, toneMapped: false }), 90); socle.frustumCulled = false; socle.count = 0; scene.add(socle);
  const pieces = new Map(), matP = paint, fMat = new T.MeshBasicMaterial({ color: 0x4fb4ff, transparent: true, opacity: .34, depthWrite: false }), fant = new T.Mesh(new T.BufferGeometry(), fMat); fant.visible = false; fant.renderOrder = 2; scene.add(fant); let fCle = "";
  const OBJ = objets(0), fumi = inst(OBJ.fumi.rotateX(-Math.PI / 2).translate(0, .14, 0), acier, 12), mine = inst(OBJ.mine, acier, 12);
  const all = [...Object.values(armes), soin, boite, fiole, gren, fumi, mine, tas];
  return {
    frame(g, dt, t, proche) {
      for (const m of all) m.count = 0; let nh = 0;
      for (const it of g.butin || []) {
        if (it.got || nh >= 90 || !proche(it)) continue; const m = it.k === "arme" ? armes[it.g] : it.k === "mun" ? boite : it.k === "soin" ? soin : it.k === "potion" ? fiole : it.k === "gren" ? gren : it.k === "fumi" ? fumi : it.k === "mine" ? mine : tas; if (!m || m.count >= m.instanceMatrix.count) continue;
        const pop = Math.min(1, it.t / .3), pose = !it.vy && !it.vx, c = it.k === "arme" ? RARETES[it.r].c : it.k === "mun" ? MUNC[it.m] : it.k === "mat" ? MATS[it.m].c : it.k === "potion" ? 0x3da8ff : it.k === "gren" ? 0x9fd08a : 0xff6a6a;
        O.position.set(it.x, it.y + (pose ? .42 + Math.sin(t * 2.2 + it.id) * .07 : .2), it.z); O.rotation.set(it.k === "arme" ? .25 : 0, t * 1.3 + it.id, 0, "YXZ"); O.scale.setScalar((it.k === "arme" ? 1.35 : it.k === "soin" ? .55 : it.k === "mat" ? .8 : 1) * pop); O.updateMatrix(); m.setMatrixAt(m.count, O.matrix);
        if (m === boite || m === tas) m.setColorAt(m.count, col.set(c)); m.count++;
        if (pose) { O.position.set(it.x, it.y + .03, it.z); O.rotation.set(0, 0, 0); O.scale.set(1, it.k === "arme" ? .8 + it.r * .3 : .55, 1); O.updateMatrix(); halo.setMatrixAt(nh, O.matrix); halo.setColorAt(nh, col.set(c)); O.scale.setScalar(1); O.updateMatrix(); socle.setMatrixAt(nh, O.matrix); socle.setColorAt(nh, col.set(c)); nh++; }
      }
      halo.count = socle.count = nh; for (const m of [...all, halo, socle]) { m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true; }
      // Constructions
      const vus = new Set();
      for (const p of g.batis || []) {
        vus.add(p.id); let m = pieces.get(p.id); const k = cle(p);
        if (!m) { m = new T.Mesh(forme(p), matP); m.castShadow = m.receiveShadow = true; m.k = k; m.s = 0; scene.add(m); pieces.set(p.id, m); }
        else if (m.k !== k) { m.geometry.dispose(); m.geometry = forme(p); m.k = k; }
        m.s = Math.min(1, m.s + dt * 6); const coup = p.coupT !== undefined ? Math.max(0, 1 - (g.time - p.coupT) * 6) : 0;
        m.position.set(p.x, p.y0, p.z); m.scale.set(1 + coup * .04, (.3 + .7 * m.s) * (1 - coup * .03), 1 + coup * .04);
      }
      for (const [id, m] of pieces) if (!vus.has(id)) { scene.remove(m); m.geometry.dispose(); pieces.delete(id); }
      const f = g.fantome; fant.visible = !!f && g.me.alive && !!g.me.bati;
      if (fant.visible) { const k = cle({ ...f, m: "bois" }); if (k !== fCle) { fant.geometry.dispose(); fant.geometry = forme({ ...f, m: "bois" }); fCle = k; } fant.position.set(f.x, f.y0, f.z); fMat.color.set(f.ok ? 0x4fb4ff : 0xff5a4a); fMat.opacity = .3 + .08 * Math.sin(t * 6); }
    },
    event(e) {
      if (e.t === "bati") J(8, { x: e.x, y: e.p.y0 + .3, z: e.z, f: 0, v: 1.6, up: .8, vie: .5, t: .9, grow: 1.2, c: 0xd9cdb8 });
      else if (e.t === "casse") { const c = MATS[e.m].c; J(16, { x: e.x, y: e.y, z: e.z, f: 3, v: 4.5, up: 2.5, vie: .8, t: .26, c: [c, teinte(c, .7)], g: 12, e: 0 }); J(5, { x: e.x, y: e.y, z: e.z, f: 0, v: 1.5, up: 1, vie: .7, t: 1.4, grow: 1.5, c: 0xcfc6b6 }); }
      else if (e.t === "recolte") J(7, { x: e.x, y: e.y, z: e.z, f: 3, v: 3, up: 2.4, vie: .5, t: .16, c: [MATS[e.m].c, teinte(MATS[e.m].c, 1.25)], g: 10, e: 0 });
      else if (e.t === "coup" && e.hit) J(3, { x: e.x, y: e.y, z: e.z, f: 1, v: 2, up: 1.5, vie: .3, t: .12, c: 0xffe2a8, g: 6, e: .4 });
      else if (e.t === "butin" && e.k !== "vide") J(6, { x: e.x, y: e.y + .5, z: e.z, f: 1, v: 1.2, up: 2.6, vie: .5, t: .14, c: e.k === "arme" ? RARETES[e.r || 0].c : 0xffffff, g: 2, e: .5 });
    },
  };
}

import { TEL } from "./leger.js";
// Zone de référence (Fort-Corail) : de vrais modèles 3D (Poly Haven, CC0) chargés à l'approche, instanciés, masqués de loin.
// Les collisions sont dans carte.js ; ici, seulement l'affichage. Sans les fichiers (hors ligne au premier lancement), le décor fabriqué par le code reste affiché.
import * as T from "./lib/three.module.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { mergeGeometries } from "./lib/BufferGeometryUtils.js";
import { height, boxes, BATIS, BLOCKS, ZONE, decorZone, QG, rng } from "./carte.js";
import { monde } from "./materiau.js";

// Sur téléphone (écran tactile) ou avec ?tex=512, les images de plus de 512 px sont réduites au chargement : quatre fois moins de mémoire, Safari iOS fermant la page quand elle en prend trop.
const TEXMAX = (() => { try { const q = new URLSearchParams(location.search).get("tex"); return q ? +q : matchMedia("(pointer: coarse)").matches ? 512 : 4096; } catch (e) { return 4096; } })();
const reduit = (t) => { const im = t && t.image; if (!im || !im.width || Math.max(im.width, im.height) <= TEXMAX || t.userData.reduit) return t; const k = TEXMAX / Math.max(im.width, im.height), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); if (im.close) im.close(); t.image = c; t.userData.reduit = 1; t.needsUpdate = true; return t; };
const reduitMat = (m) => { if (TEL) for (const k of ["normalMap", "roughnessMap", "metalnessMap", "aoMap"]) if (m[k]) { m[k].dispose(); m[k] = null; if (k === "metalnessMap") m.metalness = Math.min(m.metalness, .3); } for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "emissiveMap"]) if (m[k]) reduit(m[k]); };
const FICHIERS = ["kit-murs", "kit-baies", "street_lamp_01", "shrub_03", "fern_02", "flower_gazania", "grass_medium_01", "CoffeeCart_01", "outdoor_table_chair_set_01", "planter_box_01", "metal_trash_can", "fire_hydrant", "utility_box_01", "water_manhole_cover", "concrete_road_barrier", "Barrel_01", "cardboard_box_01", "covered_car", "metal_tool_chest", "potted_plant_02", "CashRegister_01", "Shelf_01", "Sofa_01", "WoodenTable_01", "metal_office_desk", "rollershutter_door", "painted_wooden_bench"];
const q = new T.Quaternion(), e = new T.Euler(), Mx = (x, y, z, ry = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), q.setFromEuler(e.set(0, ry, 0)), new T.Vector3(sx, sy, sz));
// Attributs en flottants (les fichiers sont quantifiés), matrice du nœud appliquée.
function geo(mesh) { const g = new T.BufferGeometry(), s = mesh.geometry; for (const [n, k] of [["position", 3], ["normal", 3], ["uv", 2]]) { const a = s.attributes[n]; if (!a) continue; const f = new Float32Array(a.count * k); for (let i = 0; i < a.count; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k === 3) f[i * k + 2] = a.getZ(i); } g.setAttribute(n, new T.BufferAttribute(f, k)); } if (s.index) g.setIndex(new T.BufferAttribute(Uint32Array.from(s.index.array), 1)); g.applyMatrix4(mesh.matrixWorld); return g; }

export function zone(scene, proc, VENT) {
  let etat = 0, pret = null, vgG = null, rx = 1e9, rz = 1e9, rn = -1, rm = -1; const G = new T.Group(), blocs = []; G.visible = false; scene.add(G);
  const mats = new Map(), matiere = (m, nom, vent) => { const k = nom + m.name + (vent ? "v" : ""); if (mats.has(k)) return mats.get(k); let n = m; reduitMat(m);
    if (/glass/.test(m.name)) { n = new T.MeshStandardMaterial({ color: 0x1c2a33, roughness: .06, metalness: .85 }); n.userData.verre = true; } else { n.transparent = false; n.depthWrite = true; if (m.alphaTest > 0 || m.alphaMode === "MASK" || /leav|branch|shrub|fern|flower|grass|plant/.test(m.name)) { n.alphaTest = .45; n.side = T.DoubleSide; } if (n.map) n.map.anisotropy = 4; }
    mats.set(k, monde(n, "zone" + (vent ? "v" : "") + (n.alphaTest ? "a" : ""), vent ? { vPos: VENT, fEnd: "outgoingLight+=diffuseColor.rgb*.1;" } : {})); return n; };
  // un modèle = des morceaux (géométrie + matière), par nom de nœud pour les kits
  const lire = (g, nom, vent) => { g.scene.updateMatrixWorld(true); const P = new Map(), tout = new Map(); g.scene.traverse((o) => { if (!o.isMesh) return; const p = { g: geo(o), m: matiere(o.material, nom, vent) }, cle = (o.parent && o.parent.isGroup && o.parent !== g.scene ? o.parent.name : o.name); P.has(cle) || P.set(cle, []); P.get(cle).push(p); tout.has(p.m) || tout.set(p.m, []); tout.get(p.m).push(p.g); });
    return { P, tout: [...tout].map(([m, L]) => ({ m, g: L.length > 1 ? mergeGeometries(L) : L[0] })) }; };
  const lot = (x) => { const e = (x.m || x).elements; return Math.max(-2, Math.min(2, Math.round((e[12] - ZONE.x) / 40))) + 5 * Math.max(-2, Math.min(2, Math.round((e[14] - ZONE.z) / 40))); };
  // Les pièces très répétées sont rangées par pâté de maisons : ce qui est hors champ n'est plus envoyé à la carte graphique.
  // Chaque pièce existe en deux mailles : la complète pour ce qui est tout près, l'allégée (zone/l/) pour le reste et pour TOUTES les ombres.
  // o : { teinte, ombre, lo (morceaux allégés), dh (portée de la maille complète, par qualité), dm (portée d'affichage), dens (part gardée) }
  const ENS = [], PLAT = new Map(), h1 = (x, z) => { const v = Math.sin(x * 12.9898 + z * 78.233) * 43758.5453; return v - Math.floor(v); };
  const inst = (parts, M0, grp, o = {}) => { if (!M0.length) return; const lots = new Map(); if (M0.length >= 12 && !o.unLot) for (const x of M0) { const k = lot(x); lots.has(k) || lots.set(k, []); lots.get(k).push(x); } else lots.set(0, M0);
    for (const M of lots.values()) { const E = { it: M.map((x) => { const e = (x.m || x).elements; return { M: e, C: x.c || BLANC, x: e[12], z: e[14], src: x.src, u: h1(e[12], e[14]) }; }), paires: [], dh: o.dh || [0, 9, 20], dm: o.dm || [1e9, 1e9, 1e9], dl: o.plat || [1e9, 1e9, 1e9], dens: o.dens }; let sph = null;
      const cree = (g, m, ombre) => { const im = new T.InstancedMesh(g, m, M.length); if (o.teinte) im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(M.length * 3).fill(1), 3); if (!sph) { M.forEach((x, i) => im.setMatrixAt(i, x.m || x)); im.computeBoundingSphere(); sph = im.boundingSphere; } else im.boundingSphere = sph.clone(); im.userData.c = sph.center; im.count = 0; im.visible = false; im.castShadow = !!ombre; im.receiveShadow = true; grp.add(im); return im; };
      for (const p of parts) { if (!p.g) continue; const l = o.lo && o.lo.find((q) => q.m === p.m && q.g); if (!l) { E.paires.push({ h: cree(p.g, p.m, o.ombre), l: null }); continue; }
        const P = { h: cree(p.g, p.m, false), l: cree(l.g, p.m, o.ombre) }; if (o.ombre) { P.l.onBeforeShadow = () => { P.l.count = P.l.userData.nT; }; P.l.onAfterShadow = () => { P.l.count = P.l.userData.nF; }; } E.paires.push(P); }
      if (o.plat) { // au loin : la baie entière devient une simple vitre plane ; toutes les baies d'un pâté de maisons partagent une seule maille
        const bx = new T.Box3(); let v = null; for (const p of parts) if (p.g) { p.g.computeBoundingBox(); bx.union(p.g.boundingBox); if (p.m.userData.verre) v = p; }
        if (v) { const z = (v.g.boundingBox.min.z + v.g.boundingBox.max.z) / 2, a = bx.min, b = bx.max, Q = new T.Matrix4().makeTranslation((a.x + b.x) / 2, (a.y + b.y) / 2, z).multiply(new T.Matrix4().makeScale(b.x - a.x, b.y - a.y, 1)), k = lot(M[0]); PLAT.has(k) || PLAT.set(k, { it: [], m: v.m, grp }); E.plat = PLAT.get(k); for (const it of E.it) { it.MP = new T.Matrix4().fromArray(it.M).multiply(Q).elements; E.plat.it.push(it); } } else E.dl = [1e9, 1e9, 1e9]; }
      ENS.push(E); grp.userData.ens = (grp.userData.ens || []).concat(E); } };
  const ecrit = (m, L, k0) => { let k = k0; for (const it of L) { m.instanceMatrix.array.set(it.M, k * 16); if (m.instanceColor) { m.instanceColor.array[k * 3] = it.C.r; m.instanceColor.array[k * 3 + 1] = it.C.g; m.instanceColor.array[k * 3 + 2] = it.C.b; } k++; } };
  const envoie = (m, k) => { if (!k) return; for (const [at, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) if (at) { at.clearUpdateRanges(); at.addUpdateRange(0, k * w); at.needsUpdate = true; } };
  const pres = [], loin = [], plat = [];
  const range = (E, x, z, n) => { pres.length = loin.length = plat.length = 0; const dh = E.dh[n], dm = E.dm[n], dl = E.dl[n], ds = E.dens ? E.dens[n] : 2;
    for (const it of E.it) { if ((it.src && it.src.mort) || it.u > ds) continue; const d = Math.hypot(it.x - x, it.z - z); if (d > dm) continue; (d < dh ? pres : d > dl ? plat : loin).push(it); }
    if (E.plat) { const f = E.plat; for (const it of plat) f.mesh.instanceMatrix.array.set(it.MP, f.n++ * 16); }
    const np = pres.length, nl = loin.length;
    for (const { h, l } of E.paires) { if (!l) { ecrit(h, loin, 0); ecrit(h, pres, nl); h.count = nl + np; h.visible = nl + np > 0; envoie(h, nl + np); continue; }
      ecrit(h, pres, 0); h.count = np; h.visible = np > 0; envoie(h, np); ecrit(l, loin, 0); const nt = l.castShadow ? nl + np : nl; if (l.castShadow) ecrit(l, pres, nl); l.userData.nF = nl; l.userData.nT = nt; l.count = nl; l.visible = nt > 0; envoie(l, nt); } };
  const BLANC = new T.Color(1, 1, 1);

  async function charger() {
    const L = new GLTFLoader(), A = {}; await Promise.all(FICHIERS.map((f) => L.loadAsync("zone/" + f + ".glb").then((g) => { A[f] = lire(g, f, /tree|shrub|fern|flower|grass|potted/.test(f)); }, () => { A[f] = null; })));
    if (!A["kit-murs"] || !A["kit-baies"]) throw new Error("zone : modèles absents");
    // versions allégées (mêmes matières, retrouvées par leur nom) ; sans elles, la maille complète sert partout
    const B = {}; await Promise.all(FICHIERS.map((f) => !A[f] ? null : L.loadAsync("zone/l/" + f + ".glb").then((g) => { B[f] = lire(g, f, /tree|shrub|fern|flower|grass|potted/.test(f)); }, () => { B[f] = null; })));
    const pieceLo = (n) => (B["kit-murs"] && B["kit-murs"].P.get(n)) || (B["kit-baies"] && B["kit-baies"].P.get(n)) || null;
    const piece = (n) => A["kit-murs"].P.get(n) || A["kit-baies"].P.get(n) || [...A["kit-murs"].P, ...A["kit-baies"].P].find(([k]) => k.startsWith(n))?.[1];
    /* ----- façades en modules de 3 m ----- */
    const F = new Map(), pose = (n, m, c) => { F.has(n) || F.set(n, []); F.get(n).push({ m, c }); }, R = rng(91);
    for (const b of boxes) {
      if (b.kind !== "bat" || b.dalle || b.style === "moderne" || (b.x === QG.x && b.z === QG.z) || Math.hypot(b.x - ZONE.x, b.z - ZONE.z) > ZONE.r) continue; if (b.bt && !b.plein) continue;
      const y0 = b.plein ? b.y0 : height(b.x, b.z), H = b.y1 - y0, N = Math.max(1, Math.round(H / 3)), sy = H / (N * 3), k0 = new T.Color(b.color), c = new T.Color(1, 1, 1).lerp(k0, .45).multiplyScalar(1.3), base = new T.Matrix4().makeTranslation(b.x, y0, b.z), solide = !b.plein, v = (R() * 3) | 0;
      if (H < 2.4) continue;
      for (let s = 0; s < 4; s++) { const al = (s % 2 ? b.hz : b.hx) * 2, of = s % 2 ? b.hx : b.hz, n = Math.max(1, Math.round(al / 3)), sx = al / (n * 3), rot = new T.Matrix4().makeRotationY(s * Math.PI / 2), at = (u, y, o = 0, kx = sx, ky = sy) => base.clone().multiply(rot).multiply(new T.Matrix4().makeTranslation(u, y, of + o)).multiply(new T.Matrix4().makeScale(kx, ky, 1));
        for (let k = 0; k < N; k++) for (let i = 0; i < n; i++) { const u = -al / 2 + (i + 1) * 3 * sx, y = k * 3 * sy, m = at(u, y), porte = solide && !k && s % 2 === 0 && i === (n >> 1), h = (i * 7 + k * 3 + s + v) % 7;
          if (porte) { pose("wall_door_centered_small_01", m, c); pose("door_centered_small_01", m); }
          else if (solide && !k && !b.pente) { pose("wall_window_centered_large_01", m, c); pose("window_centered_large_01", m); }
          else if (h === 0 && n > 2 && !(i === 0 || i === n - 1)) pose("wall_standard_standard_01", m, c);
          else if ((i + v) % 3 === 1 && n > 2) { pose("wall_window_centered_double_0" + (k ? 2 : 1), m, c); pose("window_centered_double_0" + (k ? 2 : 1), m); }
          else { pose("wall_window_centered_small_0" + (k ? 2 : 1), m, c); pose("window_centered_small_0" + (k ? 2 : 1), m); }
          if (k) pose("cornice_standard_standard_01", at(u, y - .1, .005, sx, 1));
          else if (!porte) pose(solide ? "base_standard_01" : "dado_standard_standard_01", at(u, 0, .005, sx, 1)); }
        if (!b.pente) for (let i = 0; i < n; i++) pose("crown_standard_standard_01", at(-al / 2 + (i + 1) * 3 * sx, H - .3, .02, sx, 1));
        for (let k = 0; k < N; k++) for (const u of [-al / 2 + .13, al / 2 - .13]) pose("wall_pier_standard_01", at(u, k * 3 * sy, .01, 1, sy), c); }
    }
    const fac = new T.Group(); for (const [n, M] of F) { const p = piece(n); if (p) inst(p, M, fac, { teinte: /^wall_/.test(n), ombre: 0, lo: pieceLo(n), dh: /^wall_|^base|^dado/.test(n) ? [14, 30, 60] : [9, 24, 48], plat: /^(window|door)_/.test(n) ? [40, 85, 1e9] : null }); } Object.assign(fac.userData, { x: ZONE.x, z: ZONE.z, d: 330 });
    { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute([-.5, -.5, 0, .5, -.5, 0, .5, .5, 0, -.5, .5, 0], 3)); g.setAttribute("normal", new T.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); g.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); g.setIndex([0, 1, 2, 0, 2, 3, 0, 2, 1, 0, 3, 2]);
      for (const f of PLAT.values()) { const im = new T.InstancedMesh(g, f.m, f.it.length); f.it.forEach((it, i) => im.instanceMatrix.array.set(it.MP, i * 16)); im.computeBoundingSphere(); im.count = 0; im.visible = false; im.receiveShadow = true; fac.add(im); f.mesh = im; f.n = 0; } } G.add(fac); blocs.push(fac);
    /* ----- mobilier et arbres posés dans carte.js ----- */
    const par = new Map(); for (const o of decorZone) { if (o.arbre) continue; par.has(o.m) || par.set(o.m, []); par.get(o.m).push(o); }
    const mob = new T.Group(); mob.userData = { x: ZONE.x, z: ZONE.z, d: 210 }; G.add(mob); blocs.push(mob);
    for (const [n, Lo] of par) { const a = A[n]; if (!a) continue; inst(a.tout, Lo.map((o) => ({ m: Mx(o.x, o.y - (o.arbre ? .15 : 0), o.z, o.a, o.arbre ? o.s * (n === "island_tree_02" ? 2.3 : 1.5) : o.s), src: o })), mob, { ombre: !/manhole|cardboard/.test(n), lo: B[n] && B[n].tout, dh: [0, 7, 16], dm: [70, 110, 170] }); }
    // intérieurs : caisse enregistreuse sur les comptoirs, étagères, canapé et table dans les halls, établi et rideau du garage
    const dedans = (n, x, y, z, a = 0, s = 1) => { const p = A[n]; if (p) inst(p.tout, [Mx(x, y, z, a, s)], mob, { ombre: 0, lo: B[n] && B[n].tout, dh: [5, 8, 12], dm: [22, 32, 45] }); };
    for (const B of BATIS) { if (Math.hypot(B.x - ZONE.x, B.z - ZONE.z) > ZONE.r) continue;
      for (const m of B.meubles) { if (m.t === "comptoir") dedans("CashRegister_01", m.x + (m.long ? .5 : 0), m.y + 1.03, m.z + (m.long ? 0 : .5), m.long ? Math.PI : Math.PI / 2, .75); }
      if (B.style === "brique") { const d = B.d / 2 - 1.1; dedans("Sofa_01", B.x - 1.6, B.Y, B.z + d - 3, Math.PI / 2, 1); dedans("WoodenTable_01", B.x + 1.5, B.Y, B.z + d - .3, 0, .9); dedans("metal_office_desk", B.x + 1.4, B.Y, B.z - d + 2.4, -Math.PI / 2, .9); dedans("Shelf_01", B.x - 2.9, B.Y, B.z - d + 2.5, Math.PI / 2, 1); } }
    /* ----- végétation basse : pelouses de la place et des maisons ----- */
    const vg = new T.Group(); vg.userData = { x: ZONE.x, z: ZONE.z, d: 150 }; G.add(vg); blocs.push(vg); vgG = vg;
    const libre = (x, z) => { for (const b of boxes) if (Math.abs(x - b.x) < b.hx + .35 && Math.abs(z - b.z) < b.hz + .35) return false; for (const o of decorZone) if (Math.hypot(x - o.x, z - o.z) < (o.arbre ? .6 : .9)) return false; return true; };
    const semis = { grass_medium_01: [], flower_gazania: [], fern_02: [], shrub_03: [] }, Q = rng(17);
    for (const B of BLOCKS) { if (B.type !== "parc" && B.type !== "maisons") continue;
      for (let i = 0; i < 620; i++) { const x = B.x + (Q() - .5) * 25.4, z = B.z + (Q() - .5) * 25.4, dx = Math.abs(x - B.x), dz = Math.abs(z - B.z), u = Q(); if (dx < 1.5 || dz < 1.5 || (B.type === "parc" && Math.hypot(dx, dz) < 7.4) || !libre(x, z)) continue;
        const bord = B.type === "maisons" ? boxes.some((b) => b.kind === "bat" && Math.abs(x - b.x) < b.hx + 1.3 && Math.abs(z - b.z) < b.hz + 1.3) : Math.hypot(dx, dz) < 9.2;
        (bord && u < .5 ? semis.shrub_03 : u < .1 ? semis.flower_gazania : u < .16 ? semis.fern_02 : semis.grass_medium_01).push([x, z, Q(), Q()]); } }
    const ech = { grass_medium_01: [2.6, 1.6], flower_gazania: [.5, .3], fern_02: [.9, .5], shrub_03: [2.2, 1.6] };
    for (const n in semis) { const a = A[n]; if (!a) continue; const V = [...a.P.values()]; const cles = [...a.P.keys()]; V.forEach((p, vi) => inst(p, semis[n].filter((o, i) => i % V.length === vi).map(([x, z, s, r]) => Mx(x, height(x, z) - .02, z, r * 6.283, ech[n][0] + s * ech[n][1])), vg, { ombre: 0, lo: B[n] && B[n].P.get(cles[vi]), dh: [0, 6, 13], dm: [36, 52, 74], dens: [.3, .6, 1], unLot: 1 })); }
    return true;
  }
  return { maj(x, z, n = 2) {
      const d = Math.hypot(x - ZONE.x, z - ZONE.z);
      if (!etat && d < ZONE.r + 240) { etat = 1; charger().then(() => { etat = 2; }, (er) => { etat = 3; console.warn(er.message); }); }
      if (etat !== 2) return; G.visible = d < [140, 175, 215][n]; proc.visible = !G.visible; if (!G.visible) return; const kq = [.5, .75, 1][n]; for (const b of blocs) b.visible = Math.hypot(x - b.userData.x, z - b.userData.z) - ZONE.r * .7 < b.userData.d * kq;
      // répartition entre maille complète et maille allégée : refaite quand on a bougé, changé de qualité ou cassé un objet
      let morts = 0; for (const o of decorZone) if (o.mort) morts++; if (Math.hypot(x - rx, z - rz) < 1.2 && n === rn && morts === rm) return; rx = x; rz = z; rn = n; rm = morts;
      for (const f of PLAT.values()) f.n = 0; for (const b of blocs) if (b.userData.ens) for (const E of b.userData.ens) range(E, x, z, n);
      for (const f of PLAT.values()) { f.mesh.count = f.n; f.mesh.visible = f.n > 0; envoie(f.mesh, f.n); } }, etat: () => etat, tris: () => { let t = 0; G.traverse((o) => { if (o.isInstancedMesh && o.visible) t += (o.geometry.index ? o.geometry.index.count : o.geometry.attributes.position.count) / 3 * o.count; }); return t; } };
}

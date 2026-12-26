// Monde interactif à l'écran : battants des portes, vitres des fenêtres, objets cassables, débris.
// L'état vient de carte.js (PORTES, VITRES, decorZone) ; les événements « battant », « brise », « eclat », « grimpe », « atterri » de partie.js.
import * as T from "./lib/three.module.js";
import { Amas, paint, monde } from "./materiau.js";
import { PORTES, VITRES, decorZone } from "./carte.js";

export function makeInteractif(scene, J) {
  const M = new T.Matrix4(), Q = new T.Quaternion(), P = new T.Vector3(), S = new T.Vector3(), Y = new T.Vector3(0, 1, 0), C = new T.Color(), NUL = new T.Matrix4().makeScale(0, 0, 0);
  // battant : panneau à cadre et traverse, poignée en laiton ; charnière sur l'arête x = 0
  const bat = new Amas().box(.5, 1.12, 0, 1, 2.24, .05, 0xffffff, { mat: 3 }).box(.5, 1.12, 0, .86, 2.02, .075, 0xd9d9d9, { mat: 3 }).box(.5, 1.12, 0, .98, .1, .085, 0xffffff, { mat: 3 }).box(.9, 1.05, .06, .04, .16, .05, 0xc8a55a, { mat: 6 }).box(.9, 1.05, -.06, .04, .16, .05, 0xc8a55a, { mat: 6 }).geometry();
  const portes = new T.InstancedMesh(bat, paint, PORTES.length); portes.castShadow = true; portes.frustumCulled = false; scene.add(portes);
  PORTES.forEach((d, i) => { d.k = d.ouverte ? 1 : 0; portes.setColorAt(i, C.setHex(d.style === "commerce" ? 0x3f5560 : d.style === "cabane" ? 0x5a4129 : d.style === "industriel" ? 0x59616a : [0x6e4a2f, 0x4e5f4a, 0x7a2f2a, 0x34475c][i % 4])); });
  const placePorte = (d, i) => { const a = (d.X ? -Math.PI / 2 : 0) + (d.X ? 1 : -1) * (d.cote || 1) * 1.72 * d.k * d.k * (3 - 2 * d.k); P.set(d.X ? d.x : d.x - d.l / 2, d.y + .02, d.X ? d.z - d.l / 2 : d.z); M.compose(P, Q.setFromAxisAngle(Y, a), S.set(d.l, (d.h - .08) / 2.24, 1)); portes.setMatrixAt(i, M); };
  PORTES.forEach(placePorte); portes.instanceMatrix.needsUpdate = true;
  // vitres : un seul maillage pour toutes, une instance mise à zéro quand elle casse
  const verre = monde(new T.MeshStandardMaterial({ color: 0x9fc3cf, roughness: .06, metalness: .35, transparent: true, opacity: .34, depthWrite: false, side: T.DoubleSide }), "vitre");
  const vitres = new T.InstancedMesh(new T.PlaneGeometry(1, 1), verre, VITRES.length); vitres.frustumCulled = false; vitres.renderOrder = 2; scene.add(vitres);
  const placeVitre = (v) => { if (v.cassee) return vitres.setMatrixAt(v.i, NUL); P.set(v.x, (v.y0 + v.y1) / 2, v.z); M.compose(P, Q.setFromAxisAngle(Y, v.X ? Math.PI / 2 : 0), S.set(v.l - .08, v.y1 - v.y0 - .08, 1)); vitres.setMatrixAt(v.i, M); };
  const toutes = () => { VITRES.forEach(placeVitre); vitres.instanceMatrix.needsUpdate = true; }; toutes();
  // objets du décor (instances posées par zone.js) : on retrouve l'instance par son rang parmi les objets du même modèle
  const caches = [], vus = new Set();
  const cache = (o) => { if (vus.has(o)) return; vus.add(o); const L = decorZone.filter((q) => q.m === o.m), i = L.indexOf(o); scene.traverse((m) => { if (!m.isInstancedMesh || m === portes || m === vitres || m.count !== L.length) return; m.getMatrixAt(i, M); P.setFromMatrixPosition(M); if (Math.hypot(P.x - o.x, P.z - o.z) > 1.8) return; caches.push([m, i, M.clone()]); m.setMatrixAt(i, NUL); m.instanceMatrix.needsUpdate = true; }); };
  const remet = () => { for (const [m, i, K] of caches) { m.setMatrixAt(i, K); m.instanceMatrix.needsUpdate = true; } caches.length = 0; vus.clear(); };
  let vu = null;
  return {
    portes, vitres,
    event(e) {
      if (e.t === "brise" && e.vitre !== undefined) { const v = VITRES[e.vitre]; placeVitre(v); vitres.instanceMatrix.needsUpdate = true; const n = e.X ? [1, 0] : [0, 1];
        for (let k = 0; k < 3; k++) J(8, { x: v.x + (e.X ? 0 : (k - 1) * v.l * .3), y: (v.y0 + v.y1) / 2, z: v.z + (e.X ? (k - 1) * v.l * .3 : 0), f: 3, v: 2.6, up: .6, vie: .75, t: .085, c: [0xe6f4f8, 0xbfdce6, 0xffffff], g: 13, e: .35 });
        J(6, { x: e.x, y: e.y, z: e.z, f: 1, v: 3.5, up: 1, vie: .3, t: .1, c: 0xf2fbff, g: 6 }); void n; }
      else if (e.t === "brise") { for (const o of decorZone) if (o.mort) cache(o); const c = e.m === "metal" ? [0x7d858c, 0x4c5358, 0xa9b0b5] : [0xb89468, 0x8a6a45, 0xd6bb92];
        J(16, { x: e.x, y: e.y, z: e.z, f: 3, v: 4, up: 2.6, vie: .85, t: .2, c, g: 12, e: .25 }); J(5, { x: e.x, y: e.y, z: e.z, f: 0, v: 1.4, up: 1, vie: .8, t: 1.2, grow: 1.5, c: 0xcfc6b6, a: .55 }); }
      else if (e.t === "eclat") J(5, { x: e.x, y: e.y, z: e.z, f: e.m === "metal" ? 1 : 3, v: 3, up: 1.5, vie: .4, t: .1, c: e.m === "metal" ? 0xffd166 : [0xb89468, 0x8a6a45], g: 10, e: .2 });
      else if (e.t === "battant") J(3, { x: e.x, y: e.y - .9, z: e.z, f: 0, v: .6, up: .3, vie: .7, t: .5, grow: 1.4, c: 0xcfc6b6, a: .3 });
      else if (e.t === "grimpe") J(4, { x: e.x, y: e.y + .05, z: e.z, f: 0, v: .8, up: .4, vie: .6, t: .45, grow: 1.4, c: 0xd9ccb0, a: .4 });
      else if (e.t === "atterri") J(Math.min(10, 3 + (e.v | 0) / 2), { x: e.x, y: e.y + .1, z: e.z, f: 0, v: 1.8, up: .3, vie: .7, t: .55, grow: 1.4, c: 0xd9ccb0, a: .5, fr: 2 });
    },
    // À chaque image : nouvelle partie = tout remis en place ; les battants tournent vers leur état.
    frame(g, dt) {
      if (g !== vu) { vu = g; remet(); toutes(); PORTES.forEach((d, i) => { d.k = d.ouverte ? 1 : 0; placePorte(d, i); }); portes.instanceMatrix.needsUpdate = true; for (const o of decorZone) if (o.mort) cache(o); }
      let bouge = false; PORTES.forEach((d, i) => { const but = d.ouverte ? 1 : 0; if (d.k === but) return; d.k = Math.abs(but - d.k) < .01 ? but : d.k + Math.sign(but - d.k) * Math.min(Math.abs(but - d.k), dt / .38); placePorte(d, i); bouge = true; }); if (bouge) portes.instanceMatrix.needsUpdate = true;
    },
  };
}

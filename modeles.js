// Lit modeles.json : objets, voitures, armes et personnages animés (modèles CC0, voir le menu).
import * as T from "./lib/three.module.js";
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4; });
export async function lireModeles(url = "./modeles.json") {
  const r = await fetch(url); if (!r.ok) throw new Error("modèles introuvables"); const J = await r.json(), s = atob(J.bin), u = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) u[i] = s.charCodeAt(i);
  const V = (C, [at, n]) => new C(u.buffer, at, n);
  const geo = (o, swap) => {
    const g = new T.BufferGeometry(), q = V(Uint16Array, o.p), p = new Float32Array(q.length), c0 = V(Uint8Array, o.c), c = new Float32Array(c0.length); for (let i = 0; i < p.length; i++) p[i] = o.a[i % 3] + q[i] / 65535 * o.e[i % 3];
    for (let i = 0; i < c.length; i += 3) { const k = swap?.[((c0[i] << 16) | (c0[i + 1] << 8) | c0[i + 2]).toString(16).padStart(6, "0")]; for (let j = 0; j < 3; j++) c[i + j] = LIN[k === undefined ? c0[i + j] : (k >> (16 - 8 * j)) & 255]; }
    g.setAttribute("position", new T.BufferAttribute(p, 3)); g.setAttribute("normal", new T.BufferAttribute(Float32Array.from(V(Int8Array, o.n), (v) => v / 127), 3)); g.setAttribute("color", new T.BufferAttribute(c, 3)); g.setAttribute("mat", new T.BufferAttribute(Float32Array.from(V(Uint8Array, o.m)), 1));
    if (o.j) { g.setAttribute("skinIndex", new T.BufferAttribute(V(Uint8Array, o.j), 4)); g.setAttribute("skinWeight", new T.BufferAttribute(V(Uint8Array, o.w), 4, true)); }
    g.setIndex(new T.BufferAttribute(V(q.length / 3 > 65535 ? Uint32Array : Uint16Array, o.i), 1)); return g;
  };
  const F = {}, clips = {}, persos = J.persos;
  for (const n in persos) clips[n] = Object.fromEntries(Object.entries(persos[n].clips).map(([k, c]) => [k, new T.AnimationClip(k, c.d, c.tr.map(([i, rot, t, v]) => rot ? new T.QuaternionKeyframeTrack(`os${i}.quaternion`, V(Float32Array, t), Float32Array.from(V(Int16Array, v), (x) => x / 32767)) : new T.VectorKeyframeTrack(`os${i}.position`, V(Float32Array, t), V(Float32Array, v))))]));
  return {
    voitures: J.voitures, fixe: (n) => (F[n] ||= geo(J.fixes[n])),
    perso(n, mat, swap) {
      const P = persos[n], base = new T.Object3D(), noms = {}, os = P.os.map(([nom, p, t, r2, sc], i) => { const isJ = P.joints.includes(i), o = isJ ? new T.Bone() : new T.Object3D(); o.name = "os" + i; o.position.fromArray(t); o.quaternion.fromArray(r2); o.scale.fromArray(sc); noms[nom.replace(/[^\w]/g, "")] = o; return o; });
      P.os.forEach(([, p], i) => (p < 0 ? base : os[p]).add(os[i])); base.updateMatrixWorld(true);
      const mesh = new T.SkinnedMesh(geo(P.geo, swap), mat), inv = V(Float32Array, P.inv); mesh.bind(new T.Skeleton(P.joints.map((j) => os[j]), P.joints.map((_, k) => new T.Matrix4().fromArray(inv, k * 16))), new T.Matrix4()); base.add(mesh); mesh.frustumCulled = false;
      return { base, mesh, os: noms, clips: clips[n] };
    },
  };
}

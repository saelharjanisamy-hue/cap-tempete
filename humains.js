// Personnages humains : corps texturés, vêtements taillés sur le corps, cheveux, squelette et animations.
// Modèles et animations : Quaternius (Universal Base Characters, Universal Animation Library 1 et 2), licence CC0.
import * as T from "./lib/three.module.js";
import { monde } from "./materiau.js";
import { equipe } from "./equipement.js";

const TETE = ["neck_01", "Head"], q0 = new T.Quaternion(), q1 = new T.Quaternion(), v0 = new T.Vector3(), col = new T.Color();
export const ZONE = { peau: 0, tissu: 1, poil: 2, oeil: 3, cuir: 4, metal: 5, lueur: 6 };

function matiere(sexe, carte, relief) {
  const m = new T.MeshStandardMaterial({ vertexColors: true, map: carte, normalMap: relief, roughness: .7, metalness: 0, side: T.DoubleSide });
  monde(m, "humain-" + sexe, {
    vDecl: "attribute float zone;attribute float coupe;varying float vZone;varying float vCoupe;", vPos: "vZone=zone;vCoupe=coupe;", fDecl: "varying float vZone;varying float vCoupe;",
    fColor: "if(vCoupe<0.)discard;float z=floor(vZone+.5);if(z>.5&&z<1.5){float g=texture2D(grain,vMapUv*vec2(52.,26.)).r,h=texture2D(grain,vMapUv*vec2(7.,3.5)).r;diffuseColor.rgb=vColor.rgb*(.66+.42*g+.26*h);}else if(z>3.5)diffuseColor.rgb=vColor.rgb;",
    fRough: "roughnessFactor=z<.5?.56:z<1.5?.93:z<2.5?.5:z<3.5?.14:z<4.5?.74:z<5.5?.36:.5;metalnessFactor=z>4.5&&z<5.5?.8:0.;if(z>5.5)totalEmissiveRadiance+=vColor.rgb*1.7;",
    fEnd: "{float r=pow(1.-abs(dot(normalize(normal),normalize(vViewPosition))),3.);outgoingLight+=(vec3(.42,.5,.6)+diffuseColor.rgb*.3)*r*.2;}",
  });
  const f = m.onBeforeCompile; m.onBeforeCompile = (s, r) => { f(s, r); s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_maps>", "#include <normal_fragment_maps>\nif(vZone>.5&&(vZone<1.5||vZone>3.5)){normal=normalize(mix(nonPerturbedNormal,normal,vZone<1.5?.3:0.));if(vZone<1.5){float pl=texture2D(grain,vMapUv*vec2(13.,2.2)).r*.6+texture2D(grain,vMapUv*vec2(3.,9.)).r*.4;vec3 px=dFdx(-vViewPosition),py=dFdy(-vViewPosition),r1=cross(py,normal),r2=cross(normal,px);float de=dot(px,r1);normal=normalize(abs(de)*normal-.022*sign(de)*(dFdx(pl)*r1+dFdy(pl)*r2));}}"); };
  return m;
}

export async function lireHumains() {
  const img = (n, srgb) => new T.TextureLoader().loadAsync(n).then((t) => { t.flipY = false; if (srgb) t.colorSpace = T.SRGBColorSpace; t.anisotropy = 4; return t; });
  const [buf, ...tex] = await Promise.all([fetch("modeles/humains.bin").then((r) => { if (!r.ok) throw new Error("modeles/humains.bin"); return r.arrayBuffer(); }), img("modeles/homme.jpg", 1), img("modeles/homme_n.jpg"), img("modeles/femme.jpg", 1), img("modeles/femme_n.jpg")]);
  const n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), o0 = 4 + n, A = (C, o, len) => new C(buf, o0 + o, len), nb = H.os.length, ix = Object.fromEntries(H.os.map((k, i) => [k, i]));
  const lis = (c) => ({ nv: c.nv, ni: c.ni, parts: Object.fromEntries(c.parts.map((p) => [p.part, p])), P: A(Float32Array, c.P, c.nv * 3), N: A(Int8Array, c.N, c.nv * 4), U: A(Uint16Array, c.U, c.nv * 2), J: A(Uint8Array, c.J, c.nv * 4), W: A(Uint8Array, c.W, c.nv * 4), I: A(c.nv < 65536 ? Uint16Array : Uint32Array, c.I, c.ni) });
  const corps = {};
  for (const [k, sexe] of ["homme", "femme"].entries()) {
    const c = H.corps[sexe], S = corps[sexe] = lis(c), R = A(Float32Array, c.repos, nb * 10), inv = A(Float32Array, c.inv, nb * 16); S.sexe = sexe; S.ix = ix; S.noms = H.os; S.par = H.par;
    S.loc = H.os.map((_, i) => ({ t: new T.Vector3().fromArray(R, i * 10), q: new T.Quaternion().fromArray(R, i * 10 + 3), s: new T.Vector3().fromArray(R, i * 10 + 7) }));
    S.wt = []; S.wq = []; S.loc.forEach((l, i) => { const p = H.par[i]; if (p < 0) { S.wt[i] = l.t.clone(); S.wq[i] = l.q.clone(); } else { S.wt[i] = l.t.clone().applyQuaternion(S.wq[p]).add(S.wt[p]); S.wq[i] = S.wq[p].clone().multiply(l.q); } });
    S.inv = H.os.map((_, i) => new T.Matrix4().fromArray(inv, i * 16)); S.mat = matiere(sexe, tex[k * 2], tex[k * 2 + 1]); S.clips = {}; S.haut = 0; for (let i = 1; i < S.nv * 3; i += 3) S.haut = Math.max(S.haut, S.P[i]);
    // part de chaque sommet du corps tenue par la tête, les mains, les jambes
    const set = (ok) => new Set(H.os.map((o, i) => (ok(o) ? i : -1))), poids = (s) => { const w = new Float32Array(S.parts.corps.nv); for (let i = 0; i < w.length; i++) for (let j = 0; j < 4; j++) if (s.has(S.J[i * 4 + j])) w[i] += S.W[i * 4 + j] / 255; return w; };
    S.wTete = poids(set((o) => TETE.includes(o))); S.wMain = poids(set((o) => /^(hand|index|middle|ring|pinky|thumb)/.test(o))); S.wJambe = poids(set((o) => /^(thigh|calf|foot|ball)/.test(o)));
  }
  const cheveux = Object.fromEntries(Object.entries(H.cheveux).map(([k, c]) => [k, lis(c)])), suivis = H.suivis.map((k) => ix[k]);
  // Animation : l'écart au repos, rangé dans le monde, est ramené sur le squelette voulu.
  function clip(sexe, nom) {
    const S = corps[sexe]; if (S.clips[nom]) return S.clips[nom]; const c = H.clips[nom]; if (!c) throw new Error("animation inconnue : " + nom);
    const n = c.n, B = suivis.length, D = A(Int16Array, c.q, n * B * 4), Pp = A(Float32Array, c.p, n * 3), k = S.wt[ix.pelvis].y / H.bassin, t = Float32Array.from({ length: n }, (_, i) => i / H.fps), val = suivis.map(() => new Float32Array(n * 4)), pos = new Float32Array(n * 3), W = [];
    for (let f = 0; f < n; f++) {
      suivis.forEach((b, j) => { const o = (f * B + j) * 4, w = W[b] ||= new T.Quaternion(); w.set(D[o], D[o + 1], D[o + 2], D[o + 3]).normalize().multiply(S.wq[b]); const p = H.par[b]; if (p < 0) q0.copy(w); else q0.copy(W[p]).invert().multiply(w); q0.toArray(val[j], f * 4); });
      v0.set(Pp[f * 3] * k, Pp[f * 3 + 1] * k, Pp[f * 3 + 2] * k).add(S.wt[ix.pelvis]).sub(S.wt[ix.root]).applyQuaternion(q1.copy(W[ix.root]).invert()).toArray(pos, f * 3);
    }
    const tr = suivis.map((b, j) => new T.QuaternionKeyframeTrack(`o${b}.quaternion`, t, val[j])); tr.push(new T.VectorKeyframeTrack(`o${ix.pelvis}.position`, t, pos));
    const cl = S.clips[nom] = new T.AnimationClip(nom, (n - 1) / H.fps, tr); cl.v = c.v; cl.ph = c.ph; return cl;
  }
  // Fabrique un personnage : { base, mesh, os (par nom), S, clip(nom) }
  // Les personnages au look « partage » (adversaires, zombies) réutilisent la même géométrie quand leur look est identique.
  const cache = new Map(), geo = (S, look) => { if (!look.partage) return taille(S, look, cheveux); const k = JSON.stringify(look); let g = cache.get(k); if (!g) { g = taille(S, look, cheveux); g.partage = true; cache.set(k, g); } return g; };
  function cree(look) {
    const S = corps[look.sexe], os = S.loc.map((l, i) => { const b = new T.Bone(); b.name = "o" + i; b.position.copy(l.t); b.quaternion.copy(l.q); b.scale.copy(l.s); return b; }); S.par.forEach((p, i) => { if (p >= 0) os[p].add(os[i]); });
    const mesh = new T.SkinnedMesh(geo(S, look), S.mat), base = new T.Object3D(); base.add(os[ix.root], mesh); mesh.bind(new T.Skeleton(os, S.inv), new T.Matrix4()); mesh.frustumCulled = false;
    return { base, mesh, S, os: Object.fromEntries(H.os.map((k, i) => [k, os[i]])), clip: (nom) => clip(look.sexe, nom) };
  }
  return { corps, cheveux, clip, cree, noms: Object.keys(H.clips), retaille: (p, look) => { const g = p.mesh.geometry; p.mesh.geometry = geo(p.S, look); if (!g.partage) g.dispose(); } };
}

// Assemble la géométrie d'un personnage : peau, vêtements (coques décalées du corps), cheveux, équipement.
export class Tailleur {
  constructor(S) { this.S = S; this.p = []; this.n = []; this.u = []; this.c = []; this.j = []; this.w = []; this.z = []; this.i = []; this.f = []; }
  // copie un sommet du corps, décalé de d le long de sa normale
  duCorps(i, d, c, zone) { const { P, N, U, J, W } = this.S, nx = N[i * 4] / 127, ny = N[i * 4 + 1] / 127, nz = N[i * 4 + 2] / 127, k = this.z.length; this.p.push(P[i * 3] + nx * d, P[i * 3 + 1] + ny * d, P[i * 3 + 2] + nz * d); this.n.push(nx, ny, nz); this.u.push(U[i * 2] / 65535, U[i * 2 + 1] / 65535); this.c.push(c.r, c.g, c.b); for (let a = 0; a < 4; a++) { this.j.push(J[i * 4 + a]); this.w.push(W[i * 4 + a] / 255); } this.z.push(zone); return k; }
  // Coque : vêtement taillé dans la surface du corps. f(x, y, z, i) est la distance à l'ourlet (positive dedans) : la coupe se fait au pixel près.
  // d : décalage le long de la normale ; lisse : nombre de passes qui effacent le relief des muscles sous le tissu.
  coque(f, d, couleur, zone = ZONE.tissu, lisse = 0) {
    const S = this.S, pc = S.parts.corps, I = S.I, nv = pc.nv, P = S.P, F = new Float32Array(nv), c = col.set(couleur).clone(), dd = typeof d === "function" ? d : () => d, plein = new Uint8Array(pc.ni / 3), tris = [];
    if (!S.soude) { const m = new Map(); S.soude = new Int32Array(nv); for (let i = 0; i < nv; i++) { const k = Math.round(P[i * 3] * 5e3) + "," + Math.round(P[i * 3 + 1] * 5e3) + "," + Math.round(P[i * 3 + 2] * 5e3); if (!m.has(k)) m.set(k, i); S.soude[i] = m.get(k); } }
    for (let i = 0; i < nv; i++) { const v = f(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], i); F[i] = v === true ? 1 : v === false ? -1 : v; }
    for (let t = 0; t < pc.ni; t += 3) { const a = I[pc.i + t], b = I[pc.i + t + 1], e = I[pc.i + t + 2], mx = Math.max(F[a], F[b], F[e]), mn = Math.min(F[a], F[b], F[e]); if (mx > 0 && mn > -.15) tris.push(a, b, e); if (mn > .022) plein[t / 3] = 1; }
    const W = S.soude, pos = new Map(), nor = new Map(), vois = new Map(); for (const i of tris) { const k = W[i]; if (!pos.has(k)) { pos.set(k, [P[k * 3], P[k * 3 + 1], P[k * 3 + 2]]); vois.set(k, new Set()); } }
    for (let t = 0; t < tris.length; t += 3) { const a = W[tris[t]], b = W[tris[t + 1]], e = W[tris[t + 2]]; vois.get(a).add(b).add(e); vois.get(b).add(a).add(e); vois.get(e).add(a).add(b); }
    for (let n = 0; n < lisse; n++) { const neuf = new Map(); for (const [k, p] of pos) { let x = 0, y = 0, z = 0, m = 0; for (const o of vois.get(k)) { const q = pos.get(o); x += q[0]; y += q[1]; z += q[2]; m++; } neuf.set(k, m ? [(p[0] + x / m) / 2, (p[1] + y / m) / 2, (p[2] + z / m) / 2] : p); } for (const [k, p] of neuf) pos.set(k, p); }
    if (lisse) { for (const k of pos.keys()) nor.set(k, [0, 0, 0]); for (let t = 0; t < tris.length; t += 3) { const a = pos.get(W[tris[t]]), b = pos.get(W[tris[t + 1]]), e = pos.get(W[tris[t + 2]]), ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], wx = e[0] - a[0], wy = e[1] - a[1], wz = e[2] - a[2], n = [uy * wz - uz * wy, uz * wx - ux * wz, ux * wy - uy * wx]; for (let j = 0; j < 3; j++) { const q = nor.get(W[tris[t + j]]); q[0] += n[0]; q[1] += n[1]; q[2] += n[2]; } } }
    const map = new Map(), s = (i) => { let k = map.get(i); if (k !== undefined) return k; k = this.duCorps(i, 0, c, zone); const w = W[i], p = pos.get(w), o = dd(P[i * 3], P[i * 3 + 1], P[i * 3 + 2], i), N = S.N; this.p[k * 3] = p[0] + N[w * 4] / 127 * o; this.p[k * 3 + 1] = p[1] + N[w * 4 + 1] / 127 * o; this.p[k * 3 + 2] = p[2] + N[w * 4 + 2] / 127 * o;
      if (lisse) { const q = nor.get(w), l = Math.hypot(q[0], q[1], q[2]) || 1; let x = q[0] / l, y = q[1] / l, z = q[2] / l; if (x * N[w * 4] + y * N[w * 4 + 1] + z * N[w * 4 + 2] < 0) { x = -x; y = -y; z = -z; } this.n[k * 3] = x; this.n[k * 3 + 1] = y; this.n[k * 3 + 2] = z; } this.f[k] = F[i]; map.set(i, k); return k; };
    for (const i of tris) this.i.push(s(i)); return { plein };
  }
  // Corps : les triangles entièrement cachés sous une coque sont retirés, sauf une rangée sous l'ourlet.
  corps(peau, caches, yeux, L) {
    const S = this.S, { corps: pc, oeil } = S.parts, I = S.I, c = Array.isArray(peau) ? new T.Color(...peau) : col.set(peau).clone(), nv = pc.nv, ote = new Uint8Array(pc.ni / 3), base = this.z.length;
    for (const { plein } of caches) { const bord = new Uint8Array(nv); for (let t = 0; t < pc.ni; t += 3) if (!plein[t / 3]) { bord[I[pc.i + t]] = bord[I[pc.i + t + 1]] = bord[I[pc.i + t + 2]] = 1; } for (let t = 0; t < pc.ni; t += 3) if (plein[t / 3] && !bord[I[pc.i + t]] && !bord[I[pc.i + t + 1]] && !bord[I[pc.i + t + 2]]) ote[t / 3] = 1; }
    for (let i = 0; i < nv; i++) this.duCorps(i, 0, c, ZONE.peau); for (let t = 0; t < pc.ni; t += 3) if (!ote[t / 3]) this.i.push(base + I[pc.i + t], base + I[pc.i + t + 1], base + I[pc.i + t + 2]);
    if (L) { const P = S.P, o = oeil; let yN = 0, zN = -9, yE = 0, xE = 0; for (let i = 0; i < nv; i++) if (S.wTete[i] > .9 && Math.abs(P[i * 3]) < .012 && P[i * 3 + 2] > zN) { zN = P[i * 3 + 2]; yN = P[i * 3 + 1]; } for (let i = o.v; i < o.v + o.nv; i++) { yE += P[i * 3 + 1] / o.nv; xE += Math.abs(P[i * 3]) / o.nv; }
      const dE = yE - yN, yM = yN - dE * .62, mort = !!yeux, levre = mort ? [.5, .42, .5] : L.sexe === "femme" ? [.86, .5, .5] : [.82, .6, .56], g = (d) => Math.max(0, 1 - d * d), teinte = (k, m, w) => { this.c[k] *= 1 + (m[0] - 1) * w; this.c[k + 1] *= 1 + (m[1] - 1) * w; this.c[k + 2] *= 1 + (m[2] - 1) * w; };
      for (let i = 0; i < nv; i++) { if (S.wTete[i] < .9) continue; const x = P[i * 3], y = P[i * 3 + 1], z = P[i * 3 + 2], k = (base + i) * 3; if (z < zN - .075) continue;
        const wl = g(Math.hypot(x / .029, (y - yM) / .0115)); if (wl > 0) teinte(k, levre, Math.min(1, wl * 1.6));
        const wo = g(Math.hypot((Math.abs(x) - xE) / .03, (y - yE) / .02)); if (wo > 0) teinte(k, mort ? [.4, .36, .42] : [.8, .74, .74], wo * .8);
        if (!mort && L.sexe === "homme" && !L.barbe) { const wb = Math.min(1, Math.max(0, (yM + .012 - y) / .02)) * g(Math.abs(x) / .085) * (1 - Math.min(1, wl * 2)); if (wb > 0) teinte(k, [.8, .83, .86], wb * .7); const wm = g(Math.hypot(x / .034, (y - yM - .017) / .009)); if (wm > 0) teinte(k, [.8, .83, .86], wm * .6); }
        if (!mort) { const wj = g(Math.hypot((Math.abs(x) - xE * 1.15) / .03, (y - yN + .004) / .022)); if (wj > 0) teinte(k, L.sexe === "femme" ? [1.06, .9, .9] : [1.03, .95, .94], wj * .7); } } }
    const b2 = this.z.length, teinte = yeux ? col.set(yeux).clone() : new T.Color(1, 1, 1); for (let i = 0; i < oeil.nv; i++) this.duCorps(oeil.v + i, 0, teinte, yeux ? ZONE.lueur : ZONE.oeil); for (let t = 0; t < oeil.ni; t++) this.i.push(b2 + I[oeil.i + t] - oeil.v);
  }
  sourcils(couleur) { const S = this.S, p = S.parts.poil, b = this.z.length, c = col.set(couleur).clone(); for (let i = 0; i < p.nv; i++) this.duCorps(p.v + i, 0, c, ZONE.poil); for (let t = 0; t < p.ni; t++) this.i.push(b + S.I[p.i + t] - p.v); }
  // Cheveux ou barbe : rangés dans le repère de la tête.
  cheveux(G, couleur, k = 1, dy = 0, dz = 0) {
    const S = this.S, h = S.ix.Head, t = S.wt[h], q = S.wq[h], c = col.set(couleur).clone(), b = this.z.length, v = new T.Vector3();
    for (let i = 0; i < G.nv; i++) { v.set(G.P[i * 3] * k, G.P[i * 3 + 1] * k + dy, G.P[i * 3 + 2] * k + dz).applyQuaternion(q).add(t); this.p.push(v.x, v.y, v.z); v.set(G.N[i * 4], G.N[i * 4 + 1], G.N[i * 4 + 2]).divideScalar(127).applyQuaternion(q); this.n.push(v.x, v.y, v.z); this.u.push(G.U[i * 2] / 65535, G.U[i * 2 + 1] / 65535); this.c.push(c.r, c.g, c.b); this.j.push(h, 0, 0, 0); this.w.push(1, 0, 0, 0); this.z.push(ZONE.poil); }
    for (let k2 = 0; k2 < G.ni; k2++) this.i.push(b + G.I[k2]);
  }
  // Forme libre posée dans le repère du modèle au repos. lien : nom d'os (rigide) ou "corps" (suit le point de peau le plus proche).
  forme(g, m, couleur, zone = ZONE.cuir, lien = "corps") {
    const S = this.S, P = g.attributes.position, N = g.attributes.normal, c = col.set(couleur).clone(), b = this.z.length, v = new T.Vector3(), nm = m ? new T.Matrix3().getNormalMatrix(m) : null, os = lien !== "corps" ? S.ix[lien] : -1;
    for (let i = 0; i < P.count; i++) { v.fromBufferAttribute(P, i); if (m) v.applyMatrix4(m); this.p.push(v.x, v.y, v.z); const x = v.x, y = v.y, z = v.z; v.fromBufferAttribute(N, i); if (nm) v.applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); this.u.push(.93, .93); this.c.push(c.r, c.g, c.b);
      if (os >= 0) { this.j.push(os, 0, 0, 0); this.w.push(1, 0, 0, 0); } else { const k = this.proche(x, y, z); for (let a = 0; a < 4; a++) { this.j.push(S.J[k * 4 + a]); this.w.push(S.W[k * 4 + a] / 255); } } this.z.push(zone); }
    if (g.index) for (const k of g.index.array) this.i.push(b + k); else for (let k = 0; k < P.count; k++) this.i.push(b + k); return this;
  }
  proche(x, y, z) {
    const S = this.S, C = .05, cle = (a, b, c) => (a + 64) + (b + 64) * 128 + (c + 64) * 16384; if (!S.grille) { S.grille = new Map(); for (let i = 0; i < S.parts.corps.nv; i++) { const k = cle(Math.floor(S.P[i * 3] / C), Math.floor(S.P[i * 3 + 1] / C), Math.floor(S.P[i * 3 + 2] / C)); let l = S.grille.get(k); if (!l) S.grille.set(k, l = []); l.push(i); } }
    const a = Math.floor(x / C), b = Math.floor(y / C), c = Math.floor(z / C); let best = 0, d = 1e9;
    for (let r = 1; r < 7 && d > 1e8; r += 2) for (let i = -r; i <= r; i++) for (let j = -r; j <= r; j++) for (let k = -r; k <= r; k++) { const l = S.grille.get(cle(a + i, b + j, c + k)); if (l) for (const n of l) { const e = (S.P[n * 3] - x) ** 2 + (S.P[n * 3 + 1] - y) ** 2 + (S.P[n * 3 + 2] - z) ** 2; if (e < d) { d = e; best = n; } } }
    return best;
  }
  geometry() {
    const g = new T.BufferGeometry(), n = this.z.length; g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.BufferAttribute(Int8Array.from(this.n, (x) => Math.round(Math.max(-1, Math.min(1, x)) * 127)), 3, true)); g.setAttribute("uv", new T.BufferAttribute(Uint16Array.from(this.u, (x) => Math.round(x * 65535)), 2, true)); g.setAttribute("color", new T.Float32BufferAttribute(this.c, 3));
    g.setAttribute("skinIndex", new T.BufferAttribute(Uint8Array.from(this.j), 4)); g.setAttribute("skinWeight", new T.BufferAttribute(Uint8Array.from(this.w, (x) => Math.round(x * 255)), 4, true)); g.setAttribute("zone", new T.BufferAttribute(Uint8Array.from(this.z), 1)); g.setAttribute("coupe", new T.BufferAttribute(Float32Array.from({ length: n }, (_, i) => this.f[i] ?? 1), 1)); g.setIndex(n < 65536 ? new T.Uint16BufferAttribute(this.i, 1) : new T.Uint32BufferAttribute(this.i, 1)); g.boundingSphere = new T.Sphere(new T.Vector3(0, 1, 0), 2.5); g.boundingBox = new T.Box3(new T.Vector3(-1, 0, -1), new T.Vector3(1, 2, 1)); return g;
  }
}

// Version allégée pour la distance : les sommets sont regroupés par cases de « pas » mètres (jamais entre deux matières), les triangles écrasés disparaissent.
// Les attributs (os, poids, couleur, zone) sont ceux du sommet le plus proche du centre de sa case : le squelette et la matière restent les mêmes.
export function allege(g, pas) {
  const A = g.attributes, P = A.position.array, Z = A.zone.array, Cp = A.coupe.array, n = P.length / 3, I = g.index.array, cle = new Map(), vers = new Int32Array(n), rep = [], dist = [];
  for (let i = 0; i < n; i++) { if (Cp[i] < -.05) { vers[i] = -1; continue; } const x = P[i * 3] / pas, y = P[i * 3 + 1] / pas, z = P[i * 3 + 2] / pas, fx = Math.floor(x), fy = Math.floor(y), fz = Math.floor(z), k = ((fx + 512) * 1024 + fy + 512) * 1024 + fz + 512 + Z[i] * 1073741824, d = (x - fx - .5) ** 2 + (y - fy - .5) ** 2 + (z - fz - .5) ** 2; let c = cle.get(k); if (c === undefined) { c = rep.length; cle.set(k, c); rep.push(i); dist.push(d); } else if (d < dist[c]) { dist[c] = d; rep[c] = i; } vers[i] = c; }
  const vus = new Set(), tri = []; for (let t = 0; t < I.length; t += 3) { const a = vers[I[t]], b = vers[I[t + 1]], c = vers[I[t + 2]]; if (a < 0 || b < 0 || c < 0 || a === b || b === c || a === c) continue; const lo = Math.min(a, b, c), hi = Math.max(a, b, c), k = (lo * 65536 + (a + b + c - lo - hi)) * 65536 + hi; if (vus.has(k)) continue; vus.add(k); tri.push(a, b, c); }
  const o = new T.BufferGeometry(); for (const nom in A) { const s = A[nom], N = s.itemSize, d = new s.array.constructor(rep.length * N); rep.forEach((i, c) => { for (let j = 0; j < N; j++) d[c * N + j] = nom === "coupe" ? 1 : s.array[i * N + j]; }); o.setAttribute(nom, new T.BufferAttribute(d, N, s.normalized)); }
  o.setIndex(new T.Uint16BufferAttribute(tri, 1)); o.boundingSphere = g.boundingSphere; o.boundingBox = g.boundingBox; return o;
}
// Les trois niveaux d'un personnage : complet, moyen (vers 6 000 triangles), lointain (vers 1 500). Calculés à la demande, gardés avec la géométrie.
export function niveaux(g) { if (!g.niv) { g.niv = [g, null, null]; g.addEventListener("dispose", () => { g.niv[1]?.dispose(); g.niv[2]?.dispose(); }); } return g.niv; }
export function niveau(g, n) { const N = niveaux(g); if (n && !N[n]) N[n] = allege(g, n === 1 ? .039 : .086); return N[n]; }

function taille(S, look, cheveux) {
  const t = new Tailleur(S), X = (n) => S.wt[S.ix[n]], bassin = X("pelvis").y, genou = X("calf_l").y, cheville = X("foot_l").y, epaule = X("upperarm_l").x, coude = X("lowerarm_l").x, poignet = X("hand_l").x, cou = X("neck_01").y, L = look, caches = [];
  const G = (d) => Math.exp(-d * d), use = L.use ? (x, y, z) => (.42 - Math.sin(x * 31 + 1.3 + L.use) * Math.sin(y * 27 + .7) * Math.sin(z * 29 + 2.1 * L.use)) * .25 : () => 1, frange = L.use ? (x, z) => .04 * Math.sin(x * 47 + L.use) * Math.sin(z * 39 + 1) : () => 0;
  const tige = cheville + (L.bottes?.h ?? .16), ceint = bassin + .085, bas = L.bas || {}, haut = L.haut || {}, bout = haut.manches === "sans" ? epaule + .02 : haut.manches === "court" ? epaule + (coude - epaule) * .66 : poignet - .01, ep = haut.ep ?? .011, mi = bas.court ? genou - .04 : 0, min = Math.min;
  if (L.bottes) caches.push(t.coque((x, y, z, i) => min(tige - y, (S.wJambe[i] - .5)), (x, y) => (y < cheville ? .027 : .021) + .004 * G((y - tige + .02) / .018), L.bottes.c, ZONE.cuir, 4));
  { const yc = L.bottes ? tige : cheville + .02, am = bas.ample === false ? 0 : 1;
    if (L.bas) caches.push(t.coque((x, y, z, i) => min(ceint - y, y - Math.max(L.bottes ? tige - .03 : cheville + .01, mi) + frange(x, z), .4 - Math.abs(x), (.3 - S.wMain[i]), use(x, y, z)), (x, y, z) => (bas.ep ?? .013) + am * (.005 + (y < bassin - .06 ? .011 * min(1, (bassin - .06 - y) / .18) : 0) + .006 * G((y - genou + .02) / .06) * (.5 + .5 * Math.sin(y * 150 + x * 20)) + (bas.court ? 0 : .012 * G((y - yc - .045) / .04) + .004 * Math.sin(y * 170 + z * 30) * G((y - yc - .08) / .09)) + .003 * Math.sin(y * 60 + z * 45) * G((y - bassin + .12) / .1)), bas.c, ZONE.tissu, bas.lisse ?? 4)); }
  const gil = L.equip?.gilet ? (x, y) => Math.max(bassin + .17 - y, y - (cou - .17), Math.abs(x) - (epaule - .07)) : () => 1;
  if (L.haut) caches.push(t.coque((x, y, z, i) => min(gil(x, y), y - ceint + (haut.pan ?? .05) + frange(x, z), bout - Math.abs(x) + frange(y, z), use(x, y, z), ((haut.col ?? .34) - S.wTete[i]) * .25, (.6 - S.wJambe[i])), (x, y, z) => { if (!haut.ample) return ep; const ax = Math.abs(x); if (ax > epaule + .035) return ep + .012 + .007 * G((ax - coude) / .06) * (.45 + .55 * Math.sin(ax * 130 + y * 30)) + .003 * Math.sin(ax * 75 + z * 50) + (haut.manches === "long" ? .008 * G((ax - bout + .035) / .025) : .006 * G((ax - bout + .02) / .02));
      const sv = L.equip?.gilet && y > bassin + .1 ? .15 : 1; return ep + .004 + sv * (.012 * min(1, Math.max(0, (cou - .2 - y) / .22)) + .013 * G((y - ceint - .045) / .04) + .004 * Math.sin(y * 85 + x * 26) * G((y - ceint - .1) / .12)); }, haut.c, ZONE.tissu, haut.lisse ?? 5));
  if (L.gants) caches.push(t.coque((x) => Math.abs(x) - poignet + (L.gants.h ?? .025), .004, L.gants.c, ZONE.cuir));
  t.corps(L.peau ?? 0xffffff, caches, L.yeux, L); t.sourcils(L.sourcils ?? L.poil ?? 0x2a1c14);
  const f = L.kCheveux ?? 1; if (L.cheveux && cheveux[L.cheveux]) t.cheveux(cheveux[L.cheveux], L.poil ?? 0x2a1c14, f, L.yCheveux ?? 0, L.zCheveux ?? 0); if (L.barbe && cheveux.Hair_Beard) t.cheveux(cheveux.Hair_Beard, L.poil ?? 0x2a1c14, f);
  equipe(t, L, { bassin, genou, cheville, epaule, coude, poignet, cou, tige, ceint, X });
  return t.geometry();
}

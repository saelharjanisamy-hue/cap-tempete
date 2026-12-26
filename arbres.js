import { TEL } from "./leger.js";
// Arbres de toute l'île : vrais modèles (Poly Haven, CC0, préparés par outils/vegetal.mjs), instanciés.
// Trois niveaux : détaillé de près, allégé à mi-distance, puis deux plans croisés peints à partir du modèle (au chargement).
// Les collisions restent dans carte.js. Tant que les fichiers ne sont pas chargés, les arbres fabriqués par le code restent affichés.
import * as T from "./lib/three.module.js";
import { GLTFLoader } from "./lib/GLTFLoader.js";
import { height } from "./carte.js";
import { monde } from "./materiau.js";

// Sur téléphone (écran tactile) ou avec ?tex=512, les images de plus de 512 px sont réduites au chargement : quatre fois moins de mémoire, Safari iOS fermant la page quand elle en prend trop.
const TEXMAX = (() => { try { const q = new URLSearchParams(location.search).get("tex"); return q ? +q : matchMedia("(pointer: coarse)").matches ? 512 : 4096; } catch (e) { return 4096; } })();
const reduit = (t) => { const im = t && t.image; if (!im || !im.width || Math.max(im.width, im.height) <= TEXMAX || t.userData.reduit) return t; const k = TEXMAX / Math.max(im.width, im.height), c = document.createElement("canvas"); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext("2d").drawImage(im, 0, 0, c.width, c.height); if (im.close) im.close(); t.image = c; t.userData.reduit = 1; t.needsUpdate = true; return t; };
const reduitMat = (m) => { if (TEL) for (const k of ["normalMap", "roughnessMap", "metalnessMap", "aoMap"]) if (m[k]) { m[k].dispose(); m[k] = null; if (k === "metalnessMap") m.metalness = Math.min(m.metalness, .3); } for (const k of ["map", "normalMap", "roughnessMap", "metalnessMap", "aoMap", "alphaMap", "emissiveMap"]) if (m[k]) reduit(m[k]); };
// essence de carte.js → variantes [fichier, échelle, poids]
const ESS = {
  1: [["jeune", 1.55, .45], ["feuillu2", 1.55, .3], ["feuillu1", 1.75, .25]],
  2: [["sapin1", .8, .4], ["sapin2", 1.1, .35], ["sapin3", 1.45, .25]],
  3: [["jeune", 1.25, .7], ["feuillu1", 1.45, .3]],
  5: [["jacaranda", .72, .6], ["chene", 2.3, .4]],
  9: [["sapinet", 1.5, .5], ["pin", 1.5, .5]], // jeunes pousses, sans collision
};
export const ESSENCES_REELLES = (v) => !!ESS[v];
const NOMS = [...new Set(Object.values(ESS).flat().map((e) => e[0]))];
const h2 = (x, z, k) => { const s = Math.sin(x * 127.1 + z * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
// vent : le tronc plie avec la hauteur, les feuilles frémissent ; aVent = (dir x, dir z, force, phase)
const VENT = (feuille) => `{vec3 o=vec3(0.);float e=1.;
#ifdef USE_INSTANCING
o=instanceMatrix[3].xyz;e=length(instanceMatrix[1].xyz);
#endif
float h=max(position.y,0.)*e,a=aVent.w*1.3+o.x*.11+o.z*.07,k=h*h*.0011*(.35+aVent.z*1.7)/e;vec2 d=aVent.xy*(sin(a)+.45*sin(a*2.3+1.7)+.7)*k;
#ifdef USE_INSTANCING
d=vec2(dot(d,instanceMatrix[0].xz),dot(d,instanceMatrix[2].xz))/e;
#endif
transformed.xz+=d;${feuille ? "transformed+=normal*sin(aVent.w*5.1+position.x*3.1+position.z*2.7+position.y*1.9+o.x)*(.012+.05*aVent.z)/e;" : ""}}`;
const PRES = "{float r=length(vWp-cameraPosition),k=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));if(smoothstep(1.4,3.2,r)<=k&&r<3.2)discard;diffuseColor.a*=1.+r*.02;diffuseColor.rgb*=1.5;}";
const LUEUR = "{vec3 v=normalize(vWp-cameraPosition);float c=max(dot(v,aSol),0.);outgoingLight+=diffuseColor.rgb*(.1*aP.x+aSolC*.3*c*c*step(0.,aSol.y));}";

export function arbres(scene, renderer, liste) {
  const E = {}, A = { pret: false, compte: { n0: 0, n1: 0, n2: 0 } }, L = new GLTFLoader(), c = new T.Color(), m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), P = new T.Vector3(), S = new T.Vector3();
  // chaque arbre : essence, matrice, teinte
  const items = [];
  for (const o of liste) { const V = ESS[o.v]; if (!V) continue; let u = h2(o.x, o.z, 1), k = 0; while (k < V.length - 1 && u > V[k][2]) { u -= V[k][2]; k++; }
    const s = V[k][1] * Math.pow(o.s || 1, .65) * (.92 + .16 * h2(o.x, o.z, 2)), y = (o.y ?? height(o.x, o.z)) - .1;
    m4.compose(P.set(o.x, y, o.z), q.setFromEuler(eu.set((h2(o.x, o.z, 3) - .5) * .09, h2(o.x, o.z, 4) * 6.283, (h2(o.x, o.z, 5) - .5) * .09)), S.set(s, s * (.94 + .12 * h2(o.x, o.z, 6)), s));
    const t = h2(o.x, o.z, 7), t2 = h2(o.x, o.z, 8); items.push({ f: V[k][0], x: o.x, y, z: o.z, M: Float32Array.from(m4.elements), C: [.82 + .3 * t, .86 + .22 * t2, .78 + .26 * t * t2], s, o }); }
  const parEss = new Map(); for (const it of items) { parEss.has(it.f) || parEss.set(it.f, []); parEss.get(it.f).push(it); }

  const lit = (a) => { const n = a.count, k = a.itemSize, f = new Float32Array(n * k); for (let i = 0; i < n; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k > 2) f[i * k + 2] = a.getZ(i); } return new T.BufferAttribute(f, k); };
  const geo = (mesh) => { const g = new T.BufferGeometry(); g.setAttribute("position", lit(mesh.geometry.attributes.position)); g.setAttribute("normal", lit(mesh.geometry.attributes.normal)); g.setAttribute("uv", lit(mesh.geometry.attributes.uv)); g.setIndex(mesh.geometry.index); return g; };
  const matF = (map) => monde(new T.MeshStandardMaterial({ map, alphaTest: .36, side: T.DoubleSide, roughness: .78 }), "arbre-f", { vDecl: "uniform vec4 aVent;", vPos: VENT(true), flat: true, fColor: PRES, fEnd: LUEUR });
  const matB = (map) => monde(new T.MeshStandardMaterial({ map, roughness: .95 }), "arbre-b", { vDecl: "uniform vec4 aVent;", vPos: VENT(false), fColor: "diffuseColor.rgb*=1.45;" });
  const matI = (map) => monde(new T.MeshStandardMaterial({ map, alphaTest: .42, side: T.DoubleSide, roughness: .9 }), "arbre-i", { flat: true, fEnd: "outgoingLight+=diffuseColor.rgb*.07;" });
  const inst = (g, m, n, ombre) => { const im = new T.InstancedMesh(g, m, n); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = ombre; im.receiveShadow = true; im.matrixAutoUpdate = false; scene.add(im); return im; };

  // plans croisés : le modèle allégé est peint une fois de côté dans une image
  const peint = (parts, box) => { const R = Math.max(Math.abs(box.min.x), box.max.x, Math.abs(box.min.z), box.max.z) * 1.02, H = box.max.y * 1.02, rt = new T.WebGLRenderTarget(256, 256, { depthBuffer: true }), sc = new T.Scene(), cam = new T.OrthographicCamera(-R, R, H, 0, .1, R * 4 + 10);
    sc.add(new T.HemisphereLight(0xffffff, 0x6f7a62, 2.9)); for (const [g, map, feuille] of parts) sc.add(new T.Mesh(g, new T.MeshLambertMaterial({ map, alphaTest: feuille ? .3 : 0, side: T.DoubleSide })));
    cam.position.set(0, 0, R * 2 + 5); cam.lookAt(0, 0, 0); cam.position.y = 0; cam.updateMatrixWorld();
    const prev = renderer.getRenderTarget(), cc = new T.Color(), ca = renderer.getClearAlpha(), tm = renderer.toneMapping; renderer.getClearColor(cc); renderer.toneMapping = T.NoToneMapping; renderer.setRenderTarget(rt); renderer.setClearColor(0x2a3a1c, 0); renderer.clear(); renderer.render(sc, cam); renderer.setRenderTarget(prev); renderer.setClearColor(cc, ca); renderer.toneMapping = tm;
    for (const o of sc.children) if (o.isMesh) o.material.dispose(); rt.texture.generateMipmaps = false; rt.texture.minFilter = rt.texture.magFilter = T.LinearFilter;
    const p = [], n = [], uv = [], ix = []; for (let k = 0; k < 2; k++) { const cx = k ? 0 : 1, cz = k ? 1 : 0, b = p.length / 3; for (const [u, v] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { p.push(cx * u * R, v * H, cz * u * R); n.push(cx * u * .45, .85, cz * u * .45); uv.push(u * .5 + .5, v); } ix.push(b, b + 1, b + 2, b, b + 2, b + 3); }
    const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(n, 3)); g.setAttribute("uv", new T.Float32BufferAttribute(uv, 2)); g.setIndex(ix); return { g, map: rt.texture }; };

  A.charge = Promise.all(NOMS.filter((n) => parEss.has(n)).map((nom) => L.loadAsync("zone/v/" + nom + ".glb").then((gl) => {
    const N = {}; gl.scene.traverse((o) => { if (o.isMesh) N[o.name] = o; }); const n = parEss.get(nom).length, e = { it: parEss.get(nom), L: [[], [], []] }, tex = (o) => { reduitMat(o.material); const t = o.material.map; if (t) { t.anisotropy = 4; } return t; };
    const mb = N.bois0 ? matB(tex(N.bois0)) : null, mf = N.feuilles0 ? matF(tex(N.feuilles0)) : null, G = {};
    for (const k of ["bois0", "feuilles0", "bois1", "feuilles1"]) if (N[k]) G[k] = geo(N[k]);
    for (let l = 0; l < 2; l++) { if (G["bois" + l]) e.L[l].push(inst(G["bois" + l], mb, l ? n : Math.min(n, 90), !!l)); if (G["feuilles" + l]) e.L[l].push(inst(G["feuilles" + l], mf, l ? n : Math.min(n, 90), !!l)); }
    for (const m of e.L[1]) { m.onBeforeShadow = () => { m.count = m.userData.nT || 0; }; m.onAfterShadow = () => { m.count = m.userData.nF || 0; }; }
    if (G.bois1) e.L[2].push(inst(G.bois1, mb, n, false)); if (G.feuilles1) e.L[2].push(inst(G.feuilles1, mf, n, false)); // même forme au-delà de 48 m, sans passer dans le calcul des ombres
    // rayon réel du tronc à hauteur d'épaule : carte.js s'en sert pour les rayons (caméra, tirs), le tronc dessiné étant plus gros que l'obstacle de marche
    if (G.bois1) { const P = G.bois1.attributes.position; let sx = 0, sz = 0, k = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > .5 && y < 1.3) { sx += P.getX(i); sz += P.getZ(i); k++; } } if (k > 2) { sx /= k; sz /= k; let r = 0; for (let i = 0; i < P.count; i++) { const y = P.getY(i); if (y > .5 && y < 1.3) r += Math.hypot(P.getX(i) - sx, P.getZ(i) - sz); } r /= k; e.rt = r + Math.hypot(sx, sz); for (const it of e.it) if (it.o && it.o.r) it.o.rv = Math.min(1.1, Math.max(it.o.r, e.rt * it.s + .06)); } }
    const box = new T.Box3(); for (const k of ["bois1", "feuilles1"]) if (G[k]) { G[k].computeBoundingBox(); box.union(G[k].boundingBox); }
    const I = peint([G.bois1 && [G.bois1, N.bois1.material.map, 0], G.feuilles1 && [G.feuilles1, N.feuilles1.material.map, 1]].filter(Boolean), box); e.I = inst(I.g, matI(I.map), n, false); E[nom] = e;
  }, () => { /* fichier absent : l'essence reste dessinée par le code */ }))).then(() => { A.pret = Object.keys(E).length > 0; A.manque = NOMS.filter((n) => parEss.has(n) && !E[n]); });

  // Répartit chaque arbre dans son niveau selon la distance et le champ de vision. n : qualité 0..2.
  const D0 = [7, 12, 27], D1 = [28, 46, 96], pr = [], D2 = [320, 520, 820], fw = new T.Vector3();
  let tour = 0; A.maj = (x, z, n, cam) => { if (!A.pret || tour++ % 3) return; let fx = 0, fz = 0, cy = 0; if (cam) { cam.getWorldDirection(fw); const l = Math.hypot(fw.x, fw.z) || 1; fx = fw.x / l; fz = fw.z / l; cy = cam.position.y; }
    const d0 = D0[n], d1 = D1[n], d2 = D2[n]; let t0 = 0, t1 = 0, t2 = 0;
    for (const nom in E) { const e = E[nom], cap0 = e.L[0][0] ? e.L[0][0].instanceMatrix.count : 0; let a = 0, b = 0, c = 0, i = 0; pr.length = 0;
      for (const it of e.it) { const dx = it.x - x, dz = it.z - z, d = Math.hypot(dx, dz, (it.y - cy) * .5); if (d > d2) continue; const vu = !cam || d < 14 || dx * fx + dz * fz > d * .3 - 14;
        if (d < d0 && vu && a < cap0) { for (const m of e.L[0]) { m.instanceMatrix.array.set(it.M, a * 16); m.instanceColor.array.set(it.C, a * 3); } a++; pr.push(it); }
        else if (d < d1 && (vu || d < d0)) { const loin = d > 40, k = loin ? c++ : b++; for (const m of e.L[loin ? 2 : 1]) { m.instanceMatrix.array.set(it.M, k * 16); m.instanceColor.array.set(it.C, k * 3); } }
        else if (vu) { e.I.instanceMatrix.array.set(it.M, i * 16); e.I.instanceColor.array.set(it.C, i * 3); i++; } }
      const fin = (m, k) => { m.count = k; m.visible = k > 0; if (k) { for (const [at, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { at.clearUpdateRanges(); at.addUpdateRange(0, k * w); at.needsUpdate = true; } } };
      for (const m of e.L[0]) fin(m, a);
      // les arbres tout proches sont aussi rangés à la suite dans la maille allégée : elle seule passe dans le calcul des ombres
      for (const m of e.L[1]) { const cap = m.instanceMatrix.count; let k = b; for (const it of pr) { if (k >= cap) break; m.instanceMatrix.array.set(it.M, k * 16); m.instanceColor.array.set(it.C, k * 3); k++; } fin(m, k); m.userData.nF = b; m.userData.nT = k; m.count = b; } for (const m of e.L[2]) fin(m, c); fin(e.I, i); t0 += a; t1 += b + c; t2 += i; }
    A.compte.n0 = t0; A.compte.n1 = t1; A.compte.n2 = t2; };
  return A;
}

/* ---------- Plantes basses, rochers, souches : vrais modèles semés sur l'île ---------- */
// Personnages proches (x, y, z, poids) : l'herbe et les plantes s'écartent à leur passage.
export const FOULE = { value: Array.from({ length: 6 }, () => new T.Vector4(0, -999, 0, 0)) };
export function foule(liste, cx, cz) { const L = []; for (const a of liste) { if (a.alive === false || a.mode === "chute" || a.mode === "bus") continue; const d = Math.hypot(a.x - cx, a.z - cz); if (d < 45) L.push([d, a]); } L.sort((a, b) => a[0] - b[0]);
  FOULE.value.forEach((v, i) => { const a = L[i]?.[1]; if (a) v.set(a.x, a.y, a.z, 1); else v.set(0, -999, 0, 0); }); }
const PLI = (souple) => `{vec3 o=instanceMatrix[3].xyz;float e=length(instanceMatrix[1].xyz),h=max(position.y,0.)*e,ap=1.-smoothstep(portee*.72,portee,length(o.xz-cameraPosition.xz));transformed*=ap;
${souple ? `float a=aVent.w*2.+o.x*.35+o.z*.22;vec2 d=aVent.xy*(sin(a)+.4*sin(a*2.7+position.x*2.))*h*${souple.toFixed(3)}*(.3+aVent.z*1.6);
for(int i=0;i<6;i++){vec3 f=o-foule[i].xyz;float k=max(0.,1.-length(f.xz)/1.15)*step(abs(f.y),1.7)*foule[i].w;d+=normalize(f.xz+vec2(.001))*k*h*.8;transformed.y-=k*max(position.y,0.)*.4;}
transformed.xz+=vec2(dot(d,instanceMatrix[0].xz),dot(d,instanceMatrix[2].xz))/(e*e);` : ""}}`;
// defs : [{ f: "fichier" ou "fichier#nœud", items: [{x, y, z, a, s, sy?, c?}], taille, mode: "h" | "r", R: [3 portées], souple, ombre, enfonce }]
export function semis(scene, defs) {
  const S = { pret: false, compte: 0 }, L = new GLTFLoader(), fichiers = [...new Set(defs.map((d) => d.f.split("#")[0]))], G = {}, m4 = new T.Matrix4(), q = new T.Quaternion(), eu = new T.Euler(), P = new T.Vector3(), Sc = new T.Vector3(), mats = new Map();
  const lit = (a, k) => { const n = a.count, f = new Float32Array(n * k); for (let i = 0; i < n; i++) { f[i * k] = a.getX(i); f[i * k + 1] = a.getY(i); if (k > 2) f[i * k + 2] = a.getZ(i); } return new T.BufferAttribute(f, k); };
  const matiere = (m, d) => { const cle = m.uuid + (d.souple || 0); if (mats.has(cle)) return mats.get(cle); reduitMat(m); const alpha = m.alphaTest > 0 || m.transparent, n = new T.MeshStandardMaterial({ map: m.map, color: m.color, roughness: alpha ? .8 : Math.max(.6, m.roughness), metalness: 0, normalMap: alpha ? null : m.normalMap, alphaTest: alpha ? .4 : 0, side: alpha ? T.DoubleSide : T.FrontSide }); if (n.map) n.map.anisotropy = 4;
    monde(n, "semis" + (d.souple ? "s" + d.souple : "") + (alpha ? "a" : ""), { vDecl: "uniform vec4 aVent;uniform float portee;uniform vec4 foule[6];", vPos: PLI(d.souple), uniforms: { portee: d.portee, foule: FOULE }, flat: alpha, fColor: alpha ? "diffuseColor.rgb*=1.35;" : "", fEnd: alpha ? "outgoingLight+=diffuseColor.rgb*.08*aP.x;" : "" }); mats.set(cle, n); return n; };
  // zone/l/ : la même plante en maille allégée, pour tout ce qui n'est pas tout près et pour les ombres
  S.charge = Promise.all(fichiers.flatMap((f) => [L.loadAsync("zone/" + f + ".glb").then((g) => { g.scene.updateMatrixWorld(true); G[f] = g.scene; }, () => { G[f] = null; }), L.loadAsync("zone/l/" + f + ".glb").then((g) => { g.scene.updateMatrixWorld(true); G["l/" + f] = g.scene; }, () => { G["l/" + f] = null; })])).then(() => {
    for (const d of defs) { const [f, noeud] = d.f.split("#"), sc = G[f]; d.meshes = []; d.pres = []; d.hauts = []; d.portee = { value: d.R[2] }; if (!sc || !d.items.length) continue;
      const lis = (sc) => { const parts = []; sc && sc.traverse((o) => { if (!o.isMesh) return; if (noeud) { let p = o, ok = false; while (p) { if (p.name && p.name.includes(noeud)) ok = true; p = p.parent; } if (!ok) return; } const g = new T.BufferGeometry(); g.setAttribute("position", lit(o.geometry.attributes.position, 3)); g.setAttribute("normal", lit(o.geometry.attributes.normal, 3)); if (o.geometry.attributes.uv) g.setAttribute("uv", lit(o.geometry.attributes.uv, 2)); if (o.geometry.index) g.setIndex(o.geometry.index); g.applyMatrix4(o.matrixWorld); parts.push({ g, m: o.material }); }); return parts; };
      const parts = lis(sc), legers = lis(G["l/" + f]); if (!parts.length) continue; const box = new T.Box3(); for (const p of parts) { p.g.computeBoundingBox(); box.union(p.g.boundingBox); }
      const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2, dim = d.mode === "r" ? Math.max(box.max.x - box.min.x, box.max.z - box.min.z) / 2 : box.max.y - box.min.y, k = d.taille / (dim || 1); const bx = d.mode === "b" ? [1 / (box.max.x - box.min.x), 1 / (box.max.y - box.min.y), 1 / (box.max.z - box.min.z)] : [k, k, k];
      const N = d.items.length, cree = (g, m, n, ombre, L) => { const im = new T.InstancedMesh(g, m, n); im.instanceColor = new T.InstancedBufferAttribute(new Float32Array(n * 3).fill(1), 3); im.count = 0; im.visible = false; im.frustumCulled = false; im.castShadow = ombre; im.receiveShadow = true; im.matrixAutoUpdate = false; scene.add(im); L.push(im); return im; };
      const mat = parts.map((p) => matiere(p.m, d)), ok = legers.length === parts.length && legers.every((p, i) => p.m.name === parts[i].m.name);
      for (const p of [...parts, ...(ok ? legers : [])]) { p.g.translate(-cx, -box.min.y, -cz); p.g.scale(bx[0], bx[1], bx[2]); }
      d.leger = ok; (ok ? legers : parts).forEach((p, i) => { cree(p.g, mat[i], N, false, d.meshes); if (d.ombre) { const pr = cree(p.g, mat[i], Math.min(N, 200), true, d.pres); pr.onBeforeShadow = () => { pr.count = pr.userData.nT || 0; }; pr.onAfterShadow = () => { pr.count = pr.userData.nF || 0; }; } });
      if (ok) parts.forEach((p, i) => cree(p.g, mat[i], Math.min(N, 120), false, d.hauts));
      for (const it of d.items) { const s = it.s ?? 1; m4.compose(P.set(it.x, (it.y ?? height(it.x, it.z)) - (d.enfonce || 0) * s, it.z), q.setFromEuler(eu.set(it.rx || 0, it.a || 0, it.rz || 0, "YXZ")), Sc.set(s * (it.kx ?? 1), s * (it.sy ?? 1), s * (it.kz ?? 1))); it.M = Float32Array.from(m4.elements); it.C = it.c || [1, 1, 1]; } }
    S.pret = defs.some((d) => d.meshes.length);
  });
  let px = 1e9, pz = 1e9, pn = -1, pfx = 0, pfz = 0; const dir = new T.Vector3(), pr = [], DH = [0, 7, 14], DENS = [.5, .8, 1];
  // on ne garde que ce qui est à portée et devant la caméra (plus un cercle de 20 m pour les ombres)
  S.maj = (x, z, n, cam) => { if (!S.pret) return; let fx = 0, fz = 0; if (cam) { cam.getWorldDirection(dir); const l = Math.hypot(dir.x, dir.z); if (l > .35) { fx = dir.x / l; fz = dir.z / l; } }
    if (Math.hypot(x - px, z - pz) < 3 && n === pn && fx * pfx + fz * pfz > .985 && (fx !== 0) === (pfx !== 0)) return; px = x; pz = z; pn = n; pfx = fx; pfz = fz; let tot = 0;
    const maj1 = (m, k) => { if (!k) return; for (const [at, w] of [[m.instanceMatrix, 16], [m.instanceColor, 3]]) { at.clearUpdateRanges(); at.addUpdateRange(0, k * w); at.needsUpdate = true; } }, pose = (L, it, k) => { for (const m of L) { m.instanceMatrix.array.set(it.M, k * 16); m.instanceColor.array.set(it.C, k * 3); } };
    for (const d of defs) { if (!d.meshes.length) continue; const R = d.R[n]; d.portee.value = R; let k = 0, k2 = 0, k3 = 0; const R2 = (R + 6) * (R + 6), dh = d.hauts.length ? (d.dh || DH)[n] : 0, dh2 = dh * dh, ds = d.ombre || d.mode !== "h" ? 2 : DENS[n], cap2 = d.pres.length ? d.pres[0].instanceMatrix.count : 0, cap3 = d.hauts.length ? d.hauts[0].instanceMatrix.count : 0; pr.length = 0;
      for (const it of d.items) { const dx = it.x - x, dz = it.z - z; const dd = dx * dx + dz * dz; if (dd > R2 || (fx !== 0 && dd > 400 && dx * fx + dz * fz < .3 * Math.sqrt(dd))) continue; if (ds < 1 && (it.u ??= h2(it.x, it.z, 9)) > ds) continue;
        if (dd < dh2 && k3 < cap3) { pose(d.hauts, it, k3++); pr.push(it); continue; } if (cap2 && dd < 2025 && k2 < cap2) { pose(d.pres, it, k2++); continue; } pose(d.meshes, it, k++); }
      for (const m of d.meshes) { m.count = k; m.visible = k > 0; maj1(m, k); } for (const m of d.hauts) { m.count = k3; m.visible = k3 > 0; maj1(m, k3); }
      // ce qui est tout près (maille complète) passe quand même dans les ombres, par la maille allégée
      let kt = k2; if (cap2) for (const it of pr) { if (kt >= cap2) break; pose(d.pres, it, kt++); } for (const m of d.pres) { m.userData.nF = k2; m.userData.nT = kt; m.count = k2; m.visible = kt > 0; maj1(m, kt); }
      if (!cap2 && !d.hauts.length) { /* rien d'autre */ } tot += k + k2 + k3; }
    S.compte = tot; };
  return S;
}

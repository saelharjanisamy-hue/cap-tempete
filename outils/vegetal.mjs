// Prépare un arbre ou une plante Poly Haven (CC0) pour le jeu : le bois est simplifié, les feuilles sont traitées à part.
// Chaque feuille (ou rameau) du modèle d'origine devient une carte à deux triangles qui garde sa place, son orientation
// et sa portion de texture ; on en garde une partie, agrandie pour conserver la couverture. Deux niveaux de détail par fichier.
//   MODS=<dossier node_modules avec sharp et meshoptimizer> node outils/vegetal.mjs <dossier brut> <id> <sortie.glb> [cle=valeur ...]
//   noeud=0 cartes=5200,1300 bois=3200,500 couv=.8,.7 gros=2.4,3.6 tex=512 graine=1
import fs from "fs";
import { createRequire } from "module";
const require = createRequire((process.env.MODS || "/tmp/cap-tempete/t/B/gt/node_modules") + "/");
const sharp = require("sharp"), { MeshoptSimplifier } = await import(require.resolve("meshoptimizer"));
const [brut, id, sortie, ...rest] = process.argv.slice(2), O = { noeud: "0", cartes: "5200,1300", bois: "3200,500", couv: ".8,.7", gros: "2.4,3.6", tex: "512", graine: "1", feuille: "leaves|twig|leaf|grass|flower|fern|shrub|plant|petal|weed|nettle|dandelion|periwinkle|calathea|sorrel|rooibos|ursinia", sansbois: "" };
for (const a of rest) { const [k, v] = a.split("="); O[k] = v; }
const L2 = (s) => s.split(",").map(Number), dir = `${brut}/${id}/`, j = JSON.parse(fs.readFileSync(`${dir}${id}.gltf`)), bin = fs.readFileSync(dir + j.buffers[0].uri);
const CT = { 5121: Uint8Array, 5123: Uint16Array, 5125: Uint32Array, 5126: Float32Array }, NC = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
const acc = (i) => { const a = j.accessors[i], v = j.bufferViews[a.bufferView], T = CT[a.componentType], n = NC[a.type], o = (v.byteOffset || 0) + (a.byteOffset || 0); return new T(bin.buffer.slice(bin.byteOffset + o, bin.byteOffset + o + a.count * n * T.BYTES_PER_ELEMENT)); };
let g = +O.graine * 7919; const rnd = () => { g = (g * 1664525 + 1013904223) >>> 0; return g / 4294967296; };
const reFeuille = new RegExp(O.feuille, "i"), noeuds = O.noeud.split("+").map(Number);
const composantes = (idx, nv) => { const par = new Int32Array(nv); for (let i = 0; i < nv; i++) par[i] = i; const f = (x) => { while (par[x] !== x) { par[x] = par[par[x]]; x = par[x]; } return x; };
  for (let i = 0; i < idx.length; i += 3) { const a = f(idx[i]); par[f(idx[i + 1])] = a; par[f(idx[i + 2])] = a; } const M = new Map(); for (let i = 0; i < idx.length; i += 3) { const r = f(idx[i]); let L = M.get(r); if (!L) M.set(r, L = []); L.push(i); } return [...M.values()]; };

/* ---------- lecture : cartes de feuilles et bois ---------- */
const cartes = [], bois = []; let matF = null, matB = null, aireB = 0;
for (const ni of noeuds) { const node = j.nodes[ni], mesh = j.meshes[node.mesh];
  for (const p of mesh.primitives) { const mat = j.materials[p.material], idx = acc(p.indices), pos = acc(p.attributes.POSITION), uv = p.attributes.TEXCOORD_0 !== undefined ? acc(p.attributes.TEXCOORD_0) : Float32Array.from({ length: pos.length / 3 * 2 }, (_, i) => i % 2 ? pos[(i >> 1) * 3 + 1] * .5 : Math.atan2(pos[(i >> 1) * 3], pos[(i >> 1) * 3 + 2]) / 6.2832 + .5), C = composantes(idx, pos.length / 3);
    if (reFeuille.test(mat.name) || mat.alphaMode === "BLEND" || mat.alphaMode === "MASK") { matF = matF || mat;
      for (const tris of C) { const V = new Set(); let aire = 0; for (const t of tris) { const a = idx[t] * 3, b = idx[t + 1] * 3, c = idx[t + 2] * 3; V.add(idx[t]).add(idx[t + 1]).add(idx[t + 2]); const ux = pos[b] - pos[a], uy = pos[b + 1] - pos[a + 1], uz = pos[b + 2] - pos[a + 2], vx = pos[c] - pos[a], vy = pos[c + 1] - pos[a + 1], vz = pos[c + 2] - pos[a + 2]; aire += .5 * Math.hypot(uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx); }
        // position = A·u + B·v + C, au sens des moindres carrés
        let suu = 0, suv = 0, su = 0, svv = 0, sv = 0, n = 0, u0 = 1e9, u1 = -1e9, v0 = 1e9, v1 = -1e9; const R = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
        for (const i of V) { const u = uv[i * 2], v = uv[i * 2 + 1]; suu += u * u; suv += u * v; su += u; svv += v * v; sv += v; n++; u0 = Math.min(u0, u); u1 = Math.max(u1, u); v0 = Math.min(v0, v); v1 = Math.max(v1, v); for (let k = 0; k < 3; k++) { const q = pos[i * 3 + k]; R[k][0] += q * u; R[k][1] += q * v; R[k][2] += q; } }
        if (u1 - u0 < 1e-4 || v1 - v0 < 1e-4 || aire < 1e-7 || u0 < -.02 || v0 < -.02 || u1 > 1.02 || v1 > 1.02 || tris.length > +(O.maxtri || 400)) continue;
        const det = suu * (svv * n - sv * sv) - suv * (suv * n - sv * su) + su * (suv * sv - svv * su); if (Math.abs(det) < 1e-12) continue;
        const inv = [[svv * n - sv * sv, su * sv - suv * n, suv * sv - su * svv], [su * sv - suv * n, suu * n - su * su, su * suv - suu * sv], [suv * sv - su * svv, su * suv - suu * sv, suu * svv - suv * suv]].map((r) => r.map((x) => x / det));
        const A = [0, 1, 2].map((k) => inv.map((r) => r[0] * R[k][0] + r[1] * R[k][1] + r[2] * R[k][2])), at = (u, v) => A.map((a) => a[0] * u + a[1] * v + a[2]);
        const P = [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)], e1 = P[1].map((x, k) => x - P[0][k]), e2 = P[3].map((x, k) => x - P[0][k]), nx = e1[1] * e2[2] - e1[2] * e2[1], ny = e1[2] * e2[0] - e1[0] * e2[2], nz = e1[0] * e2[1] - e1[1] * e2[0], ac = Math.hypot(nx, ny, nz);
        if (!(ac > 1e-7) || ac > aire * 12) continue; // ajustement dégénéré
        cartes.push({ P, uv: [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], n: [nx / ac, ny / ac, nz / ac], c: P[0].map((x, k) => (x + P[2][k]) / 2), aire: ac, cle: Math.pow(rnd(), 1 / Math.sqrt(ac)) }); }
    } else if (!O.sansbois) { let a = 0; const nor = p.attributes.NORMAL !== undefined ? acc(p.attributes.NORMAL) : null; for (const tris of C) { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (const t of tris) for (let q = 0; q < 3; q++) for (let k = 0; k < 3; k++) { const x = pos[idx[t + q] * 3 + k]; lo[k] = Math.min(lo[k], x); hi[k] = Math.max(hi[k], x); } const d = Math.hypot(hi[0] - lo[0], hi[1] - lo[1], hi[2] - lo[2]); a += d * tris.length; bois.push({ tris, idx, pos, uv, nor, d, mat }); }
      if (a > aireB) { aireB = a; matB = mat; } } } }
bois.sort((a, b) => b.d - a.d); cartes.sort((a, b) => b.cle - a.cle);

/* ---------- repère : pied au sol, tronc au centre ---------- */
let y0 = 1e9, cx = 0, cz = 0, nb = 0; const tous = (f) => { for (const b of bois.slice(0, 6)) for (const t of b.tris) for (let q = 0; q < 3; q++) f(b.pos, b.idx[t + q] * 3); if (!bois.length) for (const c of cartes) for (const p of c.P) f(p, 0); };
tous((p, i) => { y0 = Math.min(y0, p[i + 1]); }); tous((p, i) => { if (p[i + 1] < y0 + .12) { cx += p[i]; cz += p[i + 2]; nb++; } }); cx /= nb; cz /= nb;
let haut = 0, cc = [0, 0, 0], at = 0; for (const c of cartes) { for (const p of c.P) haut = Math.max(haut, p[1] - y0); for (let k = 0; k < 3; k++) cc[k] += c.c[k] * c.aire; at += c.aire; } if (at) cc = cc.map((x) => x / at); for (const b of bois.slice(0, 3)) for (const t of b.tris) haut = Math.max(haut, b.pos[b.idx[t] * 3 + 1] - y0);

/* ---------- niveaux de détail ---------- */
const NCARTES = L2(O.cartes), NBOIS = L2(O.bois), COUV = L2(O.couv), GROS = L2(O.gros), niveaux = [];
await MeshoptSimplifier.ready;
/* ---------- grappes : les feuilles voisines sont réunies sur une carte, peinte à partir des vraies feuilles ---------- */
const GRAPPES = O.mode ? O.mode === "grappes" : cartes.length > 4000, NGRAPPES = L2(O.grappes || "1800,420"), CROIX = L2(O.croix || "1,1"), ATLAS = { cols: +(O.cols || 4), rows: +(O.rangs || 4), asp: [] }; let atlasImg = null;
const propres = (A) => { // vecteurs propres d'une matrice 3×3 symétrique (Jacobi)
  const V = [[1, 0, 0], [0, 1, 0], [0, 0, 1]]; for (let it = 0; it < 24; it++) for (const [p, q] of [[0, 1], [0, 2], [1, 2]]) { if (Math.abs(A[p][q]) < 1e-14) continue; const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), sn = t * c;
      for (let k = 0; k < 3; k++) { const a = A[k][p], b = A[k][q]; A[k][p] = c * a - sn * b; A[k][q] = sn * a + c * b; } for (let k = 0; k < 3; k++) { const a = A[p][k], b = A[q][k]; A[p][k] = c * a - sn * b; A[q][k] = sn * a + c * b; } for (let k = 0; k < 3; k++) { const a = V[k][p], b = V[k][q]; V[k][p] = c * a - sn * b; V[k][q] = sn * a + c * b; } }
  return [0, 1, 2].map((i) => ({ l: A[i][i], v: [V[0][i], V[1][i], V[2][i]] })).sort((a, b) => b.l - a.l); };
const grappe = (L) => { const m = [0, 0, 0]; let n = 0, aire = 0; for (const c of L) { aire += c.aire; for (const p of c.P) { m[0] += p[0]; m[1] += p[1]; m[2] += p[2]; n++; } } m[0] /= n; m[1] /= n; m[2] /= n; const C = [[0, 0, 0], [0, 0, 0], [0, 0, 0]];
  for (const c of L) for (const p of c.P) for (let i = 0; i < 3; i++) for (let k = 0; k < 3; k++) C[i][k] += (p[i] - m[i]) * (p[k] - m[k]); const E = propres(C), e1 = E[0].v, e2 = E[1].v, e3 = [e1[1] * e2[2] - e1[2] * e2[1], e1[2] * e2[0] - e1[0] * e2[2], e1[0] * e2[1] - e1[1] * e2[0]];
  const g = { m, e1, e2, e3, L, aire, a0: 1e9, a1: -1e9, b0: 1e9, b1: -1e9, d0: 1e9, d1: -1e9 }; for (const c of L) for (const p of c.P) { const r = [p[0] - m[0], p[1] - m[1], p[2] - m[2]], a = r[0] * e1[0] + r[1] * e1[1] + r[2] * e1[2], b = r[0] * e2[0] + r[1] * e2[1] + r[2] * e2[2], d = r[0] * e3[0] + r[1] * e3[1] + r[2] * e3[2]; g.a0 = Math.min(g.a0, a); g.a1 = Math.max(g.a1, a); g.b0 = Math.min(g.b0, b); g.b1 = Math.max(g.b1, b); g.d0 = Math.min(g.d0, d); g.d1 = Math.max(g.d1, d); }
  return g.a1 - g.a0 > 1e-4 && g.b1 - g.b0 > 1e-4 ? g : null; };
const decoupe = (pas) => { const M = new Map(); for (const c of cartes) { const k = Math.floor(c.c[0] / pas + .31) + "," + Math.floor(c.c[1] / pas + .17) + "," + Math.floor(c.c[2] / pas + .73); let L = M.get(k); if (!L) M.set(k, L = []); L.push(c); } return [...M.values()]; };
const partage = (N) => { let lo = haut / 400, hi = haut; for (let i = 0; i < 26; i++) { const mid = Math.sqrt(lo * hi); if (decoupe(mid).length > N) lo = mid; else hi = mid; } return decoupe(hi).filter((L) => L.length >= +(O.mini || 2) || cartes.length < 3000).map(grappe).filter(Boolean); };
if (GRAPPES) { const t = matF.pbrMetallicRoughness.baseColorTexture, uri = dir + j.images[j.textures[t.index].source].uri, al = uri.replace("_diff_", "_alpha_"), K = ATLAS.cols * ATLAS.rows, C = 384, G0 = partage(NGRAPPES[0]).sort((a, b) => b.aire - a.aire), choix = [];
  const haut25 = G0.slice(0, Math.max(K, (G0.length * .3) | 0)); for (let i = 0; i < K; i++) choix.push(haut25.splice((rnd() * haut25.length) | 0, 1)[0] || G0[i % G0.length]);
  // densité de texels : la source est réduite pour correspondre à la cellule
  const dens = []; for (const c of choix[0].L) { const w = Math.hypot(c.P[1][0] - c.P[0][0], c.P[1][1] - c.P[0][1], c.P[1][2] - c.P[0][2]); if (w > 1e-5) dens.push((c.uv[1][0] - c.uv[0][0]) / w); } dens.sort((a, b) => a - b);
  const srcPxM = (dens[dens.length >> 1] || 1), SR = Math.max(96, Math.min(1024, Math.round(C / Math.max(choix[0].a1 - choix[0].a0, choix[0].b1 - choix[0].b0) / srcPxM * 1.3)));
  const col = await sharp(uri).removeAlpha().resize(SR, SR).raw().toBuffer(), alp = fs.existsSync(al) ? await sharp(al).resize(SR, SR).greyscale().raw().toBuffer() : (await sharp(uri).ensureAlpha().resize(SR, SR).extractChannel(3).raw().toBuffer());
  const W = C * ATLAS.cols, H = C * ATLAS.rows, out = new Float32Array(W * H * 4);
  choix.forEach((g, k) => { const ox = (k % ATLAS.cols) * C, oy = ((k / ATLAS.cols) | 0) * C, sx = C / (g.a1 - g.a0), sy = C / (g.b1 - g.b0); ATLAS.asp.push((g.a1 - g.a0) / (g.b1 - g.b0));
    const Q = g.L.map((c) => { const pts = c.P.map((p) => { const r = [p[0] - g.m[0], p[1] - g.m[1], p[2] - g.m[2]]; return [(r[0] * g.e1[0] + r[1] * g.e1[1] + r[2] * g.e1[2] - g.a0) * sx, (r[0] * g.e2[0] + r[1] * g.e2[1] + r[2] * g.e2[2] - g.b0) * sy, r[0] * g.e3[0] + r[1] * g.e3[1] + r[2] * g.e3[2]]; }); return { pts, uv: c.uv, d: (pts[0][2] + pts[2][2]) / 2 }; }).sort((a, b) => a.d - b.d);
    for (const c of Q) { const f = .7 + .3 * (c.d - g.d0) / (g.d1 - g.d0 + 1e-6); for (const [i0, i1, i2] of [[0, 1, 2], [0, 2, 3]]) { const A = c.pts[i0], B = c.pts[i1], D = c.pts[i2], ar = (B[0] - A[0]) * (D[1] - A[1]) - (B[1] - A[1]) * (D[0] - A[0]); if (Math.abs(ar) < 1e-6) continue;
        const x0 = Math.max(0, Math.floor(Math.min(A[0], B[0], D[0]))), x1 = Math.min(C - 1, Math.ceil(Math.max(A[0], B[0], D[0]))), yy0 = Math.max(0, Math.floor(Math.min(A[1], B[1], D[1]))), yy1 = Math.min(C - 1, Math.ceil(Math.max(A[1], B[1], D[1])));
        for (let y = yy0; y <= yy1; y++) for (let x = x0; x <= x1; x++) { const px = x + .5, py = y + .5, w1 = ((px - A[0]) * (D[1] - A[1]) - (py - A[1]) * (D[0] - A[0])) / ar, w2 = ((B[0] - A[0]) * (py - A[1]) - (B[1] - A[1]) * (px - A[0])) / ar, w0 = 1 - w1 - w2; if (w0 < 0 || w1 < 0 || w2 < 0) continue;
          const u = w0 * c.uv[i0][0] + w1 * c.uv[i1][0] + w2 * c.uv[i2][0], v = w0 * c.uv[i0][1] + w1 * c.uv[i1][1] + w2 * c.uv[i2][1], sxp = Math.min(SR - 1, Math.max(0, (u * SR) | 0)), syp = Math.min(SR - 1, Math.max(0, (v * SR) | 0)), si = syp * SR + sxp, a = alp[si] / 255; if (a < .02) continue;
          const o = ((oy + y) * W + ox + x) * 4; for (let q = 0; q < 3; q++) out[o + q] = out[o + q] * (1 - a) + col[si * 3 + q] * f * a; out[o + 3] = out[o + 3] + a * (1 - out[o + 3]); } } } });
  let m = [0, 0, 0], nb = 0; for (let i = 0; i < W * H; i++) if (out[i * 4 + 3] > .6) { m[0] += out[i * 4]; m[1] += out[i * 4 + 1]; m[2] += out[i * 4 + 2]; nb++; } m = m.map((x) => x / (nb || 1)); const o8 = Buffer.alloc(W * H * 4);
  for (let i = 0; i < W * H; i++) { const a = out[i * 4 + 3], w = Math.min(1, a / .45); for (let q = 0; q < 3; q++) o8[i * 4 + q] = out[i * 4 + q] * w + m[q] * (1 - w); o8[i * 4 + 3] = Math.min(255, a * 255 * +(O.alpha || 1.25)); }
  const TA = +(O.atlas || 1024); atlasImg = { mime: "image/webp", data: await sharp(o8, { raw: { width: W, height: H, channels: 4 } }).resize(TA, Math.round(TA * H / W)).webp({ quality: 82, alphaQuality: 90 }).toBuffer() }; }

for (let l = 0; l < NCARTES.length; l++) {
  // feuilles
  let F = null, s = 1;
  if (GRAPPES) { const fp = [], fn = [], fu = [], fi = [], G = partage(NGRAPPES[l]), cols = ATLAS.cols, rows = ATLAS.rows; s = G.length;
    const pose = (m, ax, ay, x0, x1, y0b, y1b, nrm, k) => { const q = fp.length / 3, d = [m[0] - cc[0], m[1] - cc[1], m[2] - cc[2]], dl = Math.hypot(...d) || 1, sg = nrm[0] * d[0] + nrm[1] * d[1] + nrm[2] * d[2] < 0 ? -1 : 1; let n = [nrm[0] * sg * .4 + d[0] / dl * .8, nrm[1] * sg * .4 + d[1] / dl * .8 + .3, nrm[2] * sg * .4 + d[2] / dl * .8]; const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl);
      const mir = rnd() < .5, col = k % cols, row = (k / cols) | 0, e = .004;
      for (const [fx, fy] of [[0, 0], [1, 0], [1, 1], [0, 1]]) { const a = x0 + (x1 - x0) * fx, b = y0b + (y1b - y0b) * fy; fp.push(m[0] + ax[0] * a + ay[0] * b - cx, m[1] + ax[1] * a + ay[1] * b - y0, m[2] + ax[2] * a + ay[2] * b - cz); fn.push(...n); fu.push((col + e + (1 - 2 * e) * (mir ? 1 - fx : fx)) / cols, (row + e + (1 - 2 * e) * fy) / rows); }
      const w = (ax[1] * ay[2] - ax[2] * ay[1]) * nrm[0] + (ax[2] * ay[0] - ax[0] * ay[2]) * nrm[1] + (ax[0] * ay[1] - ax[1] * ay[0]) * nrm[2];
      if (sg * w > 0) fi.push(q, q + 1, q + 2, q, q + 2, q + 3); else fi.push(q, q + 2, q + 1, q, q + 3, q + 2); };
    for (const c of G) { const asp = (c.a1 - c.a0) / (c.b1 - c.b0 + 1e-6); let k = 0, best = 1e9; ATLAS.asp.forEach((a, i) => { const d = Math.abs(Math.log(a / asp)) + rnd() * .5; if (d < best) { best = d; k = i; } });
      const ga = (c.a1 - c.a0) * .04, gb = (c.b1 - c.b0) * .04; pose(c.m, c.e1, c.e2, c.a0 - ga, c.a1 + ga, c.b0 - gb, c.b1 + gb, c.e3, k);
      if (CROIX[l]) { const ep = Math.max(c.d1 - c.d0, .5 * (c.b1 - c.b0)), dm = (c.d0 + c.d1) / 2; pose(c.m, c.e1, c.e3, c.a0 - ga, c.a1 + ga, dm - ep / 2, dm + ep / 2, c.e2, (rnd() * ATLAS.asp.length) | 0); } }
    F = { p: fp, n: fn, u: fu, i: fi }; }
  else { const K = cartes.slice(0, NCARTES[l]), ak = K.reduce((s, c) => s + c.aire, 0), fp = [], fn = [], fu = [], fi = []; s = K.length ? Math.max(1, Math.min(GROS[l], Math.sqrt(COUV[l] * at / ak))) : 1;
  K.forEach((c, q) => { const d = [c.c[0] - cc[0], c.c[1] - cc[1], c.c[2] - cc[2]], dl = Math.hypot(...d) || 1, sg = c.n[0] * d[0] + c.n[1] * d[1] + c.n[2] * d[2] < 0 ? -1 : 1; let n = [c.n[0] * sg * .45 + d[0] / dl * .8, c.n[1] * sg * .45 + d[1] / dl * .8 + .3, c.n[2] * sg * .45 + d[2] / dl * .8]; const nl = Math.hypot(...n) || 1; n = n.map((x) => x / nl);
    for (let k = 0; k < 4; k++) { fp.push(c.c[0] + (c.P[k][0] - c.c[0]) * s - cx, c.c[1] + (c.P[k][1] - c.c[1]) * s - y0, c.c[2] + (c.P[k][2] - c.c[2]) * s - cz); fn.push(...n); fu.push(c.uv[k][0], c.uv[k][1]); } if (sg > 0) fi.push(q * 4, q * 4 + 1, q * 4 + 2, q * 4, q * 4 + 2, q * 4 + 3); else fi.push(q * 4, q * 4 + 2, q * 4 + 1, q * 4, q * 4 + 3, q * 4 + 2); });
    if (K.length) F = { p: fp, n: fn, u: fu, i: fi }; }
  // bois : les plus grosses pièces d'abord, puis simplification
  let W = null; for (let b0 = NBOIS[l] * 7, essai = 0; essai < 6; essai++, b0 /= 2) { const bp = [], bn = [], bu = [], bi = []; let budget = b0;
  for (const b of bois) { if (budget <= 0 || (bp.length && b.d < haut * (l ? .16 : .035))) break; budget -= b.tris.length; const M = new Map(); for (const t of b.tris) for (let q = 0; q < 3; q++) { const i = b.idx[t + q]; let k = M.get(i); if (k === undefined) { k = bp.length / 3; M.set(i, k); bp.push(b.pos[i * 3] - cx, b.pos[i * 3 + 1] - y0, b.pos[i * 3 + 2] - cz); if (b.nor) bn.push(b.nor[i * 3], b.nor[i * 3 + 1], b.nor[i * 3 + 2]); else bn.push(0, 1, 0); bu.push(b.uv[i * 2], b.uv[i * 2 + 1]); } bi.push(k); } }
  W = null; if (bi.length) { const cible = Math.min(bi.length, NBOIS[l] * 3), [ni] = bi.length > cible ? MeshoptSimplifier.simplify(new Uint32Array(bi), new Float32Array(bp), 3, cible - cible % 3, (l ? .06 : .02) * +(O.err || 1), []) : [new Uint32Array(bi)];
    const M = new Map(), p2 = [], n2 = [], u2 = [], i2 = []; for (const i of ni) { let k = M.get(i); if (k === undefined) { k = p2.length / 3; M.set(i, k); p2.push(bp[i * 3], bp[i * 3 + 1], bp[i * 3 + 2]); n2.push(bn[i * 3], bn[i * 3 + 1], bn[i * 3 + 2]); u2.push(bu[i * 2], bu[i * 2 + 1]); } i2.push(k); } W = { p: p2, n: n2, u: u2, i: i2 }; }
    if (!W || W.i.length / 3 <= NBOIS[l] * 1.4) break; }
  niveaux.push({ F, W, s });
}

/* ---------- textures ---------- */
const TX = +O.tex, image = async (mat, alpha) => { const t = mat.pbrMetallicRoughness?.baseColorTexture; if (!t) return null; const uri = dir + j.images[j.textures[t.index].source].uri, al = uri.replace("_diff_", "_alpha_");
  if (!alpha || !fs.existsSync(al)) return { mime: "image/jpeg", data: await sharp(uri).resize(TX, TX).jpeg({ quality: 80 }).toBuffer() };
  const { data, info } = await sharp(uri).removeAlpha().raw().toBuffer({ resolveWithObject: true }), a = await sharp(al).resize(info.width, info.height).greyscale().raw().toBuffer(), n = info.width * info.height, o = Buffer.alloc(n * 4); let m = [0, 0, 0], k = 0;
  for (let i = 0; i < n; i++) if (a[i] > 160) { m[0] += data[i * 3]; m[1] += data[i * 3 + 1]; m[2] += data[i * 3 + 2]; k++; } m = m.map((x) => x / (k || 1));
  for (let i = 0; i < n; i++) { const w = Math.min(1, a[i] / 120); for (let q = 0; q < 3; q++) o[i * 4 + q] = data[i * 3 + q] * w + m[q] * (1 - w); o[i * 4 + 3] = a[i]; }
  return { mime: "image/webp", data: await sharp(o, { raw: { width: info.width, height: info.height, channels: 4 } }).resize(TX, TX).webp({ quality: 84, alphaQuality: 92 }).toBuffer(), moy: m }; };

/* ---------- écriture GLB ---------- */
const morceaux = [], vues = [], accs = []; let long = 0;
const vue = (buf, cible) => { const pad = (4 - buf.length % 4) % 4; vues.push({ buffer: 0, byteOffset: long, byteLength: buf.length, ...(cible ? { target: cible } : {}) }); morceaux.push(buf, Buffer.alloc(pad)); long += buf.length + pad; return vues.length - 1; };
const attr = (arr, n, T, ct, norm, extra = {}) => { const a = T.from(arr); accs.push({ bufferView: vue(Buffer.from(a.buffer, a.byteOffset, a.byteLength), n ? 34962 : 34963), componentType: ct, count: n ? arr.length / n : arr.length, type: n === 3 ? "VEC3" : n === 2 ? "VEC2" : "SCALAR", ...(norm ? { normalized: true } : {}), ...extra }); return accs.length - 1; };
const prim = (m, mat) => { let lo = [1e9, 1e9, 1e9], hi = [-1e9, -1e9, -1e9]; for (let i = 0; i < m.p.length; i++) { lo[i % 3] = Math.min(lo[i % 3], m.p[i]); hi[i % 3] = Math.max(hi[i % 3], m.p[i]); }
  // normales sur 8 bits (4 octets par sommet pour l'alignement)
  const n8 = new Int8Array(m.p.length / 3 * 4); for (let i = 0; i < m.p.length / 3; i++) { const l = Math.hypot(m.n[i * 3], m.n[i * 3 + 1], m.n[i * 3 + 2]) || 1; for (let k = 0; k < 3; k++) n8[i * 4 + k] = Math.round(m.n[i * 3 + k] / l * 127); }
  const vn = vue(Buffer.from(n8.buffer), 34962); vues[vn].byteStride = 4; accs.push({ bufferView: vn, componentType: 5120, normalized: true, count: m.p.length / 3, type: "VEC3" }); const an = accs.length - 1;
  return { attributes: { POSITION: attr(m.p, 3, Float32Array, 5126, false, { min: lo, max: hi }), NORMAL: an, TEXCOORD_0: attr(m.u, 2, Float32Array, 5126) }, indices: m.p.length / 3 > 65535 ? attr(m.i, 0, Uint32Array, 5125) : attr(m.i, 0, Uint16Array, 5123), material: mat }; };
const images = [], textures = [], materiaux = [];
const matiere = async (mat, nom, alpha) => { if (!mat) return -1; const im = alpha && atlasImg ? atlasImg : await image(mat, alpha); if (im) { images.push({ bufferView: vue(im.data), mimeType: im.mime }); textures.push({ source: images.length - 1 }); }
  materiaux.push({ name: nom, pbrMetallicRoughness: { ...(im ? { baseColorTexture: { index: textures.length - 1 } } : {}), metallicFactor: 0, roughnessFactor: alpha ? .7 : .95 }, ...(alpha ? { alphaMode: "MASK", alphaCutoff: .4, doubleSided: true } : {}) }); return materiaux.length - 1; };
const mF = await matiere(matF, "feuilles", true), mB = bois.length ? await matiere(matB, "bois", false) : -1, meshes = [], nodes = [];
niveaux.forEach((n, l) => { if (n.W) { meshes.push({ name: "bois" + l, primitives: [prim(n.W, mB)] }); nodes.push({ name: "bois" + l, mesh: meshes.length - 1 }); } if (n.F) { meshes.push({ name: "feuilles" + l, primitives: [prim(n.F, mF)] }); nodes.push({ name: "feuilles" + l, mesh: meshes.length - 1 }); } });
const doc = { asset: { version: "2.0", generator: "cap-tempete vegetal" }, extensionsUsed: ["KHR_mesh_quantization"], scene: 0, scenes: [{ nodes: nodes.map((_, i) => i) }], nodes, meshes, materials: materiaux, textures, images, samplers: [{ wrapS: 10497, wrapT: 10497 }], accessors: accs, bufferViews: vues, buffers: [{ byteLength: long }], extras: { hauteur: +haut.toFixed(3), source: id } };
for (const t of textures) t.sampler = 0; if (!images.length) { delete doc.textures; delete doc.images; }
let js = Buffer.from(JSON.stringify(doc)); js = Buffer.concat([js, Buffer.alloc((4 - js.length % 4) % 4, 32)]); const corps = Buffer.concat(morceaux), tete = Buffer.alloc(12); tete.writeUInt32LE(0x46546c67, 0); tete.writeUInt32LE(2, 4); tete.writeUInt32LE(28 + js.length + corps.length, 8);
const h1 = Buffer.alloc(8), h2 = Buffer.alloc(8); h1.writeUInt32LE(js.length, 0); h1.writeUInt32LE(0x4e4f534a, 4); h2.writeUInt32LE(corps.length, 0); h2.writeUInt32LE(0x004e4942, 4);
fs.writeFileSync(sortie, Buffer.concat([tete, h1, js, h2, corps]));
console.log(id, O.noeud, "haut", haut.toFixed(2), "cartes", cartes.length, "bois", bois.length, "| " + niveaux.map((n, l) => `N${l}: feuilles ${n.F ? n.F.i.length / 3 : 0} tri (${n.s.toFixed(2)}), bois ${n.W ? n.W.i.length / 3 : 0} tri`).join(" ; "), "|", Math.round(fs.statSync(sortie).size / 1024), "Ko");

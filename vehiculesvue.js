import { TEL } from "./leger.js";
// Véhicules à l'écran : carrosseries galbées construites par sections (aucun modèle importé), roues, intérieurs,
// peinture métallisée, vitres transparentes et cassables, phares, tôle froissée, fumée, trois niveaux de détail.
import * as T from "./lib/three.module.js";
import { Amas, monde, ATMOS } from "./materiau.js";
import { TYPES, etat } from "./vehicules.js";
import { STATIONS, GARAGES, height } from "./carte.js";

const TH = T; // dans les fonctions qui reçoivent la fiche d'un véhicule sous le nom T
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), PI = Math.PI;
const BLANC = 0xffffff, NOIR = 0x121316, CHROME = 0xd8dade, GOMME = 0x0e0e10;
/* Matières (attribut « mat ») : 0 peinture teintée, 1 plastique sombre, 2 chrome, 3 gomme, 4 phare, 5 feu arrière, 6 sellerie,
   7 feu de recul, 8 écran de bord, 9 vitre opaque (loin), 10 alliage de jante, 11 peinture neutre (non teintée). */
const geo = (A) => { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(A.p, 3)); g.setAttribute("normal", new T.Float32BufferAttribute(A.n, 3)); g.setAttribute("color", new T.BufferAttribute(Uint16Array.from(A.c, (v) => Math.min(65535, v * 65535)), 3, true)); g.setAttribute("mat", new T.BufferAttribute(Uint8Array.from(A.m), 1)); g.computeBoundingSphere(); return g; };
const M = (x, y, z, rx = 0, ry = 0, rz = 0, sx = 1, sy = sx, sz = sx) => new T.Matrix4().compose(new T.Vector3(x, y, z), new T.Quaternion().setFromEuler(new T.Euler(rx, ry, rz, "YXZ")), new T.Vector3(sx, sy, sz));
// Formes de base sans arête vive : galet (sphère rendue plus ou moins carrée), tube le long d'un tracé.
const GAL = {}, galet = (p = .5, n = 10, h = Math.max(6, n - 2)) => GAL[p + "/" + n + "/" + h] ||= (() => { const g = new T.SphereGeometry(1, n, h), a = g.attributes.position.array; for (let i = 0; i < a.length; i++) a[i] = Math.sign(a[i]) * Math.abs(a[i]) ** p; g.computeVertexNormals(); return g; })();
const tube = (pts, r, n = 6, seg = 0) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map((p) => new T.Vector3(...p))), seg || pts.length * 4, r, n, false);
const CYL = {}, cyl = (n = 14) => CYL[n] ||= new T.CylinderGeometry(1, 1, 1, n).rotateZ(PI / 2); // axe le long de x

/* ---------- Matériaux ---------- */
const SHADER = {
  vDecl: "attribute float mat;varying float vMat;varying vec3 vOp;varying float vDg;uniform vec4 uDeg;uniform vec3 uDim;",
  vPos: `vMat=mat;vOp=position;vDg=0.;if(uDeg.x+uDeg.y+uDeg.z+uDeg.w>.001){float za=-position.z-uDim.z,n1=sin(position.x*9.+position.y*13.)*sin(position.y*7.+position.z*11.);
float wf=smoothstep(.45,1.,za/uDim.x)*uDeg.x,wr=smoothstep(.45,1.,-za/uDim.x)*uDeg.y,ml=1.-smoothstep(.55,.95,abs(za)/uDim.x),wl=smoothstep(.4,1.,-position.x/uDim.y)*uDeg.z*ml,wd=smoothstep(.4,1.,position.x/uDim.y)*uDeg.w*ml;
transformed.z+=(wf*(.5+.4*n1)-wr*(.45+.4*n1))*uDim.x*.2;transformed.x+=(wl-wd)*(.1+.09*n1);transformed.y-=(wf+wr)*.05*(1.+n1)+(wl+wd)*.03*n1;vDg=clamp(wf+wr+wl+wd,0.,1.);}`,
  fDecl: "varying float vMat;varying vec3 vOp;varying float vDg;uniform vec3 uTeinte,uFeux;uniform float uEpave;",
  fColor: `float mt=floor(vMat+.5);if(mt<.5)diffuseColor.rgb*=uTeinte;
if(!gl_FrontFacing&&(mt<.5||mt>10.5))diffuseColor.rgb=vec3(.16,.155,.15);
if(vDg>.02){float n=texture2D(grain,vOp.xy*.31+vOp.z*.23).r,ray=smoothstep(.62,.74,n)*smoothstep(.1,.7,vDg);if(mt<.5||mt>10.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.3,.29,.28),ray*.85);diffuseColor.rgb*=1.-.3*vDg;}
if(uEpave>.01){float n=texture2D(grain,vOp.xz*.9+vOp.y*.5).g;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.035,.03,.028)+vec3(.09,.04,.015)*smoothstep(.55,.8,n),uEpave);}`,
  fRough: `if(mt<.5||mt>10.5){roughnessFactor=.26+.1*texture2D(detail,vOp.xz*17.+vOp.y*9.).r;metalnessFactor=.55;}
else if(mt<1.5){roughnessFactor=.72;metalnessFactor=0.;}else if(mt<2.5){roughnessFactor=.14;metalnessFactor=1.;}else if(mt<3.5){roughnessFactor=.92;metalnessFactor=0.;}
else if(mt<4.5){roughnessFactor=.1;metalnessFactor=.4;totalEmissiveRadiance+=vec3(1.,.93,.78)*uFeux.x*5.;}
else if(mt<5.5){roughnessFactor=.25;metalnessFactor=.1;totalEmissiveRadiance+=vec3(1.,.04,.02)*(.5*uFeux.x+3.2*uFeux.y);}
else if(mt<6.5){roughnessFactor=.94;metalnessFactor=0.;}else if(mt<7.5){roughnessFactor=.2;totalEmissiveRadiance+=vec3(1.)*uFeux.z*3.;}
else if(mt<8.5){roughnessFactor=.3;totalEmissiveRadiance+=diffuseColor.rgb*(.35+.9*uFeux.x)*(1.-uEpave);}
else if(mt<9.5){roughnessFactor=.06;metalnessFactor=.85;}else if(mt<10.5){roughnessFactor=.3;metalnessFactor=.9;}
if(vDg>.02){roughnessFactor=mix(roughnessFactor,.8,vDg*.7);}if(uEpave>.01){roughnessFactor=mix(roughnessFactor,.95,uEpave);metalnessFactor*=1.-.7*uEpave;}`,
  fNormal: "if(vDg>.02){float h=texture2D(grain,vOp.xy*.7+vOp.zx*.6).b;normal=bosse(normal,-vViewPosition,h,vDg*.5);}",
  // reflets du ciel et éclat du soleil sous le vernis
  fEnd: `{vec3 N=normalize(vWn);if(!gl_FrontFacing)N=-N;vec3 Vd=normalize(cameraPosition-vWp),R=reflect(-Vd,N);float fr=pow(1.-max(dot(N,Vd),0.),5.);
float k=(mt<.5||mt>10.5)?.07+.55*fr:mt<1.5?0.:mt<2.5?.75:(mt>3.5&&mt<4.5)?.3:mt>8.5&&mt<9.5?.2+.7*fr:mt>9.5&&mt<10.5?.4:0.;k*=(1.-uEpave)*(1.-.8*vDg);
vec3 c=R.y>0.?ciel(R):mix(aHor*.5,vec3(.06,.055,.05)+aHor*.1,smoothstep(0.,-.25,R.y));outgoingLight+=k*c*.85;
if(mt<.5||mt>10.5)outgoingLight+=aSolC*pow(max(dot(R,aSol),0.),420.)*2.2*aP.x*(1.-uEpave)*(1.-vDg);}`,
};
const U0 = () => ({ uTeinte: { value: new T.Color(1, 1, 1) }, uDeg: { value: new T.Vector4() }, uDim: { value: new T.Vector3(2, 1, 0) }, uFeux: { value: new T.Vector3() }, uEpave: { value: 0 } });
export function carrosserie() { const u = U0(), m = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .5, side: T.DoubleSide }), "carrosserie", { ...SHADER, uniforms: u }); m.u = u; return m; }
function vitrage() {
  const m = monde(new T.MeshStandardMaterial({ color: 0x9fb4b8, transparent: true, opacity: .4, roughness: .04, metalness: .9, side: T.DoubleSide, depthWrite: false, forceSinglePass: true }), "vitre-auto", {
    fEnd: "{vec3 N=normalize(vWn),Vd=normalize(cameraPosition-vWp);bool dehors=dot(N,Vd)>0.;if(!dehors)N=-N;vec3 R=reflect(-Vd,N);float fr=pow(1.-max(dot(N,Vd),0.),4.);vec3 c=R.y>0.?ciel(R):aHor*.4;if(dehors){outgoingLight=outgoingLight*.25+c*(.18+.75*fr)+aSolC*pow(max(dot(R,aSol),0.),300.)*2.*aP.x;diffuseColor.a=.26+.6*fr;}else{outgoingLight=outgoingLight*.2+c*.05;diffuseColor.a=.1;}}" });
  return m;
}

/* ---------- Coque par sections ----------
   Clés : [a, bas, ceinture, toit, demi-largeur, demi-largeur du toit, benne]. a va de l'arrière (négatif) à l'avant.
   Chaque section est un anneau : dessous, bas de caisse, flanc galbé, arête de ceinture, vitrage rentrant, toit bombé. */
function forme(F) {
  const K = F.cles, n = K.length, a0 = K[0][0], a1 = K[n - 1][0];
  const val = (a, f) => {
    let i = 0; while (i < n - 2 && a > K[i + 1][0]) i++; const A = K[i], B = K[i + 1], h = B[0] - A[0], t = clamp((a - A[0]) / h, 0, 1), v0 = A[f] ?? 0, v1 = B[f] ?? 0;
    const pe = (j) => { if (j <= 0 || j >= n - 1) return 0; const p = K[j - 1][f] ?? 0, q = K[j][f] ?? 0, r = K[j + 1][f] ?? 0; return (q - p) * (r - q) <= 0 ? 0 : (r - p) / (K[j + 1][0] - K[j - 1][0]); };
    const m0 = pe(i) * h, m1 = pe(i + 1) * h, t2 = t * t, t3 = t2 * t; return (2 * t3 - 3 * t2 + 1) * v0 + (t3 - 2 * t2 + t) * m0 + (-2 * t3 + 3 * t2) * v1 + (t3 - t2) * m1;
  };
  const station = (a) => {
    let yb = val(a, 1), yc = val(a, 2), yt = val(a, 3), w = val(a, 4), wt = val(a, 5); const benne = clamp(val(a, 6), 0, 1);
    const e = Math.min(a - a0, a1 - a), Re = F.rond ?? .26; if (e < Re) { const k = Math.sqrt(Math.max(0, 1 - (1 - e / Re) ** 2)); w *= .87 + .13 * k; wt *= .87 + .13 * k; yb += (1 - k) * .03; }
    let arche = 0, aile = 0; for (const aw of F.essieux) { const d = Math.abs(a - aw); if (d < F.Ra) arche = Math.max(arche, F.ry + Math.sqrt(F.Ra ** 2 - d * d)); aile = Math.max(aile, Math.exp(-((d / (F.Ra * 1.1)) ** 2))); }
    const yA = Math.max(yb, Math.min(arche, yc - .1)); w += (F.aile || 0) * aile;
    const G = yt - yc, g1 = clamp(G / .25, 0, 1), cr = (F.bombe ?? .03) * (1 - .4 * g1) + (g1 < 1 ? .02 * (1 - g1) : 0), wb = w - (F.rentre ?? .035);
    const P = [[0, yA], [wb * .72, yA], [wb * .95, yA + .025], [wb, yA + .09], [wb + (w - wb) * .7 + (F.flanc ?? .014), yA + (yc - yA) * .5], [w, yc - .07], [w - .012, yc - .014], [w - .055, yc + .012],
      [w - .055 + (wt - w + .055) * .5 + .012 * g1, yc + .012 + (G - .012) * .52], [wt, yt - .055 * g1 - .004], [wt * .82, yt + cr * (1 - .82 ** 2) - .012 * g1], [wt * .45, yt + cr * (1 - .45 ** 2)], [0, yt + cr]];
    if (benne > 0) { const yf = yb + (F.fond ?? .42), B = [[w - .1, yc + .012], [w - .12, yf + .03], [w * .6, yf], [w * .3, yf], [0, yf]]; for (let j = 0; j < 5; j++) { P[8 + j][0] += (B[j][0] - P[8 + j][0]) * benne; P[8 + j][1] += (B[j][1] - P[8 + j][1]) * benne; } }
    return { P, benne, w, yc, yt, yb: yA, wt };
  };
  return { a0, a1, station };
}
const SEL = [[0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12], [0, 1, 3, 4, 5, 7, 8, 9, 10, 12], [0, 3, 5, 7, 9, 12]];
function coque(F, lod, A, V) {
  const { a0, a1, station } = F.f ||= forme(F), S = [], nb = F.nb ?? [36, 22, 10][lod];
  for (let i = 0; i <= nb; i++) S.push(a0 + (a1 - a0) * (.5 - .5 * Math.cos(PI * i / nb)));
  for (let i = 0; i <= nb; i++) S.push(a0 + (a1 - a0) * i / nb);
  if (lod < 2) for (const aw of F.essieux) { const n = lod ? 4 : 7; for (let k = 0; k <= n; k++) S.push(aw + F.Ra * Math.cos(PI * k / n)); }
  for (const v of [...(F.pb || []), ...(F.lu || []), ...(F.lat || []).flatMap((l) => [l[0], l[1]]), ...(F.coupes || [])]) S.push(v);
  S.sort((a, b) => a - b); const as = []; const fixes = new Set([...(F.pb || []), ...(F.lu || []), ...(F.lat || []).flatMap((l) => [l[0], l[1]])]), gap = lod ? [.045, .07, .16][lod] : F.gap ?? .045;
  for (const a of S) { if (a < a0 - 1e-6 || a > a1 + 1e-6) continue; if (!as.length || a - as.at(-1) > gap) as.push(a); else if (fixes.has(a)) as[as.length - 1] = as.length > 1 ? a : as[0]; }
  if (a1 - as.at(-1) > 1e-4) as.push(a1); else as[as.length - 1] = a1;
  const sel = SEL[lod], Hn = sel.length, R = 2 * Hn - 2, n = as.length, X = new Float32Array(n * R), Y = new Float32Array(n * R), N = new Float32Array(n * R * 3), ben = [];
  for (let i = 0; i < n; i++) { const st = station(as[i]); ben.push(st.benne); for (let k = 0; k < R; k++) { const j = k < Hn ? sel[k] : sel[R - k]; X[i * R + k] = (k < Hn ? 1 : -1) * st.P[j][0]; Y[i * R + k] = st.P[j][1]; } }
  const pos = (i, k) => [X[i * R + (k % R)], Y[i * R + (k % R)], -as[i]], nrm = (p, q, r) => { const ux = q[0] - p[0], uy = q[1] - p[1], uz = q[2] - p[2], vx = r[0] - p[0], vy = r[1] - p[1], vz = r[2] - p[2]; return [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; };
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < R; k++) { const f = nrm(pos(i, k), pos(i + 1, k), pos(i + 1, k + 1)); for (const [ii, kk] of [[i, k], [i + 1, k], [i + 1, k + 1], [i, k + 1]]) { const o = (ii * R + (kk % R)) * 3; N[o] += f[0]; N[o + 1] += f[1]; N[o + 2] += f[2]; } }
  // bouts fermés : les anneaux d'extrémité reçoivent aussi la normale du bouchon, d'où un nez arrondi
  for (const [i, s] of [[0, 1], [n - 1, -1]]) for (let k = 0; k < R; k++) { const o = (i * R + k) * 3, l = Math.hypot(N[o], N[o + 1], N[o + 2]) || 1; N[o + 2] += s * l * .9; }
  const sortie = (B, p, nn, col, mat) => { const l = Math.hypot(nn[0], nn[1], nn[2]) || 1; B.p.push(p[0], p[1], p[2]); B.n.push(nn[0] / l, nn[1] / l, nn[2] / l); B.c.push(col.r, col.g, col.b); B.m.push(mat); };
  const nv = (i, k) => { const o = (i * R + (k % R)) * 3; return [N[o], N[o + 1], N[o + 2]]; }, C = {}, coul = (h) => C[h] ||= new T.Color(h);
  const dans = (s, a) => s && a > s[0] && a < s[1];
  for (let i = 0; i < n - 1; i++) for (let k = 0; k < R; k++) {
    const droit = k < Hn - 1, jlo = droit ? sel[k] : sel[R - k - 1], am = (as[i] + as[i + 1]) / 2, bn = (ben[i] + ben[i + 1]) / 2; let B = A, mat = F.neutre ? 11 : 0, col = F.neutre || BLANC;
    if (jlo < 3 || (F.bardage && jlo < 4)) { mat = 1; col = NOIR; }
    else if (bn > .5 && jlo >= 8) { mat = 1; col = 0x1b1c1f; }
    else {
      let v = -1; if (jlo >= 7 && jlo < 9) { for (const [u0, u1, id] of F.lat || []) if (am > u0 && am < u1) v = id + (droit ? 1 : 0); } else if (jlo >= (lod === 2 ? 9 : 10)) v = dans(F.pb, am) ? 0 : dans(F.lu, am) ? 1 : -1;
      if (v >= 0) { if (V) B = V[v] ||= new Amas(); else { mat = 9; col = 0x0b0f13; } }
    }
    const c = coul(col), q = [[i, k], [i + 1, k], [i + 1, k + 1], [i, k], [i + 1, k + 1], [i, k + 1]]; for (const [ii, kk] of q) sortie(B, pos(ii, kk), nv(ii, kk), c, mat);
  }
  for (const [i, s] of [[0, 1], [n - 1, -1]]) { let cy = 0; for (let k = 0; k < R; k++) cy += Y[i * R + k] / R; const ce = [0, cy, -as[i] + s * .02], c = coul(F.neutre || BLANC), mt = F.neutre ? 11 : 0;
    for (let k = 0; k < R; k++) { const p = pos(i, k), q = pos(i, k + 1), tri = s > 0 ? [p, q, ce] : [q, p, ce], nn = s > 0 ? [nv(i, k), nv(i, k + 1), [0, 0, 1]] : [nv(i, k + 1), nv(i, k), [0, 0, -1]]; for (let u = 0; u < 3; u++) sortie(A, tri[u], nn[u], c, mt); } }
  // joints de portes : fine rainure sombre du bas de caisse à la ceinture
  if (lod === 0) for (const a of F.portes || []) { const P0 = station(a - .007).P, P1 = station(a + .007).P, c = coul(0x08090a); for (const s of [1, -1]) for (let j = 3; j < 7; j++) { const e = .004, v = (P, jj, da) => [s * (P[jj][0] + e), P[jj][1], -(a + da)], q = s > 0 ? [v(P0, j, -.007), v(P1, j, .007), v(P1, j + 1, .007), v(P0, j, -.007), v(P1, j + 1, .007), v(P0, j + 1, -.007)] : [v(P0, j, -.007), v(P1, j + 1, .007), v(P1, j, .007), v(P0, j, -.007), v(P0, j + 1, -.007), v(P1, j + 1, .007)]; for (const p of q) sortie(A, p, [s, .1, 0], c, 1); } }
}

/* ---------- Roues ---------- */
// Axe le long de x, face visible vers +x. détail 0 : pneu à pavés, jante à bâtons, disque et étrier ; 1 : simplifiée.
function roue(R, W, style, simple) {
  const A = new Amas(), na = simple ? 12 : 20, prof = style === "tt" ? .032 : style === "camion" ? .022 : .013, bord = style === "tt" || style === "camion" ? .7 : .64;
  const Pf = [[-.5, bord, 0], [-.52, .84, 0], [-.5, .95, 0], [-.4, 1, 1], [-.2, 1, 1], [0, 1, 2], [.2, 1, 1], [.4, 1, 1], [.5, .95, 0], [.52, .84, 0], [.5, bord, 0]].filter((_, i) => simple ? i % 2 === 0 || i === 3 || i === 7 : i !== 1 && i !== 9);
  const rr = (i, j) => { const [, r, tr] = Pf[j]; if (simple || !tr) return R * r; const pave = style === "tt" ? (i + (j > 5 ? 1 : 0)) % 2 === 0 : (i + j) % 3 === 0; return R * r - (tr === 2 ? prof * (style === "tt" ? 0 : 1) : pave ? prof : 0); };
  const pt = (i, j) => { const a = i / na * 2 * PI, r = rr(((i % na) + na) % na, j); return [Pf[j][0] * W, Math.cos(a) * r, Math.sin(a) * r]; }, c = new T.Color(GOMME);
  for (let i = 0; i < na; i++) for (let j = 0; j < Pf.length - 1; j++) {
    // chaque pavé garde sa hauteur sur toute sa face : flancs de rainure nets
    const q = simple ? [pt(i, j), pt(i + 1, j), pt(i + 1, j + 1), pt(i, j + 1)] : (() => { const a0 = i / na * 2 * PI, a1 = (i + 1) / na * 2 * PI, r0 = rr(i, j), r1 = rr(i, j + 1), f = (a, r, jj) => [Pf[jj][0] * W, Math.cos(a) * r, Math.sin(a) * r]; return [f(a0, r0, j), f(a1, r0, j), f(a1, r1, j + 1), f(a0, r1, j + 1)]; })();
    const u = [q[1][0] - q[0][0], q[1][1] - q[0][1], q[1][2] - q[0][2]], v = [q[3][0] - q[0][0], q[3][1] - q[0][1], q[3][2] - q[0][2]]; let nn = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; const l = Math.hypot(...nn) || 1; nn = nn.map((x) => x / l);
    const mid = [(q[0][1] + q[2][1]) / 2, (q[0][2] + q[2][2]) / 2], dehors = nn[1] * mid[0] + nn[2] * mid[1] + nn[0] * (q[0][0] + q[2][0]) * .5 > 0, o = dehors ? [0, 1, 2, 0, 2, 3] : [0, 2, 1, 0, 3, 2]; if (!dehors) nn = nn.map((x) => -x);
    for (const k of o) { A.p.push(...q[k]); A.n.push(...nn); A.c.push(c.r, c.g, c.b); A.m.push(3); }
  }
  const jante = style === "sport" ? 0x26272b : style === "tt" || style === "camion" ? 0x9a9ea3 : 0xc9ccd0, rb = R * bord;
  if (simple) { A.add(cyl(10), jante, M(W * .3, 0, 0, 0, 0, 0, W * .12, rb, rb), 10); return geo(A); }
  // jante : voile creusé, rebord, bâtons, moyeu ; derrière, disque de frein et étrier
  A.add(new T.LatheGeometry([[rb * 1.0, W * .5], [rb * .97, W * .44], [rb * .9, W * .4], [rb * .86, W * .1], [rb * .84, -W * .45]].map(([r, x]) => new T.Vector2(r, x)), 16).rotateZ(-PI / 2), jante, null, 10);
  if (style === "tt" || style === "camion") { A.add(new T.LatheGeometry([[rb * .88, W * .16], [rb * .6, W * .3], [rb * .34, W * .38], [0, W * .4]].map(([r, x]) => new T.Vector2(r, x)), 16).rotateZ(-PI / 2), jante, null, 10); for (let i = 0; i < 6; i++) { const a = i / 6 * 2 * PI; A.add(galet(.7, 6, 3), 0x0c0c0e, M(W * .31, Math.cos(a) * rb * .64, Math.sin(a) * rb * .64, 0, 0, 0, .02, rb * .12, rb * .12), 1); } for (let i = 0; i < (style === "camion" ? 8 : 5); i++) { const a = i / (style === "camion" ? 8 : 5) * 2 * PI; A.add(galet(.6, 4, 3), CHROME, M(W * .4, Math.cos(a) * rb * .22, Math.sin(a) * rb * .22, 0, 0, 0, .025, .022, .022), 2); } }
  else { const nbt = style === "sport" ? 8 : 5; for (let i = 0; i < nbt; i++) { const a = i / nbt * 2 * PI + (style === "sport" && i % 2 ? .2 : 0); A.add(galet(.55, 6, 4), jante, M(W * .3 - .01, Math.cos(a) * rb * .5, Math.sin(a) * rb * .5, a, 0, 0, W * .1, rb * .46, style === "sport" ? rb * .06 : rb * .13), 10); }
    A.add(cyl(12), 0x55585c, M(W * .05, 0, 0, 0, 0, 0, .025, rb * .78, rb * .78), 2); A.add(galet(.6, 6, 4), style === "sport" ? 0xb01818 : 0x3a3c40, M(W * .08, rb * .55, -rb * .3, .5, 0, 0, .05, rb * .2, rb * .32), 1); }
  A.add(galet(.6, 8, 4), jante, M(W * .34, 0, 0, 0, 0, 0, W * .12, rb * .2, rb * .2), 10); A.add(galet(.5, 6, 3), CHROME, M(W * .44, 0, 0, 0, 0, 0, .02, rb * .09, rb * .09), 2);
  return geo(A);
}

/* ---------- Fiches de forme ---------- */
const U = (T, k) => k.map(([u, ...r]) => [u * T.L / 2 + T.dec, ...r]), ua = (T, u) => u * T.L / 2 + T.dec;
const base = (T, o) => { const F = { essieux: [T.emp / 2 + T.dec, -T.emp / 2 + T.dec], Ra: T.rayon * 1.2, ry: T.rayon - .02, style: "route", largeur: .23, assise: .42, ...o }; F.cles = o.abs ? o.cles : U(T, o.cles); for (const k of ["pb", "lu", "portes", "coupes"]) if (F[k] && !o.abs) F[k] = F[k].map((u) => ua(T, u)); if (F.lat && !o.abs) F.lat = F.lat.map(([a, b, id]) => [ua(T, a), ua(T, b), id]); return F; };
const FORMES = {
  sportive: (T) => base(T, { cles: [[-1, .34, .78, .8, .8, .6], [-.9, .22, .87, .9, .91, .66], [-.6, .14, .89, .95, .92, .62], [-.3, .13, .87, 1.19, .92, .58], [.0, .13, .84, 1.21, .91, .58], [.3, .13, .81, .85, .92, .7], [.62, .13, .75, .78, .92, .72], [.9, .18, .64, .66, .88, .68], [1, .27, .55, .57, .78, .6]],
    pb: [.02, .29], lu: [-.6, -.31], lat: [[-.29, .01, 2]], portes: [-.28, .24], style: "sport", largeur: .26, assise: .36, aile: .012, phare: [.2, .7, .66, .16, .05, .12], feu: [.74, .8, .2, .045], retro: [.24, .93], echap: [[-.3, .2], [.3, .2]], aileron: .9 }),
  supercar: (T) => base(T, { cles: [[-1, .3, .78, .8, .86, .66], [-.9, .2, .87, .89, .97, .7], [-.5, .11, .9, .95, .98, .66], [-.2, .1, .86, 1.07, .98, .58], [.06, .1, .78, 1.1, .97, .56], [.44, .1, .68, .72, .97, .66], [.76, .12, .58, .6, .95, .66], [.93, .16, .49, .51, .9, .62], [1, .24, .43, .45, .78, .52]],
    pb: [.08, .43], lu: [-.5, -.21], lat: [[-.19, .07, 2]], portes: [-.18, .34], style: "sport", largeur: .3, assise: .3, aile: .02, phare: [.3, .74, .55, .2, .04, .1], feu: [.76, .82, .26, .03], retro: [.34, .82], echap: [[-.12, .3], [.12, .3]], prises: true, aileron: 1.02 }),
  berline: (T) => base(T, { cles: [[-1, .36, .86, .88, .76, .6], [-.9, .24, .94, .97, .88, .64], [-.63, .16, .96, .99, .9, .62], [-.42, .15, .95, 1.36, .9, .6], [-.05, .15, .93, 1.42, .9, .6], [.2, .15, .92, 1.38, .9, .6], [.46, .15, .9, .94, .9, .68], [.76, .16, .86, .89, .89, .68], [.93, .22, .74, .76, .86, .64], [1, .3, .66, .68, .74, .56]],
    pb: [.22, .45], lu: [-.62, -.44], lat: [[-.03, .2, 2], [-.4, -.09, 4]], portes: [-.41, -.06, .44], assise: .44, phare: [.14, .7, .76, .15, .06, .1], feu: [.86, .76, .16, .06], retro: [.42, 1.0], echap: [[-.5, .24]], calandre: [.6, .5, .1, 4], poignees: [.12, -.2] }),
  suv: (T) => base(T, { cles: [[-1, .44, 1.0, 1.06, .84, .66], [-.87, .28, 1.04, 1.66, .94, .67], [-.6, .23, 1.05, 1.7, .96, .68], [0, .22, 1.03, 1.7, .96, .68], [.22, .22, 1.02, 1.66, .96, .68], [.45, .22, 1.0, 1.05, .96, .74], [.78, .24, .98, 1.01, .95, .74], [.94, .3, .86, .88, .9, .7], [1, .4, .76, .78, .78, .6]],
    pb: [.23, .44], lu: [-.99, -.88], lat: [[-.01, .21, 2], [-.42, -.07, 4], [-.82, -.47, 4]], portes: [-.44, -.04, .45], style: "route", largeur: .27, assise: .62, bardage: true, aile: .03, phare: [.12, .72, .9, .17, .07, .1], feu: [.98, .8, .1, .16], retro: [.42, 1.12], echap: [[.5, .3]], calandre: [.7, .56, .16, 5], poignees: [.1, -.25], galerie: true }),
  pickup: (T) => base(T, { cles: [[-1, .5, 1.1, 1.12, .86, .8, 0], [-.955, .4, 1.14, 1.16, .95, .85, 0], [-.93, .34, 1.14, 1.16, .97, .85, 1], [-.22, .3, 1.14, 1.16, .97, .85, 1], [-.2, .3, 1.14, 1.2, .97, .8, 0], [-.11, .28, 1.14, 1.74, .97, .7, 0], [.1, .27, 1.12, 1.8, .97, .7, 0], [.3, .27, 1.1, 1.76, .97, .7, 0], [.48, .27, 1.08, 1.13, .97, .78, 0], [.8, .28, 1.06, 1.1, .96, .78, 0], [.95, .34, .94, .96, .92, .74, 0], [1, .44, .84, .86, .8, .64, 0]],
    pb: [.31, .47], lu: [-.19, -.12], lat: [[-.09, .29, 2]], portes: [-.1, .47, -.21], style: "tt", largeur: .28, assise: .7, bardage: true, aile: .04, fond: .46, phare: [.12, .74, .98, .15, .09, .1], feu: [1.02, .86, .07, .2], retro: [.46, 1.2], echap: [[.6, .36]], calandre: [.76, .58, .2, 3], poignees: [.2], coupes: [-.94, -.21] }),
  toutterrain: (T) => base(T, { cles: [[-1, .62, 1.1, 1.16, .84, .76], [-.94, .44, 1.12, 1.78, .89, .8], [-.5, .37, 1.12, 1.82, .9, .8], [.1, .37, 1.12, 1.82, .9, .8], [.2, .37, 1.12, 1.78, .9, .78], [.3, .37, 1.12, 1.16, .88, .74], [.8, .38, 1.1, 1.14, .84, .7], [.96, .44, 1.02, 1.05, .8, .66], [1, .54, .94, .96, .74, .6]],
    pb: [.21, .29], lu: [-.995, -.945], lat: [[.0, .19, 2], [-.45, -.04, 4], [-.9, -.5, 4]], portes: [-.47, -.02, .3], style: "tt", largeur: .3, assise: .72, bardage: true, aile: .07, bombe: .015, phare: [.1, .62, .98, .1, .1, .1], feu: [.98, .78, .06, .12], retro: [.28, 1.2], echap: [[-.5, .42]], calandre: [.84, .4, .16, 6], poignees: [.1, -.25], secours: true, arceau: true, rond: .22, nb: 30, gap: .068 }),
  camionnette: (T) => base(T, { cles: [[-1, .42, 1.1, 2.16, .9, .84], [-.95, .26, 1.1, 2.26, .98, .9], [.3, .2, 1.1, 2.28, 1.0, .9], [.55, .2, 1.1, 2.18, 1.0, .86], [.74, .2, 1.08, 1.2, 1.0, .8], [.92, .24, .98, 1.0, .96, .78], [1, .34, .86, .88, .84, .66]],
    pb: [.56, .73], lat: [[.33, .54, 2]], portes: [.31, -.2, .56, -.93], largeur: .25, assise: .7, phare: [.1, .76, .96, .13, .1, .1], feu: [1.3, .9, .06, .26], retro: [.6, 1.28], echap: [[-.6, .3]], calandre: [.62, .6, .14, 3], poignees: [.42, -.1], rond: .3 }),
};
// Détails posés sur la coque : optiques, calandre, rétroviseurs, poignées, lèvres d'ailes, échappements, essuie-glaces.
function details(F, T, A, lod) {
  const { a0, a1, station } = F.f, av = station(a1 - .12), ar = station(a0 + .1);
  if (F.phare) { const [da, kb, y, sb, sy, sa] = F.phare; for (const s of [-1, 1]) { const sh = station(a1 - da), yy = Math.min(y, sh.yc - sy * .6); A.add(galet(.7, lod ? 6 : 10), 0xfff6e0, M(s * Math.min(kb * av.w, sh.w - sb * .9), yy, -(a1 - da - sa * .25), 0, s * -.42, 0, sb, sy, sa), 4); if (!lod) A.add(galet(.8, 8), 0x0c0d0f, M(s * Math.min(kb * av.w, sh.w - sb * .9), yy - sy * .15, -(a1 - da - sa * .1), 0, s * -.42, 0, sb * 1.1, sy * 1.2, sa * .9), 1); } }
  if (F.feu) { const [y, kb, sb, sy] = F.feu; for (const s of [-1, 1]) { const sr = station(a0 + .05), x = Math.min(kb * ar.w, sr.w - sb * 1.25 - .02); A.add(galet(.75, lod ? 6 : 8), 0xff2a1e, M(s * x, y, -(a0 + .05), 0, s * .32, 0, sb, sy, .075), 5); if (!lod) A.add(galet(.7, 6), 0xf4f4f0, M(s * (x - sb * .75), y - sy * .1, -(a0 + .03), 0, 0, 0, sb * .28, sy * .55, .06), 7); } if (!lod) A.add(galet(.8, 6), 0xe9e9e4, M(0, Math.max(ar.yb + .22, y - .2 - F.feu[3]), -(a0 + .012), 0, 0, 0, .24, .055, .02), 11); }
  if (lod > 1) return;
  if (F.calandre) { const [y, kw, h, nb] = F.calandre; A.add(galet(.7, 8), 0x0a0b0c, M(0, y, -(a1 - .05), 0, 0, 0, kw * av.w, h, .09), 1); if (!lod) for (let i = 0; i < nb; i++) A.add(galet(.8, 6), CHROME, M(0, y - h * .7 + h * 1.4 * (i + .5) / nb, -(a1 - .0), 0, 0, 0, kw * av.w * .94, .012, .05), 2); }
  if (F.retro) { const [u, y] = F.retro, a = ua(T, u), w = station(a).w; for (const s of [-1, 1]) { A.add(galet(.55, 8), F.bardage ? NOIR : BLANC, M(s * (w + .1), y, -a, 0, s * .2, 0, .1, .065, .05), F.bardage ? 1 : 0); A.add(galet(.6, 6), NOIR, M(s * (w + .01), y - .04, -a - .01, 0, 0, 0, .08, .02, .035), 1); if (!lod) A.add(galet(.9, 6), 0x8fa2ad, M(s * (w + .1), y, -a + .045, 0, s * .2, 0, .085, .052, .008), 2); } }
  for (const aw of F.essieux) for (const s of [-1, 1]) { const st = station(aw); A.add(new TH.TorusGeometry(F.Ra + .012, F.bardage ? .04 : .02, 6, lod ? 8 : 16, PI), F.bardage ? NOIR : BLANC, M(s * (st.w - (F.rentre ?? .035) + (F.bardage ? .02 : -.004)), F.ry, -aw, 0, PI / 2, 0, 1, 1, F.bardage ? 1.6 : .8), F.bardage ? 1 : 0); }
  if (lod) return;
  for (const u of F.poignees || []) { const a = ua(T, u), st = station(a); for (const s of [-1, 1]) A.add(galet(.6, 6), F.bardage ? NOIR : CHROME, M(s * (st.w + .006), st.yc - .13, -a, 0, 0, 0, .014, .016, .085), F.bardage ? 1 : 2); }
  for (const [kb] of F.echap || []) A.add(cyl(10).clone().rotateY(PI / 2), CHROME, M(kb * ar.w, ar.yb + .13, -(a0 + .1), 0, 0, 0, .16, .042, .042), 2);
  if (F.pb) for (const s of [-1, 1]) { const a = F.pb[1] - .02, st = station(a); const x0 = s < 0 ? -st.wt * .7 : .04; A.add(tube([[x0, st.yt + .03, -a - .02], [x0 + st.wt * .62, st.yt + .045, -a + .015]], .008, 4, 2), 0x08080a, null, 1); }
  // bouclier bas, anti-brouillards
  A.add(galet(.75, 8), NOIR, M(0, av.yb + .1, -(a1 - .08), 0, 0, 0, av.w * .8, .07, .1), 1); A.add(galet(.75, 8), NOIR, M(0, ar.yb + .1, -(a0 + .08), 0, 0, 0, ar.w * .8, .07, .1), 1);
  if (F.aileron) { const st = station(a0 + .16), y = F.aileron; A.add(galet(.6, 8), BLANC, M(0, y, -(a0 + .16), .08, 0, 0, st.w * .92, .016, .12), 0); for (const s of [-1, 1]) A.add(galet(.7, 6), NOIR, M(s * st.w * .62, (y + st.yt) / 2, -(a0 + .18), 0, 0, 0, .014, (y - st.yt) / 2 + .01, .06), 1); }
  if (F.prises) for (const s of [-1, 1]) { const a = ua(T, -.36), st = station(a); A.add(galet(.6, 8), 0x050506, M(s * (st.w - .01), st.yc - .26, -a, 0, 0, s * .1, .05, .13, .3), 1); }
  if (F.galerie) for (const s of [-1, 1]) { const st = station(ua(T, -.3)); A.add(tube([[s * st.wt * .9, st.yt + .02, -ua(T, .12)], [s * st.wt * .9, st.yt + .075, -ua(T, .05)], [s * st.wt * .9, st.yt + .075, -ua(T, -.62)], [s * st.wt * .9, st.yt + .02, -ua(T, -.7)]], .017, 5, 10), 0xb8bcc0, null, 2); }
  if (F.secours) { const a = a0 - .13, y = 1.12; A.add(roue(T.rayon, .28, "tt", true).rotateY(PI / 2), GOMME, M(0, y, -a), 3); A.add(galet(.6, 8), NOIR, M(0, y, -a - .16, 0, 0, 0, .12, .12, .03), 1); }
  if (F.arceau) { A.add(tube([[-.62, .9, -(a1 - .02)], [-.62, 1.12, -(a1 + .12)], [.62, 1.12, -(a1 + .12)], [.62, .9, -(a1 - .02)]], .028, 6, 14), 0x0c0c0e, null, 1); A.add(galet(.7, 8), 0x18191c, M(0, .62, -(a1 + .06), 0, 0, 0, .82, .1, .09), 1); for (const s of [-1, 1]) A.add(galet(.5, 8), 0xfff6e0, M(s * .3, 1.2, -(a1 + .1), 0, 0, 0, .09, .09, .05), 4); }
}
// Habitacle : plancher, sièges galbés avec appuie-tête, planche de bord, combiné, console, levier.
function interieur(F, T, A, V) {
  const { station } = F.f, cuir = F.sellerie || 0x4a4038, as = F.assise;
  const sa = T.sieges[0][0], aV = sa + .42, a0 = Math.min(...T.sieges.map((s) => s[0])) - .7, a1 = Math.max(aV + .14, Math.min(sa + .8, F.pb ? F.pb[1] - .1 : sa + .8)), mid = station((a0 + a1) / 2);
  A.add(galet(.85, 6), 0x17171a, M(0, mid.yb + .1, -(a0 + a1) / 2, 0, 0, 0, mid.w * .92, .04, (a1 - a0) / 2), 6);
  T.sieges.forEach(([a, b], i) => { if (T.cat === "Pick-up" && i > 1) return; const k = T.cat === "Camionnette" && i === 2 ? 1.6 : 1;
    A.add(galet(.6, 10), cuir, M(b, as, -a, -.08, 0, 0, .24 * k, .07, .25), 6); A.add(galet(.6, 10), cuir, M(b, as + .34, -(a - .26), .16, 0, 0, .23 * k, .3, .065), 6); A.add(galet(.55, 8), cuir, M(b, as + .72, -(a - .31), .1, 0, 0, .11, .085, .05), 6);
    for (const s of [-1, 1]) A.add(galet(.6, 6), cuir, M(b + s * .22 * k, as + .03, -a, -.08, 0, 0, .045, .075, .23), 6); });
  const ab = a1 - .02, st = station(ab), yb = st.yc - .02, sb = T.sieges[0][1];
  A.add(galet(.6, 12), 0x3a3b40, M(0, yb - .08, -ab, 0, 0, 0, st.w * .93, .13, .2), 6); A.add(galet(.6, 8), 0x101013, M(sb, yb + .04, -(ab - .1), -.3, 0, 0, .19, .07, .09), 1);
  A.add(galet(.9, 6), 0x4fd3ff, M(sb, yb + .05, -(ab - .185), -.3, 0, 0, .1, .028, .004), 8); A.add(galet(.9, 6), 0x7fe0c0, M(0, yb - .03, -(ab - .2), -.2, 0, 0, .085, .05, .004), 8);
  if (T.sieges.length > 1 && T.sieges[1][1] > .2) { A.add(galet(.65, 8), 0x141417, M(0, as + .02, -(T.sieges[0][0] + .12), 0, 0, 0, .09, .11, .42), 6); A.add(tube([[0, as + .1, -(T.sieges[0][0] + .28)], [0, as + .24, -(T.sieges[0][0] + .3)]], .012, 5, 3), CHROME, null, 2); A.add(galet(.5, 6), NOIR, M(0, as + .26, -(T.sieges[0][0] + .3), 0, 0, 0, .028), 1); }
  // volant : pièce à part, il tourne
  const W = new Amas(), ry = .17; W.add(new TH.TorusGeometry(ry, .017, 6, 20), 0x2a2a2e, null, 6); for (const a of [0, 2.1, -2.1]) W.add(galet(.6, 6), 0x3a3b40, M(Math.sin(a) * ry * .5, -Math.cos(a) * ry * .5, 0, 0, 0, a, .022, ry * .5, .012), 1); W.add(galet(.55, 8), 0x1a1a1e, M(0, 0, 0, 0, 0, 0, .055, .05, .02), 1);
  V.volant = { g: geo(W), p: [sb, yb - .02, -aV], rx: -.38 };
  A.add(tube([[sb, yb - .03, -(aV + .02)], [sb, yb - .1, -(ab - .08)]], .02, 5, 2), 0x151518, null, 1);
}
// Voiture, camionnette, pick-up, tout-terrain : coque + détails + intérieur.
function auto(T, type, lod) {
  const F = FORMES[type](T), A = new Amas(), V = lod ? null : [], X = {}; coque(F, lod, A, V); details(F, T, A, lod); if (!lod) interieur(F, T, A, X);
  if (lod < 2) for (const aw of F.essieux) A.add(galet(.8, 6), 0x0a0a0c, M(0, T.rayon, -aw, 0, 0, 0, T.voie / 2 - .16, .07, .07), 1);
  return { corps: geo(A), vitres: V ? Array.from({ length: 6 }, (_, i) => V[i] ? geo(V[i]) : null) : null, F, volant: X.volant };
}
// Camion : cabine avancée, châssis, réservoirs, caisse nervurée, double essieu arrière (affichage).
function camion(T, lod) {
  const D = T.dec, av = T.L / 2 + D, ar = -T.L / 2 + D, eA = T.emp / 2 + D, eR = -T.emp / 2 + D;
  const Fc = base(T, { abs: true, cles: [[av - 1.95, .95, 1.9, 2.84, 1.12, 1.06], [av - 1.85, .82, 1.92, 2.98, 1.21, 1.12], [av - .8, .78, 1.86, 3.0, 1.22, 1.1], [av - .5, .78, 1.84, 2.9, 1.22, 1.1], [av - .14, .78, 1.72, 1.8, 1.22, 1.12], [av - .05, .82, 1.5, 1.56, 1.2, 1.1], [av, .92, 1.3, 1.34, 1.1, 1.0]],
    pb: [av - .49, av - .15], lat: [[av - 1.2, av - .52, 2]], portes: [av - 1.3, av - .5], essieux: [eA], Ra: T.rayon * 1.18, ry: T.rayon - .02, rond: .2, nb: 28, assise: 1.55, bardage: true, phare: [.07, .74, 1.02, .16, .09, .08], calandre: [1.3, .7, .26, 6], retro: [0, 2.2], poignees: [] });
  Fc.retro = null; const A = new Amas(), V = lod ? null : [], X = {}; coque(Fc, lod, A, V); details(Fc, T, A, lod);
  const Fk = base(T, { abs: true, neutre: 0xe7e9ea, cles: [[ar, 1.12, 3.0, 3.2, 1.16, 1.14], [ar + .1, 1.06, 3.02, 3.26, 1.23, 1.2], [av - 2.2, 1.06, 3.02, 3.26, 1.23, 1.2], [av - 2.1, 1.12, 3.0, 3.2, 1.16, 1.14]], essieux: [], Ra: 0, ry: 0, rond: .12, bombe: .02, flanc: 0, rentre: 0, nb: 8 });
  coque(Fk, lod, A, null);
  if (lod < 2) {
    for (const s of [-1, 1]) { A.add(galet(.85, 6), 0x1a1b1e, M(s * .42, .92, -(ar + av - 1) / 2, 0, 0, 0, .06, .1, (av - ar - 1) / 2), 1); A.add(cyl(lod ? 8 : 14).clone().rotateY(PI / 2), 0xaeb2b6, M(s * 1.0, .8, -(eA - 1.55), 0, 0, 0, .3, .3, .9), 10); for (const e of [eR, eR - 1.25]) A.add(galet(.8, 6), 0x0d0d0f, M(s * 1.02, 1.12, -e, 0, 0, 0, .16, .03, T.rayon * 1.15), 1); A.add(galet(.9, 6), 0x0d0d0f, M(s * 1.02, .74, -(eR - 1.25 - T.rayon - .1), 0, 0, 0, .15, .3, .015), 1);
      A.add(galet(.6, 6), 0xff2a1e, M(s * .95, .98, -(ar + .04), 0, 0, 0, .14, .06, .05), 5); A.add(galet(.6, 8), NOIR, M(s * 1.36, 2.2, -(av - .55), 0, 0, 0, .05, .2, .09), 1); A.add(tube([[s * 1.2, 2.3, -(av - .5)], [s * 1.36, 2.36, -(av - .55)]], .012, 4, 2), NOIR, null, 1); }
    A.add(galet(.8, 8), 0x16171a, M(0, .78, -(ar + .08), 0, 0, 0, 1.15, .07, .06), 1); A.add(tube([[.78, 1.0, -(av - 2.02)], [.78, 3.5, -(av - 2.02)]], .06, 8, 3), CHROME, null, 2);
    for (const e of [eA, eR, eR - 1.25]) A.add(galet(.8, 6), 0x0a0a0c, M(0, T.rayon, -e, 0, 0, 0, T.voie / 2 - .2, .09, .09), 1);
    if (!lod) for (let i = 0; i < 9; i++) for (const s of [-1, 1]) A.add(galet(.9, 4), 0xc8cbcd, M(s * 1.235, 2.1, -(ar + .5 + i * (av - 2.9 - ar) / 8), 0, 0, 0, .008, 1.0, .03), 11);
  }
  if (!lod) interieur(Fc, T, A, X);
  return { corps: geo(A), vitres: V ? Array.from({ length: 6 }, (_, i) => V[i] ? geo(V[i]) : null) : null, F: Fc, volant: X.volant, essieuPlus: -1.25 };
}
// Moto : cadre en tubes, réservoir, selle, moteur à ailettes, échappement ; la fourche et le guidon pivotent (pièce à part).
function moto(T, lod) {
  const A = new Amas(), W = new Amas(), aAv = T.emp / 2, aAr = -T.emp / 2, r = T.rayon, n = lod ? 5 : 8, ng = lod ? 6 : 10;
  A.add(galet(.55, ng + 2), BLANC, M(0, .86, -.14, .06, 0, 0, .15, .13, .3), 0); A.add(galet(.6, ng), 0x17171a, M(0, .82, .28, -.05, 0, 0, .14, .06, .3), 6); A.add(galet(.55, ng), BLANC, M(0, .84, .66, -.2, 0, 0, .1, .07, .2), 0);
  A.add(galet(.6, ng), 0x2b2d31, M(0, .44, -.08, 0, 0, 0, .15, .17, .22), 2); A.add(galet(.6, ng), 0x1a1a1d, M(0, .4, .16, 0, 0, 0, .12, .12, .14), 1);
  if (lod < 2) { for (let i = 0; i < (lod ? 3 : 6); i++) A.add(galet(.8, 8), 0x8d9196, M(0, .6 + i * (lod ? .05 : .025), -.14 - i * .008, .25, 0, 0, .13, .008, .11), 2);
    for (const s of [-1, 1]) { A.add(tube([[s * .05, .93, -.5], [s * .13, .68, -.2], [s * .14, .44, .2], [s * .09, .42, .3]], .022, n, 8), 0x9a1414, null, 0); A.add(tube([[s * .09, .42, .3], [s * .09, r, -aAr]], .024, n, 3), 0x8d9196, null, 2); A.add(tube([[s * .12, .78, .2], [s * .1, .8, .7]], .016, n, 3), 0x9a1414, null, 0); A.add(tube([[s * .13, .34, .12], [s * .2, .34, .12]], .014, 5, 1), 0x222222, null, 1); }
    A.add(tube([[.1, .5, -.3], [.16, .3, -.2], [.17, .28, .2], [.18, .34, .5]], .028, n, 10), CHROME, null, 2); A.add(galet(.7, ng), 0xb9bcc0, M(.2, .4, .68, .14, 0, 0, .055, .055, .22), 2);
    A.add(galet(.6, 8), 0x202124, M(0, r + .2, -aAr + .05, -.3, 0, 0, .09, .02, .22), 1); A.add(galet(.6, 6), 0xff2a1e, M(0, .86, .86, 0, 0, 0, .06, .03, .03), 5); A.add(galet(.8, 6), 0xe9e9e4, M(0, .7, .9, -.3, 0, 0, .08, .06, .006), 11);
    A.add(galet(.7, 8), 0x101012, M(0, .5, -.36, .2, 0, 0, .13, .14, .02), 1); }
  // direction : té de fourche, tubes, garde-boue, phare, carénage, bulle, guidon, rétroviseurs
  const ax = [0, .95, -.5], bas = [0, r, -aAv];
  for (const s of [-1, 1]) { W.add(tube([[s * .09, 1.0, -.48], [s * .09, r, -aAv]], .024, n, 3), CHROME, null, 2); if (lod < 2) { W.add(tube([[s * .09, .55, -.63], [s * .09, r, -aAv]], .032, n, 2), 0x2b2d31, null, 2); W.add(galet(.6, 6), NOIR, M(s * .36, 1.06, -.38, 0, 0, 0, .06, .022, .022), 1); W.add(tube([[s * .22, 1.04, -.42], [s * .3, 1.2, -.44]], .008, 4, 2), NOIR, null, 1); W.add(galet(.6, 6), NOIR, M(s * .32, 1.22, -.44, 0, 0, 0, .05, .03, .012), 1); } }
  W.add(tube([[-.4, 1.06, -.38], [-.2, 1.04, -.44], [0, 1.0, -.47], [.2, 1.04, -.44], [.4, 1.06, -.38]], .014, 6, 8), 0x1a1a1d, null, 1);
  W.add(galet(.55, ng), BLANC, M(0, .98, -.66, -.2, 0, 0, .16, .13, .12), 0); W.add(galet(.6, ng), 0xfff6e0, M(0, .96, -.76, 0, 0, 0, .09, .07, .04), 4); W.add(galet(.6, 8), 0x0b0f13, M(0, 1.13, -.62, -.6, 0, 0, .13, .1, .01), 9);
  W.add(galet(.6, ng), BLANC, M(0, r + .3, -aAv, 0, 0, 0, .075, .035, .26), 0);
  return { corps: geo(A), vitres: null, F: { assise: .8 }, volant: { g: geo(W), p: [0, 0, 0], axe: new TH.Vector3(ax[0] - bas[0], ax[1] - bas[1], ax[2] - bas[2]).normalize(), pivot: new TH.Vector3(...bas), fourche: true } };
}
const STYLE = { sportive: "sport", supercar: "sport", berline: "route", suv: "route", pickup: "tt", toutterrain: "tt", moto: "route", camionnette: "route", camion: "camion" };
const LARGE = { sportive: .26, supercar: .3, berline: .22, suv: .26, pickup: .28, toutterrain: .3, moto: .16, camionnette: .24, camion: .34 };
const CACHE = {};
export function modele(type) {
  if (CACHE[type]) return CACHE[type]; const Ty = TYPES[type], f = (l) => type === "moto" ? moto(Ty, l) : type === "camion" ? camion(Ty, l) : auto(Ty, type, l), L = [f(0), f(1), f(2)];
  const st = type === "moto" ? "sport" : STYLE[type]; return CACHE[type] = { L, F: L[0].F, roue: roue(Ty.rayon, LARGE[type], st, false), roueSimple: roue(Ty.rayon, LARGE[type], st, true), tris: L.map((m) => m.corps.attributes.position.count / 3 + (m.vitres || []).reduce((a, v) => a + (v ? v.attributes.position.count / 3 : 0), 0) + (m.volant ? m.volant.g.attributes.position.count / 3 : 0)) };
}

/* ---------- Scène ---------- */
export function makeVehicules(scene, J) {
  const verre = vitrage(), matRoue = carrosserie(), objets = new Map(), ZERO = new T.Matrix4().makeScale(0, 0, 0), O = new T.Object3D(), m4 = new T.Matrix4(), m5 = new T.Matrix4(), v3 = new T.Vector3();
  const roues = {}, rouesDe = (type) => roues[type] ||= (() => { const Mo = modele(type), a = new T.InstancedMesh(Mo.roue, matRoue, 24), b = new T.InstancedMesh(Mo.roueSimple, matRoue, 64); for (const m of [a, b]) { m.frustumCulled = false; m.receiveShadow = true; m.count = 0; scene.add(m); } /* pas d'ombre portée pour les roues : celle de la caisse les couvre, et la passe d'ombre coûte trois rendus */ return { a, b }; })();
  // phares : un vrai projecteur pour le véhicule le plus proche allumé, et une nappe de lumière au sol pour tous
  const spot = new T.SpotLight(0xfff0d2, 0, 55, .46, .55, 1.3); if (!TEL) scene.add(spot, spot.target);
  const nappes = new T.InstancedMesh(new T.PlaneGeometry(1, 1).rotateX(-PI / 2), new T.ShaderMaterial({ transparent: true, depthWrite: false, blending: T.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, uniforms: { aP: ATMOS.aP },
    vertexShader: "varying vec2 u;void main(){u=uv;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}",
    fragmentShader: "varying vec2 u;uniform vec4 aP;void main(){float x=abs(u.x-.5)*2.,d=1.-u.y;float c=smoothstep(1.,.0,x/(.25+.75*d))*smoothstep(0.,.12,d)*pow(1.-d,1.4);gl_FragColor=vec4(vec3(1.,.93,.78)*c*(.16+.62*(1.-aP.x)),1.);}" }), 10); nappes.frustumCulled = false; nappes.count = 0; scene.add(nappes);
  // pompes des stations : corps, écran, tuyau, pistolet ; totem
  { const A = new Amas(); for (const S of STATIONS) { for (const [x, z] of S.pompes) { const y = height(x, z); A.add(galet(.75, 8), 0xd8dadd, M(x, y + .1, z, 0, 0, 0, .62, .1, .42), 11); A.add(galet(.7, 10), 0xc22a22, M(x, y + .95, z, 0, 0, 0, .36, .8, .24), 11); A.add(galet(.8, 8), 0xe9ebec, M(x, y + 1.72, z, 0, 0, 0, .4, .1, .27), 11);
      for (const s of [-1, 1]) { A.add(galet(.9, 6), 0x9fe8ff, M(x, y + 1.32, z + s * .245, 0, 0, 0, .22, .14, .006), 8); A.add(tube([[x + .3, y + 1.4, z + s * .1], [x + .5, y + .7, z + s * .2], [x + .42, y + .5, z + s * .25], [x + .34, y + 1.0, z + s * .22]], .018, 5, 12), 0x0c0c0e, null, 1); A.add(galet(.6, 6), 0x2a2b2e, M(x + .34, y + 1.06, z + s * .22, 0, 0, .5, .03, .09, .03), 2); } }
      const y = S.y; A.add(galet(.8, 8), 0xe9ebec, M(S.x + 8.2, y + 2.6, S.z + 4.5, 0, 0, 0, .7, 2.6, .16), 11); A.add(galet(.9, 6), 0xff5a2a, M(S.x + 8.2, y + 4.4, S.z + 4.5, 0, 0, 0, .6, .6, .18), 8); A.add(galet(.9, 6), 0x7fe0c0, M(S.x + 8.2, y + 3.0, S.z + 4.5, 0, 0, 0, .5, .5, .18), 8);
      A.add(galet(.9, 6), 0xfff3d0, M(S.x, y + 4.26, S.z, 0, 0, 0, 5.6, .03, 2.8), 8); }
    for (const G of GARAGES.slice(1)) { const y = height(G.x, G.z); A.add(galet(.8, 8), 0xc22a22, M(G.x - 3.6, y + .5, G.z - 4.4, 0, 0, 0, .5, .5, .4), 11); A.add(galet(.8, 8), 0x8d9196, M(G.x + 3.4, y + .45, G.z - 4.2, 0, 0, 0, .8, .45, .5), 2); A.add(galet(.9, 6), 0xffb347, M(G.x, y + 4.2, G.z + 5.9, 0, 0, 0, 2.2, .35, .06), 8); }
    const mp = carrosserie(); const pm = new T.Mesh(geo(A), mp); pm.castShadow = pm.receiveShadow = true; scene.add(pm); }

  function cree(c) {
    const Mo = modele(c.type), Ty = c.T, mat = carrosserie(), g = new T.Group(); mat.u.uTeinte.value.set(c.teinte); mat.u.uDim.value.set(Ty.L / 2, Ty.l / 2, Ty.dec); g.rotation.order = "YXZ";
    const lod = Mo.L.map((m) => { const x = new T.Mesh(m.corps, mat); x.castShadow = true; x.receiveShadow = true; x.frustumCulled = false; g.add(x); return x; }); lod[2].castShadow = false;
    const vit = (Mo.L[0].vitres || []).map((v) => { if (!v) return null; const x = new T.Mesh(v, verre); x.renderOrder = 3; g.add(x); return x; });
    let volant = null; if (Mo.L[0].volant) { volant = new T.Mesh(Mo.L[0].volant.g, mat); g.add(volant); }
    scene.add(g); return { g, lod, vit, volant, V: Mo.L[0].volant, mat, Mo, comp: Ty.roues.map(() => 0), fum: 0, niv: -1 };
  }
  const tmp = [];
  return {
    modele, objets,
    event(e, g) {
      if (e.t === "vitre") { const c = g.cars[e.c]; if (!c) return; const s = Math.sin(c.yaw), k = Math.cos(c.yaw), Ty = c.T, i = e.i, a = i === 0 ? Ty.L * .2 : i === 1 ? -Ty.L * .3 : i < 4 ? 0 : -.8, b = i < 2 ? 0 : (i % 2 ? 1 : -1) * Ty.l / 2; J(16, { x: c.x - s * a + k * b, y: c.y + Ty.h * .8, z: c.z - k * a - s * b, e: .35, f: 3, v: 2.4, up: 1.2, vie: .7, t: .05, c: [0xcfe6ea, 0xffffff, 0x9fc4cc], g: 12 }); }
      else if (e.t === "pneu") J(6, { x: e.x, y: e.y, z: e.z, f: 0, v: .8, up: .6, vie: .5, t: .25, grow: 1.5, c: 0xb9b9b9, a: .5 });
      else if (e.t === "choc" && e.f > 5) { J(Math.min(14, e.f | 0), { x: e.x, y: e.y, z: e.z, e: .3, f: 3, v: e.f * .22, up: 1.5, vie: .6, t: .06, c: [0x2a2a2e, 0x9a9ea3, 0xffd166], g: 11 }); J(4, { x: e.x, y: e.y, z: e.z, f: 0, v: 1, up: .8, vie: .7, t: .5, grow: 2, c: 0x8a8a86, a: .35 }); }
      else if (e.t === "service" && e.k === "repare") J(5, { x: e.x, y: e.y, z: e.z, e: .8, f: 1, v: 2, up: 1.5, vie: .35, t: .08, c: [0xffd166, 0xfff0c0], g: 6 });
    },
    // cp : position de la caméra ; dedans : véhicule dont on voit l'intérieur
    frame(g, dt, t, cp, dedans) {
      for (const k in roues) { roues[k].a.count = 0; roues[k].b.count = 0; }
      if (!g || !g.cars) { for (const o of objets.values()) o.g.visible = false; nappes.count = 0; spot.intensity = 0; return; }
      tmp.length = 0; for (const c of g.cars) tmp.push([Math.hypot(c.x - cp.x, c.y - cp.y, c.z - cp.z), c]); tmp.sort((a, b) => a[0] - b[0]);
      let pres = 0, nn = 0, lum = null;
      for (const [d, c] of tmp) {
        let o = objets.get(c); if (!o) { if (d > 260) continue; objets.set(c, o = cree(c)); }
        const Ty = c.T, niv = (TEL ? pres < 1 && d < 14 : pres < 3 && d < 42) || c === dedans ? 0 : d < (TEL ? 55 : 120) ? 1 : 2; if (!niv) pres++;
        if (d > 420) { o.g.visible = false; continue; } o.g.visible = true;
        if (niv !== o.niv) { o.niv = niv; o.lod.forEach((m, i) => { m.visible = i === niv; }); if (o.volant) o.volant.visible = niv === 0; }
        o.vit.forEach((m, i) => { if (m) m.visible = niv === 0 && !(c.vitres & (1 << i)) && !c.dead; });
        o.g.position.set(c.x, c.y, c.z); o.g.rotation.set(c.tang, c.yaw, -c.roul); o.g.updateMatrix(); o.g.matrixWorldNeedsUpdate = true;
        const u = o.mat.u, E = etat(c); u.uDeg.value.set(c.bosses[0], c.bosses[1], c.bosses[2], c.bosses[3]); if (c.dead) u.uDeg.value.set(Math.max(.6, c.bosses[0]), Math.max(.5, c.bosses[1]), Math.max(.4, c.bosses[2]), Math.max(.4, c.bosses[3]));
        u.uEpave.value = c.dead ? 1 : 0; u.uFeux.value.set(c.phares ? 1 : 0, !c.dead && c.frein > .15 ? 1 : 0, !c.dead && c.driver && c.v < -.5 ? 1 : 0);
        // volant ou fourche
        if (o.volant && niv === 0) { const Vv = o.V; if (Vv.fourche) { o.volant.position.copy(Vv.pivot); o.volant.quaternion.setFromAxisAngle(Vv.axe, -c.steer * Ty.braq); o.volant.position.sub(v3.copy(Vv.pivot).applyQuaternion(o.volant.quaternion)); } else { o.volant.position.set(...Vv.p); o.volant.rotation.set(Vv.rx, 0, -c.steer * 2.4, "XYZ"); } }
        // roues : débattement lissé, braquage, rotation
        const R = rouesDe(c.type), im = niv === 0 ? R.a : R.b, plus = o.Mo.L[0].essieuPlus;
        if (d < 300) Ty.roues.forEach(([a, b], i) => {
          const W = c.roues[i]; o.comp[i] += (W.c - o.comp[i]) * Math.min(1, (dt || .016) * 25); const y = Ty.rayon + o.comp[i] - (c.pneus[i] ? 0 : .05), dir = a > Ty.dec, gauche = b < 0 || (Ty.roues2 && false);
          const pose = (aa, lot = im) => { if (lot.count >= lot.instanceMatrix.count) return; O.position.set(Ty.roues2 ? 0 : b, y, -aa); O.rotation.set(-W.tour * (gauche ? -1 : 1), (dir && !Ty.roues2 ? -c.steer * Ty.braq : 0) + (gauche ? PI : 0), 0, "YXZ"); O.scale.setScalar(1); O.updateMatrix(); if (Ty.roues2 && dir) { m5.makeRotationAxis(o.V.axe, -c.steer * Ty.braq); m4.makeTranslation(o.V.pivot.x, o.V.pivot.y, o.V.pivot.z).multiply(m5).multiply(m5.makeTranslation(-o.V.pivot.x, -o.V.pivot.y, -o.V.pivot.z)); m4.multiply(O.matrix); lot.setMatrixAt(lot.count++, m5.multiplyMatrices(o.g.matrix, m4)); } else lot.setMatrixAt(lot.count++, m4.multiplyMatrices(o.g.matrix, O.matrix)); };
          pose(a); if (plus && !dir) pose(a + plus, R.b);
        });
        if (c.phares && !c.dead && d < 140) { if (!lum) lum = c; if (nn < 10) { const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), L = 17, x = c.x + fx * (Ty.L / 2 + Ty.dec + L / 2 - .5), z = c.z + fz * (Ty.L / 2 + Ty.dec + L / 2 - .5), y0 = height(c.x + fx * (Ty.L / 2 + 1), c.z + fz * (Ty.L / 2 + 1)), y1 = height(c.x + fx * (Ty.L / 2 + L), c.z + fz * (Ty.L / 2 + L)); O.position.set(x, Math.max(c.y - .3, (y0 + y1) / 2) + .07, z); O.rotation.set(Math.atan2(y1 - y0, L), c.yaw + PI, 0, "YXZ"); O.scale.set(9, 1, L); O.updateMatrix(); nappes.setMatrixAt(nn++, O.matrix); } }
        // fumée, feu, poussière, gomme
        if (!dt || d > 110) continue; const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), am = (Ty.L * .36) * Ty.moteur + Ty.dec, mx = c.x + fx * am, mz = c.z + fz * am, my = c.y + (Ty.roues2 ? .6 : Ty.h * .55);
        if (c.dead) { if (c.reste < 40 && Math.random() < dt * (c.reste < 12 ? 9 : 3)) J(1, { x: c.x, y: c.y + Ty.h * .6, z: c.z, e: .5, f: 0, v: .3, up: 2, vie: 2.2, t: 1, grow: 2.2, c: 0x1c1b1f, a: .65 }); if (c.reste < 14 && Math.random() < dt * 16) J(1, { x: c.x, y: c.y + Ty.h * .5, z: c.z, e: Ty.l * .4, f: 2, v: .5, up: 1.6, vie: .45, t: .5, c: [0xff7a1e, 0xffc23a, 0xff3d12] }); continue; }
        if (E < .5 && Math.random() < dt * (E < .25 ? 14 : 6)) J(1, { x: mx, y: my, z: mz, e: .15, f: 0, v: .3, up: 1.6, vx: c.vx * .5, vz: c.vz * .5, vie: 1.5, t: .5, grow: 2, c: E < .25 ? 0x232226 : 0xa9adb2, a: E < .25 ? .7 : .45 });
        if (c.feu && Math.random() < dt * 22) J(1, { x: mx, y: my, z: mz, e: .3, f: 2, v: .5, up: 1.8, vx: c.vx * .7, vz: c.vz * .7, vie: .4, t: .42, c: [0xff7a1e, 0xffc23a, 0xff3d12] });
        const sp = Math.abs(c.v); Ty.roues.forEach(([a, b], i) => { const W = c.roues[i]; if (W.air) return; const x = c.x + fx * a + Math.cos(c.yaw) * b, z = c.z + fz * a - Math.sin(c.yaw) * b;
          if (W.gl > .65 && Math.random() < dt * 30 * W.gl) J(1, { x, y: c.y + .1, z, e: .1, f: 0, v: .4, up: .7, vie: .8, t: .4, grow: 2.2, c: W.sol === "route" || W.sol === "beton" ? 0xd9d9d6 : W.sol === "sable" ? 0xcdb98a : 0x6b5a3e, a: .4 });
          else if (a < Ty.dec + .01 && sp > 5 && (W.sol === "herbe" || W.sol === "sable") && Math.random() < dt * sp * .9) J(1, { x, y: c.y + .1, z, e: .15, f: 0, v: .5, up: 1, vx: -c.vx * .1, vz: -c.vz * .1, vie: .9, t: .45, grow: 2, c: W.sol === "sable" ? [0xcdb98a, 0xbfa873] : [0x6b5a3e, 0x55492f], a: .5 });
          else if (sp > 4 && W.sol === "eau" && Math.random() < dt * 20) J(2, { x, y: c.y + .1, z, e: .2, f: 3, v: 2, up: 2.6, vie: .5, t: .09, c: [0xcfe8f0, 0xffffff], g: 9 }); });
        if (c.gaz > .6 && sp < 12 && c.driver && Math.random() < dt * 10) J(1, { x: c.x - fx * (Ty.L / 2 - Ty.dec), y: c.y + .3, z: c.z - fz * (Ty.L / 2 - Ty.dec), f: 0, v: .2, up: .3, vx: -fx * 1.5, vz: -fz * 1.5, vie: .6, t: .22, grow: 1.6, c: 0x8d8f92, a: .25 });
      }
      for (const [c, o] of objets) if (!g.cars.includes(c)) { scene.remove(o.g); o.mat.dispose(); objets.delete(c); }
      for (const k in roues) for (const m of [roues[k].a, roues[k].b]) { m.instanceMatrix.needsUpdate = true; m.visible = m.count > 0; }
      nappes.count = nn; nappes.instanceMatrix.needsUpdate = true;
      if (lum) { const Ty = lum.T, fx = -Math.sin(lum.yaw), fz = -Math.cos(lum.yaw); spot.position.set(lum.x + fx * (Ty.L / 2 + Ty.dec - .1), lum.y + (Ty.roues2 ? .95 : Ty.h * .5), lum.z + fz * (Ty.L / 2 + Ty.dec - .1)); spot.target.position.set(lum.x + fx * 30, lum.y - .6 + Math.sin(lum.tang) * 30, lum.z + fz * 30); spot.intensity = 260 * (1.15 - ATMOS.aP.value.x); } else spot.intensity = 0;
    },
  };
}

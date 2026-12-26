// Modèles 3D de l'arsenal, fabriqués par le code. Repère d'une arme : la main qui tire est à l'origine,
// le canon part vers -z à la hauteur y = 0,06, le haut est +y. Chaque arme a trois parties : c corps, m chargeur, k pièce mobile.
import * as T from "./lib/three.module.js";
import { Amas, peau } from "./materiau.js";

// Matière des armes : celle des personnages, plus deux finitions propres aux armes, lisses et sans motif à l'échelle des murs :
// 20 acier (réfléchissant), 21 polymère (mat). Le bois (1), le verre (5) et le lumineux (7) restent ceux du jeu.
export const acier = peau.clone(); { const base = peau.onBeforeCompile; acier.onBeforeCompile = (s, r) => { base(s, r); s.fragmentShader = s.fragmentShader.replace("#include <lights_physical_fragment>", "{float am=floor(vMat+.5);if(am>19.5&&am<20.5){roughnessFactor=.34;metalnessFactor=.88;}else if(am>20.5){roughnessFactor=.6;metalnessFactor=0.;}}\n#include <lights_physical_fragment>"); }; acier.customProgramCacheKey = () => "arme"; }

const N = 0x2b2f37, G = 0x474c57, AC = 0xa3abb8, B1 = 0x6a4326, B2 = 0x9c6c3c, OL = 0x4b5339, SA = 0x8f7d5a, BL = 0x2a3950, RO = 0x7c2c24, TQ = 0x35b8a8, OR = 0xc98a2b, VERRE = 0x66b8e8, LAITON = 0xc9a24a;
const HAUT = 0.06;

class Bati {
  constructor(q) { this.q = q; this.A = { c: new Amas(), m: new Amas(), k: new Amas() }; this.p = "c"; }
  sur(p) { this.p = p; return this; }
  // Profil vu de côté (liste de [z, y]) épaissi de w en largeur, arêtes adoucies.
  prof(pts, w, c, mat = 0, o = {}) {
    const s = new T.Shape(pts.map(([z, y]) => new T.Vector2(z, y))), b = this.q ? Math.min(o.b ?? .005, w * .3) : 0, d = Math.max(.001, w - 2 * b);
    const g = new T.ExtrudeGeometry(s, { depth: d, bevelEnabled: b > 0, bevelThickness: b, bevelSize: b, bevelOffset: -b, bevelSegments: this.q ? 2 : 1, curveSegments: 3 }); g.translate(0, 0, -d / 2); g.rotateY(-Math.PI / 2); if (o.x) g.translate(o.x, 0, 0);
    this.A[this.p].add(g, c, null, mat); return this;
  }
  // Tube le long du canon, de z0 à z1 ; r à z0, o.r1 à z1.
  tube(r, z0, z1, c, mat = 6, o = {}) {
    const r1 = o.r1 ?? r, a = Math.min(z0, z1), b = Math.max(z0, z1), g = new T.CylinderGeometry(z1 > z0 ? r1 : r, z1 > z0 ? r : r1, b - a, o.seg ? (this.q ? o.seg : Math.max(5, o.seg >> 1)) : (this.q ? 20 : 7), 1, !!o.creux).rotateX(Math.PI / 2); if (o.rz) g.rotateZ(o.rz);
    this.A[this.p].add(g, c, new T.Matrix4().makeTranslation(o.x || 0, o.y ?? HAUT, (a + b) / 2), mat); return this;
  }
  // Tube dans une direction quelconque, entre deux points.
  barre(A, B, r, c, mat = 6) { const p = new T.Vector3(...A), q = new T.Vector3(...B), d = p.distanceTo(q); this.A[this.p].add(new T.CylinderGeometry(r, r, d, this.q ? 8 : 5), c, new T.Matrix4().compose(p.clone().add(q).multiplyScalar(.5), new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), q.sub(p).normalize()), new T.Vector3(1, 1, 1)), mat); return this; }
  boite(x, y, z, w, h, d, c, o = {}) { this.A[this.p].box(x, y, z, w, h, d, c, o); return this; }
  // Petits détails : absents du modèle simplifié.
  fin(x, y, z, w, h, d, c, o = {}) { return this.q ? this.boite(x, y, z, w, h, d, c, o) : this; }
  boule(r, x, y, z, c, mat = 6, s = [1, 1, 1]) { this.A[this.p].add(new T.SphereGeometry(r, this.q ? 12 : 6, this.q ? 9 : 5).scale(...s), c, new T.Matrix4().makeTranslation(x, y, z), mat); return this; }
  disque(r, y, z, c, mat = 0, dos = false, x = 0) { const g = new T.CircleGeometry(r, this.q ? 14 : 7); if (!dos) g.rotateY(Math.PI); this.A[this.p].add(g, c, new T.Matrix4().makeTranslation(x, y, z), mat); return this; }
  // ----- Éléments d'arme -----
  canon(r, z0, z1, c = G, o = {}) { this.tube(r, z0, z1, c, 6, o); if (this.q) { const y = o.y ?? HAUT, x = o.x || 0; this.tube(r * 1.45, z0, z0 - .03, c, 6, { y, x }).tube(r * 1.25, z0 - .03, z0 - .045, c, 6, { y, x, r1: r }).tube(r * 1.18, z1 + .012, z1, AC, 6, { y, x }); } return this.disque(r * .55, o.y ?? HAUT, z1 - .001, 0x060607, 0, false, o.x || 0); }
  frein(r, z, l, c = N, y = HAUT) { this.tube(r, z, z - l, c, 6, { y }); if (this.q) for (let i = 0; i < 3; i++) this.boite(0, y, z - l * (.2 + i * .28), r * 2.5, r * .7, l * .12, 0x0b0c0e); return this.disque(r * .5, y, z - l - .001, 0x060607); }
  silencieux(r, z, l, c = N, y = HAUT) { this.tube(r, z, z - l, c, 6, { y }).tube(r * 1.08, z - .01, z - .03, G, 6, { y }).tube(r * 1.08, z - l + .03, z - l + .01, G, 6, { y }); return this.disque(r * .4, y, z - l - .001, 0x060607); }
  rail(z0, z1, y, c = N, w = .022) { this.boite(0, y, (z0 + z1) / 2, w, .008, Math.abs(z1 - z0), c, { mat: 6 }); if (this.q) for (let z = Math.min(z0, z1) + .01; z < Math.max(z0, z1) - .005; z += .022) this.boite(0, y + .006, z, w * 1.2, .006, .011, c, { mat: 6 }); return this; }
  poignee(z, c = N, w = .034, l = .14) { if (this.q) { const t = Math.atan((.015 + .31 * l) / (.97 * l)); for (let i = 0; i < 7; i++) { const u = .22 + i * .1; for (const s of [-1, 1]) this.boite(s * (w / 2 + .0005), .005 - .97 * l * u, z + (.015 + .31 * l) * u, .003, .0035, .04, 0x14161a, { rx: -t }); } this.boite(0, -.985 * l, z + .02 + .31 * l, w + .004, .008, .062, 0x14161a, { rx: -.12 }).vis(z + .012, -.02, w + .004, .004); } return this.prof([[z - .032, .005], [z + .03, .005], [z + .03 + l * .5, -l * .93], [z + l * .12, -l]], w, c, 0, { b: .008 }); }
  pontet(z0, z1, y = -.045, c = N) { this.boite(0, y, (z0 + z1) / 2, .01, .006, Math.abs(z1 - z0), c, { mat: 6 }).boite(0, y / 2 + .004, Math.min(z0, z1), .01, Math.abs(y) + .01, .006, c, { mat: 6, rx: .25 }); return this.fin(0, -.018, (z0 + z1) / 2 + .012, .007, .032, .008, AC, { mat: 6, rx: -.35 }); }
  // Chargeur : haut en (z, y), longueur l vers le bas, courbure vers l'avant.
  chargeur(z, y, l, c = N, o = {}) {
    const d = o.d || .05, k = o.courbe || 0, n = k ? 6 : 1, av = [], ar = []; for (let i = 0; i <= n; i++) { const u = i / n, dz = -k * u * u * l + (o.pente || 0) * u * l; av.push([z - d / 2 + dz, y - u * l]); ar.push([z + d / 2 + dz, y - u * l]); }
    const p = this.p; this.p = "m"; this.prof([...av, ...ar.reverse()], o.w || .026, c, o.mat ?? 6, { b: .004 }); if (this.q && l > .1) for (const u of [.3, .52, .74]) { const i = Math.round(u * n), zc = (av[i][0] + ar[i][0]) / 2; for (const s of [-1, 1]) this.boite(s * ((o.w || .026) / 2 + .0006), av[i][1], zc, .003, .006, d * .72, 0x14161a, { mat: 6 }); } const f = av[n]; this.boite(0, f[1] - .004, f[0] + d / 2, (o.w || .026) + .006, .012, d + .008, o.pied || N, { rx: Math.atan2(-k * 2 * l + (o.pente || 0) * l, l) * -1 }); this.p = p; return this;
  }
  tambour(z, y, r, w, c = G) { const p = this.p; this.p = "m"; this.A.m.add(new T.CylinderGeometry(r, r, w, this.q ? 18 : 9).rotateZ(Math.PI / 2), c, new T.Matrix4().makeTranslation(0, y, z), 6); this.A.m.add(new T.CylinderGeometry(r * .45, r * .45, w + .008, this.q ? 10 : 6).rotateZ(Math.PI / 2), N, new T.Matrix4().makeTranslation(0, y, z), 6); if (this.q) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; this.boite(0, y + Math.cos(a) * r * .74, z + Math.sin(a) * r * .74, w + .004, r * .16, r * .16, N, { rx: -a }); } this.p = p; return this; }
  lunette(z0, z1, y, r, c = N, o = {}) {
    const m = (z0 + z1) / 2; this.tube(r, z0, z1, c, 6, { y }).tube(r * 1.5, z1, z1 - (o.cloche ?? .09), c, 6, { y, r1: r * 1.7 }).tube(r * 1.3, z0, z0 + .05, c, 6, { y, r1: r * 1.45 });
    this.disque(r * 1.55, y, z1 - (o.cloche ?? .09) + .004, o.verre || VERRE, 5).disque(r * 1.3, y, z0 + .046, 0x0b1220, 5, true);
    this.A[this.p].add(new T.CylinderGeometry(r * .7, r * .7, .028, this.q ? 10 : 6), c, new T.Matrix4().makeTranslation(0, y + r + .012, m), 6); this.A[this.p].add(new T.CylinderGeometry(r * .7, r * .7, .028, this.q ? 10 : 6).rotateZ(Math.PI / 2), c, new T.Matrix4().makeTranslation(r + .012, y, m), 6);
    for (const z of [m - (z0 - z1) * .28, m + (z0 - z1) * .28]) this.boite(0, y - r - .012, z, .024, .034, .022, c, { mat: 6 }).fin(0, y, z, r * 2.5, r * 2.5, .014, G, { mat: 6 }); return this;
  }
  viseur(z, y, c = N) { this.boite(0, y + .012, z, .03, .008, .06, c, { mat: 6 }); for (const s of [-1, 1]) this.boite(s * .017, y + .034, z - .02, .004, .04, .012, c, { mat: 6 }); this.boite(0, y + .056, z - .02, .038, .005, .012, c, { mat: 6 }).boite(0, y + .034, z - .02, .03, .036, .002, 0xe8a070, { mat: 5 }); return this.fin(0, y + .034, z - .0215, .006, .006, .002, 0xff3a22, { mat: 7 }); }
  mire(zAv, zAr, y, c = N) { this.boite(0, y + .012, zAv, .005, .024, .01, c, { mat: 6 }); for (const s of [-1, 1]) this.boite(s * .008, y + .01, zAr, .005, .02, .01, c, { mat: 6 }); return this.fin(0, y + .022, zAv, .004, .004, .004, 0x7dff8a, { mat: 7 }); }
  bipied(z, y, c = N, ouvert = true) { for (const s of [-1, 1]) ouvert ? this.barre([s * .012, y, z], [s * .085, y - .2, z - .04], .006, c).fin(s * .088, y - .205, z - .04, .03, .01, .03, c) : this.barre([s * .014, y - .004, z], [s * .016, y - .012, z + .2], .006, c); return this.boite(0, y, z, .04, .02, .026, c, { mat: 6 }); }
  sangle(z, y) { if (this.q) this.A[this.p].add(new T.TorusGeometry(.011, .0025, 6, 14).rotateY(Math.PI / 2), AC, new T.Matrix4().makeTranslation(0, y - .012, z), 6); return this.fin(0, y, z, .012, .012, .012, G, { mat: 6 }); }
  // Stries antidérapantes sur les deux flancs : n traits espacés de pas le long d'une pente rx.
  stries(z, y, w, n, pas, rx = 0, long = .03, c = 0x14161a) { if (this.q) for (let i = 0; i < n; i++) for (const s of [-1, 1]) this.boite(s * (w / 2 + .0005), y - Math.cos(rx) * pas * i, z + Math.sin(rx) * pas * i, .003, .003, long, c, { rx: -rx }); return this; }
  // Vis ou goupille en travers de l'arme.
  vis(z, y, w, r = .0045, c = AC) { if (this.q) this.A[this.p].add(new T.CylinderGeometry(r, r, w, 8).rotateZ(Math.PI / 2), c, new T.Matrix4().makeTranslation(0, y, z), 6); return this; }
  // Habillage d'une carcasse (de z0 à l'arrière à z1 à l'avant, de y0 à y1, largeur w) : goupilles, sélecteur de tir,
  // fenêtre d'éjection et culasse visible, arrêtoir, lignes de moulage, plaque de marquage.
  carcasse(z0, z1, y0, y1, w, o = {}) {
    if (!this.q) return this; const h = y1 - y0, L = z0 - z1, x = w / 2, sombre = 0x101216;
    this.vis(z0 - L * .12, y0 + h * .22, w + .005).vis(z1 + L * .14, y0 + h * .2, w + .005).vis(z0 - L * .42, y0 + h * .16, w + .005, .0035);
    this.A[this.p].add(new T.CylinderGeometry(.009, .009, .005, 10).rotateZ(Math.PI / 2), G, new T.Matrix4().makeTranslation(-x - .002, y0 + h * .42, z0 - L * .2), 6); this.boite(-x - .005, y0 + h * .42, z0 - L * .2 - .01, .003, .006, .026, AC, { mat: 6, rx: .5 });
    if (!o.sansFenetre) this.boite(x + .0004, y0 + h * .7, z1 + L * .52, .002, h * .26, L * .22, sombre).boite(x + .001, y0 + h * .7, z1 + L * .56, .002, h * .18, L * .1, LAITON, { mat: 6 }).boite(x + .001, y0 + h * .86, z1 + L * .52, .003, .004, L * .24, G, { mat: 6 });
    this.boite(-x - .001, y0 + h * .62, z1 + L * .3, .003, h * .16, .02, G, { mat: 6 }).boite(-x - .0015, y0 + h * .62, z1 + L * .3, .003, h * .06, .012, sombre);
    for (const s of [-1, 1]) this.boite(s * (x + .0003), y0 + h * .5, z1 + L * .5, .0015, .0025, L * .86, sombre).boite(s * (x + .0003), y0 + h * .3, z0 - L * .3, .0015, .012, .0025, sombre);
    this.boite(-x - .0005, y0 + h * .78, z0 - L * .3, .002, h * .12, L * .16, 0x5a606c, { mat: 6 });
    return this;
  }
  fini() { for (const k of "cmk") { const m = this.A[k].m; for (let i = 0; i < m.length; i++) m[i] = m[i] === 6 ? 20 : m[i] === 0 ? 21 : m[i]; } return this; }
  geo() { this.fini(); const g = {}; for (const k of "cmk") g[k] = this.A[k].p.length ? this.A[k].geometry() : null; return g; }
  tout() { this.fini(); const A = new Amas(); for (const k of "cmk") { const s = this.A[k]; for (let i = 0; i < s.p.length; i++) A.p.push(s.p[i]); for (let i = 0; i < s.n.length; i++) A.n.push(s.n[i]); for (let i = 0; i < s.c.length; i++) A.c.push(s.c[i]); for (let i = 0; i < s.m.length; i++) A.m.push(s.m[i]); } return A.geometry(); }
}

// Chaque fiche : dessin de l'arme + repères (bout : bouche du canon, av : main avant, p : distance de tenue,
// ej : fenêtre d'éjection, course : recul de la pièce mobile, pivot : charnière du geste de rechargement).
export const FICHES = {
  /* ---------- Pistolets ---------- */
  pistolet: { bout: .23, av: .02, p: .48, ej: [.02, .09, -.06], course: .045, dessin(B) {
    B.carcasse(.05, -.19, .018, .05, .03, { sansFenetre: 1 }).stries(.02, .0, .032, 7, .016, .28, .034).vis(.03, -.06, .036, .005).fin(-.017, .04, -.03, .003, .008, .03, G, { mat: 6 }).fin(0, -.12, .052, .026, .01, .05, G);
    B.prof([[.055, .05], [-.19, .05], [-.19, .024], [-.075, .018], [-.07, .03], [.055, .03]], .03, N, 0).prof([[-.022, .032], [.05, .032], [.082, -.118], [.022, -.125]], .032, N, 0, { b: .008 }).pontet(-.07, -.02, -.03);
    B.fin(.0165, -.04, .045, .002, .08, .03, G, { rx: -.3 }).fin(-.0165, -.04, .045, .002, .08, .03, G, { rx: -.3 }).fin(0, .036, -.15, .024, .008, .05, G, { mat: 6 });
    B.sur("k").prof([[.062, .052], [-.2, .052], [-.2, .088], [-.19, .096], [.05, .096], [.062, .086]], .032, G, 6, { b: .006 }).canon(.0085, -.2, -.215, AC).mire(-.185, .045, .092);
    if (B.q) for (let i = 0; i < 5; i++) B.boite(0, .074, .05 - i * .009, .034, .034, .003, N, { rx: .15 }); B.fin(.0165, .08, -.06, .002, .014, .04, 0x0c0d10);
    B.sur("c").chargeur(.028, .02, .15, G, { d: .04, pente: .2, w: .02 });
  } },
  revolver: { bout: .3, av: .02, p: .48, ej: [0, 0, 0], course: 0, pivot: [.0, .03, -.06], dessin(B) {
    B.vis(-.03, .03, .03, .005).vis(.03, .06, .03, .004).vis(.06, -.04, .038, .005, LAITON).stries(.045, .0, .034, 6, .016, .5, .03, 0x3a2412).fin(-.014, .075, .035, .003, .014, .02, AC, { mat: 6 }).fin(0, .1, -.2, .006, .004, .16, 0x14161a);
    B.prof([[.045, .04], [-.11, .04], [-.11, .1], [-.085, .105], [.02, .105], [.06, .075], [.06, .05]], .026, G, 6, { b: .006 }).prof([[-.01, .045], [.055, .045], [.1, -.03], [.11, -.105], [.05, -.12], [.03, -.04]], .034, B1, 1, { b: .011 }).pontet(-.065, -.015, -.028, G);
    B.tube(.013, -.11, -.3, G, 6, { seg: 8 }).disque(.0075, HAUT, -.301, 0x060607).prof([[-.11, .022], [-.27, .03], [-.27, .048], [-.11, .048]], .014, G, 6).prof([[-.11, .072], [-.3, .072], [-.3, .082], [-.11, .084]], .01, G, 6).boite(0, .092, -.285, .004, .018, .014, AC, { mat: 6 });
    B.prof([[.062, .078], [.085, .1], [.078, .106], [.05, .088]], .01, AC, 6).fin(0, .11, .0, .012, .008, .03, N);
    B.sur("m").tube(.026, -.02, -.095, AC, 6, { seg: 12 }); if (B.q) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; B.tube(.007, -.019, -.096, N, 6, { x: Math.cos(a) * .026, y: HAUT + Math.sin(a) * .026, seg: 6 }); B.disque(.005, HAUT + Math.sin(a + .52) * .015, -.0195 + .0001, LAITON, 6, true, Math.cos(a + .52) * .015); }
    B.sur("c");
  } },
  grele: { bout: .26, av: .16, p: .44, ej: [.02, .085, -.05], course: .035, dessin(B) {
    B.carcasse(.06, -.21, .03, .1, .034).stries(.018, .0, .032, 7, .016, .2, .034).vis(.19, .055, .034, .005);
    B.prof([[.06, .03], [-.21, .03], [-.21, .095], [-.18, .1], [.05, .1], [.06, .09]], .034, N, 0, { b: .007 }).prof([[-.02, .032], [.045, .032], [.075, -.115], [.02, -.12]], .032, N, 0, { b: .008 }).pontet(-.07, -.022, -.03);
    B.prof([[-.13, .03], [-.185, .03], [-.2, -.075], [-.155, -.08]], .028, N, 0, { b: .007 }).canon(.01, -.21, -.26, G).tube(.016, -.215, -.24, N, 6).rail(.03, -.17, .104, G, .018);
    B.prof([[.06, .06], [.19, .075], [.19, .085], [.06, .078]], .008, G, 6, { x: .012 }).prof([[.185, .095], [.2, .095], [.2, .02], [.185, .02]], .03, G, 6).fin(.019, .07, -.05, .003, .016, .05, 0x0c0d10);
    B.sur("k").boite(.022, .075, .0, .012, .012, .02, AC, { mat: 6 }).sur("c").chargeur(.028, .02, .24, G, { d: .038, pente: .2, w: .02 });
  } },
  murmure: { bout: .37, av: .02, p: .48, ej: [.02, .09, -.05], course: .04, discret: true, dessin(B) {
    B.carcasse(.05, -.17, .02, .05, .028, { sansFenetre: 1 }).stries(.022, .0, .03, 7, .015, .3, .034, 0x5c5038).vis(.03, -.06, .034, .005).fin(-.016, .04, -.03, .003, .008, .03, N, { mat: 6 });
    B.prof([[.05, .05], [-.17, .05], [-.17, .03], [-.075, .02], [-.07, .03], [.05, .03]], .028, SA, 0).prof([[-.02, .032], [.048, .032], [.085, -.11], [.03, -.122]], .03, SA, 0, { b: .009 }).pontet(-.07, -.02, -.03, SA);
    B.sur("k").prof([[.058, .052], [-.17, .052], [-.17, .092], [.03, .092], [.058, .075]], .028, N, 6, { b: .005 }).mire(-.16, .03, .104).fin(0, .074, .035, .03, .03, .02, G);
    B.sur("c").tube(.009, -.17, -.2, AC).silencieux(.021, -.195, .175, N).chargeur(.03, .02, .135, N, { d: .038, pente: .24, w: .02 });
  } },
  /* ---------- Fusils d'assaut ---------- */
  fusil: { bout: .74, av: .4, p: .3, ej: [.022, .085, -.1], course: .05, dessin(B) {
    B.carcasse(.1, -.26, .02, .112, .042).sangle(-.5, .03).sangle(.36, .03).vis(-.4, .06, .05, .005).fin(-.024, .06, -.2, .004, .02, .014, AC, { mat: 6 }).fin(0, .118, .075, .016, .014, .03, N);
    B.prof([[.1, .02], [-.26, .02], [-.26, .1], [-.2, .112], [.08, .112], [.1, .09]], .042, G, 6, { b: .007 }).poignee(.0).pontet(-.085, -.03).prof([[-.26, .028], [-.52, .034], [-.52, .092], [-.26, .1]], .046, N, 0, { b: .01 });
    if (B.q) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) B.boite(s * .0235, .062, -.3 - i * .045, .002, .012, .03, 0x0b0c0e);
    B.canon(.011, -.52, -.68).frein(.015, -.67, .07).rail(.07, -.5, .116).mire(-.49, .06, .124).boite(0, .095, -.6, .008, .05, .012, N, { mat: 6 });
    B.prof([[.1, .035], [.36, .03], [.4, -.045], [.385, -.05], [.3, -.01], [.16, .0], [.1, .02]], .034, N, 0, { b: .009 }).prof([[.1, .06], [.38, .06], [.4, .095], [.1, .1]], .03, N, 0, { b: .008 }).fin(0, .03, .405, .036, .15, .012, 0x0b0c0e);
    B.sur("k").boite(.024, .085, -.06, .008, .012, .05, AC, { mat: 6 }).sur("c").chargeur(-.15, .022, .2, G, { courbe: .16 });
  } },
  mistral: { bout: .78, av: .38, p: .3, ej: [.022, .085, -.08], course: .06, dessin(B) {
    B.carcasse(.1, -.24, .02, .105, .04).sangle(-.44, .03).sangle(.4, -.02).vis(-.3, .055, .048, .005, LAITON).vis(-.42, .055, .048, .005, LAITON).vis(.3, .03, .04, .005, LAITON).stries(.012, -.01, .034, 6, .017, .33, .036, 0x3a2412).fin(0, .11, -.1, .03, .006, .2, N, { mat: 6 });
    B.prof([[.1, .02], [-.24, .02], [-.24, .105], [.07, .105], [.1, .085]], .04, G, 6, { b: .006 }).prof([[-.03, .01], [.03, .01], [.075, -.12], [.02, -.13]], .034, B1, 1, { b: .01 }).pontet(-.08, -.03);
    B.prof([[-.24, .025], [-.46, .03], [-.46, .078], [-.24, .088]], .044, B2, 1, { b: .012 }).tube(.014, -.24, -.5, B2, 1, { y: .1, seg: 8 }).tube(.008, -.24, -.56, G, 6, { y: .1 });
    B.canon(.012, -.46, -.7).prof([[-.7, .045], [-.78, .04], [-.78, .08], [-.7, .075]], .026, G, 6).disque(.007, HAUT, -.781, 0x060607).prof([[-.53, .07], [-.56, .07], [-.56, .13], [-.545, .135], [-.53, .13]], .014, G, 6);
    B.prof([[.1, .095], [.42, .05], [.44, -.04], [.4, -.045], [.2, .01], [.1, .025]], .036, B1, 1, { b: .012 }).fin(0, .0, .44, .04, .1, .014, N).prof([[.02, .105], [.05, .105], [.05, .125], [.035, .13], [.02, .125]], .014, G, 6);
    B.sur("k").boite(.024, .08, -.05, .01, .014, .06, AC, { mat: 6 }).boule(.008, .034, .08, -.05, N).sur("c").chargeur(-.14, .022, .22, OR, { courbe: .32, d: .056, mat: 6, pied: G });
  } },
  sirocco: { bout: .58, av: .3, p: .32, ej: [.024, .09, .2], course: .04, dessin(B) {
    B.carcasse(.4, .12, .02, .12, .046).sangle(-.36, .035).sangle(.42, .0).vis(-.2, .05, .05, .005).vis(-.32, .06, .05, .005).fin(-.0245, .06, .0, .003, .03, .05, 0x343a26).fin(.0245, .06, .0, .003, .03, .05, 0x343a26);
    B.prof([[.44, -.03], [.44, .1], [.36, .125], [-.3, .125], [-.38, .095], [-.38, .035], [-.1, .02], [-.05, -.02], [.06, -.02], [.1, .02], [.18, .02], [.2, -.03]], .046, OL, 0, { b: .012 });
    B.poignee(.0, N, .034, .13).prof([[-.05, -.02], [-.1, .02], [-.11, -.075], [.02, -.1], [.03, -.085], [-.085, -.06]], .012, N, 6).fin(0, -.02, -.03, .007, .03, .008, AC, { mat: 6, rx: -.35 });
    B.canon(.011, -.38, -.56).tube(.017, -.5, -.58, N, 6).disque(.007, HAUT, -.581, 0x060607).rail(.3, -.28, .129).viseur(-.02, .133).fin(0, .035, .445, .05, .14, .012, 0x0b0c0e);
    if (B.q) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.boite(s * .0235, .075, -.2 - i * .04, .002, .03, .016, 0x0b0c0e, { rx: .5 });
    B.sur("k").boite(.026, .09, .2, .008, .014, .05, AC, { mat: 6 }).sur("c").chargeur(.3, -.025, .19, N, { courbe: .12, d: .058 });
  } },
  tramontane: { bout: .86, av: .42, p: .3, ej: [.022, .088, -.1], course: .05, dessin(B) {
    B.carcasse(.1, -.27, .02, .115, .04).sangle(-.58, .035).sangle(.42, .02).vis(.12, .08, .03, .006).vis(.12, .01, .024, .005).fin(0, .135, -.44, .03, .004, .03, N);
    B.prof([[.1, .02], [-.27, .02], [-.27, .105], [-.22, .115], [.08, .115], [.1, .09]], .04, SA, 6, { b: .007 }).poignee(.0, N, .034, .145).pontet(-.085, -.03);
    B.tube(.027, -.27, -.6, SA, 6, { seg: 8 }); if (B.q) for (let i = 0; i < 6; i++) for (const a of [0, 1.57, 3.14, 4.71]) B.boite(Math.cos(a + .78) * .026, HAUT + Math.sin(a + .78) * .026, -.31 - i * .05, .01, .01, .03, 0x0b0c0e, { rz: a + .78 });
    B.canon(.0105, -.6, -.8).frein(.016, -.79, .07, G).rail(.08, -.58, .119, N).viseur(-.06, .123).tube(.012, -.5, -.56, N, 6, { y: .135 }).disque(.009, .135, -.561, 0xd8f0ff, 7);
    B.barre([0, .08, .1], [0, .08, .4], .012, G).prof([[.36, .1], [.44, .1], [.44, -.05], [.4, -.05], [.38, .04]], .034, N, 0, { b: .009 }).barre([0, .01, .12], [0, -.03, .4], .008, G).prof([[.2, .1], [.34, .105], [.34, .125], [.2, .12]], .03, N, 0, { b: .008 });
    B.sur("k").boite(.024, .088, -.08, .008, .012, .05, AC, { mat: 6 }).sur("c").chargeur(-.15, .022, .13, G, { d: .055 });
  } },
  noroit: { bout: .82, av: .36, p: .3, ej: [.022, .085, -.08], course: .045, discret: true, dessin(B) {
    B.carcasse(.1, -.24, .02, .105, .04).sangle(-.42, .035).sangle(.38, .0).vis(-.34, .065, .046, .005).vis(.29, .08, .03, .005);
    B.prof([[.1, .02], [-.24, .02], [-.24, .105], [.08, .105], [.1, .085]], .04, BL, 6, { b: .007 }).poignee(.0).pontet(-.085, -.03).prof([[-.24, .03], [-.44, .036], [-.44, .09], [-.24, .098]], .042, N, 0, { b: .012 });
    B.prof([[-.3, .03], [-.34, .03], [-.36, -.07], [-.33, -.075]], .026, N, 0, { b: .008 }).tube(.0105, -.44, -.5, G).silencieux(.024, -.49, .32, N).rail(.07, -.42, .109, N).lunette(.02, -.2, .15, .014, N, { cloche: .05, verre: 0x9ad0ff });
    B.prof([[.1, .09], [.3, .09], [.3, .07], [.1, .06]], .026, N, 0).prof([[.28, .1], [.38, .1], [.4, -.04], [.36, -.045], [.33, .04], [.28, .05]], .034, N, 0, { b: .009 });
    B.sur("k").boite(.024, .08, -.06, .008, .012, .045, AC, { mat: 6 }).sur("c").chargeur(-.14, .022, .17, G, { courbe: .08, d: .045 });
  } },
  /* ---------- Fusils à pompe ---------- */
  pompe: { bout: .72, av: .42, p: .3, ej: [.024, .08, -.06], course: .1, dessin(B) {
    B.carcasse(.1, -.22, .02, .1, .042, { sansFenetre: 1 }).sangle(-.6, .02).sangle(.44, -.06).vis(.2, .03, .042, .005, LAITON).stries(.14, .03, .038, 5, .014, 1.1, .03, 0x3a2412).fin(0, .104, -.06, .012, .006, .2, N, { mat: 6 }).fin(0, .0, -.06, .03, .004, .1, 0x101216);
    B.prof([[.1, .02], [-.22, .02], [-.22, .1], [.06, .1], [.1, .075]], .042, G, 6, { b: .008 }).pontet(-.07, -.02).canon(.015, -.22, -.72).tube(.014, -.22, -.62, G, 6, { y: .028 }).boite(0, .045, -.6, .012, .03, .02, G, { mat: 6 }).boule(.005, 0, .08, -.7, LAITON);
    B.prof([[.1, .085], [.2, .07], [.46, .035], [.48, -.065], [.44, -.07], [.24, -.02], [.12, -.04], [.04, -.03], [.03, .02], [.1, .02]], .038, B1, 1, { b: .013 }).fin(0, -.015, .485, .042, .11, .014, 0x0b0c0e).fin(.0225, .06, -.06, .003, .03, .07, 0x0b0c0e);
    B.sur("k").tube(.027, -.3, -.5, B1, 1, { y: .03, seg: 10 }); if (B.q) for (let i = 0; i < 6; i++) B.tube(.029, -.32 - i * .03, -.332 - i * .03, 0x4a2d18, 1, { y: .03, seg: 10 });
    B.sur("m").tube(.011, .0, -.06, RO, 0, { y: 0, seg: 8 }).tube(.0115, .0, .012, LAITON, 6, { y: 0, seg: 8 }).sur("c");
  } },
  ecume: { bout: .62, av: .36, p: .3, ej: [0, .09, -.1], course: 0, pivot: [0, .03, -.2], dessin(B) {
    B.vis(-.16, .05, .054, .006, G).vis(-.05, .03, .054, .004, G).vis(.04, .05, .054, .004, G).stries(.12, .03, .04, 6, .014, 1.2, .03, 0x5c3a1c).sangle(-.4, .03).sangle(.42, -.075); for (const s of [-1, 1]) B.fin(s * .0255, .06, -.08, .002, .05, .1, 0xc6ccd6, { mat: 6 }).fin(s * .0262, .06, -.08, .002, .02, .05, 0x7c8492, { mat: 6 });
    B.prof([[.1, .015], [-.2, .015], [-.2, .1], [.02, .105], [.1, .07]], .05, AC, 6, { b: .008 }).pontet(-.075, -.015, -.045, AC).fin(0, -.02, -.03, .007, .03, .008, G, { mat: 6, rx: -.35 }).prof([[.03, .104], [.07, .1], [.05, .118], [.035, .118]], .012, G, 6);
    B.prof([[.1, .07], [.18, .06], [.44, .02], [.46, -.08], [.42, -.085], [.22, -.03], [.1, -.045], [.04, -.03], [.04, .015], [.1, .015]], .04, B2, 1, { b: .014 }).prof([[-.2, .02], [-.42, .03], [-.42, .06], [-.2, .06]], .046, B2, 1, { b: .014 });
    B.sur("k"); for (const s of [-1, 1]) B.canon(.016, -.19, -.62, G, { x: s * .0165, y: .078 }); B.prof([[-.2, .09], [-.62, .09], [-.62, .1], [-.2, .104]], .012, G, 6).boule(.005, 0, .108, -.6, LAITON).prof([[-.2, .05], [-.6, .058], [-.6, .068], [-.2, .068]], .008, G, 6);
    B.sur("m"); for (const s of [-1, 1]) B.tube(.012, -.14, -.2, RO, 0, { x: s * .0165, y: .078, seg: 8 }).tube(.0125, -.14, -.128, LAITON, 6, { x: s * .0165, y: .078, seg: 8 }); B.sur("c");
  } },
  houle: { bout: .66, av: .4, p: .3, ej: [.024, .085, -.08], course: .05, dessin(B) {
    B.carcasse(.1, -.26, .02, .11, .046).sangle(-.48, .03).sangle(.38, .05).vis(-.36, .06, .054, .005).vis(-.46, .06, .054, .005).vis(.3, .07, .038, .005);
    B.prof([[.1, .02], [-.26, .02], [-.26, .11], [.08, .11], [.1, .09]], .046, N, 6, { b: .008 }).poignee(.0, N, .036).pontet(-.085, -.03).prof([[-.26, .02], [-.5, .028], [-.5, .1], [-.26, .11]], .05, G, 0, { b: .012 });
    if (B.q) for (let i = 0; i < 4; i++) for (const s of [-1, 1]) B.boite(s * .0255, .065, -.31 - i * .05, .002, .04, .022, 0x0b0c0e);
    B.canon(.017, -.5, -.63).tube(.022, -.6, -.66, N, 6).disque(.012, HAUT, -.661, 0x060607).rail(.07, -.48, .114).mire(-.47, .05, .122).prof([[-.33, .02], [-.4, .02], [-.42, -.07], [-.37, -.075]], .03, N, 0, { b: .008 });
    B.prof([[.1, .04], [.34, .04], [.4, -.03], [.4, .1], [.1, .1]], .034, N, 0, { b: .01 }).fin(0, .035, .405, .038, .14, .012, 0x0b0c0e);
    B.sur("k").boite(.026, .085, -.08, .008, .014, .06, AC, { mat: 6 }).sur("c").tambour(-.15, -.05, .075, .05, G).sur("m").boite(0, .0, -.15, .032, .05, .05, N, { mat: 6 }).sur("c");
  } },
  recif: { bout: .9, av: .44, p: .3, ej: [.024, .08, -.06], course: .1, dessin(B) {
    B.carcasse(.1, -.24, .02, .1, .04, { sansFenetre: 1 }).sangle(-.68, .025).sangle(.42, .0).vis(.36, .03, .04, .005).stries(.16, -.0, .036, 6, .014, .35, .034, 0x30351f).fin(0, .0, -.06, .03, .004, .1, 0x101216);
    B.prof([[.1, .02], [-.24, .02], [-.24, .1], [.06, .1], [.1, .075]], .04, N, 6, { b: .008 }).pontet(-.07, -.02).canon(.014, -.24, -.9, G).tube(.013, -.24, -.7, G, 6, { y: .03 }).boite(0, .045, -.69, .012, .03, .02, G, { mat: 6 }).tube(.02, -.82, -.9, N, 6).rail(.04, -.2, .104).mire(-.86, .0, .078);
    B.prof([[.1, .085], [.18, .075], [.44, .06], [.46, -.05], [.42, -.055], [.3, .0], [.26, .03], [.17, .01], [.2, -.1], [.14, -.11], [.06, -.03], [.03, .02], [.1, .02]], .036, OL, 0, { b: .012 }).fin(0, .005, .465, .04, .11, .014, 0x0b0c0e);
    B.sur("k").prof([[-.32, .0], [-.52, .0], [-.52, .055], [-.32, .055]], .05, OL, 0, { b: .014 }); if (B.q) for (let i = 0; i < 5; i++) for (const s of [-1, 1]) B.boite(s * .0255, .028, -.35 - i * .035, .002, .034, .012, 0x0b0c0e);
    B.sur("m").tube(.011, .0, -.06, 0x2a6a3a, 0, { y: 0, seg: 8 }).tube(.0115, .0, .012, LAITON, 6, { y: 0, seg: 8 }).sur("c");
    if (B.q) for (let i = 0; i < 4; i++) B.tube(.011, .15 + i * .03, .15 + i * .03 + .001, RO, 0, { x: .024, y: .05, seg: 6 }).boite(.024, .05, .2 + i * .028, .018, .05, .022, i % 2 ? RO : 0x2a6a3a);
  } },
  /* ---------- Fusils de précision ---------- */
  sniper: { bout: 1.16, av: .42, p: .3, ej: [.024, .085, -.04], course: .09, dessin(B) {
    B.carcasse(.12, -.26, .03, .09, .046, { sansFenetre: 1 }).vis(.3, .03, .05, .006).vis(-.4, .045, .05, .005).stries(.03, -.04, .046, 6, .014, .4, .036, 0x30351f).fin(.0235, .075, -.04, .002, .018, .07, 0x101216).fin(0, .0, -.17, .034, .006, .09, N);
    B.prof([[.44, -.06], [.46, .06], [.3, .085], [.1, .1], [-.5, .06], [-.56, .03], [-.3, .02], [-.1, .015], [-.02, -.03], [.03, -.12], [.09, -.13], [.11, -.04], [.2, -.01], [.32, -.02]], .046, OL, 0, { b: .014 });
    B.tube(.019, .12, -.26, G, 6).canon(.0125, -.26, -1.08, G, { r1: .01 }).frein(.017, -1.07, .09, N).pontet(-.08, -.02, -.04).fin(0, .04, .465, .05, .13, .014, 0x0b0c0e).prof([[.18, .1], [.36, .1], [.36, .12], [.2, .125]], .03, N, 0, { b: .008 });
    B.lunette(.06, -.3, .152, .017, N).bipied(-.48, .03, N).sangle(-.52, .04).sangle(.4, -.03);
    B.sur("k").tube(.008, .12, .0, AC, 6).barre([.012, .06, .1], [.055, .035, .1], .006, AC).boule(.012, .06, .03, .1, N).sur("c").chargeur(-.17, .018, .06, N, { d: .07, w: .03 });
  } },
  vigie: { bout: 1.0, av: .44, p: .3, ej: [.022, .088, -.1], course: .05, dessin(B) {
    B.carcasse(.1, -.28, .02, .118, .042).sangle(-.58, .04).sangle(.42, .02).vis(-.44, .065, .048, .005).vis(.3, .07, .038, .006).vis(.3, .125, .034, .005);
    B.prof([[.1, .02], [-.28, .02], [-.28, .108], [-.22, .118], [.08, .118], [.1, .095]], .042, N, 6, { b: .007 }).poignee(.0, N, .036, .15).pontet(-.085, -.03).prof([[-.28, .026], [-.6, .034], [-.6, .095], [-.28, .104]], .044, G, 0, { b: .011 });
    if (B.q) for (let i = 0; i < 6; i++) B.boite(0, .03, -.32 - i * .045, .046, .008, .03, 0x0b0c0e);
    B.canon(.012, -.6, -.92, G).frein(.018, -.91, .09, N).rail(.08, -.58, .122).lunette(.04, -.26, .168, .016, N, { cloche: .08, verre: 0xf0a868 });
    B.prof([[.1, .035], [.26, .03], [.42, -.055], [.44, .1], [.3, .11], [.1, .1]], .034, N, 0, { b: .01 }).prof([[.2, -.02], [.38, -.045], [.36, .0], [.24, .01]], .012, 0x060607, 0).prof([[.22, .11], [.38, .112], [.38, .135], [.24, .135]], .03, G, 0, { b: .009 }).bipied(-.56, .03, N, false);
    B.sur("k").boite(.024, .09, -.08, .008, .012, .05, AC, { mat: 6 }).sur("c").chargeur(-.16, .022, .15, G, { d: .062, w: .028 });
  } },
  zenith: { ech: .8, bout: 1.34, av: .46, p: .3, ej: [.03, .09, -.06], course: .11, dessin(B) {
    B.carcasse(.14, -.34, .01, .12, .056).vis(.47, .1, .054, .007).vis(.47, -.04, .054, .007).vis(.3, .12, .04, .006).vis(-.17, .16, .016, .006).sangle(-.6, .035).fin(0, .03, .505, .054, .2, .012, 0x101216);
    B.prof([[.14, .01], [-.34, .01], [-.34, .12], [.1, .12], [.14, .09]], .056, G, 6, { b: .01 }).poignee(.02, N, .038, .15).pontet(-.07, -.01).tube(.03, -.34, -.62, N, 6, { seg: 6 });
    if (B.q) for (let i = 0; i < 5; i++) B.tube(.031, -.38 - i * .05, -.4 - i * .05, 0x0b0c0e, 6, { seg: 6 });
    B.canon(.017, -.62, -1.2, G, { r1: .015 }).prof([[-1.2, .02], [-1.34, .02], [-1.34, .1], [-1.2, .1]], .07, N, 6, { b: .01 }).disque(.011, HAUT, -1.341, 0x060607); if (B.q) for (const z of [-1.24, -1.3]) B.boite(0, HAUT, z, .074, .03, .028, 0x060607);
    B.barre([0, .1, .14], [0, .1, .46], .014, G).barre([0, .03, .14], [0, .03, .46], .014, G).prof([[.44, .13], [.5, .13], [.5, -.07], [.44, -.07]], .05, N, 0, { b: .012 }).prof([[.22, .1], [.4, .1], [.4, .145], [.22, .145]], .036, N, 0, { b: .01 }).prof([[.32, .03], [.38, .03], [.4, -.09], [.36, -.09]], .02, N, 6);
    B.rail(.1, -.32, .124).lunette(.1, -.3, .18, .02, N, { cloche: .11 }).bipied(-.58, .02, G).prof([[-.14, .12], [-.2, .12], [-.2, .2], [-.14, .2]], .012, G, 6);
    B.sur("k").tube(.011, .14, -.02, AC, 6).barre([.014, .06, .11], [.07, .06, .11], .007, AC).boule(.014, .078, .06, .11, N).sur("c").chargeur(-.16, .012, .1, N, { d: .11, w: .04 });
  } },
  boussole: { bout: .94, av: .4, p: .3, ej: [.02, .1, -.06], course: .07, dessin(B) {
    B.vis(-.14, .05, .038, .005, G).vis(.04, .045, .038, .005, G).vis(-.02, .07, .038, .004, G).sangle(-.48, .03).sangle(.44, -.06).stries(.13, .04, .036, 6, .014, 1.15, .03, 0x3a2412).fin(.0175, .075, -.1, .002, .012, .06, 0xa8842f, { mat: 6 }).fin(0, .104, -.08, .01, .005, .2, 0xa8842f, { mat: 6 });
    B.prof([[.1, .025], [-.2, .025], [-.2, .1], [.04, .1], [.1, .08]], .034, LAITON, 6, { b: .007 }).prof([[.1, .085], [.2, .07], [.46, .03], [.48, -.07], [.44, -.075], [.24, -.02], [.1, .025]], .036, B1, 1, { b: .013 }).fin(0, -.02, .485, .04, .11, .014, AC, { mat: 6 });
    B.prof([[-.2, .028], [-.5, .034], [-.5, .07], [-.2, .074]], .038, B1, 1, { b: .013 }).canon(.012, -.2, -.94, G, { seg: 8 }).tube(.011, -.2, -.86, G, 6, { y: .034 }).boite(0, .047, -.5, .03, .05, .014, AC, { mat: 6 }).boite(0, .047, -.84, .026, .046, .012, AC, { mat: 6 });
    B.mire(-.92, -.16, .07, G).prof([[-.14, .1], [-.18, .1], [-.2, .14], [-.16, .13]], .008, G, 6).prof([[.06, .096], [.09, .09], [.085, .12], [.07, .125]], .01, G, 6).fin(.0175, .06, -.06, .002, .03, .08, 0x3a2a12);
    B.sur("k").prof([[-.06, .02], [-.07, -.02], [.04, -.05], [.16, -.06], [.2, -.03], [.16, .0], [.14, -.035], [.05, -.03], [-.03, .0], [-.03, .02]], .012, AC, 6, { b: .004 });
    B.sur("m").tube(.0055, .0, -.05, LAITON, 6, { y: 0, seg: 8 }).tube(.0035, -.05, -.065, 0xb87333, 6, { y: 0, r1: .001, seg: 8 }).sur("c");
  } },
  /* ---------- Mitraillettes ---------- */
  mitraillette: { bout: .5, av: .27, p: .32, ej: [.022, .085, -.06], course: .04, dessin(B) {
    B.carcasse(.1, -.3, .02, .112, .04).sangle(-.28, .04).vis(.355, .09, .046, .005).vis(.355, -.01, .046, .005).vis(-.23, -.0, .034, .004);
    B.prof([[.1, .02], [-.3, .02], [-.3, .1], [-.26, .112], [.08, .112], [.1, .09]], .04, N, 6, { b: .008 }).poignee(.0).pontet(-.085, -.03).prof([[-.2, .02], [-.26, .02], [-.28, -.085], [-.23, -.09]], .03, N, 0, { b: .009 });
    B.canon(.0105, -.3, -.42).tube(.019, -.3, -.4, G, 6, { creux: true }).frein(.015, -.42, .06, N).rail(.07, -.28, .116).viseur(-.05, .12);
    if (B.q) for (let i = 0; i < 3; i++) for (const s of [-1, 1]) B.boite(s * .0205, .06, -.33 - i * .022, .004, .016, .012, 0x060607);
    B.barre([.014, .09, .1], [.014, .09, .36], .006, G).barre([-.014, .09, .1], [-.014, .09, .36], .006, G).prof([[.34, .105], [.37, .105], [.37, -.03], [.34, -.03]], .04, N, 0, { b: .008 });
    B.sur("k").boite(-.024, .09, -.2, .012, .012, .02, AC, { mat: 6 }).sur("c").chargeur(-.13, .022, .2, G, { d: .036, w: .022 });
  } },
  bourdon: { bout: .34, av: .2, p: .36, ej: [.024, .1, -.02], course: .03, dessin(B) {
    B.carcasse(.12, -.2, .0, .13, .044).stries(-.005, -.02, .038, 6, .015, .1, .04).vis(.3, .09, .054, .005).vis(.3, .05, .054, .005).vis(-.16, .03, .05, .005).sangle(.11, .12);
    B.prof([[.12, .0], [-.2, .0], [-.2, .13], [.12, .13]], .044, G, 6, { b: .01 }).prof([[-.025, .0], [.035, .0], [.05, -.12], [-.01, -.12]], .038, N, 0, { b: .009 }).pontet(-.08, -.028, -.035);
    B.canon(.011, -.2, -.26, AC).tube(.02, -.2, -.34, N, 6, { y: .06 }).disque(.008, HAUT, -.341, 0x060607).fin(0, .135, -.04, .02, .01, .2, N).mire(-.18, .1, .134).prof([[-.12, .0], [-.17, .0], [-.2, -.06], [-.15, -.065]], .012, OR, 0);
    B.prof([[.12, .12], [.14, .13], [.3, .13], [.3, .12]], .006, AC, 6, { x: .02 }).prof([[.12, .12], [.14, .13], [.3, .13], [.3, .12]], .006, AC, 6, { x: -.02 }).prof([[.29, .135], [.31, .135], [.31, .04], [.29, .04]], .05, AC, 6);
    B.sur("k").boite(0, .14, .02, .02, .016, .024, AC, { mat: 6 }).sur("c").chargeur(.005, -.11, .16, N, { d: .034, w: .022 });
  } },
  averse: { bout: .56, av: .3, p: .32, ej: [.022, .07, -.04], course: .035, sortie: [-.25, .5, .55], dessin(B) {
    B.carcasse(.1, -.34, .015, .09, .042).sangle(-.32, .03).sangle(.32, -.0).vis(.02, .125, .08, .006).vis(-.27, .125, .08, .006).fin(0, .164, -.12, .01, .006, .3, G, { mat: 6 });
    B.prof([[.1, .015], [-.34, .015], [-.34, .09], [.08, .09], [.1, .07]], .042, BL, 0, { b: .01 }).poignee(.0).pontet(-.085, -.03).prof([[-.2, .015], [-.3, .015], [-.3, -.02], [-.2, -.03]], .036, BL, 0, { b: .01 });
    B.canon(.01, -.34, -.5).silencieux(.018, -.4, .16, G).mire(-.33, .0, .14);
    B.prof([[.1, .08], [.22, .08], [.34, .02], [.36, -.06], [.32, -.06], [.28, .0], [.1, .03]], .034, N, 0, { b: .01 }).prof([[.16, .03], [.3, .0], [.26, .05], [.16, .06]], .036, 0x060607, 0);
    B.sur("m").tube(.036, .06, -.3, N, 6, { y: .125, seg: 12 }).tube(.037, .04, .02, G, 6, { y: .125, seg: 12 }).tube(.037, -.26, -.28, G, 6, { y: .125, seg: 12 }).disque(.03, .125, .0605, G, 6, true).sur("k").boite(.024, .07, -.04, .008, .012, .04, AC, { mat: 6 }).sur("c");
  } },
  /* ---------- Armes lourdes ---------- */
  lance: { bout: .74, av: .36, p: .3, ej: [0, 0, 0], course: 0, dessin(B) {
    B.vis(.2, .06, .06, .006).vis(.3, .03, .06, .006).vis(-.02, -.02, .042, .005).sangle(.3, -.05).sangle(-.5, -.01); if (B.q) for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4; B.boite(Math.cos(a) * .076, HAUT + Math.sin(a) * .076, -.02, .012, .004, .16, 0x1b2230, { rz: a + Math.PI / 2, mat: 6 }); B.A.c.add(new T.CylinderGeometry(.005, .005, .012, 6).rotateX(Math.PI / 2), AC, new T.Matrix4().makeTranslation(Math.cos(a) * .088, HAUT + Math.sin(a) * .088, -.63), 6); }
    B.tube(.075, .1, -.66, 0x2c3545, 6, { seg: 16 }).tube(.092, -.62, -.74, N, 6, { seg: 16 }).tube(.07, -.739, -.741, 0x06080a, 0, { seg: 16 }).tube(.086, -.16, -.23, TQ, 7, { seg: 16 }).tube(.086, -.4, -.45, TQ, 7, { seg: 16 }).boule(.058, 0, HAUT, -.7, 0x8ffff0, 7);
    B.poignee(-.02, N, .036, .15).pontet(-.1, -.045, -.04).prof([[-.33, .0], [-.39, .0], [-.41, -.1], [-.36, -.105]], .034, N, 0, { b: .01 }).prof([[.1, .0], [.3, .0], [.34, -.07], [.34, .12], [.1, .13]], .05, 0x2c3140, 0, { b: .014 });
    B.rail(-.1, -.4, .14).viseur(-.2, .144).barre([.05, .1, -.5], [.085, .14, -.1], .008, TQ, 7).barre([-.05, .1, -.5], [-.085, .14, -.1], .008, TQ, 7);
    B.sur("m").tube(.05, .06, .2, TQ, 7, { y: .17, seg: 10 }).tube(.054, .04, .07, N, 6, { y: .17, seg: 10 }).tube(.054, .19, .22, N, 6, { y: .17, seg: 10 }).sur("c");
  } },
  tonnerre: { bout: 1.0, av: .46, p: .3, ej: [.03, .08, -.1], course: .05, sortie: [-.5, -.75, 0], dessin(B) {
    B.carcasse(.14, -.36, .01, .135, .054).sangle(-.58, .04).sangle(.44, .0).vis(-.46, .07, .058, .006).vis(-.56, .07, .058, .006).vis(.3, .06, .046, .006).fin(0, .14, -.02, .03, .008, .12, N, { mat: 6 });
    B.prof([[.14, .01], [-.36, .01], [-.36, .12], [-.3, .135], [.1, .135], [.14, .1]], .054, G, 6, { b: .009 }).poignee(.0, N, .038, .15).pontet(-.09, -.03).prof([[-.36, .03], [-.6, .036], [-.6, .1], [-.36, .112]], .05, N, 0, { b: .012 });
    B.canon(.015, -.36, -.92, G).tube(.021, -.6, -.82, N, 6, { creux: true, seg: 10 }); if (B.q) for (let i = 0; i < 5; i++) B.tube(.0215, -.62 - i * .04, -.635 - i * .04, 0x060607, 6, { seg: 10 });
    B.frein(.022, -.9, .1, N).prof([[-.2, .135], [-.3, .135], [-.3, .16], [-.2, .16]], .05, N, 6).rail(.08, -.18, .139).mire(-.58, .06, .14).barre([0, .16, -.46], [0, .2, -.3], .008, G).barre([0, .2, -.3], [0, .2, -.2], .011, N).barre([0, .2, -.2], [0, .16, -.1], .008, G);
    B.prof([[.14, .1], [.44, .1], [.46, -.05], [.4, -.05], [.3, .02], [.14, .02]], .04, N, 0, { b: .012 }).fin(0, .025, .465, .044, .15, .012, 0x0b0c0e).bipied(-.62, .03, G);
    B.sur("k").boite(.03, .09, -.1, .01, .014, .06, AC, { mat: 6 }).sur("m").boite(0, -.07, -.2, .11, .15, .15, OL, { mat: 6 }).boite(0, .01, -.2, .115, .012, .155, 0x343a26, { mat: 6 }).boite(.03, .03, -.2, .05, .04, .06, LAITON, { mat: 6 }); if (B.q) for (const s of [-1, 1]) B.boite(s * .056, -.07, -.2, .004, .1, .1, 0x343a26);
    B.sur("c");
  } },
  typhon: { ech: .8, bout: .9, av: .4, p: .3, ej: [0, 0, 0], course: 0, dessin(B) {
    B.vis(-.02, -.01, .042, .005).vis(.16, -.02, .058, .005).sangle(.36, .0).sangle(-.42, .0); if (B.q) { for (let i = 0; i < 10; i++) { const a = i * Math.PI / 5; B.A.c.add(new T.CylinderGeometry(.005, .005, .01, 6).rotateX(Math.PI / 2), AC, new T.Matrix4().makeTranslation(Math.cos(a) * .09, HAUT + Math.sin(a) * .09, -.69), 6); } for (const z of [-.2, -.55, .2]) B.tube(.0595, z, z - .008, 0x343a26, 6, { seg: 16 }); B.boite(.058, .06, -.25, .003, .03, .1, 0xd8c060).boite(.059, .06, -.25, .003, .008, .08, 0x101216); }
    B.tube(.058, .46, -.7, OL, 6, { seg: 16 }).tube(.08, -.66, -.9, OL, 6, { r1: .095, seg: 16 }).tube(.065, -.898, -.9, 0x06080a, 0, { seg: 16 }).tube(.085, .4, .62, OL, 6, { r1: .1, seg: 16 }).tube(.07, .619, .621, 0x06080a, 0, { seg: 16 }).tube(.063, .05, -.02, N, 6, { seg: 16 }).tube(.063, -.4, -.46, N, 6, { seg: 16 }).tube(.063, .3, .34, SA, 6, { seg: 16 });
    B.poignee(-.02, N, .036, .15).pontet(-.1, -.045, -.04).prof([[-.3, .0], [-.36, .0], [-.38, -.1], [-.33, -.105]], .034, N, 0, { b: .01 }).prof([[.1, .0], [.22, .0], [.24, -.06], [.1, -.04]], .05, N, 0, { b: .012 });
    B.prof([[-.1, .11], [-.3, .11], [-.3, .22], [-.26, .24], [-.14, .24], [-.1, .22]], .03, N, 6, { x: -.07, b: .008 }).disque(.012, .2, -.301, VERRE, 5, false, -.07).fin(.06, .09, .2, .012, .05, .16, SA);
    B.sur("m").tube(.045, -.6, -.86, 0x8a8f98, 6, { seg: 12 }).tube(.045, -.86, -.98, RO, 6, { r1: .004, seg: 12 }); if (B.q) for (const a of [0, 1.57, 3.14, 4.71]) B.boite(Math.cos(a) * .05, HAUT + Math.sin(a) * .05, -.62, .03, .004, .06, G, { rz: a }); B.sur("c");
  } },
};

// Échelle : les armes longues sont ramenées à une taille réaliste par rapport au personnage ; les repères suivent.
for (const k in FICHES) { const F = FICHES[k], e = F.ech = F.ech || (F.av < .1 ? 1 : .85); F.bout *= e; F.av *= e; F.course *= e; F.h = HAUT * e; F.ej = F.ej.map((v) => v * e); if (F.pivot) F.pivot = F.pivot.map((v) => v * e); }
// Géométries : entier(k) pour une arme tenue par un autre ou posée au sol, pieces(k) pour la vue à la première personne.
const cache = { haut: {}, bas: {}, pieces: {} };
export function armeEntiere(k, simple = false) { const C = simple ? cache.bas : cache.haut; if (!C[k]) { const B = new Bati(simple ? 0 : 1); FICHES[k].dessin(B); C[k] = B.tout().scale(FICHES[k].ech, FICHES[k].ech, FICHES[k].ech); } return C[k]; }
export function armePieces(k) { if (!cache.pieces[k]) { const B = new Bati(1); FICHES[k].dessin(B); const P = cache.pieces[k] = B.geo(), e = FICHES[k].ech; for (const n in P) P[n]?.scale(e, e, e); } return cache.pieces[k]; }

// Objets : fumigène, charge collante, roquette en vol.
export function objets(q = 1) {
  const f = new Bati(q); f.tube(.055, -.11, .11, 0x5d6672, 6, { y: 0, seg: 10 }).tube(.058, .05, .09, 0xd9dde2, 6, { y: 0, seg: 10 }).tube(.03, .11, .15, N, 6, { y: 0, seg: 8 }).boite(.04, 0, .1, .012, .03, .12, AC, { mat: 6 });
  const m = new Bati(q); m.A.c.add(new T.CylinderGeometry(.16, .18, .07, 14), 0x3b4130, new T.Matrix4().makeTranslation(0, .035, 0), 6); m.A.c.add(new T.CylinderGeometry(.06, .06, .03, 10), N, new T.Matrix4().makeTranslation(0, .08, 0), 6); m.A.c.add(new T.SphereGeometry(.025, 8, 6), 0xff3a22, new T.Matrix4().makeTranslation(0, .1, 0), 7); for (let i = 0; i < 4; i++) m.boite(Math.cos(i * 1.57) * .15, .02, Math.sin(i * 1.57) * .15, .05, .03, .05, N, { ry: -i * 1.57 });
  const r = new Bati(q); r.tube(.05, .25, -.2, 0x8a8f98, 6, { seg: 10 }).tube(.05, -.2, -.36, RO, 6, { r1: .004, seg: 10 }).tube(.035, .25, .3, N, 6, { seg: 8 }); for (const a of [0, 1.57, 3.14, 4.71]) r.boite(Math.cos(a) * .06, HAUT + Math.sin(a) * .06, .2, .05, .004, .1, G, { rz: a }); r.A.c.p.forEach((_, i, p) => { if (i % 3 === 1) p[i] -= HAUT; });
  return { fumi: f.tout().rotateX(Math.PI / 2), mine: m.tout(), fusee: r.tout() };
}

/* ---------- Première personne : arme en trois pièces animées ---------- */
export function armeMain(k, mat, geo) {
  const P = geo ? { c: geo } : armePieces(k), g = new T.Group(); g.pieces = {};
  for (const n of "cmk") if (P[n]) { const m = new T.Mesh(P[n], mat); m.frustumCulled = false; g.add(m); g.pieces[n] = m; }
  g.visible = false; return g;
}
const lisse = (u) => u * u * (3 - 2 * u), entre = (u, a, b) => Math.max(0, Math.min(1, (u - a) / (b - a)));
// Fait tourner une pièce autour d'une charnière [x, y, z] parallèle à l'axe x.
const pivote = (m, P, rx, dz = 0) => { const c = Math.cos(rx), s = Math.sin(rx); m.rotation.x = rx; m.position.set(0, P[1] - (P[1] * c - P[2] * s) - dz * s, P[2] - (P[1] * s + P[2] * c) + dz * c); };
const POSE = { y: 0, rx: 0, ry: 0, rz: 0, main: 0, gx: 0, gy: 0, gz: 0, gr: 0 }; // gx gy gz : déplacement de la main gauche avec le chargeur ; gr : part de la main partie du garde-main vers le chargeur
// Place les pièces mobiles selon le tir, le rechargement et l'inspection ; renvoie le mouvement d'ensemble de l'arme.
// p : le joueur (shotT, load) ; ins : avancement de l'inspection de 0 à 1 (ou -1) ; mag : cartouches restantes.
export function animeArme(g, k, G, p, ins = -1, mag = 1) {
  const F = FICHES[k], o = POSE; o.y = o.rx = o.ry = o.rz = o.main = o.gx = o.gy = o.gz = o.gr = 0; if (!F) return o;
  const { m, k: K } = g.pieces, t = p.shotT, cad = 1 / G.rate, u = p.load > 0 ? 1 - Math.min(1, p.load / G.load) : -1, geste = G.geste;
  const mode = G.un ? "une" : geste === "bascule" || geste === "barillet" || geste === "orbe" || geste === "roquette" ? geste : "chargeur";
  if (K) { K.position.set(0, 0, 0); K.rotation.set(0, 0, 0); }
  if (m) { m.position.set(0, 0, 0); m.rotation.set(0, 0, 0); m.visible = mode === "roquette" ? mag > 0 : mode !== "une" && mode !== "bascule"; }
  // Tir : culasse, pompe, verrou ou levier.
  if (K && F.course) {
    if (geste === "verrou") { const s = Math.sin(entre(t, .2, Math.min(.8, cad * .8)) * Math.PI), a = -1 * Math.min(1, s * 2.5); K.rotation.z = a; K.position.set(F.h * Math.sin(a), F.h * (1 - Math.cos(a)), F.course * Math.max(0, s * 1.4 - .4)); o.rz = -.14 * s; o.rx = .05 * s; o.main = .15 * s; }
    else if (geste === "pompe") { const s = Math.sin(entre(t, .12, Math.min(.55, cad * .75)) * Math.PI); K.position.z = F.course * s; o.rx = .05 * s; }
    else if (geste === "levier") { const s = Math.sin(entre(t, .1, Math.min(.5, cad * .8)) * Math.PI); pivote(K, [0, .02 * F.ech, -.05 * F.ech], -.9 * s); o.rx = .08 * s; o.rz = -.1 * s; }
    else K.position.z = mag <= 0 && G.cat === "pistolet" && u < 0 ? F.course : F.course * Math.max(0, 1 - t / Math.min(.09, cad * .6));
  }
  // Rechargement, selon le type d'arme.
  if (u >= 0) {
    const env = lisse(entre(u, 0, .15)) * (1 - lisse(entre(u, .82, 1))), s = Math.sin(u * Math.PI);
    if (mode === "chargeur") {
      const d = F.sortie || [0, -1, .12], a = u < .45 ? lisse(entre(u, .1, .38)) : 1 - lisse(entre(u, .5, .76));
      if (m) { m.position.set(d[0] * .32 * a, d[1] * .32 * a, d[2] * .32 * a); if (!F.sortie) m.rotation.x = -.45 * a; m.visible = !(u > .4 && u < .5); }
      o.gr = lisse(entre(u, .02, .12)) * (1 - lisse(entre(u, .76, .88))); o.gx = d[0] * .32 * a; o.gy = d[1] * .32 * a; o.gz = d[2] * .32 * a;
      if (K && F.course) { const c = Math.sin(entre(u, .84, .99) * Math.PI); if (geste === "verrou") { const a2 = -Math.min(1, c * 2.5); K.rotation.z = a2; K.position.set(F.h * Math.sin(a2), F.h * (1 - Math.cos(a2)), F.course * Math.max(0, c * 1.4 - .4)); } else K.position.z = F.course * c; }
      o.ry = .55 * env; o.rz = -.4 * env; o.rx = .3 * env; o.y = .01 * env; o.main = env;
    } else if (mode === "une") {
      const a = lisse(entre(u, .08, .7)), b = entre(u, .7, .92); if (m) { m.visible = u < .92; m.position.set(.03 * (1 - a), -.17 * (1 - a) + .012, -.1 - .03 * a - .06 * b); m.rotation.x = .5 * (1 - a); }
      o.ry = .5; o.rz = -.75; o.rx = .3; o.y = .01 + .012 * Math.sin(b * Math.PI); o.main = 1;
    } else if (mode === "bascule") {
      const a = lisse(entre(u, .05, .22)) * (1 - lisse(entre(u, .8, .96))), rx = -.6 * a, sort = u < .45 ? lisse(entre(u, .22, .4)) * .22 : (1 - lisse(entre(u, .5, .74))) * .22;
      if (K) pivote(K, F.pivot, rx); if (m) { pivote(m, F.pivot, rx, sort); m.visible = u > .2 && u < .8 && !(u > .4 && u < .5); }
      o.rx = .28 * env; o.rz = .25 * env; o.main = .6 * env;
    } else if (mode === "barillet") {
      const a = lisse(entre(u, .06, .2)) * (1 - lisse(entre(u, .8, .94))); if (m) { m.position.set(-.05 * a, -.012 * a, 0); const r = u * 7 * a; m.rotation.z = r; m.position.x += F.h * Math.sin(r); m.position.y += F.h * (1 - Math.cos(r)); }
      o.rz = .5 * env; o.rx = .2 * env + .45 * Math.sin(entre(u, .2, .45) * Math.PI); o.main = env;
    } else if (mode === "orbe") { if (m) { m.position.y = .13 * s; m.position.x = -.05 * s; } o.rz = .3 * env; o.rx = .1 * env; o.main = env; }
    else if (mode === "roquette") { const a = lisse(entre(u, .3, .82)); if (m) { m.visible = u > .3; m.position.z = -.5 * (1 - a); m.position.y = -.06 * (1 - a) * (1 - a); } o.rx = -.16 * env; o.rz = .12 * env; o.y = -.03 * env; o.main = env; }
  }
  // Inspection : l'arme se tourne d'un côté puis de l'autre, on entrouvre la culasse.
  if (ins >= 0 && u < 0) {
    const e = lisse(entre(ins, 0, .12)) * (1 - lisse(entre(ins, .88, 1))), w = Math.sin(ins * Math.PI * 2);
    o.ry += (.75 * w + .25) * e; o.rz += (.55 * w - .25) * e; o.rx += .22 * e; o.y += .05 * e; o.main = Math.max(o.main, e * (w < 0 ? 1 : .2));
    if (K && F.course && geste === "chargeur") K.position.z = F.course * .7 * Math.sin(entre(ins, .56, .8) * Math.PI);
    if (mode === "barillet" && m) { const a = Math.sin(entre(ins, .5, .86) * Math.PI); const r = a > .05 ? ins * 14 : 0; m.rotation.z = r; m.position.set(-.05 * a + F.h * Math.sin(r), F.h * (1 - Math.cos(r)), 0); }
    if (mode === "bascule" && K) pivote(K, F.pivot, -.5 * Math.sin(entre(ins, .5, .86) * Math.PI));
  }
  return o;
}

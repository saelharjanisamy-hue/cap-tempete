// Personnage animé : le corps joue des animations mélangées selon la vitesse réelle ; une couche calculée pose les pieds sur le sol,
// les deux mains sur l'arme, penche le corps dans les virages et fait remonter le recul dans les épaules.
// État lu sur l'acteur : x y z vx vz body pitch mode ground aiming shotT load heal gun glisse run hp sh
// et, s'ils existent : accroupi (vrai/faux), grimpe (0..1), ouvre (0..1), ramasse (0..1), inspecte, victoire, defaite.
import * as T from "./lib/three.module.js";
import { GUNS } from "./armes.js";
import { floorAt } from "./carte.js";
import { niveau } from "./humains.js";

const v = Array.from({ length: 16 }, () => new T.Vector3()), q = Array.from({ length: 6 }, () => new T.Quaternion()), clamp = (x, a, b) => Math.max(a, Math.min(b, x)), lisse = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); }, frac = (x) => x - Math.floor(x), Y = new T.Vector3(0, 1, 0);
export const ARMES = { fusil: { av: .4, p: .3, bout: .74 }, pompe: { av: .42, p: .3, bout: .7 }, mitraillette: { av: .27, p: .32, bout: .52 }, sniper: { av: .42, p: .3, bout: 1.16 }, pistolet: { av: .02, p: .48, bout: .36 }, lance: { av: .36, p: .3, bout: .74 }, pioche: { av: .06, p: .44, bout: .66 } };
// Animations : nom court → clip. V : vitesse au sol à laquelle le clip a été fait (m/s), pour caler la foulée sur le déplacement.
const CLIPS = { attente: "Idle_Loop", regarde: "Idle_LookAround_Loop", marche: "Walk_Loop", marcheAr: "Walk_Bwd_Loop", marcheG: "Walk_L_Loop", marcheD: "Walk_R_Loop", course: "Jog_Fwd_Loop", arriere: "Jog_Bwd_Loop", gauche: "Jog_Left_Loop", droite: "Jog_Right_Loop", sprint: "Sprint_Loop", accroupi: "Crouch_Idle_Loop", accroupiAv: "Crouch_Fwd_Loop", saut: "Jump_Loop", recoit: "Jump_Land", glisse: "Slide_Loop", chute: "LiftAir_Fall_Air_Loop", mort: "Death01", mort2: "Death02", danse: "Dance_Loop", victoire: "Celebration", defaite: "Idle_Tired_Loop", ramasse: "PickUp_Kneeling", coffre: "Interact", grimpe: "ClimbUp_1m",
  z_attente: "Zombie_Idle_Loop", z_marche: "Zombie_Walk_Fwd_Loop", z_course: "Zombie_Run_Fwd_Loop", z_attaque: "Zombie_Scratch", z_morsure: "Zombie_Bite", z_sort: "Zombie_Spawn" };
const V = { marche: 1.25, marcheAr: 1.2, marcheG: 1, marcheD: 1, course: 5.6, arriere: 4.6, gauche: 3.6, droite: 3.6, sprint: 8.4, accroupiAv: .9, z_marche: 1.1, z_course: 4.4 }, UNE = new Set(["recoit", "mort", "mort2", "ramasse", "coffre", "grimpe", "z_sort"]);
// Gestes du rechargement : trajets de la main gauche dans le repère de l'arme [moment, avant, haut, côté] ; -1 = sa place sur le garde-main.
const GESTES = { fusil: [[0, -1], [.16, .15, -.13, 0], [.4, .02, -.4, -.12], [.62, .15, -.17, 0], [.74, .15, -.1, 0], [.86, .05, .06, .05], [1, -1]], pistolet: [[0, -1], [.2, -.02, -.12, 0], [.45, -.05, -.38, -.12], [.7, -.02, -.16, 0], [.8, -.02, -.1, 0], [1, -1]], pompe: [[0, -1], [.3, .05, -.36, -.12], [.62, .12, -.1, 0], [.8, .16, -.08, 0], [1, -1]], sniper: [[0, -1], [.18, .12, -.12, 0], [.42, .02, -.4, -.12], [.66, .12, -.14, 0], [.8, .12, -.09, 0], [1, -1]], lance: [[0, -1], [.25, .0, -.38, -.14], [.6, .62, .06, 0], [.8, .5, .05, 0], [1, -1]] };
function trajet(K, u, av, out) { let i = 0; while (i < K.length - 2 && u > K[i + 1][0]) i++; const a = K[i], b = K[i + 1], k = lisse(a[0], b[0], u), A = a[1] < 0 ? [0, av, -.02, 0] : a, B = b[1] < 0 ? [0, av, -.02, 0] : b; return out.set(A[1] + (B[1] - A[1]) * k, A[2] + (B[2] - A[2]) * k, A[3] + (B[3] - A[3]) * k); }

function tourne(os, d) { os.parent.getWorldQuaternion(q[0]); os.getWorldQuaternion(q[1]); q[1].premultiply(d); os.quaternion.copy(q[0].invert().multiply(q[1])); os.updateWorldMatrix(false, true); }
function oriente(os, Q) { os.parent.getWorldQuaternion(q[0]); os.quaternion.copy(q[0].invert().multiply(Q)); os.updateWorldMatrix(false, true); }
// Membre à deux os (épaule-coude-poignet ou hanche-genou-cheville) vers un but ; pli : côté où le coude ou le genou doit plier.
function bras(a, b, c, but, pli) {
  const A = a.getWorldPosition(v[0]), B = b.getWorldPosition(v[1]), C = c.getWorldPosition(v[2]), l1 = A.distanceTo(B), l2 = B.distanceTo(C), D = v[3].subVectors(but, A), d = clamp(D.length(), Math.abs(l1 - l2) + .01, (l1 + l2) * .995); D.normalize(); const x = (l1 * l1 - l2 * l2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, l1 * l1 - x * x));
  const P = v[4].copy(pli).addScaledVector(D, -pli.dot(D)).normalize(), E = v[5].copy(A).addScaledVector(D, x).addScaledVector(P, h); tourne(a, q[2].setFromUnitVectors(v[6].subVectors(B, A).normalize(), v[7].subVectors(E, A).normalize())); b.getWorldPosition(v[1]); c.getWorldPosition(v[2]); v[8].copy(A).addScaledVector(D, d); tourne(b, q[2].setFromUnitVectors(v[6].subVectors(v[2], v[1]).normalize(), v[7].subVectors(v[8], v[1]).normalize()));
}
const cd = new T.Vector3(); function coudes(s, rx, rz) { return cd.set(rx * s * .7, -1, rz * s * .7).normalize(); }

// Socle commun : squelette, animations mélangées, foulée calée sur la vitesse, pieds posés sur le sol.
class Anime {
  constructor(HUM, look) {
    const P = this.P = HUM.cree(look), o = this.os = P.os; this.HUM = HUM; this.look = look; this.mesh = P.mesh; this.base = P.base; this.root = new T.Object3D(); this.root.add(P.base); this.k = (look.taille || 1.8) / P.S.haut; P.base.scale.setScalar(this.k); P.base.rotation.y = Math.PI;
    this.mix = new T.AnimationMixer(P.base); this.act = {}; this.w = {}; this.phase = Math.random(); this.cad = .95 + Math.random() * .1; this.graine = Math.random() * 60; this.mort = 0; this.pas = 0; this.hs = [0, 0];
    this.bassin = o.pelvis; this.torse = o.spine_02; this.poitrine = o.spine_03; this.tete = o.Head; this.G = [o.upperarm_l, o.lowerarm_l, o.hand_l]; this.D = [o.upperarm_r, o.lowerarm_r, o.hand_r]; this.JG = [o.thigh_l, o.calf_l, o.foot_l]; this.JD = [o.thigh_r, o.calf_r, o.foot_r];
    // doigts : axe de fermeture trouvé sur la pose de repos (bras en croix, paumes vers le bas)
    const S = P.S; this.doigts = []; for (const [nom, i] of Object.entries(S.ix)) { const m = /^(index|middle|ring|pinky|thumb)_0([123])_([lr])$/.exec(nom); if (!m) continue; const e = S.ix[nom.replace(/_0(\d)_/, (_, n) => `_0${+n + 1}_`)], d = e ? v[0].subVectors(S.wt[e], S.wt[i]).normalize() : v[0].set(m[3] === "l" ? 1 : -1, 0, 0), axe = new T.Vector3().crossVectors(d, m[1] === "thumb" ? v[1].set(0, -.5, -1).normalize() : v[1].set(0, -1, 0)).normalize().applyQuaternion(q[0].copy(S.wq[i]).invert()); this.doigts.push({ os: o[nom], repos: S.loc[i].q, axe, pouce: m[1] === "thumb", rang: +m[2], g: m[3] === "l" }); }
    this.paume = { g: new T.Vector3(0, -1, 0).applyQuaternion(q[0].copy(S.wq[S.ix.hand_l]).invert()), d: new T.Vector3(0, -1, 0).applyQuaternion(q[0].copy(S.wq[S.ix.hand_r]).invert()) }; this.serre(.25, .25);
  }
  // détail : 0 de près, 1 à moyenne distance, 2 au loin (géométries allégées de humains.js)
  detail(n) { if (n === this.niv) return; if (!this.niv) this.geo0 = this.mesh.geometry; this.niv = n; this.mesh.geometry = niveau(this.geo0, n); }
  habille(look) { if (this.niv) { this.mesh.geometry = this.geo0; this.niv = 0; } this.look = look; this.HUM.retaille(this.P, look); this.k = (look.taille || 1.8) / this.P.S.haut; this.base.scale.setScalar(this.k); }
  // ferme les doigts : 0 = main ouverte, 1 = poing
  serre(g, d) { this.sg = g; this.sd = d; for (const f of this.doigts) { const k = f.g ? g : d; f.os.quaternion.copy(f.repos).multiply(q[0].setFromAxisAngle(f.axe, k * (f.pouce ? .45 : f.rang === 1 ? 1.05 : 1.2))); } }
  action(n) { let a = this.act[n]; if (!a) { a = this.act[n] = this.mix.clipAction(this.P.clip(CLIPS[n])); a.play(); a.setEffectiveWeight(0); this.w[n] = 0; if (UNE.has(n)) { a.setLoop(T.LoopOnce); a.clampWhenFinished = true; } else if (V[n]) a.timeScale = 0; else a.time = Math.random() * a.getClip().duration; } return a; }
  rejoue(n, vitesse = 1) { const a = this.action(n); a.reset(); a.play(); a.paused = false; a.timeScale = vitesse; return a; }
  // Mélange vers les poids voulus, puis avance la foulée à la cadence qui correspond à la vitesse réelle.
  melange(W, dt, k, vit) {
    const f = 1 - Math.exp(-k * dt); let s = 0, c = 0, sw = 0; for (const n in W) if (W[n] > 0) this.action(n);
    for (const n in this.act) { const t = W[n] || 0; this.w[n] += (t - this.w[n]) * f; if (this.w[n] < .003) this.w[n] = 0; s += this.w[n]; }
    for (const n in this.act) { const w = this.w[n] / (s || 1), a = this.act[n]; a.setEffectiveWeight(w); if (V[n] && w > 0) { c += w * clamp(vit / V[n], .5, 1.7) / a.getClip().duration; sw += w; } }
    if (sw > 0) this.phase += c / sw * dt * this.cad; for (const n in this.act) if (V[n] && this.w[n] > 0) { const a = this.act[n], cl = a.getClip(); a.time = frac(this.phase - cl.ph + 1) * cl.duration; }
    this.mix.update(dt);
  }
  // Pieds posés sur le sol réel (pentes, marches) : le bassin descend vers le pied le plus bas, chaque jambe se replie vers son appui.
  pieds(a, dt, fx, fz, actif) {
    const f = Math.min(1, dt * 14); let h0 = 0, h1 = 0;
    if (actif) { for (const [i, J] of [[0, this.JG], [1, this.JD]]) { J[2].getWorldPosition(v[9]); const g = clamp(floorAt(v[9].x, v[9].z, a.y + .7) - a.y, -.45, .45); if (i) h1 = g; else h0 = g; } }
    this.hs[0] += (h0 - this.hs[0]) * f; this.hs[1] += (h1 - this.hs[1]) * f; if (Math.abs(this.hs[0]) < .004 && Math.abs(this.hs[1]) < .004) return;
    const bas = Math.min(this.hs[0], this.hs[1], 0), pl = new T.Vector3(fx, .15, fz).normalize(), buts = [];
    for (const [i, J] of [[0, this.JG], [1, this.JD]]) { const p = J[2].getWorldPosition(new T.Vector3()); p.y += this.hs[i]; buts.push(p, J[2].getWorldQuaternion(new T.Quaternion())); }
    if (bas < 0) { const b = this.bassin; b.getWorldPosition(v[11]); v[11].y += bas; b.parent.worldToLocal(v[11]); b.position.copy(v[11]); b.updateWorldMatrix(false, true); }
    for (const [i, J] of [[0, this.JG], [1, this.JD]]) { bras(J[0], J[1], J[2], buts[i * 2], pl); oriente(J[2], buts[i * 2 + 1]); }
  }
}

export class Perso extends Anime {
  constructor(HUM, look) {
    super(HUM, look); this.action("attente").setEffectiveWeight(1); this.w.attente = 1; this.mix.update(.01); this.root.updateMatrixWorld(true);
    this.poitrine.getWorldPosition(v[0]); this.dEp = (look.taille || 1.8) * .755 - v[0].y; this.arme = new T.Object3D(); this.bout = new T.Vector3(); this.leve = 0; this.recu = 0; this.choc = 0; this.pv = 0; this.sors = 0; this.gun0 = null; this.sol0 = true; this.c0 = null; this.om = 0; this.acc = 0; this.av0 = 0; this.geste = null; this.insp = 0;
  }
  meurt() { this.mort = 1.7; this.nomMort = Math.random() < .5 ? "mort" : "mort2"; this.rejoue(this.nomMort, 1.35); }
  // geste ponctuel : "coffre" (ouvrir), "ramasse" (se pencher et prendre)
  joue(nom) { const a = this.rejoue(nom, 1.5); this.geste = { nom, t: a.getClip().duration / 1.5 }; }
  // place une main : os du poignet tourné pour que les doigts suivent f et que la paume regarde p
  poigne(os, f, p, pl) { q[3].setFromUnitVectors(Y, f); v[12].copy(pl).applyQuaternion(q[3]); const a = v[13].copy(v[12]).addScaledVector(f, -v[12].dot(f)).normalize(), b = v[14].copy(p).addScaledVector(f, -p.dot(f)).normalize(); q[4].setFromUnitVectors(a, b); oriente(os, q[4].multiply(q[3])); }
  pose(a, t, dt, danse = false) {
    const R = this.root, k = this.k;
    if (this.mort > 0) { this.mort -= dt; const W = {}; W[this.nomMort] = 1; this.melange(W, dt, 16, 0); const f = clamp(this.mort / .3, 0, 1); R.scale.setScalar(.25 + .75 * f); R.position.y = a.y - (1 - f) * .25; this.arme.scale.setScalar(0); this.arme.updateMatrixWorld(true); R.updateMatrixWorld(true); return; }
    R.scale.setScalar(1); const vit = Math.hypot(a.vx, a.vz), sol = a.ground !== false, air = a.mode === "pied" && !sol, fx = -Math.sin(a.body), fz = -Math.cos(a.body), rx = -fz, rz = fx, av = a.vx * fx + a.vz * fz, co = -a.vx * fz + a.vz * fx;
    // --- couche calculée : inclinaison dans les virages et à l'accélération ---
    if (this.c0 === null) this.c0 = a.body; const dA = Math.atan2(Math.sin(a.body - this.c0), Math.cos(a.body - this.c0)), e = 1 - Math.exp(-7 * dt); this.c0 = a.body; if (dt > 0) { this.om += (clamp(dA / dt, -8, 8) - this.om) * e; this.acc += (clamp((av - this.av0) / dt, -30, 30) - this.acc) * e; } this.av0 = av;
    if (this.cb === undefined) this.cb = a.body; let ec = Math.atan2(Math.sin(a.body - this.cb), Math.cos(a.body - this.cb)); const plante = sol && a.mode === "pied" && vit < .7 && !(a.glisse > 0) && !danse;
    if (!plante) { this.cb += ec * (1 - Math.exp(-14 * dt)); this.piv = 0; } else { if (!(this.piv > 0) && Math.abs(ec) > .7) this.piv = 1; if (this.piv > 0) { this.cb += ec * (1 - Math.exp(-7 * dt)); if (Math.abs(ec) < .09) this.piv = 0; } if (Math.abs(ec) > 1.25) this.cb = a.body - Math.sign(ec) * 1.25; }
    ec = Math.atan2(Math.sin(a.body - this.cb), Math.cos(a.body - this.cb)); const pvt = this.piv > 0 ? clamp(Math.abs(ec) / .45, 0, 1) * .75 : 0;
    const penche = sol && a.mode === "pied" ? 1 : 0; R.position.set(a.x, a.y, a.z); R.rotation.set(penche * clamp(-this.acc * .006 - (a.run ? .03 : 0), -.14, .14), this.cb, penche * clamp(this.om * vit * .012, -.2, .2), "YXZ");
    // --- animations du corps ---
    const W = {}, g = this.geste; let libre = false, cl = 11; if (g) { g.t -= dt; if (g.t <= 0) this.geste = null; }
    if (danse === true || danse === "victoire" || a.victoire) { W[danse === true ? "danse" : "victoire"] = 1; libre = true; } else if (danse === "defaite" || a.defaite) { W.defaite = 1; libre = true; } else if (a.grimpe > 0) { W.grimpe = 1; const c = this.action("grimpe"); c.paused = true; c.time = clamp(a.grimpe, 0, 1) * c.getClip().duration; libre = true; cl = 18; }
    else if (a.ouvre > 0 || a.ramasse > 0) { const n = a.ouvre > 0 ? "coffre" : "ramasse", c = this.action(n); W[n] = 1; c.paused = true; c.time = clamp(a.ouvre || a.ramasse, 0, 1) * c.getClip().duration; libre = true; }
    else if (g) { W[g.nom] = 1; libre = true; } else if (a.mode === "chute") W.saut = 1; else if (air) { W.saut = 1; cl = 15; } else if (a.glisse > 0) { W.glisse = 1; cl = 15; }
    else { const m = clamp(vit / .5, 0, 1); if (a.accroupi || a.heal > 0) { W.accroupi = 1 - m; W.accroupiAv = m; } else {
        const lk = this.leve > .3 ? 0 : lisse(.55, .9, Math.sin(t * .21 + this.graine)), n = Math.abs(av) + Math.abs(co) || 1, F = Math.max(0, av) / n, B = Math.max(0, -av) / n, S = Math.abs(co) / n, j = lisse(1.6, 3.4, vit), sp = a.run && F > .6 ? lisse(6, 7.6, vit) : 0;
        W.attente = (1 - m) * (1 - lk) * (1 - pvt); W.regarde = (1 - m) * lk * (1 - pvt); if (pvt > 0) W[ec > 0 ? "marcheG" : "marcheD"] = (1 - m) * pvt; W.marche = m * (1 - j) * F; W.marcheAr = m * (1 - j) * B; W[co > 0 ? "marcheD" : "marcheG"] = m * (1 - j) * S; W.course = m * j * F * (1 - sp); W.sprint = m * j * F * sp; W.arriere = m * j * B; W[co > 0 ? "droite" : "gauche"] = m * j * S; } }
    if (sol && !this.sol0 && a.mode === "pied") { this.recu = .32; const c = this.rejoue("recoit", 1.6); c.time = .1; } this.sol0 = sol || a.mode !== "pied"; if (this.recu > 0) { this.recu -= dt; const r = clamp(this.recu / .2, 0, 1) * .85; for (const n in W) W[n] *= 1 - r; W.recoit = r; cl = 20; }
    this.melange(W, dt, cl, Math.max(vit, pvt * 1.5)); R.updateMatrixWorld(true);
    this.pieds(a, dt, fx, fz, sol && a.mode === "pied" && !(a.glisse > 0) && !libre);
    if (Math.abs(ec) > .01) { q[5].setFromAxisAngle(Y, ec * .5); tourne(this.torse, q[5]); tourne(this.poitrine, q[5]); }
    // touché : le buste encaisse
    const pv = (a.hp || 0) + (a.sh || 0); if (pv < this.pv - .5) this.choc = .28; this.pv = pv; if (this.choc > 0) { this.choc -= dt; const c = Math.sin(clamp(this.choc / .28, 0, 1) * Math.PI); tourne(this.torse, q[5].setFromAxisAngle(v[10].set(rx, 0, rz), -.22 * c)); tourne(this.tete, q[5].setFromAxisAngle(v[10].set(rx, 0, rz), -.25 * c)); }
    this.main = null; if (libre) { this.arme.scale.setScalar(0); this.arme.updateMatrixWorld(true); this.serre(.2, .2); this.poitrine.getWorldPosition(v[9]); this.bout.set(v[9].x + fx * .5, v[9].y, v[9].z + fz * .5); return; }
    // --- arme et bras ---
    const G = GUNS[a.gun] || {}, arme = ARMES[a.gun] || ARMES[G.pose] || ARMES.fusil, type = G.pose || a.gun, vise = a.aiming || a.shotT < .9, soigne = a.heal > 0; this.leve += ((vise ? 1 : 0) - this.leve) * (1 - Math.exp(-14 * dt));
    if (a.gun !== this.gun0) { if (this.gun0) this.sors = .4; this.gun0 = a.gun; } if (this.sors > 0) this.sors -= dt; const so = this.sors > 0 ? Math.sin(Math.PI * this.sors / .4) : 0;
    this.insp += ((a.inspecte ? 1 : 0) - this.insp) * (1 - Math.exp(-5 * dt)); const ins = this.insp;
    const longue = type !== "pistolet" && type !== "pioche", l = this.leve, avE = longue ? Math.min(arme.av, .34) * (.8 + .2 * l) : arme.av; const  tir = clamp(.12 - a.shotT, 0, .12), recul = tir * clamp((G.kick || .01) * 70, .5, 2.2), souffle = Math.sin(t * 1.7 + this.graine) * .012;
    let pitch = a.pitch * l - (longue ? .42 : .55) * (1 - l) * (1 - ins) - 1.15 * so + ins * (.12 + Math.sin(t * 1.3) * .14), lac = a.body + (1 - l) * (longue ? .8 : .55) * (1 - ins) + ins * Math.sin(t * .9) * .5, roul = ins * Math.sin(t * 1.1 + 1) * .6;
    if (type === "pioche" && a.shotT < .45) { const s = a.shotT; pitch += s < .1 ? .95 * s / .1 : s < .28 ? .95 - 1.85 * (s - .1) / .18 : -.9 * (1 - (s - .28) / .17); }
    // rechargement : la main gauche suit un trajet propre à la famille de l'arme
    let ru = -1; if (a.load > 0 && G.load) { ru = 1 - clamp(a.load / G.load, 0, 1); const s = Math.sin(ru * Math.PI); pitch += .22 * s * l + .1 * s; roul += (type === "pistolet" ? -.5 : .38) * s; }
    if (Math.abs(a.pitch * l) > .02 || recul > 0) { q[5].setFromAxisAngle(v[10].set(rx, 0, rz), a.pitch * l * .45 + recul * 1.1 + souffle); tourne(this.torse, q[5]); } if (Math.abs(this.om) > .3) tourne(this.poitrine, q[5].setFromAxisAngle(Y, clamp(this.om * .05, -.3, .3)));
    this.poitrine.getWorldPosition(v[9]); const up = v[9].y + this.dEp, ox = a.x + (v[9].x - a.x) * .8, oz = a.z + (v[9].z - a.z) * .8, cp = Math.cos(pitch), dir = v[10].set(-Math.sin(lac) * cp, Math.sin(pitch), -Math.cos(lac) * cp), pr = (arme.p * (longue ? .6 + .26 * l : .72 + .28 * l) - recul) * (1 - .45 * so), lat = .17 - (longue ? .035 : .02) * l, gx = ox + rx * lat + dir.x * pr, gz = oz + rz * lat + dir.z * pr, gy = Math.max(a.y + .42, up + (longue ? .075 : -.06) * l - (longue ? .17 : .3) * (1 - l) * (1 - ins) + dir.y * pr - .12 * so);
    if (a.mode === "chute" || soigne) { const h = soigne ? up - .22 : up + .72, e2 = soigne ? .1 : .36, f = soigne ? .34 : .05, w = soigne ? Math.sin(t * 9) * .04 : 0; for (const [B, s] of [[this.G, -1], [this.D, 1]]) bras(...B, v[11].set(ox + rx * e2 * s + fx * f, h + w * s, oz + rz * e2 * s + fz * f), coudes(s, rx, rz)); this.arme.scale.setScalar(0); this.arme.updateMatrixWorld(true); this.serre(.5, .5); if (soigne) this.main = [ox + fx * .4, up - .18, oz + fz * .4]; return; }
    this.arme.scale.setScalar(1); this.arme.position.set(gx, gy, gz); this.arme.rotation.set(pitch + recul * .9, lac, roul, "YXZ"); this.arme.updateMatrixWorld(true); this.bout.set(gx, gy + .06, gz).addScaledVector(dir, arme.bout);
    // repère de l'arme : avant, côté droit, dessus
    const D3 = new T.Vector3(0, 0, -1).applyQuaternion(this.arme.quaternion), DR = new T.Vector3(1, 0, 0).applyQuaternion(this.arme.quaternion), HA = new T.Vector3(0, 1, 0).applyQuaternion(this.arme.quaternion), but = v[11];
    // main droite sur la poignée (elle monte au levier après un tir de fusil à verrou)
    const lev = type === "sniper" && a.shotT > .22 && a.shotT < .85 && ru < 0 ? Math.sin((a.shotT - .22) / .63 * Math.PI) : 0, fD = new T.Vector3().copy(D3).multiplyScalar(.82).addScaledVector(HA, -.5).addScaledVector(DR, -.25).normalize(), pD = new T.Vector3().copy(DR).multiplyScalar(-1).addScaledVector(D3, .25).normalize();
    but.set(gx, gy, gz).addScaledVector(D3, (longue ? -.02 : -.07) + .1 * lev).addScaledVector(HA, -.06 + .1 * lev).addScaledVector(DR, .02 + .03 * lev).addScaledVector(fD, -.085 * k); bras(...this.D, but, coudes(.7, rx, rz)); this.poigne(this.D[2], fD, pD, this.paume.d);
    // main gauche sous le garde-main, ou occupée à recharger, ou à pomper
    const L = v[13]; if (ru >= 0) trajet(GESTES[type] || GESTES.fusil, G.un ? frac(ru * .999) : ru, avE, L); else L.set(avE, -.02, 0); if (type === "pompe" && a.shotT > .16 && a.shotT < .5 && ru < 0) L.x -= .1 * Math.sin((a.shotT - .16) / .34 * Math.PI); const lx = L.x, ly = L.y, lz = L.z;
    // chargeur : il part avec la main (de la prise au ceinturon), un chargeur plein revient avec elle ; culasse : armée en fin de rechargement, pompe et verrou après le tir
    this.chg = null; this.cul = 0; if (ru >= 0) { const K = GESTES[type] || GESTES.fusil, ge = G.geste; if (!G.un && K.length >= 6 && ge !== "bascule" && ge !== "barillet" && ge !== "orbe" && ge !== "roquette") { const R0 = ru < K[2][0] ? K[1] : K[4], tenu = ru > K[1][0] && ru < K[4][0]; this.chg = { x: tenu ? lz - R0[3] : 0, y: tenu ? ly - R0[2] : 0, z: tenu ? -(lx - R0[1]) : 0, vis: Math.abs(ru - K[2][0]) > .035 }; } this.cul = Math.sin(clamp((ru - .84) / .15, 0, 1) * Math.PI); }
    else if (type === "pompe" && a.shotT > .16 && a.shotT < .5) this.cul = Math.sin((a.shotT - .16) / .34 * Math.PI); else if (lev > 0) this.cul = lev;
    const tenu = type === "pistolet" || type === "pioche", fG = tenu ? new T.Vector3().copy(D3).multiplyScalar(.7).addScaledVector(DR, .6).addScaledVector(HA, -.3).normalize() : new T.Vector3().copy(DR).multiplyScalar(.85).addScaledVector(D3, .35).addScaledVector(HA, .35).normalize(), pG = tenu ? new T.Vector3().copy(DR).addScaledVector(D3, .3).normalize() : new T.Vector3().copy(HA).addScaledVector(DR, .35).normalize();
    but.set(gx, gy, gz).addScaledVector(D3, lx).addScaledVector(HA, ly - (tenu ? .03 : .035)).addScaledVector(DR, lz - (tenu ? .03 : .012)).addScaledVector(fG, -.08 * k); bras(...this.G, but, coudes(longue ? -.4 : -1, rx, rz)); this.poigne(this.G[2], fG, pG, this.paume.g); this.serre(ru > .1 && ru < .9 ? .6 : tenu ? .9 : .55, lev > .2 ? .5 : 1);
    tourne(this.tete, q[5].setFromAxisAngle(v[10].set(rx, 0, rz), a.pitch * .3)); if (longue && l > .05) { tourne(this.tete, q[5].setFromAxisAngle(v[10].set(fx, 0, fz), .2 * l)); tourne(this.tete, q[5].setFromAxisAngle(v[10].set(rx, 0, rz), -.12 * l)); }
  }
}

// Zombie : marche, court, frappe ; sort de terre en naissant et s'effondre en mourant.
export class Zombie extends Anime {
  constructor(HUM, look) { super(HUM, look); this.action("z_attente").setEffectiveWeight(1); this.w.z_attente = 1; this.serre(.45, .45); this.mix.update(.01); this.root.updateMatrixWorld(true); }
  meurt() { this.mort = 2; this.nomMort = Math.random() < .5 ? "mort" : "mort2"; this.rejoue(this.nomMort, 1.5); }
  pose(a, t, dt, age) {
    const R = this.root, s = a.s || 1;
    if (this.mort > 0) { this.mort -= dt; const f = clamp(this.mort / .5, 0, 1), W = {}; W[this.nomMort] = 1; R.position.y = a.y - (1 - f) * .5; R.scale.setScalar(s); this.melange(W, dt, 14, 0); R.updateMatrixWorld(true); return; }
    const vit = Math.hypot(a.vx, a.vz), n = clamp(age / 1.3, 0, 1); R.position.set(a.x, a.y - 1.1 * s * (1 - n) * (1 - n), a.z); R.rotation.set(0, a.body, 0, "YXZ"); R.scale.setScalar(s);
    const W = {}; if (n < 1) { const c = this.action("z_sort"); c.paused = true; c.time = (.35 + .65 * n) * c.getClip().duration; W.z_sort = 1; } else if (a.att > 0) { W[this.frappe || "z_attaque"] = 1; } else { const j = lisse(2.2, 3.8, vit), m = clamp(vit / .3, 0, 1); W.z_attente = 1 - m; W.z_marche = m * (1 - j); W.z_course = m * j; this.frappe = Math.sin(t + this.graine) > 0 ? "z_attaque" : "z_morsure"; }
    for (const k2 of ["z_attaque", "z_morsure"]) if (this.act[k2]) this.act[k2].timeScale = 2.1;
    this.melange(W, dt, 9, vit); R.updateMatrixWorld(true); if (n >= 1) this.pieds(a, dt, -Math.sin(a.body), -Math.cos(a.body), !(a.att > 0));
  }
}

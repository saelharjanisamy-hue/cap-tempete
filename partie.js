// Une partie : joueur, robots, armes, voitures, coffres, tempête. Aucun affichage ici.
import { height, floorAt, pushOut, rayWorld, rayRound, chestSpots, carSpots, spots, rng, QG, NIDS, TX, TZ, retire } from "./carte.js";
import { R as ROYALE, lier, PLACES_ARMES } from "./royale.js";
import { BORD, gene, porte, PORTES, VITRES, rayVitre, vitrePres, ajoute, decorZone, touche } from "./carte.js";
import { GUNS, tirage, JETS } from "./armes.js";
import * as VEH from "./vehicules.js";
export const VAGUES = 20, NIVEAUX = 12, PLACES = 28, baseNeuve = () => ({ niveau: 1, portes: 0, tourelles: 0, canons: 0, arme: 0, argent: 0, vague: 0 }); // mode Siège : vagues à tenir, zombies présents en même temps
export const BUT = 30, DUREE = 300, RETOUR = 3; // mode Équipes : éliminations à atteindre, durée max, attente avant de revenir
export const ARSENAL = ["fusil", "mistral", "sirocco", "mitraillette", "averse", "pompe", "houle", "sniper", "vigie", "tonnerre"];

export { GUNS };
lier(GUNS);
export const LEVELS = { Facile: { aim: 1.7, hurt: .4, z: .75 }, Normal: { aim: 1.15, hurt: .65, z: 1 }, Difficile: { aim: .75, hurt: 1, z: 1.25 } };
const PHASES = [[55, 45, 250, 1.5], [45, 40, 140, 3], [35, 30, 70, 5], [25, 25, 22, 8], [18, 20, 0, 13]]; // attente, fermeture, rayon, dégâts/s
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (a, b) => Math.atan2(Math.sin(b - a), Math.cos(b - a)), yawTo = (dx, dz) => Math.atan2(-dx, -dz);
const NAMES = ["Boulon", "Vis", "Turbo", "Piston", "Rouage", "Diode", "Ressort", "Titane", "Volt", "Cobalt", "Radar", "Soudure", "Pixel", "Rivet", "Écrou", "Fusible", "Bobine", "Came", "Relais"];

export class Partie {
  constructor({ seed = (Math.random() * 1e9) | 0, level = "Normal", demo = false, assist = true, mode = "royale", base = null, arme = "fusil" } = {}) {
    this.arme = GUNS[arme] ? arme : "fusil"; this.grenades = []; this.fumees = []; this.stat = { tete: 0, coffres: 0, grenade: 0, serie: 0, serieT: 0 };
    this.base = base || baseNeuve();
    this.r = rng(seed); this.level = LEVELS[level]; this.demo = demo; this.assist = assist; this.time = 0; this.ev = []; this.bags = []; this.butin = []; this.batis = []; this.done = null; this.prompt = null; for (const b of [...(Partie.restes || [])]) retire(b); Partie.restes = [];
    // Monde interactif remis à neuf : objets cassés reposés, vitres entières, portes fermées ou non (toutes ouvertes hors battle royale).
    for (const o of Partie.brises || []) { o.pv = undefined; if (o.zone) o.zone.mort = false; ajoute(o); } Partie.brises = []; for (const o of decorZone) o.mort = false; for (const v of VITRES) v.cassee = false;
    PORTES.forEach((d, i) => { porte(d, mode !== "royale" || (i * 7 + seed) % 5 < 2); d.cote = 1; });
    this.chests = chestSpots.map(([x, z]) => ({ x, z, y: floorAt(x, z, height(x, z)), open: false }));
    this.cars = VEH.creeTous(carSpots, rng(seed + 77));
    const a = this.r() * 6.283, p = this.me = this.actor({ name: "Toi", x: Math.cos(a) * 200, z: Math.sin(a) * 200 });
    p.y = 150; p.mode = "chute"; p.yaw = yawTo(-p.x, -p.z); p.pitch = -.35; p.gun = "pistolet"; p.guns = { pistolet: { mag: 12, res: 36 } };
    this.all = [p]; p.gren = 1; if (mode === "siege") return this.debutSiege(); if (mode === "equipes") return this.debutEquipes();
    const places = [...spots].sort(() => this.r() - .5);
    for (let i = 0; i < 19; i++) {
      const u = tirage(this.r()), g = this.r() < .45 || GUNS[u].cat === "lourd" || GUNS[u].cat === "sniper" ? ["pistolet", "revolver", "grele", "murmure"][(this.r() * 4) | 0] : u, [x, z] = places[i];
      this.all.push(this.actor({ name: NAMES[i], bot: i + 1, x, z, y: height(x, z), yaw: this.r() * 6.28, gun: g, guns: { [g]: { mag: GUNS[g].mag, res: 1e9 } }, skill: this.r(), think: this.r() * .4, goal: null, seen: 0, burst: 0, rest: 1, side: 1, stuck: 0, detour: 0 }));
    }
    this.debutRoyale(); if (demo) p.alive = false;
    this.zone = { x: 0, z: 0, r: 396, phase: 0, t: PHASES[0][0], moving: false }; this.nextZone();
  }
  /* ----- Siège : des vagues de zombies attaquent les portes de l'immeuble ----- */
  debutSiege() {
    const p = this.me, d = QG.portes[0]; p.x = d.x + 1; p.z = d.z + 5; p.y = height(p.x, p.z); p.mode = "pied"; p.yaw = p.body = 0; p.pitch = -.05; p.sh = 50; p.kits = 2; p.gren = 2; this.equiper(p, 4);
    for (let i = 0; i < PLACES; i++) this.all.push(this.actor({ name: "Zombie", bot: i + 1, zombie: true, alive: false, s: 1, gun: "pistolet", guns: { pistolet: { mag: 0, res: 0 } }, stuck: 0, detour: 0, att: 0, rage: 0 }));
    this.siege = { vague: 0, etat: "intro", t: 0, file: 0, sp: 0, coeur: 0, max: 0, tues: 0, nids: [], tir: [0, 0, 0], portes: QG.portes.map((q) => ({ ...q, y: height(q.x + q.nx, q.z + q.nz), hp: 300, max: 300 })) }; this.siege.vague = this.base.vague; this.solidite(true);
    this.zone = { x: QG.x, z: QG.z, r: 900, phase: 9, t: 0, moving: false }; this.cine = { kind: "intro", t: 0, d: 7 }; this.chemins();
  }
  equiper(a, n) { const G = GUNS[this.arme]; a.gun = this.arme; a.guns = { pistolet: { mag: 12, res: 48 }, [this.arme]: { mag: G.mag, res: G.mag * n } }; a.load = a.heal = 0; }
  /* ----- Équipes : cinq contre cinq en ville, on revient après chaque élimination ----- */
  debutEquipes() {
    const p = this.me; p.team = 1; this.carrefours = TX.flatMap((x) => TZ.map((z) => ({ x, z }))); this.equipe = { score: [0, 0, 0], t: DUREE }; this.zone = { x: 30, z: 40, r: 100, phase: 1, t: 0, moving: false };
    for (let i = 0; i < 9; i++) { const g = ["fusil", "mistral", "sirocco", "noroit", "mitraillette", "bourdon", "pompe", "houle", "fusil"][(this.r() * 9) | 0]; this.all.push(this.actor({ name: NAMES[i], bot: i + 1, team: i < 4 ? 1 : 2, gun: g, guns: { [g]: { mag: GUNS[g].mag, res: 1e9 } }, skill: this.r(), think: this.r() * .4, goal: null, seen: 0, burst: 0, rest: 1, side: 1, stuck: 0, detour: 0 })); }
    this.chemins(this.carrefours.map((c) => ({ x: c.x, z: c.z, nx: 0, nz: 0 }))); const n = [0, 0, 0];
    for (const a of this.all) { const k = n[a.team]++; this.placer(a, TX[(k + (a.team === 1 ? 0 : 1)) % 4] + (k > 3 ? 4 : 0), a.team === 1 ? TZ[0] : TZ[3]); }
  }
  placer(a, x, z) {
    Object.assign(a, { x: x + (this.r() - .5) * 3, z: z + (this.r() - .5) * 3, vx: 0, vy: 0, vz: 0, hp: 100, sh: 50, alive: true, mode: "pied", car: null, target: null, enemy: null, goal: null, stuck: 0, detour: 0, hitT: 9, shotT: 9, glisse: 0, abri: 1.5 });
    pushOut(a, .5); a.y = height(a.x, a.z); a.yaw = a.body = yawTo(30 - a.x, 40 - a.z); a.pitch = 0; if (a === this.me) { this.equiper(a, 5); a.gren = 2; a.kits = 1; a.repare = null; }
  }
  stepEquipes(dt) {
    const E = this.equipe; E.t -= dt; for (const a of this.all) { if (a.abri > 0) a.abri -= dt; if (a.alive || !(a.retour > 0) || (a.retour -= dt) > 0) continue;
      let best = null, bd = -1; for (const c of this.carrefours) { let d = 1e9; for (const o of this.all) if (o.alive && o.team !== a.team) d = Math.min(d, dist(o, c)); d = Math.min(d, 55) + this.r() * 12; if (d > bd) { bd = d; best = c; } } this.placer(a, best.x, best.z); if (a === this.me) this.say("retour"); }
    const [, b, r] = E.score; if (b >= BUT || r >= BUT || E.t <= 0) this.done = { equipe: true, win: b > r, nul: b === r, score: [b, r], kills: this.me.kills, morts: this.me.morts || 0, time: this.time };
  }
  /* ----- Grenades ----- */
  lancer(a, dx, dy, dz, k = "gren") { const v = k === "mine" ? 11 : 19; this.grenades.push({ x: a.x + dx * .7, y: a.y + 1.5, z: a.z + dz * .7, vx: dx * v + a.vx * .5, vy: dy * v + (k === "mine" ? 2.5 : 4.5), vz: dz * v + a.vz * .5, t: k === "mine" ? 120 : k === "fumi" ? 1.5 : 1.9, a, fumi: k === "fumi", mine: k === "mine" }); this.say("lance", { x: a.x, y: a.y, z: a.z }); }
  stepGrenade(g, dt) {
    if (g.colle) { // charge collée : explose quand un adversaire approche
      g.t -= dt; g.arme = Math.max(0, g.arme - dt); if (!g.arme && this.all.some((a) => a.alive && a !== g.a && a.mode !== "chute" && !(a.team && a.team === g.a.team) && Math.hypot(a.x - g.x, a.y + .9 * (a.s || 1) - g.y, a.z - g.z) < 2.7)) g.t = 0; if (g.t > 0) return true; if (g.t < -1) return false;
    } else {
    g.t -= dt; g.vy -= (g.fusee ? 0 : 20) * dt; const v = Math.hypot(g.vx, g.vy, g.vz) || 1, L = v * dt, d = rayWorld(g.x, g.y, g.z, g.vx / v, g.vy / v, g.vz / v, L + .15, false);
    if (g.orbe && (d < L + .15 || this.all.some((a) => a.alive && a !== g.a && Math.hypot(a.x - g.x, a.y + 1 - g.y, a.z - g.z) < 1.1))) g.t = 0; else
    if (d < L + .15) { const e = { x: g.x + g.vx * dt, y: g.y, z: g.z + g.vz * dt }, [px, pz] = pushOut(e, .16, .2, 0), n = Math.hypot(px, pz); if (n > 1e-4) { const nx = px / n, nz = pz / n, k = g.vx * nx + g.vz * nz; if (k < 0) { g.vx -= 1.5 * k * nx; g.vz -= 1.5 * k * nz; } g.vx *= .8; g.vz *= .8; } else { g.vy = Math.abs(g.vy) * .3; g.vx *= .6; g.vz *= .6; } }
    g.x += g.vx * dt; g.y += g.vy * dt; g.z += g.vz * dt; const f = floorAt(g.x, g.z, g.y) + .12; if (g.y < f) { if (g.orbe) g.t = 0; else if (g.mine) { g.colle = true; g.arme = .9; g.y = f - .08; g.vx = g.vy = g.vz = 0; this.say("clic"); return true; } else if (g.vy < -3) this.say("rebond", { x: g.x, y: g.y, z: g.z }); g.y = f; g.vy = Math.abs(g.vy) * .35; g.vx *= .65; g.vz *= .65; }
    if (g.t > 0) return true;
    if (g.fumi) { this.fumees.push({ x: g.x, y: g.y + 1.2, z: g.z, t: 14, r: 5.5 }); this.say("fumee", { x: g.x, y: g.y, z: g.z }); return false; }
    }
    this.say("boum", { x: g.x, y: g.y + .4, z: g.z }); if (this.batis.length) this.souffle(g.x, g.y + .4, g.z, g.a);
    for (const a of this.all) if (a.alive && a.mode !== "auto") { const s = a.s || 1, q = Math.hypot(a.x - g.x, a.y + .9 * s - g.y, a.z - g.z); if (q > 7.5 || rayWorld(g.x, g.y + .3, g.z, (a.x - g.x) / q, (a.y + .9 * s - g.y - .3) / q, (a.z - g.z) / q, q, false) < q - .4) continue; const D = 150 * (g.k || 1) * (1 - q / 9) * (a === g.a ? .35 : 1) * (a.bot && g.a.bot ? .4 : 1); this.hurt(a, D, g.a); if (g.a === this.me && a !== g.a && a.team !== g.a.team) { this.say("touche", { kill: !a.alive, d: D, x: a.x, y: a.y + 1.7 * s, z: a.z }); if (!a.alive) this.stat.grenade++; } }
    for (const c of this.cars) if (!c.dead && dist(c, g) < 6) this.hurtCar(c, 170 * (1 - dist(c, g) / 8), g.a);
    return false;
  }
  // Carte des chemins : pour chaque porte, la distance à pied depuis chaque case de la ville.
  chemins(buts = this.siege.portes) {
    const C = 1.5, X0 = -75, Z0 = -105, W = 140, H = 152, libre = new Uint8Array(W * H), e = { x: 0, y: 0, z: 0 };
    for (let j = 0; j < H; j++) for (let i = 0; i < W; i++) { e.x = X0 + (i + .5) * C; e.z = Z0 + (j + .5) * C; e.y = height(e.x, e.z); if (e.y < .2) continue; const [a, b] = pushOut(e, .55); libre[j * W + i] = Math.abs(a) + Math.abs(b) < 1e-6 ? 1 : 0; }
    const champs = buts.map((q) => { const D = new Float32Array(W * H).fill(1e9), file = []; let i0 = Math.floor((q.x + q.nx * 1.6 - X0) / C), j0 = Math.floor((q.z + q.nz * 1.6 - Z0) / C); D[j0 * W + i0] = 0; file.push(j0 * W + i0);
      for (let n = 0; n < file.length; n++) { const k = file[n], i = k % W, j = (k / W) | 0; for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [1, -1], [-1, 1], [-1, -1]]) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= W || v >= H || !libre[v * W + u]) continue; if (a && b && !(libre[j * W + u] && libre[v * W + i])) continue; const d = D[k] + (a && b ? 1.4142 : 1); if (d < D[v * W + u] - 1e-3) { D[v * W + u] = d; file.push(v * W + u); } } } return D; });
    this.nav = { C, X0, Z0, W, H, champs, case: (x, z) => { const i = Math.floor((x - X0) / C), j = Math.floor((z - Z0) / C); return i < 0 || j < 0 || i >= W || j >= H ? -1 : j * W + i; } };
  }
  // Direction à suivre vers la porte n depuis (x, z), ou null hors de la carte des chemins.
  vers(n, x, z) {
    const N = this.nav, D = N.champs[n], k = N.case(x, z); if (k < 0) return null; const i = k % N.W, j = (k / N.W) | 0; let best = D[k], bi = 0, bj = 0;
    for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) { const u = i + a, v = j + b; if (u < 0 || v < 0 || u >= N.W || v >= N.H) continue; const d = D[v * N.W + u] + (a && b ? .4142 : 0); if (d < best) { best = d; bi = a; bj = b; } }
    if (best > 1e8 || (!bi && !bj)) return null; const tx = N.X0 + (i + bi + .5) * N.C - x, tz = N.Z0 + (j + bj + .5) * N.C - z, l = Math.hypot(tx, tz) || 1; return [tx / l, tz / l, D[k] * N.C];
  }
  get zombies() { let n = 0; for (const a of this.all) if (a.zombie && a.alive) n++; return n; }
  // La base : ce qui s'achète à l'atelier et se garde d'une partie à l'autre.
  solidite(plein) { const S = this.siege, B = this.base, m = 100 + 30 * (B.niveau - 1), pm = 300 + 200 * B.portes; S.coeur = plein ? m : S.coeur + m - S.max; S.max = m; for (const q of S.portes) { q.hp = plein ? pm : Math.min(pm, q.hp + pm - q.max); q.max = pm; } }
  offres() {
    const B = this.base, n = B.niveau;
    return [
      { k: "niveau", nom: "Agrandir l'immeuble", detail: n < NIVEAUX ? `Niveau ${n + 1} : un étage de plus, immeuble plus solide, loyers en hausse` : "La tour est achevée", prix: 150 * n, fin: n >= NIVEAUX },
      { k: "portes", nom: "Blinder les portes", detail: `Portes à ${500 + 200 * B.portes} points, remises à neuf`, prix: 120 * (B.portes + 1), fin: B.portes >= 4, requis: B.portes + 1 },
      { k: "tourelles", nom: "Poser une tourelle", detail: `Tourelle ${B.tourelles + 1} sur 3 : elle tire seule au-dessus d'une porte`, prix: 220 + 140 * B.tourelles, fin: B.tourelles >= 3, requis: 2 * B.tourelles + 2 },
      { k: "canons", nom: "Renforcer les tourelles", detail: "Tourelles plus puissantes", prix: 200 * (B.canons + 1), fin: B.canons >= 4, requis: 2 * B.canons + 3, sans: !B.tourelles },
      { k: "arme", nom: "Balles renforcées", detail: `Tes armes font ${25 * (B.arme + 1)} % de dégâts en plus`, prix: 180 * (B.arme + 1), fin: B.arme >= 4, requis: B.arme + 1 },
      { k: "munitions", nom: "Caisse de munitions", detail: "Trois chargeurs par arme", prix: 40 },
      { k: "grenades", nom: "Deux grenades", detail: "À lancer dans la horde", prix: 60 },
      { k: "soins", nom: "Trousse de soin", detail: "Une trousse de plus", prix: 50 },
    ].map((o) => ({ ...o, ok: !o.fin && !o.sans && !(o.requis > n) && B.argent >= o.prix }));
  }
  acheter(k) {
    const o = this.offres().find((o) => o.k === k), B = this.base, p = this.me; if (!o || !o.ok || this.done) return false; B.argent -= o.prix;
    if (k === "munitions") for (const g in p.guns) p.guns[g].res += GUNS[g].mag * 3; else if (k === "soins") p.kits++; else if (k === "grenades") p.gren += 2; else { B[k]++; this.solidite(k === "portes"); }
    this.say("achat", { k, n: B[k] }); return true;
  }
  loyers() { return 60 + 20 * this.base.niveau; }
  tourelles(dt) {
    const S = this.siege, B = this.base;
    for (let i = 0; i < B.tourelles; i++) { if ((S.tir[i] -= dt) > 0) continue; const q = S.portes[i], x = q.x + q.nx * .6, y = q.y + 3.35, z = q.z + q.nz * .6; let c = null, bd = 26;
      for (const a of this.all) if (a.zombie && a.alive && this.time - a.ne > 1.3) { const dx = a.x - x, dz = a.z - z, d = Math.hypot(dx, dz); if (d < bd && dx * q.nx + dz * q.nz > 1) { bd = d; c = a; } }
      if (!c) { S.tir[i] = .25; continue; } S.tir[i] = .42; this.say("tourelle", { i, x, y, z, tx: c.x, ty: c.y + 1.1 * c.s, tz: c.z }); this.hurt(c, 9 + 5 * B.canons, null); }
  }
  naitre(v) {
    const S = this.siege, z = this.all.find((a) => a.zombie && !a.alive && !(a.repos > 0)); if (!z) return false;
    const [nx, nz] = S.nids[(this.r() * S.nids.length) | 0], u = this.r(), gros = S.gros > 0, vite = !gros && v >= 3 && u < (v < 5 ? .18 : .28), hp = (gros ? 380 + 45 * v : vite ? 38 + 5 * v : 52 + 7 * v) * this.level.z; if (gros) S.gros--;
    Object.assign(z, { alive: true, hp, max: hp, sh: 0, x: nx + (this.r() - .5) * 7, z: nz + (this.r() - .5) * 7, vx: 0, vz: 0, vy: 0, type: gros ? "colosse" : vite ? "coureur" : "marcheur", s: gros ? 1.55 : .92 + this.r() * .16, vit: gros ? 2.1 : vite ? 5.4 + this.r() * .6 : 2.2 + this.r() * .9 + v * .06, att: 0, rage: 0, stuck: 0, detour: 0, hitT: 9, porte: null, tenue: (this.r() * 4) | 0, ne: this.time });
    z.y = height(z.x, z.z); pushOut(z, .5); z.yaw = z.body = yawTo(QG.x - z.x, QG.z - z.z); return true;
  }
  stepSiege(dt) {
    const S = this.siege; S.t -= dt; for (const a of this.all) if (a.repos > 0) a.repos -= dt;
    if (S.etat === "intro") { if (!this.cine) { S.etat = "repit"; S.t = 5; } return; }
    if (S.etat === "repit" && S.t <= 0) {
      const v = ++S.vague, k = [...NIDS].sort(() => this.r() - .5); S.nids = k.slice(0, v < 3 ? 2 : 3); S.file = 4 + 3 * v - Math.max(0, v - 10); S.gros = Math.max(0, Math.floor((v - 2) / 3)); S.etat = "vague"; S.sp = 0; this.say("vague", { n: v });
      if (v === 1 || v === 3 || v % 5 === 0) { for (let i = 0; i < 6 && S.file > 1; i++) if (this.naitre(v)) S.file--; this.cine = { kind: "horde", t: 0, d: 3.2, x: S.nids[0][0], z: S.nids[0][1], n: v }; }
    }
    if (S.etat !== "vague") return;
    if (S.file > 0 && (S.sp -= dt) <= 0 && this.naitre(S.vague)) { S.file--; S.sp = Math.max(.3, 1.5 - .1 * S.vague) * (.6 + this.r() * .8); }
    this.tourelles(dt); { const q = this.me.guns.pistolet; if (q) q.res = Math.max(q.res, 24); } if (S.file > 0 || this.zombies) return;
    { const B = this.base, prime = this.loyers(); B.vague = S.vague; B.argent += prime; S.prime = prime; }
    if (S.vague === VAGUES) { this.done = { win: true, siege: true, vague: S.vague, kills: this.me.kills, time: this.time, place: 1 }; return; }
    S.etat = "repit"; S.t = 16; const p = this.me; p.sh = Math.min(100, p.sh + 25); p.hp = Math.min(100, p.hp + 40); for (const g in p.guns) p.guns[g].res += GUNS[g].mag * 2; p.gren = Math.min(4, p.gren + 1);
    this.chests.filter((c) => c.open).sort((a, b) => dist(a, QG) - dist(b, QG)).slice(0, 2).forEach((c) => { c.open = false; }); this.say("repit", { n: S.vague });
  }
  stepZombie(z, dt) {
    z.hitT += dt; z.rage = Math.max(0, z.rage - dt); const S = this.siege, p = this.me, dp = dist(z, p), gros = z.type === "colosse";
    let cible = null, tx, tz, portee;
    if (p.alive && Math.abs(p.y - z.y) < 3 && (dp < 10 || (z.rage > 0 && dp < 45))) { cible = p; tx = p.x; tz = p.z; portee = (p.mode === "auto" ? 2.6 : 1.3) * z.s; }
    else { if ((z.choix = (z.choix || 0) - dt) <= 0 || !z.porte) { z.choix = 2 + this.r(); let bd = 1e9; S.portes.forEach((q, i) => { const v = this.vers(i, z.x, z.z), d = (v ? v[2] : Math.hypot(q.x - z.x, q.z - z.z) * 1.3) + (q.hp > 0 ? 0 : -12) + (z.porte === q ? -4 : 0); if (d < bd) { bd = d; z.porte = q; z.np = i; } }); }
      cible = z.porte || p; tx = cible.x + (cible.nx || 0) * .8; tz = cible.z + (cible.nz || 0) * .8; portee = 2.3 * z.s; }
    const dx = tx - z.x, dz = tz - z.z, d = Math.hypot(dx, dz) || 1; let wx = 0, wz = 0;
    if (z.att > 0) {
      z.att -= dt; z.yaw += turn(z.yaw, yawTo(dx, dz)) * (1 - Math.exp(-8 * dt));
      if (!z.frappe && z.att < .55) { z.frappe = true; if (d < portee + .8 && !this.cine) { this.say("griffe", { x: z.x, y: z.y + 1.2, z: z.z, porte: cible !== p });
        if (cible === p) { if (p.mode === "auto") this.hurtCar(p.car, gros ? 60 : 22, z); else this.hurt(p, (gros ? 30 : 10) * (.6 + .8 * this.level.hurt), z); }
        else if (cible.hp > 0) { cible.hp = Math.max(0, cible.hp - (gros ? 16 : 2.5) * this.level.z); if (!cible.hp) this.say("porte", { x: cible.x, y: cible.y, z: cible.z }); }
        else { S.coeur = Math.max(0, S.coeur - (gros ? 4 : .8) * this.level.z); if (!S.coeur && !this.done) { this.done = { win: false, siege: true, vague: S.vague, kills: p.kills, time: this.time, place: 2, perdu: "immeuble" }; } } } }
    } else if (d < portee) { z.att = gros ? 1.5 : cible === p ? 1.2 : 1.6; z.frappe = false; }
    else { const v = cible !== p && d > 3 && this.vers(z.np, z.x, z.z); if (v) { wx = v[0]; wz = v[1]; z.yaw += turn(z.yaw, yawTo(wx, wz)) * (1 - Math.exp(-7 * dt)); } else { wx = dx / d; wz = dz / d; [wx, wz] = this.contourne(z, wx, wz, dt); } }
    const x = z.x, y = z.z, sp = z.vit * (z.hitT < .25 ? .45 : 1); this.body(z, wx, wz, sp, dt); if (!z.alive) return;
    if (wx || wz) { if (Math.hypot(z.x - x, z.z - y) < sp * dt * .2) { z.stuck += dt; z.stuckAll = (z.stuckAll || 0) + dt; } else z.stuck = Math.max(0, z.stuck - dt * 2); }
    z.body = z.yaw;
  }
  contourne(b, wx, wz, dt) { // essaie des directions de plus en plus écartées
    if (b.detour > 0) b.detour -= dt;
    const base = Math.atan2(wz, wx), y = b.y + .75, ok = (a) => { const cx = Math.cos(a), cz = Math.sin(a), L = 2.6; return height(b.x + cx * 3, b.z + cz * 3) > .1 && [-.4, .4].every((o) => rayWorld(b.x - cz * o, y, b.z + cx * o, cx, 0, cz, L, false) >= L); };
    let a = base; const S = b.hand || 1;
    if (b.stuck > .7) { b.hand = -S; b.detour = 1.1; b.dir = base + S * (1.6 + this.r()); b.stuck = 0; }
    if (b.detour > 0 && ok(b.dir)) a = b.dir; else for (const o of [0, .45 * S, -.45 * S, .9 * S, -.9 * S, 1.4 * S, -1.4 * S, 2 * S, -2 * S, 2.7 * S]) if (ok(base + o)) { a = base + o; if (Math.abs(o) > .8) { b.hand = Math.sign(o); b.detour = .6; b.dir = a; } break; }
    b.yaw += turn(b.yaw, yawTo(Math.cos(a), Math.sin(a))) * (1 - Math.exp(-7 * dt)); return [Math.cos(a), Math.sin(a)];
  }
  actor(o) { return { x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, yaw: 0, body: o.yaw || 0, pitch: 0, hp: 100, sh: 0, alive: true, mode: "pied", kits: 0, cool: 0, load: 0, heal: 0, kills: 0, ground: true, aiming: false, bloom: 0, hitT: 9, shotT: 9, walk: 0, gren: 0, fumi: 0, mine: 0, jet: "gren", loadT: 0, bas: 0, accroupi: false, grimpe: 0, ouvre: 0, ramasse: 0, troc: 0, ...o }; }
  get alive() { return this.all.filter((a) => a.alive).length; }
  say(t, d) { this.ev.push({ t, ...d }); }

  /* ----- Tempête ----- */
  nextZone() {
    const z = this.zone, p = PHASES[z.phase]; let x = z.x, y = z.z;
    for (let i = 0; i < 60; i++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * Math.max(0, Math.min(z.r, 330) - p[2]) * .8, nx = z.x + Math.cos(a) * d, nz = z.z + Math.sin(a) * d; if (Math.hypot(nx, nz) < 250 && height(nx, nz) > 1.5 && height(nx, nz) < 45) { x = nx; y = nz; break; } }
    z.next = { x, z: y, r: p[2] }; z.from = { x: z.x, z: z.z, r: z.r };
  }
  stepZone(dt) {
    const z = this.zone, p = PHASES[z.phase]; if (!p) return;
    z.t -= dt;
    if (z.moving) { const k = clamp(1 - z.t / p[1], 0, 1); for (const c of ["x", "z", "r"]) z[c] = z.from[c] + (z.next[c] - z.from[c]) * k; }
    if (z.t <= 0) { if (!z.moving) { z.moving = true; z.t = p[1]; this.say("tempete"); } else { z.moving = false; z.phase++; if (PHASES[z.phase]) { z.t = PHASES[z.phase][0]; this.nextZone(); } } }
  }
  get zoneHurt() { return PHASES[Math.min(this.zone.phase, 4)][3]; }
  outside(a) { return dist(a, this.zone) > this.zone.r; }

  /* ----- Tir ----- */
  trace(ox, oy, oz, dx, dy, dz, max, skip) {
    let t = rayWorld(ox, oy, oz, dx, dy, dz, max), who = null; const obj = touche;
    for (const a of this.all) if (a.alive && a !== skip && a.mode !== "auto" && !(skip?.team && a.team === skip.team)) { const s = rayRound(ox, oy, oz, dx, dy, dz, a, .48 * (a.s || 1), a.y, a.y + (1.85 - .6 * (a.bas || 0)) * (a.s || 1), t); if (s < t) { t = s; who = a; } }
    for (const c of this.cars) if (!c.places.includes(skip) && Math.abs(c.x - ox) + Math.abs(c.z - oz) < t + 9) { const s = VEH.rayon(ox, oy, oz, dx, dy, dz, c, t); if (s < t) { t = s; who = c; } }
    if (!who && t < max && this.batis.length) who = this.pieceTouchee(ox, oy, oz, dx, dy, dz, t);
    return { t, who, obj: who ? null : obj, x: ox + dx * t, y: oy + dy * t, z: oz + dz * t };
  }
  sees(a, b) { const dx = b.x - a.x, dy = b.y - a.y - .2, dz = b.z - a.z, d = Math.hypot(dx, dy, dz) || 1; for (const f of this.fumees) { const u = clamp(((f.x - a.x) * dx + (f.y - a.y - 1.6) * dy + (f.z - a.z) * dz) / (d * d), 0, 1); if (Math.hypot(a.x + dx * u - f.x, a.y + 1.6 + dy * u - f.y, a.z + dz * u - f.z) < f.r * Math.min(1, f.t / 2)) return false; } return rayWorld(a.x, a.y + 1.6, a.z, dx / d, dy / d, dz / d, d) >= d - .1; }
  shoot(a, tx, ty, tz, err) {
    const g = GUNS[a.gun], m = a.guns[a.gun]; a.cool = 1 / g.rate; if (!g.melee) m.mag--; a.shotT = 0; a.heal = 0;
    const rx = Math.cos(a.yaw), rz = -Math.sin(a.yaw), ox = a.x + rx * .3 - Math.sin(a.yaw) * .5, oy = a.y + 1.42 - .3 * (a.bas || 0), oz = a.z + rz * .3 - Math.cos(a.yaw) * .5;
    let dx = tx - ox, dy = ty - oy, dz = tz - oz; const n = Math.hypot(dx, dy, dz) || 1; dx /= n; dy /= n; dz /= n;
    if (g.melee) { const c = a === this.me ? this.camera(a) : { x: a.x, y: a.y + 1.5, z: a.z }; return this.frappe(a, c.x, c.y, c.z, ...(a === this.me ? c.f : [dx, dy, dz])); }
    if (g.orbe) { this.say("tir", { gun: a.gun, me: a === this.me, x: ox, y: oy, z: oz }); const V = g.fusee ? 52 : 34; this.grenades.push({ x: ox + dx * .6, y: oy, z: oz + dz * .6, vx: dx * V, vy: dy * V + (g.fusee ? 0 : 2.2), vz: dz * V, t: 4, a, orbe: true, fusee: !!g.fusee, k: g.dmg / 110 * (1 + .09 * (m.r || 0)) }); a.bloom = .03; return; }
    this.say("tir", { gun: a.gun, me: a === this.me, x: ox, y: oy, z: oz });
    for (let i = 0; i < g.balls; i++) {
      const s = g.spread + err, u = this.r() * 6.283, q = Math.sqrt(this.r()) * s; let vx = dx + Math.cos(u) * q, vy = dy + Math.sin(u) * q * .8, vz = dz + Math.cos(u + 1.57) * q; const l = Math.hypot(vx, vy, vz); vx /= l; vy /= l; vz /= l;
      const h = this.trace(ox, oy, oz, vx, vy, vz, g.range, a); this.say("trace", { gun: a.gun, x: ox, y: oy, z: oz, X: h.x, Y: h.y, Z: h.z, hit: h.t < g.range, metal: !!h.who, me: a === this.me, s: !h.who ? "" : h.who.build ? h.who.m || "bois" : h.who.car ? "metal" : "corps" });
      { const v = rayVitre(ox, oy, oz, vx, vy, vz, h.t); if (v) this.brise(v.v, a, ox + vx * v.t, oy + vy * v.t, oz + vz * v.t); } // la balle traverse la vitre et la fait voler
      if (!h.who) { if (h.obj?.casse) this.abime(h.obj, g.dmg, a); continue; }
      const far = clamp(1.25 - h.t / g.range * .6, .55, 1); let d = g.dmg * far * (1 + .09 * (m.r || 0));
      if (h.who.build) { this.casse(h.who, d, a); if (a === this.me) this.say("touche", { head: false, d, x: h.x, y: h.y, z: h.z, mur: true }); continue; }
      if (h.who.car) { VEH.balle(this, h.who, d, a, h.x, h.y, h.z); if (a === this.me) this.say("touche", { head: false, d: d * .8, x: h.x, y: h.y, z: h.z }); continue; }
      const head = h.y > h.who.y + (1.5 - .55 * (h.who.bas || 0)) * (h.who.s || 1); if (head) d *= 1.7; if (h.who === this.me) d *= this.level.hurt; else if (a.bot && !this.siege) d *= this.equipe ? .5 : this.royale ? .17 : .3; // les robots se blessent peu entre eux : la partie dure
      this.hurt(h.who, d, a); if (a === this.me) { this.say("touche", { head, kill: !h.who.alive, d, x: h.x, y: h.y, z: h.z }); if (head && !h.who.alive) this.stat.tete++; }
    }
    a.bloom = Math.min(.05, a.bloom + g.kick * .8);
  }
  hurt(a, d, from) {
    if (!a.alive || this.done || a.abri > 0 || (from && from !== a && from.team && from.team === a.team)) return;
    if (a.zombie && from === this.me) d *= 1 + .25 * this.base.arme; const s = Math.min(a.sh, d); a.sh -= s; a.hp -= d - s; a.hitT = 0; if (a === this.me && from) this.say("aie", { x: from.x, z: from.z });
    if (from && from !== a && a.bot) { a.enemy = from; a.seen = Math.max(a.seen, .3); if (a.zombie) a.rage = 7; }
    if (a.hp > 0) return;
    const place = this.alive; a.alive = false; a.hp = 0; if (from && from !== a) { from.kills = (from.kills || 0) + 1; if (from === this.me) { const S = this.stat; S.serie = this.time - S.serieT < 4 ? S.serie + 1 : 1; S.serieT = this.time; if (S.serie > 1) this.say("serie", { n: S.serie }); } }
    this.say("mort", { who: a, from }); if (a.zombie) { a.repos = 2.6; this.siege.tues++; if (!from) this.me.kills++; this.base.argent += a.type === "colosse" ? 120 : a.type === "coureur" ? 15 : 10; if (this.r() < (a.type === "colosse" ? 1 : .42)) { if (this.bags.length > 30) this.bags.splice(0, 8); this.bags.push({ x: a.x, z: a.z, y: floorAt(a.x, a.z, a.y) }); } } else if (this.royale) this.lache(a); else if (a.bot) this.bags.push({ x: a.x, z: a.z, y: floorAt(a.x, a.z, a.y) }); if (a.car) { a.car.driver = null; a.car = null; }
    if (this.equipe) { a.retour = RETOUR; a.morts = (a.morts || 0) + 1; if (from && from.team && from !== a) this.equipe.score[from.team]++; return; }
    if (a === this.me) this.done = this.siege ? { win: false, siege: true, vague: this.siege.vague, kills: a.kills, time: this.time, place: 2 } : { win: false, place, kills: a.kills, time: this.time };
    else if (this.siege) return;
    else if (this.me.alive && this.alive === 1) this.done = { win: true, place: 1, kills: this.me.kills, time: this.time };
    else if (this.demo && this.alive <= 1) this.done = { win: false };
  }
  hurtCar(c, d, from) { VEH.degat(this, c, d, from); }

  /* ----- Coffres, voitures ----- */
  give(a, g) { const G = GUNS[g], add = G.mag * 2; if (a.guns[g]) { a.guns[g].res += a.bot ? 0 : add; return `Munitions ${G.nom.toLowerCase()} +${add}`; } a.guns[g] = { mag: G.mag, res: a.bot ? 1e9 : add }; a.gun = g; a.load = 0; return G.nom; }
  openChest(a, c) {
    if (this.royale) return this.coffreRoyale(a, c);
    c.open = true; const u = this.r(), g = u < .32 ? "fusil" : u < .58 ? "mitraillette" : u < .8 ? "pompe" : a.bot ? "fusil" : "sniper", got = [this.give(a, g)];
    if (a === this.me) { this.stat.coffres++; if (this.r() < .5) { a.gren = Math.min(4, a.gren + 1); got.push("Grenade"); } }
    if (this.r() < .55) { a.sh = Math.min(100, a.sh + 50); got.push("Bouclier +50"); } else { a.kits = Math.min(5, a.kits + 1); got.push("Trousse de soin"); }
    this.say("coffre", { me: a === this.me, x: c.x, y: c.y, z: c.z, got });
  }
  leave(p) { VEH.descend(this, p); }
  stepCar(c, dt, s) { VEH.pas(this, c, dt, s); }

  /* ----- Corps à pied ----- */
  body(a, wx, wz, speed, dt) {
    const wet = height(a.x, a.z) < -.8 && a.y < 0; if (wet) speed *= .5;
    const k = a.ground ? 12 : 2.5; a.vx = ease(a.vx, wx * speed, k, dt); a.vz = ease(a.vz, wz * speed, k, dt);
    a.x += a.vx * dt; a.z += a.vz * dt; const r = Math.hypot(a.x, a.z); if (r > BORD) { a.x *= BORD / r; a.z *= BORD / r; }
    pushOut(a, .4, 1.7 - .6 * (a.bas || 0)); a.vy -= 21 * dt; a.y += a.vy * dt; const f = Math.max(floorAt(a.x, a.z, a.y), -1.05);
    if (a.y <= f || (a.ground && a.vy <= 0 && a.y - f < .4)) { if (a.vy < -17) this.hurt(a, (-a.vy - 17) * 6, null); if (a.vy < -8.5 && a === this.me) this.say("atterri", { v: -a.vy, x: a.x, y: f, z: a.z }); a.y = f; a.vy = 0; a.ground = true; } else a.ground = false;
    a.walk += Math.hypot(a.vx, a.vz) * dt;
  }
  tick(a, dt) {
    a.cool = Math.max(0, a.cool - dt); a.hitT += dt; a.shotT += dt; a.loadT += dt; a.bloom = ease(a.bloom, 0, 5, dt); const G = GUNS[a.gun], m = a.guns[a.gun];
    // posture : la hauteur suit l'accroupissement ; sous un linteau on reste baissé
    if (a.bas > .5 && a.mode === "pied" && (!a.accroupi || a.force)) { const bas = !!gene(a.x, a.z, a.y + 1.15, a.y + 1.72, .36); if (bas && !a.accroupi) a.accroupi = a.force = true; else if (!bas && a.force) a.accroupi = a.force = false; }
    a.bas = ease(a.bas || 0, a.accroupi || a.grimpe > 0 ? 1 : 0, 10, dt); a.troc = Math.max(0, (a.troc || 0) - dt); if (a.inspecte) a.inspecte = a.shotT < .3 || a.load > 0 || a.troc > 0 || a.act ? 0 : Math.max(0, a.inspecte - dt); if (a.vers && a.troc <= .2) { a.gun = a.vers; a.vers = null; }
    if (a.act) { const q = a.act; q.t += dt; a[q.k] = Math.min(.999, q.t / q.d); if (q.t >= q.d) { a[q.k] = 0; a.act = null; q.fin?.(); } }
    if (a.load > 0 && (a.load -= dt) <= 0) { const n = Math.max(0, Math.min(G.un ? 1 : G.mag, G.mag - m.mag, m.res)); m.mag += n; m.res -= n; a.load = G.un && m.mag < G.mag && m.res > 0 ? G.load : 0; if (G.un) a.charge = (a.charge || 0) + 1; }
    if (this.outside(a)) { a.burn = (a.burn || 0) + dt; if (a.burn > .5) { a.burn -= .5; const s = a.sh; a.sh = 0; this.hurt(a, this.zoneHurt * .5, null); a.sh = s; } }
  }
  /* ----- Posture, escalade, gestes, monde interactif ----- */
  leve(a) { if (a.accroupi && !gene(a.x, a.z, a.y + 1.15, a.y + 1.72, .36)) a.accroupi = a.force = false; return !a.accroupi; }
  geste(a, k, d, fin) { if (a.act) a[a.act.k] = 0; a.act = { k, t: 0, d, fin }; a[k] = .001; }
  // Change d'arme : l'ancienne est rangée, la nouvelle sort à mi-geste ; pas de tir pendant ce temps.
  degaine(a, g) { if (g === (a.vers || a.gun)) return; a.vers = g; a.troc = .4; a.load = 0; a.cool = Math.max(a.cool, .4); if (a.act) { a[a.act.k] = 0; a.act = null; } if (a === this.me) this.say("arme", { gun: g }); }
  // Rebord franchissable dans la direction (dx, dz) : de 0,6 m à max au-dessus des pieds, avec la place de s'y tenir baissé.
  rebord(a, dx, dz, max = 2.2) {
    const n = Math.hypot(dx, dz); if (n < .01) return null; dx /= n; dz /= n;
    let lib = 9, o = null; for (const y of [.35, .8, 1.3]) { const t = rayWorld(a.x, a.y + y, a.z, dx, 0, dz, 1.15, false); if (t < lib) { lib = t; o = touche; } } if (lib >= 1.15) return null;
    let best = null; for (const d of [lib + .5, lib + .22]) { const x = a.x + dx * d, z = a.z + dz * d, y = floorAt(x, z, a.y + max - .55, .05), h = y - a.y; if (h < .6 || h > max || gene(x, z, y + .06, y + 1.1, .2)) continue; best = { x, y, z, h, d }; break; }
    if (!best || (best.y + 1.1 > a.y + 1.75 && gene(a.x, a.z, a.y + 1.75, best.y + 1.1, .3))) return null;
    for (const y of [.3, .95]) if (rayWorld(a.x, best.y + y, a.z, dx, 0, dz, best.d, false) < best.d) return null; // rien entre soi et le dessus du rebord
    // Rebord mince (appui de fenêtre, muret) : si la place est libre derrière, on passe par-dessus au lieu de s'arrêter dessus.
    if (best.d < lib + .4) { const d = lib + 1, x = a.x + dx * d, z = a.z + dz * d, y = floorAt(x, z, best.y + .2, .05); if (y < best.y - .3 && !gene(x, z, best.y + .06, best.y + 1.1, .3) && !gene((x + best.x) / 2, (z + best.z) / 2, best.y + .06, best.y + 1.1, .2) && rayWorld(best.x, best.y + .5, best.z, dx, 0, dz, d - best.d, false) >= d - best.d) { best.x = x; best.z = z; best.d = d; best.saute = true; } }
    return { ...best, lib, dx, dz, o };
  }
  hisse(a, L) {
    const v = vitrePres(a.x + L.dx * (L.lib + .2), a.z + L.dz * (L.lib + .2), L.y, .5); if (v) this.brise(v, a, v.x, (v.y0 + v.y1) / 2, v.z);
    a.gr = { x0: a.x, y0: a.y, z0: a.z, x: L.x, y: L.y, z: L.z, d: .42 + .2 * L.h + (L.saute ? .18 : 0), saute: L.saute, yaw: yawTo(L.dx, L.dz), dx: L.dx, dz: L.dz }; a.grimpe = .001; a.accroupi = false; a.glisse = 0; a.heal = 0; a.load = 0; a.vx = a.vz = a.vy = 0; if (a.act) { a[a.act.k] = 0; a.act = null; }
    this.say("grimpe", { me: a === this.me, x: L.x, y: L.y, z: L.z, h: L.h });
  }
  // Hissage : le corps monte le long de la face, puis avance sur le rebord. Aucune physique pendant ce temps.
  monte(a, dt) {
    const g = a.gr, e = (q) => q * q * (3 - 2 * q); a.grimpe = Math.min(1, a.grimpe + dt / g.d); const k = a.grimpe, u = e(clamp(k / .62, 0, 1)), v = e(clamp((k - .55) / .45, 0, 1));
    a.y = g.y0 + (g.y - g.y0) * u; a.x = g.x0 + (g.x - g.x0) * v; a.z = g.z0 + (g.z - g.z0) * v; a.vx = a.vz = a.vy = 0; a.ground = false; a.body += turn(a.body, g.yaw) * (1 - Math.exp(-14 * dt)); a.walk += dt;
    if (k >= 1) { a.grimpe = 0; a.gr = null; a.ground = !g.saute; a.bas = 1; a.vx = g.dx * 2.4; a.vz = g.dz * 2.4; if (gene(a.x, a.z, a.y + 1.15, a.y + 1.72, .36)) a.accroupi = a.force = true; pushOut(a, .4, 1.1); }
  }
  battant(d, ouverte, a) { if (d.ouverte === ouverte) return; const nx = d.X ? 1 : 0, nz = d.X ? 0 : 1; d.cote = (a.x - d.x) * nx + (a.z - d.z) * nz > 0 ? -1 : 1; porte(d, ouverte); this.say("battant", { x: d.x, y: d.y + 1.1, z: d.z, ouverte, me: a === this.me }); }
  brise(v, a, x, y, z) { if (v.cassee) return; v.cassee = true; this.say("brise", { vitre: v.i, x, y, z, X: v.X, me: a === this.me }); }
  // Objet du décor marqué cassable : il cède sous les tirs et la pioche, et rend sa matière.
  abime(o, d, a, pioche) {
    if (o.zone?.mort) return; o.pv = (o.pv ?? 70) - d; const m = /Barrel|metal/.test(o.zone?.m || "") ? "metal" : "bois"; if (pioche) this.say("recolte", { me: false, m, n: 0, x: o.x, y: o.y1 - .3, z: o.z }); if (o.pv > 0) { this.say("eclat", { m, x: o.x, y: o.y1 - .3, z: o.z }); return; }
    retire(o); Partie.brises.push(o); const Z = o.zone; if (Z) { Z.mort = true; for (const q of decorZone) if (q !== Z && !q.mort && q.m === Z.m && Math.hypot(q.x - Z.x, q.z - Z.z) < .9 && q.y > Z.y + .3) q.mort = true; } // ce qui était posé dessus part avec
    const n = m === "metal" ? 18 : 10; if (a?.mats) a.mats[m] = Math.min(999, a.mats[m] + n);
    this.say("brise", { objet: Z, m, n: a?.mats ? n : 0, x: o.x, y: o.y1 - .4, z: o.z, me: a === this.me });
  }
  reload(a) { const G = GUNS[a.gun], m = a.guns[a.gun]; if (!a.load && m.mag < G.mag && m.res > 0) { a.load = G.load; a.loadT = 0; if (a === this.me) this.say("recharge"); } }

  // Vue par les yeux : choisie dans les réglages, ou en visant avec la lunette.
  oeil(p) { return p.alive && p.mode === "pied" && !this.done && (p.fp || (GUNS[p.gun].lunette && p.zoom > .55)); }
  camera(p = this.me) {
    const cp = Math.cos(p.pitch), f = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp], rt = [Math.cos(p.yaw), 0, -Math.sin(p.yaw)];
    if (p.mode === "auto" && p.car) return VEH.camera(this, p);
    if (this.oeil(p)) { const b = p.glisse > 0 ? .75 : 1.64 - .55 * (p.bas || 0); return { x: p.x + f[0] * .12, y: p.y + b, z: p.z + f[2] * .12, f, fp: true }; }
    const on = p.mode === "auto", up = on ? 2.3 : p.glisse > 0 ? 1.1 : 1.62 - .48 * (p.bas || 0), back = p.mode === "chute" ? 9 : on ? 7.5 : 3.5 - 1.6 * (p.zoom || 0) + .55 * (p.elan || 0) - .35 * (p.bas || 0) * (1 - (p.zoom || 0)), side = p.mode === "pied" ? .62 - .12 * (p.zoom || 0) : 0;
    let px = p.x, py = p.y + up, pz = p.z; if (side) { let t = Math.max(0, rayWorld(px, py, pz, rt[0], 0, rt[2], side + .25, false) - .25); while (t > 0 && gene(px + rt[0] * t, pz + rt[2] * t, py - .14, py + .14, .2)) t = Math.max(0, t - .15); px += rt[0] * t; pz += rt[2] * t; }
    // Collision : cinq rayons (centre, côtés, haut, bas) pour que ni l'image ni ses bords n'entrent dans un mur ; le recul revient en douceur (camD).
    let brut = rayWorld(px, py, pz, -f[0], -f[1], -f[2], back + .3, false) - .3; for (const [a, b] of [[.22, 0], [-.22, 0], [0, .2], [0, -.16]]) brut = Math.min(brut, rayWorld(px + rt[0] * a, py + b, pz + rt[2] * a, -f[0], -f[1], -f[2], back + .3, false) - .24);
    for (let i = 0; i < 5 && brut > .06 && gene(px - f[0] * brut, pz - f[2] * brut, py - f[1] * brut - .14, py - f[1] * brut + .14, .17); i++) brut *= .6; // incidence rasante : on se rapproche encore
    const d = Math.max(.06, Math.min(brut, p === this.me && p.camD !== undefined ? p.camD : 99)), y = py - f[1] * d, X = px - f[0] * d, Z = pz - f[2] * d;
    return { x: X, y: Math.max(y, height(X, Z) + .35, .35), z: Z, f, brut: Math.max(.06, brut), d, back };
  }

  /* ----- Joueur ----- */
  stepMe(s, dt) {
    const p = this.me; this.tick(p, dt); if (!p.alive) return;
    p.zoom = ease(p.zoom || 0, s.aim && p.mode === "pied" ? 1 : 0, 12, dt); p.aiming = s.aim;
    let px = 0, py = 0, slow = 1 - (GUNS[p.gun].lunette ? .78 : .45) * p.zoom, dyaw = -s.look[0] * Math.abs(s.look[0]) * 3.4 * s.sens, dp = -s.look[1] * Math.abs(s.look[1]) * 2.2 * s.sens;
    if (this.assist && !s.mouse && p.mode === "pied") {
      let best = null, ba = .15; const c = this.camera();
      for (const b of this.all) if (b.bot && b.alive && !(p.team && b.team === p.team)) { const dx = b.x - c.x, dz = b.z - c.z, d = Math.hypot(dx, dz); if (d > 80) continue; const y = turn(p.yaw, yawTo(dx, dz)), q = Math.atan2(b.y + 1.15 - c.y, d) - p.pitch, e = Math.hypot(y, q); if (e < Math.max(ba, 1 / d) && e < .35 && this.sees(p, b)) { ba = e; best = [y, q]; } }
      if (best) { slow *= .6; if (s.aim || s.fire) { const k = s.aim ? 5 : 2.5; px = best[0] * k; py = best[1] * k; } }
    }
    p.yaw += (dyaw * slow + px) * dt + s.dx * (GUNS[p.gun].lunette ? slow : 1); p.pitch = clamp(p.pitch + (dp * slow + py) * dt + s.dy * (GUNS[p.gun].lunette ? slow : 1), -1.35, 1.2);
    const fx = -Math.sin(p.yaw), fz = -Math.cos(p.yaw), [mx, my] = s.move, wx = Math.cos(p.yaw) * mx - fx * my, wz = -Math.sin(p.yaw) * mx - fz * my, n = Math.min(1, Math.hypot(mx, my));

    if (p.mode === "chute") {
      p.vx = ease(p.vx, fx * 6 + wx * 15, 1.6, dt); p.vz = ease(p.vz, fz * 6 + wz * 15, 1.6, dt); p.y -= (s.aim ? 24 : 11) * dt; p.x += p.vx * dt; p.z += p.vz * dt; p.body = p.yaw; pushOut(p, .5);
      const f = Math.max(floorAt(p.x, p.z, p.y), -1); if (p.y <= f + .1) { p.y = f; p.mode = "pied"; p.vy = 0; p.pitch = -.08; this.say("sol"); } this.prompt = null; return;
    }
    if (p.mode === "auto") {
      VEH.aBord(this, p, s, mx, dt); return;
    }
    if (p.grimpe > 0) { this.monte(p, dt); p.run = false; this.prompt = null; this.held = s.fire; return; }
    const veutCourir = n > .92 && my < -.5 && !s.aim && !s.fire && !p.heal, run = veutCourir && !p.accroupi; p.elan = ease(p.elan || 0, run ? 1 : 0, 4, dt);
    // Escalade : saut maintenu devant un rebord (jusqu'à 2,2 m), ou tout seul en sprint sur un obstacle bas.
    if ((s.jump || (run && p.ground)) && !p.glisse && p.vy > -7) { const L = n > .3 ? this.rebord(p, wx, wz, s.jump ? 2.2 : 1.25) : s.jump ? this.rebord(p, fx, fz, 2.2) : null; if (L && (s.jump || (L.lib < .75 && !L.o?.piece))) { this.hisse(p, L); p.run = false; this.prompt = null; this.held = s.fire; return; } }
    if (s.jump && p.ground && this.leve(p)) { p.vy = 7.6; p.ground = false; this.say("saut"); }
    // Même commande : glissade en pleine course, sinon on s'accroupit ou on se relève.
    if (s.glisse && p.ground && !p.glisse) { if (run) { p.glisse = .75; p.gx = wx / n; p.gz = wz / n; p.heal = 0; this.say("glisse"); } else if (p.accroupi) this.leve(p); else { p.accroupi = true; p.force = false; this.say("accroupi"); } }
    if (s.accroupi && p.ground) { if (p.accroupi && !p.force) this.leve(p); else { p.accroupi = true; p.force = false; this.say("accroupi"); } }
    if (p.glisse > 0) { p.glisse = Math.max(0, p.glisse - dt); if (!p.ground) p.glisse = 0; }
    if (p.glisse > 0) this.body(p, p.gx, p.gz, 5 + 9 * p.glisse, dt); else this.body(p, wx, wz, (p.accroupi ? 2.5 : s.aim ? 2.9 : p.heal ? 2.4 : run ? 8.2 : 5.4), dt); if (!p.alive) return;
    const face = s.aim || p.shotT < .6 ? p.yaw : n > .1 ? yawTo(wx, wz) : p.body; p.body += turn(p.body, face) * (1 - Math.exp(-14 * dt)); p.run = run;

    if (this.royale) { if (this.stepBati(p, s)) { this.held = s.fire; return; } if (s.slot >= 0) { const g = ["pioche", ...this.armes(p)][s.slot]; if (g) this.degaine(p, g); } }
    const troc = this.royale ? this.ramasse(p) : null;
    let near = null, nd = 2.6; for (const c of this.chests) if (!c.open && Math.abs(c.y - p.y) < 2) { const d = dist(c, p); if (d < nd) { nd = d; near = { text: p.act?.c === c ? "Ouverture…" : "Ouvrir le coffre", chest: c }; } }
    if (!near && troc) near = { text: `Échanger : ${this.nomButin(troc)}`, troc };
    if (!near) near = VEH.proche(this, p);
    if (this.siege && !near) for (const q of this.siege.portes) if (q.hp < q.max && Math.hypot(q.x - p.x, q.z - p.z) < 3.2) near = { text: p.repare ? "Réparation…" : "Réparer la porte", porte: q };
    if (p.repare) { const q = p.repare; if (s.fire || Math.hypot(q.x - p.x, q.z - p.z) > 3.6) p.repare = null; else if ((p.repT -= dt) <= 0) { q.hp = Math.min(q.max, q.hp + 100); p.repare = null; this.say("repare", { x: q.x, y: q.y, z: q.z }); } }
    if (!near) for (const d of PORTES) if (Math.abs(d.x - p.x) < 2.2 && Math.abs(d.z - p.z) < 2.2 && Math.abs(d.y - p.y) < 1.6 && Math.hypot(d.x - p.x, d.z - p.z) < 2.2) near = { text: d.ouverte ? "Fermer la porte" : "Ouvrir la porte", battant: d };
    this.prompt = near;
    if (s.useHit && near?.porte) { if (!p.repare) { p.repare = near.porte; p.repT = 1.1; p.heal = 0; this.say("clic"); } } else
    if (s.useHit) { if (near?.chest) { const c = near.chest; if (p.act?.c !== c) { p.heal = 0; this.geste(p, "ouvre", .7, () => { if (!c.open && p.alive && dist(c, p) < 3.4) this.openChest(p, c); }); p.act.c = c; this.say("geste", { k: "ouvre", x: c.x, y: c.y, z: c.z }); } } else if (near?.troc) { this.echange(p, near.troc); this.geste(p, "ramasse", .45); } else if (near?.battant) this.battant(near.battant, !near.battant.ouverte, p); else if (near?.car) { const c = near.car; if (p.act?.c !== c) { p.heal = 0; this.geste(p, "ouvre", .4, () => { if (p.alive && p.mode === "pied" && dist(c, p) < c.T.L / 2 + 2.6 && VEH.monte(this, p, c)) { p.yaw = c.yaw; p.pitch = -.16; } }); p.act.c = c; this.say("geste", { k: "ouvre", x: c.x, y: c.y + 1, z: c.z }); } } else this.reload(p); }
    if (s.swap) { const own = ["pioche", ...Object.keys(GUNS)].filter((g, j) => p.guns[g] && (j === 0 || g !== "pioche")), i = own.indexOf(p.gun); this.degaine(p, own[(Math.max(0, own.indexOf(p.vers || p.gun)) + s.swap + own.length) % own.length]); }
    if (s.inspecte && p.ground && !p.load) p.inspecte = 2.8;
    if (s.equip) { const L = Object.keys(JETS).filter((k) => p[k] > 0); if (L.length) { p.jet = L[(L.indexOf(p.jet) + 1) % L.length]; this.say("clic"); } }
    if (!(p[p.jet] > 0)) p.jet = Object.keys(JETS).find((k) => p[k] > 0) || "gren";
    if (s.gren && p[p.jet] > 0 && !p.repare) { const c = this.camera(); p[p.jet]--; p.shotT = 0; p.heal = 0; this.lancer(p, ...c.f, p.jet); }
    if (s.healHit && !p.heal) { if (p.kits && p.hp < (p.pots && p.sh < 100 ? 70 : 100)) { p.heal = 1.6; p.soigne = "kit"; } else if (p.pots && p.sh < 100) { p.heal = 1.3; p.soigne = "potion"; } else if (p.kits && p.hp < 100) { p.heal = 1.6; p.soigne = "kit"; } }
    if (p.heal > 0 && (p.heal -= dt) <= 0) { p.heal = 0; if (p.soigne === "potion") { p.pots--; p.sh = Math.min(100, p.sh + 50); } else { p.kits--; p.hp = Math.min(100, p.hp + 60); } this.say("soin"); }
    for (const b of this.bags) if (!b.got && dist(b, p) < 1.7 && Math.abs(b.y - p.y) < 2) { b.got = true; if (!p.act && Math.hypot(p.vx, p.vz) < 3.5) this.geste(p, "ramasse", .4); const g = GUNS[p.gun], got = [`Munitions +${g.mag}`]; p.guns[p.gun].res += g.mag; if (this.r() < .4) { p.kits = Math.min(5, p.kits + 1); got.push("Trousse de soin"); } this.say("coffre", { me: true, x: b.x, y: b.y, z: b.z, got }); }
    const G = GUNS[p.gun], m = p.guns[p.gun];
    if (s.fire && G.un && p.load && m.mag > 0 && !this.held) p.load = 0; // on peut tirer entre deux cartouches
    if (s.fire && p.act) { p[p.act.k] = 0; p.act = null; } // tirer interrompt le geste en cours
    if (s.fire && !p.cool && !p.load && !p.repare && !p.troc && (G.auto || !this.held)) {
      if (m.mag > 0) { const c = this.camera(), h = this.trace(c.x, c.y, c.z, ...c.f, Math.max(200, G.range), p), q = h.t < (c.fp ? 1 : 3.6) ? 60 : h.t; p.body = p.yaw; this.shoot(p, c.x + c.f[0] * q, c.y + c.f[1] * q, c.z + c.f[2] * q, (p.bloom * (s.aim ? .5 : 1) + (s.aim ? 0 : G.lunette ? .06 : .012) + (n > .3 ? .008 : 0)) * (1 - .45 * p.bas)); p.pitch += G.kick * (s.aim ? .7 : 1); }
      else { this.reload(p); if (!m.res) this.say("clic"); p.cool = .3; }
    }
    this.held = s.fire; if (m.mag <= 0 && !p.cool) this.reload(p);
  }

  /* ----- Robots ----- */
  stepBot(b, dt) {
    this.tick(b, dt); if (!b.alive) return; if (VEH.robot(this, b, dt)) return; if (b.grimpe > 0) { this.monte(b, dt); return; }
    const Z = this.zone;
    if ((b.think -= dt) <= 0) {
      b.think = .3 + this.r() * .15; let best = null, bd = 72;
      if (this.time > (this.equipe ? 1.5 : 7)) for (const a of this.all) if (a !== b && a.alive && a.mode !== "chute" && !(b.team && a.team === b.team)) { const d = dist(a, b); if (d < bd && (a === this.me || d < 42) && (d < 14 || a === b.enemy || Math.abs(turn(b.yaw, yawTo(a.x - b.x, a.z - b.z))) < 1.15) && this.sees(b, a)) { bd = d; best = a; } }
      if (this.royale) best = this.botRoyale(b, best);
      if (best !== b.target) { b.seen = 0; b.react = .85 - .45 * b.skill; } b.target = best; if (best) b.enemy = best; else if (b.enemy && !b.enemy.alive) b.enemy = null;
      const N = Z.next || Z, danger = dist(b, N) > N.r * .9 && (Z.moving || Z.t < 16);
      if (danger && !b.flee) { b.flee = true; b.goal = null; } if (!danger) b.flee = false;
      if (this.equipe) { if (!b.goal || dist(b, b.goal) < 4 || (b.goalT -= .4) < 0) { b.goalT = 22; const E = this.all.filter((a) => a.alive && a.team !== b.team), c = E.length && this.r() < .75 ? E[(this.r() * E.length) | 0] : null, C = this.carrefours, i = c ? C.reduce((k, q, j) => dist(q, c) < dist(C[k], c) ? j : k, 0) : (this.r() * C.length) | 0; b.goal = { ...C[i], n: i }; } } else
      if (!b.goal || dist(b, b.goal) < 2.2 || (b.goalT -= .4) < 0) {
        const c = b.goal?.chest; if (c && !c.open && dist(b, c) < 3) this.openChest(b, c);
        b.goalT = 26; b.goal = null;
        if (b.flee || N.r < 60) { for (let i = 0; i < 12 && !b.goal; i++) { const a = this.r() * 6.283, d = Math.sqrt(this.r()) * N.r * .8, x = N.x + Math.cos(a) * d, z = N.z + Math.sin(a) * d; if (height(x, z) > .8 && floorAt(x, z, 60) - height(x, z) < 1) b.goal = { x, z }; } b.goal ||= { x: N.x, z: N.z }; }
        else if (this.royale && (b.butinVu = this.butinProche(b, N))) b.goal = { x: b.butinVu.x, z: b.butinVu.z };
        else { const c = this.r() < .6 && this.chests.filter((c) => !c.open && dist(c, b) < 70 && dist(c, N) < N.r).sort((p, q) => dist(p, b) - dist(q, b))[0]; if (c) b.goal = { x: c.x, z: c.z, chest: c }; else { const p = spots[(this.r() * spots.length) | 0]; b.goal = dist({ x: p[0], z: p[1] }, N) < N.r ? { x: p[0], z: p[1] } : { x: N.x, z: N.z }; } }
      }
      if (b.kits && b.hp < 45 && !best) { b.kits--; b.hp = Math.min(100, b.hp + 50); }
      b.side = this.r() < .25 ? -b.side : b.side;
      for (const d of PORTES) if (!d.ouverte && Math.abs(d.x - b.x) < 4 && Math.abs(d.z - b.z) < 4 && Math.abs(d.y - b.y) < 2) this.battant(d, true, b); // les robots poussent les portes sur leur chemin
      // à couvert derrière un obstacle bas : on se baisse entre deux rafales
      b.couvert = false; if (best) { const dx = best.x - b.x, dz = best.z - b.z, d = Math.hypot(dx, dz) || 1; b.couvert = d > 6 && rayWorld(b.x, b.y + .55, b.z, dx / d, 0, dz / d, 2.4, false) < 2.4 && rayWorld(b.x, b.y + 1.35, b.z, dx / d, 0, dz / d, 2.4, false) >= 2.4; }
    }
    const t = b.target?.alive ? b.target : null; let wx, wz, speed = 5.2;
    if (t) {
      b.seen += dt; const dx = t.x - b.x, dz = t.z - b.z, d = Math.hypot(dx, dz) || 1, want = GUNS[b.gun].cat === "pompe" ? 7 : GUNS[b.gun].cat === "sniper" ? 32 : GUNS[b.gun].cat === "pistolet" ? 13 : 20, k = d > want * 1.4 ? 1 : d < want * .6 ? -.8 : 0; wx = dx / d * k - dz / d * b.side * .7; wz = dz / d * k + dx / d * b.side * .7; speed = 3.9;
      if (b.flee) { const q = dist(b, b.goal || Z) || 1, g = b.goal || Z; wx = (g.x - b.x) / q; wz = (g.z - b.z) / q; speed = 5; }
      b.yaw += turn(b.yaw, yawTo(dx, dz)) * (1 - Math.exp(-9 * dt)); b.pitch = Math.atan2(t.y - b.y, d); b.aiming = true;
      const G = GUNS[b.gun], m = b.guns[b.gun];
      if (G.un && b.load && m.mag >= 2) b.load = 0; if (b.seen > b.react && !b.load && d < G.range) {
        if (b.burst > 0) { b.burst -= dt; if (!b.cool && m.mag > 0) { const mv = Math.hypot(t.vx || 0, t.vz || 0), err = (.075 - .045 * b.skill) * this.level.aim * (1 + .7 * Math.exp(-b.seen)) + mv * .0022, lead = 0; this.shoot(b, t.x, t.y + 1.1, t.z, err + lead); if (!G.auto) b.cool += .18 + this.r() * .2; } if (b.burst <= 0) b.rest = .35 + this.r() * .8; }
        else if ((b.rest -= dt) <= 0) b.burst = .4 + this.r() * .8;
      }
      if (m.mag <= 0) this.reload(b);
      if (b.couvert && !b.flee && !(b.burst > 0)) { b.accroupi = true; wx *= .15; wz *= .15; } else this.leve(b);
      if (b.fixe > 0 && !b.flee) { b.fixe -= dt; wx = wz = 0; }
    } else {
      if (b.accroupi) this.leve(b);
      b.aiming = false; const g = b.goal || Z, d = dist(b, g) || 1; const v = g.n !== undefined && this.vers(g.n, b.x, b.z); if (v) { wx = v[0]; wz = v[1]; } else { wx = (g.x - b.x) / d; wz = (g.z - b.z) / d; } if (b.guns[b.gun].mag < GUNS[b.gun].mag * .5) this.reload(b);
    }
    // Contourne les obstacles : essaie des directions de plus en plus écartées.
    const w = Math.hypot(wx, wz); if (w > .05) {
      if (b.detour > 0) b.detour -= dt;
      const base = Math.atan2(wz, wx), y = b.y + .75, ok = (a) => { const cx = Math.cos(a), cz = Math.sin(a), L = 3.2; return height(b.x + cx * 3, b.z + cz * 3) > .1 && [-.45, .45].every((o) => rayWorld(b.x - cz * o, y, b.z + cx * o, cx, 0, cz, L, false) >= L); };
      let a = base; const S = b.hand || 1;
      // Obstacle franchissable sur la route : on l'escalade au lieu de tourner autour (toujours s'il est bas, jusqu'à 2,2 m quand on est coincé).
      if (b.ground && (b.stuck > .25 || !ok(base)) && !(b.gripT > 0)) { b.gripT = .35; const L = this.rebord(b, Math.cos(base), Math.sin(base), b.stuck > .25 ? 2.2 : 1.3); if (L && L.lib < .9 && !vitrePres(b.x + L.dx * (L.lib + .2), b.z + L.dz * (L.lib + .2), L.y, .5)) { b.stuck = 0; b.detour = 0; this.hisse(b, L); return; } } else b.gripT = Math.max(0, (b.gripT || 0) - dt);
      if (b.stuck > .7) { b.hand = -S; b.detour = .9; b.dir = base + S * (1.6 + this.r()); b.stuck = 0; }
      if (b.detour > 0 && ok(b.dir)) a = b.dir; else for (const o of [0, .45 * S, -.45 * S, .9 * S, -.9 * S, 1.4 * S, -1.4 * S, 2 * S, -2 * S, 2.7 * S]) if (ok(base + o)) { a = base + o; if (Math.abs(o) > .8) { b.hand = Math.sign(o); b.detour = .5; b.dir = a; } break; }
      wx = Math.cos(a) * Math.min(1, w); wz = Math.sin(a) * Math.min(1, w); if (!t) b.yaw += turn(b.yaw, yawTo(wx, wz)) * (1 - Math.exp(-7 * dt));
    }
    const x = b.x, z = b.z; this.body(b, wx, wz, speed, dt); if (w > .3 && Math.hypot(b.x - x, b.z - z) < speed * dt * .2) { b.stuck += dt; b.stuckAll = (b.stuckAll || 0) + dt; } else b.stuck = Math.max(0, b.stuck - dt * 2);
    if (t && b.stuck > .3) { b.side = -b.side; b.stuck = 0; if ((b.flips = (b.flips || 0) + 1) >= 2) { b.fixe = 1.4; b.flips = 0; } } // en combat, dos au mur : on repart de l'autre côté ; coincé des deux côtés, on tient la position
    b.body = b.yaw;
  }

  step(s, dt) {
    if (this.done && !this.demo) { this.after = (this.after || 0) + dt; this.me.victoire = !!this.done.win && this.me.alive; this.me.defaite = !this.done.win && this.me.alive; }
    this.time += dt;
    if (this.cine) { const c = this.cine; c.t += dt; if (c.t >= c.d || (c.t > .6 && (s.jump || s.useHit))) this.cine = null; s = { ...IDLE(), sens: s.sens }; }
    if (this.siege) { if (!this.done) this.stepSiege(dt); } else if (this.equipe) { if (!this.done) this.stepEquipes(dt); } else this.stepZone(dt);
    if (this.me.alive) this.stepMe(s, dt);
    { const p = this.me, c = this.camera(); if (c.brut !== undefined) p.camD = p.camD === undefined || c.brut < p.camD ? c.brut : Math.min(c.back, ease(p.camD, c.brut, 5, dt)); else p.camD = undefined; }
    for (const b of this.all) if (b.bot && b.alive) { if (b.zombie) this.stepZombie(b, dt); else this.stepBot(b, dt); }
    for (let i = 1; i < this.all.length; i++) for (let j = i + 1; j < this.all.length; j++) { const a = this.all[i], b = this.all[j]; if (!a.alive || !b.alive) continue; const d = dist(a, b); if (d < .9 && d > .001) { const p = (.9 - d) / 2 / d; a.x += (a.x - b.x) * p; a.z += (a.z - b.z) * p; b.x -= (a.x - b.x) * p; b.z -= (a.z - b.z) * p; } }
    if (this.royale) { this.stepButin(dt); Partie.restes = this.batis.flatMap((p) => p.boites); }
    if (this.grenades.length) this.grenades = this.grenades.filter((q) => this.stepGrenade(q, dt));
    if (this.fumees.length) this.fumees = this.fumees.filter((f) => (f.t -= dt) > 0);
    for (const c of this.cars) if (!c.driver) this.stepCar(c, dt, null);
  }
}
Object.assign(Partie.prototype, ROYALE);
export const IDLE = () => ({ move: [0, 0], look: [0, 0], dx: 0, dy: 0, aim: false, fire: false, jump: false, useHit: false, healHit: false, gren: false, equip: false, glisse: false, batir: false, aimHit: false, accroupi: false, inspecte: false, slot: -1, piece: -1, swap: 0, gas: 0, brake: 0, sens: 1, klaxon: false, pharesHit: false, siegeHit: false, vueHit: false });

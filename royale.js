// Battle royale : butin au sol, raretés, inventaire, récolte et construction. Aucun affichage ici.
import { height, floorAt, autour, ajoute, retire, spots } from "./carte.js";

export const RARETES = [
  { nom: "Commun", c: 0xb8bfca }, { nom: "Atypique", c: 0x58d463 }, { nom: "Rare", c: 0x3d9dff }, { nom: "Épique", c: 0xb56bff }, { nom: "Légendaire", c: 0xffb629 },
];
export const MUNS = { leger: "Balles légères", moyen: "Balles moyennes", cart: "Cartouches", lourd: "Balles lourdes", orbe: "Orbes" };
export const MATS = { bois: { nom: "Bois", pv: 150, c: 0xc98a4b }, pierre: { nom: "Pierre", pv: 280, c: 0xa7adb5 }, metal: { nom: "Métal", pv: 420, c: 0x6f8296 } };
export const PIECES = ["mur", "rampe", "sol", "toit"], NOMS = { mur: "Mur", rampe: "Rampe", sol: "Sol", toit: "Toit" };
export const PLACES_ARMES = 4, COUT = 10, CASE = 4, ETAGE = 3;
const LOT = { leger: 24, moyen: 20, cart: 6, lourd: 5, orbe: 2 };
import { tirage, JETS } from "./armes.js";
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
let GUNS; export const lier = (g) => { GUNS = g; };
const intervalle = (ox, oy, oz, dx, dy, dz, b) => { let a = 0, c = 1e9; const O = [ox, oy, oz], D = [dx, dy, dz], lo = [b.x - b.hx, b.y0, b.z - b.hz], hi = [b.x + b.hx, b.y1 + (b.pente ? b.pente.h : 0), b.z + b.hz]; for (let k = 0; k < 3; k++) { if (Math.abs(D[k]) < 1e-9) { if (O[k] < lo[k] || O[k] > hi[k]) return null; continue; } let p = (lo[k] - O[k]) / D[k], q = (hi[k] - O[k]) / D[k]; if (p > q) [p, q] = [q, p]; a = Math.max(a, p); c = Math.min(c, q); if (a > c) return null; } return [a, c]; };

export const R = {
  /* ----- Mise en place ----- */
  etat(a, g, r = 0, mag = GUNS[g].mag) { const k = GUNS[g].mun; return a.bot || !k || !a.amm ? { mag, res: 1e9, r } : { mag, r, get res() { return a.amm[k]; }, set res(v) { a.amm[k] = v; } }; },
  debutRoyale() {
    const p = this.me; this.royale = true; this.butin = []; this.batis = []; this.recolte = new Map(); this.pieceId = 0;
    p.amm = { leger: 36, moyen: 0, cart: 0, lourd: 0, orbe: 0 }; p.mats = { bois: 0, pierre: 0, metal: 0 }; p.pots = 0; p.bati = null; p.piece = 0;
    p.guns = { pioche: this.etat(p, "pioche"), pistolet: this.etat(p, "pistolet") }; p.gun = "pistolet";
    for (const b of this.all) if (b.bot) { b.mats = { bois: 30, pierre: 0, metal: 0 }; b.pots = 0; b.guns[b.gun].r = this.r() < .25 ? 1 : 0; b.batT = 4 + this.r() * 8; }
    spots.forEach(([x, z], i) => { if (i % 5 === 4) return; const u = this.r(), y = floorAt(x, z, height(x, z) + .5); if (u < .46) { const it = this.armeAuHasard(0); this.pose(it, x, y, z); this.pose({ k: "mun", m: GUNS[it.g].mun, n: LOT[GUNS[it.g].mun] }, x + 1.1, y, z + .4); } else if (u < .7) this.pose(this.munAuHasard(), x, y, z); else if (u < .8) this.pose({ k: this.r() < .5 ? "potion" : "soin" }, x, y, z); else if (u < .86) this.pose({ k: ["gren", "fumi", "mine"][(this.r() * 3) | 0] }, x, y, z); else this.pose({ k: "mat", m: this.r() < .6 ? "bois" : "pierre", n: 30 }, x, y, z); });
  },
  rarete(bonus) { const u = this.r(), T = bonus ? [.3, .62, .84, .96] : [.56, .83, .95, .99]; return T.findIndex((t) => u < t) < 0 ? 4 : T.findIndex((t) => u < t); },
  armeAuHasard(bonus) { const g = tirage(this.r()); return { k: "arme", g, r: this.rarete(bonus), mag: GUNS[g].mag }; },
  munAuHasard() { const K = Object.keys(LOT), m = K[Math.min(K.length - 1, (this.r() * 4.3) | 0)]; return { k: "mun", m, n: LOT[m] }; },
  pose(it, x, y, z) { Object.assign(it, { x, y, z, vx: 0, vy: 0, vz: 0, t: 9, id: this.pieceId++ }); this.butin.push(it); return it; },
  jette(it, x, y, z) { const a = this.r() * 6.283, v = 1.6 + this.r() * 1.6; Object.assign(it, { x, y: y + .6, z, vx: Math.cos(a) * v, vy: 4.6 + this.r(), vz: Math.sin(a) * v, t: 0, id: this.pieceId++ }); this.butin.push(it); if (this.butin.length > 260) this.butin.splice(0, 30); return it; },
  nomButin(it) { return it.k === "arme" ? `${GUNS[it.g].nom} ${RARETES[it.r].nom.toLowerCase()}` : it.k === "mun" ? `${MUNS[it.m]} +${it.n}` : it.k === "mat" ? `${MATS[it.m].nom} +${it.n}` : it.k === "potion" ? "Potion de bouclier" : JETS[it.k] ? JETS[it.k].nom : "Trousse de soin"; },
  stepButin(dt) { for (const it of this.butin) { it.t += dt; if (!it.vy && !it.vx) continue; it.vy -= 16 * dt; it.x += it.vx * dt; it.y += it.vy * dt; it.z += it.vz * dt; const f = floorAt(it.x, it.z, it.y + .5); if (it.y <= f) { it.y = f; it.vx = it.vy = it.vz = 0; } } if (this.butin.some((i) => i.got)) this.butin = this.butin.filter((i) => !i.got); },

  /* ----- Coffres et butin des éliminés ----- */
  coffreRoyale(a, c) {
    c.open = true; const arme = this.armeAuHasard(1), L = [arme, { k: "mun", m: GUNS[arme.g].mun, n: LOT[GUNS[arme.g].mun] * 2 }, { k: this.r() < .55 ? "potion" : "soin" }];
    if (this.r() < .35) L.push({ k: "gren" }); if (this.r() < .22) L.push({ k: this.r() < .5 ? "fumi" : "mine" }); if (this.r() < .5) L.push({ k: "mat", m: ["bois", "pierre", "metal"][(this.r() * 3) | 0], n: 30 });
    if (a === this.me) this.stat.coffres++;
    if (a.bot) { if (this.mieux(a, arme)) { this.prendArme(a, arme); L.shift(); } a.kits = Math.min(3, a.kits + 1); a.sh = Math.min(100, a.sh + 25); a.mats.bois += 20; L.length = Math.min(L.length, 2); }
    for (const it of L) this.jette(it, c.x, c.y + .3, c.z); this.say("coffre", { me: a === this.me, x: c.x, y: c.y, z: c.z, got: [] });
  },
  lache(a) {
    for (const g of Object.keys(a.guns)) if (g !== "pioche") this.jette({ k: "arme", g, r: a.guns[g].r || 0, mag: a.guns[g].mag }, a.x, a.y, a.z);
    const m = GUNS[a.gun].mun || "leger"; this.jette({ k: "mun", m, n: a.bot ? LOT[m] : Math.max(LOT[m], a.amm[m]) }, a.x, a.y, a.z);
    if (a.kits) this.jette({ k: "soin" }, a.x, a.y, a.z); if (a.pots || (a.bot && this.r() < .4)) this.jette({ k: "potion" }, a.x, a.y, a.z);
    const M = a.mats, k = M && Object.keys(M).sort((p, q) => M[q] - M[p])[0]; if (k && M[k] >= 10) this.jette({ k: "mat", m: k, n: Math.min(60, M[k]) }, a.x, a.y, a.z);
  },
  note(g, r) { return GUNS[g].rang + .6 * r; },
  mieux(a, it) { const m = a.guns[a.gun]; return a.gun === "pioche" || this.note(it.g, it.r) > this.note(a.gun, m.r || 0) + .25; },
  armes(a) { return Object.keys(GUNS).filter((g) => g !== "pioche" && a.guns[g]); },
  prendArme(a, it, remplace) {
    if (remplace && a.guns[remplace]) { const o = a.guns[remplace]; this.jette({ k: "arme", g: remplace, r: o.r || 0, mag: o.mag }, a.x, a.y, a.z); delete a.guns[remplace]; }
    a.guns[it.g] = this.etat(a, it.g, it.r, it.mag); a.gun = it.g; a.load = 0; a.cool = Math.max(a.cool, .25); it.got = true;
  },
  // Ramasse ce qui se prend tout seul ; renvoie l'arme à échanger s'il faut choisir.
  ramasse(p) {
    let choix = null, cd = 2.1;
    for (const it of this.butin) {
      if (it.got || it.t < .45 || Math.abs(it.y - p.y) > 2.2) continue; const d = dist(it, p); if (d > 2.1) continue;
      let pris = false;
      if (it.k === "mun") { p.amm[it.m] += it.n; pris = true; }
      else if (it.k === "mat") { p.mats[it.m] = Math.min(999, p.mats[it.m] + it.n); pris = true; }
      else if (it.k === "soin") { if (p.kits < 5) { p.kits++; pris = true; } }
      else if (it.k === "potion") { if (p.pots < 3) { p.pots++; pris = true; } }
      else if (JETS[it.k]) { if (p[it.k] < JETS[it.k].max) { p[it.k]++; pris = true; } }
      else if (d < 1.7) {
        const o = p.guns[it.g];
        if (o) { if (it.r > (o.r || 0)) { p.amm[GUNS[it.g].mun] += o.mag; this.prendArme(p, it); pris = true; } else if (it.mag > 0) { p.amm[GUNS[it.g].mun] += it.mag; it.mag = 0; this.say("butin", { nom: `${MUNS[GUNS[it.g].mun]} récupérées`, k: "mun", x: it.x, y: it.y, z: it.z }); } }
        else if (this.armes(p).length < PLACES_ARMES) { this.prendArme(p, it); pris = true; }
        else if (d < cd) { cd = d; choix = it; }
      }
      if (pris) { it.got = true; if (!p.act && p.ground && Math.hypot(p.vx, p.vz) < 3.5) this.geste(p, "ramasse", .4); this.say("butin", { nom: this.nomButin(it), k: it.k, r: it.r, x: it.x, y: it.y, z: it.z }); }
    }
    return choix;
  },
  echange(p, it) { const L = this.armes(p), sort = p.gun !== "pioche" ? p.gun : L.sort((a, b) => this.note(a, p.guns[a].r || 0) - this.note(b, p.guns[b].r || 0))[0]; this.prendArme(p, it, sort); this.say("butin", { nom: this.nomButin(it), k: "arme", r: it.r, x: p.x, y: p.y, z: p.z }); },

  /* ----- Pioche : récolte et coups ----- */
  frappe(a, ox, oy, oz, dx, dy, dz) {
    const h = this.trace(ox, oy, oz, dx, dy, dz, a === this.me && !this.oeil(a) ? 6.4 : 3.1, a); this.say("coup", { me: a === this.me, x: h.x, y: h.y, z: h.z, hit: !!h.who || h.t < 3 });
    if (h.who?.build) { this.casse(h.who, h.who.par === a ? 80 : 45, a); if (a === this.me) this.say("touche", { d: 45, x: h.x, y: h.y, z: h.z }); return; }
    if (h.who?.car) return this.hurtCar(h.who, 20, a);
    if (h.who) { this.hurt(h.who, 20, a); if (a === this.me) this.say("touche", { d: 20, kill: !h.who.alive, x: h.x, y: h.y, z: h.z }); return; }
    if (!a.mats) return; if (dist(h, a) > 3.4 || h.t >= 3) { h.x = a.x - Math.sin(a.yaw) * 1.3; h.z = a.z - Math.cos(a.yaw) * 1.3; h.y = a.y + 1.1; h.large = 1; }
    let o = null, bd = h.large ? 1.5 : .9; for (const q of autour(h.x, h.z)) { if (q.piece) continue; const d = q.hx ? Math.max(Math.abs(h.x - q.x) - q.hx, Math.abs(h.z - q.z) - q.hz) : Math.hypot(h.x - q.x, h.z - q.z) - q.r; if (d < bd && h.y < q.y1 + 1) { bd = d; o = q; } }
    if (!o) return; if (o.casse) return this.abime(o, 36, a, true); // objet cassable : deux coups de pioche
    const n = this.recolte.get(o) || 0; if (n >= 8) { if (a === this.me) this.say("butin", { nom: "Épuisé", k: "vide", x: h.x, y: h.y, z: h.z }); return; } this.recolte.set(o, n + 1);
    const m = o.kind === "arbre" || o.kind === "caisse" ? "bois" : /conteneur|objet|fontaine|cuve/.test(o.kind) ? "metal" : "pierre", q = o.kind === "arbre" || o.kind === "rocher" ? 12 : 8; a.mats[m] = Math.min(999, a.mats[m] + q);
    this.say("recolte", { me: a === this.me, m, n: q, x: h.x, y: h.y, z: h.z });
  },

  /* ----- Construction ----- */
  matiere(a) { return a.mats ? Object.keys(MATS).find((m) => a.mats[m] >= COUT) : null; },
  pieceVisee(a) { const c = this.camera(a), h = this.trace(c.x, c.y, c.z, ...c.f, c.fp ? 7 : 10.5, a); return h.who?.build ? h.who : null; },
  plan(a, type, yaw = a.yaw, pitch = a.pitch) {
    const q = ((Math.round(yaw / (Math.PI / 2)) % 4) + 4) % 4, f = [[0, -1], [-1, 0], [0, 1], [1, 0]][q], fx = -Math.sin(yaw), fz = -Math.cos(yaw), X = f[0] !== 0;
    let ref = null, rd = 7; for (const p of this.batis) { const d = Math.hypot(p.x - a.x, p.z - a.z); if (d < rd) { rd = d; ref = p; } }
    let base = a.y; if (ref) { base = ref.base + ETAGE * Math.round((a.y - ref.base) / ETAGE); if (base > a.y + .6) base -= ETAGE; }
    const P = { x: a.x + fx * 2.4, z: a.z + fz * 2.4 }, cx = Math.floor(P.x / CASE) * CASE + 2, cz = Math.floor(P.z / CASE) * CASE + 2, sol = (x, z) => floorAt(x, z, base + .6);
    let b;
    if (type === "mur") { const e = X ? { x: Math.round((a.x + f[0] * 2) / CASE) * CASE, z: Math.floor(a.z / CASE) * CASE + 2 } : { x: Math.floor(a.x / CASE) * CASE + 2, z: Math.round((a.z + f[1] * 2) / CASE) * CASE }; b = { x: e.x, z: e.z, hx: X ? .14 : 2, hz: X ? 2 : .14, y1: base + ETAGE }; b.y0 = Math.min(base, sol(b.x - (X ? 0 : 1.9), b.z - (X ? 1.9 : 0)), sol(b.x + (X ? 0 : 1.9), b.z + (X ? 1.9 : 0))) - .3; }
    else if (type === "rampe") { b = { x: cx, z: cz, hx: 2, hz: 2, y1: base + ETAGE, rampe: { ax: X ? "x" : "z", s: X ? f[0] : f[1] } }; b.y0 = Math.min(base, sol(cx - f[0] * 2, cz - f[1] * 2)); b.bas = b.y0 - 1.5; }
    else { const haut = type === "toit" || pitch > .3, y = base + (haut ? ETAGE : 0); b = { x: cx, z: cz, hx: 2, hz: 2, y0: y - .22, y1: y }; if (type === "toit") b.pente = { ax: X ? "x" : "z", h: 1.3 }; }
    const m = this.matiere(a), pareil = this.batis.some((p) => p.type === type && Math.abs(p.x - b.x) < .1 && Math.abs(p.z - b.z) < .1 && Math.abs(p.y1 - b.y1) < .1 && (p.hx === b.hx)),
      pose = [[0, 0], [-1, -1], [1, -1], [-1, 1], [1, 1]].some(([i, j]) => floorAt(b.x + i * b.hx * .95, b.z + j * b.hz * .95, b.y0 + .6) >= b.y0 - .35 && height(b.x + i * b.hx * .95, b.z + j * b.hz * .95) > -1.2),
      voisin = this.batis.some((p) => Math.abs(p.x - b.x) <= p.hx + b.hx + .3 && Math.abs(p.z - b.z) <= p.hz + b.hz + .3 && p.y0 <= b.y1 + .3 && p.y1 >= b.y0 - .3);
    return { type, ...b, base, kind: "bati", ok: !!m && !pareil && (pose || voisin), m, raison: !m ? "Pas assez de matériaux" : pareil ? "Déjà construit ici" : pose || voisin ? "" : "Rien pour s'appuyer" };
  },
  batir(a, pl) {
    if (!pl.ok) return null; a.mats[pl.m] -= COUT;
    const { ok, raison, m, type, base, ...b } = pl, M = MATS[m], p = { build: true, id: this.pieceId++, type, m, par: a, base, hp: M.pv, max: M.pv, x: b.x, z: b.z, hx: b.hx, hz: b.hz, y0: b.y0, y1: b.y1, rampe: b.rampe, pente: b.pente, porte: false, boites: [], t: this.time };
    this.batis.push(p); this.murs(p); if (this.batis.length > 140) this.casse(this.batis[0], 1e9, null);
    for (const q of this.all) if (q.alive && q.mode === "pied" && type !== "mur" && Math.abs(q.x - b.x) < b.hx && Math.abs(q.z - b.z) < b.hz) { const f = floorAt(q.x, q.z, b.y1 + (b.pente ? b.pente.h : 0) + .6); if (q.y < f && q.y > b.y0 - 2.2 && (type === "rampe" || q.y > b.y0 - .6)) { q.y = f; q.vy = 0; } }
    this.say("bati", { p, me: a === this.me, x: b.x, y: b.y1, z: b.z }); return p;
  },
  // Les boîtes de collision d'une pièce : une seule, ou trois autour d'une porte.
  murs(p) {
    for (const b of p.boites) retire(b); const B = (o) => ({ kind: "bati", piece: p, color: MATS[p.m].c, x: p.x, z: p.z, hx: p.hx, hz: p.hz, y0: p.y0, y1: p.y1, ...o });
    if (p.type === "mur" && p.porte) { const X = p.hx < 1, l = .65, c = (2 - .7) / 2 + .7, cote = (s) => X ? { z: p.z + s * c, hz: l } : { x: p.x + s * c, hx: l }; p.boites = [B(cote(-1)), B(cote(1)), B({ ...(X ? { hz: .7 } : { hx: .7 }), y0: p.y1 - .75 })]; }
    else p.boites = [B({ rampe: p.rampe, bas: p.rampe ? p.y0 - 1.5 : undefined, pente: p.pente })];
    p.boites.forEach(ajoute);
  },
  modifie(a, p) {
    if (p.type === "mur") { p.porte = !p.porte; this.murs(p); }
    else if (p.type === "rampe") { p.rampe = { ax: p.rampe.ax, s: -p.rampe.s }; this.murs(p); }
    else { p.type = p.type === "sol" ? "toit" : "sol"; p.pente = p.type === "toit" ? { ax: "x", h: 1.3 } : undefined; this.murs(p); }
    this.say("modif", { p, x: p.x, y: p.y1, z: p.z });
  },
  casse(p, d, from) {
    if (p.hp <= 0) return; p.hp -= d; p.coupT = this.time; if (p.hp > 0) return;
    p.hp = 0; for (const b of p.boites) retire(b); p.boites = []; this.batis.splice(this.batis.indexOf(p), 1); this.say("casse", { p, x: p.x, y: (p.y0 + p.y1) / 2, z: p.z, m: p.m });
  },
  demolit(a, p) { a.mats[p.m] += 5; this.casse(p, 1e9, a); },
  // Pièce de construction touchée par un rayon qui s'arrête à la distance t.
  pieceTouchee(ox, oy, oz, dx, dy, dz, t) {
    for (const p of this.batis) { if (Math.abs(p.x - ox - dx * t) > 3 || Math.abs(p.z - oz - dz * t) > 3) continue; for (const b of p.boites) { const i = intervalle(ox, oy, oz, dx, dy, dz, b); if (i && t >= i[0] - .03 && t <= i[1] + .03) return p; } } return null;
  },
  souffle(x, y, z, from) { for (const p of [...this.batis]) { const d = Math.hypot(clamp(x, p.x - p.hx, p.x + p.hx) - x, clamp(y, p.y0, p.y1) - y, clamp(z, p.z - p.hz, p.z + p.hz) - z); if (d < 5.5) this.casse(p, 420 * (1 - d / 7), from); } },

  /* ----- Le joueur en mode construction ----- */
  stepBati(p, s) {
    if (s.batir) { p.bati = p.bati ? null : { }; p.load = 0; p.heal = 0; this.say("clic"); }
    if (!p.bati) { this.fantome = null; return false; }
    if (s.swap) { p.piece = (p.piece + s.swap + PIECES.length) % PIECES.length; this.say("clic"); } if (s.piece !== undefined && s.piece >= 0) p.piece = s.piece;
    const type = PIECES[p.piece], pl = this.plan(p, type), vise = this.pieceVisee(p); this.fantome = pl; p.vise = vise;
    this.prompt = vise ? { text: "Démolir", piece: vise } : null;
    if (s.fire && !this.heldB && !p.cool) { if (this.batir(p, pl)) p.cool = .16; else { this.say("refus", { raison: pl.raison }); p.cool = .3; } }
    if ((s.aimHit || (s.aim && !this.heldA)) && vise) this.modifie(p, vise); this.heldA = s.aim;
    if (s.useHit && vise) this.demolit(p, vise);
    this.heldB = s.fire; return true;
  },

  /* ----- Les robots : butin, murs de protection ----- */
  botRoyale(b, best) {
    for (const it of this.butin) if (!it.got && it.t > .6 && dist(it, b) < 2.4 && Math.abs(it.y - b.y) < 2.5) {
      if (it.k === "arme") { if (this.mieux(b, it)) { const old = b.gun; this.prendArme(b, it, old); if (!b.act && !b.target) this.geste(b, "ramasse", .4); } }
      else if (it.k === "soin") { if (b.kits < 3) { b.kits++; it.got = true; } } else if (it.k === "potion") { b.sh = Math.min(100, b.sh + 50); it.got = true; }
      else if (it.k === "mat") { b.mats[it.m] += it.n; it.got = true; }
    }
    if (best && best.piece === undefined && b.hitT < .5 && this.time > b.batT && this.matiere(b) && dist(best, b) > 9) { const pl = this.plan(b, "mur", Math.atan2(-(best.x - b.x), -(best.z - b.z)), 0); if (this.batir(b, pl)) b.batT = this.time + 7 + this.r() * 9; }
    if (!best && b.enemy?.alive && dist(b.enemy, b) < 46) { const e = b.enemy, dx = e.x - b.x, dy = e.y - b.y, dz = e.z - b.z, d = Math.hypot(dx, dy, dz) || 1, h = this.trace(b.x, b.y + 1.5, b.z, dx / d, dy / d, dz / d, d, b); if (h.who?.build && h.who.par !== b) { const p = h.who; return p.cible ||= { piece: p, x: p.x, y: (p.y0 + p.y1) / 2 - 1.1, z: p.z, vx: 0, vz: 0, mode: "pied", get alive() { return p.hp > 0; } }; } }
    return best;
  },
  butinProche(b, N) { let best = null, bd = 45; for (const it of this.butin) if (!it.got && it.k === "arme" && this.mieux(b, it)) { const d = dist(it, b); if (d < bd && dist(it, N) < N.r) { bd = d; best = it; } } return best; },
};

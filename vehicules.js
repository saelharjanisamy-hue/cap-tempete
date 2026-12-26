// Véhicules : fiches, physique roue par roue, dégâts, sièges, carburant, pilotage des robots.
// Aucun affichage ici : ce module tourne aussi dans Node pour les essais.
import { height, floorAt, pushOut, rayWorld, gene, ROUTES, TX, TZ, STATIONS, GARAGES } from "./carte.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const tour = (a) => Math.atan2(Math.sin(a), Math.cos(a)), dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const G = 9.81, H = 1 / 120;

/* ---------- Fiches ----------
   L l h : longueur, largeur, hauteur (m) · emp : empattement · voie · rayon de roue · garde au sol
   masse (kg) · kw : puissance · vmax (m/s) · acc : poussée maxi (m/s²) · frein (m/s²) · adh : adhérence sur route
   tt : aptitude hors route (0 à 1) · pv : résistance · plein : réservoir (L) · conso : L par minute à fond
   trans : 0 propulsion, 1 traction, 2 intégrale · raide : fréquence de suspension (Hz) · braq : braquage maxi (rad)
   moteur : 1 à l'avant, -1 à l'arrière · sieges : [avant, droite] de chaque place, la première conduit */
const fiche = (o) => {
  const T = { dec: 0, varr: 9, marche: .3, zeta: .5, course: .16, vb: 10, moteur: 1, roues2: false, ...o };
  const n = T.roues2 ? 2 : 4, av = T.emp / 2 + T.dec, ar = -T.emp / 2 + T.dec, v = T.voie / 2;
  T.roues = T.roues2 ? [[av, 0], [ar, 0]] : [[av, -v], [av, v], [ar, -v], [ar, v]];
  T.mot = T.roues.map(([a]) => (T.trans === 2 ? 1 / n : (T.trans === 1) === (a > T.dec) ? 2 / n : 0));
  T.fr = T.roues.map(([a]) => (a > T.dec ? .6 : .4) * 2 / n);
  T.k = T.masse * (2 * Math.PI * T.raide) ** 2 / n; T.amort = 2 * T.zeta * Math.sqrt(T.k * T.masse / n); T.x0 = T.masse * G / (n * T.k);
  T.Iz = T.masse * (T.emp / 2) ** 2 * 1.15; T.Ip = T.masse * (T.emp / 2) ** 2 * .95; T.Ir = T.masse * (T.voie / 2 || .3) ** 2 * 1.1; T.hcg = T.garde + T.h * .28;
  T.cx = T.kw * 1000 / T.vmax ** 3; T.Fmax = T.masse * T.acc; T.rc = T.l / 2 + .04;
  const m = Math.max(1, Math.round((T.L - T.l) / (T.l * .8))); T.cercles = Array.from({ length: m + 1 }, (_, i) => T.dec + (T.L - T.l) / 2 * (m ? 1 - 2 * i / m : 0));
  T.places = T.sieges.length; return T;
};
export const TYPES = {
  sportive: fiche({ nom: "Vipère GT", cat: "Sportive", L: 4.3, l: 1.84, h: 1.24, emp: 2.58, voie: 1.56, rayon: .33, garde: .13, masse: 1300, kw: 240, vmax: 44, acc: 7.2, frein: 11, adh: 1.15, tt: .12, pv: 220, plein: 50, conso: 9, trans: 0, raide: 2.2, braq: .56, marche: .2, course: .11, sieges: [[-.15, -.38], [-.15, .38]] }),
  supercar: fiche({ nom: "Aurore S", cat: "Supercar", L: 4.5, l: 1.96, h: 1.12, emp: 2.66, voie: 1.66, rayon: .34, garde: .1, masse: 1450, kw: 420, vmax: 52, acc: 9, frein: 12.5, adh: 1.26, tt: .05, pv: 200, plein: 60, conso: 13, trans: 0, raide: 2.5, braq: .52, marche: .17, course: .09, moteur: -1, sieges: [[.1, -.4], [.1, .4]] }),
  berline: fiche({ nom: "Lagune", cat: "Berline", L: 4.6, l: 1.8, h: 1.44, emp: 2.72, voie: 1.54, rayon: .32, garde: .15, masse: 1500, kw: 130, vmax: 36, acc: 4.4, frein: 9.5, adh: 1, tt: .3, pv: 280, plein: 55, conso: 6, trans: 1, raide: 1.7, braq: .6, marche: .24, sieges: [[.05, -.37], [.05, .37], [-.85, -.37], [-.85, .37]] }),
  suv: fiche({ nom: "Cormoran", cat: "SUV", L: 4.7, l: 1.92, h: 1.72, emp: 2.8, voie: 1.62, rayon: .38, garde: .22, masse: 1950, kw: 170, vmax: 36, acc: 4.6, frein: 9, adh: .96, tt: .65, pv: 340, plein: 70, conso: 8, trans: 2, raide: 1.6, braq: .58, marche: .34, course: .2, sieges: [[.1, -.4], [.1, .4], [-.85, -.4], [-.85, .4]] }),
  pickup: fiche({ nom: "Bélier", cat: "Pick-up", L: 5.3, l: 1.94, h: 1.82, emp: 3.3, voie: 1.64, rayon: .4, garde: .25, masse: 2100, kw: 190, vmax: 35, acc: 4.5, frein: 8.5, adh: .93, tt: .75, pv: 380, plein: 80, conso: 9, trans: 2, raide: 1.6, braq: .56, marche: .38, course: .22, sieges: [[.55, -.4], [.55, .4], [-1.7, -.35], [-1.7, .35]] }),
  toutterrain: fiche({ nom: "Chamois", cat: "Tout-terrain", L: 4.05, l: 1.82, h: 1.84, emp: 2.46, voie: 1.56, rayon: .42, garde: .3, masse: 1700, kw: 120, vmax: 30, acc: 4.3, frein: 8.5, adh: .9, tt: 1, pv: 360, plein: 60, conso: 7, trans: 2, raide: 1.5, braq: .6, marche: .46, course: .26, sieges: [[-.05, -.38], [-.05, .38], [-.9, -.38], [-.9, .38]] }),
  moto: fiche({ nom: "Frelon", cat: "Moto", L: 2.15, l: .78, h: 1.14, emp: 1.46, voie: 0, rayon: .31, garde: .17, masse: 210, kw: 75, vmax: 46, acc: 7.8, frein: 10.5, adh: 1.05, tt: .45, pv: 110, plein: 16, conso: 3, trans: 0, raide: 2, braq: .5, marche: .22, course: .13, roues2: true, vb: 9, sieges: [[-.18, 0], [-.6, 0]] }),
  camionnette: fiche({ nom: "Pélican", cat: "Camionnette", L: 5.2, l: 2, h: 2.3, emp: 3.2, voie: 1.7, rayon: .36, garde: .18, masse: 2300, kw: 110, vmax: 30, acc: 3.8, frein: 8, adh: .88, tt: .35, pv: 400, plein: 70, conso: 8, trans: 1, raide: 1.5, braq: .6, marche: .28, dec: .1, sieges: [[1.05, -.5], [1.05, .5], [-.6, 0]] }),
  camion: fiche({ nom: "Mastodonte", cat: "Camion", L: 7.6, l: 2.46, h: 3.3, emp: 4.3, voie: 2.02, rayon: .5, garde: .3, masse: 7500, kw: 260, vmax: 25, acc: 3.3, frein: 6.5, adh: .86, tt: .5, pv: 700, plein: 200, conso: 16, trans: 0, raide: 1.4, braq: .62, marche: .42, course: .2, dec: .5, vb: 9, sieges: [[2.95, -.6], [2.95, .6]] }),
};
export const NOMS_TYPES = Object.keys(TYPES);
// Répartition quand l'emplacement ne précise rien.
const SUITE = ["berline", "suv", "sportive", "pickup", "moto", "toutterrain", "camionnette", "berline", "supercar", "moto", "suv", "camion", "pickup", "sportive", "toutterrain", "berline"];
export const TEINTES = [0xb3202a, 0x1d3f8f, 0xe6e8ea, 0x15171c, 0xd98a12, 0x2f6b46, 0x6d7480, 0x7a1f6e, 0xcfc29a, 0x0f6f7a];

/* ---------- Terrain ---------- */
const routeG = new Set(), cle = (x, z) => Math.round(x / 2) * 4096 + Math.round(z / 2);
for (const r of ROUTES) for (let i = 0; i < r.length - 1; i++) { const [ax, az] = r[i], [bx, bz] = r[i + 1], n = Math.ceil(Math.hypot(bx - ax, bz - az) / 1.5); for (let k = 0; k <= n; k++) { const x = ax + (bx - ax) * k / n, z = az + (bz - az) * k / n; for (const dx of [-2, 0, 2]) for (const dz of [-2, 0, 2]) routeG.add(cle(x + dx, z + dz)); } }
// adhérence, résistance au roulement
export const SOLS = { route: [1, .013], beton: [.95, .016], herbe: [.6, .085], sable: [.48, .17], eau: [.38, .26] };
export function terrain(x, z, y) {
  const h = height(x, z); if (y !== undefined && floorAt(x, z, y + .3) > h + .25) return "beton";
  if (h < -.35) return "eau"; if (routeG.has(cle(x, z))) return "route";
  if (x > TX[0] - 6 && x < TX[3] + 6 && z > TZ[0] - 6 && z < TZ[3] + 6) return "route";
  for (const s of STATIONS) if (Math.abs(x - s.x) < s.hx && Math.abs(z - s.z) < s.hz) return "beton";
  return h < 1.25 ? "sable" : "herbe";
}

// Accès au monde, remplaçable dans les essais (piste plate, pente, bosses).
export const MONDE = { sol: floorAt, pousse: pushOut, terrain, haut: height };

/* ---------- Création ---------- */
export function cree(id, type, x, z, yaw, hasard = Math.random) {
  const T = TYPES[type] || TYPES[SUITE[id % SUITE.length]], y = floorAt(x, z, height(x, z) + .4);
  return { id, car: true, type: Object.keys(TYPES).find((k) => TYPES[k] === T), T, x, y, z, yaw, vx: 0, vy: 0, vz: 0, v: 0, w: 0, steer: 0, gaz: 0, frein: 0, tang: 0, roul: 0, tangV: 0, roulV: 0, hp: T.pv, dead: false, driver: null,
    places: Array(T.places).fill(null), fuel: Math.round(T.plein * (.35 + .65 * hasard())), phares: false, klaxon: 0, vitres: 0, pneus: T.roues.map(() => 1), bosses: [0, 0, 0, 0], roues: T.roues.map(() => ({ x: T.x0, c: 0, sol: "route", air: false, tour: 0, gl: 0 })),
    glisse: 0, feu: 0, dort: false, calme: 0, reste: 0, n: 0, t: 0, teinte: TEINTES[(id * 7 + 3) % TEINTES.length], service: "", secousse: 0 };
}
export const creeTous = (spots, hasard) => spots.map(([x, z, yaw, type], i) => cree(i, type || SUITE[i % SUITE.length], x, z, yaw, hasard));
export const etat = (c) => clamp(c.hp / c.T.pv, 0, 1);
// Régime moteur (0 à 1) pour le son : rapports fictifs, patinage et ralenti.
export function regime(c) { const T = c.T, u = Math.abs(c.v), n = 5, pas = T.vmax / n, r = Math.min(n - 1, Math.floor(u / pas)); return clamp(.18 + .62 * ((u - r * pas) / pas) * (r ? .75 : 1) + (r ? .2 : 0) + .15 * Math.abs(c.gaz) + .1 * c.glisse, .12, 1); }

/* ---------- Un pas de physique (1/120 s) ---------- */
function sous(c, s, h) {
  const T = c.T, sy = Math.sin(c.yaw), cy = Math.cos(c.yaw), fx = -sy, fz = -cy, rx = cy, rz = -sy, n = T.roues.length;
  const u = c.vx * fx + c.vz * fz, l = c.vx * rx + c.vz * rz, E = c.hp / T.pv;
  let gaz = 0, frein = 0, main = !s, vol = 0;
  if (s) {
    main = !!s.hand; vol = s.steer || 0;
    if (s.brake > 0 && u < 1.2 && !(s.gas > 0)) gaz = -s.brake; else if (s.gas > 0 && u < -1.2) frein = s.gas; else { gaz = s.gas || 0; frein = s.brake || 0; }
  }
  c.gaz = ease(c.gaz, gaz, gaz ? 5 : 12, h); c.frein = ease(c.frein, frein, 14, h);
  // direction progressive, moins vive à haute vitesse
  { const cible = vol / (1 + (u / T.vb) ** 2), d = cible - c.steer, r = (Math.abs(cible) > Math.abs(c.steer) ? 3 : 5.5) * h; c.steer += clamp(d, -r, r); }
  const delta = c.steer * T.braq, cd = Math.cos(delta), sd = Math.sin(delta);
  // moteur : abîmé, il perd de la puissance puis a des ratés ; sans carburant ou noyé, il cale
  const marche = c.fuel > 0 && !c.dead && !(c.noye > 1.5), force = !marche ? 0 : (E > .5 ? 1 : E > .25 ? .72 : .45) * (E < .25 && Math.sin(c.t * 23) < -.35 ? .15 : 1);
  const Fm = c.gaz > 0 ? c.gaz * Math.min(T.Fmax, T.kw * 1000 / Math.max(u, 2)) * force : c.gaz * T.Fmax * .55 * clamp(1 + u / T.varr, 0, 1) * force;
  let Fu = 0, Fs = 0, Mz = 0, Ny = 0, Mp = 0, Mr = 0, pose = 0, gl = 0;
  for (let i = 0; i < n; i++) {
    const [a, b] = T.roues[i], W = c.roues[i], wx = c.x + fx * a + rx * b, wz = c.z + fz * a + rz * b, att = c.y + a * c.tang - b * c.roul;
    const gy = MONDE.sol(wx, wz, att + T.marche - .55); if ((c.n + i * 3) % 12 === 0) W.sol = MONDE.terrain(wx, wz, att);
    const x = gy - att + T.x0 - (c.pneus[i] ? 0 : .07), xd = clamp((x - W.x) / h, -6, 6); W.x = x; W.c = clamp(x - T.x0, -T.course, T.course);
    let N = 0; if (x > 0) { N = T.k * x + T.amort * xd; if (x > T.x0 + T.course) N += T.k * 5 * (x - T.x0 - T.course); N = clamp(N, 0, T.masse * G * 3); }
    W.air = !(N > 0); W.gl = 0; if (W.air) { W.tour += u / T.rayon * h; continue; }
    pose++; Ny += N; Mp += N * a; Mr -= N * b;
    const S = SOLS[W.sol] || SOLS.beton, mu = T.adh * (S[0] + (1 - S[0]) * T.tt * .6) * (c.pneus[i] ? 1 : .55) * (a > T.dec ? 1 : 1.08), rr = S[1] * (1 - .6 * T.tt) + (c.pneus[i] ? 0 : .09), max = mu * N;
    const vlo = u + c.w * b, vla = l - c.w * a, dir = a > T.dec, C = dir ? cd : 1, Sn = dir ? sd : 0, vl = vlo * C + vla * Sn, vs = -vlo * Sn + vla * C, sp = Math.hypot(vl, vs);
    let Fx, Fy;
    if (main && !dir) { const k = .8 * max * Math.min(1, sp / .5) / (sp || 1); Fx = -k * vl; Fy = -k * vs; if (sp > 3) W.gl = 1; }
    else {
      Fx = Fm * T.mot[i] - (rr * N + c.frein * T.frein * T.masse * T.fr[i]) * clamp(vl * 6, -1, 1);
      if (Math.abs(Fx) > max) { if (T.mot[i] && Math.abs(Fm * T.mot[i]) > max && sp > .5) W.gl = .6; Fx = clamp(Fx, -max, max); }
      const al = Math.atan2(vs, Math.abs(vl) + 1.5); Fy = -Math.sqrt(Math.max(0, max * max - Fx * Fx * .55)) * Math.sin(1.45 * Math.atan(7.5 * al));
      const lim = N / G * Math.abs(vs) / h * .5; Fy = clamp(Fy, -lim, lim); if (sp > 4) W.gl = Math.max(W.gl, clamp((Math.abs(al) - .13) * 5, 0, 1));
      W.tour += vl / T.rayon * h;
    }
    if (S === SOLS.eau) { Fx -= vl * N * .09; Fy -= vs * N * .09; }
    const fu = Fx * C - Fy * Sn, fs = Fx * Sn + Fy * C; Fu += fu; Fs += fs; Mz += -a * fs + b * fu; gl = Math.max(gl, W.gl);
  }
  c.glisse = ease(c.glisse, gl, 8, h);
  const k = pose / n; Fu -= T.cx * u * Math.abs(u) + T.masse * G * c.tang * k; Fs -= T.cx * 2.5 * l * Math.abs(l); if (!T.roues2) Fs += T.masse * G * c.roul * k;
  c.vx += (Fu * fx + Fs * rx) / T.masse * h; c.vz += (Fu * fz + Fs * rz) / T.masse * h; c.w += Mz / T.Iz * h; if (!pose) c.w *= 1 - .4 * h;
  c.vy += (Ny / T.masse - G) * h; c.tangV += (Mp + Fu * T.hcg) / T.Ip * h; c.tangV *= 1 - .8 * h;
  if (T.roues2) { c.roul = ease(c.roul, pose ? clamp(-Math.atan(u * c.w / G), -.8, .8) : 0, 9, h); c.roulV = 0; }
  else { c.roulV += (Mr - Fs * T.hcg) / T.Ir * h; c.roulV *= 1 - .8 * h; c.roul = clamp(c.roul + c.roulV * h, -.7, .7); }
  // à l'arrêt sans commande : on ne rampe pas
  if (pose && !gaz && (main || frein > .2 || !s) && Math.hypot(c.vx, c.vz) < .25 && Math.abs(c.w) < .2) { c.vx = c.vz = c.w = 0; }
  c.x += c.vx * h; c.z += c.vz * h; c.y += c.vy * h; c.yaw += c.w * h; c.tang = clamp(c.tang + c.tangV * h, -.8, .8);
  c.n++; c.t += h;
}

/* ---------- Collisions avec le décor ---------- */
function decor(g, c) {
  const T = c.T, fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), sp = Math.hypot(c.vx, c.vz);
  for (const a of T.cercles) {
    const q = { x: c.x + fx * a, y: c.y, z: c.z + fz * a };
    // objets cassables du décor : un véhicule lancé les emporte
    if (sp > 6 && g?.abime) { const o = gene(q.x + c.vx * .05, q.z + c.vz * .05, c.y + .2, c.y + 1.3, T.rc + .1); if (o && o.zone && !o.zone.mort) { g.abime(o, sp * T.masse / 90, c.driver); c.vx *= .96; c.vz *= .96; } }
    const [px, pz] = MONDE.pousse(q, T.rc, Math.min(T.h, 1.7), T.marche), d = Math.hypot(px, pz); if (d < 1e-4) continue;
    c.x += px; c.z += pz; const nx = px / d, nz = pz / d, nr = nx * rx + nz * rz, into = -((c.vx - c.w * a * rx) * nx + (c.vz - c.w * a * rz) * nz);
    if (into <= 0) continue;
    const j = into * 1.2 / (1 + a * a * nr * nr * T.masse / T.Iz); c.vx += nx * j; c.vz += nz * j; c.w -= a * nr * j * T.masse / T.Iz; c.vx *= .985; c.vz *= .985;
    if (into > 3.5) impact(g, c, into, q.x - nx * T.rc, c.y + .6, q.z - nz * T.rc, -(nx * fx + nz * fz), -nr, null);
  }
}
// Choc : dégâts selon la vitesse, tôle froissée du côté touché, vitres, occupants secoués.
function impact(g, c, v, x, y, z, av, dr, from, k = 1) {
  const T = c.T, zone = Math.abs(av) > Math.abs(dr) * .8 ? (av > 0 ? 0 : 1) : dr > 0 ? 3 : 2, d = (v - 3.5) ** 1.6 * 1.7 * k;
  c.bosses[zone] = Math.min(1, c.bosses[zone] + d / T.pv * 1.6); c.secousse = Math.max(c.secousse, clamp(v / 22, .1, 1)); c.dort = false;
  g?.say("choc", { x, y, z, me: c.places.includes(g.me), f: v, c: c.id });
  if (v > 9 && !T.roues2) { const i = zone === 0 ? 0 : zone === 1 ? 1 : zone === 2 ? 2 : 3; casse(g, c, i); if (v > 15 && zone > 1) casse(g, c, i + 2); }
  for (const o of [...c.places]) if (o && v > (T.roues2 ? 6 : 10)) { g?.hurt(o, (v - (T.roues2 ? 6 : 10)) * (T.roues2 ? 5 : 2.6), from); if (T.roues2 && v > 11 && o.alive) { descend(g, o); o.vy = 4; o.vx = c.vx * .6; o.vz = c.vz * .6; } }
  degat(g, c, d, from);
}
// Vitres : 0 pare-brise, 1 lunette, 2 avant gauche, 3 avant droite, 4 arrière gauche, 5 arrière droite.
export function casse(g, c, i) { if (c.T.roues2 || c.vitres & (1 << i)) return false; c.vitres |= 1 << i; g?.say("vitre", { x: c.x, y: c.y + c.T.h * .75, z: c.z, c: c.id, i }); return true; }

/* ---------- Dégâts ---------- */
export function degat(g, c, d, from) {
  if (c.dead || !(d > 0)) return; c.hp -= d; c.dort = false; if (c.hp < c.T.pv * .12 && !c.feu) c.feu = .001; if (c.hp > 0) return;
  c.hp = 0; c.dead = true; c.feu = 0; c.reste = 0; c.vx *= .3; c.vz *= .3; c.vy = 3; c.phares = false; c.klaxon = 0; c.vitres = 63; c.pneus = c.pneus.map(() => 0);
  const dedans = c.places.filter(Boolean); for (const o of dedans) descend(g, o);
  if (!g) return; g.say("boum", { x: c.x, y: c.y + .8, z: c.z, car: c.id });
  const R = 7 + c.T.L * .5; for (const a of g.all) if (a.alive) { const q = dist(a, c); if (q < R && Math.abs(a.y - c.y) < 6) g.hurt(a, (dedans.includes(a) ? 50 : 95) * (1 - q / (R + 1)), from || c); }
  for (const o of g.cars) if (!o.dead && o !== c && dist(o, c) < R) degat(g, o, 150 * (1 - dist(o, c) / (R + 2)), from);
}
// Rayon contre la caisse (boîte orientée). Renvoie la distance, ou max.
export function rayon(ox, oy, oz, dx, dy, dz, c, max) {
  const T = c.T, s = Math.sin(c.yaw), k = Math.cos(c.yaw), X = ox - c.x, Z = oz - c.z;
  const o = [X * k - Z * s, oy - c.y, -X * s - Z * k - T.dec], d = [dx * k - dz * s, dy, -dx * s - dz * k], lo = [-T.l / 2, T.garde * .6, -T.L / 2], hi = [T.l / 2, c.dead ? T.h * .8 : T.h, T.L / 2];
  let t0 = 0, t1 = max; for (let i = 0; i < 3; i++) { if (Math.abs(d[i]) < 1e-7) { if (o[i] < lo[i] || o[i] > hi[i]) return max; continue; } let a = (lo[i] - o[i]) / d[i], b = (hi[i] - o[i]) / d[i]; if (a > b) [a, b] = [b, a]; t0 = Math.max(t0, a); t1 = Math.min(t1, b); if (t0 > t1) return max; }
  return t0;
}
// Une balle touche le véhicule au point (x, y, z) : tôle, vitre ou pneu. Renvoie ce qui a été touché.
export function balle(g, c, d, from, x, y, z) {
  if (c.dead) return "epave"; const T = c.T, s = Math.sin(c.yaw), k = Math.cos(c.yaw), X = x - c.x, Z = z - c.z, lr = X * k - Z * s, la = -X * s - Z * k, hy = y - c.y;
  if (hy < T.rayon * 1.7) for (let i = 0; i < T.roues.length; i++) if (c.pneus[i] && Math.abs(la - T.roues[i][0]) < T.rayon + .12 && (T.roues2 || lr * T.roues[i][1] > 0)) { c.pneus[i] = 0; c.dort = false; g?.say("pneu", { x, y, z, c: c.id }); degat(g, c, d * .25, from); return "pneu"; }
  const dedans = c.places.filter(Boolean);
  if (T.roues2) { if (dedans.length && hy > .6) g?.hurt(dedans[0], d * .7, from); degat(g, c, d * .5, from); return "tole"; }
  if (hy > T.h * .58 && T.cat !== "Camion" || (T.cat === "Camion" && la > T.L / 2 - 2.2 + T.dec - .2 && hy > 1.7)) {
    const i = Math.abs(lr) < T.l / 2 - .12 ? (la - T.dec > 0 ? 0 : 1) : (la - T.dec > -.5 ? 2 : 4) + (lr > 0 ? 1 : 0), neuve = casse(g, c, i);
    if (dedans.length) g?.hurt(dedans[(g.r ? g.r() * dedans.length : 0) | 0], d * (neuve ? .35 : .6), from); degat(g, c, d * .3, from); return "vitre";
  }
  c.bosses[Math.abs(la - T.dec) > T.L * .3 ? (la > T.dec ? 0 : 1) : lr > 0 ? 3 : 2] += d / T.pv * .25; degat(g, c, d * .8, from); return "tole";
}

/* ---------- Sièges ---------- */
export const libre = (c) => c.places.indexOf(null);
export function monte(g, a, c, i = libre(c)) {
  if (c.dead || i < 0 || c.places[i]) return false; if (a.car) descend(g, a);
  c.places[i] = a; if (!i) c.driver = a; a.car = c; a.siege = i; a.mode = "auto"; a.heal = a.load = 0; a.vx = a.vz = a.vy = 0; c.dort = false;
  g?.say("portiere", { x: c.x, y: c.y + 1, z: c.z, me: a === g.me }); if (!i) g?.say("moteur", { me: a === g.me, x: c.x, y: c.y, z: c.z }); return true;
}
export function descend(g, a) {
  const c = a.car; if (!c) return; const T = c.T, i = c.places.indexOf(a), [sa, sb] = T.sieges[Math.max(0, i)]; if (i >= 0) c.places[i] = null; if (c.driver === a) c.driver = null;
  a.car = null; a.siege = undefined; a.mode = "pied"; a.vx = a.vz = a.vy = 0; a.pitch = -.1; a.y = c.y + .1;
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), cote = sb > 0 ? 1 : -1, e = T.l / 2 + .75;
  for (const [ka, kb] of [[sa, cote * e], [sa, -cote * e], [-T.L / 2 - 1 + T.dec, 0], [T.L / 2 + 1 + T.dec, 0], [sa, cote * (e + 1.2)]]) {
    a.x = c.x + fx * ka + rx * kb; a.z = c.z + fz * ka + rz * kb; a.y = floorAt(a.x, a.z, c.y + .6); const [px, pz] = pushOut(a, .4); if (Math.hypot(px, pz) < .5 && a.y - c.y < 1.2) break;
  }
  if (g && !c.dead) g.say("portiere", { x: c.x, y: c.y + 1, z: c.z, me: a === g.me });
}
// Passe à la place libre suivante (le conducteur garde le volant si personne ne le remplace : la place redevient libre).
export function change(g, a) { const c = a.car; if (!c) return false; const n = c.places.length, i = c.places.indexOf(a); for (let k = 1; k < n; k++) { const j = (i + k) % n; if (!c.places[j]) { c.places[i] = null; c.places[j] = a; a.siege = j; c.driver = c.places[0]; g?.say("clic"); return true; } } return false; }

/* ---------- Un pas de jeu pour un véhicule ---------- */
export function pas(g, c, dt, s) {
  const T = c.T;
  for (let i = 0; i < c.places.length; i++) { const o = c.places[i]; if (o && (!o.alive || o.car !== c)) { c.places[i] = null; if (o.car === c) { o.car = null; if (o.mode === "auto") o.mode = "pied"; } } } c.driver = c.places[0];
  if (c.dead) { c.reste += dt; if (c.reste < 4) { c.vy -= G * dt; c.y += c.vy * dt; const f = floorAt(c.x, c.z, c.y + .5); if (c.y < f) { c.y = f; c.vy = 0; } c.x += c.vx * dt; c.z += c.vz * dt; c.vx *= 1 - 3 * dt; c.vz *= 1 - 3 * dt; } c.v = 0; c.glisse = 0; return; }
  if (!s && c.dort) return;
  let n = 0; c.acc = (c.acc || 0) + dt; while (c.acc >= H - 1e-9 && n++ < 8) { sous(c, s, H); c.acc -= H; } if (n > 8) c.acc = 0;
  decor(g, c);
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw); c.v = c.vx * fx + c.vz * fz; c.secousse *= Math.exp(-4 * dt);
  // garde-fous : jamais sous le sol, jamais hors de la carte
  { const f = MONDE.sol(c.x, c.z, c.y + 1); if (c.y < f - .35) { c.y = f - .1; c.vy = Math.max(0, c.vy); } }
  const eau = MONDE.haut(c.x, c.z); if (eau < -.9) { c.vx *= Math.exp(-2.5 * dt); c.vz *= Math.exp(-2.5 * dt); c.y = Math.max(c.y, -1.5); c.noye = (c.noye || 0) + dt; degat(g, c, T.pv * .07 * dt, null); } else c.noye = 0;
  if (c.driver && c.fuel > 0) c.fuel = Math.max(0, c.fuel - T.conso / 60 * (.12 + Math.abs(c.gaz) * (.45 + .55 * Math.abs(c.v) / T.vmax)) * dt);
  if (c.feu) { c.feu += dt; degat(g, c, T.pv * .015 * dt, null); }
  if (c.klaxon > 0) c.klaxon -= dt;
  // stations et garages
  c.service = "";
  if (c.driver && Math.abs(c.v) < 1.5) {
    if (c.fuel < T.plein && STATIONS.some((S) => S.pompes.some(([px, pz]) => Math.hypot(px - c.x, pz - c.z) < T.L / 2 + 2.6))) { c.fuel = Math.min(T.plein, c.fuel + T.plein * .09 * dt); c.service = "plein"; }
    for (const A of GARAGES) if (Math.abs(c.x - A.x) < A.hx && Math.abs(c.z - A.z) < A.hz && (c.hp < T.pv || c.vitres || c.pneus.includes(0) || c.bosses.some((b) => b > 0))) {
      c.hp = Math.min(T.pv, c.hp + T.pv * .1 * dt); c.service = "repare"; c.feu = 0; for (let i = 0; i < 4; i++) c.bosses[i] = Math.max(0, c.bosses[i] - .12 * dt);
      if (c.hp >= T.pv) { c.vitres = 0; c.pneus = c.pneus.map(() => 1); c.bosses = [0, 0, 0, 0]; g?.say("repare", { x: c.x, y: c.y + 1, z: c.z }); }
    }
    if (c.service && g && ((c.srvT = (c.srvT || 0) - dt) <= 0)) { c.srvT = .9; g.say("service", { k: c.service, x: c.x, y: c.y + 1, z: c.z, me: c.places.includes(g.me) }); }
  }
  if (!g) return;
  const sp = Math.hypot(c.vx, c.vz);
  // piétons : renversés si le véhicule roule, sinon simplement repoussés
  for (const a of g.all) if (a.alive && a.mode === "pied" && a.car !== c && Math.abs(a.y - c.y) < 1.6) for (const k of T.cercles) {
    const x = c.x + fx * k, z = c.z + fz * k, d = Math.hypot(a.x - x, a.z - z), R = T.rc + .32; if (d >= R || d < 1e-3) continue; const nx = (a.x - x) / d, nz = (a.z - z) / d, vers = c.vx * nx + c.vz * nz;
    if (sp > 6 && vers > 3 && a.hitT > .4) { g.hurt(a, sp * 5.5 * clamp(Math.sqrt(T.masse / 1500), .5, 1.5), c.driver); a.vy = 5; a.vx = c.vx; a.vz = c.vz; const q = T.roues2 ? .6 : 1 - 60 / T.masse; c.vx *= q; c.vz *= q; g.say("choc", { x: a.x, y: a.y + 1, z: a.z, me: c.driver === g.me, f: sp, c: c.id }); }
    else if (!(a.grimpe > 0)) { a.x = x + nx * R; a.z = z + nz * R; } break;
  }
  // autres véhicules
  for (const o of g.cars) if (o !== c && (o.id > c.id || o.dead || (o.dort && !o.driver)) && Math.abs(o.y - c.y) < 2.5 && dist(o, c) < (T.L + o.T.L) / 2 + 1) entre(g, c, o);
  if (!s && sp < .03 && Math.abs(c.vy) < .05 && Math.abs(c.tangV) + Math.abs(c.roulV) < .02) { if ((c.calme += dt) > 1.5) { c.dort = true; c.vx = c.vz = c.w = 0; } } else c.calme = 0;
}
function entre(g, c, o) {
  const A = c.T, B = o.T, f1 = [-Math.sin(c.yaw), -Math.cos(c.yaw)], f2 = [-Math.sin(o.yaw), -Math.cos(o.yaw)]; let best = 0, bx = 0, bz = 0, ka = 0, kb = 0, cx = 0, cz = 0;
  for (const a of A.cercles) for (const b of B.cercles) { const x1 = c.x + f1[0] * a, z1 = c.z + f1[1] * a, x2 = o.x + f2[0] * b, z2 = o.z + f2[1] * b, d = Math.hypot(x1 - x2, z1 - z2), p = A.rc + B.rc - d; if (p > best && d > 1e-3) { best = p; bx = (x1 - x2) / d; bz = (z1 - z2) / d; ka = a; kb = b; cx = (x1 + x2) / 2; cz = (z1 + z2) / 2; } }
  if (!best) return; const m1 = A.masse, m2 = o.dead ? B.masse * 3 : B.masse, r1 = m2 / (m1 + m2), r2 = m1 / (m1 + m2);
  c.x += bx * best * r1; c.z += bz * best * r1; o.x -= bx * best * r2; o.z -= bz * best * r2; o.dort = c.dort = false; o.calme = 0;
  const rel = (o.vx - c.vx) * bx + (o.vz - c.vz) * bz; if (rel <= 0) return;
  const j = rel * 1.15; c.vx += bx * j * r1; c.vz += bz * j * r1; o.vx -= bx * j * r2; o.vz -= bz * j * r2;
  const n1 = bx * Math.cos(c.yaw) - bz * Math.sin(c.yaw), n2 = bx * Math.cos(o.yaw) - bz * Math.sin(o.yaw); c.w -= ka * n1 * j * r1 * m1 / A.Iz * .6; o.w += kb * n2 * j * r2 * m2 / B.Iz * .6;
  if (rel > 3.5) { impact(g, c, 3.5 + (rel - 3.5) * r1 * 1.6, cx, c.y + .7, cz, -(bx * f1[0] + bz * f1[1]), -n1, o.driver); if (!o.dead) impact(g, o, 3.5 + (rel - 3.5) * r2 * 1.6, cx, o.y + .7, cz, bx * f2[0] + bz * f2[1], n2, c.driver); }
}

/* ---------- Robots ---------- */
// Commandes d'un robot au volant pour rejoindre un but.
export function pilote(c, P, but, dt) {
  const T = c.T, dx = but.x - c.x, dz = but.z - c.z, d = Math.hypot(dx, dz), err = tour(Math.atan2(-dx, -dz) - c.yaw), fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw);
  let steer = clamp(-err * 1.8, -1, 1), cible = Math.min(T.vmax * .6, 6 + d * .22) / (1 + 2.2 * Math.abs(err));
  if ((P.t = (P.t || 0) - dt) <= 0) {
    P.t = .2; const L = 6 + Math.abs(c.v) * .8, ox = c.x + fx * (T.L / 2 - .3), oz = c.z + fz * (T.L / 2 - .3), oy = c.y + .7;
    const vue = (a) => { const x = Math.sin(a), k = Math.cos(a), vx = fx * k + fz * x, vz = fz * k - fx * x; let t = rayWorld(ox, oy, oz, vx, 0, vz, L, false); for (let q = 3; q < t; q += 3) if (height(ox + vx * q, oz + vz * q) < -.3) { t = q; break; } return t; };
    if (vue(0) < L - .1) { const g1 = vue(.6), d1 = vue(-.6); P.cote = g1 > d1 ? 1 : -1; P.evite = .5; } // a > 0 : vers la gauche du véhicule
  }
  if (P.evite > 0) { P.evite -= dt; steer = -P.cote; cible = Math.min(cible, 6); }
  if (P.rec > 0) { P.rec -= dt; return { gas: 0, brake: 1, steer: -steer, hand: false }; }
  if (Math.abs(c.v) < .8 && d > 8) { if ((P.bloc = (P.bloc || 0) + dt) > 1.3) { P.bloc = 0; P.rec = 1.4; P.essais = (P.essais || 0) + 1; } } else P.bloc = 0;
  return { gas: c.v < cible ? 1 : 0, brake: c.v > cible + 3 ? .7 : 0, steer, hand: false };
}
// Robot et véhicules. Renvoie true si le robot est à bord (son pas habituel est alors sauté).
export function robot(g, b, dt) {
  if (b.mode === "auto" && b.car) {
    const c = b.car, P = b.pil ||= {}; b.x = c.x; b.y = c.y; b.z = c.z; b.vx = c.vx; b.vz = c.vz; b.body = b.yaw = c.yaw; b.pitch = 0; b.run = false; b.aiming = 0;
    if (c.driver !== b) { const d = c.driver; if (!d || c.feu || (d === g.me ? false : Math.abs(c.v) < 1 && !d.pil?.but)) descend(g, b); return b.mode === "auto"; }
    P.duree = (P.duree || 0) + dt; const but = P.but || g.zone, Z = g.zone.next || g.zone, arrive = dist(c, but) < 12 || (dist(c, Z) < Z.r * .55 && P.duree > 4);
    const ennemi = g.all.find((a) => a.alive && a !== b && !(b.team && a.team === b.team) && a.mode !== "chute" && dist(a, b) < 22);
    if (arrive || c.feu || c.fuel <= 0 || c.hp < c.T.pv * .2 || P.essais > 3 || P.duree > 45 || (ennemi && P.duree > 3)) { g.stepCar(c, dt, { gas: 0, brake: 1, steer: 0, hand: true }); if (Math.abs(c.v) < 3 || c.feu) { descend(g, b); b.pil = null; b.goal = null; b.vq = 12; for (const o of [...c.places]) if (o && o.bot) descend(g, o); } return b.mode === "auto"; }
    g.stepCar(c, dt, pilote(c, P, but, dt)); return b.mode === "auto";
  }
  if ((b.vq = (b.vq || 0) - dt) > 0) return false; b.vq = .5;
  if (b.target || b.mode !== "pied") { b.vcar = null; return false; }
  const me = g.me;
  // 5 contre 5 : un équipier proche monte avec le joueur
  if (g.equipe && b.team === me.team && me.mode === "auto" && me.car && Math.abs(me.car.v) < 5 && libre(me.car) > 0 && dist(b, me) < 16 && (!me.car.attendu || me.car.attendu === b || !me.car.attendu.alive)) { me.car.attendu = b; b.vcar = me.car; }
  else if (b.vcar && (b.vcar === me.car || !g.royale && g.equipe)) { if (b.vcar.attendu === b) b.vcar.attendu = null; b.vcar = null; }
  // partie classique et battle royale : loin de la zone, un robot prend le volant
  if (!g.equipe && !g.siege && !b.vcar) { const Z = g.zone.next || g.zone, loin = dist(b, Z) - Z.r; if (loin > 45 && (b.flee || g.zone.moving || g.zone.t < 30)) { let bd = 34; for (const c of g.cars) if (!c.dead && !c.driver && !c.feu && c.fuel > 2 && c.hp > c.T.pv * .35 && !c.T.roues2 && c.T.cat !== "Camion" && !(c.pris && c.pris !== b && c.pris.alive && c.pris.vcar === c)) { const d = dist(c, b); if (d < bd && Math.abs(c.y - b.y) < 3) { bd = d; b.vcar = c; } } if (b.vcar) { b.vcar.pris = b; b.vT = 14; } } }
  const c = b.vcar; if (!c) return false;
  if (c.dead || c.feu || (c.driver && c.driver !== me) || (c !== me.car && c.driver) || (b.vT !== undefined && c !== me.car && (b.vT -= .5) < 0)) { b.vcar = null; b.vq = 6; return false; }
  if (dist(b, c) < c.T.l / 2 + 1.9) {
    const i = c === me.car ? libre(c) : 0; if (i < 0 || !monte(g, b, c, i)) { b.vcar = null; return false; } b.vcar = null; if (c.attendu === b) c.attendu = null;
    if (!i) { const Z = g.zone.next || g.zone, a = g.r() * 6.283, r = Math.sqrt(g.r()) * Z.r * .45; b.pil = { but: { x: Z.x + Math.cos(a) * r, z: Z.z + Math.sin(a) * r } }; } return true;
  }
  b.goal = { x: c.x, z: c.z }; b.goalT = 3; return false;
}

/* ---------- Le joueur à bord ---------- */
// Caméra logique : 0 loin, 1 proche, 2 intérieur ; p.vueK glisse de l'une à l'autre.
export function camera(g, p) {
  const c = p.car, T = c.T, k = p.vueK ?? 0, cp = Math.cos(p.pitch), f = [-Math.sin(p.yaw) * cp, Math.sin(p.pitch), -Math.cos(p.yaw) * cp];
  const fx = -Math.sin(c.yaw), fz = -Math.cos(c.yaw), rx = Math.cos(c.yaw), rz = -Math.sin(c.yaw), [sa, sb] = T.sieges[p.siege || 0], m = clamp(k - 1, 0, 1), e = m * m * (3 - 2 * m);
  const tete = T.roues2 ? T.h + .32 : T.cat === "Camion" ? 2.45 : T.h - .3, ax = (fx * (sa - .06) + rx * sb) * e, az = (fz * (sa - .06) + rz * sb) * e;
  const px = c.x + ax, pz = c.z + az, k1 = Math.min(1, k), up = (T.h + 1 + (T.h + .5 - T.h - 1) * k1) * (1 - e) + tete * e + c.tang * sa * e, back = (T.L * 1.05 + 3.4 + (T.L * .5 + 2.3 - T.L * 1.05 - 3.4) * k1) * (1 - e);
  const py = c.y + up; if (e > .98) return { x: px, y: py, z: pz, f, dedans: true, vehicule: c, back: 0 };
  let brut = back; if (back > .3) { brut = rayWorld(px, py, pz, -f[0], -f[1], -f[2], back + .3, false) - .3; for (const a of [.3, -.3]) brut = Math.min(brut, rayWorld(px + rx * a, py, pz + rz * a, -f[0], -f[1], -f[2], back + .3, false) - .25); }
  const d = Math.max(.06, Math.min(brut, p.camD !== undefined ? p.camD : 99)), X = px - f[0] * d, Z = pz - f[2] * d;
  return { x: X, y: Math.max(py - f[1] * d, height(X, Z) + .35, .35), z: Z, f, brut: Math.max(.06, brut), d, back, vehicule: c, dedans: e > .6 };
}
export function aBord(g, p, s, mx, dt) {
  const c = p.car, chef = c.driver === p;
  if (chef) g.stepCar(c, dt, { gas: s.gas, brake: s.brake, steer: clamp(mx + (s.keySteer || 0), -1, 1), hand: s.jump });
  if (p.car !== c || !p.alive) return;
  p.x = c.x; p.y = c.y; p.z = c.z; p.vx = c.vx; p.vz = c.vz; p.body = c.yaw; p.run = false; p.lookT = Math.hypot(...s.look) > .1 || s.dx ? 1.4 : Math.max(0, (p.lookT || 0) - dt);
  if (!p.lookT) { p.yaw += tour(c.yaw + (c.v < -3 && (p.vueAuto || 0) < 2 ? Math.PI : 0) - p.yaw) * (1 - Math.exp(-3 * dt)); p.pitch = ease(p.pitch, (p.vueAuto || 0) > 1 ? -.04 : -.16, 3, dt); }
  if (s.vueHit) p.vueAuto = ((p.vueAuto || 0) + 1) % 3; p.vueK = ease(p.vueK ?? 0, p.vueAuto || 0, 7, dt); if (Math.abs(p.vueK - (p.vueAuto || 0)) < .01) p.vueK = p.vueAuto || 0;
  if (chef && s.klaxon) { if (!(c.klaxon > 0)) g.say("klaxon", { x: c.x, y: c.y + 1, z: c.z, c: c.id, me: true }); c.klaxon = .12; }
  if (chef && s.pharesHit) { c.phares = !c.phares; g.say("clic"); }
  if (s.siegeHit) change(g, p);
  g.prompt = { text: c.service === "plein" ? "Plein en cours…" : c.service === "repare" ? "Réparation…" : "Sortir", x: c.x, z: c.z };
  if (s.useHit) g.leave(p);
}
// Véhicule que le joueur à pied peut prendre, avec le texte de l'invite.
export function proche(g, p) {
  let best = null, bd = 9; for (const c of g.cars) if (!c.dead && libre(c) >= 0 && Math.abs(c.y - p.y) < 2.2) { const d = dist(c, p) - c.T.L / 2; if (d < 1.7 && d < bd) { bd = d; best = c; } }
  return best && { text: `${best.driver ? "Monter" : "Conduire"} : ${best.T.nom}`, car: best };
}

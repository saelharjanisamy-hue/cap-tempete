// Gestionnaire audio : fichiers enregistrés (dossier audio/), son 3D, ambiances par lieu, voix, musique.
// Les fichiers ont été générés une fois pour toutes ; rien n'est demandé à un service pendant le jeu.
// Tant qu'un fichier n'est pas chargé, l'ancien son fabriqué par le code (son.js) le remplace.
import * as S from "./son.js";
import { LISTE } from "./audio/liste.js";
import { GUNS } from "./armes.js";
import { height, floorAt, rayWorld, autour, TX, TZ } from "./carte.js";

export const engine = S.engine, klaxon = S.klaxon, sleep = S.sleep;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), alea = (a, b) => a + Math.random() * (b - a);
let C = null, bus = null, pret = false, coupe = false;
const vol = { musique: .75, effets: 1, voix: 1 }, tampons = new Map(), enCours = new Map(), voixActives = [], dernier = new Map(), boucles = new Map();
const etat = { ecran: "menu", dedans: 0, combat: 0, souffle: 0, pas: new Map(), arme: "", t: 0, pluie: 0, annonces: new Set(), zoneT: 0, vivants: 99, partie: null, tonnerre: 20, musique: true };

/* ----- Mise en route et chargement en arrière-plan ----- */
export function startSound() {
  S.startSound(); const c = S.contexte(); if (!c) return; if (C === c) return; C = c;
  const maitre = C.createDynamicsCompressor(); maitre.threshold.value = -14; maitre.ratio.value = 5; maitre.attack.value = .004; maitre.release.value = .18; const sortie = C.createGain(); maitre.connect(sortie).connect(C.destination);
  const g = (v) => { const n = C.createGain(); n.gain.value = v; return n; };
  bus = { sortie, maitre, musique: g(vol.musique), effets: g(vol.effets), voix: g(vol.voix), sec: g(1), reverb: C.createConvolver(), envoi: g(0), creux: g(1) };
  bus.musique.connect(bus.creux).connect(maitre); bus.voix.connect(maitre); bus.effets.connect(bus.sec).connect(maitre); bus.effets.connect(bus.envoi).connect(bus.reverb).connect(maitre);
  { const n = (C.sampleRate * 1.1) | 0, b = C.createBuffer(2, n, C.sampleRate); for (let c = 0; c < 2; c++) { const d = b.getChannelData(c); for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / n, 2.6) * (i < 400 ? i / 400 : 1); } bus.reverb.buffer = b; }
  charger(); regle();
}
// Les fichiers sont lus dès l'ouverture de la page (quatre à la fois) et décodés dès que le son est permis : le jeu n'attend jamais.
const attente = new Map(); let rang = 0;
async function decode(nom, a) { try { tampons.set(nom, await new Promise((ok, non) => C.decodeAudioData(a, ok, non))); if (nom === "musique_menu") musiqueVoulue(); } catch { /* fichier illisible : le son de secours reste */ } }
async function tire() { while (rang < LISTE.length) { const nom = LISTE[rang++]; try { const r = await fetch(`audio/${nom}.mp3`); if (!r.ok) continue; const a = await r.arrayBuffer(); if (C) await decode(nom, a); else attente.set(nom, a); } catch { /* hors ligne sans cache : sons de secours */ } } }
if (typeof window !== "undefined") for (let i = 0; i < 4; i++) tire();
async function charger() { if (pret) return; pret = true; const L = [...attente]; attente.clear(); for (const [nom, a] of L) await decode(nom, a); }
export const joues = {}, actifs = () => Object.fromEntries([...boucles].map(([k, b]) => [k, +b.v.toFixed(2)])), compte = (n) => { joues[n] = (joues[n] || 0) + 1; };
export const charges = () => tampons.size, aCharger = () => LISTE.length;
function regle() { if (!bus) return; const t = C.currentTime; bus.sortie.gain.setTargetAtTime(coupe ? 0 : .9, t, .05); bus.musique.gain.setTargetAtTime(vol.musique * .5, t, .1); bus.effets.gain.setTargetAtTime(vol.effets, t, .1); bus.voix.gain.setTargetAtTime(vol.voix * 1.25, t, .1); S.volume(!coupe && vol.effets > 0, vol.effets); }
export const volume = (on) => { coupe = !on; regle(); };
export function reglages(o) { for (const k of ["musique", "effets", "voix"]) if (o[k] !== undefined) vol[k] = clamp(o[k], 0, 1); regle(); }

/* ----- Jouer un son : priorité, anti-répétition, position, obstacle ----- */
const variantes = (nom) => { const L = []; for (let i = 1; tampons.has(`${nom}_${i}`); i++) L.push(`${nom}_${i}`); return L.length ? L : tampons.has(nom) ? [nom] : []; };
const MAXI = 22;
// o : v volume, prio 0-9, ecart délai minimum entre deux, x/y/z position, ref distance de référence, max portée, hauteur variation, delai, etouffe
function son(nom, o = {}) {
  if (!bus || C.state !== "running") return null; const L = variantes(nom); if (!L.length) return null;
  const t = C.currentTime, cle = o.cle || nom; if (t - (dernier.get(cle) || -9) < (o.ecart ?? .03)) return true; dernier.set(cle, t);
  let v = o.v ?? 1, sourd = !!o.etouffe; const pos = o.x !== undefined && etat.oreille;
  if (pos) { const E = etat.oreille, dx = o.x - E.x, dy = (o.y ?? E.y) - E.y, dz = o.z - E.z, d = Math.hypot(dx, dy, dz); if (d > (o.max || 90)) return true; if (d > 6 && o.mur !== false && rayWorld(E.x, E.y, E.z, dx / d, dy / d, dz / d, d - .6, false) < d - .7) { sourd = true; v *= .6; } }
  if (enCours.size >= MAXI) { let pire = null; for (const q of enCours.values()) if (!pire || q.prio < pire.prio || (q.prio === pire.prio && q.t < pire.t)) pire = q; if (!pire || pire.prio > (o.prio ?? 3)) return true; try { pire.g.gain.setTargetAtTime(0, t, .015); pire.s.stop(t + .08); } catch { /* déjà fini */ } enCours.delete(pire.s); }
  compte(nom + (sourd ? "~" : "") + (pos ? "@" : "")); const s = C.createBufferSource(), g = C.createGain(); s.buffer = tampons.get(L[(Math.random() * L.length) | 0]); s.playbackRate.value = (o.ton || 1) * alea(1 - (o.hauteur ?? .04), 1 + (o.hauteur ?? .04)); g.gain.value = v * alea(.92, 1);
  let n = s; if (sourd) { const f = C.createBiquadFilter(); f.type = "lowpass"; f.frequency.value = o.coupure || 950; n.connect(f); n = f; }
  n.connect(g); n = g;
  if (pos) { const p = C.createPanner(); p.panningModel = "equalpower"; p.distanceModel = "inverse"; p.refDistance = o.ref || 5; p.maxDistance = 400; p.rolloffFactor = o.chute || 1.1; if (p.positionX) { p.positionX.value = o.x; p.positionY.value = o.y ?? etat.oreille.y; p.positionZ.value = o.z; } else p.setPosition(o.x, o.y ?? etat.oreille.y, o.z); n.connect(p); n = p; }
  n.connect(o.bus ? bus[o.bus] : bus.effets); const q = { s, g, prio: o.prio ?? 3, t }; enCours.set(s, q); s.onended = () => enCours.delete(s); s.start(t + (o.delai || 0)); return q;
}

/* ----- Boucles (ambiances, musiques) : fondu enchaîné sur elles-mêmes, donc pas de coupure au raccord ----- */
function boucle(nom, cible, o = {}) {
  if (!bus) return; let b = boucles.get(nom);
  if (!b) { if (cible <= .001 || !tampons.has(nom)) return; b = { g: C.createGain(), fin: 0, src: [], bus: o.bus || "effets", v: 0 }; b.g.gain.value = 0; b.g.connect(bus[b.bus === "ambiance" ? "sec" : b.bus]); boucles.set(nom, b); }
  const t = C.currentTime, buf = tampons.get(nom), F = Math.min(1.6, buf.duration * .15);
  if (cible > .001 && t > b.fin - F - .7) { const s = C.createBufferSource(), e = C.createGain(), d = b.fin > t ? b.fin - F : t + .02; s.buffer = buf; e.gain.setValueAtTime(0, d); e.gain.linearRampToValueAtTime(1, d + F); e.gain.setValueAtTime(1, d + buf.duration - F); e.gain.linearRampToValueAtTime(0, d + buf.duration); s.connect(e).connect(b.g); s.start(d); s.stop(d + buf.duration + .05); b.fin = d + buf.duration; b.src.push(s); if (b.src.length > 3) b.src.shift(); }
  if (Math.abs(cible - b.v) > .004) { b.v = cible; b.g.gain.setTargetAtTime(cible, t, o.tau ?? .9); }
  if (cible > .001) b.z = 0; else { b.z = b.z || t; if (t - b.z > 4) { for (const s of b.src) try { s.stop(); } catch { /* fini */ } b.g.disconnect(); boucles.delete(nom); } }
}
function couper(nom, tau = .25) { const b = boucles.get(nom); if (!b) return; const t = C.currentTime; b.g.gain.setTargetAtTime(0, t, tau); for (const s of b.src) try { s.stop(t + tau * 5); } catch { /* fini */ } setTimeout(() => { try { b.g.disconnect(); } catch { /* fini */ } }, tau * 6000); boucles.delete(nom); }

/* ----- Voix : une seule à la fois, la musique baisse pendant qu'elle parle ----- */
function dire(nom, o = {}) {
  if (!bus || !tampons.has(nom) || vol.voix <= 0) return; const t = C.currentTime; if (t - (dernier.get("v:" + nom) || -99) < (o.ecart ?? 8)) return;
  const debut = Math.max(t + (o.delai || 0), (voixActives.at(-1) || 0) + .25); if (debut - t > 6) return; dernier.set("v:" + nom, t);
  compte(nom); const s = C.createBufferSource(); s.buffer = tampons.get(nom); s.connect(bus.voix); s.start(debut); voixActives.push(debut + s.buffer.duration); if (voixActives.length > 4) voixActives.shift();
  bus.creux.gain.setTargetAtTime(.35, debut, .08); bus.creux.gain.setTargetAtTime(1, debut + s.buffer.duration, .4);
}

/* ----- Surfaces sous les pieds ----- */
export function surface(g, x, z, y) {
  const f = floorAt(x, z, y + .3), h = height(x, z);
  if (f > h + .25) { let o = null; for (const q of autour(x, z)) if (q.hx && Math.abs(x - q.x) < q.hx + .3 && Math.abs(z - q.z) < q.hz + .3 && q.y1 <= y + .6 && (!o || q.y1 > o.y1)) o = q; if (o) return o.piece ? (o.piece.m === "bois" ? "bois" : o.piece.m === "metal" ? "metal" : "beton") : /conteneur|objet|cuve/.test(o.kind) ? "metal" : /caisse|toit|vieux/.test(o.kind) ? "bois" : "beton"; }
  if (h < -.35) return "eau"; if (h < 1.25) return "sable";
  if (x > TX[0] - 6 && x < TX[3] + 6 && z > TZ[0] - 6 && z < TZ[3] + 6) return "beton";
  return "herbe";
}
function milieu(g, p) {
  let arbres = 0, murs = 0; for (const [i, j] of [[0, 0], [14, 0], [-14, 0], [0, 14], [0, -14]]) for (const o of autour(p.x + i, p.z + j)) { if (o.kind === "arbre") arbres++; else if (o.hx && o.kind !== "bati") murs++; }
  let eau = 9, mer = 0; for (let a = 0; a < 6.28; a += .785) for (const r of [10, 22, 36]) { const x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r, h = height(x, z); if (h < -.3) { eau = Math.min(eau, r / 36); if (Math.hypot(x, z) > 290) mer++; } }
  const ville = clamp(murs / 10, 0, 1); return { foret: clamp(arbres / 26, 0, 1) * (1 - ville * .8), ville, eau: 1 - clamp(eau, 0, 1), mer: mer > 2, haut: clamp((p.y - 24) / 22, 0, 1) };
}

/* ----- Les événements de la partie ----- */
const TIRS = { pistolet: [.8, 7], fusil: [.9, 9], mitraillette: [.7, 7], pompe: [1, 10], sniper: [1.1, 14], lance: [.9, 8] };
export function play(e, far = 0) {
  const P = e.x !== undefined && !e.me ? { x: e.x, y: e.y, z: e.z } : {}, sinon = () => S.play(e, far);
  switch (e.t) {
    case "tir": {
      const G = GUNS[e.gun], k = G && TIRS[G.son]; if (!k) return sinon(); if (G.discret && !e.me && far > 40) return; etat.combat = Math.max(etat.combat, far < 45 ? 9 : far < 110 ? 4 : 0);
      if (!e.me && far > 75) { if (!son("tir_loin", { ...P, v: .8, ref: 30, max: 420, prio: 1, ecart: .16, mur: false, hauteur: .1 })) sinon(); return; }
      if (!son("tir_" + G.son, { ...P, ton: G.ton || 1, v: k[0] * (G.discret ? .4 : 1) * (e.me ? .85 : 1), ref: k[1], max: G.discret ? 45 : 260, prio: e.me ? 8 : 5, ecart: e.me ? .02 : .05, cle: e.me ? "tirMoi" : "tir" + e.gun, hauteur: .05 })) return sinon();
      if (e.me && G.geste === "chargeur" && G.cat !== "pompe") son("douilles", { v: .22, prio: 0, ecart: .45, delai: .32, hauteur: .12 }); return;
    }
    case "trace": {
      const E = etat.oreille; if (!E) return;
      if (!e.me) { const ax = e.X - e.x, ay = e.Y - e.y, az = e.Z - e.z, l2 = ax * ax + ay * ay + az * az || 1, u = clamp(((E.x - e.x) * ax + (E.y - e.y) * ay + (E.z - e.z) * az) / l2, 0, 1), d = Math.hypot(e.x + ax * u - E.x, e.y + ay * u - E.y, e.z + az * u - E.z); if (d < 2.6 && u > .05 && u < .98) son("sifflement", { x: e.x + ax * u, y: e.y + ay * u, z: e.z + az * u, v: .8, ref: 2, prio: 6, ecart: .12, mur: false, hauteur: .15 }); }
      if (e.hit) { const m = e.s === "corps" ? "corps" : e.s === "metal" || e.s === "bois" ? e.s : e.s === "pierre" ? "beton" : { metal: "metal", bois: "bois" }[surface(null, e.X, e.Z, e.Y)] || "beton"; son("impact_" + m, { x: e.X, y: e.Y, z: e.Z, v: m === "corps" ? .9 : .6, ref: 4, max: 60, prio: 2, ecart: .06, cle: "impact", hauteur: .12, mur: false }); }
      return;
    }
    case "boum": etat.combat = Math.max(etat.combat, 8); if (!son(far > 70 ? "explosion_loin" : "explosion", { ...P, v: 1.2, ref: 12, max: 420, prio: 9, ecart: .1, mur: far > 70 ? false : undefined })) sinon(); return;
    case "recharge": { const p = etat.partie?.me, k = !p ? "fusil" : GUNS[p.gun]?.rech || "fusil"; if (!son("recharge_" + k, { v: .7, prio: 6, ecart: .5, cle: "recharge" })) sinon(); return; }
    case "touche": if (e.kill && (etat.partie && !etat.partie.siege && !etat.partie.equipe)) dire("voix_elimination", { ecart: 5, delai: .25 }); return sinon();
    case "aie": if (!son(Math.random() < .5 ? "douleur1" : "douleur2", { v: .7, prio: 7, ecart: .7, cle: "douleur" })) sinon(); return;
    case "serie": if (e.n === 2) dire("voix_double", { ecart: 3 }); return sinon();
    case "coffre": if (!son("coffre_ouvre", { ...P, v: e.me ? .9 : .7, ref: 5, max: 50, prio: 6 })) sinon(); return;
    case "butin": if (e.k === "vide") return sinon(); if (e.k === "arme" && e.r === 4) dire("voix_legendaire", { ecart: 20 }); if (e.k === "arme" && e.r >= 3) son("recompense", { v: .6, prio: 6 }); if (!son(e.k === "arme" ? "ramasse_arme" : e.k === "mun" ? "ramasse_munitions" : "ramasse_objet", { v: .75, prio: 5, ecart: .08 })) sinon(); return;
    case "recolte": if (!son("pioche_" + (e.m === "pierre" ? "pierre" : e.m), { ...P, v: .8, ref: 4, max: 50, prio: 4 })) sinon(); return;
    case "coup": if (!e.hit) return sinon(); return;
    case "bati": if (!son("construit", { ...P, v: .8, ref: 6, max: 70, prio: 5, ecart: .08 })) sinon(); return;
    case "casse": if (!son("casse", { ...P, v: 1, ref: 7, max: 90, prio: 6 })) sinon(); return;
    case "soin": if (!son(etat.partie?.me.soigne === "potion" ? "potion" : "soin", { v: .8, prio: 6 })) sinon(); return;
    case "saut": if (!son("saut", { v: .5, prio: 3, hauteur: .08 })) sinon(); return;
    case "sol": if (!son("atterrissage", { v: .9, prio: 6 })) sinon(); return;
    case "glisse": if (!son("glissade", { v: .7, prio: 5 })) sinon(); return;
    case "mort": if (e.who && !e.who.zombie && e.who !== etat.partie?.me) son("mort", { x: e.who.x, y: e.who.y + 1, z: e.who.z, v: .8, ref: 5, max: 50, prio: 5, hauteur: .1 }); return;
    case "tempete": son("alerte_zone", { v: .7, prio: 9, bus: "voix" }); dire("voix_zone_retrecit", { delai: 1.2, ecart: 20 }); return;
    case "vague": dire("voix_vague", { ecart: 10 }); return sinon();
    case "achat": case "repit": if (!son("recompense", { v: .7, prio: 6 })) sinon(); return;
    // monde interactif : portes, vitres, objets, escalade, atterrissage (sons existants, réaccordés)
    case "battant": son(e.ouverte ? "coffre_ouvre" : "impact_bois", { ...P, v: e.ouverte ? .55 : .8, ref: 4, max: 45, prio: 5, ton: e.ouverte ? .72 : .6, hauteur: .06, ecart: .1 }); return;
    case "brise": if (e.vitre !== undefined) { son("casse", { ...P, v: .85, ref: 6, max: 80, prio: 6, ton: 1.5, hauteur: .1, ecart: .05 }); son("impact_metal", { ...P, v: .35, ref: 4, max: 50, prio: 3, ton: 1.7, delai: .08 }); } else { son("casse", { ...P, v: .9, ref: 6, max: 80, prio: 6, ton: e.m === "metal" ? .85 : 1.1 }); son("impact_" + (e.m === "metal" ? "metal" : "bois"), { ...P, v: .8, ref: 5, max: 60, prio: 5, ton: .8 }); } return;
    case "eclat": son("impact_" + (e.m === "metal" ? "metal" : "bois"), { ...P, v: .6, ref: 4, max: 50, prio: 3, hauteur: .12, ecart: .06 }); return;
    case "grimpe": if (e.me) { son("saut", { v: .4, prio: 3, ton: .8 }); son("pas_" + (surface(null, e.x, e.z, e.y) || "beton"), { v: .7, prio: 3, delai: .32 }); } return;
    case "atterri": son("atterrissage", { v: clamp((e.v - 6) / 12, .25, .9), prio: 5, ton: 1.15, ecart: .2 }); return;
    case "geste": son("ramasse_objet", { v: .45, prio: 3, ton: .7 }); return;
    case "accroupi": case "arme": return;
    case "clic": if (!son("ui_clic", { v: .5, prio: 2, ecart: .04 })) sinon(); return;
    case "victoire": musiqueVoulue("fin"); if (!son("musique_victoire", { v: .9, prio: 9, bus: "musique", hauteur: 0 })) sinon(); if (e.royale) { dire("voix_dernier", { delai: .5, ecart: 2 }); dire("voix_victoire", { ecart: 2 }); } else dire("voix_equipe_gagne", { delai: .6, ecart: 2 }); return;
    case "defaite": musiqueVoulue("fin"); if (!son("musique_defaite", { v: .9, prio: 9, bus: "musique", hauteur: 0 })) sinon(); dire(e.equipe || e.siege ? "voix_equipe_perd" : "voix_elimine", { delai: .5, ecart: 2 }); return;
    case "choc": if (!son("impact_metal", { ...P, v: clamp((e.f || 6) / 14, .25, 1.3), ton: .7, ref: 9, max: 140, prio: 6, ecart: .12 })) sinon(); return; // tôle froissée : son d'impact métallique existant, plus grave
    case "vitre": if (!son("casse", { ...P, v: .7, ton: 1.5, ref: 6, max: 70, prio: 5, ecart: .08 })) sinon(); return;
    default: return sinon();
  }
}
export const interface_ = (k = "ui_clic") => son(k, { v: .5, prio: 2, ecart: .04 });

/* ----- Musique ----- */
let scene = "menu";
function musiqueVoulue(s = scene) { scene = s; if (!bus) return; const on = vol.musique > 0 && !coupe; boucle("musique_menu", on && s === "menu" ? .9 : 0, { bus: "musique", tau: .6 }); if (s !== "jeu") { boucle("musique_combat", 0, { bus: "musique" }); boucle("musique_zone", 0, { bus: "musique" }); } S.musique(on && s === "menu" && !tampons.has("musique_menu")); }
export function musique(on) { musiqueVoulue(on ? "menu" : scene === "fin" ? "fin" : "jeu"); }

/* ----- À chaque image : oreille, ambiances, pas, souffle, annonces ----- */
export function frame(g, dt, ecran, meteo = null) {
  if (!bus || C.state !== "running") return; etat.partie = g; const p = g.me, t = C.currentTime, jeu = ecran === "jeu";
  if (g !== etat.vu) { etat.vu = g; etat.annonces.clear(); etat.pas.clear(); etat.combat = 0; etat.souffle = 0; etat.vivants = g.alive; etat.arme = p.gun; etat.debut = t; if (jeu) scene = "jeu"; }
  if (jeu && scene !== "jeu" && !g.done) scene = "jeu";
  const c = g.camera(), L = C.listener, f = c.f; etat.oreille = { x: c.x, y: c.y, z: c.z };
  if (L.positionX) { L.positionX.value = c.x; L.positionY.value = c.y; L.positionZ.value = c.z; L.forwardX.value = f[0]; L.forwardY.value = f[1]; L.forwardZ.value = f[2]; L.upX.value = 0; L.upY.value = 1; L.upZ.value = 0; } else { L.setPosition(c.x, c.y, c.z); L.setOrientation(f[0], f[1], f[2], 0, 1, 0); }
  etat.combat = Math.max(0, etat.combat - dt); if (p.hitT < .1) etat.combat = Math.max(etat.combat, 9);
  if ((etat.t -= dt) <= 0) {
    etat.t = .3; musiqueVoulue(); const M = jeu && !g.demo ? milieu(g, p) : { foret: 0, ville: 0, eau: 0, mer: false, haut: 0 }, on = jeu ? 1 : 0, chute = p.mode === "chute" && p.alive;
    const mursPres = () => [[1, 0], [-1, 0], [0, 1], [0, -1], [.7, .7], [-.7, .7], [.7, -.7], [-.7, -.7]].filter(([i, j]) => rayWorld(p.x, p.y + 1.4, p.z, i, 0, j, 7, false) < 7).length;
    const toit = jeu && p.mode === "pied" && floorAt(p.x, p.z, p.y + 12) > p.y + 1.9 && mursPres() >= 4; etat.dedans += ((toit ? 1 : 0) - etat.dedans) * .35;
    const D = etat.dedans, dehors = (1 - D * .75) * on * (chute ? .25 : 1), dansTempete = jeu && !g.siege && !g.equipe && g.outside(p) ? 1 : 0, bord = jeu && g.zone ? clamp(1 - (g.zone.r - Math.hypot(p.x - g.zone.x, p.z - g.zone.z)) / 45, 0, 1) : 0;
    // Météo du ciel (vue.js) : la pluie et l'orage s'entendent partout, pas seulement dans la tempête ; la nuit et le brouillard feutrent la nature.
    const mPluie = jeu && meteo ? clamp(meteo.pluie || 0, 0, 1) : 0, mOrage = jeu && meteo ? clamp(meteo.orage || 0, 0, 1) : 0, calme = meteo ? 1 - .45 * clamp(Math.max(meteo.nuit || 0, meteo.brouillard || 0), 0, 1) : 1;
    etat.pluie += (Math.max(dansTempete, mPluie) - etat.pluie) * .2;
    if (meteo && meteo.eclairs !== etat.eclairs) { if (etat.eclairs !== undefined && meteo.eclairs > etat.eclairs && jeu) { const a = Math.random() * 6.28, d = alea(60, 260); son("tonnerre", { x: p.x + Math.cos(a) * d, y: p.y + 80, z: p.z + Math.sin(a) * d, v: .75 + .35 * mOrage, ref: 90, max: 700, prio: 5, mur: false, hauteur: .12, delai: d / 340, ecart: 1.5, cle: "tonnerre" }); } etat.eclairs = meteo.eclairs; }
    boucle("amb_foret", M.foret * (1 - M.haut) * .55 * dehors * calme * (1 - .5 * mPluie), { bus: "ambiance" }); boucle("amb_prairie", (1 - M.foret) * (1 - M.ville) * (1 - M.haut) * (1 - M.eau * .6) * .45 * dehors * calme * (1 - .6 * mPluie), { bus: "ambiance" });
    boucle("amb_montagne", M.haut * .6 * dehors, { bus: "ambiance" }); boucle("amb_ville", M.ville * (1 - M.haut) * .5 * dehors, { bus: "ambiance" });
    boucle("amb_plage", (M.mer ? M.eau : 0) * .6 * dehors, { bus: "ambiance" }); boucle("amb_riviere", (M.mer ? 0 : M.eau) * .55 * dehors, { bus: "ambiance" });
    boucle("amb_interieur", D * .5 * on, { bus: "ambiance" }); boucle("amb_pluie", etat.pluie * .6 * on * (1 - D * .5), { bus: "ambiance" }); boucle("amb_tempete", Math.max(bord * .35, dansTempete * .7, mOrage * .3 * (1 - D * .6)) * on, { bus: "ambiance" });
    boucle("parachute", chute && jeu ? .6 : 0, { bus: "ambiance", tau: .3 });
    bus.envoi.gain.setTargetAtTime(D * .5, t, .3);
    etat.souffle = clamp(etat.souffle + (p.run && p.alive ? .3 / 5 : -.3 / 7), 0, 1.4); boucle("respiration", jeu && p.alive ? clamp(Math.max(etat.souffle - .55, p.hp < 30 ? .6 : 0), 0, .8) * .5 : 0, { bus: "ambiance", tau: .6 });
    const enJeu = jeu && !g.done && vol.musique > 0 && !coupe, royale = enJeu && !g.siege && !g.equipe, Z = g.zone; boucle("musique_combat", enJeu && etat.combat > 2 ? .75 : 0, { bus: "musique", tau: etat.combat > 2 ? .5 : 2.2 }); boucle("musique_zone", royale && etat.combat <= 2 && (Z.moving || Z.t < 15 || dansTempete) ? .6 : 0, { bus: "musique", tau: 1.5 });
    if (dansTempete && etat.pluie > .5 && (etat.tonnerre -= .3) <= 0) { etat.tonnerre = alea(9, 22); const a = Math.random() * 6.28; son("tonnerre", { x: p.x + Math.cos(a) * 120, y: p.y + 60, z: p.z + Math.sin(a) * 120, v: 1, ref: 80, max: 500, prio: 4, mur: false, hauteur: .15 }); }
    // Annonces
    if ((!g.siege && !g.equipe) && jeu && !g.done) {
      const A = etat.annonces, une = (k, fn) => { if (!A.has(k)) { A.add(k); fn(); } };
      if (p.mode === "chute" && t - etat.debut > .8) une("atterrir", () => dire("voix_atterrir", { ecart: 30 }));
      if (!Z.moving && Z.t < 15 && Z.t > 6) une("bientot" + Z.phase, () => { son("alerte_zone", { v: .6, prio: 9, bus: "voix" }); dire("voix_zone_bientot", { delai: 1.3, ecart: 20 }); });
      if (dansTempete) { if (!etat.hors) { etat.hors = true; dire("voix_hors_zone", { ecart: 25 }); } } else etat.hors = false;
      const n = g.alive; if (n !== etat.vivants) { etat.vivants = n; if (n === 10) une("r10", () => dire("voix_reste_10")); else if (n === 5) une("r5", () => dire("voix_reste_5")); else if (n === 2 && p.alive) une("r2", () => dire("voix_reste_2")); }
    }
  }
  if (!jeu) return;
  // Changement d'arme
  if (p.gun !== etat.arme) { etat.arme = p.gun; if (p.alive && p.mode === "pied") son("change_arme", { v: .6, prio: 4, ecart: .12 }); }
  // Pas : les miens, et ceux des autres quand ils sont proches
  for (const a of g.all) {
    if (!a.alive || a.mode !== "pied") continue; const moi = a === p, d = moi ? 0 : Math.hypot(a.x - p.x, a.z - p.z); if (d > 22) continue;
    const n = Math.floor(a.walk / (a.zombie ? 1.5 : 2.05)), av = etat.pas.get(a); if (av === undefined) { etat.pas.set(a, n); continue; } if (n === av) continue; etat.pas.set(a, n); if (!a.ground || a.glisse > 0) continue;
    const v = Math.hypot(a.vx, a.vz); if (v < 1.2) continue; const s = surface(g, a.x, a.z, a.y);
    if (!son("pas_" + s, moi ? { v: (a.run ? .5 : .34), prio: 2, ecart: .12, cle: "pasMoi", hauteur: .09 } : { x: a.x, y: a.y + .9, z: a.z, v: .75, ref: 3, max: 24, chute: 1.4, prio: 3, ecart: .1, cle: "pas" + (a.bot || 0), hauteur: .1 }) && moi) S.play({ t: "pas", fort: a.run });
  }
  if (p.sh <= 0 && etat.bouclier > 0) son("bouclier_casse", { v: .7, prio: 7 }); etat.bouclier = p.sh;
}
export function silence() { for (const k of [...boucles.keys()]) if (!k.startsWith("musique")) couper(k, .15); }

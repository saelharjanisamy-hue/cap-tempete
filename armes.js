// L'arsenal : caractéristiques de jeu de chaque arme. Aucun affichage ici (les modèles 3D sont dans armesvue.js).
// cat : famille ; pose : façon de tenir l'arme (clé de perso.js) ; son : bruit du tir ; rech : bruit et geste du rechargement.
// un : se recharge cartouche par cartouche (durée « load » par cartouche) ; rang : valeur aux yeux des robots ; poids : fréquence dans le butin.
const A = (nom, court, cat, mun, dmg, rate, spread, mag, range, load, kick, o = {}) => ({ nom, court, cat, mun, dmg, rate, spread, mag, range, load, kick, balls: 1, auto: false, ...o });
const POSE = { pistolet: "pistolet", fusil: "fusil", mitraillette: "mitraillette", pompe: "pompe", sniper: "sniper", lourd: "lance" }, SON = { ...POSE, lourd: "fusil" }, RECH = { pistolet: "pistolet", fusil: "fusil", mitraillette: "fusil", pompe: "pompe", sniper: "sniper", lourd: "fusil" };
export const CATS = { pistolet: "Pistolets", fusil: "Fusils d'assaut", mitraillette: "Mitraillettes", pompe: "Fusils à pompe", sniper: "Fusils de précision", lourd: "Armes lourdes" };
export const GUNS = {
  // Pistolets
  pistolet: A("Pistolet Brise", "Brise", "pistolet", "leger", 22, 4.2, .011, 12, 95, 1.1, .012, { rang: 1, poids: 9 }),
  revolver: A("Revolver Cyclone", "Cyclone", "pistolet", "moyen", 48, 1.9, .007, 6, 125, 1.9, .032, { rang: 1.9, poids: 5, geste: "barillet" }),
  grele: A("Pistolet Grêle", "Grêle", "pistolet", "leger", 11, 13, .034, 20, 55, 1.3, .008, { auto: true, rang: 1.6, poids: 5 }),
  murmure: A("Pistolet Murmure", "Murmure", "pistolet", "leger", 27, 3.2, .005, 10, 115, 1.2, .009, { rang: 1.7, poids: 5, discret: true }),
  // Fusils d'assaut
  fusil: A("Fusil Alizé", "Alizé", "fusil", "moyen", 17, 8.5, .02, 30, 150, 1.8, .009, { auto: true, rang: 3, poids: 8 }),
  mistral: A("Fusil Mistral", "Mistral", "fusil", "moyen", 26, 5.2, .017, 25, 170, 2.1, .016, { auto: true, rang: 3.2, poids: 6 }),
  sirocco: A("Fusil Sirocco", "Sirocco", "fusil", "moyen", 14, 11, .026, 28, 120, 1.6, .007, { auto: true, rang: 3, poids: 6 }),
  tramontane: A("Fusil Tramontane", "Tramont.", "fusil", "moyen", 34, 3.6, .008, 15, 210, 1.9, .02, { rang: 3.1, poids: 5 }),
  noroit: A("Carabine Noroît", "Noroît", "fusil", "moyen", 19, 7.2, .013, 24, 160, 1.7, .007, { auto: true, rang: 3.3, poids: 4, discret: true }),
  // Fusils à pompe
  pompe: A("Pompe Ressac", "Ressac", "pompe", "cart", 12, 1.25, .062, 5, 34, .5, .045, { balls: 8, un: true, rang: 2.4, poids: 7, geste: "pompe" }),
  ecume: A("Double Écume", "Écume", "pompe", "cart", 15, 2.6, .08, 2, 26, 2, .06, { balls: 10, rang: 2.5, poids: 5, geste: "bascule" }),
  houle: A("Pompe Houle", "Houle", "pompe", "cart", 9, 3.2, .075, 10, 28, 2.6, .03, { balls: 7, auto: true, rang: 2.8, poids: 4 }),
  recif: A("Pompe Récif", "Récif", "pompe", "cart", 16, 1.05, .034, 6, 52, .55, .05, { balls: 6, un: true, rang: 2.7, poids: 4, geste: "pompe" }),
  // Fusils de précision
  sniper: A("Précision Horizon", "Horizon", "sniper", "lourd", 92, .85, .0012, 5, 320, 2.5, .05, { lunette: true, rang: 3.4, poids: 4, geste: "verrou" }),
  vigie: A("Précision Vigie", "Vigie", "sniper", "lourd", 58, 2.4, .003, 8, 280, 2.3, .03, { lunette: true, rang: 3.5, poids: 3 }),
  zenith: A("Précision Zénith", "Zénith", "sniper", "lourd", 150, .55, .0008, 3, 400, 3.1, .08, { lunette: true, rang: 3.8, poids: 2, geste: "verrou" }),
  boussole: A("Carabine Boussole", "Boussole", "sniper", "lourd", 64, 1.5, .004, 7, 220, .45, .035, { un: true, rang: 3, poids: 4, geste: "levier" }),
  // Mitraillettes
  mitraillette: A("Mitraillette Grésil", "Grésil", "mitraillette", "leger", 12, 12.5, .03, 32, 80, 1.5, .006, { auto: true, rang: 2.6, poids: 7 }),
  bourdon: A("Mitraillette Bourdon", "Bourdon", "mitraillette", "leger", 9, 17, .042, 36, 55, 1.3, .005, { auto: true, rang: 2.5, poids: 5 }),
  averse: A("Mitraillette Averse", "Averse", "mitraillette", "leger", 14, 9.5, .024, 50, 95, 2, .007, { auto: true, rang: 2.9, poids: 4 }),
  // Armes lourdes
  lance: A("Lance-orbes", "Orbes", "lourd", "orbe", 110, .9, 0, 2, 90, 2.8, .04, { orbe: true, rang: 3.6, poids: 3, son: "lance", rech: "pompe", geste: "orbe" }),
  tonnerre: A("Mitrailleuse Tonnerre", "Tonnerre", "lourd", "moyen", 19, 10, .03, 75, 170, 3.6, .011, { auto: true, rang: 3.7, poids: 3 }),
  typhon: A("Lance-roquettes Typhon", "Typhon", "lourd", "orbe", 140, .6, 0, 1, 140, 2.9, .07, { orbe: true, fusee: true, rang: 3.9, poids: 2, son: "lance", rech: "pompe", geste: "roquette" }),
  // Outil
  pioche: { nom: "Pioche", court: "Pioche", cat: "outil", pose: "pioche", dmg: 20, rate: 2.3, spread: 0, mag: 1, balls: 1, range: 3, load: 0, kick: 0, auto: true, melee: true, rang: 0 },
};
// Hauteur du bruit de tir : chaque arme a sa voix, à partir du son de sa famille.
const TON = { revolver: .8, grele: 1.14, murmure: 1.3, mistral: .87, sirocco: 1.12, tramontane: .78, noroit: 1.25, ecume: .86, houle: 1.12, recif: .93, vigie: 1.14, zenith: .8, boussole: 1.3, bourdon: 1.17, averse: .9, tonnerre: .74, typhon: .78 };
for (const k in GUNS) { const g = GUNS[k]; g.ton = TON[k] || 1; g.pose ||= POSE[g.cat]; g.son ||= SON[g.cat]; g.rech ||= RECH[g.cat]; g.geste ||= "chargeur"; }
export const TIRABLES = Object.keys(GUNS).filter((k) => !GUNS[k].melee), PAR_CAT = (c) => TIRABLES.filter((k) => GUNS[k].cat === c);
// Tirage au hasard selon les poids ; u entre 0 et 1.
const TOTAL = TIRABLES.reduce((s, k) => s + GUNS[k].poids, 0);
export function tirage(u) { let s = u * TOTAL; for (const k of TIRABLES) if ((s -= GUNS[k].poids) < 0) return k; return "fusil"; }
// Objets à lancer ou à poser (touche de la grenade ; on change d'objet avec la touche d'équipement).
export const JETS = { gren: { nom: "Grenade", max: 4 }, fumi: { nom: "Fumigène", max: 3 }, mine: { nom: "Charge collante", max: 3 } };

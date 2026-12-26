// Qui est qui : héros jouables, tenues, adversaires, soldats et zombies. Données seulement.
const NOIR = 0x1b1d23, BRUN = 0x2c1f16;
// peau : teinte multipliée à la texture du corps
const PEAUX = { claire: [1.2, 1.1, 1.04], doree: [1, 1, 1], mate: [.8, .76, .74], brune: [.56, .5, .48], foncee: [.4, .34, .33] };
export const HEROS = [
  { id: "Homme", nom: "Malo", role: "Éclaireur", sexe: "homme", peau: PEAUX.doree, cheveux: "Hair_SimpleParted", barbe: true, poil: 0x2b1a10,
    base: { haut: 0xd9781e, bas: 0x27354d, accent: 0xf4f1ea, gilet: 0x2a2f3a, sac: 0x1d8f8a }, manches: "long", equip: (c) => ({ gilet: { c: c.gilet, c2: NOIR, accent: c.accent }, ceinture: { c: NOIR, c2: c.gilet }, etui: NOIR, genoux: c.gilet, sac: { c: c.sac, c2: NOIR }, montre: 1, poches: c.bas }) },
  { id: "Femme", nom: "Inès", role: "Tireuse", sexe: "femme", peau: PEAUX.claire, cheveux: "Hair_Long", poil: 0x8a2f1c,
    base: { haut: 0x1f9e98, bas: 0x2b2f45, accent: 0xf4f1ea, gilet: 0x23262f, sac: 0xb8452e }, manches: "long", equip: (c) => ({ gilet: { c: c.gilet, c2: 0x33384a, accent: c.accent }, ceinture: { c: NOIR, c2: 0x33384a }, etui: NOIR, epaules: c.gilet, ecouteurs: NOIR, foulard: c.accent, sac: { c: c.sac, c2: NOIR } }) },
  { id: "Yann", nom: "Yann", role: "Assaut", sexe: "homme", peau: PEAUX.brune, cheveux: "Hair_Buzzed", poil: 0x16110e,
    base: { haut: 0x59663a, bas: 0x3a3a2e, accent: 0xe0b23a, gilet: 0x34382c, sac: 0x4a4d3a }, manches: "court", equip: (c) => ({ gilet: { c: c.gilet, c2: 0x23261e, accent: c.accent }, ceinture: { c: 0x23261e, c2: c.gilet }, etui: 0x23261e, genoux: 0x23261e, casquette: { c: c.gilet, c2: c.accent }, brassard: c.accent, montre: 1, poches: c.bas }) },
  { id: "Nora", nom: "Nora", role: "Médecin", sexe: "femme", peau: PEAUX.mate, cheveux: "Hair_Buns", poil: 0x17120f,
    base: { haut: 0xe8e2d4, bas: 0x7a2f3a, accent: 0xd8413f, gilet: 0x6a2530, sac: 0xe8e2d4 }, manches: "court", equip: (c) => ({ gilet: { c: c.gilet, c2: NOIR, accent: c.accent }, ceinture: { c: NOIR, c2: c.gilet }, genoux: NOIR, lunettes: 0x20242c, foulard: c.accent, sac: { c: c.sac, c2: c.accent }, brassard: c.accent, poches: c.bas }) },
];
// Tenues à débloquer (les noms et niveaux sont dans progres.js) : elles remplacent les couleurs de base du héros.
export const PALETTES = {
  "Nuit": { haut: 0x232a3d, bas: 0x14181f, accent: 0x49b4ff, gilet: 0x10131a, sac: 0x1b2233, lueur: true },
  "Cerise": { haut: 0xc7273f, bas: 0xe9e1d2, accent: 0x2a2d36, gilet: 0x2a2d36, sac: 0x7a1c2a },
  "Commando": { haut: 0x55683d, bas: 0x3a3a2c, accent: 0xb9a56a, gilet: 0x2b2f22, sac: 0x3d4630 },
  "Tempête": { haut: 0x6a35c9, bas: 0x24153f, accent: 0xd9b8ff, gilet: 0x1a1030, sac: 0x3a2170, lueur: true },
  "Or": { haut: 0xe9ab18, bas: 0x2a2014, accent: 0xfff0b8, gilet: 0x3b2c14, sac: 0xb07a10 },
};
const vetu = (h, c, equip) => ({ sexe: h.sexe, peau: h.peau, cheveux: h.cheveux, barbe: h.barbe, poil: h.poil, haut: { c: c.haut, manches: h.manches, ep: .011, ample: true }, bas: { c: c.bas, ep: .013 }, bottes: { c: h.bottes ?? BRUN, c2: NOIR }, gants: h.gants === null ? null : { c: NOIR }, equip });
export function lookHeros(id, tenue) { const h = HEROS.find((x) => x.id === id) || HEROS[0], c = { ...h.base, ...(PALETTES[tenue] || {}) }, e = h.equip(c); if (c.lueur && e.gilet) e.gilet.lueur = true; return { ...vetu(h, c, e), taille: h.sexe === "femme" ? 1.71 : 1.81, couleurs: c }; }

// Adversaires de la bataille : des survivants tous différents, tirés d'un numéro.
const HAUTS = [0x6b4a34, 0x3f4a5c, 0x5a5d4a, 0x7a3b32, 0x2f4f4a, 0x8a7a55, 0x4a3f5e, 0x39424f, 0x9a5a2a, 0x3d5a35], BAS = [0x2a2c33, 0x3b3a30, 0x2c3a4a, 0x4a4136, 0x25282d], TOILES = [0x2a2d34, 0x3a3f33, 0x4a3b2c, 0x30343f], VIFS = [0xd6334a, 0x2f7de0, 0xe0a22e, 0x2fb36b, 0x9a4fe0, 0xe8e2d4];
const COIFFES = { homme: ["Hair_Buzzed", "Hair_SimpleParted", null, "Hair_Buzzed"], femme: ["Hair_Long", "Hair_Buns", "Hair_BuzzedFemale", "Hair_Long"] }, POILS = [0x17120f, 0x2b1a10, 0x5a3a1c, 0x8a2f1c, 0xb9a06a, 0x6d6d70];
export function lookBot(i) {
  const r = (k, n) => ((i * 2654435761 + k * 40503) >>> 7) % n, sexe = i % 3 === 1 ? "femme" : "homme", vif = VIFS[r(1, VIFS.length)], toile = TOILES[r(2, TOILES.length)], tete = r(3, 5), e = { ceinture: { c: NOIR, c2: toile } };
  if (r(4, 4)) e.gilet = { c: toile, c2: NOIR, accent: vif }; if (tete === 0) e.casque = { c: toile, bande: vif, lunettes: r(8, 2) ? 0x6a7a8a : 0 }; else if (tete === 1) e.casquette = { c: toile, c2: vif }; else if (tete === 2) e.bonnet = HAUTS[r(9, HAUTS.length)];
  if (r(5, 2)) e.sac = { c: HAUTS[r(10, HAUTS.length)], c2: NOIR }; if (r(6, 2)) e.genoux = NOIR; if (r(7, 3) === 0) e.foulard = vif; else e.brassard = vif; if (r(11, 3) === 0) e.lunettes = 0x20242c; if (r(12, 2)) e.etui = NOIR; if (r(13, 2)) e.epaules = toile;
  const coiffe = tete === 0 || tete === 2 ? (sexe === "femme" ? "Hair_BuzzedFemale" : "Hair_Buzzed") : COIFFES[sexe][r(14, 4)];
  return { sexe, taille: (sexe === "femme" ? 1.68 : 1.78) + r(15, 7) * .012, peau: Object.values(PEAUX)[r(16, 5)], cheveux: coiffe, barbe: sexe === "homme" && r(17, 3) === 0, poil: POILS[r(18, POILS.length)], haut: { c: HAUTS[r(19, HAUTS.length)], manches: ["long", "long", "court"][r(20, 3)], ep: .011, ample: true }, bas: { c: BAS[r(21, BAS.length)], ep: .013 }, bottes: { c: r(22, 2) ? BRUN : NOIR, c2: NOIR }, gants: r(23, 2) ? { c: NOIR } : null, equip: e };
}
// Soldats du match par équipes : même uniforme, casque et brassards à la couleur du camp.
export const CAMPS = [null, { haut: 0x2c4f8f, bas: 0x1c2638, toile: 0x1a2740, vif: 0x4fb0ff, visiere: 0x7fc8ff }, { haut: 0x8f2f26, bas: 0x35191d, toile: 0x2e1618, vif: 0xff6a3a, visiere: 0xff9a6a }];
export function lookSoldat(i, n) { const c = CAMPS[n], b = lookBot(i * 7 + 3); return { ...b, haut: { c: c.haut, manches: "long", ep: .011, ample: true }, bas: { c: c.bas, ep: .013 }, bottes: { c: NOIR, c2: NOIR }, gants: { c: NOIR }, cheveux: b.sexe === "femme" ? "Hair_BuzzedFemale" : "Hair_Buzzed", equip: { gilet: { c: c.toile, c2: NOIR, accent: c.vif, lueur: true }, ceinture: { c: NOIR, c2: c.toile }, etui: NOIR, genoux: c.toile, epaules: c.toile, brassards: c.vif, casque: { c: c.toile, bande: c.vif, lueur: true, lunettes: i % 2 ? c.visiere : 0 } } }; }
// Zombies : peau grise, yeux qui luisent, vêtements usés.
const LAMBEAUX = [[0x5e6e80, 0x3a3454], [0x8a4a3c, 0x2c2c34], [0x55705a, 0x2c2c34], [0x9a9470, 0x4a4136]];
export function lookZombie(i) { const [h, b] = LAMBEAUX[i % 4], sexe = i % 3 === 2 ? "femme" : "homme"; return { sexe, taille: 1.82, use: 1 + i % 5, bottes: i % 4 === 3 ? null : { c: [0x2a2620, 0x3a2d22, 0x1d1e22][i % 3], c2: 0x15161a, h: i % 2 ? .06 : .12 }, peau: [[.5, .8, .76], [.56, .74, .92], [.62, .8, .68]][i % 3], yeux: i % 4 === 1 ? 0xff7a3a : 0xf2ff5a, cheveux: [null, "Hair_Buzzed", "Hair_Long", "Hair_SimpleParted"][i % 4], poil: 0x24211c, haut: { c: h, manches: i % 2 ? "court" : "sans", ep: .009 }, bas: { c: b, court: i % 3 === 0, ep: .011 }, equip: {} }; }

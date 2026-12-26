// Progression : expérience, niveaux, tenues à débloquer et défis. Aucun affichage ici.
export const TENUES = [
  { nom: "Départ", niv: 1, Homme: null, Femme: null },
  { nom: "Nuit", niv: 2, Homme: { "707f85": 0x232a3d, "464141": 0x12161f, bdb0b0: 0x49b4ff, "413535": 0x1a1a1e }, Femme: { "77856e": 0x232a3d, "464141": 0x12161f, "5d5757": 0x49b4ff, "33221e": 0x1a1a1e, "535353": 0x1a1a1e } },
  { nom: "Cerise", niv: 3, Homme: { "707f85": 0xd42a45, "464141": 0xf1e9dc, bdb0b0: 0x2a2d36, "413535": 0x6b3a22 }, Femme: { "77856e": 0xd42a45, "464141": 0xf1e9dc, "5d5757": 0x2a2d36, "33221e": 0xe2b25c, "535353": 0xe2b25c } },
  { nom: "Commando", niv: 5, Homme: { "707f85": 0x55683d, "464141": 0x3a3a2c, bdb0b0: 0x23231d, "413535": 0x2b211a }, Femme: { "77856e": 0x55683d, "464141": 0x3a3a2c, "5d5757": 0x23231d, "33221e": 0x2b211a, "535353": 0x2b211a } },
  { nom: "Tempête", niv: 8, Homme: { "707f85": 0x7a3ae0, "464141": 0x2b1757, bdb0b0: 0xd9b8ff, "413535": 0xe8e4ff }, Femme: { "77856e": 0x7a3ae0, "464141": 0x2b1757, "5d5757": 0xd9b8ff, "33221e": 0xe8e4ff, "535353": 0xe8e4ff } },
  { nom: "Or", niv: 12, Homme: { "707f85": 0xf2b41c, "464141": 0x2a2014, bdb0b0: 0xf2b41c, "413535": 0x2a2014 }, Femme: { "77856e": 0xf2b41c, "464141": 0x2a2014, "5d5757": 0xf2b41c, "33221e": 0x2a2014, "535353": 0x2a2014 } },
];
const DEFIS = [
  { k: "robots", nom: (n) => `Élimine ${n} robots`, n: 15 }, { k: "zombies", nom: (n) => `Élimine ${n} zombies`, n: 40 }, { k: "tete", nom: (n) => `${n} éliminations à la tête`, n: 8 },
  { k: "coffres", nom: (n) => `Ouvre ${n} coffres`, n: 10 }, { k: "grenade", nom: (n) => `${n} éliminations à la grenade`, n: 4 }, { k: "vagues", nom: (n) => `Tiens ${n} vagues de siège`, n: 6 }, { k: "wins", nom: (n) => (n > 1 ? `Gagne ${n} parties` : "Gagne une partie"), n: 1 },
];
export const seuil = (niv) => 250 + niv * 150; // expérience pour passer au niveau suivant
export const neuf = () => ({ niv: 1, xp: 0, suivant: 3, defis: [0, 1, 2].map((d) => ({ d, tour: 1, fait: 0 })) });
export const decrit = (q) => { const D = DEFIS[q.d], n = D.n * q.tour; return { nom: D.nom(n), n, fait: Math.min(n, q.fait), xp: 150 + 50 * q.tour }; };
// Ajoute une partie terminée. Renvoie le détail à afficher.
export function gagne(P, m) {
  const siege = !!m.siege, lignes = [[`${m.kills} élimination${m.kills > 1 ? "s" : ""}`, m.kills * (siege ? 10 : 35)], [`Temps de jeu`, Math.min(200, Math.round(m.time / 2.5))]];
  if (m.tete) lignes.push([`${m.tete} à la tête`, m.tete * 10]); if (m.vagues) lignes.push([`${m.vagues} vague${m.vagues > 1 ? "s" : ""}`, m.vagues * 45]); if (m.win) lignes.push(["Victoire", 250]);
  const c = { robots: siege ? 0 : m.kills, zombies: siege ? m.kills : 0, tete: m.tete, coffres: m.coffres, grenade: m.grenade, vagues: m.vagues || 0, wins: m.win ? 1 : 0 };
  P.defis = P.defis.map((q) => { q.fait += c[DEFIS[q.d].k] || 0; const x = decrit(q); if (q.fait < x.n) return q; lignes.push([`Défi : ${x.nom}`, x.xp]); let d = P.suivant; while (P.defis.some((o) => o !== q && o.d === d % DEFIS.length)) d++; P.suivant = d + 1; return { d: d % DEFIS.length, tour: 1 + Math.floor(d / DEFIS.length), fait: 0 }; });
  const total = lignes.reduce((s, l) => s + l[1], 0), avant = P.niv; P.xp += total; while (P.xp >= seuil(P.niv)) { P.xp -= seuil(P.niv); P.niv++; }
  return { lignes: lignes.filter((l) => l[1] > 0), total, monte: P.niv - avant, tenues: TENUES.filter((t) => t.niv > avant && t.niv <= P.niv).map((t) => t.nom) };
}

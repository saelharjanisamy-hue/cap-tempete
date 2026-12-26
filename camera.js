// Caméra de jeu : mise en scène par-dessus la caméra logique de partie.js (qui reste la référence du viseur et des tirs).
// Amortissement vertical, léger retard et inclinaison en virage, secousses mesurées, plan de fin de partie.
import { rayWorld, gene, height } from "./carte.js";

const clamp = (v, a, b) => Math.max(a, Math.min(b, v)), ease = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt)), tour = (a) => Math.atan2(Math.sin(a), Math.cos(a));
// bruit lisse, sans à-coups d'une image à l'autre
const bruit = (t, k) => Math.sin(t * 37.1 + k * 1.7) * .55 + Math.sin(t * 61.7 + k * 4.1) * .3 + Math.sin(t * 17.3 + k * 2.9) * .15;

export function makeCamera() {
  let vu = null, lacet = 0, dy = 0, cote = 0, roulis = 0, choc = 0, creux = 0, creuxV = 0, t = 0, finT = 0; const dep = [0, 0, 0], fin = { a: 0, r: 4 };
  return {
    // secousses venues du jeu : explosions selon la distance, atterrissages selon la vitesse de chute
    event(e, p) {
      if (e.t === "boum" && p) choc = Math.max(choc, .3 * clamp(1 - Math.hypot(e.x - p.x, e.z - p.z) / 45, 0, 1));
      else if (e.t === "atterri") { choc = Math.max(choc, clamp((e.v - 8) * .012, .02, .16)); creuxV -= clamp(e.v * .09, .6, 1.8); }
      else if (e.t === "grimpe" && e.me) choc = Math.max(choc, .03);
      else if (e.t === "choc" && e.me && e.f) { choc = Math.max(choc, clamp(e.f * .016, .04, .3)); creuxV -= clamp(e.f * .05, .2, 1.2); } // collision en véhicule : secousse et plongée selon la vitesse
    },
    // Place la caméra three.js. c : caméra logique ; secousse : amplitude donnée par la vue (tirs, impacts).
    cadre(cam, g, p, c, dt, secousse = 0) {
      t += dt; if (g !== vu) { vu = g; lacet = p.yaw; dy = cote = roulis = choc = creux = creuxV = finT = 0; dep[0] = c.x; dep[1] = c.y; dep[2] = c.z; }
      const rt = [Math.cos(p.yaw), -Math.sin(p.yaw)], vl = dt > 0 ? tour(p.yaw - lacet) / dt : 0, pied = p.mode === "pied" && !c.fp; lacet = p.yaw;
      // plan de fin : la caméra quitte l'épaule et tourne lentement autour du héros (plus haut et plus loin en cas de défaite)
      if (g.done && !g.demo && !g.siege && p.mode !== "auto") {
        if (!finT) { fin.a = Math.atan2(c.x - p.x, c.z - p.z); fin.r = Math.hypot(c.x - p.x, c.z - p.z); } finT += dt;
        const win = !!g.done.win, k = clamp(finT / 1.1, 0, 1), e = k * k * (3 - 2 * k), cy = p.y + (p.alive ? 1.15 : .45), a = fin.a + (win ? 2.4 : .9) * e + finT * (win ? .22 : .1);
        const r0 = fin.r + ((win ? 3.4 : 5.2) - fin.r) * e, h = (win ? .55 : 2.6) * e + (c.y - cy) * (1 - e), dx = Math.sin(a), dz = Math.cos(a), l = Math.hypot(r0, h) || 1;
        const s = clamp((rayWorld(p.x, cy, p.z, dx * r0 / l, h / l, dz * r0 / l, l + .3, false) - .3) / l, .12, 1), x = p.x + dx * r0 * s, z = p.z + dz * r0 * s, y = Math.max(cy + h * s, height(x, z) + .3);
        cam.position.set(x, y, z); cam.up.set(0, 1, 0); cam.lookAt(p.x, cy + (win ? .1 : 0), p.z); dep[0] = x; dep[1] = y; dep[2] = z; return;
      }
      // hauteur amortie : marches, perrons et bosses ne font plus sauter l'image
      dy = pied && p.ground ? clamp(ease(dy + (dep[1] - c.y), 0, 14, dt), -.45, .45) : ease(dy, 0, 20, dt); dep[1] = c.y;
      // retard en virage : l'image traîne un peu du côté d'où l'on vient, et s'incline
      cote = ease(cote, pied ? clamp(vl * .05, -.2, .2) : 0, 7, dt);
      const lat = (p.vx || 0) * rt[0] + (p.vz || 0) * rt[1];
      roulis = ease(roulis, clamp(-vl * .011 - lat * .0035 * (pied ? 1 : .5), -.045, .045) * (p.zoom > .5 ? .3 : 1), 6, dt);
      // creux à l'atterrissage (ressort amorti)
      creuxV += (-creux * 90 - creuxV * 13) * dt; creux = clamp(creux + creuxV * dt, -.22, .08);
      // secousse : amplitude bornée, bruit lisse, surtout en rotation pour ne pas déplacer le viseur
      choc *= Math.exp(-5 * dt); const A = Math.min(.3, secousse * .6 + choc), z = p.zoom > .5 ? .5 : 1;
      let x = c.x + rt[0] * cote + bruit(t, 1) * A * .12, y = c.y + dy + creux + bruit(t, 2) * A * .12, zz = c.z + rt[1] * cote + bruit(t, 3) * A * .12;
      if (gene(x, zz, y - .12, y + .12, .14) || y < height(x, zz) + .25) { x = c.x; y = Math.max(c.y, height(c.x, c.z) + .25); zz = c.z; } // jamais dans un mur : on revient à la caméra logique
      cam.position.set(x, y, zz); dep[0] = x; dep[2] = zz;
      const f = c.f, py = bruit(t, 5) * A * .05 * z, pl = bruit(t, 7) * A * .04 * z;
      cam.up.set(Math.sin(roulis + bruit(t, 9) * A * .06) * rt[0], 1, Math.sin(roulis + bruit(t, 9) * A * .06) * rt[1]);
      cam.lookAt(x + f[0] + rt[0] * pl, y + f[1] + py, zz + f[2] + rt[1] * pl);
    },
  };
}

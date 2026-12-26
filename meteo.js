// Le temps qu'il fait : clair, couvert, brouillard, pluie, orage. Les changements sont lents ; nuit et brouillard restent lisibles.
// L'état est lisible par tout le jeu (view.meteo) : pluie, orage, brouillard, couvert, mouille, nuit de 0 à 1, eclairs = nombre d'éclairs depuis le début.
import * as T from "./lib/three.module.js";
import { ATMOS, temps } from "./materiau.js";
import { LIEUX, height } from "./carte.js";

const TYPES = { clair: [0, 0, 0, 0], couvert: [0, 0, 0, .85], brouillard: [0, 0, .8, .45], pluie: [.75, 0, .18, 1], orage: [1, 1, .22, 1] }; // pluie, orage, brouillard, couvert
const SUITE = [["clair", 46], ["couvert", 20], ["pluie", 14], ["brouillard", 10], ["orage", 10]], borne = (v, a, b) => Math.max(a, Math.min(b, v));
export function makeMeteo(scene) {
  const E = { temps: "clair", pluie: 0, orage: 0, brouillard: 0, couvert: 0, mouille: 0, eclair: 0, nuit: 0, eclairs: 0, eclairA: 0, region: { foret: 0, montagne: 0, mer: 0 } };
  let reste = 75 + Math.random() * 60, fixe = null, flash = 0, prochain = 4, vent = 0, tR = 0;
  // La pluie : deux manchons autour de la caméra, avec des traits qui tombent. Rien n'est dessiné par temps sec.
  const mat = (r, n, v, a) => new T.ShaderMaterial({ transparent: true, depthWrite: false, side: T.BackSide, uniforms: { temps, force: { value: 0 }, ...ATMOS }, vertexShader: "uniform vec4 aVent;varying vec2 u;varying float y;void main(){u=uv;y=position.y;vec3 p=position;p.xz+=aVent.xy*(position.y+8.)*.12*aVent.z;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}",
    fragmentShader: `varying vec2 u;varying float y;uniform float temps,force;uniform vec3 aHor,aZen;uniform vec4 aP,aM;float ha(float n){return fract(sin(n*91.345)*47453.5);}
float trait(float x,float n,float v){float c=floor(x*n),h=ha(c),f=fract(u.y*(1.3+h)-temps*v*(.75+.5*h)+h*17.);return step(1.-force*.8,ha(c+.37))*smoothstep(.13,0.,f)*smoothstep(.3,.05,abs(fract(x*n)-.5));}
void main(){float t=trait(u.x,${n}.,${v})+.6*trait(u.x+.123,${n}.*1.7,${v}*1.2);float b=smoothstep(8.,4.5,abs(y));vec3 c=((aHor*.9+aZen*.5)+.1)*(.55+.45*aP.x)+aM.w*.8;gl_FragColor=vec4(c,min(t,1.)*b*${a}*min(1.,force*1.4));
#include <tonemapping_fragment>
#include <colorspace_fragment>
}` });
  const pluie = [new T.Mesh(new T.CylinderGeometry(5, 5, 16, 24, 1, true), mat(5, 420, "2.8", ".34")), new T.Mesh(new T.CylinderGeometry(13, 13, 16, 24, 1, true), mat(13, 900, "2.1", ".24"))];
  for (const m of pluie) { m.frustumCulled = false; m.renderOrder = 20; m.visible = false; scene.add(m); }
  return {
    etat: E, fixe(nom) { fixe = nom && TYPES[nom] ? nom : null; },
    frame(cam, dt, calme) {
      if (!fixe && !calme && (reste -= dt) <= 0) { let n = Math.random() * 100, choix = "clair"; for (const [k, p] of SUITE) { if ((n -= p) < 0) { choix = k; break; } } if (choix === E.temps && choix !== "clair") choix = "clair"; E.temps = choix; reste = 55 + Math.random() * 85; }
      const C = TYPES[fixe || (calme ? "clair" : E.temps)], v = dt / (fixe ? 3 : 24), vers = (k, i) => { E[k] += borne(C[i] - E[k], -v, v); }; vers("pluie", 0); vers("orage", 1); vers("brouillard", 2); vers("couvert", 3);
      E.mouille = borne(E.mouille + (E.pluie > .15 ? dt / (fixe ? 3 : 14) * E.pluie : -dt / 50), 0, 1);
      if (E.orage > .5 && (prochain -= dt) <= 0) { flash = 1; E.eclairs++; E.eclairA = Math.random() * 6.283; prochain = 5 + Math.random() * 11; }
      flash = Math.max(0, flash - dt * 2.6); E.eclair = flash * flash * (.55 + .45 * Math.sin(flash * 37));
      const f = .3 + .45 * E.pluie + .25 * E.orage; vent += dt * (.5 + f * 1.8); ATMOS.aVent.value.set(.8, .6, f, vent);
      for (const m of pluie) { m.visible = E.pluie > .02; m.position.copy(cam.position); m.material.uniforms.force.value = E.pluie; }
      if ((tR -= dt) <= 0) { // La région où l'on se trouve teinte un peu la lumière.
        tR = .5; const x = cam.position.x, z = cam.position.z, R = E.region; let bois = 0; for (const l of LIEUX) if (/Bois|Futaie|Cercle/.test(l.nom)) bois = Math.max(bois, 1 - borne((Math.hypot(x - l.x, z - l.z) - (l.r || 60) * .7) / 40, 0, 1));
        const h = height(x, z); R.cibleF = bois; R.cibleM = borne((h - 22) / 25, 0, 1); R.cibleC = borne((6 - h) / 5, 0, 1) * (1 - bois); }
      const R = E.region, k = Math.min(1, dt * .8); R.foret += ((R.cibleF || 0) - R.foret) * k; R.montagne += ((R.cibleM || 0) - R.montagne) * k; R.mer += ((R.cibleC || 0) - R.mer) * k;
    },
  };
}

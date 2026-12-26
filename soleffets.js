// Effets au sol : poussière selon la surface (course, glissade, réception), empreintes de pas qui s'effacent,
// impacts de balles qui restent quelques secondes, éclaboussures dans l'eau.
// Les marques sont des plans posés sur la surface, tous dessinés en un seul appel ; la fumée passe par le nuage de points de vue.js (J).
import * as T from "./lib/three.module.js";
import { height, floorAt } from "./carte.js";
import { surface } from "./audio.js";

function atlas() { // trois dessins en gris (la valeur = l'assombrissement) : semelle, impact, tache
  const c = document.createElement("canvas"); c.width = 192; c.height = 64; const g = c.getContext("2d"); g.fillStyle = "#000"; g.fillRect(0, 0, 192, 64);
  // semelle : talon, avant du pied, crampons
  g.fillStyle = "#fff"; const rr = (x, y, w, h, r) => { g.beginPath(); g.roundRect(x, y, w, h, r); g.fill(); }; rr(22, 6, 20, 30, 9); rr(23, 40, 18, 18, 7); g.fillStyle = "#000"; for (let y = 10; y < 34; y += 5) g.fillRect(22, y, 20, 1.6); for (let y = 43; y < 56; y += 5) g.fillRect(23, y, 18, 1.6);
  // impact : cœur sombre, éclats autour
  let s = 7; const r = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }; const gr = g.createRadialGradient(96, 32, 2, 96, 32, 26); gr.addColorStop(0, "#fff"); gr.addColorStop(.22, "#fff"); gr.addColorStop(.3, "#777"); gr.addColorStop(.6, "#333"); gr.addColorStop(1, "#000"); g.fillStyle = gr; g.beginPath(); g.arc(96, 32, 27, 0, 7); g.fill();
  g.strokeStyle = "#aaa"; g.lineWidth = 1.1; for (let i = 0; i < 9; i++) { const a = i * .7 + r(), l = 12 + r() * 16; g.beginPath(); g.moveTo(96 + Math.cos(a) * 6, 32 + Math.sin(a) * 6); g.lineTo(96 + Math.cos(a + (r() - .5) * .4) * l * .6, 32 + Math.sin(a + (r() - .5) * .4) * l * .6); g.lineTo(96 + Math.cos(a) * l, 32 + Math.sin(a) * l); g.stroke(); }
  // tache douce, bord irrégulier
  for (let i = 0; i < 26; i++) { const a = r() * 6.283, d = r() * 13, R = 8 + r() * 11, q = g.createRadialGradient(160 + Math.cos(a) * d, 32 + Math.sin(a) * d, 0, 160 + Math.cos(a) * d, 32 + Math.sin(a) * d, R); q.addColorStop(0, "rgba(255,255,255,.5)"); q.addColorStop(1, "rgba(255,255,255,0)"); g.fillStyle = q; g.fillRect(128, 0, 64, 64); }
  const t = new T.CanvasTexture(c); t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; return t;
}

export function effetsSol(scene, J) {
  const N = 200, geo = new T.InstancedBufferGeometry(), u = { carte: { value: atlas() }, t: { value: 0 } };
  geo.setAttribute("position", new T.Float32BufferAttribute([-.5, 0, -.5, .5, 0, -.5, .5, 0, .5, -.5, 0, .5], 3)); geo.setAttribute("uv", new T.Float32BufferAttribute([0, 0, 1, 0, 1, 1, 0, 1], 2)); geo.setIndex([0, 2, 1, 0, 3, 2]);
  const info = new Float32Array(N * 4).fill(-99), teinte = new Float32Array(N * 4), aI = new T.InstancedBufferAttribute(info, 4), aT = new T.InstancedBufferAttribute(teinte, 4); aI.setUsage(T.DynamicDrawUsage); aT.setUsage(T.DynamicDrawUsage); geo.setAttribute("info", aI); geo.setAttribute("teinte", aT);
  const m = new T.InstancedMesh(geo, new T.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, blending: T.CustomBlending, blendEquation: T.AddEquation, blendSrc: T.ZeroFactor, blendDst: T.SrcColorFactor, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3, side: T.DoubleSide,
    vertexShader: "attribute vec4 info,teinte;uniform float t;varying vec2 vU;varying vec4 vC;varying float vK;void main(){float age=t-info.y;vK=(1.-smoothstep(info.z*.55,info.z,age))*step(0.,age);vU=vec2((info.x+(info.w>.5?1.-uv.x:uv.x))/3.,uv.y);vC=teinte;vec4 q=modelViewMatrix*instanceMatrix*vec4(position,1.);vK*=1.-smoothstep(45.,70.,-q.z);gl_Position=vK<=.001?vec4(2.,2.,2.,1.):projectionMatrix*q;}",
    fragmentShader: "uniform sampler2D carte;varying vec2 vU;varying vec4 vC;varying float vK;void main(){float a=texture2D(carte,vU).r*vK*vC.a;if(a<.01)discard;gl_FragColor=vec4(mix(vec3(1.),vC.rgb,a),1.);}" }), N);
  m.frustumCulled = false; m.renderOrder = 2; m.matrixAutoUpdate = false; scene.add(m);
  let at = 0, sale = false; const M = new T.Matrix4(), Q = new T.Quaternion(), Q2 = new T.Quaternion(), UP = new T.Vector3(0, 1, 0), nv = new T.Vector3(), P = new T.Vector3(), S = new T.Vector3();
  // pose une marque : type 0 pas, 1 impact, 2 tache
  const marque = (type, x, y, z, nx, ny, nz, angle, lx, lz, vie, col, force, miroir = 0) => { const i = at++ % N; nv.set(nx, ny, nz).normalize(); Q.setFromUnitVectors(UP, nv).multiply(Q2.setFromAxisAngle(UP, angle)); M.compose(P.set(x + nv.x * .02, y + nv.y * .02, z + nv.z * .02), Q, S.set(lx, 1, lz)); m.setMatrixAt(i, M);
    info[i * 4] = type; info[i * 4 + 1] = u.t.value; info[i * 4 + 2] = vie; info[i * 4 + 3] = miroir; teinte[i * 4] = col[0]; teinte[i * 4 + 1] = col[1]; teinte[i * 4 + 2] = col[2]; teinte[i * 4 + 3] = force; sale = true; };
  const pente = (x, z) => { const e = .35; return [height(x - e, z) - height(x + e, z), 2 * e, height(x, z - e) - height(x, z + e)]; };
  const POUSS = { sable: [0xcdbb92, .3], herbe: [0x8d7c5c, .13], beton: [0xa6a39c, .1], bois: [0x9c8a6c, .07] }, EMPR = { sable: [[.6, .55, .47], .8], herbe: [[.66, .74, .6], .55] };
  const etats = new WeakMap(), etat = (a) => { let s = etats.get(a); if (!s) etats.set(a, s = { d: 0, cote: 1, sol: true, vy: 0, tp: 0, te: 0 }); return s; };
  return {
    marques: m, get compte() { return at; },
    frame(g, dt) { u.t.value += dt; const me = g.me; if (!me || !g.all) return;
      for (const a of g.all) { if (a.alive === false || Math.abs(a.x - me.x) > 42 || Math.abs(a.z - me.z) > 42) continue; const s = etat(a), au = !!a.ground && (a.mode === undefined || a.mode === "pied"), v = Math.hypot(a.vx || 0, a.vz || 0);
        if (!au && a.mode !== "pied" && a.mode !== undefined) { s.sol = false; s.vy = a.vy || 0; continue; }
        const hs = height(a.x, a.z), eau = hs < -.06 && a.y < .12;
        // réception
        if (au && !s.sol && s.vy < -6.5) { const k = Math.min(1, (-s.vy - 5) / 12), sf = eau ? "eau" : surface(g, a.x, a.z, a.y), p = POUSS[sf];
          if (eau) { J(10, { x: a.x, y: .1, z: a.z, e: .3, f: 0, v: 2.2, up: 3, g: 9, vie: .7, t: .16, grow: 1.4, c: 0xe9f4fa, a: .55 }); J(2, { x: a.x, y: .06, z: a.z, f: 4, vie: .8, t: .8, grow: 3, c: 0xffffff, a: .5 }); }
          else if (p) { for (let i = 0; i < 7 + k * 6; i++) { const an = i * .9; J(1, { x: a.x + Math.cos(an) * .25, y: a.y + .12, z: a.z + Math.sin(an) * .25, f: 0, vx: Math.cos(an) * (1.2 + k * 1.6), vz: Math.sin(an) * (1.2 + k * 1.6), up: .5, fr: 3, vie: .9, t: .5 + k * .4, grow: 2.2, c: p[0], a: Math.min(.5, p[1] * (1.6 + k * 2)) }); }
            if (EMPR[sf] && floorAt(a.x, a.z, a.y + .3) - hs < .08) { const n = pente(a.x, a.z); marque(2, a.x, hs, a.z, n[0], n[1], n[2], a.x * 7, 1 + k * .8, 1 + k * .8, 8, EMPR[sf][0], EMPR[sf][1] * .8); } } }
        s.sol = au; s.vy = a.vy || 0; if (!au) continue;
        if (eau) { s.te -= dt; if (v > 1.2 && s.te <= 0) { s.te = .2; J(3, { x: a.x, y: .08, z: a.z, e: .18, f: 0, v: 1.2, up: 1.6 + v * .25, g: 9, vie: .5, t: .11, grow: 1.2, c: 0xe9f4fa, a: .5 }); J(1, { x: a.x, y: .05, z: a.z, f: 4, vie: .7, t: .5, grow: 2.6, c: 0xffffff, a: .35 }); } continue; }
        // poussière : course et glissade
        const gl = a.glisse > 0; if ((a.run && v > 5.2) || gl) { s.tp -= dt; if (s.tp <= 0) { s.tp = gl ? .045 : .15; const p = POUSS[surface(g, a.x, a.z, a.y)]; if (p) { const ix = v ? a.vx / v : 0, iz = v ? a.vz / v : 0; J(1, { x: a.x - ix * .3, y: a.y + .1, z: a.z - iz * .3, e: .12, f: 0, vx: -ix * .6, vz: -iz * .6, v: .3, up: .45, fr: 2.5, vie: gl ? .9 : .65, t: gl ? .5 : .34, grow: 2.4, c: p[0], a: p[1] * (gl ? 1.7 : 1) }); } } }
        // empreintes
        s.d += v * dt; if (s.d > .74 && v > .8) { s.d = 0; s.cote = -s.cote; const sf = surface(g, a.x, a.z, a.y), E = EMPR[sf]; if (E && floorAt(a.x, a.z, a.y + .3) - hs < .08) { const ix = a.vx / v, iz = a.vz / v, x = a.x - iz * .12 * s.cote, z = a.z + ix * .12 * s.cote, n = pente(x, z); marque(0, x, height(x, z), z, n[0], n[1], n[2], Math.atan2(ix, iz), .15, .32, sf === "sable" ? 16 : 9, E[0], E[1], s.cote > 0 ? 1 : 0); } }
      }
      if (sale) { sale = false; m.instanceMatrix.needsUpdate = true; aI.needsUpdate = true; aT.needsUpdate = true; } },
    // tir qui touche un mur, un arbre ou le sol : un trou qui reste une douzaine de secondes
    event(e, depart) { if (e.t !== "trace" || !e.hit || e.s === "corps" || e.cible) return; const x = e.X, y = e.Y, z = e.Z; if (y < -.02 && height(x, z) < -.05) { J(4, { x, y: .08, z, e: .1, f: 0, v: 1.2, up: 2.4, g: 9, vie: .55, t: .13, grow: 1.3, c: 0xe9f4fa, a: .6 }); return; }
      let dx = x - depart.x, dy = y - depart.y, dz = z - depart.z; const l = Math.hypot(dx, dy, dz) || 1; dx /= l; dy /= l; dz /= l; const hs = height(x, z); let n;
      if (Math.abs(y - hs) < .12) n = pente(x, z); else if (Math.abs(y - floorAt(x, z, y + .2)) < .08 && dy < -.2) n = [0, 1, 0]; else if (Math.abs(dy) > Math.max(Math.abs(dx), Math.abs(dz)) * 2.5) n = [0, -Math.sign(dy), 0]; else n = Math.abs(dx) > Math.abs(dz) ? [-Math.sign(dx), 0, 0] : [0, 0, -Math.sign(dz)];
      const t = .15 + Math.random() * .1; marque(1, x, y, z, n[0], n[1], n[2], Math.random() * 6.283, t, t, 13, e.s === "bois" ? [.2, .14, .09] : e.metal || e.s === "metal" ? [.16, .16, .18] : [.14, .13, .12], .95); },
  };
}

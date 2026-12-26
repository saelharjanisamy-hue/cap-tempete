// Sons de secours fabriqués par le code : ils servent tant que les fichiers du dossier audio/ ne sont pas chargés (voir audio.js).
let C = null, out, noise, motor;
export function startSound() {
  try {
    if (!C) {
      C = new (window.AudioContext || window.webkitAudioContext)(); out = C.createDynamicsCompressor(); const v = C.createGain(); v.gain.value = .55; out.connect(v).connect(C.destination); startSound.v = v;
      noise = C.createBuffer(1, C.sampleRate, C.sampleRate); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const o = C.createOscillator(), o2 = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain(); o.type = "sawtooth"; o2.type = "square"; f.type = "lowpass"; f.frequency.value = 320; g.gain.value = 0; o.connect(f); o2.connect(f); f.connect(g).connect(out); o.start(); o2.start(); motor = { o, o2, f, g };
    }
    if (C.state !== "running") C.resume();
  } catch { C = null; }
}
export const volume = (on, k = 1) => { if (C) startSound.v.gain.value = on ? .55 * k : 0; };
export const contexte = () => C;
export const sleep = () => { try { C?.suspend(); } catch { /* sans importance */ } };
function burst(freq, q, len, vol, type = "lowpass", end = freq * .3) {
  if (!C || C.state !== "running" || vol < .004) return; const t = C.currentTime, s = C.createBufferSource(), f = C.createBiquadFilter(), g = C.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(freq, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, end), t + len);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); s.connect(f).connect(g).connect(out); s.start(t, Math.random() * .5, len);
}
function tone(a, b, len, vol, type = "sine", delay = 0) {
  if (!C || C.state !== "running" || vol < .004) return; const t = C.currentTime + delay, o = C.createOscillator(), g = C.createGain(); o.type = type; o.frequency.setValueAtTime(a, t); o.frequency.exponentialRampToValueAtTime(b, t + len); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + len); o.connect(g).connect(out); o.start(t); o.stop(t + len);
}
export function play(e, far = 0) {
  const v = 1 / (1 + (far / 14) ** 1.6);
  switch (e.t) {
    case "tir": { const k = e.gun === "pompe" ? [1500, .34, 1] : e.gun === "fusil" ? [2600, .13, .55] : e.gun === "mitraillette" ? [3000, .09, .42] : e.gun === "sniper" ? [1900, .55, 1.1] : [3200, .15, .6]; burst(k[0], .6, k[1], k[2] * v); tone(e.gun === "pompe" || e.gun === "sniper" ? 130 : 190, 45, k[1] * .7, .5 * v, "triangle"); break; }
    case "touche": tone(e.kill ? 900 : e.head ? 1500 : 1150, e.kill ? 1800 : 1100, e.kill ? .16 : .05, .22, "square"); break;
    case "aie": tone(170, 70, .16, .4, "sawtooth"); break;
    case "boum": burst(900, .4, 1.1, 1.3 * v); tone(90, 26, .9, 1 * v); break;
    case "choc": burst(1800, 1.5, .22, .6 * v); tone(110, 50, .15, .4 * v, "square"); break;
    case "coffre": if (e.me) [523, 659, 784, 1047].forEach((f, i) => tone(f, f, .16, .18, "triangle", i * .06)); break;
    case "soin": [440, 660].forEach((f, i) => tone(f, f * 1.3, .2, .2, "sine", i * .1)); break;
    case "recharge": [0, .16].forEach((d) => tone(420, 210, .05, .16, "square", d)); break;
    case "pas": burst(e.fort ? 520 : 380, .9, .06, e.fort ? .11 : .06); break;
    case "lance": burst(1400, .7, .12, .2 * v); break;
    case "rebond": tone(900, 500, .05, .16 * v, "square"); break;
    case "glisse": burst(1100, .5, .4, .28, "bandpass", 400); break;
    case "serie": [0, 1, 2].slice(0, Math.min(3, e.n)).forEach((i) => tone(660 * 1.26 ** i, 660 * 1.26 ** i, .14, .2, "triangle", i * .08)); break;
    case "retour": tone(300, 600, .25, .16, "triangle"); break;
    case "bati": tone(180, 120, .09, .3 * v, "square"); burst(700, .08, .6, .5 * v); break;
    case "casse": burst(500, .3, .9, 1 * v); tone(140, 50, .25, .5 * v); break;
    case "coup": if (e.hit) { burst(1200, .06, .8, .5 * v); tone(260, 150, .06, .3 * v, "triangle"); } else burst(2400, .05, .3, .15 * v); break;
    case "butin": if (e.k !== "vide") [660, 990].forEach((f, i) => tone(f, f, .07, .16, "triangle", i * .05)); break;
    case "modif": tone(500, 700, .08, .2 * v, "square"); break;
    case "refus": tone(200, 150, .12, .2, "square"); break;
    case "clic": tone(620, 420, .04, .14, "square"); break;
    case "klaxon": if (!e.me) { tone(410, 410, .35, .3 * v, "square"); tone(510, 510, .35, .3 * v, "square"); } break;
    case "portiere": burst(700, 1.2, .09, .5 * v); tone(120, 70, .09, .35 * v, "triangle"); break;
    case "pneu": burst(3200, .8, .5, .7 * v, "bandpass", 500); tone(160, 60, .12, .4 * v); break;
    case "vitre": burst(5200, 2, .3, .5 * v, "highpass", 2600); break;
    case "service": tone(e.k === "plein" ? 520 : 300, e.k === "plein" ? 560 : 420, .07, .12 * v, e.k === "plein" ? "sine" : "square"); break;
    case "repare": tone(660, 990, .18, .2, "triangle"); tone(990, 1320, .2, .18, "triangle", .14); break;
    case "moteur": burst(260, 2, .5, .4 * v); tone(60, 95, .45, .4 * v, "sawtooth"); break;
    case "saut": burst(700, .8, .09, .12); break;
    case "griffe": burst(e.porte ? 500 : 900, 1.2, .12, (e.porte ? .5 : .7) * v); tone(e.porte ? 90 : 140, 60, .12, .35 * v, "sawtooth"); break;
    case "porte": burst(700, .5, .7, 1 * v + .3); tone(120, 40, .6, .7, "square"); break;
    case "repare": [330, 440, 554].forEach((f, i) => tone(f, f, .1, .2, "triangle", i * .07)); break;
    case "vague": [196, 185, 174].forEach((f, i) => tone(f, f * .9, .5, .35, "sawtooth", i * .28)); break;
    case "achat": [523, 784, 1047].forEach((f, i) => tone(f, f, .12, .2, "triangle", i * .06)); if (e.k === "niveau") { burst(300, .6, .9, .8); tone(70, 50, .8, .5, "square"); } break;
    case "refus": tone(180, 140, .12, .2, "square"); break;
    case "tourelle": burst(2400, .6, .08, .28 * v); break;
    case "repit": [392, 523, 659].forEach((f, i) => tone(f, f, .22, .2, "triangle", i * .1)); break;
    case "sol": burst(420, .8, .3, .6); break;
    case "tempete": tone(110, 220, 1.1, .3, "sawtooth"); tone(165, 330, 1.1, .2, "sawtooth"); break;
    case "victoire": [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, f, .4, .22, "triangle", i * .13)); break;
    case "defaite": [330, 262, 196].forEach((f, i) => tone(f, f * .97, .45, .2, "triangle", i * .2)); break;
  }
}
// Moteur : la hauteur suit le régime (r, de 0 à 1), le timbre le type de véhicule (k), le volume l'accélérateur.
export function engine(on, v = 0, r = Math.min(1, Math.abs(v) / 30), k = 1, gaz = .5) { if (!motor) return; const t = C.currentTime, f = k * (34 + r * 96); motor.g.gain.setTargetAtTime(on ? .07 + .05 * gaz + .02 * r : 0, t, .08); motor.o.frequency.setTargetAtTime(f, t, .05); motor.o2.frequency.setTargetAtTime(f / 2, t, .05); motor.f.frequency.setTargetAtTime(220 + r * 1100 + gaz * 500, t, .08); }
let corne = null;
export function klaxon(on, k = 1) { if (!C || C.state !== "running") return; if (!corne) { if (!on) return; const a = C.createOscillator(), b = C.createOscillator(), f = C.createBiquadFilter(), g = C.createGain(); a.type = b.type = "square"; f.type = "lowpass"; f.frequency.value = 2200; g.gain.value = 0; a.connect(f); b.connect(f); f.connect(g).connect(out); a.start(); b.start(); corne = { a, b, g }; } const t = C.currentTime; corne.a.frequency.setTargetAtTime(410 * k, t, .01); corne.b.frequency.setTargetAtTime(510 * k, t, .01); corne.g.gain.setTargetAtTime(on ? .16 : 0, t, .015); }

// Musique du menu : une boucle de quatre accords, jouée note par note.
let boucle = null, pasM = 0, quand = 0; const ACC = [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]], hz = (n) => 440 * 2 ** ((n - 69) / 12);
export function musique(on) {
  if (!on) { clearInterval(boucle); boucle = null; return; } if (boucle || !C) return; quand = C.currentTime + .1; pasM = 0;
  boucle = setInterval(() => { if (!C || C.state !== "running") { if (C) quand = C.currentTime + .1; return; } while (quand < C.currentTime + .3) { const a = ACC[(pasM >> 4) % 4], k = pasM % 16, d = quand - C.currentTime; if (k % 8 === 0 || k === 6 || k === 11) tone(hz(a[0]), hz(a[0]), .3, .13, "triangle", d); if (k % 2 === 0) { const n = a[1 + [0, 1, 2, 1, 0, 2, 1, 2][k >> 1]] + ((pasM >> 6) & 1 && k % 4 === 0 ? 12 : 0); tone(hz(n + 12), hz(n + 12), .28, .045, "square", d); } if (k === 0 && !(pasM & 31)) for (const n of a.slice(1)) tone(hz(n), hz(n), 3.2, .03, "sawtooth", d); quand += .125; pasM++; } }, 90);
}

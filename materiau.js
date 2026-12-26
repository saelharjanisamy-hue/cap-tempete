// Lumière et matières communes : même soleil, même brume et mêmes textures pour tout le monde.
import * as T from "./lib/three.module.js";
import { TEL } from "./leger.js";
// SOLEIL : direction de la lumière principale (le soleil le jour, la lune la nuit). Le vecteur est mis à jour par heure().
export const SOLEIL = new T.Vector3(.62, .6, .42).normalize();
// Atmosphère partagée par tous les shaders : aSol soleil vrai, aLune, aSolC couleur du soleil, aZen/aHor ciel, aBrume brume, aP = (jour 0..1, densité de brume, nuages, étoiles).
export const ATMOS = { aSol: { value: SOLEIL.clone() }, aLune: { value: new T.Vector3(-.5, .6, -.4).normalize() }, aSolC: { value: new T.Vector3(1, .82, .6) }, aZen: { value: new T.Vector3(.1, .27, .56) }, aHor: { value: new T.Vector3(.6, .73, .84) }, aBrume: { value: new T.Vector3(.6, .72, .82) }, aP: { value: new T.Vector4(1, 1 / 1050, .3, 0) }, aM: { value: new T.Vector4(0, 0, 0, 0) }, aVent: { value: new T.Vector4(.8, .6, .35, 0) } };
// aM = (sol mouillé 0..1, brouillard, ciel couvert, éclair). aVent = (direction x, direction z, force 0..1, phase qui avance avec le vent) : à utiliser pour faire bouger la végétation.
export const AIR = `
uniform vec3 aSol,aLune,aSolC,aZen,aHor,aBrume;uniform vec4 aP,aM,aVent;
vec3 ciel(vec3 d){float h=max(d.y,0.);vec3 c=mix(aHor,aZen,pow(smoothstep(0.,.78,h),.5));float s=max(dot(d,aSol),0.),bas=1.-smoothstep(0.,.4,h);c+=aSolC*(.13*pow(s,4.)*(.35+bas)+.32*pow(s,56.));return c;}
vec3 air(vec3 c,vec3 w){vec3 v=w-cameraPosition;float r=length(v);v/=max(r,.001);float hm=exp(-max(.5*(w.y+cameraPosition.y),0.)/34.);float f=1.-exp(-pow(r*aP.y*(.32+1.35*hm),1.3));float s=max(dot(v,aSol),0.);return mix(c,aBrume+aSolC*(.2*pow(s,6.))+aM.w*vec3(.5,.56,.7),f);}`;
// Les heures de la journée. h de 0 à 1 : 0 lever du soleil, .35 midi, .7 coucher, puis la nuit. Renvoie de quoi régler les lampes.
const CLES = [ // hauteur du soleil, zénith, horizon, couleur du soleil dans le ciel, lumière directe (couleur, force), lumière du ciel (haut, bas, force), exposition
  [-.3, [.004, .008, .022], [.014, .024, .05], [.1, .14, .26], [.5, .66, 1], .62, [.2, .3, .6], [.05, .06, .1], .55, 1.5],
  [-.1, [.012, .02, .06], [.07, .07, .12], [.3, .16, .12], [.5, .66, 1], .5, [.24, .3, .56], [.07, .07, .1], .55, 1.4],
  [0, [.05, .09, .24], [.62, .34, .2], [1.5, .5, .12], [1, .5, .22], .25, [.42, .44, .62], [.2, .15, .12], .6, 1.12],
  [.14, [.08, .17, .42], [.74, .58, .45], [1.4, .72, .3], [1, .68, .4], 2.3, [.62, .7, .9], [.42, .34, .25], .62, .98],
  [.4, [.06, .2, .52], [.5, .66, .82], [1, .82, .6], [1, .87, .7], 2.9, [.66, .8, 1], [.46, .4, .3], .58, .9],
  [1, [.045, .17, .5], [.44, .62, .82], [1, .86, .68], [1, .92, .8], 3.05, [.66, .8, 1], [.46, .41, .32], .58, .88]];
const melange = (a, b, k) => Array.isArray(a) ? a.map((v, i) => v + (b[i] - v) * k) : a + (b - a) * k;
export function heure(h, M = null) {
  h = ((h % 1) + 1) % 1; const a = h < .7 ? Math.PI * h / .7 : Math.PI * (1 + (h - .7) / .3), c = Math.cos(a), s = Math.sin(a), S = ATMOS.aSol.value.set(c * .82 - s * .254, s * .895, c * .57 + s * .366).normalize(), e = S.y;
  const L = ATMOS.aLune.value.set(-S.x * .7 + .25, Math.max(-S.y, 0) * .6 + .5, -S.z * .7 - .2).normalize();
  let i = 0; while (i < CLES.length - 2 && e > CLES[i + 1][0]) i++; const A = CLES[i], B = CLES[i + 1], k = Math.min(1, Math.max(0, (e - A[0]) / (B[0] - A[0]))), m = A.map((v, j) => melange(v, B[j], k));
  const jour = Math.min(1, Math.max(0, (e + .08) / .3)), co = M ? M.couvert : 0, br = M ? M.brouillard : 0, pl = M ? M.pluie : 0, ec = M ? M.eclair : 0, gris = (v, f) => { const g = (v[0] * .3 + v[1] * .5 + v[2] * .2) * f; return melange(v, [g, g * 1.02, g * 1.06], co * .85); };
  const zen = gris(m[1], 1.5), hor = gris(m[2], .78); ATMOS.aZen.value.fromArray(zen); ATMOS.aHor.value.fromArray(hor); ATMOS.aSolC.value.fromArray(m[3]).multiplyScalar(1 - .85 * co);
  ATMOS.aBrume.value.fromArray(melange(melange(hor, zen, .22), [hor[1] * .9, hor[1] * .92, hor[1] * .95], br * .6)); ATMOS.aP.value.set(jour, (1 + 6.5 * br + 1.2 * pl + .5 * co) / (1050 - 300 * (1 - jour)), .12 + .88 * co, (1 - Math.min(1, Math.max(0, (e + .16) / .2))) * (1 - co));
  ATMOS.aM.value.set(M ? M.mouille : 0, br, co, ec);
  const nuit = e < -.015; SOLEIL.copy(nuit ? L : S); if (!nuit && SOLEIL.y < .1) { SOLEIL.y = .1; SOLEIL.normalize(); }
  return { direct: m[4], force: m[5] * (nuit ? Math.min(1, (-.015 - e) / .08) : Math.min(1, (e + .015) / .06)) * (1 - .8 * co) * (1 - .4 * br), haut: m[6], bas: m[7], cielF: m[8] * (1 + .18 * co) + ec * 2.2, expo: m[9] * (1 + .1 * co + .3 * co * (1 - jour)), jour, nuit, e };
}
heure(.3);

// Grain répété : enduit (R), briques (G), planches (B), tuiles (A). 128 = neutre.
export const grain = (() => {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647, L = [4, 8, 16, 32, 64].map((n) => Float32Array.from({ length: n * n }, r));
  const noise = (x, y) => { let v = 0; [4, 8, 16, 32, 64].forEach((n, k) => { const u = x / S * n, w = y / S * n, i = u | 0, j = w | 0, a = u - i, b = w - j, q = (p, t) => L[k][(t % n) * n + (p % n)], A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b); v += (q(i, j) * (1 - A) * (1 - B) + q(i + 1, j) * A * (1 - B) + q(i, j + 1) * (1 - A) * B + q(i + 1, j + 1) * A * B - .5) * [.3, .25, .2, .15, .1][k]; }); return v; };
  const tint = Float32Array.from({ length: 512 }, r);
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const n = noise(x, y), o = (y * S + x) * 4, e = (r() - .5) * 6;
    const row = y >> 5, bx = (x + (row & 1) * 32) % S, bu = bx & 63, bv = y & 31, brick = bu < 3 || bv < 3 ? 165 : 112 + tint[row * 4 + (bx >> 6)] * 34 + (bv < 6 ? -14 : bv > 28 ? 12 : 0);
    const pl = x >> 5, pu = x & 31, wood = pu < 2 ? 70 : 118 + tint[60 + pl] * 26 + Math.sin(y * .1 + tint[90 + pl] * 40 + n * 30) * 5;
    const tr = y >> 5, tx = (x + (tr & 1) * 16) % S, tu = (tx & 31) / 31 - .5, tv = y & 31, tile = (tv < 5 ? 62 + tv * 9 : 112 + tint[130 + tr * 8 + (tx >> 5)] * 36 + (tv - 16) * .8) * (1 - tu * tu * 1.1);
    d[o] = 128 + n * 130 + e; d[o + 1] = brick + n * 60 + e; d[o + 2] = wood + n * 40; d[o + 3] = tile + n * 30;
  }
  const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = TEL ? 1 : 4; t.needsUpdate = true; return t;
})();
// Détail des matières : béton (R), fibres du bois (G), rayures du métal (B), trame du tissu (A).
export const detail = (() => {
  const S = 256, d = new Uint8Array(S * S * 4); let s = 91; const r = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const champ = (nx, ny) => { const L = Float32Array.from({ length: nx * ny }, r); return (x, y) => { const u = x / S * nx, w = y / S * ny, i = Math.floor(u), j = Math.floor(w), a = u - i, b = w - j, q = (p, t) => L[((t % ny + ny) % ny) * nx + ((p % nx + nx) % nx)], A = a * a * (3 - 2 * a), B = b * b * (3 - 2 * b); return q(i, j) * (1 - A) * (1 - B) + q(i + 1, j) * A * (1 - B) + q(i, j + 1) * (1 - A) * B + q(i + 1, j + 1) * A * B; }; };
  const b1 = champ(6, 6), b2 = champ(19, 19), b3 = champ(61, 61), f1 = champ(96, 5), f2 = champ(128, 11), f3 = champ(12, 3), r1 = champ(4, 128), r2 = champ(9, 256), r3 = champ(30, 30), pores = new Float32Array(S * S);
  for (let i = 0; i < 900; i++) { const x = r() * S | 0, y = r() * S | 0, k = .25 + r() * .6; pores[y * S + x] = k; if (r() < .4) pores[y * S + (x + 1) % S] = k * .7; }
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const o = (y * S + x) * 4;
    d[o] = Math.max(0, Math.min(255, (.5 + (b1(x, y) - .5) * .5 + (b2(x, y) - .5) * .3 + (b3(x, y) - .5) * .22 - pores[o / 4] * .5) * 255));
    const onde = Math.sin((x / S * 14 + f3(x, y) * 5) * Math.PI * 2) * .5 + .5; d[o + 1] = Math.max(0, Math.min(255, (.5 + (f1(x, y) - .5) * .55 + (f2(x, y) - .5) * .3 + (onde - .5) * .3) * 255));
    const ray = Math.pow(r2(x, y), 5) * 1.3 + (r1(x, y) - .5) * .35; d[o + 2] = Math.max(0, Math.min(255, (.56 + ray * .5 + (r3(x, y) - .5) * .2) * 255));
    const fx = Math.sin(x * Math.PI / 4), fy = Math.sin(y * Math.PI / 4), tr = ((x >> 3) + (y >> 3)) & 1 ? Math.abs(fx) : Math.abs(fy); d[o + 3] = Math.max(0, Math.min(255, (.3 + tr * .55 + (b3(x, y) - .5) * .25) * 255));
  }
  const t = new T.DataTexture(d, S, S, T.RGBAFormat); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = T.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = TEL ? 1 : 4; t.needsUpdate = true; return t;
})();
// Vraies textures (Poly Haven, CC0), 17 couches : 0 enduit, 1 briques, 2 planches, 3 tuiles, 4 béton, 5 tôle, 6 métal peint rouillé, 7 écorce, 8 herbe, 9 roche, 10 sable, 11 asphalte, 12 toile, 13 litière de forêt, 14 terre, 15 pavés, 16 galets.
// tCol : détail de couleur autour de 1 (valeur² × 2) ; tRel : normale (R, V) et rugosité (B). TEXMOY : couleur moyenne réelle de chaque couche (linéaire).
export const TEXMOY = [[.3988, .3583, .3455], [.1326, .0725, .048], [.2978, .2223, .1438], [.2821, .0787, .025], [.2633, .2368, .1601], [.0888, .0665, .0482], [.1565, .0451, .0253], [.1012, .0829, .05], [.2745, .2022, .0914], [.1204, .0613, .0323], [.2206, .1692, .1077], [.0918, .0901, .0799], [.0621, .131, .2109], [.2359, .1254, .053], [.4724, .2623, .1282], [.3008, .274, .2299], [.2317, .1948, .1548]];
const NC = TEXMOY.length, couches = (d, S) => { const t = new T.DataArrayTexture(d, S, S, NC); t.wrapS = t.wrapT = T.RepeatWrapping; t.magFilter = T.LinearFilter; t.minFilter = S > 1 ? T.LinearMipmapLinearFilter : T.LinearFilter; t.generateMipmaps = S > 1; t.anisotropy = S > 1 && !TEL ? 4 : 1; t.needsUpdate = true; return t; };
export const TEX = { tCol: { value: couches(new Uint8Array(4 * NC).fill(180), 1) }, tRel: { value: couches(new Uint8Array(4 * NC).fill(128), 1) }, tOk: { value: 0 } };
if (typeof Image !== "undefined") {
  const S = matchMedia("(pointer:coarse)").matches ? 256 : 512; let faits = 0;
  for (const [cle, url] of [["tCol", "tex-couleur.jpg"], ["tRel", "tex-relief.jpg"]]) { const im = new Image(); im.onload = () => { try { const c = document.createElement("canvas"); c.width = S; c.height = S * NC; const x = c.getContext("2d", { willReadFrequently: true }); x.drawImage(im, 0, 0, S, S * NC); const ancien = TEX[cle].value; TEX[cle].value = couches(new Uint8Array(x.getImageData(0, 0, S, S * NC).data.buffer), S); ancien.dispose(); if (++faits === 2) TEX.tOk.value = 1; } catch { /* sans ces images, les matières dessinées par le code restent */ } }; im.src = url; }
}
export const temps = { value: 0 };

const BOSSE = "vec3 bosse(vec3 n,vec3 vp,float h,float a){vec3 px=dFdx(vp),py=dFdy(vp);float hx=dFdx(h),hy=dFdy(h);vec3 r1=cross(py,n),r2=cross(n,px);float det=dot(px,r1);vec3 g=sign(det)*(hx*r1+hy*r2);return normalize(abs(det)*n-a*g);}";
// Ajoute la position dans le monde et la brume à un matériau de three.js, plus le code voulu.
export function monde(m, key, { vDecl = "", vPos = "", fDecl = "", fColor = "", fRough = "", fNormal = "", fEnd = "", uniforms = {}, flat = false } = {}) {
  m.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, { grain: { value: grain }, detail: { value: detail }, temps }, ATMOS, TEX, uniforms);
    s.vertexShader = s.vertexShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform float temps;${vDecl}`).replace("#include <begin_vertex>", `#include <begin_vertex>\n${vPos}`)
      .replace("#include <project_vertex>", `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);vec3 n=objectNormal;\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;n=mat3(instanceMatrix)*n;\n#endif\nvWp=(modelMatrix*q).xyz;vWn=mat3(modelMatrix)*n;}`);
    s.fragmentShader = s.fragmentShader.replace("#include <common>", `#include <common>\nvarying vec3 vWp;varying vec3 vWn;uniform sampler2D grain,detail;uniform mediump sampler2DArray tCol,tRel;uniform float temps,tOk;${AIR}${BOSSE}${fDecl}`).replace("#include <color_fragment>", `#include <color_fragment>\n${fColor}`)
      .replace("#include <metalnessmap_fragment>", `#include <metalnessmap_fragment>\n${fRough}\n{float mo=aM.x*smoothstep(.15,.75,normalize(vWn).y);roughnessFactor*=1.-.75*mo;diffuseColor.rgb*=1.-.36*aM.x*(.5+.5*smoothstep(-.2,.6,normalize(vWn).y));}`).replace("#include <normal_fragment_maps>", `#include <normal_fragment_maps>\n${fNormal}`).replace("#include <opaque_fragment>", `${fEnd}\noutgoingLight=air(outgoingLight,vWp);\n#include <opaque_fragment>`);
    if (flat) s.fragmentShader = s.fragmentShader.replace("#include <normal_fragment_begin>", "vec3 normal=normalize(vNormal);vec3 nonPerturbedNormal=normal;float faceDirection=1.;");
  };
  m.customProgramCacheKey = () => key; return m;
}
// Matières (attribut « mat ») : 0 lisse, 1 enduit, 2 briques, 3 planches, 4 tuiles, 5 verre, 6 métal, 7 lumineux, 8 béton, 9 tissu, 10 métal peint usé, 11 bois brut (écorce).
// Avec `vraies` (décor fixe), les couches de TEX remplacent le dessin par le code dès qu'elles sont chargées.
const matiere = (vraies) => ({
  vDecl: "attribute float mat;varying float vMat;", vPos: "vMat=mat;", fDecl: "varying float vMat;",
  fColor: `float mt=floor(vMat+.5),mK=.5,mB=0.,mU=0.,mT=0.,mR=.8,mL=-1.,mS=.4;vec2 mN=vec2(0.);vec3 an=abs(vWn);float mP=an.y>max(an.x,an.z)*2.2?0.:an.x>an.z?1.:2.;vec2 tu=mP<.5?vWp.xz:mP<1.5?vWp.zy:vWp.xy;float mD=1.-smoothstep(16.,70.,length(vWp-cameraPosition));
${vraies ? "if(tOk>.5){if(mt<.5);else if(mt<1.5){mL=0.;mS=.3;}else if(mt<2.5){mL=1.;mS=.42;}else if(mt<3.5){mL=2.;mS=.45;}else if(mt<4.5){mL=3.;mS=.4;}else if(mt>5.5&&mt<6.5){mL=5.;mS=.6;}else if(mt>7.5&&mt<8.5){mL=4.;mS=.28;}else if(mt>8.5&&mt<9.5){mL=12.;mS=1.6;}else if(mt>9.5&&mt<10.5){mL=6.;mS=.45;}else if(mt>10.5&&mt<11.5){mL=7.;mS=.5;}}" : ""}
if(mL>-.5){vec3 q=vec3(tu*mS,mL);vec3 ca=texture(tCol,q).rgb,cr=${TEL ? "vec3(.5,.5,.82)" : "texture(tRel,q).rgb"};float sal=texture2D(grain,tu*.023).r;diffuseColor.rgb*=mix(vec3(1.),ca*ca*2.,.35+.65*mD)*(.86+.28*sal);mR=cr.b;mN=cr.rg*2.-1.;mT=1.;if(mt>9.5&&mt<10.5)mU=smoothstep(.5,.3,cr.b);}
else if(mt>.5&&mt<4.5){vec2 u=tu;if(mt>3.5)u=vec2(an.x>an.z?vWp.z:vWp.x,vWp.y*1.5);else if(mt>2.5)u=an.y>.7?vWp.xz:u;vec4 g=texture2D(grain,u*(mt<1.5?.17:mt<2.5?.42:mt<3.5?.5:.4));float k=mt<1.5?g.r:mt<2.5?g.g:mt<3.5?g.b:g.a;float fin=texture2D(detail,u*(mt<3.5&&mt>2.5?vec2(1.7,.4):vec2(1.3))).r;diffuseColor.rgb*=mix(1.,k*2.,mt<1.5?.5:.72)*(.88+.24*fin);float sal=texture2D(grain,u*.023).r;diffuseColor.rgb*=.86+.28*sal;mK=k+(fin-.5)*.35;mB=mt<1.5?.5:1.3;}
else if(mt>5.5&&mt<6.5){vec4 d=texture2D(detail,tu*.85);mK=d.b;diffuseColor.rgb*=.84+.3*d.b;mB=.3;}
else if(mt>7.5&&mt<8.5){vec4 d=texture2D(detail,tu*.27);float g2=texture2D(grain,tu*.029).r,co=texture2D(grain,vec2(tu.x*.5,tu.y*.045)).r;vec2 j=abs(fract(tu/vec2(2.4,1.2))-.5);float jl=smoothstep(.487,.497,max(j.x,j.y));diffuseColor.rgb*=(.74+.52*d.r)*(.8+.4*g2)*(1.-.22*smoothstep(.5,.75,co)*step(an.y,.5))*(1.-.32*jl);mK=d.r-jl*.6;mB=1.;}
else if(mt>8.5&&mt<9.5){vec4 d=texture2D(detail,tu*3.2);mK=d.a;diffuseColor.rgb*=.78+.42*d.a;mB=.55;}
else if(mt>9.5&&mt<10.5){vec4 d=texture2D(detail,tu*.6);mU=smoothstep(.6,.7,texture2D(grain,tu*.19).r*.62+d.b*.5);diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.26*d.r),vec3(.3,.29,.28)*(.7+.6*d.b),mU*.85);mK=d.b-mU*.35;mB=.45;}
else if(mt>10.5&&mt<11.5){vec4 d=texture2D(detail,vec2(tu.x*.8,tu.y*.2));float g2=texture2D(grain,tu*.05).r;diffuseColor.rgb*=(.66+.68*d.g)*(.85+.3*g2);mK=d.g;mB=1.;}`,
  fRough: `if(mt>.5&&mt<4.5)roughnessFactor=mT>.5?clamp(mR,.35,1.):clamp(roughnessFactor+(.5-mK)*.3,.4,1.);
else if(mt>4.5&&mt<5.5){roughnessFactor=.06;metalnessFactor=.8;vec3 ce=floor(vWp*vec3(.45,.36,.45)+vWn*.3);float al=fract(sin(dot(ce,vec3(12.98,78.23,37.72)))*43758.5);totalEmissiveRadiance+=vec3(1.,.74,.42)*step(.72,al)*step(an.y,.5)*(1.-aP.x)*.9;}
else if(mt>5.5&&mt<6.5){roughnessFactor=mT>.5?clamp(mR*.75,.18,.7):clamp(.3+(.62-mK)*.7,.16,.7);metalnessFactor=.82;}
else if(mt>7.5&&mt<8.5)roughnessFactor=mT>.5?clamp(mR,.5,1.):clamp(.9-(mK-.5)*.2,.6,1.);
else if(mt>8.5&&mt<9.5)roughnessFactor=.96;
else if(mt>9.5&&mt<10.5){roughnessFactor=mT>.5?clamp(mR,.25,.9):mix(.5,.36,mU);metalnessFactor=mix(.12,.8,mU);}
else if(mt>10.5&&mt<11.5)roughnessFactor=mT>.5?clamp(mR,.5,1.):clamp(.86-(mK-.5)*.3,.6,1.);
if(mt>6.5&&mt<7.5)totalEmissiveRadiance+=diffuseColor.rgb*1.5;`,
  fNormal: TEL ? "" : "if(mT>.5){vec3 tU=mP>.5&&mP<1.5?vec3(0.,0.,1.):vec3(1.,0.,0.),tV=mP<.5?vec3(0.,0.,1.):vec3(0.,1.,0.);normal=normalize(normal+mat3(viewMatrix)*(tU*mN.x-tV*mN.y)*(.25+.75*mD)*1.1);}else if(mB>0.&&mD>.01)normal=bosse(normal,-vViewPosition,mK,mB*mD*.035);",
});
const MATIERE = matiere(false), MATIERE_DECOR = matiere(true);
// Pour un modèle GLB déjà texturé (MeshStandardMaterial) : ajoute la brume, le sol mouillé et l'heure du jour. Exemple : gltf.scene.traverse((o) => o.isMesh && habille(o.material)).
export const habille = (m) => m.userData.habille ? m : (m.userData.habille = true, monde(m, "glb"));
export const paint = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0 }), "decor", MATIERE_DECOR);
export const planQG = new T.Plane(new T.Vector3(0, -1, 0), 1e3), paintQG = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .82, metalness: 0, clippingPlanes: [planQG], clipShadows: true }), "decor", MATIERE_DECOR);
export const laque = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .3, metalness: .08 }), "laque", MATIERE);
// Liseré clair sur les personnages : ils se détachent toujours du décor.
export const peau = monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .05 }), "peau", { ...MATIERE, fEnd: "{float r=pow(1.-max(dot(normalize(normal),normalize(vViewPosition)),0.),3.);outgoingLight+=(aZen*.9+aHor*.35+diffuseColor.rgb*.25)*r*(.3+.7*max(vWn.y,0.))*.55;}" });

// Même matière, avec un liseré à la couleur de l'équipe.
const equipe = (cle, c) => monde(new T.MeshStandardMaterial({ vertexColors: true, roughness: .5, metalness: .05, color: c.fond }), cle, { ...MATIERE, fEnd: `{float r=pow(1.-max(dot(normalize(normal),normalize(vViewPosition)),0.),2.);outgoingLight+=${c.bord}*r*.5;}` });
export const peauBleue = equipe("peau-bleue", { fond: 0xa9cdff, bord: "vec3(.1,.45,1.2)" }), peauRouge = equipe("peau-rouge", { fond: 0xffb3a2, bord: "vec3(1.3,.16,.06)" });

// Beaucoup de petites formes en un seul objet.
export class Amas {
  p = []; n = []; c = []; m = [];
  add(g, color, m, mat = 0, ao = null) {
    g = g.index ? g.toNonIndexed() : g.clone(); if (m) g.applyMatrix4(m); const a = g.attributes.position.array, b = g.attributes.normal.array, k = new T.Color(color); for (let i = 0; i < a.length; i++) { this.p.push(a[i]); this.n.push(b[i]); }
    for (let i = 0; i < a.length; i += 3) { const f = ao ? ao(a[i], a[i + 1], a[i + 2]) : 1; this.c.push(k.r * f, k.g * f, k.b * f); this.m.push(mat); } return this;
  }
  box(x, y, z, w, h, d, color, o = {}) { const g = new T.BoxGeometry(w, h, d), y0 = y - h / 2; return this.add(g, color, new T.Matrix4().makeRotationFromEuler(new T.Euler(o.rx || 0, o.ry || 0, o.rz || 0, "YXZ")).setPosition(x, y, z), o.mat || 0, o.ao ? (_, yy) => o.ao + (1 - o.ao) * Math.min(1, Math.max(0, (yy - y0) / Math.min(h, 5))) : null); }
  modele(g, m, tint = null) {
    const P = g.attributes.position, N = g.attributes.normal, C = g.attributes.color, M = g.attributes.mat, v = new T.Vector3(), nm = new T.Matrix3().getNormalMatrix(m), t = tint && new T.Color(tint);
    for (const i of g.index.array) { v.fromBufferAttribute(P, i).applyMatrix4(m); this.p.push(v.x, v.y, v.z); v.fromBufferAttribute(N, i).applyMatrix3(nm).normalize(); this.n.push(v.x, v.y, v.z); if (t) { const l = Math.max(C.getX(i), C.getY(i), C.getZ(i)) * 3.2; this.c.push(t.r * l, t.g * l, t.b * l); } else this.c.push(C.getX(i), C.getY(i), C.getZ(i)); this.m.push(M.getX(i)); } return this;
  }
  geometry() { const g = new T.BufferGeometry(); g.setAttribute("position", new T.Float32BufferAttribute(this.p, 3)); g.setAttribute("normal", new T.BufferAttribute(Int8Array.from(this.n, (v) => Math.round(v * 127)), 3, true)); g.setAttribute("color", new T.BufferAttribute(Uint16Array.from(this.c, (v) => Math.min(65535, v * 65535)), 3, true)); g.setAttribute("mat", new T.BufferAttribute(Uint8Array.from(this.m), 1)); return g; }
}

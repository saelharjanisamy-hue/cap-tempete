// Rendu final : halo autour des zones lumineuses, contraste, bords assombris. Sans prise en charge, on dessine directement.
import * as T from "./lib/three.module.js";
import { temps } from "./materiau.js";
const VS = "varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}";
export function makeRendu(renderer) {
  const ok = renderer.extensions.has("EXT_color_buffer_float") || renderer.extensions.has("EXT_color_buffer_half_float");
  const cible = (msaa) => new T.WebGLRenderTarget(4, 4, { type: T.HalfFloatType, samples: msaa, depthBuffer: msaa > 0 });
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2)), scene = new T.Scene(), cam = new T.OrthographicCamera(-1, 1, 1, -1, 0, 1); quad.frustumCulled = false; scene.add(quad);
  const mat = (frag, u) => new T.ShaderMaterial({ vertexShader: VS, fragmentShader: "varying vec2 u;uniform sampler2D a;" + frag, uniforms: { a: { value: null }, ...u }, depthTest: false, depthWrite: false });
  const clair = mat("uniform vec2 px;void main(){vec3 c=vec3(0.);for(int i=0;i<4;i++){vec2 o=vec2(i<2?-1.:1.,(i==0||i==2)?-1.:1.);c+=min(texture2D(a,u+o*px).rgb,vec3(6.));}c*=.25;float l=max(c.r,max(c.g,c.b));gl_FragColor=vec4(c*smoothstep(1.1,2.4,l),1.);}", { px: { value: new T.Vector2() } });
  const flou = mat("uniform vec2 px;void main(){vec3 c=texture2D(a,u).rgb*.227;c+=(texture2D(a,u+px*1.385).rgb+texture2D(a,u-px*1.385).rgb)*.316;c+=(texture2D(a,u+px*3.231).rgb+texture2D(a,u-px*3.231).rgb)*.0703;gl_FragColor=vec4(c,1.);}", { px: { value: new T.Vector2() } });
  // Image finale : halo mesuré, netteté, couleurs un peu désaturées, ombres froides et lumières chaudes, grain léger, bords assombris.
  const fin = mat("uniform sampler2D b,c;uniform float mal,net,temps;uniform vec2 px;float h1(vec2 p){p=fract(p*vec2(443.897,441.423));p+=dot(p,p.yx+19.19);return fract((p.x+p.y)*p.x);}void main(){vec3 k=texture2D(a,u).rgb;if(net>0.){vec3 v=texture2D(a,u+vec2(px.x,0.)).rgb+texture2D(a,u-vec2(px.x,0.)).rgb+texture2D(a,u+vec2(0.,px.y)).rgb+texture2D(a,u-vec2(0.,px.y)).rgb;k=max(k+(k-v*.25)*net,0.);}k+=texture2D(b,u).rgb*.2+texture2D(c,u).rgb*.24;float g=dot(k,vec3(.2126,.7152,.0722));k=mix(vec3(g),k,.94-mal*.7);k*=mix(vec3(.95,1.,1.07),vec3(1.05,1.,.94),smoothstep(.02,.9,g));k=mix(k,k*k*(3.-2.*min(k,1.)),.22*step(max(k.r,max(k.g,k.b)),1.));vec2 q=u*2.-1.;k*=1.-.26*smoothstep(.5,1.9,dot(q,q));k*=1.+(h1(u*913.+fract(temps*7.13))-.5)*.055;gl_FragColor=vec4(k,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}", { b: { value: null }, c: { value: null }, mal: { value: 0 }, net: { value: 0 }, temps, px: { value: new T.Vector2() } });
  let S = null, B = null, W = 4, H = 4, msaa = -1;
  const passe = (m, vers) => { quad.material = m; renderer.setRenderTarget(vers); renderer.render(scene, cam); };
  const tailles = () => { S.setSize(W, H); B.forEach((t, i) => { const k = i < 2 ? 4 : 10; t.setSize(Math.max(2, W / k | 0), Math.max(2, H / k | 0)); }); };
  return {
    actif: false, ok, mal: fin.uniforms.mal,
    regle(n) { this.actif = ok && n > 0; fin.uniforms.net.value = n > 1 ? .32 : 0; const m = n > 1 ? 4 : 2; if (this.actif && m !== msaa) { S?.dispose(); S = cible(m); B ||= [0, 0, 0, 0].map(() => cible(0)); msaa = m; tailles(); } },
    size(w, h) { W = w; H = h; if (S) tailles(); },
    dessine(sc, c) {
      if (!this.actif) { renderer.setRenderTarget(null); renderer.render(sc, c); return; }
      renderer.setRenderTarget(S); renderer.render(sc, c); const ombres = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false;
      clair.uniforms.a.value = S.texture; clair.uniforms.px.value.set(1.5 / W, 1.5 / H); passe(clair, B[0]);
      const fl = (de, x, y, vers) => { flou.uniforms.a.value = de.texture; flou.uniforms.px.value.set(x, y); passe(flou, vers); };
      fl(B[0], 1 / B[0].width, 0, B[1]); fl(B[1], 0, 1 / B[0].height, B[0]); fl(B[0], 1 / B[2].width, 0, B[2]); fl(B[2], 0, 1 / B[2].height, B[3]); fl(B[3], 2 / B[2].width, 0, B[2]); fl(B[2], 0, 2 / B[2].height, B[3]);
      fin.uniforms.px.value.set(1 / W, 1 / H); fin.uniforms.a.value = S.texture; fin.uniforms.b.value = B[0].texture; fin.uniforms.c.value = B[3].texture; passe(fin, null); renderer.shadowMap.autoUpdate = ombres;
    },
  };
}

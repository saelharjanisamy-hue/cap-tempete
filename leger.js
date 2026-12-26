// Mode téléphone : même monde, éclairage bien moins cher à calculer. Actif sur écran tactile, sauf image « Haute ». ?tel=1 ou ?tel=0 pour l'imposer.
import * as T from "./lib/three.module.js";
export const TEL = (() => { try {
  const q = new URLSearchParams(location.search).get("tel"); if (q) return q === "1";
  let o = {}; try { o = JSON.parse(localStorage.getItem("cap-options")) || {}; } catch { /* réglages par défaut */ }
  return matchMedia("(pointer: coarse)").matches && o.image !== "Haute";
} catch { return false; } })();
if (TEL) {
  // Remplace l'éclairage physique complet : une lumière diffuse, un reflet simple, une lumière d'ambiance.
  T.ShaderChunk.lights_physical_pars_fragment += `
void RE_Direct_Tel(const in IncidentLight directLight,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
  float nl=saturate(dot(geometryNormal,directLight.direction));vec3 e=nl*directLight.color;reflectedLight.directDiffuse+=e*RECIPROCAL_PI*material.diffuseContribution;
  float a=mix(70.,4.,material.roughness),nh=saturate(dot(geometryNormal,normalize(directLight.direction+geometryViewDir)));reflectedLight.directSpecular+=e*material.specularColorBlended*(pow(nh,a)*(a+8.)*.04*(1.-.6*material.roughness));}
void RE_IndirectDiffuse_Tel(const in vec3 irradiance,const in vec3 geometryPosition,const in vec3 geometryNormal,const in vec3 geometryViewDir,const in vec3 geometryClearcoatNormal,const in PhysicalMaterial material,inout ReflectedLight reflectedLight){
  reflectedLight.indirectDiffuse+=irradiance*RECIPROCAL_PI*(1.45*material.diffuseContribution+1.1*material.metalness*material.specularColorBlended);}
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
#define RE_Direct RE_Direct_Tel
#define RE_IndirectDiffuse RE_IndirectDiffuse_Tel
`;
}

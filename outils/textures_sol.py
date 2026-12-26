# Ajoute des couches de sol (Poly Haven, CC0) aux deux images de matières du jeu.
#   python3 outils/textures_sol.py <dossier des jpg 1k : nom_diff.jpg, nom_nor.jpg, nom_rough.jpg> <tex-couleur d'origine> <tex-relief d'origine> nom1 nom2 ...
# tex-couleur : détail de couleur autour de 1, rangé en racine(valeur / moyenne / 2) ; tex-relief : normale (R, V), rugosité (B).
import sys, numpy as np
from PIL import Image
src, col0, rel0, noms = sys.argv[1], sys.argv[2], sys.argv[3], sys.argv[4:]
C, R = Image.open(col0).convert("RGB"), Image.open(rel0).convert("RGB"); S = C.size[0]
cs, rs, moy = [np.asarray(C)], [np.asarray(R)], []
for n in noms:
    d = np.asarray(Image.open(f"{src}/{n}_diff.jpg").convert("RGB").resize((S, S), Image.LANCZOS)).astype(np.float32) / 255
    lin = np.where(d <= .04045, d / 12.92, ((d + .055) / 1.055) ** 2.4); m = lin.reshape(-1, 3).mean(0); moy.append([round(float(x), 4) for x in m])
    cs.append((np.sqrt(np.clip(lin / m / 2, 0, 1)) * 255).astype(np.uint8))
    nor = np.asarray(Image.open(f"{src}/{n}_nor.jpg").convert("RGB").resize((S, S), Image.LANCZOS)); ro = np.asarray(Image.open(f"{src}/{n}_rough.jpg").convert("L").resize((S, S), Image.LANCZOS))
    rs.append(np.dstack([nor[..., 0], nor[..., 1], ro]))
Image.fromarray(np.vstack(cs)).save("tex-couleur.jpg", quality=86); Image.fromarray(np.vstack(rs)).save("tex-relief.jpg", quality=86)
print("moyennes à ajouter à TEXMOY :", moy)

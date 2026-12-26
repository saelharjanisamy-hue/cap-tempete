#!/usr/bin/env python3
"""Prépare les sons du jeu : audio/src/*.mp3 (originaux générés une fois avec ElevenLabs) -> audio/*.mp3 (légers, normalisés).
À relancer seulement si un original change. Aucune clé, aucun appel réseau."""
import subprocess, sys, os, glob, numpy as np
ICI = os.path.dirname(os.path.dirname(os.path.abspath(__file__))); SRC = os.path.join(ICI, "audio", "src"); OUT = os.path.join(ICI, "audio"); SR = 44100
def lire(f, ch):
    r = subprocess.run(["ffmpeg", "-v", "error", "-i", f, "-ac", str(ch), "-ar", str(SR), "-f", "f32le", "-"], capture_output=True, check=True)
    return np.frombuffer(r.stdout, dtype=np.float32).reshape(-1, ch).copy()
def ecrire(nom, a, debit):
    ch = a.shape[1]
    subprocess.run(["ffmpeg", "-v", "error", "-y", "-f", "f32le", "-ar", str(SR), "-ac", str(ch), "-i", "-", "-c:a", "libmp3lame", "-b:a", debit, os.path.join(OUT, nom + ".mp3")], input=a.astype(np.float32).tobytes(), check=True)
def norme(a, cible): p = np.abs(a).max(); return a * (cible / p) if p > 1e-4 else a
def rogne(a, seuil=.012, avant=.004, apres=.05):
    e = np.abs(a).max(axis=1); i = np.nonzero(e > seuil * e.max())[0]
    if not len(i): return a
    d = max(0, i[0] - int(avant * SR)); f = min(len(a), i[-1] + int(apres * SR)); a = a[d:f].copy()
    n = min(len(a), int(.004 * SR)); a[:n] *= np.linspace(0, 1, n)[:, None]; n = min(len(a), int(.03 * SR)); a[-n:] *= np.linspace(1, 0, n)[:, None]; return a
def pas(a):
    e = np.abs(a[:, 0]); w = int(.02 * SR); env = np.convolve(e, np.ones(w) / w, "same"); on = env > .1 * env.max(); L = []; i = 0
    while i < len(on):
        if on[i]:
            j = i
            while j < len(on) and (on[j] or on[j:j + int(.09 * SR)].any()): j += 1
            if j - i > .04 * SR: L.append((max(0, i - int(.008 * SR)), min(len(a), j + int(.07 * SR))))
            i = j
        else: i += 1
    return L
liste = []
for f in sorted(glob.glob(os.path.join(SRC, "*.mp3"))):
    nom = os.path.basename(f)[:-4]
    if nom.startswith("musique_"): ecrire(nom, norme(lire(f, 2), .8), "112k"); liste.append(nom)
    elif nom.startswith("amb_") or nom in ("parachute",): ecrire(nom, norme(lire(f, 2), .7), "80k"); liste.append(nom)
    elif nom == "respiration": ecrire(nom, norme(lire(f, 1), .7), "56k"); liste.append(nom)
    elif nom.startswith("pas_"):
        a = lire(f, 1); S = pas(a)[:5]
        for k, (d, e) in enumerate(S): ecrire(f"{nom}_{k + 1}", norme(rogne(a[d:e], .03, .003, .03), .8), "64k"); liste.append(f"{nom}_{k + 1}")
        print(nom, len(S), "pas", [round((e - d) / SR, 2) for d, e in S])
    elif nom.startswith("voix_"): ecrire(nom, norme(rogne(lire(f, 1), .02, .02, .12), .9), "64k"); liste.append(nom)
    else: ecrire(nom, norme(rogne(lire(f, 1)), .9), "72k"); liste.append(nom)
# Les sons courts d'abord : ils sont prêts avant qu'on en ait besoin ; les musiques et ambiances suivent.
ordre = lambda n: (3 if n.startswith("musique_") and n != "musique_menu" else 2 if n.startswith("amb_") else 1 if n.startswith("voix_") else 0, n)
liste.sort(key=ordre)
open(os.path.join(OUT, "liste.js"), "w").write("// Fichier écrit par outils/audio.py : la liste des sons du dossier audio/.\nexport const LISTE = " + str(liste).replace("'", '"') + ";\n")
print(len(liste), "fichiers,", sum(os.path.getsize(os.path.join(OUT, n + ".mp3")) for n in liste) // 1024, "Ko")

# Convertit les personnages et animations Quaternius (CC0) vers modeles/humains.bin et les atlas de textures.
# Usage : python3 -I outils/humains.py <dossier Universal Base Characters[Standard]> <UAL1.glb> <UAL2.glb> <dossier modeles>
import sys, os, json, struct, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from gltf import G, qmul, qinv, qrot
from PIL import Image
UBC, U1, U2, OUT = sys.argv[1:5]
FPS = 30
SUIVIS = ["root", "pelvis", "spine_01", "spine_02", "spine_03", "neck_01", "Head"] + [a + s for s in ("_l", "_r") for a in ("clavicle", "upperarm", "lowerarm", "hand", "thigh", "calf", "foot", "ball")]
CLIPS = {U1: "Idle_Loop Idle_LookAround_Loop Idle_Talking_Loop Walk_Loop Jog_Fwd_Loop Jog_Bwd_Loop Jog_Left_Loop Jog_Right_Loop Sprint_Loop Crouch_Idle_Loop Crouch_Fwd_Loop Jump_Start Jump_Loop Jump_Land Roll Death01 Death02 Hit_Chest Hit_Head Dance_Loop Celebration Driving_Loop Swim_Fwd_Loop Swim_Idle_Loop Pistol_Idle_Loop Pistol_Reload Pistol_Shoot Sword_Attack Interact PickUp_Kneeling Drink Sitting_Idle_Loop Idle_Tired_Loop Crying".split(),
         U2: "Slide_Start Slide_Loop Slide_Exit Mining_Loop TreeChopping_Loop Bandage_Loop Consume Walk_Bwd_Loop Walk_L_Loop Walk_R_Loop Idle_FoldArms_Loop OverhandThrow Hit_Knockback Zombie_Idle_Loop Zombie_Walk_Fwd_Loop Zombie_Run_Fwd_Loop Zombie_Scratch Zombie_Bite Zombie_Spawn LiftAir_Fall_Air_Loop Yes Surprise KipUp Melee_Hook ClimbUp_1m".split()}
blob = bytearray()
def put(a):
    while len(blob) % 4: blob.append(0)
    o = len(blob); blob.extend(np.ascontiguousarray(a).tobytes()); return o
def squelette(g):
    sk = g.j["skins"][0]; J = sk["joints"]; noms = [g.nodes[i]["name"] for i in J]; par = [J.index(g.par[i]) if g.par.get(i) in J else -1 for i in J]
    loc = [g.local(i) for i in J]; return J, noms, par, loc
def monde(par, T, Q):
    # T, Q : (n, os, 3|4) locaux → positions et rotations dans le monde
    WT = np.zeros_like(T); WQ = np.zeros_like(Q)
    for b, p in enumerate(par):
        if p < 0: WT[:, b] = T[:, b]; WQ[:, b] = Q[:, b]
        else: WT[:, b] = WT[:, p] + qrot(WQ[:, p], T[:, b]); WQ[:, b] = qmul(WQ[:, p], Q[:, b])
    return WT, WQ
def repos(par, loc):
    T = np.array([[l[0] for l in loc]]); Q = np.array([[l[1] for l in loc]]); wt, wq = monde(par, T, Q); return wt[0], wq[0]
H = {"suivis": SUIVIS, "fps": FPS, "corps": {}, "cheveux": {}, "clips": {}}
NOMS = None
# --- corps ---
def maillage(g, m, uvf, part):
    p = m["primitives"][0]; a = p["attributes"]; P = g.acc(a["POSITION"]).astype(np.float32); N = g.acc(a["NORMAL"]); U = uvf(g.acc(a["TEXCOORD_0"]).astype(np.float64))
    Jn = g.acc(a["JOINTS_0"]).astype(np.uint8); W = g.acc(a["WEIGHTS_0"]).astype(np.float64); W = W / W.sum(1, keepdims=True); W8 = np.round(W * 255).astype(np.int32); W8[np.arange(len(W8)), W8.argmax(1)] += 255 - W8.sum(1)
    return dict(P=P, N=np.round(np.clip(N, -1, 1) * 127).astype(np.int8), U=np.round(np.clip(U, 0, 1) * 65535).astype(np.uint16), J=Jn, W=W8.astype(np.uint8), I=g.acc(p["indices"]).astype(np.uint32).ravel(), part=part)
def ecrit(ms):
    parts = []; v0 = 0; i0 = 0; I = []
    for m in ms: parts.append({"part": m["part"], "v": v0, "nv": len(m["P"]), "i": i0, "ni": len(m["I"])}); I.append(m["I"] + v0); v0 += len(m["P"]); i0 += len(m["I"])
    cat = lambda k: np.concatenate([m[k] for m in ms]); N4 = np.zeros((v0, 4), np.int8); N4[:, :3] = cat("N")
    return {"nv": v0, "ni": i0, "parts": parts, "P": put(cat("P")), "N": put(N4), "U": put(cat("U")), "J": put(cat("J")), "W": put(cat("W")), "I": put(np.concatenate(I).astype(np.uint16 if v0 < 65536 else np.uint32))}
uvCorps = lambda u: u * [.5, 1]
uvChev = [lambda u: u * [.25, .5] + [.5, 0], lambda u: u * [.25, .5] + [.75, 0]]
uvOeil = lambda u: np.clip(u, 0, 1) * [.125, .25] + [.5, .5]
def classe(g, m):
    n = g.j["materials"][m["primitives"][0]["material"]]["name"]
    return (uvOeil, "oeil") if "Eye" in n else (uvChev[0], "poil") if n.endswith("Hair_1") else (uvChev[1], "poil") if n.endswith("Hair_2") else (uvCorps, "corps")
TEX = os.path.join(UBC, "Base Characters", "Textures")
def atlas(base, normale, sortie):
    for suf, fond, f in (("", (128, 110, 100), [base, "T_Hair_1_BaseColor.png", "T_Hair_2_BaseColor.png", "T_Eye_Brown.png"]), ("_n", (128, 128, 255), [normale, "T_Hair_1_Normal.png", "T_Hair_2_Normal.png", None])):
        A = Image.new("RGB", (2048, 1024), fond)
        for k, (x, y, w) in enumerate([(0, 0, 1024), (1024, 0, 512), (1536, 0, 512), (1024, 512, 256)]):
            if f[k]: A.paste(Image.open(os.path.join(TEX, f[k])).convert("RGB").resize((w, w), Image.LANCZOS), (x, y))
        A.save(os.path.join(OUT, sortie + suf + ".jpg"), quality=88, optimize=True)
for sexe, fichier, base, nor in (("homme", "Superhero_Male_FullBody", "T_Superhero_Male_Dark.png", "T_Superhero_Male_Normal.png"), ("femme", "Superhero_Female_FullBody", "T_Superhero_Female_Dark_BaseColor.png", "T_Superhero_Female_Normal.png")):
    g = G(os.path.join(UBC, "Base Characters", "Godot - UE", fichier + ".gltf")); J, noms, par, loc = squelette(g)
    if NOMS is None: NOMS = noms; H["os"] = noms; H["par"] = par
    assert noms == NOMS and par == H["par"]
    ms = [maillage(g, m, *classe(g, m)) for m in sorted(g.j["meshes"], key=lambda m: classe(g, m)[1])]
    c = ecrit(ms); c["repos"] = put(np.array([np.concatenate(l) for l in loc], np.float32)); c["inv"] = put(g.acc(g.j["skins"][0]["inverseBindMatrices"]).astype(np.float32)); H["corps"][sexe] = c
    atlas(base, nor, sexe)
# --- cheveux, sourcils, barbe : rangés dans le repère de la tête ---
d = os.path.join(UBC, "Hairstyles", "Rigged to Head Bone", "glTF (Godot -Unreal)")
for f in sorted(os.listdir(d)):
    if not f.endswith(".gltf"): continue
    g = G(os.path.join(d, f)); J, noms, par, loc = squelette(g); wt, wq = repos(par, loc); h = noms.index("Head"); m = g.j["meshes"][0]; x = maillage(g, m, *classe(g, m))
    x["P"] = qrot(qinv(wq[h]), x["P"].astype(np.float64) - wt[h]).astype(np.float32); n = qrot(qinv(wq[h]), x["N"].astype(np.float64) / 127); x["N"] = np.round(n * 127).astype(np.int8)
    x["J"][:] = 0; x["J"][:, 0] = NOMS.index("Head"); x["W"][:] = 0; x["W"][:, 0] = 255
    H["cheveux"][f[:-5]] = ecrit([x])
# --- animations : écart de rotation dans le monde par rapport à la pose de repos, indépendant du squelette ---
def anim(g, a, J, par, loc):
    n = max(2, int(round(max(g.j["accessors"][s["input"]]["max"][0] for s in a["samplers"]) * FPS)) + 1); t = np.arange(n) / FPS
    T = np.repeat(np.array([[l[0] for l in loc]]), n, 0); Q = np.repeat(np.array([[l[1] for l in loc]]), n, 0)
    for c in a["channels"]:
        nd = c["target"]["node"]; p = c["target"]["path"]
        if nd not in J or p == "scale": continue
        s = a["samplers"][c["sampler"]]; ti = g.acc(s["input"]).ravel().astype(float); v = g.acc(s["output"]).astype(float); b = J.index(nd)
        i = np.clip(np.searchsorted(ti, t, "right") - 1, 0, len(ti) - 2) if len(ti) > 1 else np.zeros(n, int); k = np.clip((t - ti[i]) / np.maximum(ti[np.minimum(i + 1, len(ti) - 1)] - ti[i], 1e-9), 0, 1)[:, None] if len(ti) > 1 else np.zeros((n, 1))
        v0 = v[i]; v1 = v[np.minimum(i + 1, len(ti) - 1)]
        if p == "rotation":
            v1 = np.where((v0 * v1).sum(1, keepdims=True) < 0, -v1, v1); q = v0 + (v1 - v0) * k; Q[:, b] = q / np.linalg.norm(q, axis=1, keepdims=True)
        else: T[:, b] = v0 + (v1 - v0) * k
    return n, monde(par, T, Q)
for f, liste in CLIPS.items():
    g = G(f); J, noms, par, loc = squelette(g); assert noms == NOMS; rt, rq = repos(par, loc); ix = [noms.index(b) for b in SUIVIS]; pel = noms.index("pelvis"); H["bassin"] = float(rt[pel][1])
    A = {a["name"]: a for a in g.j["animations"]}
    for nom in liste:
        n, (wt, wq) = anim(g, A[nom], J, par, loc); D = qmul(wq[:, ix], qinv(rq[ix])[None])
        for b in range(len(ix)):  # continuité du signe
            for k in range(1, n):
                if (D[k, b] * D[k - 1, b]).sum() < 0: D[k, b] = -D[k, b]
        f = wt[:, noms.index("ball_l")]; c = f[:-1, 1] < f[:, 1].min() + .025; dv = (f[1:] - f[:-1]) * FPS; v = -np.median(dv[c][:, [0, 2]], 0) if c.sum() > 1 else np.zeros(2); v = np.where(np.abs(v) > .25, v, 0)
        y = wt[:-1, noms.index("foot_l"), 1]; ph = float(np.angle((y * np.exp(-2j * np.pi * np.arange(n - 1) / (n - 1))).sum()) / (2 * np.pi)) % 1
        H["clips"][nom] = {"n": n, "q": put(np.round(D * 32767).astype(np.int16)), "p": put((wt[:, pel] - rt[pel]).astype(np.float32)), "v": [round(float(v[0]), 3), round(float(v[1]), 3)], "ph": round(ph, 3)}
h = json.dumps(H, separators=(",", ":")).encode(); h += b" " * (-len(h) % 4)
open(os.path.join(OUT, "humains.bin"), "wb").write(struct.pack("<I", len(h)) + h + bytes(blob))
print("os", len(NOMS), "clips", len(H["clips"]), "octets", 4 + len(h) + len(blob))
for k, c in H["clips"].items(): print(f"  {k:26s} {c['n']/FPS:5.2f}s v={c['v']} ph={c['ph']}")
for k, c in {**H["corps"], **H["cheveux"]}.items(): print(" ", k, c["nv"], c["ni"] // 3, [p["part"] for p in c["parts"]])

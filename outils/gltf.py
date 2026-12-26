# Lecture minimale de fichiers glTF / GLB (numpy seul).
import json, struct, os, numpy as np
CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
NC = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4, "MAT4": 16}
class G:
    def __init__(s, path):
        b = open(path, "rb").read()
        if b[:4] == b"glTF":
            n = struct.unpack("<I", b[12:16])[0]; s.j = json.loads(b[20:20 + n]); s.bufs = [b[28 + n:]]
        else:
            s.j = json.loads(b); d = os.path.dirname(path); s.bufs = [open(os.path.join(d, x["uri"]), "rb").read() for x in s.j["buffers"]]
        s.nodes = s.j["nodes"]; s.par = {}
        for i, n in enumerate(s.nodes):
            for c in n.get("children", []): s.par[c] = i
    def acc(s, i):
        a = s.j["accessors"][i]; v = s.j["bufferViews"][a["bufferView"]]; t = CT[a["componentType"]]; n = NC[a["type"]]
        o = v.get("byteOffset", 0) + a.get("byteOffset", 0); st = v.get("byteStride", 0); sz = np.dtype(t).itemsize * n
        buf = s.bufs[v["buffer"]]
        if st and st != sz: r = np.stack([np.frombuffer(buf, t, n, o + k * st) for k in range(a["count"])])
        else: r = np.frombuffer(buf, t, a["count"] * n, o).reshape(a["count"], n)
        if a.get("normalized"): r = r.astype(np.float32) / np.iinfo(t).max
        return r
    def local(s, i):
        n = s.nodes[i]; return (np.array(n.get("translation", [0, 0, 0]), float), np.array(n.get("rotation", [0, 0, 0, 1]), float), np.array(n.get("scale", [1, 1, 1]), float))
def qmul(a, b):
    ax, ay, az, aw = a[..., 0], a[..., 1], a[..., 2], a[..., 3]; bx, by, bz, bw = b[..., 0], b[..., 1], b[..., 2], b[..., 3]
    return np.stack([aw * bx + ax * bw + ay * bz - az * by, aw * by - ax * bz + ay * bw + az * bx, aw * bz + ax * by - ay * bx + az * bw, aw * bw - ax * bx - ay * by - az * bz], -1)
def qinv(a): return a * np.array([-1, -1, -1, 1.0])
def qrot(q, v):
    u = q[..., :3]; w = q[..., 3:4]; t = 2 * np.cross(u, v); return v + w * t + np.cross(u, t)

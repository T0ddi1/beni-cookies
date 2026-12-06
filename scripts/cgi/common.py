"""Utilitários do pipeline CGI: ruído procedural, SDF, malhas (marching cubes) e PLY.

Unidades: raio do cookie = 1. Eixos locais do cookie: x à direita, y para cima, z para a câmera
(a face de cima do cookie aponta para +z). A gravidade age em -y.
"""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np
from scipy import ndimage
from skimage import measure

ROOT = Path(__file__).resolve().parent
CACHE = ROOT / "cache"
PROJECT = ROOT.parent.parent
PUBLIC = PROJECT / "public"


# ----------------------------------------------------------------------------- ruído
class Lattice:
    """Ruído de valor suave (spline cúbica sobre uma grade aleatória periódica)."""

    def __init__(self, seed: int, n: int = 48, dims: int = 3):
        rng = np.random.default_rng(seed)
        shape = (n,) * dims
        raw = rng.standard_normal(shape).astype(np.float32)
        # normaliza para ~[-1, 1]
        raw /= 2.2
        self.n = n
        self.dims = dims
        self.cubic = ndimage.spline_filter(raw, order=3, mode="grid-wrap").astype(np.float32)
        self.raw = raw
        self.offset = rng.random(dims).astype(np.float32) * n

    def __call__(self, pts: np.ndarray, freq: float, order: int = 3) -> np.ndarray:
        """pts: (..., dims) em unidades do mundo. Retorna (...)."""
        shp = pts.shape[:-1]
        c = pts.reshape(-1, self.dims).T.astype(np.float32) * freq
        c += self.offset[:, None]
        src = self.cubic if order == 3 else self.raw
        v = ndimage.map_coordinates(src, c, order=order, mode="grid-wrap", prefilter=False)
        return v.reshape(shp)


def fbm(lat: Lattice, pts: np.ndarray, freq: float, octaves: int = 4, gain: float = 0.5, lac: float = 2.03, order: int = 3) -> np.ndarray:
    out = np.zeros(pts.shape[:-1], np.float32)
    amp, f, norm = 1.0, freq, 0.0
    for o in range(octaves):
        # desloca cada oitava para descorrelacionar
        out += amp * lat(pts + np.float32(17.31 * o), f, order)
        norm += amp
        amp *= gain
        f *= lac
    return out / norm


def ridged(lat: Lattice, pts: np.ndarray, freq: float, octaves: int = 3) -> np.ndarray:
    return 1.0 - np.abs(fbm(lat, pts, freq, octaves))


# ----------------------------------------------------------------------------- SDF
def smax(a, b, k):
    h = np.clip(0.5 - 0.5 * (b - a) / k, 0.0, 1.0)
    return a * h + b * (1 - h) + k * h * (1 - h)


def smin(a, b, k):
    h = np.clip(0.5 + 0.5 * (b - a) / k, 0.0, 1.0)
    return b * (1 - h) + a * h - k * h * (1 - h)


def smoothstep(e0, e1, x):
    t = np.clip((np.asarray(x, dtype=np.float32) - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def lerp(a, b, t):
    return a + (b - a) * t


class Grid:
    """Grade regular para avaliar SDFs."""

    def __init__(self, lo, hi, h: float):
        self.lo = np.asarray(lo, np.float32)
        self.h = float(h)
        self.n = np.maximum(np.ceil((np.asarray(hi) - self.lo) / h).astype(int) + 1, 2)
        self.axes = [self.lo[i] + np.arange(self.n[i], dtype=np.float32) * h for i in range(3)]

    def index_box(self, bmin, bmax):
        i0 = np.clip(np.floor((np.asarray(bmin) - self.lo) / self.h).astype(int), 0, self.n - 1)
        i1 = np.clip(np.ceil((np.asarray(bmax) - self.lo) / self.h).astype(int) + 1, 0, self.n)
        return i0, i1

    def sub_points(self, i0, i1):
        X, Y, Z = np.meshgrid(self.axes[0][i0[0]:i1[0]], self.axes[1][i0[1]:i1[1]], self.axes[2][i0[2]:i1[2]], indexing="ij")
        return X, Y, Z


def mesh_from_sdf(vol: np.ndarray, grid: Grid, step: int = 1):
    """Marching cubes (nível 0, interior negativo). Retorna verts, faces, normais (para fora)."""
    if vol.min() >= 0 or vol.max() <= 0:
        return None
    v, f, n, _ = measure.marching_cubes(vol, 0.0, spacing=(grid.h,) * 3, step_size=step, allow_degenerate=False)
    v = v.astype(np.float32) + grid.lo
    # normais do gradiente apontam para valores maiores = para fora
    n = -n.astype(np.float32)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    f = f.astype(np.int32)
    # garante que a orientação dos triângulos concorde com as normais
    tri = v[f]
    gn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
    if np.sum(np.einsum("ij,ij->i", gn, n[f].mean(axis=1))) < 0:
        f = f[:, ::-1].copy()
    return v, f, n


def smooth_normals(v: np.ndarray, f: np.ndarray) -> np.ndarray:
    fn = np.cross(v[f[:, 1]] - v[f[:, 0]], v[f[:, 2]] - v[f[:, 0]])
    n = np.zeros_like(v)
    for k in range(3):
        np.add.at(n, f[:, k], fn)
    n /= np.linalg.norm(n, axis=1, keepdims=True) + 1e-12
    return n.astype(np.float32)


def adjacency(f: np.ndarray, nv: int):
    from scipy import sparse
    i = np.concatenate([f[:, 0], f[:, 1], f[:, 2], f[:, 1], f[:, 2], f[:, 0]])
    j = np.concatenate([f[:, 1], f[:, 2], f[:, 0], f[:, 0], f[:, 1], f[:, 2]])
    A = sparse.csr_matrix((np.ones(len(i), np.float32), (i, j)), shape=(nv, nv))
    A.data[:] = 1.0
    deg = np.asarray(A.sum(1)).ravel() + 1e-6
    return sparse.diags(1.0 / deg) @ A


def laplacian_smooth(v: np.ndarray, f: np.ndarray, iters: int = 2, lam: float = 0.5, A=None) -> np.ndarray:
    """Suavização de Laplace (remove o serrilhado do marching cubes)."""
    A = adjacency(f, len(v)) if A is None else A
    out = v.astype(np.float32).copy()
    for _ in range(iters):
        out = out + lam * (A @ out - out)
    return out


# ----------------------------------------------------------------------------- PLY
def write_ply(path: Path, v: np.ndarray, f: np.ndarray, n: np.ndarray | None = None, rgb: np.ndarray | None = None, uv: np.ndarray | None = None):
    path.parent.mkdir(parents=True, exist_ok=True)
    fields = [("x", "<f4"), ("y", "<f4"), ("z", "<f4")]
    if n is not None:
        fields += [("nx", "<f4"), ("ny", "<f4"), ("nz", "<f4")]
    if rgb is not None:
        fields += [("r", "<f4"), ("g", "<f4"), ("b", "<f4")]
    if uv is not None:
        fields += [("u", "<f4"), ("v", "<f4")]
    vert = np.empty(len(v), dtype=fields)
    vert["x"], vert["y"], vert["z"] = v[:, 0], v[:, 1], v[:, 2]
    if n is not None:
        vert["nx"], vert["ny"], vert["nz"] = n[:, 0], n[:, 1], n[:, 2]
    if rgb is not None:
        vert["r"], vert["g"], vert["b"] = rgb[:, 0], rgb[:, 1], rgb[:, 2]
    if uv is not None:
        vert["u"], vert["v"] = uv[:, 0], uv[:, 1]
    face = np.empty(len(f), dtype=[("c", "u1"), ("i", "<i4", 3)])
    face["c"] = 3
    face["i"] = f
    header = ["ply", "format binary_little_endian 1.0", f"element vertex {len(v)}"]
    header += [f"property float {name}" for name, _ in fields]
    header += [f"element face {len(f)}", "property list uchar int vertex_indices", "end_header"]
    with open(path, "wb") as fh:
        fh.write(("\n".join(header) + "\n").encode("ascii"))
        fh.write(vert.tobytes())
        fh.write(face.tobytes())


def read_ply(path: Path):
    with open(path, "rb") as fh:
        props, nv, nf = [], 0, 0
        while True:
            line = fh.readline().decode("ascii").strip()
            if line.startswith("element vertex"):
                nv = int(line.split()[-1])
            elif line.startswith("element face"):
                nf = int(line.split()[-1])
            elif line.startswith("property float"):
                props.append(line.split()[-1])
            elif line == "end_header":
                break
        vert = np.frombuffer(fh.read(nv * 4 * len(props)), dtype=[(p, "<f4") for p in props])
        face = np.frombuffer(fh.read(nf * 13), dtype=[("c", "u1"), ("i", "<i4", 3)])
    v = np.stack([vert["x"], vert["y"], vert["z"]], 1)
    n = np.stack([vert["nx"], vert["ny"], vert["nz"]], 1) if "nx" in props else None
    rgb = np.stack([vert["r"], vert["g"], vert["b"]], 1) if "r" in props else None
    return v, face["i"].copy(), n, rgb


# ----------------------------------------------------------------------------- transformações
def rot_x(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]], np.float64)


def rot_y(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]], np.float64)


def rot_z(a):
    c, s = math.cos(a), math.sin(a)
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]], np.float64)


def affine(R: np.ndarray, t) -> np.ndarray:
    M = np.eye(4)
    M[:3, :3] = R
    M[:3, 3] = t
    return M


def srgb_to_lin(c):
    c = np.asarray(c, np.float32) / 255.0
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4).astype(np.float32)


def ease_in_out(t):
    t = np.clip(t, 0.0, 1.0)
    return t * t * (3 - 2 * t)


def ease_out(t, k=3.0):
    t = np.clip(t, 0.0, 1.0)
    return 1 - (1 - t) ** k


def ease_in(t, k=2.0):
    t = np.clip(t, 0.0, 1.0)
    return t**k


def seg(t, a, b):
    """Progresso normalizado de t no intervalo [a, b]."""
    return float(np.clip((t - a) / (b - a), 0.0, 1.0))

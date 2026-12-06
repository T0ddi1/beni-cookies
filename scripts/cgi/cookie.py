"""Modelo procedural do cookie Beni (estilo New York): massa alta e craquelada, pedaços de
chocolate amolecidos no forno, núcleo de Ninho + Nutella e a superfície de ruptura das metades.

Ruptura: as metades são a partição de UM volume por um campo 3D g(x, y, z) (g < 0 = esquerda).
  • as duas superfícies de ruptura são exatamente complementares (mesmo nível zero);
  • o ruído 3D cria saliências, reentrâncias e grumos (massa rasgada, não serrada);
  • a ruptura contorna os pedaços de chocolate (ficam inteiros num lado, soquete no outro);
  • as normais da crosta vêm do volume inteiro, então, com as metades encostadas, não há emenda.

Gera em cache/:
  dough_whole_crust.ply, chunks_whole_{gloss,satin}.ply      cookie inteiro
  dough_{L,R}_crust.ply, dough_{L,R}_crumb.ply              metades (crosta com UV, miolo com cor por vértice)
  chunks_{L,R}_{gloss,satin}.ply                            pedaços de chocolate de cada metade
  crumb_NN.ply                                              protótipos de migalhas
  crust_albedo.png, crust_rough.png, crust_bump.png, crumb_bump.png
"""
from __future__ import annotations

import math
import sys
import time

import numpy as np
from scipy import ndimage

from common import (
    CACHE, Grid, Lattice, fbm, lerp, mesh_from_sdf, ridged, smax, smin, smooth_normals, smoothstep, srgb_to_lin, write_ply,
)

SEED = 7
H_FINAL = 0.0042  # tamanho do voxel (unidades do raio)

# paleta (linear)
C = {
    "pale": srgb_to_lin([240, 210, 156]),
    "gold": srgb_to_lin([222, 166, 92]),
    "caramel": srgb_to_lin([196, 124, 54]),
    "brown": srgb_to_lin([156, 88, 38]),
    "dark": srgb_to_lin([112, 60, 26]),
    "crumb": srgb_to_lin([210, 156, 90]),
    "crumb_light": srgb_to_lin([226, 180, 116]),
    "crumb_moist": srgb_to_lin([182, 122, 62]),
    "stain": srgb_to_lin([132, 78, 42]),
    "choc": srgb_to_lin([50, 27, 15]),
    "choc_hi": srgb_to_lin([72, 40, 23]),
    "bloom": srgb_to_lin([98, 70, 52]),
}


class CookieModel:
    def __init__(self, seed: int = SEED):
        self.rng = np.random.default_rng(seed)
        self.n2a = Lattice(seed + 1, 64, 2)
        self.n2b = Lattice(seed + 2, 64, 2)
        self.n2c = Lattice(seed + 3, 64, 2)
        self.n3a = Lattice(seed + 4, 40, 3)
        self.n3b = Lattice(seed + 5, 40, 3)
        self.n3c = Lattice(seed + 6, 40, 3)
        self.n3p = Lattice(seed + 21, 96, 3)
        self.n3q = Lattice(seed + 22, 96, 3)
        rng = self.rng
        ks = np.arange(2, 16)
        self.out_amp = (0.045 / ks**0.8) * (0.6 + 0.8 * rng.random(len(ks)))
        self.out_ph = rng.random(len(ks)) * 2 * math.pi
        self.out_k = ks
        pts = []
        while len(pts) < 38:
            q = rng.uniform(-1.05, 1.05, 2)
            if np.hypot(*q) < 1.05 and (not pts or np.min(np.hypot(*(np.array(pts) - q).T)) > 0.22):
                pts.append(q)
        self.plates = np.array(pts, np.float32)
        self.plate_h = rng.uniform(-1, 1, len(pts)).astype(np.float32)
        self._make_chunks()
        self._make_cavities()

    # ------------------------------------------------------------------ forma
    def outline(self, th):
        r = np.ones_like(th, dtype=np.float32)
        for a, k, p in zip(self.out_amp, self.out_k, self.out_ph):
            r += np.float32(a) * np.cos(k * th + p).astype(np.float32)
        return r

    def _plates(self, q):
        f1 = np.full(q.shape[:-1], 1e9, np.float32)
        f2 = np.full(q.shape[:-1], 1e9, np.float32)
        i1 = np.zeros(q.shape[:-1], np.int32)
        i2 = np.zeros(q.shape[:-1], np.int32)
        for k, sd in enumerate(self.plates):
            d = np.hypot(q[..., 0] - sd[0], q[..., 1] - sd[1])
            c1 = d < f1
            c2 = (~c1) & (d < f2)
            f2 = np.where(c1, f1, np.where(c2, d, f2))
            i2 = np.where(c1, i1, np.where(c2, k, i2))
            f1 = np.where(c1, d, f1)
            i1 = np.where(c1, k, i1)
        a, b = np.minimum(i1, i2), np.maximum(i1, i2)
        hsh = np.modf(np.abs(np.sin(a * 12.9898 + b * 78.233)) * 43758.5453)[0]
        return (f2 - f1) * 0.5, i1, hsh.astype(np.float32)

    def surface_terms(self, x, y, with_men: bool = True):
        """Altura do topo e campos auxiliares (para cor) em pontos 2D arbitrários."""
        x = np.asarray(x, np.float32)
        y = np.asarray(y, np.float32)
        p = np.stack([x, y], -1)
        warp = 0.09 * np.stack([fbm(self.n2c, p, 1.3, 2), fbm(self.n2a, p + 7, 1.3, 2)], -1)
        q = p + warp
        th = np.arctan2(y, x)
        rho = np.hypot(x, y) / self.outline(th)
        dome = np.clip(1 - rho**2, 0, 1)
        base = np.where(rho < 1, 0.14 + 0.28 * dome**0.5, 0.14 - 0.8 * (rho - 1)).astype(np.float32)
        und = 0.02 * fbm(self.n2a, q, 1.7, 2)
        smooth = base + und
        # relevo craquelado (cristas assadas), mais forte no domo
        cr1 = ridged(self.n2b, q + 3.0, 4.2, 3)
        cr2 = ridged(self.n2c, q + 11.0, 9.5, 2)
        center = smoothstep(1.0, 0.45, rho)
        crag = (0.04 * (cr1 - 0.62) + 0.014 * (cr2 - 0.62)) * (0.45 + 0.55 * center)
        grain = 0.0035 * fbm(self.n2a, p + 5, 26.0, 2) + 0.006 * (ridged(self.n2b, q + 21.0, 15.0, 2) - 0.6)
        # fissuras de tensão: rede de placas da crosta (Voronoi deformado), bordas nítidas,
        # só parte das arestas abre; cada placa assenta numa altura um pouco diferente
        q2 = q + 0.035 * np.stack([fbm(self.n2b, p, 5.0, 2), fbm(self.n2c, p + 2, 5.0, 2)], -1)
        q2 = q2 + 0.008 * np.stack([fbm(self.n2a, p, 22.0, 1), fbm(self.n2b, p + 9, 22.0, 1)], -1)
        e, pid, hsh = self._plates(q2)
        w = 0.005 + 0.016 * np.clip(0.5 + 0.7 * fbm(self.n2b, p + 3, 6.0, 2), 0, 1) ** 1.5
        pres = smoothstep(0.1, 0.3, fbm(self.n2b, p + 40, 4.5, 2) + (hsh - 0.72)) * smoothstep(0.9, 0.62, rho)
        crack = smoothstep(w, 0.45 * w, e) * pres
        depth = (0.022 + 0.016 * (0.5 + 0.5 * fbm(self.n2c, p + 9, 3.0, 2))) * (0.85 + 0.3 * (fbm(self.n2a, p + 4, 30.0, 1) + 0.5))
        plate = 0.006 * self.plate_h[pid] * smoothstep(0.0, 0.06, e) * smoothstep(0.98, 0.75, rho)
        lip = 0.0022 * np.exp(-(((e - 1.3 * w) / (0.6 * w)) ** 2)) * pres
        men = np.zeros_like(x)
        if with_men:
            for c in self.top_chunks:
                qq = p - c["c"][:2]
                ca, sa = math.cos(c["a"]), math.sin(c["a"])
                u = (qq[..., 0] * ca + qq[..., 1] * sa) / (c["r"][0] * c["skirt"])
                v = (-qq[..., 0] * sa + qq[..., 1] * ca) / (c["r"][1] * c["skirt"])
                ed = (np.sqrt(u * u + v * v) - 1) * c["r"][0]
                men += 0.0035 * np.exp(-((ed - 0.002) / 0.009) ** 2) * (0.4 + 0.6 * np.clip(fbm(self.n2b, p * 3 + c['seed'] % 17, 4.0, 1) + 0.5, 0, 1))
        top = smooth + crag + grain + plate + lip - depth * crack + men
        return top.astype(np.float32), dict(rho=rho, crack=crack, smooth=smooth, base=base, crag=cr1, crag2=cr2)

    def top_height(self, x, y):
        return self.surface_terms(x, y)[0]

    def fracture(self, y, z):
        """Superfície nominal (suave) da ruptura x = f(y, z). A real é a partição 3D (partition)."""
        y = np.asarray(y, np.float32)
        z = np.asarray(z, np.float32)
        p1 = np.stack([y, np.full_like(y, 0.37)], -1)
        p2 = np.stack([y, z], -1)
        f = 0.035 + 0.06 * y - 0.05 * y * y
        f = f + 0.065 * fbm(self.n2a, p1 + 3.1, 1.25, 2) + 0.03 * fbm(self.n2b, p1 + 7.7, 3.6, 2)
        f = f + 0.012 * fbm(self.n2c, p2 + 5.3, 5.5, 2)
        return f.astype(np.float32)

    def partition_noise(self, x, y, z):
        p = np.stack([np.asarray(x, np.float32), np.asarray(y, np.float32), np.asarray(z, np.float32)], -1)
        n = 0.03 * fbm(self.n3p, p, 3.4, 2)
        n = n + 0.026 * (ridged(self.n3q, p + 5.0, 8.0, 2) - 0.62)
        n = n + 0.012 * fbm(self.n3q, p + 2.0, 13.0, 2)
        n = n + 0.006 * fbm(self.n3p, p + 9.0, 26.0, 2, order=1)
        n = n + 0.0026 * fbm(self.n3q, p + 3.0, 56.0, 1, order=1)
        return n.astype(np.float32)

    def partition(self, x, y, z, avoid: bool = True):
        """g(x, y, z): < 0 metade esquerda, > 0 direita."""
        x = np.asarray(x, np.float32)
        y = np.asarray(y, np.float32)
        z = np.asarray(z, np.float32)
        g = x - self.fracture(y, z) - self.partition_noise(x, y, z)
        if avoid:
            for c in self.cross_chunks:
                lo, hi = c["c"] - c["r"].max() * 2.2, c["c"] + c["r"].max() * 2.2
                sel = (x > lo[0]) & (x < hi[0]) & (y > lo[1]) & (y < hi[1]) & (z > lo[2]) & (z < hi[2])
                if not sel.any():
                    continue
                d = self.chunk_sdf(c, x[sel], y[sel], z[sel])
                g[sel] += c["side"] * 0.22 * smoothstep(0.045, -0.012, d)
        return g

    def core_sdf(self, x, y, z, detail: bool = True):
        """Cavidade do recheio (Ninho + Nutella) no meio da massa."""
        cx, cy, cz = 0.0, -0.03, 0.2
        rx, ry, rz = 0.6, 0.52, 0.105
        p = np.stack([x, y, z], -1)
        dx, dy, dz = (x - cx) / rx, (y - cy) / ry, (z - cz) / rz
        k = np.sqrt(dx * dx + dy * dy + dz * dz)
        d = (k - 1) * rz * 1.2
        d = d + 0.035 * fbm(self.n3a, p, 2.4, 3 if detail else 2, order=1 if detail else 3)
        if detail:
            d = d + 0.008 * fbm(self.n3b, p, 9.0, 2, order=1)
        return d.astype(np.float32)

    def marble(self, x, y, z):
        """> 0 = Nutella, < 0 = Ninho (redemoinho dos dois recheios)."""
        p = np.stack([x, y, z], -1)
        w = 0.25 * fbm(self.n3c, p, 1.4, 2, order=1)
        return (fbm(self.n3b, p + w[..., None], 2.2, 3, order=1) * 1.4 - 0.12 + 0.6 * (np.abs(y + 0.03) - 0.25)).astype(np.float32)

    # ------------------------------------------------------------------ chocolate e cavidades
    def _chunk(self, center, a, melted, rng, inner=False):
        b = a * rng.uniform(0.62, 1.0)
        c = a * (rng.uniform(0.3, 0.46) if melted else rng.uniform(0.45, 0.7))
        planes = []
        lobes = [(rng.uniform(-0.45, 0.45, 2), rng.uniform(0.45, 0.75)) for _ in range(int(rng.integers(2, 4)))]
        if not melted:
            for _ in range(int(rng.integers(6, 9))):
                nrm = rng.normal(size=3)
                nrm /= np.linalg.norm(nrm)
                planes.append((nrm.astype(np.float32), float(rng.uniform(0.62, 0.95))))
        return dict(c=np.array(center, np.float32), r=np.array([a, b, c], np.float32), a=rng.uniform(0, math.pi), tilt=rng.uniform(-0.3, 0.3, 2) * (0.4 if melted else 1.0),
                    melted=bool(melted), planes=planes, lobes=lobes, skirt=(rng.uniform(1.2, 1.45) if melted else 1.05), seed=int(rng.integers(1e6)), inner=inner)

    def _make_chunks(self):
        rng = self.rng
        top = []
        tries = 0
        while len(top) < 19 and tries < 8000:
            tries += 1
            c = rng.uniform(-0.84, 0.84, 2)
            if np.hypot(*c) > 0.86:
                continue
            a = rng.uniform(0.045, 0.085) if rng.random() < 0.58 else rng.uniform(0.085, 0.15)
            if any(np.hypot(*(c - t["c"][:2])) < (a + t["r"][0]) * 1.25 for t in top):
                continue
            top.append(self._chunk([c[0], c[1], 0.0], a, rng.random() < 0.45, rng))
        self.top_chunks = top
        for c in top:
            zt = float(self.surface_terms(np.array([c["c"][0]]), np.array([c["c"][1]]), with_men=False)[1]["smooth"][0])
            sink = rng.uniform(-0.45, -0.1) if c["melted"] else rng.uniform(-0.55, 0.05)
            c["c"][2] = zt + sink * c["r"][2]
        inner = []
        while len(inner) < 32:
            x, y = rng.uniform(-0.85, 0.85, 2)
            if np.hypot(x, y) > 0.82:
                continue
            if len(inner) < 13:  # perto da ruptura: aparecem nas faces internas
                x = 0.035 + 0.06 * y + rng.uniform(-0.08, 0.08)
            a = rng.uniform(0.03, 0.075)
            z = rng.uniform(0.07, 0.33)
            inner.append(self._chunk([x, y, z], a, rng.random() < 0.3, rng, inner=True))
        self.inner_chunks = inner
        self.chunks = top + inner
        # pedaços atravessados pela ruptura: ficam inteiros em um dos lados
        self.cross_chunks = []
        for c in self.chunks:
            f = float(self.fracture(np.array([c["c"][1]]), np.array([c["c"][2]]))[0])
            off = c["c"][0] - f
            if abs(off) < c["r"].max() * 1.6 + 0.05:
                c["side"] = -1.0 if off < 0 else 1.0
                if abs(off) < 0.01:
                    c["side"] = -1.0 if rng.random() < 0.5 else 1.0
                self.cross_chunks.append(c)

    def _make_cavities(self):
        """Poucas cavidades irregulares de tamanhos variados (massa densa, não esponja)."""
        rng = self.rng
        n = 420
        y = rng.uniform(-0.95, 0.95, n)
        z = rng.uniform(0.03, 0.42, n)
        off = rng.normal(0, 0.035, n)
        r = 0.004 + 0.024 * rng.random(n) ** 3.2
        ax = rng.normal(size=(n, 3))
        ax /= np.linalg.norm(ax, axis=1, keepdims=True)
        el = rng.uniform(1.0, 2.2, n)
        self.cavities = [(o, yy, zz, rr, a, e) for o, yy, zz, rr, a, e in zip(off, y, z, r, ax, el)]

    def chunk_sdf(self, c, X, Y, Z):
        p = np.stack([X - c["c"][0], Y - c["c"][1], Z - c["c"][2]], -1).astype(np.float32)
        ca, sa = math.cos(c["a"]), math.sin(c["a"])
        tx, ty = c["tilt"]
        u = p[..., 0] * ca + p[..., 1] * sa
        v = -p[..., 0] * sa + p[..., 1] * ca
        w = p[..., 2] + tx * u + ty * v
        r = c["r"]
        lat = self.n3a if c["seed"] % 2 else self.n3b
        q = p / r[0] + (c["seed"] % 97)
        if c["melted"]:
            k = np.sqrt((u / r[0]) ** 2 + (v / r[1]) ** 2 + (np.maximum(w, -0.5 * r[2]) / r[2]) ** 2)
            d = (k - 1) * r[2] * 1.05
            for (ox, oy), s in c["lobes"]:  # massa derretida irregular, não um domo
                kl = np.sqrt(((u - ox * r[0]) / (r[0] * s)) ** 2 + ((v - oy * r[1]) / (r[1] * s)) ** 2 + (np.maximum(w, -0.5 * r[2]) / (r[2] * (0.7 + 0.5 * s))) ** 2)
                d = smin(d, (kl - 1) * r[2] * 1.05, 0.5 * r[2])
            d = d + r[2] * (0.3 * fbm(lat, q, 0.8, 2) + 0.06 * fbm(self.n3c, q, 2.6, 1))
            # saia derretida: poça fina e irregular na base
            sk = c["skirt"]
            ks = np.sqrt((u / (r[0] * sk)) ** 2 + (v / (r[1] * sk)) ** 2)
            edge = (ks - 1 + 0.18 * fbm(self.n3c, q * 0.8 + 3, 1.5, 2)) * r[0] * sk
            ww = w + 0.42 * r[2]
            disk = np.maximum(edge, np.abs(ww) - 0.16 * r[2])
            d = smin(d, disk, 0.45 * r[2])
        else:
            P = np.stack([u / r[0], v / r[1], w / r[2]], -1)
            d = np.full(u.shape, -1e9, np.float32)
            for nrm, off in c["planes"]:
                d = smax(d, P @ nrm - off, 0.16)
            d = smax(d, np.sqrt((P**2).sum(-1)) - 1.0, 0.2)
            d = d * r[2] * 0.9 + r[2] * (0.1 * fbm(lat, q, 1.2, 2) + 0.035 * fbm(self.n3c, q, 4.0, 1))
        return d.astype(np.float32)


# ---------------------------------------------------------------------- volumes
def build_volumes(m: CookieModel, h: float):
    t0 = time.time()
    grid = Grid((-1.2, -1.2, -0.03), (1.2, 1.2, 0.66), h)
    xs, ys, zs = grid.axes
    X2, Y2 = np.meshgrid(xs, ys, indexing="ij")
    zt, _ = m.surface_terms(X2, Y2)
    th = np.arctan2(Y2, X2)
    Rt = m.outline(th)
    r2 = np.hypot(X2, Y2)
    nx, ny, nz = grid.n
    dough = np.empty((nx, ny, nz), np.float32)
    for k, z in enumerate(zs):
        d_top = z - zt
        f = 1 + 0.025 * np.clip(1 - z / 0.07, 0, 1) - 0.2 * np.clip((z - 0.07) / 0.42, 0, 1) ** 2
        d_side = r2 - Rt * f
        dough[:, :, k] = smax(smax(d_top, d_side, 0.07), -z, 0.03)
    print(f"  base {time.time()-t0:.1f}s", flush=True)
    band = np.abs(dough) < 0.03
    idx = np.nonzero(band)
    P = np.stack([xs[idx[0]], ys[idx[1]], zs[idx[2]]], -1)
    dough[idx] += 0.009 * fbm(m.n3a, P, 6.0, 2, order=1) + 0.004 * fbm(m.n3b, P, 18.0, 1, order=1)
    del band, idx, P
    print(f"  lateral {time.time()-t0:.1f}s", flush=True)

    chunks = np.full((nx, ny, nz), 1.0, np.float32)
    cid = np.full((nx, ny, nz), -1, np.int16)
    for j, c in enumerate(m.chunks):
        rr = c["r"].max() * 1.8
        i0, i1 = grid.index_box(c["c"] - rr, c["c"] + rr)
        X, Y, Z = grid.sub_points(i0, i1)
        d = m.chunk_sdf(c, X, Y, Z)
        sl = tuple(slice(a, b) for a, b in zip(i0, i1))
        closer = d < chunks[sl]
        chunks[sl] = np.where(closer, d, chunks[sl])
        cid[sl] = np.where(closer, j, cid[sl])
    print(f"  pedaços {time.time()-t0:.1f}s", flush=True)
    return grid, dough, chunks, cid


def partition_volume(m: CookieModel, grid: Grid):
    """g no grid inteiro: ruído só numa faixa em torno da ruptura (fora dela basta o sinal)."""
    xs, ys, zs = grid.axes
    Y2, Z2 = np.meshgrid(ys, zs, indexing="ij")
    f = m.fracture(Y2, Z2)
    g = (xs[:, None, None] - f[None, :, :]).astype(np.float32)
    band = np.abs(g) < 0.16
    idx = np.nonzero(band)
    g[idx] = m.partition(xs[idx[0]], ys[idx[1]], zs[idx[2]])
    return g


def carve_interior(m: CookieModel, grid: Grid, vol: np.ndarray):
    """Cavidade do recheio e cavidades irregulares perto da ruptura."""
    i0, i1 = grid.index_box((-0.75, -0.7, 0.02), (0.75, 0.66, 0.4))
    X, Y, Z = grid.sub_points(i0, i1)
    sl = tuple(slice(a, b) for a, b in zip(i0, i1))
    base = vol.copy()  # superfície externa: as cavidades nunca chegam a menos de 2 mm dela
    vol[sl] = np.maximum(vol[sl], -m.core_sdf(X, Y, Z))
    for off, y, z, r, ax, el in m.cavities:
        x = float(m.fracture(np.array([y]), np.array([z]))[0]) + off
        p = np.array([x, y, z])
        rr = r * el * 1.4 + grid.h * 2
        i0, i1 = grid.index_box(p - rr, p + rr)
        if np.any(i1 <= i0):
            continue
        X, Y, Z = grid.sub_points(i0, i1)
        D = np.stack([X - x, Y - y, Z - z], -1)
        along = D @ ax
        perp = np.sqrt(np.maximum((D**2).sum(-1) - along**2, 0))
        d = np.sqrt((along / el) ** 2 + perp**2) - r
        d = d + r * 0.45 * fbm(m.n3c, D / r + (y * 37 % 11), 0.9, 2, order=1)
        sl = tuple(slice(a, b) for a, b in zip(i0, i1))
        d = np.maximum(d, base[sl] + 0.022)  # sem furos na crosta antes da ruptura
        vol[sl] = np.maximum(vol[sl], -d)
    return vol


def sample(vol, grid: Grid, pts):
    c = ((pts - grid.lo) / grid.h).T
    return ndimage.map_coordinates(vol, c, order=1, mode="nearest").astype(np.float32)


def grad_normals(vol, grid: Grid, pts):
    e = grid.h
    n = np.stack([sample(vol, grid, pts + np.array(d) * e) - sample(vol, grid, pts - np.array(d) * e) for d in ((1, 0, 0), (0, 1, 0), (0, 0, 1))], -1)
    return (n / (np.linalg.norm(n, axis=1, keepdims=True) + 1e-12)).astype(np.float32)


def largest_component(v, f):
    from scipy import sparse
    from scipy.sparse.csgraph import connected_components

    nv = len(v)
    A = sparse.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(nv, nv))
    k, lab = connected_components(A, directed=False)
    if k == 1:
        return f
    cnt = np.bincount(lab[f[:, 0]], minlength=k)
    keep = cnt > max(cnt.max() * 0.002, 400)
    return f[keep[lab[f[:, 0]]]]


# ---------------------------------------------------------------------- cores
def crumb_colors(m: CookieModel, v: np.ndarray):
    x, y, z = v[:, 0], v[:, 1], v[:, 2]
    top = m.top_height(x, y)
    var = fbm(m.n3a, v, 9.0, 2, order=1)
    var2 = fbm(m.n3b, v + 4.0, 30.0, 1, order=1)
    r = np.hypot(x, y)
    moist = np.clip(0.75 * smoothstep(0.8, 0.15, r) * smoothstep(0.03, 0.2, z) + 0.3 * var, 0, 1)
    col = lerp(C["crumb_light"], C["crumb"], smoothstep(-0.4, 0.2, var)[:, None])
    col = lerp(col, C["crumb_moist"], (moist * 0.75)[:, None])
    col = col * (1 + 0.05 * var2)[:, None]
    # mancha do recheio absorvido em volta da cavidade
    core = m.core_sdf(x, y, z, detail=False)
    col = lerp(col, C["stain"], (smoothstep(0.045, 0.0, core) * (0.55 + 0.3 * var))[:, None])
    # chocolate manchando o miolo em volta dos pedaços
    for c in m.inner_chunks + m.top_chunks:
        lo, hi = c["c"] - c["r"].max() * 2, c["c"] + c["r"].max() * 2
        sel = np.all((v > lo) & (v < hi), 1)
        if not sel.any():
            continue
        d = m.chunk_sdf(c, x[sel], y[sel], z[sel])
        col[sel] = lerp(col[sel], C["stain"] * 0.7, (smoothstep(0.03, 0.0, d) * 0.8)[:, None])
    # crosta rasgada perto do topo e da base
    rim = smoothstep(-0.018, -0.004, z - top)
    rim_col = lerp(C["gold"], C["caramel"], (0.5 + 0.5 * var)[:, None])
    col = lerp(col, rim_col, rim[:, None])
    col = lerp(col, C["dark"], (smoothstep(0.022, 0.004, z) * 0.85)[:, None])
    # pintas de açúcar mascavo
    sp = fbm(m.n3c, v + 1.0, 30.0, 1, order=1)
    col = lerp(col, C["brown"], (smoothstep(0.5, 0.7, sp) * 0.3)[:, None])
    return np.clip(col, 0, 1).astype(np.float32)


def chunk_colors(m: CookieModel, v: np.ndarray, melted: np.ndarray):
    var = fbm(m.n3c, v, 9.0, 2, order=1)
    t = np.clip(0.5 + 0.6 * var, 0, 1)
    col = lerp(C["choc"], C["choc_hi"], t[:, None])
    # leve "bloom" (açúcar/gordura) só nos pedaços não derretidos
    bl = smoothstep(0.25, 0.6, fbm(m.n3a, v + 2, 16.0, 2, order=1)) * (~melted)
    return lerp(col, C["bloom"], (bl * 0.35)[:, None]).astype(np.float32)


# ---------------------------------------------------------------------- migalhas
def build_crumbs(m: CookieModel, count: int = 14):
    """Fragmentos de massa: blocos irregulares e porosos, com um lado de crosta."""
    rng = np.random.default_rng(99)
    out = []
    lat = Lattice(1234, 24, 3)
    for i in range(count):
        g = Grid((-1.6, -1.6, -1.6), (1.6, 1.6, 1.6), 0.045)
        X, Y, Z = g.sub_points(np.zeros(3, int), g.n)
        P = np.stack([X / rng.uniform(0.75, 1.0), Y / rng.uniform(0.6, 0.95), Z / rng.uniform(0.45, 0.8)], -1)
        d = np.sqrt((P**2).sum(-1)) - 0.9
        for _ in range(3):  # quebras planas parciais
            nrm = rng.normal(size=3)
            nrm /= np.linalg.norm(nrm)
            d = smax(d, P @ nrm - rng.uniform(0.35, 0.7), 0.25)
        d = d + 0.32 * fbm(lat, P + i * 3.7, 1.3, 3, order=1) + 0.1 * (ridged(lat, P + i, 4.0, 2) - 0.6)
        res = mesh_from_sdf(d.astype(np.float32), g)
        if res is None:
            continue
        v, f, n = res
        f = largest_component(v, f)
        v = v - v[np.unique(f)].mean(0)
        v /= np.abs(v[np.unique(f)]).max()
        n = smooth_normals(v, f)
        up = rng.normal(size=3)
        up /= np.linalg.norm(up)
        crust_side = smoothstep(0.0, 0.6, n @ up) * (1.0 if i % 3 == 0 else 0.45)
        var = fbm(lat, v * 2 + i, 1.0, 2, order=1)
        inner = lerp(C["crumb_light"], C["crumb_moist"], np.clip(0.4 + 0.6 * var, 0, 1)[:, None])
        outer = lerp(C["caramel"], C["brown"], np.clip(0.5 + 0.7 * var, 0, 1)[:, None])
        col = lerp(inner, outer, crust_side[:, None])
        sp = fbm(lat, v * 5 + 9, 1.0, 1, order=1)
        col = lerp(col, C["brown"], (smoothstep(0.3, 0.5, sp) * 0.35)[:, None])
        out.append((v, f, n, np.clip(col, 0, 1).astype(np.float32)))
    return out


# ---------------------------------------------------------------------- texturas da crosta
TEX_RES = 4096
TEX_OUT = 2048
TEX_LO, TEX_SPAN = -1.2, 2.4
CRUMB_V0, CRUMB_VSPAN = -0.05, 0.8


def _crackle(res, span, cell, seed):
    """Craquelado fino do açúcar: bordas de Voronoi (0 na fissura)."""
    from scipy.spatial import cKDTree

    rng = np.random.default_rng(seed)
    n = int((span / cell) ** 2)
    pts = rng.uniform(0, span, (n, 2))
    tree = cKDTree(pts, boxsize=span)
    xs = (np.arange(res) + 0.5) / res * span
    out = np.empty((res, res), np.float32)
    for r0 in range(0, res, 512):
        X, Y = np.meshgrid(xs, xs[r0:r0 + 512], indexing="xy")
        d, _ = tree.query(np.stack([X.ravel(), Y.ravel()], 1), k=2, workers=-1)
        out[r0:r0 + 512] = ((d[:, 1] - d[:, 0]) * 0.5).reshape(X.shape)
    return out


def bake_crust(m: CookieModel, res: int = TEX_RES):
    """Albedo (sRGB), rugosidade e microrrelevo da crosta, projeção planar xy."""
    from PIL import Image
    from scipy.ndimage import gaussian_filter

    t0 = time.time()
    xs = (TEX_LO + (np.arange(res) + 0.5) / res * TEX_SPAN).astype(np.float32)
    top = np.empty((res, res), np.float32)
    keys = ("rho", "crack", "smooth", "base", "crag", "crag2")
    aux = {k: np.empty((res, res), np.float32) for k in keys}
    step = 256
    for r0 in range(0, res, step):
        X, Y = np.meshgrid(xs, xs[r0:r0 + step], indexing="xy")
        t, a = m.surface_terms(X, Y)
        top[r0:r0 + step] = t
        for k in keys:
            aux[k][r0:r0 + step] = a[k]
    print(f"  textura: altura {time.time()-t0:.0f}s", flush=True)
    px = TEX_SPAN / res
    c_s = top - gaussian_filter(top, 0.005 / px)
    c_m = top - gaussian_filter(top, 0.018 / px)
    c_l = top - gaussian_filter(top, 0.06 / px)
    X, Y = np.meshgrid(xs, xs, indexing="xy")
    P2 = np.stack([X, Y], -1)
    rho, crack = aux["rho"], aux["crack"]
    blotch = fbm(m.n2c, P2 + 3.3, 2.2, 3)
    patches = fbm(m.n2a, P2 + 12.0, 5.0, 2)
    # douramento: cristas, bordas e manchas de caramelização; fissuras mais claras
    b = 0.47 + 7.0 * c_l + 14.0 * c_m + 13.0 * c_s + 0.7 * (aux["crag"] - 0.62)
    b = b + 0.45 * smoothstep(0.62, 1.0, rho) + 0.2 * blotch + 0.1 * patches - 0.25 * crack
    b = np.clip(b, 0, 1)[..., None]
    col = np.where(b < 0.33, lerp(C["pale"], C["gold"], smoothstep(0.0, 0.33, b)),
                   np.where(b < 0.68, lerp(C["gold"], C["caramel"], smoothstep(0.33, 0.68, b)), lerp(C["caramel"], C["brown"], smoothstep(0.68, 1.0, b))))
    col = lerp(col, C["dark"], (smoothstep(0.94, 1.04, rho) * 0.55)[..., None])
    col = lerp(col, C["crumb_light"], (crack * 0.8)[..., None])  # dentro da fissura aparece a massa
    # açúcar mascavo (pintas) e cristais de açúcar (claros)
    sp = fbm(m.n2b, P2 + 21.0, 45.0, 1)
    col = lerp(col, C["brown"] * 0.9, (smoothstep(0.6, 0.85, sp) * 0.14)[..., None])
    sg = fbm(m.n2c, P2 + 5.0, 95.0, 1)
    crystal = smoothstep(0.52, 0.78, sg) * (1 - crack)
    col = col * (1 + 0.035 * crystal)[..., None]
    col = col * (1 + 0.035 * fbm(m.n2a, P2 + 2.0, 24.0, 2))[..., None]
    # chocolate espalhado em volta dos pedaços derretidos
    smear = np.zeros((res, res), np.float32)
    for c in m.top_chunks:
        rr = c["r"][0] * c["skirt"] * 1.6 + 0.05
        i0 = max(0, int((c["c"][1] - rr - TEX_LO) / px)); i1 = min(res, int((c["c"][1] + rr - TEX_LO) / px) + 1)
        j0 = max(0, int((c["c"][0] - rr - TEX_LO) / px)); j1 = min(res, int((c["c"][0] + rr - TEX_LO) / px) + 1)
        Xs, Ys, Zs = X[i0:i1, j0:j1], Y[i0:i1, j0:j1], top[i0:i1, j0:j1]
        d = m.chunk_sdf(c, Xs, Ys, Zs)
        streak = smoothstep(0.0, 0.35, fbm(m.n2b, np.stack([Xs, Ys], -1) + (c["seed"] % 31), 7.0, 2))
        reach = 0.03 if c["melted"] else 0.008
        smear[i0:i1, j0:j1] = np.maximum(smear[i0:i1, j0:j1], smoothstep(reach, 0.0, d) * streak)
    col = lerp(col, C["stain"] * 0.75, np.clip(smear, 0, 0.8)[..., None])
    # rugosidade: açúcar caramelizado brilha (0.34), massa fosca nas fissuras (0.78)
    gloss = smoothstep(0.55, 0.9, b[..., 0]) * smoothstep(-0.1, 0.35, blotch)
    rough = 0.74 - 0.18 * gloss + 0.1 * crack - 0.14 * smoothstep(0.6, 0.85, sg) * (1 - crack) + 0.05 * patches
    rough = lerp(rough, 0.4, np.clip(smear, 0, 0.8))
    rough = np.clip(rough, 0.38, 0.92)
    Image.fromarray((rough * 255 + 0.5).astype(np.uint8)).resize((TEX_OUT, TEX_OUT), Image.LANCZOS).save(CACHE / "crust_rough.png")
    # microrrelevo: craquelado do açúcar + grão + cristais (mais liso onde caramelizou)
    ck = np.minimum(_crackle(res, TEX_SPAN, 0.024, 5) * 1.0, _crackle(res, TEX_SPAN, 0.045, 6) * 0.8)
    craq = smoothstep(0.0, 0.0035, ck) * (0.6 + 0.4 * smoothstep(-0.2, 0.3, fbm(m.n2c, P2 + 13.0, 6.0, 2)))  # 0 na fissura
    grain = 0.5 * fbm(m.n2b, P2 + 8.0, 80.0, 2) + 0.3 * ridged(m.n2a, P2 + 3.0, 40.0, 2)
    hb = 0.6 * craq * (1 - 0.6 * crack) + 0.1 * grain * (1 - 0.6 * gloss) + 0.08 * crystal + 0.3 * crack * fbm(m.n2a, P2 + 31.0, 55.0, 2)
    cav = gaussian_filter(hb, 3.0) - hb
    col = col * (1 - 0.14 * smoothstep(0.02, 0.25, cav) + 0.04 * smoothstep(0.02, 0.2, -cav))[..., None]
    col = np.stack([gaussian_filter(col[..., k], 1.1) for k in range(3)], -1)  # sem cintilação na minificação
    srgb = np.where(col <= 0.0031308, col * 12.92, 1.055 * np.power(np.clip(col, 0, 1), 1 / 2.4) - 0.055)
    Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).resize((TEX_OUT, TEX_OUT), Image.LANCZOS).save(CACHE / "crust_albedo.png")
    hb = gaussian_filter(hb, 0.9)
    hb = np.asarray(Image.fromarray(hb.astype(np.float32)).resize((TEX_OUT, TEX_OUT), Image.BILINEAR))
    hb = (hb - hb.min()) / (np.ptp(hb) + 1e-6)
    Image.fromarray((hb * 65535).astype(np.uint16)).save(CACHE / "crust_bump.png")
    print(f"  textura pronta {time.time()-t0:.0f}s", flush=True)


def bake_crumb_bump(m: CookieModel, res: int = 2048):
    """Microrrelevo do miolo (grumos), projeção planar yz."""
    from PIL import Image
    from scipy.ndimage import gaussian_filter as gf

    us = (np.arange(res) + 0.5) / res
    rows = int(res * CRUMB_VSPAN / TEX_SPAN)
    vs = (np.arange(rows) + 0.5) / rows
    U, V = np.meshgrid(us * TEX_SPAN, vs * CRUMB_VSPAN, indexing="xy")
    P2 = np.stack([U, V], -1)
    hb = 0.45 * fbm(m.n2a, P2, 36.0, 3) + 0.4 * ridged(m.n2b, P2, 20.0, 2)
    pits = smoothstep(0.38, 0.62, fbm(m.n2c, P2 + 4.0, 55.0, 1))
    hb = gf(hb - 0.4 * pits, 1.2)
    hb = (hb - hb.min()) / (np.ptp(hb) + 1e-6)
    Image.fromarray((hb * 65535).astype(np.uint16)).save(CACHE / "crumb_bump.png")
    # cor do miolo na face de ruptura (as duas metades compartilham a mesma face)
    Yg, Zg = U + TEX_LO, V + CRUMB_V0
    Xg = m.fracture(Yg, Zg)
    pts = np.stack([Xg.ravel(), Yg.ravel(), Zg.ravel()], 1).astype(np.float32)
    col = crumb_colors(m, pts).reshape(Yg.shape + (3,))
    cav = gf(hb, 2.5) - hb
    col = col * (0.8 + 0.38 * hb - 0.45 * smoothstep(0.03, 0.2, cav))[..., None]
    col = np.stack([gf(col[..., k], 0.7) for k in range(3)], -1)
    srgb = np.where(col <= 0.0031308, col * 12.92, 1.055 * np.power(np.clip(col, 0, 1), 1 / 2.4) - 0.055)
    Image.fromarray((np.clip(srgb, 0, 1) * 255 + 0.5).astype(np.uint8)).save(CACHE / "crumb_albedo.png")


def uv_xy(v):
    return np.stack([(v[:, 0] - TEX_LO) / TEX_SPAN, (v[:, 1] - TEX_LO) / TEX_SPAN], 1).astype(np.float32)


def uv_yz(v):
    return np.stack([(v[:, 1] - TEX_LO) / TEX_SPAN, (v[:, 2] - CRUMB_V0) / CRUMB_VSPAN], 1).astype(np.float32)


def write_part(path, v, f, n=None, rgb=None, uv=None):
    used = np.unique(f)
    remap = np.full(len(v), -1, np.int64)
    remap[used] = np.arange(len(used))
    ff = remap[f].astype(np.int32)
    vv = v[used]
    nn = smooth_normals(vv, ff) if n is None else n[used]
    write_ply(path, vv, ff, nn, None if rgb is None else rgb[used], None if uv is None else uv[used])


# ---------------------------------------------------------------------- exportação
def export_whole(m, grid, whole):
    v, f, _ = mesh_from_sdf(whole, grid)
    f = largest_component(v, f)
    n = grad_normals(whole, grid, v)
    write_part(CACHE / "dough_whole_crust.ply", v, f, n, None, uv_xy(v))


def export_half(m, grid, whole, dough, inner, g, name, side):
    """side=-1: g<0. Crosta: normais do volume inteiro (sem emenda). Miolo: normais da malha."""
    term = g if side < 0 else -g
    v, f, _ = mesh_from_sdf(np.maximum(inner, term), grid)
    f = largest_component(v, f)
    cen = v[f].mean(1)
    t_cut = sample(term, grid, cen)
    t_in = sample(inner, grid, cen)
    deep = sample(dough, grid, cen) < -0.007
    is_crumb = (t_cut > t_in) | deep
    n_crust = grad_normals(whole, grid, v)
    write_part(CACHE / f"dough_{name}_crust.ply", v, f[~is_crumb], n_crust, None, uv_xy(v))
    fc = f[is_crumb]
    write_part(CACHE / f"dough_{name}_crumb.ply", v, fc, None, crumb_colors(m, v), uv_yz(v))
    return len(f), int(is_crumb.sum())


def export_chunks(m, grid, vol, cid, tag):
    v, f, n = mesh_from_sdf(vol, grid)
    idx = np.clip(np.round((v - grid.lo) / grid.h).astype(int), 0, np.array(grid.n) - 1)
    ids = cid[idx[:, 0], idx[:, 1], idx[:, 2]]
    melted_v = np.array([m.chunks[i]["melted"] if i >= 0 else True for i in ids])
    col = chunk_colors(m, v, melted_v)
    tri_m = melted_v[f].mean(1) > 0.5
    for kind, sel in (("gloss", tri_m), ("satin", ~tri_m)):
        if sel.any():
            write_part(CACHE / f"chunks_{tag}_{kind}.ply", v, f[sel], n, col, uv_xy(v))


def main(h: float = H_FINAL, tex: bool = True):
    CACHE.mkdir(exist_ok=True)
    m = CookieModel()
    t0 = time.time()
    if tex:
        bake_crust(m)
        bake_crumb_bump(m)
    grid, dough, chunks, cid = build_volumes(m, h)
    whole = np.maximum(dough, -(chunks + 0.003))
    export_whole(m, grid, whole)
    export_chunks(m, grid, chunks, cid, "whole")
    print(f"inteiro: {time.time()-t0:.1f}s", flush=True)

    g = partition_volume(m, grid)
    print(f"partição: {time.time()-t0:.1f}s", flush=True)
    inner = carve_interior(m, grid, whole.copy())
    for name, side in (("L", -1), ("R", 1)):
        ntri, ncr = export_half(m, grid, whole, dough, inner, g, name, side)
        term = g if side < 0 else -g
        export_chunks(m, grid, np.maximum(chunks, term), cid, name)
        print(f"metade {name}: {time.time()-t0:.1f}s, {ntri} tri ({ncr} miolo)", flush=True)

    for old in CACHE.glob("crumb_*.ply"):
        old.unlink()
    for i, (v, f, n, col) in enumerate(build_crumbs(m)):
        write_ply(CACHE / f"crumb_{i:02d}.ply", v, f, n, col)
    print(f"total {time.time()-t0:.1f}s", flush=True)


if __name__ == "__main__":
    main(float(sys.argv[1]) if len(sys.argv) > 1 else H_FINAL, "--no-tex" not in sys.argv)

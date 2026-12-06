"""Recheio derretido (Nutella e creme de Ninho) entre as metades: um campo volumétrico no vão.

Parametrização: cada ponto s = (y, z) da face de ruptura é o mesmo ponto de material nas duas
metades. O vão entre elas é o prisma (u, y, z): u = 0 na face esquerda, u = 1 na direita; além
disso o campo entra alguns milímetros na cavidade de cada metade (o recheio que ficou dentro).
O marching cubes roda nesse espaço e cada vértice vai para o mundo por

    P = (1 - u) · M_L p(s) + u · M_R p(s) + gravidade

ou seja, o recheio acompanha exatamente a posição e a rotação de cada metade, e as conexões
nascem do volume interno (não há âncoras).

Comportamento, controlado só pelo esticamento local L(s) (distância entre os dois pontos):
  1. vão pequeno: massa contínua, toda a superfície do recheio se deforma junto;
  2. o filme esticado se perfura entre os fios → membranas irregulares;
  3. as membranas e os fios fracos rompem; sobram poucos fios de espessuras bem diferentes;
  4. cada fio continua grosso enquanto estica, estrangula pouco antes de romper e rompe no
     seu próprio instante;
  5. as pontas recuam para as faces, pendem com a gravidade e ficam aderidas como montes.
Nutella: células menores, estica mais e cede mais. Ninho: creme mais espesso, rompe antes.
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np
from scipy import ndimage
from scipy.spatial import cKDTree
from skimage import measure

from common import Lattice, fbm, laplacian_smooth, smin, smooth_normals, smoothstep
from timeline import T_CRACK

HS = 0.004  # resolução na face (y, z)
NEXT = 10  # fatias dentro de cada metade
DEXT = 0.005  # espessura de cada fatia
H_U = 0.005  # passo alvo no vão (mundo)
DOWN = np.array([0.0, -1.0, 0.0], np.float32)


@dataclass
class Spec:
    name: str
    sign: float  # +1 Nutella (mármore > 0), -1 Ninho
    cell: float  # tamanho das células de perfuração
    lam0: float  # vão em que o filme começa a perfurar
    lam_wall: float  # vão em que as membranas acabam
    s_lo: float  # força dos fios (rompem quando o afinamento passa a força)
    s_hi: float
    r_v: float  # raio-base dos fios
    sag: float
    droop: float
    seed: int
    t_base: float = 0.008  # camada que fica aderida à face
    t_m: float = 0.03  # montes onde havia fios/membranas
    heroes: int = 3


NUT = Spec("nut", 1.0, cell=0.1, lam0=0.09, lam_wall=0.28, s_lo=0.9, s_hi=2.6, r_v=0.05, sag=0.3, droop=0.45, seed=3, t_base=0.014, t_m=0.045)
NIN = Spec("nin", -1.0, cell=0.085, lam0=0.06, lam_wall=0.2, s_lo=0.9, s_hi=1.8, r_v=0.045, sag=0.15, droop=0.15, seed=4, t_base=0.01, t_m=0.022, heroes=2)


def _bil(a, iy, iz):
    return ndimage.map_coordinates(a, np.stack([iy, iz]), order=1, mode="nearest")


class Phase:
    """Um recheio (Nutella ou Ninho): mapas 2D na face, fixos no tempo."""

    def __init__(self, spec: Spec, F, Y, Z, core0, core_ext, marb):
        self.s = spec
        rng = np.random.default_rng(spec.seed)
        k = 0.25
        foot = np.maximum(core0 - 0.003, -spec.sign * marb * k)
        ext = [np.maximum(c - 0.003, -spec.sign * marb * k) for c in core_ext]
        ii, jj = np.nonzero(foot < 0.01)
        if len(ii) == 0:
            self.empty = True
            return
        self.empty = False
        i0, i1 = max(ii.min() - 3, 0), min(ii.max() + 4, F.shape[0])
        j0, j1 = max(jj.min() - 3, 0), min(jj.max() + 4, F.shape[1])
        sl = (slice(i0, i1), slice(j0, j1))
        self.F, self.Y, self.Z = F[sl], Y[sl], Z[sl]
        self.foot = foot[sl]
        self.ext = [e[sl] for e in ext]
        S2 = np.stack([self.Y.ravel(), self.Z.ravel()], 1)
        shp = self.F.shape
        lat = Lattice(spec.seed + 50, 48, 2)
        P2 = np.stack([self.Y, self.Z], -1)
        # fios: sementes agrupadas (densidade irregular), espaçamento e espessura variados
        dens = fbm(lat, P2 + 77, 3.0, 2).ravel()
        cand = np.nonzero(self.foot.ravel() < -0.012)[0]
        wgt = np.clip(dens[cand] + 0.6, 0.05, None) ** 2
        wgt /= wgt.sum()
        seeds = np.empty((0, 2))
        for _ in range(3000):
            p = S2[rng.choice(cand, p=wgt)] + rng.normal(0, 0.004, 2)
            if len(seeds) and np.min(np.hypot(*(seeds - p).T)) < spec.cell * rng.uniform(0.6, 1.3):
                continue
            seeds = np.vstack([seeds, p])
        nf = len(seeds)
        # poucos fios protagonistas, espalhados e de espessuras bem diferentes; os demais
        # rompem ainda na fase de membrana (evita a "escada" de fios paralelos iguais)
        Rj = spec.r_v * rng.uniform(0.5, 0.9, nf)
        Sj = spec.s_lo * rng.uniform(0.3, 0.6, nf)
        nh = min(spec.heroes, nf)
        if nh:
            hero = []
            for k in rng.permutation(nf):  # sorteados, só com distância mínima (nada de espaçamento regular)
                if all(np.hypot(*(seeds[k] - seeds[h])) > 0.14 for h in hero):
                    hero.append(int(k))
                if len(hero) == nh:
                    break
            nh = len(hero)
            hs = np.linspace(spec.s_lo * 1.6, spec.s_hi, nh)
            rr = np.linspace(1.6, 0.75, nh)
            order = rng.permutation(nh)
            for k, h in enumerate(hero):
                Sj[h] = hs[order[k]]
                Rj[h] = spec.r_v * rr[order[k]]
        self.Sj, self.Rj, self.nfil = Sj, Rj, nf
        d, idx = cKDTree(seeds).query(S2, k=2)
        i, j = idx[:, 0], idx[:, 1]
        self.fid = i.reshape(shp)
        self.dseed = d[:, 0].reshape(shp).astype(np.float32)
        self.seed_ij = (np.clip(np.round((seeds[:, 0] - self.Y[0, 0]) / HS).astype(int), 0, shp[0] - 1),
                        np.clip(np.round((seeds[:, 1] - self.Z[0, 0]) / HS).astype(int), 0, shp[1] - 1))
        self.core = np.clip(1 - self.dseed / Rj[self.fid], 0, None).astype(np.float32)
        # membranas entre fios vizinhos (distância ao segmento entre as duas sementes mais próximas)
        a_, b_ = seeds[i], seeds[j]
        ab = b_ - a_
        t = np.clip(((S2 - a_) * ab).sum(1) / ((ab * ab).sum(1) + 1e-9), 0, 1)
        dseg = np.linalg.norm(S2 - (a_ + t[:, None] * ab), axis=1).reshape(shp)
        W = 0.68 + 0.32 * fbm(lat, P2, 9.0, 2)
        edgeM = 0.6 + 0.4 * smoothstep(0.0, 0.03, -self.foot)
        m_wall = (np.clip(1 - dseg / (0.5 * spec.cell), 0, 1) * 0.85 * W + 0.07 * fbm(lat, P2 + 5, 12.0, 2)) * edgeM
        self.m_wall = ndimage.gaussian_filter(m_wall, 1.5).astype(np.float32)
        self.edgeM = edgeM.astype(np.float32)
        # recheio que fica aderido a cada face: camada fina + montes arredondados
        static = np.maximum(self.m_wall, self.core * Sj[self.fid] / spec.s_hi)
        mound = smoothstep(0.1, 0.9, ndimage.gaussian_filter(static, 2.0))
        edge = smoothstep(0.0, 0.03, -self.foot)
        self.tL = ((spec.t_base + spec.t_m * mound * (0.75 + 0.5 * fbm(lat, P2 + 21, 7.0, 2)) + 0.004 * fbm(lat, P2 + 30, 22.0, 2)) * edge).astype(np.float32)
        self.tR = ((spec.t_base + spec.t_m * mound * (0.75 + 0.5 * fbm(lat, P2 + 41, 7.0, 2)) + 0.004 * fbm(lat, P2 + 50, 22.0, 2)) * edge).astype(np.float32)
        self.uc = (0.5 + 0.16 * fbm(lat, P2 + 9, 2.6, 2)).astype(np.float32)
        self.tn = (1 + 0.25 * fbm(lat, P2 + 13, 2.2, 2)).astype(np.float32)
        self.ell = spec.r_v / 1.5
        self.lat3 = Lattice(spec.seed + 80, 32, 3)
        # cada região do vão cede e se curva de um jeito (fios não paralelos)
        self.sagk = (1.0 + 0.6 * fbm(lat, P2 + 61, 5.0, 2)).astype(np.float32)
        self.bend = (0.15 * fbm(lat, P2 + 71, 4.0, 2)).astype(np.float32)
        self.flare = np.clip(1 - self.dseed / (1.7 * Rj[self.fid]), 0, None).astype(np.float32)
        tex = 0.5 + 0.5 * fbm(lat, P2 + 90, 9.0, 2)
        if spec.sign < 0:  # creme de Ninho: mais pastoso, com picos irregulares
            lump = 0.5 + 0.5 * fbm(lat, P2 + 95, 8.0, 2)
            self.tL += ((0.005 * tex + 0.01 * lump) * edge).astype(np.float32)
            self.tR += ((0.005 * (1 - tex) + 0.01 * (1 - lump)) * edge).astype(np.float32)

    def theta_seeds(self, ML, MR):
        P = np.stack([self.F, self.Y, self.Z], -1)[self.seed_ij]
        L = np.linalg.norm((P @ MR[:3, :3].T + MR[:3, 3]) - (P @ ML[:3, :3].T + ML[:3, 3]), axis=-1)
        s = self.s
        return (L - s.lam0) / (s.lam_wall - s.lam0) * 0.85 * self.tn[self.seed_ij]

    def _profile(self, u, p):
        a = (math.log(0.5) / np.log(np.clip(self.uc, 0.2, 0.8)))[None]
        w = np.where(u > 0, np.exp(a * np.log(np.maximum(u, 1e-6))), 0.0)
        return np.clip(np.sin(math.pi * w), 0, 1) ** p

    def build(self, ML, MR):
        s = self.s
        P = np.stack([self.F, self.Y, self.Z], -1)
        A = P @ ML[:3, :3].T + ML[:3, 3]
        B = P @ MR[:3, :3].T + MR[:3, 3]
        L = np.linalg.norm(B - A, axis=-1).astype(np.float32)
        th = ((L - s.lam0) / (s.lam_wall - s.lam0) * 0.85 * self.tn).astype(np.float32)
        # estado de cada fio (decidido no eixo do fio: o fio inteiro rompe junto)
        tn_j = self.tn[self.seed_ij]
        ratio = th[self.seed_ij] / self.Sj
        brk_j = smoothstep(1.0, 1.05, ratio)
        Lb = s.lam0 + self.Sj / (0.85 * tn_j) * (s.lam_wall - s.lam0)
        uc_j = self.uc[self.seed_ij]
        decay = np.exp(-5.0 * np.maximum(ratio - 1.0, 0.0))
        # rompido: o fio recolhe para cada face e vira uma gota arredondada (não uma agulha)
        decay = np.exp(-8.0 * np.maximum(ratio - 1.0, 0.0))
        hL = brk_j * (0.014 + 0.12 * Lb * uc_j * decay)
        hR = brk_j * (0.014 + 0.12 * Lb * (1 - uc_j) * decay)
        rn = 1.0 * self.Rj[self.fid]
        cap = np.sqrt(np.clip(1 - (self.dseed / rn) ** 2, 0, 1)) * self.edgeM
        brk_map = brk_j[self.fid] * smoothstep(1.2, 0.5, self.dseed / rn)
        self.brk = ndimage.gaussian_filter(brk_map, 1.5).astype(np.float32)
        grow = 0.75 + 0.25 * ndimage.gaussian_filter(np.clip(th / 3.0, 0, 1), 2.0)
        tLx = np.maximum(self.tL * grow, hL[self.fid] * cap)
        tRx = np.maximum(self.tR * grow, hR[self.fid] * cap)
        n = int(np.clip(math.ceil(L.max() / H_U), 12, 190))
        u = np.linspace(0, 1, n, dtype=np.float32)[:, None, None]
        theta_w = th[None] * self._profile(u, 0.5)  # membranas afinam por igual
        theta_f = th[None] * self._profile(u, 1.2)
        alive = (self.Sj[self.fid] * (1 - brk_j[self.fid]) * self.edgeM)[None]
        dface = np.minimum(u, 1 - u) * L[None]
        root = np.exp(-dface / 0.035)  # raiz alargada: o recheio é puxado da massa, não um cabo
        # fio viscoso: continua grosso enquanto estica e só estrangula pouco antes de romper
        # (raio = R·(1 - (θ/S)^3)), em vez de afinar devagar até virar um cabo ou um chifre
        rel = np.clip(theta_f / np.maximum(self.Sj[self.fid], 1e-3)[None], 0, 4) ** 3
        # rompido: as pontas recuam para as faces (o estrangulamento avança do meio para fora),
        # continuam grossas e terminam arredondadas
        rel = rel * (1 + 120.0 * brk_j[self.fid][None] ** 1.2)
        Lr = np.maximum(L, 1e-3)[None]
        q3 = np.stack(np.broadcast_arrays(u * Lr / 0.07, self.Y[None] / 0.05, self.Z[None] / 0.05), -1)
        lumpy = 1 + 0.28 * fbm(self.lat3, q3, 1.0, 2)  # espessura irregular ao longo do fio
        shape = np.maximum(np.sqrt(self.core)[None] * lumpy, self.flare[None] * root)  # seção cheia, ponta arredondada
        live = (brk_j[self.fid] < 0.999)[None] * self.edgeM[None]
        fil = np.where(live > 0.02, (rel - shape * live) * self.Rj[self.fid][None] * 1.2, 1.0)
        bridge = np.minimum((theta_w - self.m_wall[None]) * self.ell, fil)
        resL = u * L[None] - tLx[None]
        resR = (1 - u) * L[None] - tRx[None]
        body = smin(bridge, smin(resL, resR, 0.004), 0.012)  # raiz dos fios com menisco
        gap = np.maximum(self.foot[None], body)
        brk = self.brk
        vol = np.concatenate([np.stack(self.ext[:NEXT]), gap, np.stack(self.ext[NEXT:])], 0).astype(np.float32)
        if vol.min() >= 0 or vol.max() <= 0:
            return None
        v, f, nsk, _ = measure.marching_cubes(vol, 0.0, allow_degenerate=False)
        # orientação no espaço de índices (o mapeamento para o mundo preserva a orientação)
        tri = v[f]
        gn = np.cross(tri[:, 1] - tri[:, 0], tri[:, 2] - tri[:, 0])
        if np.einsum("ij,ij->i", gn, -nsk[f].mean(1)).sum() < 0:
            f = f[:, ::-1].copy()
        it, iy, iz = v[:, 0], v[:, 1], v[:, 2]
        # mantém só o que está preso a alguma face (sem pedaços soltos congelados no ar)
        from scipy import sparse
        from scipy.sparse.csgraph import connected_components

        nv = len(v)
        G = sparse.coo_matrix((np.ones(len(f) * 2), (np.r_[f[:, 0], f[:, 1]], np.r_[f[:, 1], f[:, 2]])), shape=(nv, nv))
        k, lab = connected_components(G, directed=False)
        attached = np.zeros(k, bool)
        attached[np.unique(lab[(it <= NEXT + 1) | (it >= NEXT + n - 2)])] = True
        f = f[attached[lab[f[:, 0]]]]
        # índice -> coordenadas
        y = self.Y[0, 0] + iy * HS
        z = self.Z[0, 0] + iz * HS
        Fv = _bil(self.F, iy, iz)
        Lv = _bil(L, iy, iz)
        bv = _bil(brk, iy, iz)
        out = np.empty((nv, 3), np.float32)
        left = it < NEXT
        right = it > NEXT + n - 1
        mid = ~(left | right)
        for sel, M, dl in ((left, ML, (it - NEXT) * DEXT), (right, MR, (it - (NEXT + n - 1)) * DEXT)):
            if sel.any():
                loc = np.stack([Fv[sel] + dl[sel], y[sel], z[sel]], 1)
                out[sel] = loc @ M[:3, :3].T + M[:3, 3]
        uu = np.clip((it[mid] - NEXT) / (n - 1), 0, 1)
        loc = np.stack([Fv[mid], y[mid], z[mid]], 1)
        Am = loc @ ML[:3, :3].T + ML[:3, 3]
        Bm = loc @ MR[:3, :3].T + MR[:3, 3]
        kv = _bil(self.sagk, iy, iz)[mid]
        bend = _bil(self.bend, iy, iz)[mid]
        arc = 4 * uu * (1 - uu)
        dface = np.minimum(uu, 1 - uu) * Lv[mid]
        bvm = bv[mid]
        # intacto: catenária; rompido: a ponta solta pende (gravidade), sem tensão que a sustente
        sag = s.sag * kv * Lv[mid] ** 2 * arc * (1 - 0.6 * bvm) + s.droop * bvm * 0.12 * (dface / 0.1) ** 1.3
        gdir = Bm - Am
        gdir /= np.linalg.norm(gdir, axis=1, keepdims=True) + 1e-9
        side = np.cross(gdir, DOWN)
        side /= np.linalg.norm(side, axis=1, keepdims=True) + 1e-9
        out[mid] = (1 - uu)[:, None] * Am + uu[:, None] * Bm + sag[:, None] * DOWN + (bend * Lv[mid] * arc)[:, None] * side
        used = np.unique(f)
        remap = np.full(nv, -1, np.int64)
        remap[used] = np.arange(len(used))
        vv = out[used]
        ff = remap[f].astype(np.int32)
        if len(ff) == 0:
            return None
        vv = laplacian_smooth(vv, ff, 2, 0.5)
        return vv, ff, smooth_normals(vv, ff)


class Filling:
    def __init__(self, model, transforms=None, seed: int = 11):
        self.m = model
        ys = np.arange(-0.72, 0.68, HS, dtype=np.float32)
        zs = np.arange(0.03, 0.41, HS, dtype=np.float32)
        Y, Z = np.meshgrid(ys, zs, indexing="ij")
        F = model.fracture(Y, Z)
        core0 = model.core_sdf(F, Y, Z)
        dl = [-(NEXT - k) * DEXT for k in range(NEXT)] + [(k + 1) * DEXT for k in range(NEXT)]
        core_ext = [model.core_sdf(F + d, Y, Z) for d in dl]
        marb = model.marble(F, Y, Z)
        self.phases = {sp.name: Phase(sp, F, Y, Z, core0, core_ext, marb) for sp in (NUT, NIN)}
        if transforms is not None:
            # nenhum fio pode estar no meio da ruptura no quadro final: quem romperia perto do fim
            # rompe entre 0.74 e 0.84 (fim do momento do chocolate); os bem fortes seguem inteiros
            rng = np.random.default_rng(seed)
            for ph in self.phases.values():
                if ph.empty:
                    continue
                r_end = ph.theta_seeds(*transforms(1.0)) / ph.Sj
                for k in np.nonzero((r_end > 0.72) & (r_end < 1.15))[0]:
                    tb = rng.uniform(0.74, 0.84)
                    ph.Sj[k] = max(ph.theta_seeds(*transforms(tb))[k], 0.5)

    def build(self, ML: np.ndarray, MR: np.ndarray, tau: float):
        meshes = {}
        if tau < T_CRACK:
            return meshes, {}
        for name, ph in self.phases.items():
            if ph.empty:
                continue
            res = ph.build(ML, MR)
            if res is not None:
                meshes[name] = res
        return meshes, {}

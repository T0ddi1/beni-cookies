"""Monta a cena Mitsuba de um frame a partir da timeline (cookie, recheio, migalhas, luz, câmera)."""
from __future__ import annotations

import math
from pathlib import Path

import numpy as np

import render_core as rc
from common import CACHE, affine, read_ply, rot_x, rot_y, rot_z, smoothstep, write_ply
from cookie import CookieModel
from filling import Filling
from timeline import DESKTOP, MOBILE, T_CRACK, T_SPLIT, Profile, camera, cookie_world, dof, half_transform, lights

DOWN = np.array([0.0, -1.0, 0.0])
K = 7.0


def rodrigues(axis, ang):
    axis = axis / (np.linalg.norm(axis) + 1e-12)
    x, y, z = axis
    c, s = math.cos(ang), math.sin(ang)
    C = 1 - c
    return np.array([[c + x * x * C, x * y * C - z * s, x * z * C + y * s], [y * x * C + z * s, c + y * y * C, y * z * C - x * s], [z * x * C - y * s, z * y * C + x * s, c + z * z * C]])


class Crumbs:
    """Migalhas que nascem na fissura (de cima para baixo, acompanhando a propagação)."""

    def __init__(self, model: CookieModel, prof: Profile, seed: int = 5):
        rng = np.random.default_rng(seed)
        self.protos = sorted(p.name for p in CACHE.glob("crumb_*.ply"))
        items = []
        n = 15 if prof.name == "desktop" else 12
        for i in range(n):
            u = rng.random()
            ts = T_CRACK + 0.006 + 0.12 * u  # a fissura desce da borda de cima até a dobradiça
            y = float(np.clip(0.88 - 1.65 * u + rng.normal(0, 0.05), -0.9, 0.92))
            top = rng.random() < 0.82
            xg = float(model.fracture(np.array([y]), np.array([0.4]))[0])
            if top:
                z = float(model.top_height(np.array([xg]), np.array([y]))[0]) - rng.uniform(0.0, 0.025)
            else:
                z = rng.uniform(0.05, 0.25)
            x = xg + rng.normal(0, 0.012)
            side = -1 if rng.random() < 0.5 else 1
            big = i < 3
            size = rng.uniform(0.03, 0.044) if big else rng.uniform(0.014, 0.028)
            sp = 0.55 if big else 1.0
            v = np.array([side * rng.uniform(0.12, 0.5), rng.uniform(0.04, 0.42), rng.uniform(-0.3, 0.6)]) * sp
            if i in (5, 6):  # duas vêm na direção da câmera (desfoque em primeiro plano)
                v[2] = rng.uniform(2.2, 3.4)
                v[1] *= 0.5
                size *= 1.3
            if i in (8, 9):
                v[2] = -rng.uniform(1.2, 2.0)
            items.append(dict(local=np.array([x, y, z]), ts=ts, side=side, size=size, v=v, axis=rng.normal(size=3), w=rng.uniform(2, 8) * rng.choice([-1, 1]),
                              q0=rng.uniform(0, 6.28), proto=self.protos[i % len(self.protos)], choc=(i % 11 == 7)))
        self.items = items

    def instances(self, tau: float, ML, MR):
        out = []
        for it in self.items:
            if tau < it["ts"]:
                continue
            M = ML if it["side"] < 0 else MR
            dt = tau - it["ts"]
            k = 1.6
            drift = it["v"] * (1 - math.exp(-k * dt)) / k
            pos = it["_spawn"] + drift + DOWN * 0.9 * dt * dt
            R = rodrigues(it["axis"], it["q0"] + it["w"] * dt)
            S = np.diag([it["size"]] * 3)
            out.append((it, affine(R @ S, pos)))
        return out

    def resolve_spawns(self, transforms):
        for it in self.items:
            ML, MR = transforms(it["ts"])
            M = ML if it["side"] < 0 else MR
            it["_spawn"] = (M[:3, :3] @ it["local"]) + M[:3, 3]


class FrameBuilder:
    def __init__(self, prof: Profile):
        self.prof = prof
        self.model = CookieModel()
        self.tf = lambda tau: (half_transform(self.model, -1, tau, prof), half_transform(self.model, 1, tau, prof))
        self.fill = Filling(self.model, self.tf)
        self.crumbs = Crumbs(self.model, prof)
        self.crumbs.resolve_spawns(self.tf)
        self.out = CACHE / "frames" / prof.name
        self.out.mkdir(parents=True, exist_ok=True)

    def geometry(self, i: int, tau: float):
        """Gera e grava a malha do recheio deste frame. Retorna metadados (gotas)."""
        ML, MR = self.tf(tau)
        meshes, drops = self.fill.build(ML, MR, tau)
        for k in ("nut", "nin"):
            path = self.out / f"{i:03d}_{k}.ply"
            if k in meshes:
                v, f, n = meshes[k]
                write_ply(path, v, f, n)
            elif path.exists():
                path.unlink()
        rows = [(0.0 if t == "nut" else 1.0, *p, r, s) for t in ("nut", "nin") for (p, r, s) in drops.get(t, [])]
        np.save(self.out / f"{i:03d}_drops.npy", np.array(rows, np.float64).reshape(-1, 6))
        return meshes, drops

    def scene(self, i: int, tau: float, w: int, h: int):
        prof = self.prof
        ML, MR = self.tf(tau)
        cam, tgt = camera(tau, prof)
        center = 0.5 * (ML[:3, 3] + MR[:3, 3])
        focus = float(np.linalg.norm(cam - (tgt + np.array([0, 0, 0.15]))))
        L = lights(tau)
        sc = {
            "type": "scene",
            "integrator": rc.integrator(9),
            "sensor": rc.sensor(cam, tgt, prof.fov, w, h, focus, dof(tau)),
        }
        whole = tau < T_CRACK
        if whole:
            G = rc.to_world(cookie_world())
            sc["crust"] = {"type": "ply", "filename": str(CACHE / "dough_whole_crust.ply"), "bsdf": rc.mat_crust(), "to_world": G}
            for kind in ("gloss", "satin"):
                sc[f"chunks_{kind}"] = {"type": "ply", "filename": str(CACHE / f"chunks_whole_{kind}.ply"), "bsdf": rc.mat_chunk(kind), "to_world": G}
        else:
            for name, M in (("L", ML), ("R", MR)):
                tw = rc.to_world(M)
                sc[f"crust_{name}"] = {"type": "ply", "filename": str(CACHE / f"dough_{name}_crust.ply"), "bsdf": rc.mat_crust(), "to_world": tw}
                sc[f"crumb_{name}"] = {"type": "ply", "filename": str(CACHE / f"dough_{name}_crumb.ply"), "bsdf": rc.mat_crumb(), "to_world": tw}
                for kind in ("gloss", "satin"):
                    p = CACHE / f"chunks_{name}_{kind}.ply"
                    if p.exists():
                        sc[f"chunks_{name}_{kind}"] = {"type": "ply", "filename": str(p), "bsdf": rc.mat_chunk(kind), "to_world": tw}
            for k, mat in (("nut", rc.mat_nutella()), ("nin", rc.mat_ninho())):
                path = self.out / f"{i:03d}_{k}.ply"
                if path.exists():
                    sc[f"fill_{k}"] = {"type": "ply", "filename": str(path), "bsdf": mat}
            dpath = self.out / f"{i:03d}_drops.npy"
            if dpath.exists():
                for j, (t, x, y, z, r, s) in enumerate(np.load(dpath)):
                    M = affine(np.diag([r, r * s * 0.8, r]), [x, y, z])
                    sc[f"drop_{j}"] = {"type": "ply", "filename": str(CACHE / "drop.ply"), "to_world": rc.to_world(M), "bsdf": rc.mat_nutella() if t < 0.5 else rc.mat_ninho()}
            # migalhas
            for j, (it, M) in enumerate(self.crumbs.instances(tau, ML, MR)):
                bsdf = rc.mat_chunk("satin") if it["choc"] else rc.mat_dough()
                sc[f"crumbp_{j}"] = {"type": "ply", "filename": str(CACHE / it["proto"]), "bsdf": bsdf, "to_world": rc.to_world(M)}
        # iluminação de estúdio
        sc["key"] = rc.area_light((-4.4, 2.6, 1.8), (0, 0, 0), 1.2, 1.0, np.array([1.0, 0.84, 0.66]) * K * L["key"])
        sc["fill"] = rc.area_light((3.6, 0.6, 5.0), (0, 0, 0), 2.4, 2.4, np.array([1.0, 0.93, 0.84]) * K * L["fill"])
        sc["rimL"] = rc.area_light((-2.8, 2.4, -3.4), (0, 0, 0), 0.5, 2.0, np.array([1.0, 0.76, 0.48]) * K * L["rim"])
        sc["rimR"] = rc.area_light((3.0, 2.8, -2.8), (0, 0, 0), 0.5, 2.0, np.array([1.0, 0.8, 0.55]) * K * L["rim"] * 0.8)
        sc["top"] = rc.area_light((0.8, 5.5, 2.0), (0, 0, 0), 1.6, 1.6, np.array([1.0, 0.92, 0.82]) * K * L["top"])
        if L["back"] > 0.01:
            sc["back"] = rc.area_light((0.2, 0.9, -3.6), (0, 0.1, 0), 1.4, 1.0, np.array([1.0, 0.74, 0.46]) * K * L["back"])
        if L["under"] > 0.01:
            sc["under"] = rc.area_light((0.3, -3.6, 1.6), (0, -0.2, 0), 1.6, 0.8, np.array([1.0, 0.7, 0.45]) * K * L["under"])
        sc["amb"] = {"type": "constant", "radiance": {"type": "rgb", "value": [0.032, 0.025, 0.02]}}
        return sc

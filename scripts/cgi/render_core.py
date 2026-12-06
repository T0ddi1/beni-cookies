"""Renderização física (Mitsuba 3, path tracing) + denoise (Intel OIDN) + revelação (tone mapping)."""
from __future__ import annotations

import numpy as np
import mitsuba as mi
import pyoidn

mi.set_variant("scalar_rgb")
T = mi.ScalarTransform4f


from common import CACHE


def _bump(path, scale, inner):
    return {"type": "bumpmap", "tex": {"type": "bitmap", "filename": str(path), "raw": True, "filter_type": "bilinear"}, "scale": float(scale), "bsdf": inner}


def mat_crust(bump=1.0):
    inner = {
        "type": "principled",
        "base_color": {"type": "bitmap", "filename": str(CACHE / "crust_albedo.png"), "filter_type": "bilinear"},
        "roughness": {"type": "bitmap", "filename": str(CACHE / "crust_rough.png"), "raw": True, "filter_type": "bilinear"},
        "specular": 0.36,
    }
    return _bump(CACHE / "crust_bump.png", 0.0009 * bump, inner)


def mat_crumb(bump=1.0):
    inner = {
        "type": "principled",
        "base_color": {"type": "bitmap", "filename": str(CACHE / "crumb_albedo.png"), "filter_type": "bilinear"},
        "roughness": 0.8,
        "specular": 0.3,
    }
    return _bump(CACHE / "crumb_bump.png", 0.0014 * bump, inner)


def mat_dough():
    return {
        "type": "principled",
        "base_color": {"type": "mesh_attribute", "name": "vertex_color"},
        "roughness": 0.78,
        "specular": 0.3,
    }


def mat_chunk(kind="gloss"):
    if kind == "gloss":  # pedaço amolecido no forno: brilho suave
        return {
            "type": "principled",
            "base_color": {"type": "mesh_attribute", "name": "vertex_color"},
            "roughness": 0.36,
            "specular": 0.45,
            "clearcoat": 0.1,
            "clearcoat_gloss": 0.5,
        }
    return _bump(CACHE / "crust_bump.png", 0.00018, {  # pedaço picado: acetinado
        "type": "principled",
        "base_color": {"type": "mesh_attribute", "name": "vertex_color"},
        "roughness": 0.42,
        "specular": 0.44,
    })


def mat_nutella():
    return {
        "type": "principled",
        "base_color": {"type": "rgb", "value": [0.072, 0.027, 0.011]},
        "roughness": 0.2,
        "specular": 0.5,
        "clearcoat": 0.25,
        "clearcoat_gloss": 0.8,
    }


def mat_ninho():
    return {
        "type": "principled",
        "base_color": {"type": "rgb", "value": [0.68, 0.52, 0.32]},
        "roughness": 0.48,
        "specular": 0.45,
        "clearcoat": 0.12,
        "clearcoat_gloss": 0.6,
    }


def look(origin, target, up=(0, 1, 0)):
    return T().look_at(origin=list(map(float, origin)), target=list(map(float, target)), up=list(map(float, up)))


def area_light(pos, target, sx, sy, radiance):
    return {
        "type": "rectangle",
        "to_world": look(pos, target) @ T().scale([float(sx), float(sy), 1.0]),
        "emitter": {"type": "area", "radiance": {"type": "rgb", "value": [float(c) for c in radiance]}},
    }


def to_world(M: np.ndarray):
    return mi.ScalarTransform4f(M.astype(np.float64).tolist())


def render(scene_dict: dict, spp: int, seed: int = 0):
    scene = mi.load_dict(scene_dict)
    img = mi.render(scene, spp=spp, seed=seed)
    a = np.array(img, dtype=np.float32)
    # canais: R G B A | albedo RGB | normal XYZ
    return a


def develop(a: np.ndarray, exposure: float = 1.0, denoise: bool = True, grade: dict | None = None) -> np.ndarray:
    """Retorna RGBA float 0..1 (alpha reta, sRGB)."""
    rgb = a[..., :3]
    alpha = np.clip(a[..., 3:4], 0, 1)
    if denoise and a.shape[-1] >= 10:
        alb = np.ascontiguousarray(np.clip(a[..., 4:7], 0, 1))
        nrm = np.ascontiguousarray(a[..., 7:10])
        rgb = pyoidn.denoise(np.ascontiguousarray(rgb), albedo=alb, normal=nrm, hdr=True, quality="high")
        al = pyoidn.denoise(np.ascontiguousarray(np.repeat(alpha, 3, -1)), hdr=False, quality="high")[..., :1]
        alpha = np.clip(al, 0, 1)
    rgb = np.maximum(rgb, 0)
    # cor premultiplicada -> reta
    straight = np.where(alpha > 1e-4, rgb / np.maximum(alpha, 1e-4), 0)
    x = straight * exposure
    g = grade or {}
    # curva fílmica suave (Hable) normalizada
    def hable(v):
        A, B, Cc, D, E, F = 0.22, 0.30, 0.10, 0.20, 0.01, 0.30
        return ((v * (A * v + Cc * B) + D * E) / (v * (A * v + B) + D * F)) - E / F
    W = g.get("white", 6.0)
    y = hable(x * 2.0) / hable(np.float32(W))
    # contraste e calor nas sombras
    lum = (y * np.array([0.2126, 0.7152, 0.0722], np.float32)).sum(-1, keepdims=True)
    sat = g.get("saturation", 0.97)
    y = lum + (y - lum) * sat
    warm = np.array(g.get("shadow_tint", [1.03, 1.0, 0.95]), np.float32)
    y = y * (warm + (1 - warm) * np.clip(lum * 2.5, 0, 1))
    y = np.clip(y, 0, 1)
    srgb = np.where(y <= 0.0031308, y * 12.92, 1.055 * np.power(y, 1 / 2.4) - 0.055)
    return np.concatenate([np.clip(srgb, 0, 1), alpha], -1).astype(np.float32)


def integrator(max_depth: int = 8):
    return {
        "type": "aov",
        "aovs": "alb:albedo,nn:sh_normal",
        "integrator": {"type": "path", "max_depth": max_depth, "hide_emitters": True},
    }


def sensor(origin, target, fov, w, h, focus, aperture, up=(0, 1, 0)):
    s = {
        "type": "thinlens" if aperture > 0 else "perspective",
        "fov": float(fov),
        "fov_axis": "x",
        "to_world": look(origin, target, up),
        "film": {"type": "hdrfilm", "width": int(w), "height": int(h), "pixel_format": "rgba", "rfilter": {"type": "box"}},
        "sampler": {"type": "independent"},
        "near_clip": 0.05,
    }
    if aperture > 0:
        s["aperture_radius"] = float(aperture)
        s["focus_distance"] = float(focus)
    return s

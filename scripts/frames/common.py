"""Utilitários compartilhados pelos renderizadores de frames (numpy + OpenCV + Pillow)."""
from __future__ import annotations

import math
import os
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent
SOURCE = ROOT / "source"
PUBLIC = ROOT.parent.parent / "public"


def load_rgb(name: str) -> np.ndarray:
    """Carrega uma imagem de source/ como float32 RGB 0..1."""
    im = Image.open(SOURCE / name).convert("RGB")
    return np.asarray(im).astype(np.float32) / 255.0


def save_webp(rgba: np.ndarray, path: Path, size: tuple[int, int] | None = None, quality: int = 80) -> None:
    """Salva RGBA float (straight alpha) 0..1 como WebP com transparência."""
    path.parent.mkdir(parents=True, exist_ok=True)
    arr = np.clip(rgba * 255.0 + 0.5, 0, 255).astype(np.uint8)
    im = Image.fromarray(arr, "RGBA")
    if size:
        im = im.resize(size, Image.LANCZOS)
    im.save(path, "WEBP", quality=quality, method=6, alpha_quality=85)


def smoothstep(e0: float, e1: float, x):
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3 - 2 * t)


def ease_in_out(t: float) -> float:
    t = min(max(t, 0.0), 1.0)
    return 0.5 - 0.5 * math.cos(math.pi * t)


def ease_out(t: float, k: float = 3.0) -> float:
    t = min(max(t, 0.0), 1.0)
    return 1 - (1 - t) ** k


def fbm1d(n: int, rng: np.random.Generator, octaves: int = 5, base: float = 3.0) -> np.ndarray:
    """Ruído 1D suave (soma de senoides com fases aleatórias), saída aprox. -1..1."""
    x = np.linspace(0, 1, n, dtype=np.float32)
    out = np.zeros(n, np.float32)
    amp, freq, total = 1.0, base, 0.0
    for _ in range(octaves):
        out += amp * np.sin(2 * math.pi * (freq * x + rng.random()))
        total += amp
        amp *= 0.5
        freq *= 2.1
    return out / total


def premultiply(rgba: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    out[..., :3] *= out[..., 3:4]
    return out


def unpremultiply(rgba: np.ndarray) -> np.ndarray:
    out = rgba.copy()
    a = np.maximum(out[..., 3:4], 1e-6)
    out[..., :3] = np.where(out[..., 3:4] > 1e-6, out[..., :3] / a, 0)
    return out


def over(dst_pm: np.ndarray, src_pm: np.ndarray) -> np.ndarray:
    """Composição 'over' com alpha pré-multiplicado."""
    return src_pm + dst_pm * (1 - src_pm[..., 3:4])


def warp_pm(src_pm: np.ndarray, M: np.ndarray, size: tuple[int, int]) -> np.ndarray:
    return cv2.warpAffine(src_pm, M, size, flags=cv2.INTER_LINEAR, borderMode=cv2.BORDER_CONSTANT, borderValue=0)


def rot_matrix(cx: float, cy: float, deg: float, tx: float, ty: float, sx: float = 1.0) -> np.ndarray:
    """Matriz afim: escala x (sx) e rotação em torno de (cx,cy), depois translação."""
    a = math.radians(deg)
    c, s = math.cos(a), math.sin(a)
    # T(cx+tx, cy+ty) * R * S * T(-cx,-cy)
    m = np.array([[c * sx, -s, 0], [s * sx, c, 0]], np.float32)
    m[:, 2] = np.array([cx + tx, cy + ty]) - m[:, :2] @ np.array([cx, cy])
    return m


def match_color(src: np.ndarray, ref: np.ndarray, mask_src=None, mask_ref=None, strength: float = 1.0) -> np.ndarray:
    """Transferência de cor simples (média/desvio em Lab)."""
    s_lab = cv2.cvtColor(src, cv2.COLOR_RGB2LAB)
    r_lab = cv2.cvtColor(ref, cv2.COLOR_RGB2LAB)
    sm = s_lab[mask_src] if mask_src is not None else s_lab.reshape(-1, 3)
    rm = r_lab[mask_ref] if mask_ref is not None else r_lab.reshape(-1, 3)
    out = (s_lab - sm.mean(0)) / (sm.std(0) + 1e-6) * rm.std(0) + rm.mean(0)
    out = s_lab * (1 - strength) + out * strength
    return np.clip(cv2.cvtColor(out.astype(np.float32), cv2.COLOR_LAB2RGB), 0, 1)


def draw_tube(layer_pm: np.ndarray, pts: np.ndarray, radii: np.ndarray, dark, base, light, spec_alpha: float = 0.85) -> None:
    """Desenha um 'tubo' brilhante (fio de recheio) com sombreamento em camadas.

    layer_pm: RGBA float pré-multiplicado (desenha opaco).
    pts: (N,2) pontos densos; radii: (N,) raio em px.
    """
    H, W = layer_pm.shape[:2]
    pad = int(radii.max() + 6) if len(radii) else 6
    x0 = max(0, int(pts[:, 0].min()) - pad)
    y0 = max(0, int(pts[:, 1].min()) - pad)
    x1 = min(W, int(pts[:, 0].max()) + pad)
    y1 = min(H, int(pts[:, 1].max()) + pad)
    if x1 <= x0 or y1 <= y0:
        return
    full = layer_pm
    layer_pm = full[y0:y1, x0:x1]
    pts = pts - np.array([x0, y0])
    h, w = layer_pm.shape[:2]
    steps = 12
    for k in range(steps):
        f = 1.0 - k / steps * 0.9
        t = k / (steps - 1)
        col = np.array(dark) * (1 - t) + np.array(base) * t
        tmp = np.zeros((h, w), np.uint8)
        off = np.array([-0.2, -0.26]) * t
        for (x, y), r in zip(pts, radii):
            rr = r * f
            if rr < 0.4:
                continue
            cx, cy = x + off[0] * r, y + off[1] * r
            cv2.circle(tmp, (int(round(cx * 4)), int(round(cy * 4))), max(1, int(rr * 4)), 255, -1, cv2.LINE_AA, shift=2)
        a = tmp.astype(np.float32)[..., None] / 255.0
        layer_pm[..., :3] = layer_pm[..., :3] * (1 - a) + col * a
        layer_pm[..., 3:4] = layer_pm[..., 3:4] * (1 - a) + a
    # brilho especular
    tmp = np.zeros((h, w), np.uint8)
    for (x, y), r in zip(pts, radii):
        if r < 1.2:
            continue
        cx, cy = x - 0.38 * r, y - 0.42 * r
        cv2.circle(tmp, (int(round(cx * 4)), int(round(cy * 4))), max(1, int(r * 0.2 * 4)), 255, -1, cv2.LINE_AA, shift=2)
    a = cv2.GaussianBlur(tmp, (0, 0), 1.2).astype(np.float32)[..., None] / 255.0 * spec_alpha
    layer_pm[..., :3] = layer_pm[..., :3] * (1 - a) + np.array(light) * a * 1.0


def bezier(p0, p1, p2, n: int) -> np.ndarray:
    t = np.linspace(0, 1, n)[:, None]
    p0, p1, p2 = map(np.asarray, (p0, p1, p2))
    return (1 - t) ** 2 * p0 + 2 * (1 - t) * t * p1 + t ** 2 * p2


def irregular_polygon(rng: np.random.Generator, r: float, n: int | None = None, jag: float = 0.35) -> np.ndarray:
    n = n or int(rng.integers(7, 13))
    ang = np.sort(rng.random(n)) * 2 * math.pi
    rad = r * (1 - jag + jag * 2 * rng.random(n))
    return np.stack([np.cos(ang) * rad, np.sin(ang) * rad], 1)


def make_crumb(rng: np.random.Generator, tex: np.ndarray, size: float, choc: bool = False) -> np.ndarray:
    """Gera um sprite RGBA (straight alpha) de migalha ou lasca de chocolate."""
    S = int(size * 2 + 8)
    poly = irregular_polygon(rng, size, jag=0.45 if not choc else 0.3) + S / 2
    mask = np.zeros((S * 4, S * 4), np.uint8)
    cv2.fillPoly(mask, [np.round(poly * 4).astype(np.int32)], 255, cv2.LINE_AA)
    mask = cv2.resize(mask, (S, S), interpolation=cv2.INTER_AREA).astype(np.float32) / 255.0
    yy, xx = np.mgrid[0:S, 0:S].astype(np.float32)
    nx, ny = (xx - S / 2) / max(size, 1), (yy - S / 2) / max(size, 1)
    shade = np.clip(1.0 - 0.35 * (nx + ny) * 0.7, 0.6, 1.25)
    if choc:
        base = np.array([0.24, 0.12, 0.07]) * (0.85 + 0.3 * rng.random())
        rgb = np.ones((S, S, 3), np.float32) * base
        rgb *= shade[..., None]
        spec = np.exp(-(((nx + 0.35) ** 2 + (ny + 0.4) ** 2) / 0.05))
        rgb += spec[..., None] * np.array([0.55, 0.42, 0.36])
    else:
        th, tw = tex.shape[:2]
        x0 = int(rng.integers(0, max(1, tw - S)))
        y0 = int(rng.integers(0, max(1, th - S)))
        patch = tex[y0:y0 + S, x0:x0 + S]
        if patch.shape[:2] != (S, S):
            patch = cv2.resize(tex, (S, S))
        rgb = patch * shade[..., None]
        # borda levemente tostada
        edge = mask - cv2.erode(mask, np.ones((3, 3), np.uint8))
        rgb = rgb * (1 - 0.35 * edge[..., None])
    return np.dstack([np.clip(rgb, 0, 1), mask]).astype(np.float32)


def paste_sprite(canvas_pm: np.ndarray, sprite: np.ndarray, x: float, y: float, angle: float, scale: float,
                 alpha: float = 1.0, blur: float = 0.0) -> None:
    """Cola sprite (straight alpha) centrado em (x,y) com rotação/escala, opcional desfoque."""
    h, w = sprite.shape[:2]
    pm = premultiply(sprite)
    M = cv2.getRotationMatrix2D((w / 2, h / 2), angle, scale)
    M[0, 2] += x - w / 2
    M[1, 2] += y - h / 2
    H, W = canvas_pm.shape[:2]
    # recorte local para performance
    rad = int(max(w, h) * scale * 0.75 + blur * 3 + 4)
    x0, y0 = int(x) - rad, int(y) - rad
    x1, y1 = int(x) + rad, int(y) + rad
    if x1 < 0 or y1 < 0 or x0 >= W or y0 >= H:
        return
    cx0, cy0, cx1, cy1 = max(0, x0), max(0, y0), min(W, x1), min(H, y1)
    M2 = M.copy()
    M2[0, 2] -= cx0
    M2[1, 2] -= cy0
    patch = cv2.warpAffine(pm, M2, (cx1 - cx0, cy1 - cy0), flags=cv2.INTER_LINEAR, borderValue=0)
    if blur > 0.3:
        patch = cv2.GaussianBlur(patch, (0, 0), blur)
    patch *= alpha
    region = canvas_pm[cy0:cy1, cx0:cx1]
    canvas_pm[cy0:cy1, cx0:cx1] = patch + region * (1 - patch[..., 3:4])


def out_dir(*parts: str) -> Path:
    p = PUBLIC.joinpath(*parts)
    p.mkdir(parents=True, exist_ok=True)
    return p


def clean_dir(p: Path) -> None:
    if p.exists():
        for f in p.iterdir():
            if f.is_file():
                os.remove(f)

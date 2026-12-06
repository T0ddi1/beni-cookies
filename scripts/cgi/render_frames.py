"""Renderiza a sequência de frames da abertura do cookie.

Uso:
  python render_frames.py preview desktop 0.1 0.35 0.5 ...   (frames avulsos em preview/, resolução reduzida)
  python render_frames.py geometry desktop 120              (pré-calcula o recheio de todos os frames, em paralelo)
  python render_frames.py render desktop 120 [spp]          (renderiza, faz denoise e grava PNG em cache/out/)
  python render_frames.py export desktop 120                (gera os WebP em public/frames/cookie/<perfil>/)
"""
from __future__ import annotations

import sys
import time
from concurrent.futures import ProcessPoolExecutor
from pathlib import Path

import numpy as np
from PIL import Image

from common import CACHE, PUBLIC, ROOT
from timeline import DESKTOP, MOBILE

PROFILES = {"desktop": DESKTOP, "mobile": MOBILE}
_FB = None


def _fb(name):
    global _FB
    if _FB is None or _FB.prof.name != name:
        from scene import FrameBuilder

        _FB = FrameBuilder(PROFILES[name])
    return _FB


def _geom_job(args):
    name, i, tau = args
    t = time.time()
    _fb(name).geometry(i, tau)
    return i, time.time() - t


def taus(n):
    return np.linspace(0.0, 1.0, n)


def render_one(name, i, tau, w, h, spp, out_path, exposure=1.0):
    import render_core as rc

    fb = _fb(name)
    a = rc.render(fb.scene(i, tau, w, h), spp, seed=i)
    rgba = rc.develop(a, exposure=exposure)
    out_path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray((rgba * 255 + 0.5).astype(np.uint8), "RGBA").save(out_path)
    return rgba


def write_version():
    """Nova versão dos quadros (?v=) para o cache dos navegadores pegar os arquivos novos."""
    from datetime import datetime

    v = datetime.now().strftime("%Y%m%d%H%M")
    path = ROOT.parent.parent / "src" / "lib" / "frames-version.ts"
    txt = path.read_text(encoding="utf-8")
    import re

    path.write_text(re.sub(r'FRAMES_VERSION = "[^"]*"', f'FRAMES_VERSION = "{v}"', txt), encoding="utf-8")
    print(f"versão dos quadros: {v}")


def composite(rgba, bg):
    al = rgba[..., 3:4]
    return (rgba[..., :3] * al + np.array(bg, np.float32) / 255 * (1 - al))


def main():
    mode, name = sys.argv[1], sys.argv[2]
    prof = PROFILES[name]
    if mode == "preview":
        scale = 0.5
        w, h = int(prof.width * scale), int(prof.height * scale)
        for k, tv in enumerate(map(float, sys.argv[3:])):
            t = time.time()
            fb = _fb(name)
            fb.geometry(900 + k, tv)
            tg = time.time() - t
            rgba = render_one(name, 900 + k, tv, w, h, 24, ROOT / "preview" / f"{name}_{tv:.3f}.png")
            img = composite(rgba, (30, 18, 12))
            Image.fromarray((img * 255 + 0.5).astype(np.uint8)).save(ROOT / "preview" / f"{name}_{tv:.3f}_bg.png")
            print(f"t={tv:.3f} geometria {tg:.1f}s total {time.time()-t:.1f}s", flush=True)
    elif mode == "geometry":
        n = int(sys.argv[3])
        jobs = [(name, i, float(tv)) for i, tv in enumerate(taus(n))]
        workers = int(sys.argv[4]) if len(sys.argv) > 4 else 6
        t = time.time()
        with ProcessPoolExecutor(workers) as ex:
            for i, dt in ex.map(_geom_job, jobs):
                print(f"geom {i} {dt:.1f}s", flush=True)
        print(f"geometria total {time.time()-t:.0f}s")
    elif mode == "render":
        n = int(sys.argv[3])
        spp = int(sys.argv[4]) if len(sys.argv) > 4 else 64
        only = set(map(int, sys.argv[5].split(","))) if len(sys.argv) > 5 else None
        out = CACHE / "out" / name
        for i, tv in enumerate(taus(n)):
            if only and i not in only:
                continue
            p = out / f"{i:03d}.png"
            if p.exists() and not only:
                continue
            t = time.time()
            render_one(name, i, float(tv), prof.width, prof.height, spp, p)
            print(f"frame {i} t={tv:.3f} {time.time()-t:.1f}s", flush=True)
    elif mode == "export":
        n = int(sys.argv[3])
        src = CACHE / "out" / name
        dst = PUBLIC / "frames" / "cookie" / name
        dst.mkdir(parents=True, exist_ok=True)
        for old in dst.glob("*.webp"):
            old.unlink()
        total = 0
        for i in range(n):
            im = Image.open(src / f"{i:03d}.png")
            p = dst / f"{i + 1:03d}.webp"
            im.save(p, "WEBP", quality=84 if name == "desktop" else 80, method=6, alpha_quality=90)
            total += p.stat().st_size
        print(f"{n} frames, {total / 1e6:.1f} MB")
        # pôsteres (movimento reduzido / pré-visualização)
        tag = "" if name == "desktop" else "-mobile"
        Image.open(src / f"{0:03d}.png").save(dst.parent / f"poster-inteiro{tag}.webp", "WEBP", quality=86, method=6, alpha_quality=90)
        k = int(round(0.6 * (n - 1)))  # fios de chocolate ainda ligando as metades
        Image.open(src / f"{k:03d}.png").save(dst.parent / f"poster-aberto{tag}.webp", "WEBP", quality=86, method=6, alpha_quality=90)
        write_version()


if __name__ == "__main__":
    main()

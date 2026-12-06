"""Gera imagens estáticas otimizadas: logo transparente, fotos do cardápio, partículas e imagem OG.

Uso: python scripts/frames/make_assets.py
"""
from __future__ import annotations

import cv2
import numpy as np
from PIL import Image, ImageFilter

from common import PUBLIC, SOURCE

IMG = PUBLIC / "images"
IMG.mkdir(parents=True, exist_ok=True)


def save(im: Image.Image, name: str, q: int = 82) -> None:
    im.save(IMG / name, "WEBP", quality=q, method=6)


# ------------------------------------------------------------------ logo
logo = np.asarray(Image.open(SOURCE / "logo.png").convert("RGB")).astype(np.float32) / 255
bg = np.array([0.99, 0.87, 0.75])  # pêssego do círculo
ink = np.array([0.6, 0.38, 0.22])  # marrom da marca
dist_bg = np.linalg.norm(logo - bg, axis=2)
alpha = np.clip((dist_bg - 0.12) / 0.25, 0, 1)
ys, xs = np.where(alpha > 0.5)
# remove a borda externa do círculo (pixels brancos fora)
inside = (np.hypot(np.arange(640)[None, :] - 320, np.arange(640)[:, None] - 320) < 300)
alpha *= inside
ys, xs = np.where(alpha > 0.5)
x0, x1, y0, y1 = xs.min() - 6, xs.max() + 6, ys.min() - 6, ys.max() + 6
rgb = logo[y0:y1, x0:x1]
a = alpha[y0:y1, x0:x1]
mark = np.dstack([rgb, a])
Image.fromarray((mark * 255).astype(np.uint8), "RGBA").save(IMG / "logo-beni.png", optimize=True)
cream = np.dstack([np.ones_like(rgb) * np.array([0.98, 0.93, 0.85]), a])
Image.fromarray((cream * 255).astype(np.uint8), "RGBA").save(IMG / "logo-beni-creme.png", optimize=True)
# ícone (logo circular original)
ic = Image.open(SOURCE / "logo.png").convert("RGBA")
m = Image.new("L", ic.size, 0)
from PIL import ImageDraw  # noqa: E402

ImageDraw.Draw(m).ellipse((8, 8, 632, 632), fill=255)
ic.putalpha(m)
ic.resize((512, 512), Image.LANCZOS).save(PUBLIC.parent / "src" / "app" / "icon.png", optimize=True)
ic.resize((180, 180), Image.LANCZOS).save(PUBLIC.parent / "src" / "app" / "apple-icon.png", optimize=True)

# ------------------------------------------------------------------ fotos do cardápio
beni = Image.open(SOURCE / "beni-ninho-nutella.png").convert("RGB").crop((40, 430, 700, 1090))
save(beni.resize((800, 800), Image.LANCZOS), "beni-ninho-nutella.webp")
maos = Image.open(SOURCE / "provisorio-cookie-maos.png").convert("RGB")
save(maos.resize((900, 1195), Image.LANCZOS), "provisorio-cookie-maos.webp")
save(maos.crop((0, 150, 904, 1054)).resize((800, 800), Image.LANCZOS), "provisorio-cookie-maos-quadrado.webp")
rend = Image.open(SOURCE / "provisorio-cookie-render.png").convert("RGB")
save(rend.crop((700, 400, 1400, 1100)).resize((800, 800), Image.LANCZOS), "provisorio-cookie-gotas.webp")
save(rend.resize((1200, 1200), Image.LANCZOS), "provisorio-cookie-render.webp", 78)
ct = Image.open(SOURCE / "provisorio-cookietone.png").convert("RGB")
save(ct, "provisorio-cookietone.webp", 86)
save(ct.crop((90, 60, 560, 530)).resize((800, 800), Image.LANCZOS), "provisorio-cookietone-quadrado.webp", 84)

# ------------------------------------------------------------------ Open Graph
og = Image.new("RGB", (1200, 630), (243, 231, 214))
glow = Image.new("L", (1200, 630), 0)
ImageDraw.Draw(glow).ellipse((620, 40, 1240, 660), fill=140)
glow = glow.filter(ImageFilter.GaussianBlur(90))
og.paste(Image.new("RGB", (1200, 630), (226, 178, 120)), (0, 0), glow)
try:
    poster = Image.open(PUBLIC / "frames" / "cookie" / "poster-aberto.webp").convert("RGBA")
    poster = poster.resize((720, 495), Image.LANCZOS)
    og.paste(poster, (500, 60), poster)
except FileNotFoundError:
    pass
lg = Image.open(IMG / "logo-beni.png")
lg = lg.resize((int(lg.width * 1.0), int(lg.height * 1.0)), Image.LANCZOS)
og.paste(lg, (70, 315 - lg.height // 2), lg)
og.save(IMG / "og-beni-cookies.jpg", "JPEG", quality=86)
print("ok")

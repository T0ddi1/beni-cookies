"""Timeline cinematográfica determinística: tudo é função do progresso τ ∈ [0, 1].

Momentos:
  0.00–0.14  Desejo       cookie inteiro, luz suave
  0.14–0.30  Aproximação  câmera se aproxima da textura, luz fica dramática
  0.30–0.40  Tensão       fissura abre a partir da borda de cima (dobradiça na borda de baixo)
  0.40–0.58  Revelação    metades se separam com rotações assimétricas
  0.58–0.84  Chocolate    recheio se estica, afina e rompe fio a fio
  0.84–1.00  Clímax       composição final, migalhas suspensas, últimas gotas
"""
from __future__ import annotations

import math
from dataclasses import dataclass

import numpy as np

from common import affine, ease_in_out, ease_out, lerp, rot_x, rot_y, rot_z, seg

T_CRACK = 0.30
T_SPLIT = 0.395
TILT = math.radians(-36)  # cookie inclinado para trás (vemos o topo e a espessura)


@dataclass
class Profile:
    name: str
    width: int
    height: int
    fov: float
    sep: float  # separação máxima entre as metades
    yaw_l: float
    yaw_r: float
    cam_far: tuple  # (x, y, z) câmera no início
    cam_near: tuple  # aproximação
    cam_open: tuple  # metades abertas
    cam_end: tuple
    target_y: float = 0.02
    fold: float = 26.0  # abertura tipo livro em torno da linha da ruptura (mostra as faces)


DESKTOP = Profile(
    "desktop", 1440, 990, 30.0, sep=0.52, yaw_l=17.0, yaw_r=12.0,
    cam_far=(0.18, 0.5, 6.5), cam_near=(-0.12, 0.4, 5.75), cam_open=(0.05, 0.3, 6.55), cam_end=(-0.06, 0.26, 6.45),
)
MOBILE = Profile(
    "mobile", 760, 1000, 34.0, sep=0.48, yaw_l=17.0, yaw_r=12.0,
    cam_far=(0.1, 0.45, 5.0), cam_near=(-0.08, 0.38, 4.6), cam_open=(0.02, 0.18, 6.2), cam_end=(-0.04, 0.16, 6.0),
)


def hinge_point(model, side):
    y = -0.93
    return np.array([float(model.fracture(np.array([y]), np.array([0.05]))[0]), y, 0.05])


def cookie_world():
    """Cookie local -> mundo (inclinação)."""
    return affine(rot_x(TILT), [0, 0.0, 0])


def half_transform(model, side: int, tau: float, prof: Profile) -> np.ndarray:
    """Matriz 4x4 (local do cookie -> mundo) para a metade side=-1 (esq.) ou +1 (dir.)."""
    G = cookie_world()
    # 1) tensão: abertura em "V" com dobradiça na borda de baixo + dobra para trás
    k_t = ease_in_out(seg(tau, T_CRACK, T_SPLIT + 0.03))
    H = hinge_point(model, side)
    a_v = math.radians(2.6) * k_t * (-side)
    a_f = math.radians(3.4) * k_t * side
    M_v = affine(np.eye(3), H) @ affine(rot_z(a_v), [0, 0, 0]) @ affine(np.eye(3), -H)
    hf = np.array([float(model.fracture(np.array([0.0]), np.array([0.0]))[0]), 0.0, 0.0])
    M_f = affine(np.eye(3), hf) @ affine(rot_y(a_f), [0, 0, 0]) @ affine(np.eye(3), -hf)
    local = M_f @ M_v

    # 2) separação: rápida no início, desacelera (câmera lenta)
    u = seg(tau, T_SPLIT, 1.0)
    s = 1 - (1 - u) ** 1.3
    s = 0.9 * s + 0.1 * u  # desacelera sem parar (deriva lenta no clímax)
    asym = 0.08 * side
    d = prof.sep * s
    pivot_local = np.array([0.45 * side, 0.0, 0.22])
    P = (G @ np.append(pivot_local, 1))[:3]
    yaw = math.radians(prof.yaw_l if side < 0 else prof.yaw_r) * (s ** 0.85) * (side)
    roll = math.radians(4.5 if side < 0 else -3.2) * s
    pitch = math.radians(-3.0 if side < 0 else 4.0) * s
    R = rot_y(yaw) @ rot_z(roll) @ rot_x(pitch)
    off = np.array([side * d * 0.5 * (1 + asym), (0.045 if side < 0 else -0.035) * s, (0.07 if side < 0 else -0.05) * s])
    M_r = affine(np.eye(3), P + off) @ affine(R, [0, 0, 0]) @ affine(np.eye(3), -P)
    # dobra em torno de um eixo paralelo à ruptura: as faces internas giram para a câmera
    ha = np.array([float(model.fracture(np.array([0.0]), np.array([0.2]))[0]), 0.0, 0.08])
    beta = math.radians(prof.fold * (1.0 if side < 0 else 0.85)) * (s ** 0.9) * side
    M_fold = affine(np.eye(3), ha) @ affine(rot_y(beta), [0, 0, 0]) @ affine(np.eye(3), -ha)
    return M_r @ G @ M_fold @ local


def camera(tau: float, prof: Profile):
    a = ease_in_out(seg(tau, 0.06, 0.32))
    b = ease_in_out(seg(tau, 0.36, 0.72))
    c = ease_in_out(seg(tau, 0.7, 1.0))
    p = lerp(np.array(prof.cam_far), np.array(prof.cam_near), a)
    p = lerp(p, np.array(prof.cam_open), b)
    p = lerp(p, np.array(prof.cam_end), c)
    # órbita lenta para paralaxe
    p = p + np.array([0.12 * math.sin(tau * math.pi * 1.2), 0.03 * math.sin(tau * math.pi * 2.0), 0])
    target = np.array([0.0, prof.target_y - 0.03 * b, 0.0])
    return p, target


def lights(tau: float):
    """Intensidades: luz suave de produto -> estúdio dramático."""
    d = ease_in_out(seg(tau, 0.1, 0.42))
    return dict(
        key=lerp(1.6, 2.1, d),
        fill=lerp(0.12, 0.04, d) + 0.05 * ease_in_out(seg(tau, 0.4, 0.6)),
        top=lerp(0.4, 0.14, d),
        rim=lerp(0.75, 1.9, d),
        under=lerp(0.0, 0.35, d),
        back=lerp(0.0, 1.6, ease_in_out(seg(tau, 0.36, 0.55))),
    )


def dof(tau: float):
    return lerp(0.012, 0.042, ease_in_out(seg(tau, 0.25, 0.6)))

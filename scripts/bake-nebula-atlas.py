#!/usr/bin/env python3
"""
烘焙詹姆斯·韦伯太空望远镜（JWST）级深空星云与超深场星系贴图集：
1. public/cosmic/nebula_pillars_atlas.webp (1024x1024 RGBA, 2x2 共 4 幅 512x512 创世之柱/船底座宇宙悬崖星云)
2. public/cosmic/deep_field_galaxies.webp (1024x1024 RGBA, 4x4 共 16 幅 256x256 哈勃/韦伯级真实星系与星云形态)

仅依赖 numpy 与 PIL，无外网请求，确定性随机种子可复现。
"""

from __future__ import annotations

import math
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "public" / "cosmic"


def smoothstep(e0: float | np.ndarray, e1: float | np.ndarray, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def make_gradient_lattice(rng: np.random.Generator, size: int = 256) -> tuple[np.ndarray, np.ndarray]:
    angles = rng.uniform(0.0, 2.0 * math.pi, (size, size)).astype(np.float32)
    return np.cos(angles).astype(np.float32), np.sin(angles).astype(np.float32)


def perlin2d(x: np.ndarray, y: np.ndarray, gx: np.ndarray, gy: np.ndarray) -> np.ndarray:
    size = gx.shape[0]
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    fx = x - x0
    fy = y - y0

    ix0 = np.mod(x0, size)
    iy0 = np.mod(y0, size)
    ix1 = np.mod(x0 + 1, size)
    iy1 = np.mod(y0 + 1, size)

    ux = fx * fx * fx * (fx * (fx * 6.0 - 15.0) + 10.0)
    uy = fy * fy * fy * (fy * (fy * 6.0 - 15.0) + 10.0)

    n00 = gx[iy0, ix0] * fx + gy[iy0, ix0] * fy
    n10 = gx[iy0, ix1] * (fx - 1.0) + gy[iy0, ix1] * fy
    n01 = gx[iy1, ix0] * fx + gy[iy1, ix0] * (fy - 1.0)
    n11 = gx[iy1, ix1] * (fx - 1.0) + gy[iy1, ix1] * (fy - 1.0)

    nx0 = n00 + ux * (n10 - n00)
    nx1 = n01 + ux * (n11 - n01)
    return np.clip((nx0 + uy * (nx1 - nx0)) * 1.4142, -1.0, 1.0)


def fbm2d(
    x: np.ndarray,
    y: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    octaves: int = 5,
    lacunarity: float = 2.07,
    gain: float = 0.52,
    offset_seed: float = 0.0,
) -> np.ndarray:
    """多尺度旋转八度 FBM，输出范围约 [0, 1]。"""
    total = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    norm = 0.0
    px = x + offset_seed * 13.7
    py = y - offset_seed * 9.3
    cos_a, sin_a = 0.8, 0.6

    for _ in range(octaves):
        total += amp * (perlin2d(px, py, gx, gy) * 0.5 + 0.5)
        norm += amp
        nx = (px * cos_a - py * sin_a) * lacunarity + 7.13
        ny = (px * sin_a + py * cos_a) * lacunarity + 11.47
        px, py = nx, ny
        amp *= gain
    return np.clip(total / max(1e-6, norm), 0.0, 1.0)


def ridged_fbm2d(
    x: np.ndarray,
    y: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    octaves: int = 6,
    lacunarity: float = 2.11,
    gain: float = 0.54,
    sharpness: float = 2.0,
    offset_seed: float = 0.0,
) -> np.ndarray:
    """Ridged Multifractal FBM，生成丝缕状发光星云细丝与锋面脊线。"""
    total = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    weight = 1.0
    norm = 0.0
    px = x + offset_seed * 17.3
    py = y + offset_seed * 5.9
    cos_a, sin_a = 0.8, 0.6

    for _ in range(octaves):
        n = perlin2d(px, py, gx, gy)
        sig = np.power(np.clip(1.0 - np.abs(n), 0.0, 1.0), sharpness) * weight
        weight = np.clip(sig * 1.85, 0.15, 1.0)
        total += amp * sig
        norm += amp
        nx = (px * cos_a - py * sin_a) * lacunarity + 13.1
        ny = (px * sin_a + py * cos_a) * lacunarity + 4.7
        px, py = nx, ny
        amp *= gain
    return np.clip(total / max(1e-6, norm), 0.0, 1.0)


def aces_filmic(rgb: np.ndarray) -> np.ndarray:
    return np.clip((rgb * (2.51 * rgb + 0.03)) / (rgb * (2.43 * rgb + 0.59) + 0.14), 0.0, 1.0)


def add_jwst_stars(
    rgb: np.ndarray,
    alpha: np.ndarray,
    u: np.ndarray,
    v: np.ndarray,
    rng: np.random.Generator,
    edge_mask: np.ndarray,
    count: int = 16,
    bias_points: list[tuple[float, float]] | None = None,
) -> None:
    """在星云电离腔体或星系造星区镶嵌韦伯六芒衍射星芒亮星。"""
    for i in range(count):
        if bias_points and i < len(bias_points):
            cx, cy = bias_points[i]
            cx += float(rng.uniform(-0.07, 0.07))
            cy += float(rng.uniform(-0.07, 0.07))
        else:
            ang = float(rng.uniform(0.0, 2.0 * math.pi))
            rad = float(rng.uniform(0.05, 0.55))
            cx = rad * math.cos(ang)
            cy = rad * math.sin(ang)

        dx = u - cx
        dy = v - cy
        r = np.hypot(dx, dy)
        is_bright = i < 4
        size = float(rng.uniform(0.015, 0.025) if is_bright else rng.uniform(0.005, 0.011))
        core = np.exp(-((r / (size * 0.46)) ** 2)) * (1.75 if is_bright else 1.1)
        halo = np.exp(-((r / (size * 2.5)) ** 1.35)) * (0.48 if is_bright else 0.18)

        spikes = np.zeros_like(r)
        if is_bright:
            for k in range(3):
                a = k * (math.pi / 3.0) + 0.22
                ca, sa = math.cos(a), math.sin(a)
                along = np.abs(dx * ca + dy * sa)
                perp = np.abs(-dx * sa + dy * ca)
                ray = np.exp(-perp / (size * 0.13)) * np.exp(-along / (size * 5.2))
                spikes += ray * 0.65

        intensity = (core + halo + spikes) * edge_mask
        temp = float(rng.random())
        if temp < 0.42:
            star_col = np.array([0.82, 0.93, 1.0], dtype=np.float32)
        elif temp < 0.8:
            star_col = np.array([1.0, 0.95, 0.84], dtype=np.float32)
        else:
            star_col = np.array([1.0, 0.74, 0.42], dtype=np.float32)

        rgb += intensity[:, :, None] * star_col[None, None, :]
        alpha[:] = np.maximum(alpha, np.clip(intensity * 0.92, 0.0, 1.0))


def bake_nebula_tile(
    kind: int,
    size: int,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
) -> np.ndarray:
    """烘焙单个 512x512 韦伯望远镜级创世星云/宇宙悬崖 RGBA 图像。"""
    lin = np.linspace(-1.0, 1.0, size, dtype=np.float32)
    u, v = np.meshgrid(lin, -lin)
    r = np.hypot(u, v)

    edge_mask = smoothstep(0.95, 0.54, r)

    wx = fbm2d(u * 2.3, v * 2.3, gx, gy, octaves=4, offset_seed=kind * 3.1 + 1.2) - 0.5
    wy = fbm2d(u * 2.3, v * 2.3, gx, gy, octaves=4, offset_seed=kind * 3.1 + 7.8) - 0.5
    wu = u + wx * 0.48
    wv = v + wy * 0.48

    low_fbm = fbm2d(wu * 2.1, wv * 2.1, gx, gy, octaves=3, offset_seed=kind * 5.7 + 2.4)
    fine_fbm = fbm2d(wu * 4.2, wv * 4.2, gx, gy, octaves=6, offset_seed=kind * 5.7 + 2.4)
    filaments = ridged_fbm2d(wu * 3.4, wv * 3.4, gx, gy, octaves=6, sharpness=2.3, offset_seed=kind * 4.3 + 9.1)
    ultra_wisps = ridged_fbm2d(wu * 7.2 + filaments * 0.35, wv * 7.2, gx, gy, octaves=5, sharpness=3.0, offset_seed=kind * 2.9 + 5.5)

    rgb = np.zeros((size, size, 3), dtype=np.float32)
    alpha = np.zeros((size, size), dtype=np.float32)
    bias_stars: list[tuple[float, float]] = []

    if kind == 0:
        # 0: 船底座「宇宙悬崖」（Carina Cosmic Cliffs）
        # 用平滑轮廓计算电离亮边，山体内部保持深邃天鹅绒暗尘埃与丝缕铜金余晖
        cliff_curve = -0.10 + 0.16 * np.sin(u * 2.4 + 0.5) + 0.08 * np.cos(u * 5.0 - 0.7) + (wx * 0.32 + (low_fbm - 0.5) * 0.28)
        cliff_smooth = smoothstep(cliff_curve + 0.11, cliff_curve - 0.09, v)
        dust_body = np.clip(cliff_smooth * (0.68 + 0.42 * fine_fbm), 0.0, 1.0)

        # 基于平滑山脊轮廓的定向电离亮边（集中在悬崖迎光脊顶，绝不内部斑马纹！）
        gy_s, gx_s = np.gradient(cliff_smooth)
        rim = np.clip(gx_s * 18.0 + (-gy_s) * 34.0, 0.0, 1.0)
        rim = np.power(rim, 0.85) * (0.55 + 0.65 * filaments)
        crest_band = np.exp(-(((v - cliff_curve) / 0.075) ** 2)) * (0.5 + 0.8 * filaments)
        inner_vein = np.power(ultra_wisps, 2.8) * cliff_smooth * smoothstep(-0.6, 0.15, v - cliff_curve + 0.25)

        cavity_gas = smoothstep(cliff_curve - 0.06, cliff_curve + 0.56, v) * (0.35 + 0.75 * filaments)
        steam_wisps = smoothstep(cliff_curve - 0.04, cliff_curve + 0.50, v) * np.power(ultra_wisps, 1.35)

        col_obsidian = np.array([0.045, 0.024, 0.022], dtype=np.float32)
        col_umber = np.array([0.36, 0.14, 0.065], dtype=np.float32)
        col_gold_rim = np.array([1.15, 0.72, 0.24], dtype=np.float32)
        col_white_rim = np.array([1.25, 0.96, 0.70], dtype=np.float32)
        col_cyan_o3 = np.array([0.10, 0.58, 0.96], dtype=np.float32)
        col_deep_blue = np.array([0.04, 0.20, 0.52], dtype=np.float32)
        col_rose_ha = np.array([0.92, 0.24, 0.36], dtype=np.float32)

        dust_col = col_obsidian + col_umber * (inner_vein * 1.15 + fine_fbm * 0.22)[:, :, None]
        gas_col = (
            col_deep_blue * (cavity_gas * 1.05)[:, :, None]
            + col_cyan_o3 * (steam_wisps * 1.05 + cavity_gas * 0.45)[:, :, None]
            + col_rose_ha * (np.power(filaments, 2.0) * (1.0 - dust_body) * 0.42)[:, :, None]
        )

        front_glow = rim * 1.25 + crest_band * 0.85
        rgb = gas_col * (1.0 - dust_body * 0.88)[:, :, None] + dust_col * dust_body[:, :, None]
        rgb += col_gold_rim * front_glow[:, :, None] + col_white_rim * (np.power(rim, 2.0) * 0.78)[:, :, None]
        alpha = np.clip(np.maximum(dust_body * 0.94, np.maximum(cavity_gas * 0.74, front_glow * 0.85)), 0.0, 1.0)
        bias_stars = [(0.24, 0.36), (-0.18, 0.28), (0.04, 0.46), (0.42, 0.22)]

    elif kind == 1:
        # 1: 鹰状星云「创世之柱」（Pillars of Creation）
        pillar_smooth = np.zeros_like(u)
        specs = [
            (-0.34, -0.78, -0.04, 0.42, 0.135),
            (0.02, -0.82, 0.26, 0.28, 0.115),
            (0.32, -0.76, 0.44, 0.04, 0.095),
        ]
        for x0, y0, x1, y1, rad_w in specs:
            dx_s, dy_s = x1 - x0, y1 - y0
            l2 = dx_s * dx_s + dy_s * dy_s
            t = np.clip(((wu - x0) * dx_s + (wv - y0) * dy_s) / l2, 0.0, 1.0)
            px = x0 + t * dx_s + (low_fbm - 0.5) * 0.08
            py = y0 + t * dy_s + wy * 0.06
            dist = np.hypot(wu - px, wv - py)
            w_t = rad_w * (1.18 - 0.46 * t) * (0.78 + 0.44 * low_fbm)
            cap = smoothstep(1.04, 0.88, t)
            pillar = smoothstep(w_t * 1.38, w_t * 0.56, dist) * cap
            pillar_smooth = np.maximum(pillar_smooth, pillar)

        dust_body = np.clip(pillar_smooth * (0.72 + 0.38 * fine_fbm), 0.0, 1.0)
        gy_s, gx_s = np.gradient(pillar_smooth)
        rim_raw = np.clip(gx_s * 18.0 + (-gy_s) * 22.0, 0.0, 1.0)
        rim = np.power(rim_raw, 1.35) * smoothstep(0.10, 0.52, pillar_smooth) * (0.50 + 0.70 * filaments)
        inner_vein = np.power(ultra_wisps, 2.6) * pillar_smooth

        bg_veil = (0.38 + 0.72 * filaments) * smoothstep(0.9, 0.18, r)
        evap_stream = np.power(ultra_wisps, 1.4) * smoothstep(-0.25, 0.62, v)

        col_dark_pillar = np.array([0.048, 0.022, 0.020], dtype=np.float32)
        col_copper = np.array([0.48, 0.17, 0.08], dtype=np.float32)
        col_gold = np.array([1.15, 0.68, 0.24], dtype=np.float32)
        col_cyan = np.array([0.10, 0.62, 0.95], dtype=np.float32)
        col_crimson = np.array([0.94, 0.20, 0.38], dtype=np.float32)

        veil_col = (
            col_cyan * (bg_veil * 0.68 + evap_stream * 0.55)[:, :, None]
            + col_crimson * (np.power(filaments, 1.7) * 0.58)[:, :, None]
        )
        pillar_col = col_dark_pillar + col_copper * (inner_vein * 1.15 + fine_fbm * 0.24)[:, :, None]
        rgb = veil_col * (1.0 - dust_body * 0.90)[:, :, None] + pillar_col * dust_body[:, :, None]
        rgb += col_gold * (rim * 1.15)[:, :, None] + np.array([1.15, 0.88, 0.62], dtype=np.float32) * (np.power(rim, 2.2) * 0.55)[:, :, None]

        for _, _, x1, y1, _ in specs:
            tip_g = np.exp(-((np.hypot(u - x1, v - y1) / 0.07) ** 2))
            rgb += np.array([1.1, 0.38, 0.28], dtype=np.float32) * (tip_g * 0.62)[:, :, None]
            bias_stars.append((x1 + 0.02, y1 + 0.04))

        alpha = np.clip(np.maximum(dust_body * 0.95, np.maximum(bg_veil * 0.65, rim * 0.88)), 0.0, 1.0)

    elif kind == 2:
        # 2: 绯红 H-alpha 与青蓝 O-III 丝缕电离星云帷幔（Orion / Veil Nebula）
        ribbon_dist = np.abs(wv - 0.24 * np.sin(wu * 3.4) + 0.14 * np.cos(wu * 1.9))
        curtain = smoothstep(0.64, 0.04, ribbon_dist) * (0.38 + 0.78 * filaments)
        shock_threads = np.power(ultra_wisps, 2.0) * smoothstep(0.75, 0.08, ribbon_dist)

        dark_smooth = smoothstep(0.66, 0.88, low_fbm) * smoothstep(0.55, 0.05, r)
        gy_s, gx_s = np.gradient(dark_smooth)
        rim = np.clip(-gx_s * 22.0 + (-gy_s) * 24.0, 0.0, 1.0) * (0.5 + 0.7 * filaments)

        col_rose = np.array([1.05, 0.20, 0.42], dtype=np.float32)
        col_amber = np.array([1.12, 0.66, 0.22], dtype=np.float32)
        col_cyan = np.array([0.10, 0.74, 0.98], dtype=np.float32)
        col_dark = np.array([0.04, 0.02, 0.03], dtype=np.float32)

        mix_t = smoothstep(-0.35, 0.45, u + wx * 0.5)
        neb = (
            col_rose * ((1.0 - mix_t) * curtain * 1.05)[:, :, None]
            + col_cyan * (mix_t * curtain * 1.0)[:, :, None]
            + col_amber * (shock_threads * 0.95 + rim * 1.25)[:, :, None]
        )
        rgb = neb * (1.0 - dark_smooth * 0.86)[:, :, None] + col_dark * dark_smooth[:, :, None]
        alpha = np.clip(np.maximum(curtain * 0.84, np.maximum(shock_threads * 0.76, dark_smooth * 0.90)), 0.0, 1.0)
        bias_stars = [(-0.12, 0.08), (0.18, -0.05), (0.02, 0.22), (-0.28, -0.15)]

    else:
        # 3: 玫瑰/蜘蛛星云非对称星风空腔（Tarantula / Rosette Cavity，彻底打破圆周对称！）
        r_asym = np.hypot(wu * 0.92 + 0.06, wv * 1.08 - 0.04)
        ang = np.arctan2(wv, wu)
        # 用多频非对称谐波 + domain warp 生成天然不规则空腔边缘与少数几个斜向象鼻柱
        lobe_wave = (
            0.42 * np.cos(ang * 2.0 + 0.8 + wx * 2.8)
            + 0.36 * np.sin(ang * 3.0 - 1.1 + wy * 3.1)
            + 0.24 * np.cos(ang * 5.0 + 2.2)
        )
        cavity_r = 0.28 + 0.14 * lobe_wave + (low_fbm - 0.5) * 0.22
        radial_cavity = smoothstep(cavity_r - 0.08, cavity_r + 0.24, r_asym) * smoothstep(0.94, 0.42, r_asym)
        trunks_smooth = smoothstep(0.32, 0.78, lobe_wave) * smoothstep(cavity_r - 0.06, cavity_r + 0.28, r_asym) * smoothstep(0.92, 0.46, r_asym)
        dust_body = trunks_smooth * (0.65 + 0.45 * fine_fbm)
        lacy_shock = np.power(filaments, 1.85) * smoothstep(0.88, 0.12, r_asym)

        gy_s, gx_s = np.gradient(trunks_smooth)
        to_center_x = -u / np.maximum(0.05, r)
        to_center_y = -v / np.maximum(0.05, r)
        rim = np.clip((gx_s * to_center_x + (-gy_s) * to_center_y) * 28.0, 0.0, 1.0) * (0.55 + 0.65 * filaments)

        col_cavity_cyan = np.array([0.12, 0.76, 0.98], dtype=np.float32)
        col_outer_rose = np.array([0.96, 0.22, 0.46], dtype=np.float32)
        col_gold = np.array([1.14, 0.74, 0.26], dtype=np.float32)
        col_dark = np.array([0.04, 0.02, 0.025], dtype=np.float32)

        inner_glow = np.exp(-((r_asym / 0.30) ** 2)) * 0.65 * (0.7 + 0.45 * filaments)
        gas_col = (
            col_cavity_cyan * (inner_glow + radial_cavity * 0.68 * (1.0 - r_asym))[:, :, None]
            + col_outer_rose * (radial_cavity * 0.92 * np.clip(r_asym * 1.3, 0.0, 1.0) + lacy_shock * 0.52)[:, :, None]
            + col_gold * (lacy_shock * 0.42)[:, :, None]
        )
        rgb = gas_col * (1.0 - dust_body * 0.84)[:, :, None] + col_dark * dust_body[:, :, None]
        rgb += col_gold * (rim * 1.35)[:, :, None]
        alpha = np.clip(np.maximum(radial_cavity * 0.82, np.maximum(dust_body * 0.88, inner_glow * 0.78)), 0.0, 1.0)
        bias_stars = [(0.02, 0.01), (-0.06, 0.05), (0.07, -0.04), (-0.03, -0.08)]

    add_jwst_stars(rgb, alpha, u, v, rng, edge_mask, count=15, bias_points=bias_stars)

    alpha = np.clip(alpha * edge_mask, 0.0, 1.0)
    rgb = aces_filmic(rgb * edge_mask[:, :, None])
    rgb = np.where(alpha[:, :, None] < 0.004, 0.0, rgb)

    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(rgb * 255.0, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    return rgba


def render_spiral_galaxy(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
    arms: int = 2,
    tilt_deg: float = 0.0,
    rot_deg: float = 0.0,
    bar_strength: float = 0.0,
    pitch: float = 3.4,
    arm_col: tuple[float, float, float] = (0.42, 0.74, 1.0),
    core_col: tuple[float, float, float] = (1.0, 0.88, 0.62),
    ring_only: bool = False,
) -> tuple[np.ndarray, np.ndarray]:
    """渲染高对比度哈勃/韦伯级旋涡星系、棒旋星系、倾斜星系或环状星系。"""
    th = math.radians(rot_deg)
    ct, st = math.cos(th), math.sin(th)
    xr = u * ct - v * st
    yr = u * st + v * ct

    cos_i = max(0.24, math.cos(math.radians(tilt_deg)))
    xd = xr
    yd = yr / cos_i
    r_disk = np.hypot(xd, yd)
    r_bulge = np.hypot(xr, yr / math.sqrt(cos_i * 0.5 + 0.5))

    noise_a = fbm2d(xd * 5.8, yd * 5.8, gx, gy, octaves=5, offset_seed=float(rng.uniform(0, 50)))
    noise_b = ridged_fbm2d(xd * 7.2, yd * 7.2, gx, gy, octaves=5, sharpness=2.2, offset_seed=float(rng.uniform(0, 50)))

    ang = np.arctan2(yd, xd)
    if ring_only:
        ring_band = np.exp(-(((r_disk - 0.50) / 0.095) ** 2))
        spokes = np.power(np.cos(ang * 6.0 + noise_a * 2.5) * 0.5 + 0.5, 2.4) * smoothstep(0.18, 0.45, r_disk) * smoothstep(0.6, 0.42, r_disk)
        arms_mask = ring_band * (0.55 + 0.95 * noise_b) + spokes * 0.25
        dust_lane = np.exp(-(((r_disk - 0.40) / 0.04) ** 2)) * 0.65
        bulge = np.exp(-((r_bulge / 0.14) ** 1.5)) * 1.85
    else:
        bar_mask = 0.0
        if bar_strength > 0.01:
            # 柔软梭形棒结构（平滑融入核球与旋臂，无生硬椭圆切边）
            bar_r = np.hypot(xd / 0.34, yd / 0.095)
            bar_mask = np.exp(-(bar_r ** 1.8)) * bar_strength * (0.8 + 0.35 * noise_b)

        twist = np.log(r_disk + 0.09) * pitch + (noise_a - 0.5) * 0.68
        phase = ang * arms - twist
        spiral = np.power(np.cos(phase) * 0.5 + 0.5, 2.6 if arms <= 2 else 2.2)
        dust_phase = np.power(np.cos(phase + 0.72) * 0.5 + 0.5, 4.2)
        dust_lane = dust_phase * smoothstep(0.08, 0.26, r_disk) * smoothstep(0.84, 0.42, r_disk) * (0.48 + 0.48 * noise_a)

        disk_env = np.exp(-r_disk * 2.6) * smoothstep(0.92, 0.44, r_disk)
        arms_mask = disk_env * (0.14 + 0.95 * spiral * (0.55 + 0.85 * noise_b))
        bulge = np.exp(-((r_bulge / 0.145) ** 1.32)) * 1.75 + bar_mask * 1.15

    knots_pink = np.power(np.clip(noise_b * arms_mask * 2.1, 0.0, 1.0), 2.8) * smoothstep(0.14, 0.34, r_disk)
    knots_blue = np.power(np.clip((1.0 - noise_a) * arms_mask * 2.1, 0.0, 1.0), 2.2) * smoothstep(0.12, 0.28, r_disk)

    c_arm = np.array(arm_col, dtype=np.float32)
    c_core = np.array(core_col, dtype=np.float32)
    c_pink = np.array([1.15, 0.26, 0.52], dtype=np.float32)
    c_blue = np.array([0.64, 0.86, 1.15], dtype=np.float32)

    col = (
        c_arm * (arms_mask * 1.45)[:, :, None]
        + c_core * (bulge * 1.15)[:, :, None]
        + c_pink * (knots_pink * 1.25)[:, :, None]
        + c_blue * (knots_blue * 1.15)[:, :, None]
    )
    dust_att = 1.0 - np.clip(dust_lane * 0.85, 0.0, 0.88)
    col = col * dust_att[:, :, None]

    lum = np.clip(np.max(col, axis=2), 0.0, 1.0)
    alpha = np.clip(smoothstep(0.02, 0.72, lum), 0.0, 1.0)
    return col, alpha


def render_edge_on_galaxy(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
    rot_deg: float,
    sombrero: bool = True,
) -> tuple[np.ndarray, np.ndarray]:
    """渲染草帽星系（M104）或针状侧视旋涡星系，含锐利赤道暗尘埃带。"""
    th = math.radians(rot_deg)
    ct, st = math.cos(th), math.sin(th)
    xr = u * ct - v * st
    yr = u * st + v * ct

    noise = fbm2d(xr * 6.5, yr * 12.0, gx, gy, octaves=5, offset_seed=float(rng.uniform(0, 40)))

    if sombrero:
        bulge = np.exp(-((np.hypot(xr * 0.95, yr * 1.55) / 0.34) ** 1.32)) * 1.65
        disk = np.exp(-((np.abs(xr) / 0.64) ** 1.8)) * np.exp(-((np.abs(yr) / 0.068) ** 2.0)) * 1.35
        dust_band = np.exp(-(((yr + 0.018) / 0.025) ** 2)) * smoothstep(0.84, 0.42, np.abs(xr)) * (0.72 + 0.42 * noise)
        c_bulge = np.array([1.12, 0.86, 0.54], dtype=np.float32)
        c_disk = np.array([0.84, 0.92, 1.08], dtype=np.float32)
    else:
        bulge = np.exp(-((np.hypot(xr * 1.2, yr * 2.2) / 0.17) ** 1.45)) * 1.55
        disk = np.exp(-((np.abs(xr) / 0.74) ** 1.7)) * np.exp(-((np.abs(yr) / 0.044) ** 2.0)) * 1.45
        dust_band = np.exp(-((yr / 0.019) ** 2)) * smoothstep(0.84, 0.34, np.abs(xr)) * (0.68 + 0.48 * noise)
        c_bulge = np.array([1.12, 0.80, 0.44], dtype=np.float32)
        c_disk = np.array([0.46, 0.78, 1.12], dtype=np.float32)

    col = c_bulge * bulge[:, :, None] + c_disk * (disk * (0.72 + 0.45 * noise))[:, :, None]
    dust_att = 1.0 - np.clip(dust_band * 0.94, 0.0, 0.95)
    col = col * dust_att[:, :, None]
    lum = np.clip(np.max(col, axis=2), 0.0, 1.0)
    alpha = np.clip(smoothstep(0.02, 0.65, lum), 0.0, 1.0)
    return col, alpha


def render_elliptical_galaxy(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
    rot_deg: float,
    aspect: float,
    core_col: tuple[float, float, float],
    halo_col: tuple[float, float, float],
) -> tuple[np.ndarray, np.ndarray]:
    """渲染巨型暖金/红移椭圆星系。"""
    th = math.radians(rot_deg)
    ct, st = math.cos(th), math.sin(th)
    xr = u * ct - v * st
    yr = (u * st + v * ct) / aspect
    r = np.hypot(xr, yr)

    profile = np.exp(-3.1 * np.power(np.maximum(r, 0.002), 0.58)) * 2.15 * smoothstep(0.95, 0.42, r)
    subtle = 0.92 + 0.16 * fbm2d(xr * 4.5, yr * 4.5, gx, gy, octaves=3, offset_seed=float(rng.uniform(0, 30)))
    profile *= subtle

    c_core = np.array(core_col, dtype=np.float32)
    c_halo = np.array(halo_col, dtype=np.float32)
    mix_f = smoothstep(0.04, 0.45, r)
    col = (c_core * (1.0 - mix_f)[:, :, None] + c_halo * mix_f[:, :, None]) * profile[:, :, None]
    lum = np.clip(np.max(col, axis=2), 0.0, 1.0)
    alpha = np.clip(smoothstep(0.02, 0.72, lum), 0.0, 1.0)
    return col, alpha


def render_interacting_galaxies(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray]:
    """渲染触须双星系交互（Antennae Galaxies）。"""
    c1, a1 = render_spiral_galaxy((u + 0.18) * 1.45, (v - 0.10) * 1.45, gx, gy, rng, arms=2, tilt_deg=35.0, rot_deg=28.0, pitch=2.8)
    c2, a2 = render_spiral_galaxy((u - 0.20) * 1.55, (v + 0.14) * 1.55, gx, gy, rng, arms=2, tilt_deg=48.0, rot_deg=-42.0, pitch=3.1, arm_col=(0.98, 0.52, 0.74))

    noise = fbm2d(u * 4.2, v * 4.2, gx, gy, octaves=4, offset_seed=19.4)
    tail1 = np.exp(-(((v - 0.42 * np.sin(u * 3.1 - 0.3)) / 0.09) ** 2)) * smoothstep(0.88, 0.2, np.hypot(u, v)) * (0.45 + 0.65 * noise)
    c_tail = np.array([0.48, 0.78, 1.12], dtype=np.float32) * (tail1 * 0.72)[:, :, None]
    col = c1 + c2 + c_tail
    alpha = np.clip(np.maximum(a1, np.maximum(a2, tail1 * 0.68)), 0.0, 1.0)
    return col, alpha


def render_planetary_nebula(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray]:
    """渲染韦伯南环星云 / 螺旋星云式行星状星云。"""
    r = np.hypot(u * 1.08, v * 0.92)
    noise = ridged_fbm2d(u * 5.2, v * 5.2, gx, gy, octaves=5, sharpness=2.0, offset_seed=31.2)
    inner_cavity = smoothstep(0.42, 0.06, r) * (0.5 + 0.55 * noise)
    outer_ring = np.exp(-(((r - 0.44 + (noise - 0.5) * 0.09) / 0.085) ** 2)) * (0.65 + 0.7 * noise)
    outer_halo = np.exp(-(((r - 0.56) / 0.14) ** 2)) * 0.42 * noise
    center_star = np.exp(-((r / 0.032) ** 2)) * 1.65

    c_teal = np.array([0.14, 0.86, 1.05], dtype=np.float32)
    c_orange = np.array([1.15, 0.48, 0.20], dtype=np.float32)
    c_crimson = np.array([0.96, 0.18, 0.40], dtype=np.float32)
    c_star = np.array([0.90, 0.98, 1.15], dtype=np.float32)

    col = (
        c_teal * (inner_cavity * 0.82)[:, :, None]
        + c_orange * (outer_ring * 1.05)[:, :, None]
        + c_crimson * (outer_halo * 0.92)[:, :, None]
        + c_star * center_star[:, :, None]
    )
    alpha = np.clip(inner_cavity * 0.70 + outer_ring * 0.92 + outer_halo * 0.55 + center_star, 0.0, 1.0)
    return col, alpha


def render_emission_cluster(
    u: np.ndarray,
    v: np.ndarray,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
) -> tuple[np.ndarray, np.ndarray]:
    """渲染非对称高红移星暴发射星云星团（彻底打破圆形轮廓）。"""
    wx = fbm2d(u * 2.5, v * 2.5, gx, gy, octaves=3, offset_seed=12.1) - 0.5
    wy = fbm2d(u * 2.5, v * 2.5, gx, gy, octaves=3, offset_seed=29.7) - 0.5
    r_w = np.hypot(u * 1.08 + wx * 0.42, v * 0.92 + wy * 0.42)
    f1 = fbm2d((u + wx * 0.3) * 4.2, (v + wy * 0.3) * 4.2, gx, gy, octaves=5, offset_seed=44.1)
    f2 = ridged_fbm2d((u + wx * 0.3) * 5.8, (v + wy * 0.3) * 5.8, gx, gy, octaves=5, sharpness=2.4, offset_seed=11.8)
    cloud = smoothstep(0.76, 0.10, r_w) * np.clip(f2 * 1.35 - 0.12, 0.0, 1.0)

    c_rose = np.array([1.08, 0.22, 0.46], dtype=np.float32)
    c_cyan = np.array([0.14, 0.78, 1.05], dtype=np.float32)
    c_gold = np.array([1.18, 0.78, 0.32], dtype=np.float32)

    col = (
        c_rose * (cloud * f1 * 1.35)[:, :, None]
        + c_cyan * (cloud * (1.0 - f1) * 1.25)[:, :, None]
        + c_gold * (np.power(f2, 2.8) * smoothstep(0.55, 0.08, r_w) * 0.95)[:, :, None]
    )
    alpha = np.clip(smoothstep(0.03, 0.75, cloud), 0.0, 1.0)
    add_jwst_stars(col, alpha, u, v, rng, smoothstep(0.86, 0.38, r_w), count=8, bias_points=[(0.0, 0.0), (0.09, -0.06), (-0.08, 0.07)])
    return col, alpha


def bake_galaxy_tile(
    idx: int,
    size: int,
    gx: np.ndarray,
    gy: np.ndarray,
    rng: np.random.Generator,
) -> np.ndarray:
    """烘焙 4x4 深场图集中的第 idx (0..15) 个 256x256 真实天体单元。"""
    lin = np.linspace(-1.0, 1.0, size, dtype=np.float32)
    u, v = np.meshgrid(lin, -lin)
    r = np.hypot(u, v)
    edge_mask = smoothstep(0.93, 0.62, r)

    if idx == 0:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=12.0, rot_deg=18.0, pitch=3.3)
    elif idx == 1:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=4, tilt_deg=18.0, rot_deg=-30.0, pitch=3.7, arm_col=(0.36, 0.70, 1.08))
    elif idx == 2:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=22.0, rot_deg=42.0, bar_strength=0.95, pitch=2.9, arm_col=(0.56, 0.80, 1.08))
    elif idx == 3:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=3, tilt_deg=14.0, rot_deg=70.0, pitch=4.6, arm_col=(0.72, 0.84, 1.08), core_col=(1.08, 0.92, 0.66))
    elif idx == 4:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=54.0, rot_deg=-26.0, pitch=3.6, arm_col=(0.54, 0.78, 1.08), core_col=(1.08, 0.86, 0.56))
    elif idx == 5:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=3, tilt_deg=58.0, rot_deg=34.0, pitch=3.2, arm_col=(0.94, 0.50, 0.84), core_col=(1.08, 0.84, 0.54))
    elif idx == 6:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=50.0, rot_deg=-58.0, pitch=3.0, arm_col=(0.24, 0.78, 1.08), core_col=(0.98, 0.94, 0.84))
    elif idx == 7:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=64.0, rot_deg=12.0, bar_strength=0.85, pitch=3.5, arm_col=(0.48, 0.76, 1.08))
    elif idx == 8:
        col, alpha = render_edge_on_galaxy(u, v, gx, gy, rng, rot_deg=-16.0, sombrero=True)
    elif idx == 9:
        col, alpha = render_edge_on_galaxy(u, v, gx, gy, rng, rot_deg=32.0, sombrero=False)
    elif idx == 10:
        col, alpha = render_elliptical_galaxy(u, v, gx, gy, rng, rot_deg=24.0, aspect=0.76, core_col=(1.18, 0.96, 0.72), halo_col=(1.02, 0.64, 0.30))
    elif idx == 11:
        col, alpha = render_elliptical_galaxy(u, v, gx, gy, rng, rot_deg=-35.0, aspect=0.88, core_col=(1.15, 0.80, 0.52), halo_col=(0.96, 0.28, 0.32))
    elif idx == 12:
        col, alpha = render_interacting_galaxies(u, v, gx, gy, rng)
    elif idx == 13:
        col, alpha = render_spiral_galaxy(u, v, gx, gy, rng, arms=2, tilt_deg=24.0, rot_deg=15.0, ring_only=True, arm_col=(0.30, 0.78, 1.08))
    elif idx == 14:
        col, alpha = render_planetary_nebula(u, v, gx, gy, rng)
    else:
        col, alpha = render_emission_cluster(u, v, gx, gy, rng)

    alpha = np.clip(alpha * edge_mask, 0.0, 1.0)
    col = aces_filmic(col * edge_mask[:, :, None])
    col = np.where(alpha[:, :, None] < 0.004, 0.0, col)

    rgba = np.zeros((size, size, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(col * 255.0, 0, 255).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0, 0, 255).astype(np.uint8)
    return rgba


def main() -> None:
    OUT_DIR.mkdir(parents=True, exist_ok=True)
    rng = np.random.default_rng(20261202)
    gx, gy = make_gradient_lattice(rng, 256)

    nebula_atlas = np.zeros((1024, 1024, 4), dtype=np.uint8)
    for idx in range(4):
        row = idx // 2
        col_i = idx % 2
        tile = bake_nebula_tile(idx, 512, gx, gy, rng)
        nebula_atlas[row * 512 : (row + 1) * 512, col_i * 512 : (col_i + 1) * 512] = tile

    neb_path = OUT_DIR / "nebula_pillars_atlas.webp"
    Image.fromarray(nebula_atlas, mode="RGBA").save(neb_path, format="WEBP", quality=92, method=5)
    print(f"Saved {neb_path} ({neb_path.stat().st_size / 1024:.1f} KB)")

    galaxy_atlas = np.zeros((1024, 1024, 4), dtype=np.uint8)
    for idx in range(16):
        row = idx // 4
        col_i = idx % 4
        tile = bake_galaxy_tile(idx, 256, gx, gy, rng)
        galaxy_atlas[row * 256 : (row + 1) * 256, col_i * 256 : (col_i + 1) * 256] = tile

    gal_path = OUT_DIR / "deep_field_galaxies.webp"
    Image.fromarray(galaxy_atlas, mode="RGBA").save(gal_path, format="WEBP", quality=92, method=5)
    print(f"Saved {gal_path} ({gal_path.stat().st_size / 1024:.1f} KB)")


if __name__ == "__main__":
    main()

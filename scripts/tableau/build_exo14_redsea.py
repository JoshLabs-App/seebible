#!/usr/bin/env python3
"""
出埃及记 14 章 · 过红海「场景大画面」分层素材生成（D-404 后的大画面试点）。

做法：天空、远岸、海面、海床、近岸、合水浪花这几层由本脚本程序绘制；
水墙、会众、摩西、云柱火柱、埃及战车全部取自仓库里已有的自绘立牌
（public/sprites/...），只做抠分、缩放、远景雾化与拼合，不用任何外部图片。

坐标约定（与 src/data/tableaux/exo14RedSea.ts 一致）：
  单位 H = 舞台高度；x 从画面中线起算（向右为正），y 从画面顶边起算（向下为正）。
  地平线 y = 0.30；近岸（东岸）水线 y ≈ 0.66。观者站在东岸往西回望海中走廊。

用法：python3 scripts/tableau/build_exo14_redsea.py
产物：public/sprites/tableau/exo14/*.webp（每张 ≤ 350 KB，受 check:images 管）
"""

from __future__ import annotations

import json
import math
import os
import random
import sys

import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
OUT = os.path.join(ROOT, 'public', 'sprites', 'tableau', 'exo14')
SP = os.path.join(ROOT, 'public', 'sprites')

HORIZON = 0.30
# 行列远/近段交界：脚在 MIX0–MIX1 之间的人按概率分到两段
COL_MIX0, COL_MIX1 = 0.40, 0.48
COL_FAR_Y1, COL_NEAR_Y0 = 0.48, 0.36
BANK_Y = 0.66

# 统一的地面透视（D-492）：站在地上的人，身高 = GROUND_A ×（脚的高度 − GROUND_H0）。
# 由远岸营地（脚 0.305、高 0.014）与近岸人群前排（脚 0.80、高 0.145）两点定出。
# 所有人物、战车都按它定大小，检查脚本 check-tableaux 也按它核对。
GROUND_A, GROUND_H0 = 0.2646, 0.252


def fig_h(feet: float) -> float:
    return GROUND_A * (feet - GROUND_H0)


# 每张人群层图里抽样记下的人物（x、脚、身高），写进卡带给检查脚本用
FIG_SAMPLES: dict[str, list] = {}


def note_fig(layer: str, x: float, feet: float, h: float, kind: str = 'person') -> None:
    FIG_SAMPLES.setdefault(layer, []).append([round(x, 4), round(feet, 4), round(h, 4), kind])

# 水墙原图（560×768）在舞台上的摆放：高 1.0H，顶边 -0.09，宽 0.73H，居中
WALL_SRC_TOP = -0.09
WALL_SRC_H = 1.0

rng = random.Random(1414)
nrng = np.random.default_rng(1414)


# ───────────────────────── 通用工具 ─────────────────────────

def load(rel: str) -> Image.Image:
    return Image.open(os.path.join(SP, rel)).convert('RGBA')


def trim(im: Image.Image) -> Image.Image:
    bb = im.getbbox()
    return im.crop(bb) if bb else im


def save(im: Image.Image, name: str, quality: int = 80) -> None:
    os.makedirs(OUT, exist_ok=True)
    path = os.path.join(OUT, name)
    q = quality
    while True:
        im.save(path, 'WEBP', quality=q, method=6)
        size = os.path.getsize(path)
        if size <= 330 * 1024 or q <= 50:
            break
        q -= 6
    print(f'  {name}: {im.size[0]}×{im.size[1]}  {size // 1024} KB  (q{q})')


def lerp(a, b, t):
    return a + (b - a) * t


def mix_rgb(c1, c2, t):
    return tuple(lerp(c1[i], c2[i], t) for i in range(3))


def hexrgb(h: str):
    h = h.lstrip('#')
    return tuple(int(h[i:i + 2], 16) for i in (0, 2, 4))


def vnoise(h: int, w: int, cy: int, cx: int) -> np.ndarray:
    arr = nrng.random((cy + 3, cx + 3)).astype(np.float32)
    im = Image.fromarray((arr * 255).astype(np.uint8), 'L')
    # 放大后裁掉边缘，避免双三次插值的边界伪影
    big = im.resize(((cx + 3) * w // max(cx, 1), (cy + 3) * h // max(cy, 1)), Image.BICUBIC)
    ox = big.width * 1 // (cx + 3)
    oy = big.height * 1 // (cy + 3)
    big = big.crop((ox, oy, ox + w, oy + h))
    return np.asarray(big, dtype=np.float32) / 255.0


def fbm(h: int, w: int, base: int = 4, octaves: int = 5, stretch: float = 1.0) -> np.ndarray:
    out = np.zeros((h, w), np.float32)
    amp, tot = 1.0, 0.0
    for o in range(octaves):
        cy = max(1, int(base * (2 ** o)))
        cx = max(1, int(base * (2 ** o) * (w / h) / stretch))
        out += vnoise(h, w, cy, cx) * amp
        tot += amp
        amp *= 0.5
    return out / tot


def gradient(h: int, w: int, stops) -> np.ndarray:
    """stops: [(t, (r,g,b)), ...] t 从顶到底 0..1"""
    ys = np.linspace(0, 1, h, dtype=np.float32)
    img = np.zeros((h, w, 3), np.float32)
    for c in range(3):
        col = np.interp(ys, [s[0] for s in stops], [s[1][c] for s in stops])
        img[:, :, c] = col[:, None]
    return img


def to_img(rgb: np.ndarray, alpha: np.ndarray | None = None) -> Image.Image:
    rgb = np.clip(rgb, 0, 255).astype(np.uint8)
    if alpha is None:
        return Image.fromarray(rgb, 'RGB')
    a = np.clip(alpha * 255, 0, 255).astype(np.uint8)
    return Image.fromarray(np.dstack([rgb, a]), 'RGBA')


def brush(rgb: np.ndarray, amount: float = 0.05) -> np.ndarray:
    """叠一层细碎笔触纹理，让程序画面接近手绘立牌的质感。"""
    h, w = rgb.shape[:2]
    t = fbm(h, w, base=max(8, h // 40), octaves=3, stretch=2.2) - 0.5
    return rgb * (1 + amount * 2 * t[:, :, None])


def haze(im: Image.Image, color, amount: float) -> Image.Image:
    """远景雾化：颜色向天光色靠拢、略降对比。"""
    if amount <= 0:
        return im
    arr = np.asarray(im, dtype=np.float32)
    rgb = arr[:, :, :3]
    rgb = rgb * (1 - amount) + np.array(color, np.float32) * amount
    arr[:, :, :3] = rgb
    return Image.fromarray(arr.astype(np.uint8), 'RGBA')


def paste_fig(canvas: Image.Image, fig: Image.Image, cx: float, feet: float, height: float,
              R: float, ox: float, oy: float, flip=False, rot=0.0, hz=None) -> None:
    """按舞台坐标把立牌贴进画布：cx/feet/height 为 H 单位，ox/oy 为画布左上角的舞台坐标。"""
    hp = max(2, int(round(height * R)))
    wp = max(1, int(round(fig.width * hp / fig.height)))
    f = fig.resize((wp, hp), Image.LANCZOS)
    if flip:
        f = f.transpose(Image.FLIP_LEFT_RIGHT)
    if hz:
        f = haze(f, hz[0], hz[1])
    if rot:
        f = f.rotate(rot, resample=Image.BICUBIC, expand=True)
    px = int(round((cx - ox) * R - f.width / 2))
    py = int(round((feet - oy) * R - f.height))
    canvas.alpha_composite(f, (px, py)) if 0 <= px and 0 <= py and px + f.width <= canvas.width and py + f.height <= canvas.height else _safe_paste(canvas, f, px, py)


def _safe_paste(canvas: Image.Image, f: Image.Image, px: int, py: int) -> None:
    layer = Image.new('RGBA', canvas.size, (0, 0, 0, 0))
    layer.paste(f, (px, py), f)
    canvas.alpha_composite(layer)


# ───────────────────────── 天空 ─────────────────────────

SKY_BOX = (-1.1, -0.12, 1.1, 0.36)  # x0, y0, x1, y1


def sky(name: str, stops, cloud_lit, cloud_shadow, cloud_amt, glow=None, stars=False):
    W, Hh = 2600, 560
    x0, y0, x1, y1 = SKY_BOX
    hor_t = (HORIZON - y0) / (y1 - y0)
    rgb = gradient(Hh, W, [(0, stops[0]), (hor_t * 0.55, stops[1]), (hor_t, stops[2]), (1, stops[3])])
    ys = np.linspace(y0, y1, Hh)[:, None]
    xs = np.linspace(x0, x1, W)[None, :]
    if glow:
        gx, gc, gs = glow
        d = np.sqrt(((xs - gx) / 0.55) ** 2 + ((ys - HORIZON) / 0.16) ** 2)
        g = np.exp(-d * d) * gs
        rgb = rgb * (1 - g[:, :, None]) + np.array(gc, np.float32) * g[:, :, None]
    # 云：横向拉长的分形噪声，越近地平线越扁
    n = fbm(Hh, W, base=3, octaves=6, stretch=3.4)
    band = np.clip(1 - np.abs((ys - 0.10) / 0.26), 0, 1) ** 0.8
    c = np.clip((n - 0.50) * 3.2, 0, 1) * band * cloud_amt
    n2 = fbm(Hh, W, base=6, octaves=4, stretch=2.0)
    lit = np.clip((n2 - 0.35) * 1.8, 0, 1)
    ccol = np.array(cloud_shadow, np.float32) * (1 - lit[:, :, None]) + np.array(cloud_lit, np.float32) * lit[:, :, None]
    rgb = rgb * (1 - c[:, :, None]) + ccol * c[:, :, None]
    if stars:
        st = np.zeros((Hh, W), np.float32)
        for _ in range(520):
            sx, sy = rng.randrange(W), rng.randrange(int(Hh * hor_t * 0.9))
            st[sy, sx] = rng.uniform(0.35, 1.0) * (1 - sy / (Hh * hor_t))
        st = np.asarray(Image.fromarray((st * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.7)), np.float32) / 255 * 2.2
        st *= (1 - c * 1.5).clip(0, 1)
        rgb = rgb + st[:, :, None] * 210
    rgb = brush(rgb, 0.035)
    save(to_img(rgb), name, 78)


# ───────────────────────── 远岸 ─────────────────────────

FAR_BOX = (-1.05, 0.20, 1.05, 0.335)


def far_shore():
    R = 1400
    x0, y0, x1, y1 = FAR_BOX
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    xs = np.linspace(x0, x1, W)
    prof = fbm(1, W, base=2, octaves=6, stretch=1).reshape(-1) if False else None
    # 一维山脊：用二维噪声取一行
    ridge = fbm(64, W, base=2, octaves=6, stretch=6)[32]
    ridge2 = fbm(64, W, base=3, octaves=6, stretch=6)[20]
    top_far = HORIZON - 0.020 - (ridge - 0.5) * 0.050 - 0.012 * np.exp(-((xs + 0.25) / 0.18) ** 2)
    top_near = HORIZON - 0.008 - (ridge2 - 0.5) * 0.020
    ys = np.linspace(y0, y1, Hh)[:, None]
    rgb = np.zeros((Hh, W, 3), np.float32)
    a = np.zeros((Hh, W), np.float32)
    far_c = np.array(hexrgb('b49a86'), np.float32)
    near_c = np.array(hexrgb('a07c58'), np.float32)
    sand_c = np.array(hexrgb('d6bb8a'), np.float32)
    m_far = (ys >= top_far[None, :]).astype(np.float32)
    m_near = (ys >= top_near[None, :]).astype(np.float32)
    m_sand = (ys >= HORIZON - 0.002).astype(np.float32)
    shade = fbm(Hh, W, base=6, octaves=4, stretch=2.5)
    rgb += (far_c * (0.92 + 0.16 * shade[:, :, None])) * m_far[:, :, None]
    a = np.maximum(a, m_far)
    rgb = rgb * (1 - m_near[:, :, None]) + (near_c * (0.86 + 0.24 * shade[:, :, None])) * m_near[:, :, None]
    rgb = rgb * (1 - m_sand[:, :, None]) + (sand_c * (0.94 + 0.1 * shade[:, :, None])) * m_sand[:, :, None]
    # 水线（远岸沙滩下缘渐隐进海面）
    fade = np.clip((y1 - ys) / 0.012, 0, 1)
    a = a * fade
    img = to_img(brush(rgb, 0.05), a)
    img = img.filter(ImageFilter.GaussianBlur(0.6))
    save(img, 'far-shore.webp')


# ───────────────────────── 海面 / 海床 / 近岸 ─────────────────────────

SEA_BOX = (-1.05, 0.29, 1.05, 1.05)


def persp_coords(W, Hh, box):
    x0, y0, x1, y1 = box
    ys = np.linspace(y0, y1, Hh)[:, None]
    xs = np.linspace(x0, x1, W)[None, :]
    depth = np.clip(ys - HORIZON, 0.004, None)  # 越近地平线越远
    return xs, ys, depth


def sea_flat():
    R = 1200
    x0, y0, x1, y1 = SEA_BOX
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    xs, ys, depth = persp_coords(W, Hh, SEA_BOX)
    t = np.clip((ys - HORIZON) / (BANK_Y - HORIZON), 0, 1)
    deep = np.array(hexrgb('1f4f5e'), np.float32)
    mid = np.array(hexrgb('2f6f78'), np.float32)
    far = np.array(hexrgb('8fa9a4'), np.float32)
    rgb = far * (1 - np.clip(t * 3, 0, 1))[:, :, None] + mid * np.clip(t * 3, 0, 1)[:, :, None]
    rgb = rgb * (1 - np.clip(t - 0.4, 0, 1)[:, :, None]) + deep * np.clip(t - 0.4, 0, 1)[:, :, None]
    # 透视浪纹：把噪声按 1/depth 压扁
    n = fbm(Hh, W, base=10, octaves=5, stretch=9)
    crest = np.clip((n - 0.56) * 6, 0, 1) * (0.25 + 0.75 * np.clip(t * 1.5, 0, 1))
    rgb = rgb * (1 - 0.18 * (n[:, :, None] - 0.5))
    foam = np.array(hexrgb('dfe9e2'), np.float32)
    rgb = rgb * (1 - crest[:, :, None] * 0.55) + foam * crest[:, :, None] * 0.55
    # 天光倒影
    refl = np.exp(-((xs - 0.0) / 0.35) ** 2) * np.exp(-((ys - HORIZON) / 0.08) ** 2) * 0.45
    rgb = rgb * (1 - refl[:, :, None]) + np.array(hexrgb('e8d7b0'), np.float32) * refl[:, :, None]
    save(to_img(brush(rgb, 0.04)), 'sea-flat.webp', 76)


def seabed():
    R = 1200
    x0, y0, x1, y1 = SEA_BOX
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    xs, ys, depth = persp_coords(W, Hh, SEA_BOX)
    t = np.clip((ys - HORIZON) / (BANK_Y - HORIZON), 0, 1)
    far = np.array(hexrgb('c9b48c'), np.float32)
    near = np.array(hexrgb('b0915f'), np.float32)
    rgb = far * (1 - t[:, :, None]) + near * t[:, :, None]
    # 沙纹：沿横向的正弦，频率随透视变密
    n = fbm(Hh, W, base=6, octaves=4, stretch=3)
    phase = (1.0 / depth) * 0.9 + n * 6 + xs * 4
    rip = (np.sin(phase) * 0.5 + 0.5) ** 3
    rgb = rgb * (1 - 0.13 * rip[:, :, None]) + 0.06 * 255 * (1 - rip[:, :, None]) * t[:, :, None] * 0.4
    # 湿沙积水：低频斑块偏暗偏冷，带一点天光
    wet = np.clip((fbm(Hh, W, base=3, octaves=4, stretch=2.6) - 0.58) * 5, 0, 1)
    rgb = rgb * (1 - wet[:, :, None] * 0.35) + np.array(hexrgb('8c9a94'), np.float32) * wet[:, :, None] * 0.35
    # 零星石块
    img = to_img(brush(rgb, 0.05)).convert('RGBA')
    d = ImageDraw.Draw(img)
    for _ in range(170):
        sy = rng.uniform(HORIZON + 0.03, 1.0)
        sx = rng.uniform(x0, x1)
        r = (sy - HORIZON) * rng.uniform(0.006, 0.016) * R
        px, py = (sx - x0) * R, (sy - y0) * R
        c = tuple(int(v) for v in mix_rgb(hexrgb('6e5b45'), hexrgb('9b8669'), rng.random())) + (230,)
        d.ellipse([px - r, py - r * 0.55, px + r, py + r * 0.55], fill=c)
    save(img.convert('RGB'), 'seabed.webp', 76)


BANK_BOX = (-1.05, 0.60, 1.05, 1.05)


def near_bank():
    R = 1200
    x0, y0, x1, y1 = BANK_BOX
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    xs = np.linspace(x0, x1, W)
    ys = np.linspace(y0, y1, Hh)[:, None]
    edge_n = fbm(64, W, base=3, octaves=6, stretch=5)[30]
    edge = BANK_Y + (edge_n - 0.5) * 0.03 + 0.012 * np.cos(xs * 3.1)
    inside = np.clip((ys - edge[None, :]) / 0.004, 0, 1)
    t = np.clip((ys - BANK_Y) / 0.3, 0, 1)
    sand_far = np.array(hexrgb('cdb184'), np.float32)
    sand_near = np.array(hexrgb('a98858'), np.float32)
    rgb = sand_far * (1 - t[:, :, None]) + sand_near * t[:, :, None]
    sh = fbm(Hh, W, base=5, octaves=5, stretch=2.0)
    rgb = rgb * (0.88 + 0.24 * sh[:, :, None])
    # 水线湿沙带
    wetband = np.clip(1 - (ys - edge[None, :]) / 0.018, 0, 1) * inside
    rgb = rgb * (1 - wetband[:, :, None] * 0.35) + np.array(hexrgb('7c7f70'), np.float32) * wetband[:, :, None] * 0.35
    foamline = np.exp(-((ys - edge[None, :] + 0.002) / 0.003) ** 2) * (0.5 + 0.5 * fbm(Hh, W, base=12, octaves=3, stretch=6))
    rgb = rgb * (1 - foamline[:, :, None]) + 236 * foamline[:, :, None]
    a = np.clip(inside + foamline * 0.9, 0, 1)
    img = to_img(brush(rgb, 0.06), a)
    d = ImageDraw.Draw(img)
    for _ in range(90):
        sy = rng.uniform(BANK_Y + 0.02, 1.02)
        sx = rng.uniform(x0, x1)
        r = (sy - HORIZON) * rng.uniform(0.008, 0.02) * R
        px, py = (sx - x0) * R, (sy - y0) * R
        c = tuple(int(v) for v in mix_rgb(hexrgb('6a5440'), hexrgb('a08a6a'), rng.random())) + (240,)
        d.ellipse([px - r, py - r * 0.5, px + r, py + r * 0.5], fill=c)
    save(img, 'near-bank.webp')


def foam_close():
    """海水复原时走廊里翻起的浪花（出 14:27–28），只在合水那几节淡入。"""
    R = 1200
    box = (-0.42, 0.28, 0.42, 0.72)
    x0, y0, x1, y1 = box
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    xs, ys, depth = persp_coords(W, Hh, box)
    n = fbm(Hh, W, base=7, octaves=6, stretch=2.4)
    n2 = fbm(Hh, W, base=16, octaves=4, stretch=1.6)
    core = np.exp(-(xs / (0.06 + (ys - HORIZON) * 0.55)) ** 2)
    a = np.clip((n * 0.7 + n2 * 0.5 - 0.45) * 2.4, 0, 1) * core * np.clip((ys - HORIZON) / 0.02, 0, 1)
    a *= np.clip((y1 - ys) / 0.05, 0, 1)
    white = np.array(hexrgb('eef3ee'), np.float32)
    teal = np.array(hexrgb('6fa3a0'), np.float32)
    rgb = teal * (1 - n2[:, :, None]) + white * n2[:, :, None]
    save(to_img(rgb, a).filter(ImageFilter.GaussianBlur(0.8)), 'foam-close.webp')


# ───────────────────────── 水墙（取自 sacred/red_sea_water_walls） ─────────────────────────

WALL_R = 1400  # 每 H 像素
WALL_BOX_L = (-0.62, WALL_SRC_TOP, 0.06, WALL_SRC_TOP + WALL_SRC_H)
WALL_BOX_R = (-0.06, WALL_SRC_TOP, 0.62, WALL_SRC_TOP + WALL_SRC_H)
corridor_rows: dict[int, tuple[float, float]] = {}


def split_walls():
    src = load('sacred/red_sea_water_walls.webp')
    sw, sh = src.size
    arr = np.asarray(src, dtype=np.float32)
    r, g, b, a = arr[:, :, 0], arr[:, :, 1], arr[:, :, 2], arr[:, :, 3]
    # 水：青绿（g、b 明显高于 r）；浪花：亮白且挨着水
    teal = (((g - r) + (b - r)) > 22) & (a > 128)
    tblur = np.asarray(Image.fromarray((teal * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(5)), np.float32) / 255
    near_teal = np.asarray(Image.fromarray((teal * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(17)), np.float32) > 0
    white = (r > 185) & (g > 185) & (b > 180) & (np.abs(r - b) < 26)
    wall = ((tblur > 0.28) | (white & near_teal)) & (a > 128)
    wall = np.asarray(Image.fromarray((wall * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5)), np.float32) > 127
    lefts = np.full(sh, -1.0)
    rights = np.full(sh, -1.0)
    center = sw * 0.5
    for y in range(sh - 1, -1, -1):
        row = wall[y]
        c = int(round(center))
        if row[c]:
            # 中心落在水里：往两边找最近的空隙
            gaps = np.where(~row)[0]
            if len(gaps) == 0:
                continue
            c = int(gaps[np.argmin(np.abs(gaps - c))])
        lx = c
        while lx > 0 and not row[max(0, lx - 6):lx].all():
            lx -= 1
        rx = c
        while rx < sw - 1 and not row[rx:min(sw, rx + 6)].all():
            rx += 1
        lefts[y] = lx if lx > 0 else -1
        rights[y] = rx if rx < sw - 1 else -1
        if lx > 0 and rx < sw - 1:
            center = 0.85 * center + 0.15 * ((lx + rx) / 2)
    wall_dil = np.asarray(Image.fromarray((wall * 255).astype(np.uint8)).filter(ImageFilter.MaxFilter(7)), np.float32) / 255
    # 平滑；水墙顶部（天空段）用上方向外收的曲线
    k = 5
    lefts = np.where(lefts < 0, 0, lefts)
    rights = np.where(rights < 0, sw - 1, rights)
    lefts_s = np.array([np.median(lefts[max(0, i - k):i + k + 1]) for i in range(sh)])
    rights_s = np.array([np.median(rights[max(0, i - k):i + k + 1]) for i in range(sh)])
    scale = WALL_R * WALL_SRC_H / sh
    big = src.resize((int(sw * scale), int(sh * scale)), Image.LANCZOS)
    big = big.filter(ImageFilter.UnsharpMask(radius=2, percent=70, threshold=2))
    bw, bh = big.size
    yy = np.arange(bh)[:, None] / scale
    xx = np.arange(bw)[None, :] / scale
    L = np.interp(yy[:, 0], np.arange(sh), lefts_s)[:, None]
    Rr = np.interp(yy[:, 0], np.arange(sh), rights_s)[:, None]
    feather = 2.5
    wd = np.asarray(Image.fromarray((wall_dil * 255).astype(np.uint8)).resize((bw, bh), Image.BILINEAR), np.float32) / 255
    mL = np.clip((L - xx) / feather + 0.5, 0, 1) * wd
    mR = np.clip((xx - Rr) / feather + 0.5, 0, 1) * wd
    barr = np.asarray(big, dtype=np.float32)
    src_x0 = -WALL_SRC_H * sw / sh / 2  # 原图左边的舞台 x
    boxes = {}
    for side, mask in (('left', mL), ('right', mR)):
        piece = barr.copy()
        piece[:, :, 3] = piece[:, :, 3] * mask
        img = Image.fromarray(np.clip(piece, 0, 255).astype(np.uint8), 'RGBA')
        bb = img.getbbox()
        img = img.crop(bb)
        x0 = src_x0 + bb[0] / WALL_R
        x1 = src_x0 + bb[2] / WALL_R
        y0 = WALL_SRC_TOP + bb[1] / WALL_R
        y1 = WALL_SRC_TOP + bb[3] / WALL_R
        boxes[side] = [round(x0, 4), round(y0, 4), round(x1, 4), round(y1, 4)]
        save(img, f'wall-{side}.webp', 80)
    print('  水墙图层框', boxes)
    with open(os.path.join(os.path.dirname(__file__), 'exo14_wall_boxes.json'), 'w') as f:
        json.dump(boxes, f)
    # 记录走廊边界（舞台坐标），给会众与战车排位用
    for y in range(sh):
        sy = WALL_SRC_TOP + y / sh * WALL_SRC_H
        corridor_rows[y] = (src_x0 + lefts_s[y] / sh * WALL_SRC_H, src_x0 + rights_s[y] / sh * WALL_SRC_H)
    return sh


def corridor_at(y: float, sh: int) -> tuple[float, float]:
    row = int(round((y - WALL_SRC_TOP) / WALL_SRC_H * sh))
    row = max(0, min(sh - 1, row))
    return corridor_rows[row]


def sea_sides(boxes):
    """分海以后两道水墙外侧仍是海（出 14:21–22「水在他们的左右作了墙垣」）：
    宽屏看得到水墙以外，那里要接着是海面，不能露出干海床。
    取水墙每一行最外侧的不透明点，往外铺海面；往里多盖 0.02 H，被水墙挡住。"""
    R = 1200
    x0, y0, x1, y1 = SEA_SIDES_BOX
    W, Hh = int((x1 - x0) * R), int((y1 - y0) * R)
    sea = Image.open(os.path.join(OUT, 'sea-flat.webp')).convert('RGB')
    sx0, sy0, sx1, sy1 = SEA_BOX
    crop = sea.crop((0, 0, sea.width, int((y1 - sy0) / (sy1 - sy0) * sea.height)))
    crop = crop.resize((W, Hh), Image.BILINEAR)
    ys = np.linspace(y0, y1, Hh)
    xs = np.linspace(x0, x1, W)[None, :]
    edges = {}
    for side in ('left', 'right'):
        im = Image.open(os.path.join(OUT, f'wall-{side}.webp')).convert('RGBA')
        a = np.asarray(im.getchannel('A'), np.float32) / 255
        bx0, by0, bx1, by1 = boxes[side]
        e = np.full(Hh, np.nan)
        for i, y in enumerate(ys):
            r = int((y - by0) / (by1 - by0) * im.height)
            if 0 <= r < im.height:
                cols = np.where(a[r] > 0.5)[0]
                if len(cols):
                    c = cols[0] if side == 'left' else cols[-1]
                    e[i] = bx0 + c / im.width * (bx1 - bx0)
        ok = ~np.isnan(e)
        e = np.interp(np.arange(Hh), np.where(ok)[0], e[ok])
        edges[side] = np.array([np.median(e[max(0, i - 6):i + 7]) for i in range(Hh)])[:, None]
    feather = 0.008
    mL = np.clip((edges['left'] + 0.02 - xs) / feather, 0, 1)
    mR = np.clip((xs - (edges['right'] - 0.02)) / feather, 0, 1)
    a = np.maximum(mL, mR) * np.clip((ys[:, None] - HORIZON + 0.004) / 0.004, 0, 1)
    a *= np.clip((y1 - ys[:, None]) / 0.02, 0, 1)
    save(to_img(np.asarray(crop, np.float32), a), 'sea-sides.webp', 76)


SEA_SIDES_BOX = (-1.05, 0.29, 1.05, 0.70)


# ───────────────────────── 人物与战车 ─────────────────────────

ISRAEL = ['crowd/wilderness_man.webp', 'crowd/wilderness_woman.webp', 'crowd/wilderness_elder.webp',
          'crowd/ot_man_1.webp', 'crowd/ot_man_2.webp', 'crowd/ot_woman_1.webp', 'crowd/ot_woman_2.webp']
HAZE_DAY = hexrgb('b9b0a0')


def israel_figs():
    return [trim(load(p)) for p in ISRAEL]


def chariot_unit() -> Image.Image:
    """一辆埃及战车：两匹马 + 车 + 车兵（取自已有立牌拼合），朝左。"""
    ch = trim(load('props-ext/vehicle_egypt_chariot.webp'))
    horse = trim(load('fauna/war_horse.webp')).transpose(Image.FLIP_LEFT_RIGHT)
    guard = trim(load('crowd/egypt_guard.webp'))
    W, Hh = 1400, 700
    c = Image.new('RGBA', (W, Hh), (0, 0, 0, 0))
    chs = ch.resize((int(ch.width * 0.78), int(ch.height * 0.78)), Image.LANCZOS)
    cx, cy = 760, Hh - chs.height - 10
    # 车兵站在车箱里：先画人，再画车把下半身挡住
    gh = int(chs.height * 1.05)
    gs = guard.resize((int(guard.width * gh / guard.height), gh), Image.LANCZOS)
    c.alpha_composite(gs, (cx + int(chs.width * 0.42) - gs.width // 2, cy - int(gh * 0.42)))
    c.alpha_composite(chs, (cx, cy))
    hh = int(chs.height * 1.02)
    hs = horse.resize((int(horse.width * hh / horse.height), hh), Image.LANCZOS)
    back = haze(hs, (60, 45, 35), 0.35)
    c.alpha_composite(back, (cx - hs.width + 210, Hh - hh - 34))
    c.alpha_composite(hs, (cx - hs.width + 150, Hh - hh - 4))
    return trim(c)


def wheel_piece() -> Image.Image:
    ch = load('props-ext/vehicle_egypt_chariot.webp')
    box = (560, 254, 756, 528)
    w = ch.crop(box)
    m = Image.new('L', w.size, 0)
    ImageDraw.Draw(m).ellipse([2, 2, w.width - 2, w.height - 2], fill=255)
    w.putalpha(ImageChops.multiply(w.getchannel('A'), m))
    return trim(w)


def camp(figs, moses_exclusion=(-0.03, 0.03)):
    R = 4000
    box = (-0.36, 0.262, 0.36, 0.318)
    x0, y0, x1, y1 = box
    c = Image.new('RGBA', (int((x1 - x0) * R), int((y1 - y0) * R)), (0, 0, 0, 0))
    pts = []
    for _ in range(300):
        feet = rng.uniform(0.294, 0.314) ** 1.0
        x = rng.gauss(-0.02, 0.12) + 0.03 * math.sin(feet * 900)
        if abs(x) > 0.33:
            continue
        pts.append((feet, x))
    pts.sort()
    for feet, x in pts:
        t = (feet - 0.296) / 0.018
        h = fig_h(feet) * rng.uniform(0.94, 1.05)
        note_fig('camp', x, feet, h)
        paste_fig(c, rng.choice(figs), x, feet, h, R, x0, y0,
                  flip=rng.random() < 0.5, hz=(HAZE_DAY, 0.28 - 0.12 * t))
    save(c, 'camp.webp')


def army_far(unit, guard):
    R = 4000
    box = (0.02, 0.268, 0.50, 0.306)
    x0, y0, x1, y1 = box
    c = Image.new('RGBA', (int((x1 - x0) * R), int((y1 - y0) * R)), (0, 0, 0, 0))
    items = []
    for i in range(16):
        items.append(('u', rng.uniform(0.296, 0.303), 0.10 + i * 0.024 + rng.uniform(-0.006, 0.006)))
    for _ in range(26):
        items.append(('g', rng.uniform(0.297, 0.304), rng.uniform(0.12, 0.48)))
    items.sort(key=lambda it: it[1])
    for kind, feet, x in items:
        h = fig_h(feet) * rng.uniform(0.95, 1.04)
        note_fig('armyFar', x, feet, h, 'chariot' if kind == 'u' else 'person')
        if kind == 'u':
            paste_fig(c, unit, x, feet, h, R, x0, y0, hz=(HAZE_DAY, 0.32))
        else:
            paste_fig(c, guard, x, feet, h, R, x0, y0, flip=rng.random() < 0.3, hz=(HAZE_DAY, 0.32))
    save(c, 'army-far.webp')


def column(figs, sh):
    """以色列人的行列：远段（22 节先出现）与近段。交界处按概率混排，免得出现一刀切的直边。"""
    R = 2000
    box = (-0.24, 0.285, 0.24, 0.69)
    x0, y0, x1, y1 = box
    size = (int((x1 - x0) * R), int((y1 - y0) * R))
    far = Image.new('RGBA', size, (0, 0, 0, 0))
    near = Image.new('RGBA', size, (0, 0, 0, 0))
    y = 0.312
    rows = []
    while y < 0.672:
        rows.append(y)
        fh = fig_h(y)
        y += max(0.0022, fh * 0.26)
    for y in rows:
        fh = fig_h(y)
        l, r = corridor_at(y, sh)
        margin = max(0.004, (r - l) * 0.10)
        l, r = l + margin, r - margin
        step = max(0.003, fh * 0.30)
        x = l + rng.uniform(0, step)
        t = (y - HORIZON) / (BANK_Y - HORIZON)
        p_near = min(1.0, max(0.0, (y - COL_MIX0) / (COL_MIX1 - COL_MIX0)))
        while x < r:
            if rng.random() < 0.86:
                to_near = rng.random() < p_near
                target = near if to_near else far
                fx_, h = x + rng.uniform(-step * 0.3, step * 0.3), fh * rng.uniform(0.93, 1.05)
                note_fig('columnNear' if to_near else 'columnFar', fx_, y, h)
                paste_fig(target, rng.choice(figs), fx_, y, h, R, x0, y0, flip=rng.random() < 0.5,
                          hz=(hexrgb('7f8a96'), 0.45 * (1 - t)))
            x += step * rng.uniform(0.85, 1.25)
    save(far.crop((0, 0, size[0], int((COL_FAR_Y1 - y0) * R))), 'column-far.webp')
    save(near.crop((0, int((COL_NEAR_Y0 - y0) * R), size[0], size[1])), 'column-near.webp')


def army_corridor(unit, guard, wheel, sh, confused=False):
    R = 2400
    box = (-0.13, 0.282, 0.13, 0.405)
    x0, y0, x1, y1 = box
    c = Image.new('RGBA', (int((x1 - x0) * R), int((y1 - y0) * R)), (0, 0, 0, 0))
    lrng = random.Random(77)
    items = []
    y = 0.310
    while y < 0.392:
        l, r = corridor_at(y, sh)
        n = max(1, int((r - l) / 0.03))
        for i in range(n):
            x = lerp(l, r, (i + 0.5) / n) + lrng.uniform(-0.006, 0.006)
            items.append((y + lrng.uniform(-0.002, 0.002), x, lrng.random()))
        y += 0.012 + (y - HORIZON) * 0.25
    items.sort()
    for feet, x, k in items:
        t = (feet - HORIZON) / 0.1
        h = fig_h(feet)
        layer = 'armyConfused' if confused else 'armyCorridor'
        note_fig(layer, x, feet, h, 'chariot' if k < 0.72 else 'person')
        hz = (hexrgb('7c8796'), 0.38 * (1 - t))
        if k < 0.72:
            rot = lrng.uniform(-24, 24) if confused else 0
            paste_fig(c, unit, x, feet, h, R, x0, y0, flip=(k < 0.25) and confused, rot=rot, hz=hz)
            if confused and lrng.random() < 0.6:
                paste_fig(c, wheel, x + lrng.uniform(-0.02, 0.02), feet + 0.002, h * 0.42, R, x0, y0,
                          rot=lrng.uniform(0, 80), hz=hz)
        else:
            paste_fig(c, guard, x, feet, h, R, x0, y0, flip=lrng.random() < 0.5,
                      rot=lrng.uniform(-14, 14) if confused else 0, hz=hz)
    save(c, 'army-confused.webp' if confused else 'army-corridor.webp')


MOSES_SHORE = (-0.12, 0.79)  # 摩西在近岸人群前排：和众人同一地面、同一比例
MOSES_BODY = 0.93  # 摩西立牌（裁掉透明边后）里，头顶到脚底占整张高度的比例


# 宽屏（电脑、iPad 横屏）也要看到人群铺开，不只手机竖屏那一截
SHORE_BOX = (-0.80, 0.50, 0.80, 0.82)


def shore_crowd(figs):
    R = 1400
    box = SHORE_BOX
    x0, y0, x1, y1 = box
    c = Image.new('RGBA', (int((x1 - x0) * R), int((y1 - y0) * R)), (0, 0, 0, 0))
    pts = []
    for _ in range(240):
        feet = rng.uniform(0.676, 0.80)
        x = rng.uniform(-0.78, 0.78)
        # 中间留出走廊出口，让人看得见身后的海
        if abs(x) < 0.07 and feet < 0.72:
            continue
        # 摩西身前身后留一点空，免得被人挡住
        if abs(x - MOSES_SHORE[0]) < 0.045 and feet > MOSES_SHORE[1] - 0.05:
            continue
        pts.append((feet, x, None))
    pts.append((MOSES_SHORE[1], MOSES_SHORE[0], 'moses'))
    pts.sort(key=lambda p: p[0])
    moses = trim(load('persons-hd/moses_elder_red_sea_staff.webp'))
    for feet, x, who in pts:
        t = (feet - 0.676) / 0.124
        h = fig_h(feet) * (1.0 if who else rng.uniform(0.94, 1.05))
        note_fig('shore', x, feet, h, who or 'person')
        # 摩西立牌的杖高出头顶，身子约占图高 93%：按身高对齐众人
        ph = h / MOSES_BODY if who else h
        paste_fig(c, moses if who else rng.choice(figs), x, feet, ph, R, x0, y0,
                  flip=False if who else rng.random() < 0.5, hz=(hexrgb('b7a58a'), 0.12 * (1 - t)))
    save(c, 'shore-crowd.webp')


def main():
    print('天空')
    sky('sky-day.webp', [hexrgb('5f7f9f'), hexrgb('9fb2bf'), hexrgb('ecd6a8'), hexrgb('e2c79a')],
        cloud_lit=hexrgb('f6e7c6'), cloud_shadow=hexrgb('8d8a92'), cloud_amt=0.85,
        glow=(0.0, hexrgb('fbe6b4'), 0.75))
    sky('sky-night.webp', [hexrgb('070d1c'), hexrgb('111c33'), hexrgb('2a3048'), hexrgb('262a3c')],
        cloud_lit=hexrgb('3c4560'), cloud_shadow=hexrgb('161c2c'), cloud_amt=0.7, stars=True)
    sky('sky-dawn.webp', [hexrgb('3c5272'), hexrgb('8b8fae'), hexrgb('e9b6a0'), hexrgb('d9a98f')],
        cloud_lit=hexrgb('f3c6ae'), cloud_shadow=hexrgb('6f6a86'), cloud_amt=0.8,
        glow=(0.0, hexrgb('f6d2bd'), 0.35))
    print('地面')
    far_shore()
    sea_flat()
    seabed()
    near_bank()
    foam_close()
    print('水墙')
    sh = split_walls()
    with open(os.path.join(os.path.dirname(__file__), 'exo14_wall_boxes.json')) as f:
        sea_sides(json.load(f))
    print('人物与战车')
    figs = israel_figs()
    unit = chariot_unit()
    guard = trim(load('crowd/egypt_guard.webp'))
    wheel = wheel_piece()
    camp(figs)
    army_far(unit, guard)
    column(figs, sh)
    army_corridor(unit, guard, wheel, sh)
    army_corridor(unit, guard, wheel, sh, confused=True)
    shore_crowd(figs)
    # 抽样：每层最多 40 个，按脚的远近均匀取
    out = {}
    for layer, items in FIG_SAMPLES.items():
        items.sort(key=lambda it: it[1])
        step = max(1, len(items) // 40)
        picked = items[::step]
        out[layer] = picked + [it for it in items if it[3] == 'moses' and it not in picked]
    with open(os.path.join(os.path.dirname(__file__), 'exo14_figures.json'), 'w') as f:
        json.dump(out, f)
    print('完成 →', os.path.relpath(OUT, ROOT))


if __name__ == '__main__':
    sys.exit(main())

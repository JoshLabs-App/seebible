#!/usr/bin/env python3
"""地图地名专图：把 3×2 拼图（纯色底）切成 304×304 透明底 WebP，主体贴底。
用法：python3 scripts/cut-map-sheet.py <拼图.png> <左上> <中上> <右上> <左下> <中下> <右下>（名字写 - 表示跳过）"""
import sys
from pathlib import Path

import cv2
import numpy as np
from PIL import Image

SIZE, SIDE, TOP = 304, 268, 300
OUT = Path(__file__).resolve().parent.parent / 'public/sprites/map'


def grow(mask, n):
    return cv2.dilate(mask.astype(np.uint8), np.ones((3, 3), np.uint8), iterations=n) > 0


def cutout(rgb):
    """按与底色的距离抠底：只清掉与画面边缘相连的底色，边缘一圈还原真实颜色。"""
    f = rgb.astype(np.float32)
    h, w, _ = f.shape
    yy, xx = np.mgrid[0:h, 0:w] / max(h, w)
    rim = np.ones((h, w), bool)
    rim[12:-12, 12:-12] = False
    A = np.stack([np.ones(rim.sum()), xx[rim], yy[rim]], 1)
    coef = np.linalg.lstsq(A, f[rim], rcond=None)[0]
    bg = coef[0] + xx[..., None] * coef[1] + yy[..., None] * coef[2]
    d = np.linalg.norm(f - bg, axis=2)
    _, lab = cv2.connectedComponents((d < 26).astype(np.uint8), connectivity=4)
    edge = set(np.unique(np.r_[lab[0], lab[-1], lab[:, 0], lab[:, -1]])) - {0}
    back = np.isin(lab, list(edge))
    near = grow(back, 3)
    a = np.where(near, np.clip((d - 14) / 60, 0, 1), 1.0)
    a[back & (d < 18)] = 0
    safe = np.maximum(a, 0.05)[..., None]
    clean = np.clip((f - bg * (1 - a[..., None])) / safe, 0, 255)
    return np.dstack([np.where(near[..., None], clean, f), a * 255]).astype(np.uint8)


def main():
    src, names = sys.argv[1], sys.argv[2:]
    rgba = cutout(np.array(Image.open(src).convert('RGB')))
    h, w = rgba.shape[:2]
    n, lab, st, cen = cv2.connectedComponentsWithStats((rgba[..., 3] > 40).astype(np.uint8), connectivity=8)
    for i, name in enumerate(names):
        if name == '-':
            continue
        r, c = divmod(i, 3)
        mine = [k for k in range(1, n) if int(cen[k][1] * 2 // h) == r and int(cen[k][0] * 3 // w) == c and st[k][4] > 60]
        mask = np.isin(lab, mine)
        x0, y0 = min(st[k][0] for k in mine), min(st[k][1] for k in mine)
        x1, y1 = max(st[k][0] + st[k][2] for k in mine), max(st[k][1] + st[k][3] for k in mine)
        cell = rgba.copy()
        cell[~grow(mask, 2), 3] = 0
        im = Image.fromarray(cell[y0:y1, x0:x1], 'RGBA')
        k = min(SIDE / im.width, TOP / im.height)
        im = im.convert('RGBa').resize((round(im.width * k), round(im.height * k)), Image.LANCZOS).convert('RGBA')
        card = Image.new('RGBA', (SIZE, SIZE))
        card.paste(im, ((SIZE - im.width) // 2, SIZE - im.height))
        card.save(OUT / f'{name}.webp', quality=82, method=6, alpha_quality=90)
        edge = x0 <= 2 or x1 >= w - 2 or y0 <= 2 or y1 >= h - 2
        print(name, im.size, (OUT / f'{name}.webp').stat().st_size, '碰到画面边' if edge else '')


main()

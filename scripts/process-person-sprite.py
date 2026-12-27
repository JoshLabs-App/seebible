#!/usr/bin/env python3
"""
圣经人物立牌后处理与去白边归一化工具 v2（Zero-Shadow, Hole-Aware & Zero-Fringe）

用法：
  python3 scripts/process-person-sprite.py <input_img> <output_webp> --size 512

核心流程：
1. 四角采样背景色 + 外部连通域泛洪抠除；
2. 自动检测并抠除「手臂缝/器物绳索围成的封闭背景空洞」（低色差+低方差判定，不伤及白衣褶皱）；
3. 2px 邻域边缘软羽化与颜色去污（Color Decontamination），彻底消除卷发/衣物白边锯齿；
4. 脚底基线对齐（底边留白 2%，其余居中自适应缩放）输出标准 RGBA .webp。
"""

import argparse
import json
from collections import deque
from pathlib import Path

import numpy as np
from PIL import Image, ImageFilter


def estimate_bg_color(rgb: np.ndarray) -> np.ndarray:
    h, w, _ = rgb.shape
    corners = np.vstack([
        rgb[0:6, 0:6].reshape(-1, 3),
        rgb[0:6, max(0, w - 6):w].reshape(-1, 3),
        rgb[max(0, h - 6):h, 0:6].reshape(-1, 3),
        rgb[max(0, h - 6):h, max(0, w - 6):w].reshape(-1, 3),
    ])
    return np.median(corners, axis=0)


def build_bg_mask(rgb: np.ndarray, bg: np.ndarray, tol: float = 32.0) -> np.ndarray:
    h, w, _ = rgb.shape
    dist = np.linalg.norm(rgb.astype(np.float32) - bg.astype(np.float32), axis=2)
    is_bg_candidate = dist <= tol

    # 1. 外部边缘泛洪
    bg_mask = np.zeros((h, w), dtype=bool)
    q: deque[tuple[int, int]] = deque()

    for x in range(w):
        for y in (0, h - 1):
            if is_bg_candidate[y, x] and not bg_mask[y, x]:
                bg_mask[y, x] = True
                q.append((y, x))
    for y in range(h):
        for x in (0, w - 1):
            if is_bg_candidate[y, x] and not bg_mask[y, x]:
                bg_mask[y, x] = True
                q.append((y, x))

    while q:
        cy, cx = q.popleft()
        for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
            if 0 <= ny < h and 0 <= nx < w and not bg_mask[ny, nx] and is_bg_candidate[ny, nx]:
                bg_mask[ny, nx] = True
                q.append((ny, nx))

    # 2. 检测手臂/绳索/杖围成的封闭背景空洞（仅抠除小面积纯平背景空洞，保护大面积白衣高光）
    strict_hole_cand = (dist <= tol * 0.85) & (~bg_mask)
    hole_visited = np.zeros((h, w), dtype=bool)
    ys, xs = np.where(strict_hole_cand)
    for sy, sx in zip(ys, xs):
        if hole_visited[sy, sx]:
            continue
        comp: list[tuple[int, int]] = []
        hq: deque[tuple[int, int]] = deque([(sy, sx)])
        hole_visited[sy, sx] = True
        while hq:
            cy, cx = hq.popleft()
            comp.append((cy, cx))
            for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                if (
                    0 <= ny < h
                    and 0 <= nx < w
                    and not hole_visited[ny, nx]
                    and strict_hole_cand[ny, nx]
                ):
                    hole_visited[ny, nx] = True
                    hq.append((ny, nx))
        if 12 <= len(comp) <= int(h * w * 0.015):
            c_idx = np.array(comp)
            c_dists = dist[c_idx[:, 0], c_idx[:, 1]]
            c_rgb = rgb[c_idx[:, 0], c_idx[:, 1]].astype(np.float32)
            # 绿/灰绿幕时看色相一致性（G 通道突出），纯白底时看绝对色距
            bg_tint = float(bg[1]) - 0.5 * (float(bg[0]) + float(bg[2]))
            mean_rgb = c_rgb.mean(axis=0)
            c_tint = float(mean_rgb[1]) - 0.5 * (float(mean_rgb[0]) + float(mean_rgb[2]))
            is_chroma_match = bg_tint >= 5.0 and c_tint >= 4.0 and float(c_dists.mean()) <= 26.0
            is_flat_match = float(c_dists.mean()) <= 16.0 and float(c_rgb.std()) <= 6.0
            if (is_chroma_match or is_flat_match) and float(c_rgb.std()) <= 9.0:
                bg_mask[c_idx[:, 0], c_idx[:, 1]] = True

    return bg_mask


def dilate_mask(mask: np.ndarray, radius: int = 2) -> np.ndarray:
    cur = mask.copy()
    for _ in range(radius):
        padded = np.pad(cur, 1, mode='constant', constant_values=True)
        cur = (
            padded[:-2, 1:-1]
            | padded[2:, 1:-1]
            | padded[1:-1, :-2]
            | padded[1:-1, 2:]
            | cur
        )
    return cur


def decontaminate_edges(rgba: np.ndarray, bg: np.ndarray, bg_mask: np.ndarray) -> np.ndarray:
    out = rgba.astype(np.float32).copy()
    rgb = out[:, :, :3]
    alpha = out[:, :, 3]

    # 扩宽至 2px 过渡带，消除卷发与衣物边缘白边
    near_bg = dilate_mask(bg_mask, radius=2) & (~bg_mask)
    dist = np.linalg.norm(rgb - bg.astype(np.float32), axis=2)

    edge_soft = near_bg & (dist < 82.0)
    t = np.clip((dist - 24.0) / 58.0, 0.0, 1.0)
    new_alpha = np.where(bg_mask, 0.0, np.where(edge_soft, alpha * t, alpha))

    # 颜色去污：剥离混入边缘半透明像素的背景色
    a_norm = np.clip(new_alpha / 255.0, 0.0, 1.0)
    safe_a = np.maximum(a_norm, 0.22)[..., None]
    decontam_rgb = np.where(
        edge_soft[..., None] & (a_norm[..., None] > 0.02),
        np.clip((rgb - (1.0 - a_norm[..., None]) * bg[None, None, :]) / safe_a, 0.0, 255.0),
        rgb,
    )

    out[:, :, :3] = decontam_rgb
    out[:, :, 3] = np.where(new_alpha < 14.0, 0.0, new_alpha)
    return np.clip(out, 0, 255).astype(np.uint8)


def normalize_canvas(rgba_img: Image.Image, target_size: int, bottom_margin_ratio: float = 0.02) -> tuple[Image.Image, dict]:
    alpha = np.array(rgba_img)[:, :, 3]
    ys, xs = np.where(alpha > 14)
    if len(ys) == 0:
        raise ValueError('抠底后未检测到有效前景像素')

    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    cropped = rgba_img.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    usable_h = int(target_size * (1.0 - bottom_margin_ratio - 0.04))
    usable_w = int(target_size * 0.92)
    scale = min(usable_w / cw, usable_h / ch)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    canvas = Image.new('RGBA', (target_size, target_size), (0, 0, 0, 0))
    paste_x = (target_size - nw) // 2
    paste_y = target_size - int(round(target_size * bottom_margin_ratio)) - nh
    canvas.paste(resized, (paste_x, max(0, paste_y)), resized)

    qa = {
        'size': [target_size, target_size],
        'mode': canvas.mode,
        'occupiedWidthRatio': round(nw / target_size, 3),
        'occupiedHeightRatio': round(nh / target_size, 3),
        'bottomMarginRatio': bottom_margin_ratio,
    }
    return canvas, qa


def main() -> None:
    parser = argparse.ArgumentParser(description='圣经人物立牌去阴影去白边并归一化尺寸')
    parser.add_argument('input', type=Path, help='输入原图路径（PNG/WebP/JPG）')
    parser.add_argument('output', type=Path, help='输出 RGBA .webp 路径')
    parser.add_argument('--size', type=int, default=512, choices=[256, 384, 512, 768, 1024], help='目标正方形边长')
    parser.add_argument('--tol', type=float, default=32.0, help='背景色容差')
    args = parser.parse_args()

    img = Image.open(args.input).convert('RGBA')
    arr = np.array(img)
    rgb = arr[:, :, :3]

    if np.min(arr[:, :, 3]) > 240:
        bg = estimate_bg_color(rgb)
        bg_mask = build_bg_mask(rgb, bg, tol=args.tol)
        arr = decontaminate_edges(arr, bg, bg_mask)
    else:
        # 已有语义抠图 Alpha 通道：保留平滑抗锯齿过渡，同时清理贴近透明边的孤立纯白/纯绿残留小噪点
        alpha = arr[:, :, 3].astype(np.float32)
        alpha = np.where(alpha < 18.0, 0.0, alpha)

        # 若为白底原图，清理手肘/指缝间被 Vision 漏留的小面积纯白背景块（>240 且连通面积 < 450px）
        rgb_f = arr[:, :, :3].astype(np.float32)
        near_pure_white = (rgb_f[:, :, 0] > 238.0) & (rgb_f[:, :, 1] > 238.0) & (rgb_f[:, :, 2] > 238.0) & (alpha > 0.0)
        if near_pure_white.any():
            h_img, w_img = alpha.shape
            visited_w = np.zeros((h_img, w_img), dtype=bool)
            wy, wx = np.where(near_pure_white)
            for sy, sx in zip(wy, wx):
                if visited_w[sy, sx]:
                    continue
                comp_w = []
                wq = deque([(sy, sx)])
                visited_w[sy, sx] = True
                while wq:
                    cy, cx = wq.popleft()
                    comp_w.append((cy, cx))
                    for ny, nx in ((cy - 1, cx), (cy + 1, cx), (cy, cx - 1), (cy, cx + 1)):
                        if 0 <= ny < h_img and 0 <= nx < w_img and not visited_w[ny, nx] and near_pure_white[ny, nx]:
                            visited_w[ny, nx] = True
                            wq.append((ny, nx))
                if len(comp_w) <= 600:
                    c_arr = np.array(comp_w)
                    alpha[c_arr[:, 0], c_arr[:, 1]] = 0.0

        alpha_smooth = np.array(
            Image.fromarray(alpha.astype(np.uint8), mode='L').filter(ImageFilter.GaussianBlur(radius=0.55)),
            dtype=np.float32,
        )
        # 保留主体内部 100% 不透明，仅平滑半透明边界消除锯齿
        alpha = np.where(alpha >= 245.0, 255.0, alpha_smooth)
        arr[:, :, 3] = np.clip(alpha, 0, 255).astype(np.uint8)

    processed = Image.fromarray(arr, mode='RGBA')
    final_img, qa = normalize_canvas(processed, args.size)

    args.output.parent.mkdir(parents=True, exist_ok=True)
    final_img.save(args.output, format='WEBP', quality=92, method=6)
    print(json.dumps({'ok': True, 'output': str(args.output), 'qa': qa}, ensure_ascii=False))


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
AoE2 风格 5 角度 -> 8 方向精灵图集打包脚本（可全书复用）：
- 复用 scripts/process-person-sprite.py 的四角泛洪 + 封闭空洞剔除 + 2px 边缘去污算法；
- 额外执行绿幕溢出抑制（Anti-Spill），消除斜逆光绿边；
- 统一 5 帧（0°/45°/90°/135°/180°）人物身高比例与脚底基线（底留 2%），
  拼成 5 等宽方格 RGBA .webp 并输出棋盘格质检对照条。

用法：
  python3 scripts/pack-8dir-sheet.py \
    --front public/sprites/crowd/egypt_guard.webp \
    --views v45.png v90.png v135.png v180.png \
    --out public/sprites/crowd/egypt_guard_8dir.webp \
    --qa qa_check.jpg
"""

import argparse
import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
PROCESS_MOD_PATH = ROOT / "scripts" / "process-person-sprite.py"


def load_matting_module():
    spec = importlib.util.spec_from_file_location("process_person_sprite", str(PROCESS_MOD_PATH))
    if spec is None or spec.loader is None:
        raise RuntimeError(f"无法加载 {PROCESS_MOD_PATH}")
    mod = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(mod)
    return mod


def suppress_green_spill(rgba: np.ndarray) -> np.ndarray:
    """对边缘半透明及受绿幕漫反射像素抑制过剩绿色通道，避免在黄沙背景透出绿边。"""
    out = rgba.astype(np.float32).copy()
    r, g, b, a = out[:, :, 0], out[:, :, 1], out[:, :, 2], out[:, :, 3]
    near_edge = (a > 0) & (a < 248)
    green_excess = g - np.maximum(r, b)
    mask = near_edge & (green_excess > 8.0)
    out[:, :, 1] = np.where(mask, np.maximum(r, b) + 4.0, g)
    return np.clip(out, 0, 255).astype(np.uint8)


def cut_and_clean(img_path: Path, matting, tol: float) -> Image.Image:
    img = Image.open(img_path).convert("RGBA")
    arr = np.array(img)
    if np.min(arr[:, :, 3]) > 240:
        rgb = arr[:, :, :3].astype(np.float32)
        bg = matting.estimate_bg_color(arr[:, :, :3]).astype(np.float32)
        bg_mask = matting.build_bg_mask(arr[:, :, :3], bg, tol=tol)

        # 若为纯绿幕图（G 通道显著高于 R/B），直抠所有被手臂、长矛杆、盾牌围住的任意大小封闭绿屏空洞
        bg_tint = float(bg[1]) - 0.5 * (float(bg[0]) + float(bg[2]))
        if bg_tint >= 8.0:
            dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)
            green_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
            interior_green = ((green_excess >= 14.0) & (dist <= 145.0)) | (
                (green_excess >= 26.0) & (rgb[:, :, 1] >= 75.0)
            )
            bg_mask = bg_mask | interior_green

        arr = matting.decontaminate_edges(arr, bg, bg_mask)
        if bg_tint >= 6.0:
            arr = suppress_green_spill(arr)
    return Image.fromarray(arr, mode="RGBA")


def pack_cell(rgba_img: Image.Image, cell_size: int, bottom_margin_ratio: float = 0.02) -> tuple[Image.Image, dict]:
    arr = np.array(rgba_img)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 14)
    if len(ys) == 0:
        raise ValueError("抠底后未检测到有效前景像素")

    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    cropped = rgba_img.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    # 以身高占 88% 格高为统一视觉基线；仅在极宽侧面时限制宽度 <= 92% 格宽
    target_h = cell_size * 0.88
    max_w = cell_size * 0.92
    scale = min(target_h / ch, max_w / cw)
    nw = max(1, int(round(cw * scale)))
    nh = max(1, int(round(ch * scale)))

    resized = cropped.resize((nw, nh), Image.Resampling.LANCZOS)
    cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
    paste_x = (cell_size - nw) // 2
    paste_y = max(0, cell_size - int(round(cell_size * bottom_margin_ratio)) - nh)
    cell.paste(resized, (paste_x, paste_y), resized)

    return cell, {
        "wRatio": round(nw / cell_size, 3),
        "hRatio": round(nh / cell_size, 3),
        "bottomY": paste_y + nh,
    }


def make_checkerboard(width: int, height: int, tile: int = 16) -> Image.Image:
    yy, xx = np.indices((height, width))
    board = ((xx // tile) + (yy // tile)) % 2
    rgb = np.where(board[..., None] == 0, np.array([218, 222, 226], dtype=np.uint8), np.array([188, 194, 200], dtype=np.uint8))
    return Image.fromarray(rgb, mode="RGB")


def split_strip_into_five(cleaned: Image.Image) -> list[Image.Image]:
    """将横向 5 视角人物设定图按前景列密度谷底精确切分为 5 帧独立 RGBA 图。"""
    arr = np.array(cleaned)
    alpha = arr[:, :, 3] > 20
    h, w = alpha.shape
    # 过滤高度太小的边缘噪点列，计算每列前景像素密度
    col_counts = alpha.sum(axis=0).astype(np.float32)

    # 先尝试找连续非空 X 区间
    active = col_counts > max(6, int(h * 0.02))
    runs: list[tuple[int, int]] = []
    in_run = False
    start = 0
    for x in range(w):
        if active[x] and not in_run:
            in_run = True
            start = x
        elif not active[x] and in_run:
            in_run = False
            if x - start >= max(18, int(w * 0.035)):
                runs.append((start, x))
    if in_run and w - start >= max(18, int(w * 0.035)):
        runs.append((start, w))

    # 合并间隔极小的同人碎片 (< 1.2% 宽)
    merged: list[tuple[int, int]] = []
    gap_tol = max(6, int(w * 0.012))
    for r0, r1 in runs:
        if merged and r0 - merged[-1][1] <= gap_tol:
            merged[-1] = (merged[-1][0], r1)
        else:
            merged.append((r0, r1))

    if len(merged) == 5:
        bounds = merged
    else:
        # 回退：在有效前景总区间 [fx0, fx1] 内，于 4 个 1/5 等分点附近 ±7% 宽搜寻最低前景密度谷底作为切缝
        nz = np.where(col_counts > 4)[0]
        if len(nz) < 50:
            raise ValueError("横条图抠图后有效前景过少，无法切分 5 帧")
        fx0, fx1 = int(nz.min()), int(nz.max()) + 1
        span = fx1 - fx0
        cuts = [fx0]
        search_r = max(12, int(span * 0.075))
        for k in range(1, 5):
            center = fx0 + int(round(span * (k / 5.0)))
            lo = max(cuts[-1] + 24, center - search_r)
            hi = min(fx1 - 24 * (5 - k), center + search_r)
            if hi <= lo:
                cuts.append(center)
            else:
                local = col_counts[lo:hi]
                best_x = lo + int(np.argmin(local))
                cuts.append(best_x)
        cuts.append(fx1)
        bounds = [(cuts[i], cuts[i + 1]) for i in range(5)]

    frames: list[Image.Image] = []
    for x0, x1 in bounds:
        pad = 2
        cx0 = max(0, x0 - pad)
        cx1 = min(w, x1 + pad)
        crop = cleaned.crop((cx0, 0, cx1, h))
        c_arr = np.array(crop)
        if (c_arr[:, :, 3] > 20).sum() < 150:
            raise ValueError(f"切分格 [{x0}:{x1}] 有效像素过少")
        frames.append(crop)
    return frames


def main() -> None:
    parser = argparse.ArgumentParser(description="打包 AoE2 5 角度 -> 8 方向立牌图集")
    parser.add_argument("--front", type=Path, required=False, help="0° 正面母本图路径")
    parser.add_argument("--views", type=Path, nargs=4, required=False, metavar=("V45", "V90", "V135", "V180"))
    parser.add_argument("--strip", type=Path, required=False, help="5 视角横向长图路径 (0°..180° 从左到右)")
    parser.add_argument("--override-front", type=Path, required=False, help="可选：覆盖第 0 帧的母本图")
    parser.add_argument("--flip-cols", type=str, default="", help="可选：逗号分隔需水平镜像翻转的列号，如 3")
    parser.add_argument("--out", type=Path, required=True, help="输出 5 列图集 RGBA WebP 路径")
    parser.add_argument("--qa", type=Path, required=False, help="可选输出棋盘格质检图路径")
    parser.add_argument("--cell", type=int, default=320, help="单格正方形像素边长（默认 320）")
    parser.add_argument("--tol", type=float, default=34.0, help="背景抠除容差")
    args = parser.parse_args()

    matting = load_matting_module()
    labels = ["0° Front", "45° Front-R", "90° Right", "135° Back-R", "180° Back"]
    sheet = Image.new("RGBA", (args.cell * 5, args.cell), (0, 0, 0, 0))
    meta = []

    if args.strip:
        cleaned_strip = cut_and_clean(args.strip, matting, args.tol)
        raw_frames = split_strip_into_five(cleaned_strip)
        if args.override_front:
            raw_frames[0] = cut_and_clean(args.override_front, matting, args.tol)
        flip_set = {int(x) for x in args.flip_cols.split(",") if x.strip().isdigit()}
        for idx, frm in enumerate(raw_frames):
            if idx in flip_set:
                frm = frm.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
            cell, info = pack_cell(frm, args.cell)
            sheet.paste(cell, (idx * args.cell, 0), cell)
            meta.append({"col": idx, "label": labels[idx], "src": f"{args.strip}#slice{idx}", **info})
    else:
        if not args.front or not args.views:
            raise SystemExit("必须提供 --strip 或同时提供 --front 与 --views")
        inputs = [args.front, *args.views]
        for idx, src in enumerate(inputs):
            cleaned = cut_and_clean(src, matting, args.tol)
            cell, info = pack_cell(cleaned, args.cell)
            sheet.paste(cell, (idx * args.cell, 0), cell)
            meta.append({"col": idx, "label": labels[idx], "src": str(src), **info})

    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, format="WEBP", quality=92, method=6)

    if args.qa:
        pad_top = 34
        qa_h = args.cell + pad_top
        qa_w = args.cell * 5
        bg = make_checkerboard(qa_w, qa_h)
        draw = ImageDraw.Draw(bg)
        draw.rectangle([0, 0, qa_w, pad_top], fill=(24, 28, 36))
        bg.paste(sheet, (0, pad_top), sheet)
        baseline_y = pad_top + args.cell - int(round(args.cell * 0.02))
        draw.line([(0, baseline_y), (qa_w, baseline_y)], fill=(235, 90, 70), width=1)
        for idx, item in enumerate(meta):
            x = idx * args.cell
            if idx > 0:
                draw.line([(x, 0), (x, qa_h)], fill=(90, 96, 110), width=1)
            draw.text((x + 10, 10), f"[{idx}] {item['label']} · H:{int(item['hRatio']*100)}%", fill=(244, 224, 152))
        args.qa.parent.mkdir(parents=True, exist_ok=True)
        bg.save(args.qa, format="JPEG", quality=92)

    print(json.dumps({"ok": True, "out": str(args.out), "size": [args.cell * 5, args.cell], "cells": meta}, ensure_ascii=False))


if __name__ == "__main__":
    main()

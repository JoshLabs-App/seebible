#!/usr/bin/env python3
"""
AoE2 风格 5 角度 × 4 步态帧 (5x4 = 20 格 -> 8 方向动态步行) 精灵图集自动抠底、稳重对齐与打包脚本：
- 输入同一单位的 5 张 4 帧水平步态横条（0° / 45° / 90° / 135° / 180°）；
- 自动抠除纯绿幕背景及所有封闭绿幕空洞（双腿间、驼腿间、缰绳圈、手臂与长矛空隙），并执行边缘去绿溢（Anti-Spill）；
- 智能切分每张横条中的 4 帧人物/骆驼，同角度 4 帧共享统一缩放系数（防忽大忽小），
  按上半身（头胸/驼峰）水平质心锁定中心轴（防迈步时躯干左右抽动），脚底贴齐统一基线；
- 输出 5 列 × 4 行 RGBA WebP 图集与带基线/中轴辅助线的棋盘格质检大表。
"""

import argparse
import importlib.util
import json
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw
from scipy import ndimage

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
    out = rgba.astype(np.float32).copy()
    r, g, b, a = out[:, :, 0], out[:, :, 1], out[:, :, 2], out[:, :, 3]
    has_alpha = a > 0
    green_excess = g - np.maximum(r, b)
    # 边缘半透明像素强力去绿，内部轻度反射溢出温和压制
    edge_mask = has_alpha & (a < 250) & (green_excess > 5.0)
    out[:, :, 1] = np.where(edge_mask, np.maximum(r, b) + 2.0, g)
    inner_spill = has_alpha & (a >= 250) & (green_excess > 18.0)
    out[:, :, 1] = np.where(inner_spill, np.maximum(r, b) + 8.0, out[:, :, 1])
    return np.clip(out, 0, 255).astype(np.uint8)


def cut_and_clean_strip(img_path: Path, matting, tol: float = 38.0) -> np.ndarray:
    img = Image.open(img_path).convert("RGBA")
    arr = np.array(img)
    if np.min(arr[:, :, 3]) > 240:
        rgb = arr[:, :, :3].astype(np.float32)
        bg = matting.estimate_bg_color(arr[:, :, :3]).astype(np.float32)
        bg_mask = matting.build_bg_mask(arr[:, :, :3], bg, tol=tol)

        bg_tint = float(bg[1]) - 0.5 * (float(bg[0]) + float(bg[2]))
        if bg_tint >= 8.0:
            dist = np.linalg.norm(rgb - bg[None, None, :], axis=2)
            green_excess = rgb[:, :, 1] - np.maximum(rgb[:, :, 0], rgb[:, :, 2])
            # 抠净所有封闭绿幕空洞（双腿间、四条驼腿间、缰绳内圈、长矛与手臂间）
            interior_green = ((green_excess >= 11.0) & (dist <= 82.0)) | (
                (green_excess >= 22.0) & (rgb[:, :, 1] >= 95.0)
            )
            bg_mask = bg_mask | interior_green

        arr = matting.decontaminate_edges(arr, bg, bg_mask)
        if bg_tint >= 6.0:
            arr = suppress_green_spill(arr)

    # 剔除散落微尘噪点 (< 90 像素的孤立碎点)
    fg = arr[:, :, 3] > 18
    labeled, num = ndimage.label(fg)
    if num > 0:
        sizes = ndimage.sum(fg, labeled, range(1, num + 1))
        remove_labels = {idx + 1 for idx, sz in enumerate(sizes) if sz < 90}
        if remove_labels:
            dust_mask = np.isin(labeled, list(remove_labels))
            arr[dust_mask, 3] = 0
    return arr


def split_four_frames(rgba_arr: np.ndarray, key_label: str) -> list[np.ndarray]:
    alpha = rgba_arr[:, :, 3]
    col_fg = (alpha > 20).sum(axis=0)
    active_xs = np.where(col_fg > 3)[0]
    if len(active_xs) < 40:
        raise ValueError(f"{key_label}: 未检测到有效前景")

    # 水平闭合 <= 6px 的细小断裂（如矛尖与手部极细连接），识别独立人物段
    occupied = col_fg > 2
    bridged = ndimage.binary_closing(occupied, structure=np.ones(7, dtype=bool))
    spans: list[tuple[int, int]] = []
    in_span = False
    s0 = 0
    for x, val in enumerate(bridged):
        if val and not in_span:
            s0 = x
            in_span = True
        elif not val and in_span:
            if x - s0 >= 24:
                spans.append((s0, x))
            in_span = False
    if in_span and len(bridged) - s0 >= 24:
        spans.append((s0, len(bridged)))

    # 若恰好切出 >4 段（如某帧小配件略分离），合并间距最近的两小段直至 4 段
    while len(spans) > 4:
        best_i = 0
        best_gap = 10**9
        for i in range(len(spans) - 1):
            gap = spans[i + 1][0] - spans[i][1]
            combined_w = spans[i + 1][1] - spans[i][0]
            score = gap * 4 + combined_w
            if score < best_gap:
                best_gap = score
                best_i = i
        spans[best_i : best_i + 2] = [(spans[best_i][0], spans[best_i + 1][1])]

    # 若 <4 段（相邻两帧矛尖轻微擦碰），在整条有效区间 25%/50%/75% 附近找最深谷底切分
    if len(spans) != 4:
        x_min, x_max = int(active_xs.min()), int(active_xs.max()) + 1
        total_w = x_max - x_min
        smooth_fg = ndimage.uniform_filter1d(col_fg.astype(np.float32), size=7)
        cuts = [x_min]
        for q in (1, 2, 3):
            center = x_min + int(round(total_w * q / 4.0))
            half_win = max(16, int(round(total_w * 0.085)))
            lo = max(cuts[-1] + 24, center - half_win)
            hi = min(x_max - 24 * (4 - q), center + half_win)
            best_x = lo + int(np.argmin(smooth_fg[lo:hi]))
            cuts.append(best_x)
        cuts.append(x_max)
        spans = [(cuts[i], cuts[i + 1]) for i in range(4)]

    frames: list[np.ndarray] = []
    for idx, (x0, x1) in enumerate(spans):
        sub = rgba_arr[:, max(0, x0 - 2) : min(rgba_arr.shape[1], x1 + 2), :]
        ys, xs = np.where(sub[:, :, 3] > 18)
        if len(ys) == 0:
            raise ValueError(f"{key_label}: 第 {idx} 帧为空")
        crop = sub[int(ys.min()) : int(ys.max()) + 1, int(xs.min()) : int(xs.max()) + 1, :]
        frames.append(crop)
    return frames


def align_four_frames_to_cells(
    frames: list[np.ndarray], cell_size: int, bottom_margin_ratio: float = 0.025
) -> tuple[list[Image.Image], dict]:
    heights = [f.shape[0] for f in frames]
    widths = [f.shape[1] for f in frames]
    med_h = float(np.median(heights))
    max_w = float(max(widths))
    max_h = float(max(heights))

    # 同角度 4 帧共用单一缩放比例，保留迈步自然起伏且绝不超格裁剪
    scale_by_med_h = (cell_size * 0.87) / max(1.0, med_h)
    scale_cap_h = (cell_size * (1.0 - bottom_margin_ratio - 0.02)) / max(1.0, max_h)
    scale_cap_w = (cell_size * 0.93) / max(1.0, max_w)
    scale = min(scale_by_med_h, scale_cap_h, scale_cap_w)

    baseline_y = cell_size - int(round(cell_size * bottom_margin_ratio))
    cells: list[Image.Image] = []
    frame_stats = []

    for idx, f in enumerate(frames):
        fh, fw = f.shape[:2]
        nw = max(1, int(round(fw * scale)))
        nh = max(1, int(round(fh * scale)))
        pil_f = Image.fromarray(f, mode="RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        r_arr = np.array(pil_f)

        # 用上半身（顶部 58% 高度：头肩躯干 / 驼峰前胸）计算水平重心，确保迈腿摆手时身体中轴稳如磐石
        upper_h = max(1, int(round(nh * 0.58)))
        upper_alpha = r_arr[:upper_h, :, 3].astype(np.float32)
        if upper_alpha.sum() > 50:
            xs = np.arange(nw, dtype=np.float32)[None, :]
            cx = float((upper_alpha * xs).sum() / upper_alpha.sum())
        else:
            cx = nw * 0.5

        paste_x = int(round(cell_size * 0.5 - cx))
        paste_x = max(2, min(cell_size - nw - 2, paste_x))
        paste_y = max(0, baseline_y - nh)

        cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        cell.paste(pil_f, (paste_x, paste_y), pil_f)
        cells.append(cell)
        frame_stats.append({"frame": idx, "w": nw, "h": nh, "pasteX": paste_x, "pasteY": paste_y})

    return cells, {
        "scale": round(scale, 4),
        "heightsPx": [s["h"] for s in frame_stats],
        "widthsPx": [s["w"] for s in frame_stats],
    }


def make_checkerboard(width: int, height: int, tile: int = 16) -> Image.Image:
    yy, xx = np.indices((height, width))
    board = ((xx // tile) + (yy // tile)) % 2
    rgb = np.where(
        board[..., None] == 0,
        np.array([220, 224, 228], dtype=np.uint8),
        np.array([188, 194, 200], dtype=np.uint8),
    )
    return Image.fromarray(rgb, mode="RGB")


def main() -> None:
    parser = argparse.ArgumentParser(description="打包 AoE2 5 方向 × 4 步态帧 (5x4) 动态图集")
    parser.add_argument(
        "--strips",
        type=Path,
        nargs=5,
        required=True,
        metavar=("S0", "S45", "S90", "S135", "S180"),
        help="0° / 45° / 90° / 135° / 180° 共 5 张 4 帧水平步态原图",
    )
    parser.add_argument("--out", type=Path, required=True, help="输出 5x4 RGBA WebP 路径")
    parser.add_argument("--qa", type=Path, required=False, help="输出棋盘格 5x4 质检大图路径")
    parser.add_argument("--cell", type=int, default=320, help="单格边长（默认 320 -> 1600x1280）")
    parser.add_argument("--tol", type=float, default=38.0, help="背景抠除容差")
    args = parser.parse_args()

    matting = load_matting_module()
    labels = ["0° Front", "45° Front-R", "90° Right", "135° Back-R", "180° Back"]
    cols, rows = 5, 4
    sheet = Image.new("RGBA", (args.cell * cols, args.cell * rows), (0, 0, 0, 0))
    meta = []

    for col_idx, strip_path in enumerate(args.strips):
        cleaned = cut_and_clean_strip(strip_path, matting, tol=args.tol)
        raw_frames = split_four_frames(cleaned, f"col{col_idx}:{strip_path.name}")
        cells, stat = align_four_frames_to_cells(raw_frames, args.cell)
        for row_idx, cell in enumerate(cells):
            sheet.paste(cell, (col_idx * args.cell, row_idx * args.cell), cell)
        meta.append({"col": col_idx, "label": labels[col_idx], "src": str(strip_path), **stat})

    args.out.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(args.out, format="WEBP", quality=90, method=6)

    if args.qa:
        pad_top = 36
        qa_w = args.cell * cols
        qa_h = args.cell * rows + pad_top
        bg = make_checkerboard(qa_w, qa_h)
        draw = ImageDraw.Draw(bg)
        draw.rectangle([0, 0, qa_w, pad_top], fill=(24, 28, 36))
        bg.paste(sheet, (0, pad_top), sheet)

        margin_px = int(round(args.cell * 0.025))
        for r in range(rows):
            y_top = pad_top + r * args.cell
            y_base = y_top + args.cell - margin_px
            if r > 0:
                draw.line([(0, y_top), (qa_w, y_top)], fill=(96, 102, 116), width=1)
            draw.line([(0, y_base), (qa_w, y_base)], fill=(235, 88, 68), width=1)
        for c, item in enumerate(meta):
            x0 = c * args.cell
            xc = x0 + args.cell // 2
            if c > 0:
                draw.line([(x0, 0), (x0, qa_h)], fill=(96, 102, 116), width=1)
            draw.line([(xc, pad_top), (xc, qa_h)], fill=(90, 160, 230), width=1)
            draw.text(
                (x0 + 10, 10),
                f"[{c}] {item['label']} · H:{item['heightsPx']}",
                fill=(244, 224, 152),
            )
        args.qa.parent.mkdir(parents=True, exist_ok=True)
        bg.save(args.qa, format="JPEG", quality=92)

    print(
        json.dumps(
            {
                "ok": True,
                "out": str(args.out),
                "size": [args.cell * cols, args.cell * rows],
                "fileBytes": args.out.stat().st_size,
                "cols": meta,
            },
            ensure_ascii=False,
        )
    )


if __name__ == "__main__":
    main()

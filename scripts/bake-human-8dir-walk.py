#!/usr/bin/env python3
"""
基于现有博物馆级手绘 5 向立牌（1600x320），执行 2.5D 弧形衣摆分离 + 真实髋关节骨骼步态合成，
生成 5 列 × 4 行 (1600x1280) AoE2 步行图集：
- 自动追踪每帧弧形裙摆真实下缘曲线 hem_curve[x]（经左裙角 -> 双腿间空谷拱顶 -> 右裙角平滑插值），
  100% 保留手绘弧形衣摆褶皱，彻底消除水平直线切痕与裙角碎片；
- 卫兵木矛全程刚性笔直零弯折，双腿围绕腰胯真实髋关节做宽幅剪刀步与屈膝抬脚，双臂同步反向摆动。
"""

import argparse
import math
from pathlib import Path
import shutil

import numpy as np
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parent.parent
CROWD_DIR = ROOT / "public" / "sprites" / "crowd"
SCRATCH = Path("/Users/joshua/.gemini/antigravity/brain/b0ce5587-a1d0-4d8c-8d83-0cb89cddd999/scratch/walk8dir")
ORIG_BACKUP = SCRATCH / "orig_1row"


def connected_components_2d(mask: np.ndarray) -> tuple[np.ndarray, int]:
    h, w = mask.shape
    labels = np.zeros((h, w), dtype=np.int32)
    cur_label = 0
    for y in range(h):
        for x in range(w):
            if mask[y, x] and labels[y, x] == 0:
                cur_label += 1
                stack = [(y, x)]
                labels[y, x] = cur_label
                while stack:
                    cy, cx = stack.pop()
                    for ny in (cy - 1, cy, cy + 1):
                        if 0 <= ny < h:
                            for nx in (cx - 1, cx, cx + 1):
                                if 0 <= nx < w and mask[ny, nx] and labels[ny, nx] == 0:
                                    labels[ny, nx] = cur_label
                                    stack.append((ny, nx))
    return labels, cur_label


def is_spear_pixel_col(unit_name: str, col_idx: int, w: int) -> np.ndarray:
    xs = np.arange(w)
    if unit_name != "israel_warrior_8dir":
        return np.zeros(w, dtype=bool)
    if col_idx == 0:
        return xs < 123
    if col_idx in (1, 2):
        return xs < 86
    return xs > 193


def detect_vertical_staff_mask(cell: np.ndarray, mid_hem_y: int) -> np.ndarray:
    """保守识别孤立于躯干之外的细长手杖/长矛列（宽度 <= 9px 且上方连续延伸 >= 90px），用于位移场权重衰减。"""
    h, w = cell.shape[:2]
    fg = cell[:, :, 3] > 24
    staff_mask = np.zeros((h, w), dtype=bool)
    torso_band = fg[max(0, mid_hem_y - 115) : max(10, mid_hem_y - 50), :]
    _, txs = np.where(torso_band)
    if len(txs) == 0:
        return staff_mask
    body_left = int(np.percentile(txs, 10))
    body_right = int(np.percentile(txs, 90))
    xs = np.arange(w)
    # 严格限制在躯干最外侧、且上下连续贯穿超过 110px 的细杆区域，避免误伤衣褶或腿部
    wing = (xs <= max(0, body_left - 2)) | (xs >= min(w - 1, body_right + 2))
    col_span_below = fg[mid_hem_y : h - 4, :].sum(axis=0)
    col_span_above = fg[max(0, mid_hem_y - 95) : mid_hem_y, :].sum(axis=0)
    staff_cols = wing & (col_span_below >= 20) & (col_span_above >= 45)
    if np.any(staff_cols):
        staff_mask[max(0, mid_hem_y - 20) :, staff_cols] = True
    return staff_mask


def detect_curved_hem(cell: np.ndarray, unit_name: str, col_idx: int) -> np.ndarray:
    """
    自动拟合真实弧形衣摆底边 hem_curve[x]（长度 320 的整型数组）：
    1. 在双腿之间找到透明分叉拱顶 (gap_x, gap_top_y)；
    2. 在左右两侧裙摆外缘（腿外侧悬空裙角）找到左右裙摆底点 (left_hem_x, left_hem_y) 与 (right_hem_x, right_hem_y)；
    3. 用二次平滑曲线连接左裙角 -> 中间拱顶 -> 右裙角，完整保留整条弧形裙摆！
    """
    h, w = cell.shape[:2]
    fg = cell[:, :, 3] > 24
    spear_cols = is_spear_pixel_col(unit_name, col_idx, w)
    body_fg = fg & (~spear_cols[None, :])

    # 扫描 y = 212..295 找到双腿首次清晰分开的 y_split 及中间空谷 x_gap
    search_y0 = 246 if unit_name == "ot_man_1_8dir" else 222
    gap_x = 158
    gap_top_y = search_y0 + 10

    for y in range(search_y0, 295):
        row = body_fg[y]
        d = np.diff(np.concatenate([[0], row.astype(int), [0]]))
        starts = np.where(d == 1)[0]
        ends = np.where(d == -1)[0]
        runs = [(int(s), int(e)) for s, e in zip(starts, ends) if e - s >= 5]
        if len(runs) >= 2:
            # 取最大的两段腿之间的空隙中心，再向上回溯该列透明空隙最高点
            runs_sorted = sorted(runs, key=lambda r: r[1] - r[0], reverse=True)[:2]
            runs_sorted.sort(key=lambda r: r[0])
            gx0, gx1 = runs_sorted[0][1], runs_sorted[1][0]
            if gx1 > gx0:
                gap_x = (gx0 + gx1) // 2
                gy = y
                while gy > search_y0 - 8 and not body_fg[gy - 1, gap_x]:
                    gy -= 1
                gap_top_y = gy
                break

    # 若双腿在大腿/膝盖处重合、直到脚踝/鞋面 (gap_top_y > 254) 才分开，改按角色真实衣摆下缘 (char_bottom - 24%身高) 切分，避免切在脚踝！
    if gap_top_y > 254 and unit_name not in ("ot_man_1_8dir", "israel_warrior_8dir"):
        ys_fg, _ = np.where(body_fg)
        if len(ys_fg) > 0:
            char_h = int(ys_fg.max() - ys_fg.min() + 1)
            safe_hem = min(h - 48, max(195, int(ys_fg.max() - max(48, char_h * 0.25))))
            gap_top_y = safe_hem
            mid_hem_y = safe_hem
            left_hem_y = safe_hem + 3
            right_hem_y = safe_hem + 3
    # 在裙摆腰臀高度 (gap_top_y - 18) 找裙摆左右边界，测出两侧裙角底边 y
    ref_y = max(180, gap_top_y - 16)
    skirt_xs = np.where(body_fg[ref_y])[0]
    if len(skirt_xs) >= 10:
        sx_left, sx_right = int(skirt_xs.min()) + 3, int(skirt_xs.max()) - 3
    else:
        sx_left, sx_right = 128, 192

    def trace_skirt_corner_bottom(x_probe: int) -> int:
        y_cur = ref_y
        # 向下走到透明边界（仅限裙摆高度范围 gap_top_y + 12 以内，避免顺着贴边小腿滑到底）
        limit_y = min(h - 1, gap_top_y + 10)
        while y_cur < limit_y and body_fg[y_cur + 1, x_probe]:
            y_cur += 1
        return y_cur

    left_hem_y = trace_skirt_corner_bottom(sx_left)
    right_hem_y = trace_skirt_corner_bottom(sx_right)
    if unit_name == "ot_man_1_8dir" and col_idx == 2:
        left_hem_y = max(left_hem_y, 262)
        right_hem_y = max(right_hem_y, 261)
    elif unit_name == "israel_warrior_8dir" and col_idx == 1:
        right_hem_y = max(right_hem_y, 241)
    # 中央衣摆自然微垂或与分叉拱顶平齐（取 gap_top_y + 1，绝不切伤裙摆底边）
    mid_hem_y = max(gap_top_y, min(left_hem_y, right_hem_y) - 2)

    xs = np.arange(w, dtype=np.float32)
    hem_curve = np.full(w, mid_hem_y, dtype=np.float32)
    # 左半段与右半段平滑过渡
    left_span = max(4.0, float(gap_x - sx_left))
    right_span = max(4.0, float(sx_right - gap_x))
    t_left = np.clip((gap_x - xs) / left_span, 0.0, 1.0)
    t_right = np.clip((xs - gap_x) / right_span, 0.0, 1.0)

    hem_curve = np.where(
        xs <= gap_x,
        mid_hem_y + (left_hem_y - mid_hem_y) * (t_left ** 1.35),
        mid_hem_y + (right_hem_y - mid_hem_y) * (t_right ** 1.35),
    )
    if unit_name == "ot_man_1_8dir" and col_idx == 2:
        hem_curve[: gap_x + 2] = np.maximum(hem_curve[: gap_x + 2], 265.0)
    return np.round(hem_curve).astype(np.int32), gap_x, int(round(mid_hem_y))


def transform_limb_clipped(
    layer: np.ndarray,
    upper_opaque_mask: np.ndarray,
    hem_curve_shifted: np.ndarray,
    pivot_x: float,
    pivot_y: float,
    angle_deg: float = 0.0,
    dx: float = 0.0,
    dy: float = 0.0,
    scale_x: float = 1.0,
    scale_y: float = 1.0,
) -> Image.Image:
    h, w = layer.shape[:2]
    pil_im = Image.fromarray(layer, mode="RGBA")
    rad = math.radians(angle_deg)
    ca, sa = math.cos(rad), math.sin(rad)

    inv_sx = 1.0 / max(0.05, scale_x)
    inv_sy = 1.0 / max(0.05, scale_y)
    a = ca * inv_sx
    b = sa * inv_sx
    d = -sa * inv_sy
    e = ca * inv_sy

    tx = pivot_x + dx
    ty = pivot_y + dy
    c = pivot_x - a * tx - b * ty
    f = pivot_y - d * tx - e * ty

    warped = pil_im.transform((w, h), Image.Transform.AFFINE, (a, b, c, d, e, f), resample=Image.Resampling.BICUBIC)
    arr = np.array(warped)
    yy = np.arange(h)[:, None]
    above_curved_hem = yy <= hem_curve_shifted[None, :]
    arr[above_curved_hem & (~upper_opaque_mask), 3] = 0
    return Image.fromarray(arr, mode="RGBA")


def warp_upper_body_arms_and_hem(
    upper_rgba: np.ndarray,
    unit_name: str,
    col_idx: int,
    arm_phase: float,
    mid_hem_y: int,
) -> Image.Image:
    h, w = upper_rgba.shape[:2]
    alpha = upper_rgba[:, :, 3] > 20
    ys_fg, _ = np.where(alpha)
    if len(ys_fg) == 0:
        return Image.fromarray(upper_rgba, mode="RGBA")

    y_top = float(ys_fg.min())
    core_band = alpha[max(0, int(y_top)) : min(h, int(y_top) + 150), 118:195]
    if np.any(core_band):
        _, cxs = np.where(core_band)
        cx = 118.0 + float(np.median(cxs))
    else:
        cx = 160.0

    yy, xx = np.meshgrid(np.arange(h, dtype=np.float32), np.arange(w, dtype=np.float32), indexing="ij")
    src_x = xx.copy()
    src_y = yy.copy()

    arm_vert_w = np.clip((yy - (y_top + 64.0)) / 30.0, 0.0, 1.0) * np.clip((mid_hem_y + 4.0 - yy) / 22.0, 0.0, 1.0)
    hem_vert_w = np.clip((yy - (mid_hem_y - 34.0)) / 34.0, 0.0, 1.0)

    if unit_name == "israel_warrior_8dir":
        if col_idx in (0, 4):
            if col_idx == 0:
                spear_mask = np.clip((125.0 - xx) / 8.0, 0.0, 1.0)
                shield_mask = np.clip((xx - (cx + 12.0)) / 14.0, 0.0, 1.0) * arm_vert_w
                src_y -= (-arm_phase * 5.0 * spear_mask + arm_phase * 6.0 * shield_mask)
            else:
                spear_mask = np.clip((xx - 193.0) / 8.0, 0.0, 1.0)
                shield_mask = np.clip(((cx - 12.0) - xx) / 14.0, 0.0, 1.0) * arm_vert_w
                src_y -= (arm_phase * 5.0 * spear_mask - arm_phase * 6.0 * shield_mask)
        elif col_idx == 3:
            spear_mask = np.clip((xx - 192.0) / 8.0, 0.0, 1.0)
            shield_mask = np.clip((188.0 - xx) / 12.0, 0.0, 1.0) * arm_vert_w
            src_y -= (arm_phase * 5.0 * spear_mask)
            src_x -= (arm_phase * 2.5 * spear_mask - arm_phase * 3.2 * shield_mask)
        else:
            spear_arm_band = np.clip((yy - (y_top + 40.0)) / 30.0, 0.0, 1.0)
            src_x -= arm_phase * 3.6 * spear_arm_band - arm_phase * 2.2 * hem_vert_w
    else:
        if col_idx in (0, 4):
            side_norm = np.clip((xx - cx) / 24.0, -1.35, 1.35)
            outer_arm_mask = np.clip((np.abs(xx - cx) - 14.0) / 13.0, 0.0, 1.0) * arm_vert_w
            dy_arm = arm_phase * np.sign(side_norm) * 8.0 * outer_arm_mask
            dx_arm = -arm_phase * side_norm * 2.2 * outer_arm_mask
            dx_hem = arm_phase * 2.2 * hem_vert_w
            src_x -= (dx_arm + dx_hem)
            src_y -= dy_arm
        else:
            arm_swing_dx = arm_phase * 5.2 * arm_vert_w * np.clip((yy - (y_top + 70.0)) / 72.0, 0.0, 1.2)
            hem_swing_dx = -arm_phase * 2.2 * hem_vert_w
            src_x -= (arm_swing_dx + hem_swing_dx)
            src_y -= arm_phase * ((xx - cx) / 48.0) * 2.2 * arm_vert_w

    x0 = np.clip(np.floor(src_x).astype(np.int32), 0, w - 1)
    x1 = np.clip(x0 + 1, 0, w - 1)
    y0 = np.clip(np.floor(src_y).astype(np.int32), 0, h - 1)
    y1 = np.clip(y0 + 1, 0, h - 1)
    wx = (src_x - x0)[..., None]
    wy = (src_y - y0)[..., None]

    f = upper_rgba.astype(np.float32)
    top = f[y0, x0] * (1.0 - wx) + f[y0, x1] * wx
    bot = f[y1, x0] * (1.0 - wx) + f[y1, x1] * wx
    out = np.clip(top * (1.0 - wy) + bot * wy, 0, 255).astype(np.uint8)
    return Image.fromarray(out, mode="RGBA")


def segment_character_cell(cell: np.ndarray, unit_name: str, col_idx: int):
    h, w = cell.shape[:2]
    hem_curve, gap_x, mid_hem_y = detect_curved_hem(cell, unit_name, col_idx)
    yy = np.arange(h)[:, None]
    spear_cols = is_spear_pixel_col(unit_name, col_idx, w)

    # 仅在弧形裙摆曲线 hem_curve[x] 下方提取纯净双腿像素（保留上方 100% 完整弧形裙摆与矛杆！）
    below_hem = (yy > hem_curve[None, :]) & (cell[:, :, 3] > 16) & (~spear_cols[None, :])

    # 对斜持长矛 col=1,2 额外保护 y < 276 且 x < 92 的矛尾三角区不被误算进后腿
    if unit_name == "israel_warrior_8dir" and col_idx in (1, 2):
        spear_tail_zone = (yy < 276) & (np.arange(w)[None, :] < 94)
        below_hem = below_hem & (~spear_tail_zone)

    labels, num = connected_components_2d(below_hem)
    comp_infos = []
    for cid in range(1, num + 1):
        cm = labels == cid
        area = int(cm.sum())
        if area < 35:
            continue
        _, xs = np.where(cm)
        comp_infos.append((float(xs.mean()), area, cm))
    comp_infos.sort(key=lambda t: t[0])

    if len(comp_infos) == 1:
        # 正侧面等单连通域（双腿重合）：完整复制该腿给前/后两帧，避免竖劈鞋脚造成断裂
        only_mask = comp_infos[0][2]
        m_left = only_mask.copy()
        m_right = only_mask.copy()
    elif len(comp_infos) >= 2:
        top2 = sorted(comp_infos, key=lambda t: t[1], reverse=True)[:2]
        top2.sort(key=lambda t: t[0])
        m_left = top2[0][2]
        m_right = top2[1][2]
    else:
        # 兜底：长袍直达脚踝或连通域极微弱时，按下半身衣摆底缘 22% 自动分切左右足步带
        fg_all = cell[:, :, 3] > 24
        ys_fg, xs_fg = np.where(fg_all)
        if len(ys_fg) == 0:
            raise RuntimeError(f"{unit_name} col={col_idx}: 空白单元格")
        char_h = int(ys_fg.max() - ys_fg.min() + 1)
        fallback_hem = min(h - 46, max(190, int(ys_fg.max() - max(42, char_h * 0.22))))
        hem_curve = np.full(w, fallback_hem, dtype=np.int32)
        mid_hem_y = fallback_hem
        lower_band = fg_all & (yy > hem_curve[None, :]) & (~spear_cols[None, :])
        _, lxs = np.where(lower_band)
        split_x = int(np.median(lxs)) if len(lxs) > 0 else int(np.median(xs_fg))
        gap_x = split_x
        m_left = lower_band & (np.arange(w)[None, :] <= split_x)
        m_right = lower_band & (np.arange(w)[None, :] > split_x)

    if int(m_left.sum()) < 25 or int(m_right.sum()) < 25:
        fg_all = cell[:, :, 3] > 24
        ys_fg, xs_fg = np.where(fg_all)
        char_h = int(ys_fg.max() - ys_fg.min() + 1)
        fallback_hem = min(h - 46, max(190, int(ys_fg.max() - max(44, char_h * 0.23))))
        hem_curve = np.full(w, fallback_hem, dtype=np.int32)
        mid_hem_y = fallback_hem
        lower_band = fg_all & (yy > hem_curve[None, :]) & (~spear_cols[None, :])
        _, lxs = np.where(lower_band)
        split_x = int(np.median(lxs)) if len(lxs) > 0 else int(np.median(xs_fg))
        gap_x = split_x
        m_left = lower_band & (np.arange(w)[None, :] <= split_x)
        m_right = lower_band & (np.arange(w)[None, :] > split_x)

    all_legs_mask = m_left | m_right
    upper_rgba = cell.copy()
    upper_rgba[all_legs_mask, 3] = 0

    def build_padded_leg(leg_mask: np.ndarray) -> tuple[np.ndarray, float]:
        leg = np.zeros_like(cell)
        leg[leg_mask] = cell[leg_mask]
        ys, xs = np.where(leg_mask)
        top_y = int(ys.min())
        # 仅对紧贴弧形衣摆底边的膝盖顶列 (cy0 <= hem_curve[x] + 6) 向上补接 18px 藏入裙后，凉鞋脚尖与小腿外缘绝不向上延伸！
        for x in range(int(xs.min()), int(xs.max()) + 1):
            col_ys = np.where(leg_mask[:, x])[0]
            if len(col_ys) == 0:
                continue
            cy0 = int(col_ys.min())
            if cy0 > int(hem_curve[x]) + 6:
                continue
            sample_y = min(int(col_ys.max()), cy0 + 3)
            px_rgba = leg[sample_y, x].copy()
            for py in range(max(0, cy0 - 28), cy0):
                leg[py, x] = px_rgba
        top_band_xs = np.where(leg_mask[min(h - 1, top_y + 4)])[0]
        pivot_x = float(top_band_xs.mean()) if len(top_band_xs) > 0 else float(xs.mean())
        return leg, pivot_x

    leg_left, piv_lx = build_padded_leg(m_left)
    leg_right, piv_rx = build_padded_leg(m_right)
    hip_cx = 0.5 * (piv_lx + piv_rx)
    return upper_rgba, leg_left, leg_right, piv_lx, piv_rx, hip_cx, hem_curve, mid_hem_y


def synthesize_continuous_stride_frames(
    cell: np.ndarray,
    unit_name: str,
    col_idx: int,
    stride_boost: float = 1.0,
    has_staff: bool = False,
) -> list[Image.Image]:
    """
    连续形变场步态合成（零硬切缝、零悬浮碎片、手杖刚性直立）：
    直接对整张角色图像施加平滑连续双线性采样形变，上半身自然随步态轻微起伏摆臂，
    下半身从膝/衣摆起随相位连续前后/上下交替迈步，保证 100% 连贯无断裂。
    """
    h, w = cell.shape[:2]
    fg = cell[:, :, 3] > 20
    ys_fg, xs_fg = np.where(fg)
    if len(ys_fg) == 0:
        raise RuntimeError(f"{unit_name} col={col_idx}: 空白单元格")

    y_top = float(ys_fg.min())
    y_bot = float(ys_fg.max())
    char_h = max(80.0, y_bot - y_top)
    cx = float(np.median(xs_fg))
    yy, xx = np.meshgrid(np.arange(h, dtype=np.float32), np.arange(w, dtype=np.float32), indexing="ij")

    # 下肢连续渐变权重（从膝/小腿上缘平稳过渡到脚底=1，绝无硬切线）
    hip_y = y_bot - char_h * 0.34
    knee_y = y_bot - char_h * 0.21
    leg_w = np.clip((yy - knee_y) / max(18.0, char_h * 0.11), 0.0, 1.0)
    hem_w = np.clip((yy - hip_y) / max(24.0, char_h * 0.14), 0.0, 1.0) * (1.0 - leg_w * 0.5)

    # 若拿木杖（仅 elder / shepherd），外翼细杆权重降为 0 保持笔直
    if has_staff:
        s_mask = detect_vertical_staff_mask(cell, int(knee_y))
        staff_keep = s_mask.astype(np.float32)
        # 水平轻微平滑保护带
        staff_keep[:, 1:] = np.maximum(staff_keep[:, 1:], staff_keep[:, :-1] * 0.7)
        staff_keep[:, :-1] = np.maximum(staff_keep[:, :-1], staff_keep[:, 1:] * 0.7)
        leg_w = leg_w * (1.0 - staff_keep)
        hem_w = hem_w * (1.0 - staff_keep * 0.85)

    arm_w = np.clip((yy - (y_top + char_h * 0.22)) / 24.0, 0.0, 1.0) * np.clip((hip_y - yy) / 22.0, 0.0, 1.0)
    outer_w = np.clip((np.abs(xx - cx) - 12.0) / 14.0, 0.0, 1.0)
    f = cell.astype(np.float32)

    frames: list[Image.Image] = []
    # 4 帧相位：左迈、过渡、右迈、过渡
    phases = [
        (+1.0, 0.0),
        (+0.3, -1.5),
        (-1.0, 0.0),
        (-0.3, -1.5),
    ]
    for ph, bob_y in phases:
        src_x = xx.copy()
        src_y = yy.copy() - bob_y

        if col_idx in (0, 4):
            # 0°/180° 正背面：左右脚严格沿中线分半平滑交替抬脚与轻摆衣角
            lr = np.tanh((xx - cx) / 10.0)  # -1 左脚, +1 右脚
            lift_l = max(0.0, ph) * 14.0 * stride_boost
            lift_r = max(0.0, -ph) * 14.0 * stride_boost
            dy_legs = np.where(lr < 0, lift_l * (-lr), lift_r * lr)
            src_y += dy_legs * leg_w
            src_x -= ph * 3.0 * stride_boost * hem_w
            src_y -= ph * np.sign(xx - cx) * 5.0 * arm_w * outer_w
        else:
            # 45°/90°/135° 侧向：利用前后错位与衣摆前后摆动自然迈出剪刀步，脚掌贴近底线不悬空
            # 前侧与后侧像素按 (xx - cx) 或上下深度交错推动
            side_sign = np.tanh((xx - cx) / 14.0)
            amp = (13.0 if col_idx == 2 else 11.0) * stride_boost
            # 剪刀步位移：左右像素随 ph 反向推拉 + 抬脚弧线
            dx_stride = ph * (side_sign * amp * 0.55 + (1.0 - np.abs(side_sign)) * amp * 0.75 * (1.0 if ph > 0 else -1.0))
            dy_lift = np.abs(ph) * 5.0 * np.maximum(0.0, -side_sign * np.sign(ph + 1e-4))
            src_x -= dx_stride * leg_w + ph * 3.5 * hem_w
            src_y += dy_lift * leg_w
            src_x -= ph * 4.5 * arm_w * (1.0 - (staff_keep if has_staff else 0.0))

        x0 = np.clip(np.floor(src_x).astype(np.int32), 0, w - 1)
        x1 = np.clip(x0 + 1, 0, w - 1)
        y0 = np.clip(np.floor(src_y).astype(np.int32), 0, h - 1)
        y1 = np.clip(y0 + 1, 0, h - 1)
        wx = (src_x - x0)[..., None]
        wy = (src_y - y0)[..., None]
        top = f[y0, x0] * (1.0 - wx) + f[y0, x1] * wx
        bot = f[y1, x0] * (1.0 - wx) + f[y1, x1] * wx
        out = np.clip(top * (1.0 - wy) + bot * wy, 0, 255).astype(np.uint8)
        # 脚底禁止超出底部基线下方
        frames.append(Image.fromarray(out, mode="RGBA"))

    return frames


def synthesize_four_walk_frames(
    cell: np.ndarray,
    unit_name: str,
    col_idx: int,
    robe_mode: bool = False,
    stride_boost: float = 1.0,
) -> list[Image.Image]:
    # 长袍、持杖或非传统分腿人物一律走连续场步态合成，彻底杜绝切缝与悬浮碎片
    if robe_mode or unit_name not in ("ot_man_1_8dir", "israel_warrior_8dir", "galilee_fisherman_8dir"):
        has_staff = "elder" in unit_name or "shepherd" in unit_name
        return synthesize_continuous_stride_frames(
            cell,
            unit_name,
            col_idx,
            stride_boost=stride_boost,
            has_staff=has_staff,
        )
    upper_rgba, leg_l, leg_r, piv_lx, piv_rx, hip_cx, hem_curve, mid_hem_y = segment_character_cell(
        cell, unit_name, col_idx
    )
    hip_y = float(mid_hem_y - 44)
    knee_y = float(mid_hem_y - 8)
    frames: list[Image.Image] = []

    if col_idx in (0, 4):
        lift = -16.0 * stride_boost
        sy_min = max(0.68, 1.0 - 0.21 * stride_boost)
        poses = [
            (1.0, 1.03, lift, sy_min, +1.0, 0.0, True),
            (0.0, 1.00, lift * 0.44, (1.0 + sy_min) * 0.5, +0.25, -1.5, True),
            (lift, sy_min, 1.0, 1.03, -1.0, 0.0, False),
            (lift * 0.44, (1.0 + sy_min) * 0.5, 0.0, 1.00, -0.25, -1.5, False),
        ]
        for l_dy, l_sy, r_dy, r_sy, arm_ph, bob_y, l_front in poses:
            bob_int = int(round(bob_y))
            im_up = warp_upper_body_arms_and_hem(upper_rgba, unit_name, col_idx, arm_ph, mid_hem_y)
            up_canvas = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
            up_canvas.alpha_composite(im_up, (0, bob_int))
            up_mask = np.array(up_canvas)[:, :, 3] > 170
            shifted_hem = hem_curve + bob_int

            im_l = transform_limb_clipped(leg_l, up_mask, shifted_hem, piv_lx, knee_y, 0.0, 0.0, l_dy + bob_y, 1.0, l_sy)
            im_r = transform_limb_clipped(leg_r, up_mask, shifted_hem, piv_rx, knee_y, 0.0, 0.0, r_dy + bob_y, 1.0, r_sy)

            canvas = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
            if l_front:
                canvas.alpha_composite(im_r)
                canvas.alpha_composite(im_l)
            else:
                canvas.alpha_composite(im_l)
                canvas.alpha_composite(im_r)
            canvas.alpha_composite(up_canvas)
            frames.append(canvas)
    else:
        base_deg = 17.0 if robe_mode else (22.0 if col_idx == 2 else 18.0)
        base_dx = 6.5 if robe_mode else (8.5 if col_idx == 2 else 6.5)
        swap_deg = base_deg * stride_boost
        extra_dx = base_dx * stride_boost

        poses = [
            (-2.0, 0.0, 0.0, +2.0, 0.0, 0.0, +1.0, 0.0, False),
            (-swap_deg * 0.50, extra_dx * 0.45, -10.0, +swap_deg * 0.45, -extra_dx * 0.40, 0.0, +0.2, -1.5, True),
            (-swap_deg, +extra_dx, 2.0, +swap_deg, -extra_dx, 0.0, -1.0, 0.0, True),
            (-swap_deg * 0.45, extra_dx * 0.40, 0.0, +swap_deg * 0.50, -extra_dx * 0.45, -10.0, -0.2, -1.5, False),
        ]
        for ang_l, dx_l, dy_l, ang_r, dx_r, dy_r, arm_ph, bob_y, l_in_front in poses:
            bob_int = int(round(bob_y))
            im_up = warp_upper_body_arms_and_hem(upper_rgba, unit_name, col_idx, arm_ph, mid_hem_y)
            up_canvas = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
            up_canvas.alpha_composite(im_up, (0, bob_int))
            up_mask = np.array(up_canvas)[:, :, 3] > 170
            shifted_hem = hem_curve + bob_int

            im_l = transform_limb_clipped(leg_l, up_mask, shifted_hem, hip_cx, hip_y, ang_l, dx_l, dy_l + bob_y)
            im_r = transform_limb_clipped(leg_r, up_mask, shifted_hem, hip_cx, hip_y, ang_r, dx_r, dy_r + bob_y)

            canvas = Image.new("RGBA", (320, 320), (0, 0, 0, 0))
            if l_in_front:
                canvas.alpha_composite(im_r)
                canvas.alpha_composite(im_l)
            else:
                canvas.alpha_composite(im_l)
                canvas.alpha_composite(im_r)
            canvas.alpha_composite(up_canvas)
            frames.append(canvas)

    return frames


def measure_col_leg_motion(frames: list[Image.Image]) -> float:
    ch = frames[0].size[1]
    y0, y1 = int(ch * 0.56), int(ch * 0.99)
    masks = [(np.array(f)[y0:y1, :, 3] > 24) for f in frames]
    union = np.logical_or.reduce(masks).sum()
    if union < 40:
        return 0.0
    return max(float(np.logical_xor(masks[r], masks[(r + 1) % 4]).sum()) / float(union) for r in range(4))


def bake_from_paths(
    input_path: Path,
    output_path: Path,
    qa_path: Path | None,
    unit_name: str,
    robe_mode: bool = False,
) -> None:
    cur_im = Image.open(input_path).convert("RGBA")
    if cur_im.size != (1600, 320):
        raise RuntimeError(f"{input_path} 尺寸应为 1600x320，实际为 {cur_im.size}")

    src_arr = np.array(cur_im)
    cols, rows, cell_size = 5, 4, 320
    sheet = Image.new("RGBA", (cell_size * cols, cell_size * rows), (0, 0, 0, 0))
    col_motions = []

    for c in range(cols):
        cell = src_arr[:, c * cell_size : (c + 1) * cell_size, :]
        walk_frames = synthesize_four_walk_frames(cell, unit_name, c, robe_mode=robe_mode, stride_boost=1.0)
        motion = measure_col_leg_motion(walk_frames)
        if motion < 0.10:
            walk_frames = synthesize_four_walk_frames(cell, unit_name, c, robe_mode=True, stride_boost=1.32)
            motion = measure_col_leg_motion(walk_frames)
        if motion < 0.095:
            walk_frames = synthesize_four_walk_frames(cell, unit_name, c, robe_mode=True, stride_boost=1.60)
            motion = measure_col_leg_motion(walk_frames)
        col_motions.append(round(motion, 3))
        for r, frm in enumerate(walk_frames):
            sheet.paste(frm, (c * cell_size, r * cell_size), frm)

    output_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(output_path, format="WEBP", quality=90, method=6)

    if qa_path is not None:
        pad_top = 36
        qa_w, qa_h = cell_size * cols, cell_size * rows + pad_top
        yy, xx = np.indices((qa_h, qa_w))
        board = ((xx // 16) + (yy // 16)) % 2
        bg_arr = np.where(
            board[..., None] == 0,
            np.array([222, 226, 230], dtype=np.uint8),
            np.array([190, 196, 202], dtype=np.uint8),
        )
        qa = Image.fromarray(bg_arr, mode="RGB")
        draw = ImageDraw.Draw(qa)
        draw.rectangle([0, 0, qa_w, pad_top], fill=(24, 28, 36))
        qa.paste(sheet, (0, pad_top), sheet)
        labels = ["0° Front", "45° Front-R", "90° Right", "135° Back-R", "180° Back"]
        for r in range(rows):
            yb = pad_top + r * cell_size + 313
            if r > 0:
                draw.line([(0, pad_top + r * cell_size), (qa_w, pad_top + r * cell_size)], fill=(96, 102, 116), width=1)
            draw.line([(0, yb), (qa_w, yb)], fill=(235, 88, 68), width=1)
        for c, lbl in enumerate(labels):
            x0 = c * cell_size
            if c > 0:
                draw.line([(x0, 0), (x0, qa_h)], fill=(96, 102, 116), width=1)
            draw.text((x0 + 10, 10), f"[{c}] {unit_name} · {lbl} ({int(col_motions[c]*100)}%)", fill=(244, 224, 152))
        qa_path.parent.mkdir(parents=True, exist_ok=True)
        qa.save(qa_path, format="JPEG", quality=92)
    print(f"[bake-human-8dir-walk] Saved {output_path} ({output_path.stat().st_size} bytes) motions={col_motions}")


def bake_unit(unit_name: str) -> None:
    ORIG_BACKUP.mkdir(parents=True, exist_ok=True)
    target_path = CROWD_DIR / f"{unit_name}.webp"
    backup_path = ORIG_BACKUP / f"{unit_name}_1row.webp"

    if backup_path.exists():
        src_path = backup_path
    else:
        cur_im = Image.open(target_path).convert("RGBA")
        if cur_im.size == (1600, 320):
            shutil.copy2(target_path, backup_path)
            src_path = backup_path
        else:
            raise RuntimeError(f"{target_path} 已非 1600x320 且无备份")

    bake_from_paths(src_path, target_path, SCRATCH / f"qa_{unit_name}.jpg", unit_name, robe_mode=False)


def main() -> None:
    parser = argparse.ArgumentParser(description="AoE2 1600x320 -> 5x4 1600x1280 8向动态步行图集烘焙器")
    parser.add_argument("--input", type=Path, help="输入 1600x320 单行图集路径")
    parser.add_argument("--output", type=Path, help="输出 1600x1280 5x4 图集路径")
    parser.add_argument("--qa", type=Path, help="可选 QA 棋盘格输出路径")
    parser.add_argument("--name", type=str, default="custom_unit", help="单位名称")
    parser.add_argument("--robe-mode", action="store_true", help="启用长袍下摆与露足步态合成")
    args = parser.parse_args()

    if args.input or args.output:
        if not (args.input and args.output):
            raise SystemExit("必须同时提供 --input 与 --output")
        bake_from_paths(args.input, args.output, args.qa, args.name, robe_mode=args.robe_mode)
        return

    for unit in ("ot_man_1_8dir", "israel_warrior_8dir"):
        bake_unit(unit)


if __name__ == "__main__":
    main()

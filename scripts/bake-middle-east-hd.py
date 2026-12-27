#!/usr/bin/env python3
"""
从真实 AWS Terrarium z=6 高清卫星高程瓦片（覆盖 12°N..44°N, 22°E..56°E 整个中东圣经世界：
埃及尼罗河与三角洲、西奈半岛、红海、死海、约旦河、加利利海、地中海东岸、塞浦路斯、黎巴嫩山、
哈兰与美索不达米亚幼发拉底河/底格里斯河、波斯湾、亚拉腊山）烘焙 1536x1152 等距圆柱高清贴图
-> public/dem/middle_east_hd.webp。
"""

import io
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

Z = 6
N = 1 << Z
TILE = 256

LON_MIN, LON_MAX = 22.0, 56.0
LAT_MIN, LAT_MAX = 12.0, 44.0


def lon_to_tile_x(lon_deg: float) -> int:
    return int(math.floor((lon_deg + 180.0) / 360.0 * N))


def lat_to_tile_y(lat_deg: float) -> int:
    lat_rad = math.radians(lat_deg)
    return int(math.floor((1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi) * 0.5 * N))


def fetch_tile(args):
    x, y = args
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
    req = urllib.request.Request(url, headers={"User-Agent": "LivingBibleWorld/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = resp.read()
    im = Image.open(io.BytesIO(data)).convert("RGB")
    return x, y, np.array(im, dtype=np.float32)


def draw_river_mask(lat_grid, lon_grid, pts, half_width_deg=0.14):
    mask = np.zeros_like(lat_grid, dtype=np.float32)
    for i in range(len(pts) - 1):
        la0, lo0 = pts[i]
        la1, lo1 = pts[i + 1]
        dla = la1 - la0
        dlo = lo1 - lo0
        seg_len2 = max(1e-6, dla * dla + dlo * dlo)
        t = np.clip(((lat_grid - la0) * dla + (lon_grid - lo0) * dlo) / seg_len2, 0.0, 1.0)
        pla = la0 + t * dla
        plo = lo0 + t * dlo
        dist = np.hypot(lat_grid - pla, (lon_grid - plo) * np.cos(np.radians(pla)))
        seg_m = np.exp(-((dist / half_width_deg) ** 2))
        mask = np.maximum(mask, seg_m)
    return mask


def main():
    tx0, tx1 = lon_to_tile_x(LON_MIN), lon_to_tile_x(LON_MAX)
    ty0, ty1 = lat_to_tile_y(LAT_MAX), lat_to_tile_y(LAT_MIN)

    tw = (tx1 - tx0 + 1) * TILE
    th = (ty1 - ty0 + 1) * TILE
    merc = np.zeros((th, tw, 3), dtype=np.float32)

    coords = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    with ThreadPoolExecutor(max_workers=12) as ex:
        for x, y, arr in ex.map(fetch_tile, coords):
            ox = (x - tx0) * TILE
            oy = (y - ty0) * TILE
            merc[oy : oy + TILE, ox : ox + TILE] = arr

    elev_merc = (merc[:, :, 0] * 256.0 + merc[:, :, 1] + merc[:, :, 2] / 256.0) - 32768.0

    W, H = 1536, 1152
    u = (np.arange(W, dtype=np.float32) + 0.5) / W
    v = (np.arange(H, dtype=np.float32) + 0.5) / H
    lon_deg_1d = LON_MIN + u * (LON_MAX - LON_MIN)
    lat_deg_1d = LAT_MAX - v * (LAT_MAX - LAT_MIN)

    lat_rad = np.radians(lat_deg_1d)
    global_mx = (lon_deg_1d + 180.0) / 360.0 * (N * TILE)
    global_my = (1.0 - np.log(np.tan(lat_rad) + 1.0 / np.cos(lat_rad)) / math.pi) * 0.5 * (N * TILE)

    px = np.clip(global_mx - tx0 * TILE, 0, tw - 1.001)
    py = np.clip(global_my - ty0 * TILE, 0, th - 1.001)

    ix = np.floor(px).astype(np.int32)
    iy = np.floor(py).astype(np.int32)
    fx = (px - ix)[None, :]
    fy = (py - iy)[:, None]

    e00 = elev_merc[iy[:, None], ix[None, :]]
    e10 = elev_merc[iy[:, None], ix[None, :] + 1]
    e01 = elev_merc[iy[:, None] + 1, ix[None, :]]
    e11 = elev_merc[iy[:, None] + 1, ix[None, :] + 1]
    elev = (e00 * (1 - fx) + e10 * fx) * (1 - fy) + (e01 * (1 - fx) + e11 * fx) * fy

    lat_grid = lat_deg_1d[:, None]
    lon_grid = lon_deg_1d[None, :]

    # 细腻地形阴影浮雕（立体展现西奈群峰、犹大山地、约旦大裂谷、黎巴嫩山、扎格罗斯山与亚拉腊山！）
    dy, dx = np.gradient(elev)
    hillshade = np.clip(1.0 + (-dx * 0.0038 - dy * 0.0038), 0.72, 1.28)

    # 1. 四大圣经大河水系绿洲与河网（尼罗河、约旦河、幼发拉底河、底格里斯河）
    nile_pts = [(19.0, 30.5), (22.2, 31.4), (24.1, 32.9), (26.2, 32.0), (28.1, 30.8), (30.1, 31.2), (31.4, 30.4), (31.5, 31.8)]
    euphrates_pts = [(39.2, 38.8), (37.4, 38.0), (36.0, 38.9), (34.5, 40.9), (33.3, 43.2), (31.3, 45.6), (30.5, 47.8)]
    tigris_pts = [(38.4, 40.2), (37.0, 42.2), (36.3, 43.1), (34.6, 43.8), (33.3, 44.4), (31.8, 47.1), (30.0, 48.5)]
    jordan_pts = [(33.2, 35.6), (32.7, 35.58), (32.1, 35.54), (31.5, 35.5)]

    river_oasis = np.maximum.reduce([
        draw_river_mask(lat_grid, lon_grid, nile_pts, 0.24),
        draw_river_mask(lat_grid, lon_grid, euphrates_pts, 0.22),
        draw_river_mask(lat_grid, lon_grid, tigris_pts, 0.22),
        draw_river_mask(lat_grid, lon_grid, jordan_pts, 0.14),
    ])
    river_core = np.maximum.reduce([
        draw_river_mask(lat_grid, lon_grid, nile_pts, 0.055),
        draw_river_mask(lat_grid, lon_grid, euphrates_pts, 0.05),
        draw_river_mask(lat_grid, lon_grid, tigris_pts, 0.05),
        draw_river_mask(lat_grid, lon_grid, jordan_pts, 0.038),
    ])

    # 尼罗河扇形三角洲与美索不达米亚下游冲积绿洲
    delta_lush = np.exp(-((lat_grid - 31.0) / 0.72) ** 2) * np.exp(-((lon_grid - 31.15) / 0.95) ** 2)
    levant_coast = np.exp(-((lon_grid - 35.3) / 0.85) ** 2) * np.exp(-((lat_grid - 33.4) / 2.6) ** 2) * 0.72
    anatolia_green = np.clip((lat_grid - 36.8) / 4.5, 0.0, 1.0) * 0.75
    green_fertility = np.clip(river_oasis * 0.92 + delta_lush * 0.98 + levant_coast + anatolia_green, 0.0, 1.0)

    # 海洋水深渐变
    depth_t = np.clip((elev + 3600.0) / 3600.0, 0.0, 1.0) ** 1.5
    shelf_t = np.clip((elev + 240.0) / 240.0, 0.0, 1.0) ** 2.0
    ocean_r = 9.0 + depth_t * 16.0 + shelf_t * 28.0
    ocean_g = 32.0 + depth_t * 54.0 + shelf_t * 58.0
    ocean_b = 70.0 + depth_t * 78.0 + shelf_t * 42.0

    # 陆地圣经古图暖砂岩色阶 + 绿洲沃野 + 亚拉腊/黎巴嫩雪顶
    alt_t = np.clip(elev / 2800.0, 0.0, 1.0)
    sand_r = 214.0 - alt_t * 42.0
    sand_g = 176.0 - alt_t * 44.0
    sand_b = 120.0 - alt_t * 32.0

    lush_r, lush_g, lush_b = 58.0 + alt_t * 44.0, 108.0 - alt_t * 14.0, 54.0 + alt_t * 20.0

    land_r = sand_r * (1.0 - green_fertility) + lush_r * green_fertility
    land_g = sand_g * (1.0 - green_fertility) + lush_g * green_fertility
    land_b = sand_b * (1.0 - green_fertility) + lush_b * green_fertility

    snow = np.clip((elev - 2950.0) / 1100.0, 0.0, 1.0)
    land_r = (land_r * (1.0 - snow) + 242.0 * snow) * hillshade
    land_g = (land_g * (1.0 - snow) + 245.0 * snow) * hillshade
    land_b = (land_b * (1.0 - snow) + 248.0 * snow) * hillshade

    # 嵌入四大圣经河流清澈水线
    land_r = land_r * (1.0 - river_core * 0.78) + 34.0 * (river_core * 0.78)
    land_g = land_g * (1.0 - river_core * 0.78) + 102.0 * (river_core * 0.78)
    land_b = land_b * (1.0 - river_core * 0.78) + 132.0 * (river_core * 0.78)

    # 区分内陆低洼陆地（约旦大裂谷、卡塔拉洼地、美索不达米亚低地）与真实死海/加利利海/里海水面！
    dead_sea = (lat_grid > 31.05) & (lat_grid < 31.78) & (lon_grid > 35.36) & (lon_grid < 35.62) & (elev < -360.0)
    galilee_sea = (lat_grid > 32.70) & (lat_grid < 32.92) & (lon_grid > 35.52) & (lon_grid < 35.67) & (elev < -180.0)
    in_jordan_dry = (lat_grid > 29.6) & (lat_grid < 33.1) & (lon_grid > 35.1) & (lon_grid < 35.9) & (~dead_sea) & (~galilee_sea)
    in_qattara_dry = (lat_grid > 28.5) & (lat_grid < 30.8) & (lon_grid > 26.0) & (lon_grid < 29.5)

    is_land = ((elev >= 0.0) | in_jordan_dry | in_qattara_dry).astype(np.float32)

    rgb = np.zeros((H, W, 3), dtype=np.float32)
    rgb[:, :, 0] = ocean_r * (1.0 - is_land) + land_r * is_land
    rgb[:, :, 1] = ocean_g * (1.0 - is_land) + land_g * is_land
    rgb[:, :, 2] = ocean_b * (1.0 - is_land) + land_b * is_land

    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    out_path = "public/dem/middle_east_hd.webp"
    out.save(out_path, "WEBP", quality=88)
    print(f"Baked HD Middle East Biblical Map -> {out_path}")


if __name__ == "__main__":
    main()

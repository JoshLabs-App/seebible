#!/opt/homebrew/bin/python3
"""
从真实 AWS Terrarium z=6 高清卫星高程瓦片（覆盖 8°E..68°E, 8°N..47°N 完整大中东与圣经全境）
重投影烘焙 2560x1440 (2.5K) 国家地理/圣经历史地图集级高清等距圆柱投影地形水深底图：
-> public/dem/middle_east_full_hd.webp

覆盖全境：
- 西至：意大利/罗马、希腊/爱琴海、克里特、利比亚（古利奈）、突尼斯
- 南至：上埃及、苏丹/埃塞俄比亚高原（古实）、完整红海至曼德海峡、亚丁湾、整个阿拉伯半岛、阿拉伯海
- 中枢：尼罗河全流域与扇形三角洲、西奈半岛、死海-约旦河-加利利海、黎巴嫩山脉、叙利亚、塞浦路斯、小亚细亚
- 东与北至：两河全流域（吾珥、巴比伦、尼尼微、哈兰）、完整波斯湾与霍尔木兹海峡、扎格罗斯山脉、波斯高原、亚拉腊山、黑海、里海、咸海
"""

import io
import math
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

Z = 6
N = 1 << Z
TILE = 256

LON_MIN, LON_MAX = 8.0, 68.0
LAT_MIN, LAT_MAX = 8.0, 47.0

OUT_W, OUT_H = 2560, 1440
OUT_PATH = "public/dem/middle_east_full_hd.webp"


def lon_to_tile_x(lon_deg: float) -> int:
    return int(math.floor((lon_deg + 180.0) / 360.0 * N))


def lat_to_tile_y(lat_deg: float) -> int:
    lat_rad = math.radians(lat_deg)
    return int(
        math.floor(
            (1.0 - math.log(math.tan(lat_rad) + 1.0 / math.cos(lat_rad)) / math.pi)
            * 0.5
            * N
        )
    )


def fetch_tile(args):
    x, y = args
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
    last_err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "LivingBibleWorld/1.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            im = Image.open(io.BytesIO(data)).convert("RGB")
            return x, y, np.array(im, dtype=np.float32)
        except Exception as exc:
            last_err = exc
            time.sleep(0.4 * (attempt + 1))
    raise RuntimeError(f"Failed to fetch tile z={Z} x={x} y={y}: {last_err}")


def smooth_river_pts(pts: list[tuple[float, float]], iterations: int = 3) -> list[tuple[float, float]]:
    """Chaikin 拐角平滑细分，使卫星水系呈现自然蜿蜒河道而非折线拐角。"""
    cur = list(pts)
    for _ in range(iterations):
        if len(cur) < 3:
            break
        nxt = [cur[0]]
        for i in range(len(cur) - 1):
            p0, p1 = cur[i], cur[i + 1]
            if i > 0:
                nxt.append((0.75 * p0[0] + 0.25 * p1[0], 0.75 * p0[1] + 0.25 * p1[1]))
            else:
                nxt.append((0.5 * p0[0] + 0.5 * p1[0], 0.5 * p0[1] + 0.5 * p1[1]))
            if i < len(cur) - 2:
                nxt.append((0.25 * p0[0] + 0.75 * p1[0], 0.25 * p0[1] + 0.75 * p1[1]))
            else:
                nxt.append((0.5 * p0[0] + 0.5 * p1[0], 0.5 * p0[1] + 0.5 * p1[1]))
        nxt.append(cur[-1])
        cur = nxt
    return cur


def draw_river_mask(
    lat_grid: np.ndarray,
    lon_grid: np.ndarray,
    pts: list[tuple[float, float]],
    half_width_deg: float = 0.12,
    taper_start: float = 0.65,
) -> np.ndarray:
    """绘制柔和连续的河流/河谷绿洲高斯衰减遮罩（仅在河流包围盒切片内计算，极速且支持平滑弯道）。"""
    smooth_pts = smooth_river_pts(pts, iterations=2)
    mask = np.zeros((lat_grid.shape[0], lon_grid.shape[1]), dtype=np.float32)
    lats = [p[0] for p in smooth_pts]
    lons = [p[1] for p in smooth_pts]
    pad = max(0.8, half_width_deg * 4.5)
    lat_1d = lat_grid[:, 0]
    lon_1d = lon_grid[0, :]
    r_idx = np.where((lat_1d >= min(lats) - pad) & (lat_1d <= max(lats) + pad))[0]
    c_idx = np.where((lon_1d >= min(lons) - pad) & (lon_1d <= max(lons) + pad))[0]
    if len(r_idx) == 0 or len(c_idx) == 0:
        return mask

    r0, r1 = int(r_idx[0]), int(r_idx[-1]) + 1
    c0, c1 = int(c_idx[0]), int(c_idx[-1]) + 1
    sub_lat = lat_grid[r0:r1, :]
    sub_lon = lon_grid[:, c0:c1]
    sub_mask = np.zeros((r1 - r0, c1 - c0), dtype=np.float32)

    n_seg = max(1, len(smooth_pts) - 1)
    for i in range(n_seg):
        la0, lo0 = smooth_pts[i]
        la1, lo1 = smooth_pts[i + 1]
        dla = la1 - la0
        dlo = lo1 - lo0
        seg_len2 = max(1e-6, dla * dla + dlo * dlo)
        t = np.clip(((sub_lat - la0) * dla + (sub_lon - lo0) * dlo) / seg_len2, 0.0, 1.0)
        pla = la0 + t * dla
        plo = lo0 + t * dlo
        dist = np.hypot(sub_lat - pla, (sub_lon - plo) * np.cos(np.radians(pla)))
        prog = (i + t) / n_seg
        w = half_width_deg * (taper_start + (1.0 - taper_start) * prog)
        seg_m = np.exp(-((dist / w) ** 2))
        sub_mask = np.maximum(sub_mask, seg_m)

    mask[r0:r1, c0:c1] = sub_mask
    return mask


def ellipsoid_blob(
    lat_grid: np.ndarray,
    lon_grid: np.ndarray,
    c_lat: float,
    c_lon: float,
    r_lat: float,
    r_lon: float,
) -> np.ndarray:
    return np.exp(-(((lat_grid - c_lat) / r_lat) ** 2 + ((lon_grid - c_lon) / r_lon) ** 2))


def main():
    tx0, tx1 = lon_to_tile_x(LON_MIN), lon_to_tile_x(LON_MAX)
    ty0, ty1 = lat_to_tile_y(LAT_MAX), lat_to_tile_y(LAT_MIN)

    tw = (tx1 - tx0 + 1) * TILE
    th = (ty1 - ty0 + 1) * TILE
    merc = np.zeros((th, tw, 3), dtype=np.float32)

    coords = [(x, y) for y in range(ty0, ty1 + 1) for x in range(tx0, tx1 + 1)]
    print(f"Downloading {len(coords)} Terrarium z={Z} tiles (x:{tx0}..{tx1}, y:{ty0}..{ty1})...")
    with ThreadPoolExecutor(max_workers=16) as ex:
        for x, y, arr in ex.map(fetch_tile, coords):
            ox = (x - tx0) * TILE
            oy = (y - ty0) * TILE
            merc[oy : oy + TILE, ox : ox + TILE] = arr

    elev_merc = (merc[:, :, 0] * 256.0 + merc[:, :, 1] + merc[:, :, 2] / 256.0) - 32768.0

    # 重投影 Web Mercator -> 2560x1440 等距圆柱投影
    u = (np.arange(OUT_W, dtype=np.float32) + 0.5) / OUT_W
    v = (np.arange(OUT_H, dtype=np.float32) + 0.5) / OUT_H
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
    elev = (e00 * (1.0 - fx) + e10 * fx) * (1.0 - fy) + (e01 * (1.0 - fx) + e11 * fx) * fy

    lat_grid = lat_deg_1d[:, None]
    lon_grid = lon_deg_1d[None, :]

    # ------------------------------------------------------------------
    # 1. 精确区分真实水体（海、里海、咸海、死海、加利利海、主要大湖）与内陆低于海平面的干涸洼地
    # ------------------------------------------------------------------
    dead_sea = (
        (lat_grid > 31.04) & (lat_grid < 31.79)
        & (lon_grid > 35.34) & (lon_grid < 35.63)
        & (elev < -375.0)
    )
    galilee_sea = (
        (lat_grid > 32.69) & (lat_grid < 32.92)
        & (lon_grid > 35.51) & (lon_grid < 35.67)
        & (elev < -185.0)
    )
    in_jordan_dry = (
        (lat_grid > 29.55) & (lat_grid < 33.15)
        & (lon_grid > 35.05) & (lon_grid < 35.95)
        & (~dead_sea) & (~galilee_sea)
    )
    in_qattara_dry = (
        (lat_grid > 28.4) & (lat_grid < 31.05)
        & (lon_grid > 24.8) & (lon_grid < 29.85)
    )
    # 埃塞俄比亚/厄立特里亚阿法尔达纳基尔洼地（内陆低于海平面荒漠，严禁误染为红海海水）
    in_afar_dry = (
        (lat_grid > 11.2) & (lat_grid < 14.85)
        & (lon_grid > 39.7) & (lon_grid < 41.25)
    )
    # 突尼斯撒哈拉盐沼 Chott el Djerid & 利比亚内陆低洼盐地（低于海平面干涸盐滩，非海水）
    in_chott_dry = (
        (lat_grid > 32.8) & (lat_grid < 34.8)
        & (lon_grid > 8.0) & (lon_grid < 9.95)
    )
    in_libya_sabkha_dry = (
        (lat_grid > 29.0) & (lat_grid < 30.8)
        & (lon_grid > 18.6) & (lon_grid < 22.0)
    )
    # 里海湖面约 -27.5m；伏尔加河口/卡尔梅克/库拉河口低于 0m 但高于 -27m 的里海沿岸低地须保持陆地！
    # （亚速海位于 39.5E 以西，因此 41.5E..55.5E 之间均属里海盆地）
    caspian_box = (lat_grid > 36.4) & (lat_grid < 47.0) & (lon_grid > 41.5) & (lon_grid < 55.6)
    caspian_water = caspian_box & (elev <= -26.5)
    caspian_lowland_dry = caspian_box & (elev > -26.5)

    # 咸海（位于 43.2..46.8N, 58.0..61.8E，湖面约 53m 但有明确平坦水域或低洼盆地）
    aral_sea = (
        (lat_grid > 43.3) & (lat_grid < 46.9)
        & (lon_grid > 58.1) & (lon_grid < 61.9)
        & (elev < 54.0)
    )
    # 土耳其凡湖、伊朗乌尔米耶湖、土耳其图兹盐湖、埃塞俄比亚塔纳湖（平坦湖面梯度极小）
    dz_dy_raw, dz_dx_raw = np.gradient(elev)
    flat_surface = (np.abs(dz_dx_raw) + np.abs(dz_dy_raw)) < 0.35
    lake_van = (lat_grid > 38.28) & (lat_grid < 38.98) & (lon_grid > 42.15) & (lon_grid < 43.55) & (elev < 1652.0) & flat_surface
    lake_urmia = (lat_grid > 37.05) & (lat_grid < 38.30) & (lon_grid > 45.00) & (lon_grid < 45.95) & (elev < 1280.0) & flat_surface
    lake_tuz = (lat_grid > 38.45) & (lat_grid < 39.05) & (lon_grid > 33.15) & (lon_grid < 33.70) & (elev < 910.0) & flat_surface
    lake_tana = (lat_grid > 11.55) & (lat_grid < 12.35) & (lon_grid > 36.95) & (lon_grid < 37.65) & (elev < 1795.0) & flat_surface

    inland_lake = dead_sea | galilee_sea | aral_sea | lake_van | lake_urmia | lake_tuz | lake_tana

    is_ocean_raw = (
        (elev < 0.0)
        & (~in_jordan_dry)
        & (~in_qattara_dry)
        & (~in_afar_dry)
        & (~in_chott_dry)
        & (~in_libya_sabkha_dry)
        & (~caspian_lowland_dry)
    )
    is_water = is_ocean_raw | caspian_water | inland_lake
    is_land = (~is_water).astype(np.float32)

    # ------------------------------------------------------------------
    # 2. 多方向地形阴影浮雕 (Multi-Directional Hillshade)
    # ------------------------------------------------------------------
    dlat_deg = (LAT_MAX - LAT_MIN) / OUT_H
    dlon_deg = (LON_MAX - LON_MIN) / OUT_W
    dy_m = dlat_deg * 111320.0
    dx_m = dlon_deg * 111320.0 * np.cos(np.radians(lat_grid))

    # 适当夸张垂直比例 2.6x，让扎格罗斯、黎巴嫩、西奈、亚拉腊、托罗斯、高加索与阿佩宁山脊锋芒毕露
    slope_x = (dz_dx_raw / np.maximum(dx_m, 100.0)) * 2.6
    slope_y = (-dz_dy_raw / dy_m) * 2.6

    # 主光：西北方 315° 高度角 42°；辅光：西方 255° 高度角 58°
    def dir_shade(az_deg: float, alt_deg: float) -> np.ndarray:
        az = math.radians(az_deg)
        alt = math.radians(alt_deg)
        lx = math.sin(az) * math.cos(alt)
        ly = math.cos(az) * math.cos(alt)
        lz = math.sin(alt)
        nx = -slope_x
        ny = -slope_y
        nz = 1.0
        inv_len = 1.0 / np.sqrt(nx * nx + ny * ny + nz * nz)
        return np.clip((nx * lx + ny * ly + nz * lz) * inv_len, 0.0, 1.0)

    shade_main = dir_shade(315.0, 42.0)
    shade_fill = dir_shade(255.0, 58.0)
    slope_mag = np.sqrt(slope_x * slope_x + slope_y * slope_y)
    ambient_cavity = np.clip(1.0 - slope_mag * 0.28, 0.68, 1.0)
    hillshade = np.clip((0.68 + 0.56 * shade_main + 0.18 * shade_fill) * ambient_cavity, 0.60, 1.32)

    # 海底轻微地形起伏（衬托红海海槽、爱琴海盆、希腊海沟与波斯湾大陆架）
    bath_shade = np.clip(0.92 + 0.18 * shade_main, 0.84, 1.08)

    # ------------------------------------------------------------------
    # 3. 全区域圣经河流网络与绿洲（尼罗河全流域、两河全流域、约旦河、奥龙特斯、哈吕斯、阿拉斯、多瑙、波河）
    # ------------------------------------------------------------------
    # 白尼罗河 + 青尼罗河 + 尼罗河主干（含东撒哈拉大弯道精细航点）+ 扇形三角洲分支
    white_nile = [(8.0, 31.35), (9.5, 31.5), (10.8, 32.3), (12.6, 32.7), (14.4, 32.55), (15.62, 32.52)]
    blue_nile = [(11.8, 37.3), (11.2, 36.1), (11.3, 35.1), (12.8, 34.0), (14.3, 33.4), (15.62, 32.52)]
    nile_main = [
        (15.62, 32.52), (16.8, 33.4), (17.7, 33.95), (18.9, 33.5), (19.5, 32.2),
        (18.7, 30.7), (19.6, 30.4), (21.5, 30.9), (22.6, 31.8), (24.1, 32.88),
        (25.7, 32.64), (26.2, 32.0), (27.2, 31.18), (28.3, 30.78), (29.4, 31.22),
        (30.15, 31.18),
    ]
    nile_rosetta = [(30.15, 31.18), (30.7, 30.85), (31.48, 30.36)]
    nile_damietta = [(30.15, 31.18), (30.8, 31.28), (31.52, 31.82)]

    # 幼发拉底河全程（安纳托利亚高原 - 迦基米施 - 玛利 - 巴比伦 - 吾珥 - 阿拉伯河）
    euphrates = [
        (39.6, 40.4), (39.1, 39.4), (38.5, 38.7), (37.5, 38.1), (36.8, 38.02),
        (36.0, 38.7), (35.85, 39.25), (35.3, 40.1), (34.45, 40.95), (33.9, 42.3),
        (33.4, 43.3), (32.54, 44.42), (31.6, 45.2), (31.05, 46.15), (30.65, 47.4), (29.95, 48.55),
    ]
    # 底格里斯河全程（迪亚巴克尔 - 尼尼微 - 亚述 - 萨马拉 - 巴格达 - 库特 - 阿拉伯河）
    tigris = [
        (38.1, 39.9), (37.85, 40.8), (37.55, 41.8), (37.0, 42.45), (36.36, 43.15),
        (35.45, 43.26), (34.5, 43.75), (33.8, 44.15), (33.32, 44.40), (32.7, 45.3),
        (32.3, 46.2), (31.8, 47.1), (30.9, 47.45), (29.95, 48.55),
    ]
    # 哈布尔河 & 巴利赫河（哈兰古道）
    khabur = [(36.85, 40.05), (36.5, 40.75), (35.8, 40.65), (35.15, 40.42)]
    balikh = [(36.86, 39.03), (36.4, 39.04), (35.92, 39.05)]

    # 约旦河、利塔尼河与奥龙特斯河（迦南与黎凡特）
    jordan = [(33.25, 35.63), (32.88, 35.60), (32.68, 35.57), (32.15, 35.53), (31.78, 35.55)]
    orontes = [(34.2, 36.4), (34.8, 36.65), (35.4, 36.48), (36.05, 36.32), (36.20, 36.15), (36.05, 35.96)]
    litani = [(33.9, 36.05), (33.55, 35.75), (33.35, 35.52), (33.33, 35.23)]

    # 波斯乌莱河 / 卡伦河（书珊城）
    karun = [(32.3, 48.8), (32.15, 48.25), (31.6, 48.55), (31.1, 48.55), (30.4, 48.18)]

    # 小亚细亚哈吕斯河（克孜勒河）& 门德雷斯河
    halys = [(39.8, 37.1), (39.4, 36.1), (38.9, 35.1), (38.85, 34.1), (39.5, 33.8), (40.5, 34.6), (41.2, 35.4), (41.72, 35.95)]
    maeander = [(38.1, 29.3), (37.95, 28.6), (37.82, 27.9), (37.52, 27.18)]

    # 高加索库拉河与阿拉斯河（亚拉腊谷地）
    aras = [(40.0, 42.2), (40.1, 43.4), (39.9, 44.5), (39.3, 45.7), (39.1, 46.8), (39.8, 48.2), (39.35, 49.3)]
    kura = [(41.7, 44.8), (41.2, 45.9), (40.6, 47.1), (40.0, 48.5)]

    # 东北阿姆河（乌浒河）与西北多瑙河、波河
    oxus = [(37.2, 66.5), (38.3, 64.9), (39.5, 63.1), (40.8, 61.5), (42.0, 60.2), (43.4, 59.5)]
    danube = [(44.8, 20.4), (44.6, 22.5), (43.8, 24.4), (43.9, 26.2), (44.5, 28.0), (45.2, 29.6)]
    po_river = [(45.05, 8.2), (45.1, 9.6), (45.05, 11.1), (44.95, 12.5)]

    river_oasis = np.maximum.reduce([
        draw_river_mask(lat_grid, lon_grid, white_nile, 0.14, 0.8),
        draw_river_mask(lat_grid, lon_grid, blue_nile, 0.13, 0.8),
        draw_river_mask(lat_grid, lon_grid, nile_main, 0.15, 0.9),
        draw_river_mask(lat_grid, lon_grid, nile_rosetta, 0.16, 1.0),
        draw_river_mask(lat_grid, lon_grid, nile_damietta, 0.16, 1.0),
        draw_river_mask(lat_grid, lon_grid, euphrates, 0.14, 0.75),
        draw_river_mask(lat_grid, lon_grid, tigris, 0.14, 0.75),
        draw_river_mask(lat_grid, lon_grid, khabur, 0.09, 0.8),
        draw_river_mask(lat_grid, lon_grid, balikh, 0.08, 0.8),
        draw_river_mask(lat_grid, lon_grid, jordan, 0.10, 0.9),
        draw_river_mask(lat_grid, lon_grid, orontes, 0.11, 0.85),
        draw_river_mask(lat_grid, lon_grid, karun, 0.11, 0.8),
        draw_river_mask(lat_grid, lon_grid, halys, 0.10, 0.85),
        draw_river_mask(lat_grid, lon_grid, aras, 0.10, 0.85),
        draw_river_mask(lat_grid, lon_grid, oxus, 0.13, 0.85),
    ])

    river_core = np.maximum.reduce([
        draw_river_mask(lat_grid, lon_grid, white_nile, 0.038, 0.85),
        draw_river_mask(lat_grid, lon_grid, blue_nile, 0.036, 0.85),
        draw_river_mask(lat_grid, lon_grid, nile_main, 0.044, 0.95),
        draw_river_mask(lat_grid, lon_grid, nile_rosetta, 0.034, 1.0),
        draw_river_mask(lat_grid, lon_grid, nile_damietta, 0.034, 1.0),
        draw_river_mask(lat_grid, lon_grid, euphrates, 0.040, 0.75),
        draw_river_mask(lat_grid, lon_grid, tigris, 0.040, 0.75),
        draw_river_mask(lat_grid, lon_grid, khabur, 0.025, 0.85),
        draw_river_mask(lat_grid, lon_grid, balikh, 0.024, 0.85),
        draw_river_mask(lat_grid, lon_grid, jordan, 0.032, 0.95),
        draw_river_mask(lat_grid, lon_grid, orontes, 0.028, 0.85),
        draw_river_mask(lat_grid, lon_grid, litani, 0.024, 0.9),
        draw_river_mask(lat_grid, lon_grid, karun, 0.030, 0.85),
        draw_river_mask(lat_grid, lon_grid, halys, 0.030, 0.85),
        draw_river_mask(lat_grid, lon_grid, maeander, 0.025, 0.9),
        draw_river_mask(lat_grid, lon_grid, aras, 0.028, 0.85),
        draw_river_mask(lat_grid, lon_grid, kura, 0.028, 0.85),
        draw_river_mask(lat_grid, lon_grid, oxus, 0.038, 0.9),
        draw_river_mask(lat_grid, lon_grid, danube, 0.038, 0.9),
        draw_river_mask(lat_grid, lon_grid, po_river, 0.034, 0.9),
    ])

    # ------------------------------------------------------------------
    # 4. 全大中东气候生态分区与肥沃绿洲（荒漠沙海 vs 沃野森岭 vs 高山）
    # ------------------------------------------------------------------
    # 尼罗河三角洲与法尤姆绿洲
    nile_delta = ellipsoid_blob(lat_grid, lon_grid, 30.95, 31.12, 0.78, 1.08)
    fayum_oasis = ellipsoid_blob(lat_grid, lon_grid, 29.35, 30.72, 0.35, 0.45) * 0.85
    # 黎凡特海岸与加利利/黎巴嫩绿色廊道
    levant_coast = ellipsoid_blob(lat_grid, lon_grid, 33.6, 35.65, 2.75, 0.95) * 0.82
    # 新月沃土北弧（哈兰-尼尼微山前沃野）与南美索不达米亚冲积平原
    fertile_arc_north = ellipsoid_blob(lat_grid, lon_grid, 37.1, 40.6, 1.15, 3.6) * 0.55
    mesopotamia_alluvial = ellipsoid_blob(lat_grid, lon_grid, 32.1, 45.8, 1.65, 2.4) * 0.48
    # 地中海北岸（意大利、希腊、克里特、爱琴海西岸、黑海南岸科尔基斯/庞图斯、高加索）
    med_europe_green = np.clip((lat_grid - 37.0) / 5.5, 0.0, 1.0) * (1.0 / (1.0 + np.exp((lon_grid - 31.5) * 0.25))) * 0.85
    anatolia_north_caucasus = np.clip((lat_grid - 38.2) / 4.2, 0.0, 1.0) * (1.0 / (1.0 + np.exp((lon_grid - 44.5) * 0.32))) * 0.78
    black_sea_humid = ellipsoid_blob(lat_grid, lon_grid, 41.3, 39.0, 1.6, 5.5) * 0.88
    # 里海南岸希尔卡尼亚森林带 & 厄尔布尔士北坡
    caspian_south_forest = ellipsoid_blob(lat_grid, lon_grid, 36.8, 51.5, 0.95, 3.2) * 0.86
    # 埃塞俄比亚高原（古实）与也门高原（示巴翠峰）
    cush_highlands = ellipsoid_blob(lat_grid, lon_grid, 10.6, 37.6, 2.8, 3.2) * np.clip((elev - 1100.0) / 900.0, 0.0, 1.0) * 0.82
    sheba_highlands = ellipsoid_blob(lat_grid, lon_grid, 14.5, 44.2, 1.9, 1.3) * np.clip((elev - 1300.0) / 900.0, 0.0, 1.0) * 0.55
    # 突尼斯北端迦太基/阿特拉斯湿润带
    tunisia_north = ellipsoid_blob(lat_grid, lon_grid, 36.6, 9.5, 1.1, 2.2) * 0.72

    # 干涸内陆沙漠抑制（伊朗卡维尔/卢特荒漠、卡拉库姆荒漠、阿拉伯大沙漠、撒哈拉）
    arabia_sahara_dry = np.exp(-((lat_grid - 23.5) / 8.2) ** 2) * np.clip((59.0 - lon_grid) / 10.0, 0.0, 1.0)
    iran_central_dry = ellipsoid_blob(lat_grid, lon_grid, 32.5, 55.8, 3.8, 4.6) * 0.88
    karakum_dry = ellipsoid_blob(lat_grid, lon_grid, 39.8, 60.5, 3.5, 6.0) * 0.85
    arid_suppress = np.clip(np.maximum.reduce([arabia_sahara_dry * 0.7, iran_central_dry, karakum_dry]), 0.0, 0.85)

    green_fertility = np.clip(
        river_oasis * 0.94
        + nile_delta * 0.98
        + fayum_oasis
        + levant_coast
        + fertile_arc_north
        + mesopotamia_alluvial
        + med_europe_green
        + anatolia_north_caucasus
        + black_sea_humid
        + caspian_south_forest
        + cush_highlands
        + sheba_highlands
        + tunisia_north
        - arid_suppress * 0.45,
        0.0,
        1.0,
    )
    # 确保尼罗河与两河窄带核心绿洲不被大尺度干旱抑制削弱
    green_fertility = np.maximum(green_fertility, np.clip(river_oasis * 0.92 + nile_delta * 0.98, 0.0, 1.0))

    # ------------------------------------------------------------------
    # 5. 水深色阶与陆地海拔分层设色（国家地理博物馆级古图暖调 + 松石海架）
    # ------------------------------------------------------------------
    # 普通海洋（深度 -4500m..0m）；里海（-28m..-1025m）单独拉深使水域清晰立体
    eff_water_elev = np.where(caspian_water, (elev + 26.5) * 2.8 - 180.0, elev)
    eff_water_elev = np.where(inland_lake, -260.0, eff_water_elev)

    depth_t = np.clip((eff_water_elev + 3800.0) / 3800.0, 0.0, 1.0) ** 1.55
    shelf_t = np.clip((eff_water_elev + 240.0) / 240.0, 0.0, 1.0) ** 2.1
    coast_rim = np.clip((eff_water_elev + 28.0) / 28.0, 0.0, 1.0) ** 2.0

    ocean_r = (8.0 + depth_t * 15.0 + shelf_t * 28.0 + coast_rim * 16.0) * bath_shade
    ocean_g = (31.0 + depth_t * 50.0 + shelf_t * 62.0 + coast_rim * 24.0) * bath_shade
    ocean_b = (68.0 + depth_t * 76.0 + shelf_t * 46.0 + coast_rim * 12.0) * bath_shade

    # 死海与加利利海赋予略浅亮的矿物质青蓝宝石质感，便于小尺幅一眼辨认
    if np.any(dead_sea):
        ocean_r = np.where(dead_sea, 38.0, ocean_r)
        ocean_g = np.where(dead_sea, 108.0, ocean_g)
        ocean_b = np.where(dead_sea, 142.0, ocean_b)
    if np.any(galilee_sea):
        ocean_r = np.where(galilee_sea, 44.0, ocean_r)
        ocean_g = np.where(galilee_sea, 118.0, ocean_g)
        ocean_b = np.where(galilee_sea, 152.0, ocean_b)

    # 陆地海拔阶梯：暖金沙海 -> 赭石高地 -> 山脊岩褐 -> 高山灰岩 -> 积雪巅峰
    alt_t = np.clip(elev / 2800.0, 0.0, 1.0)
    high_rock_t = np.clip((elev - 1400.0) / 1800.0, 0.0, 1.0)

    sand_r = 216.0 - alt_t * 38.0 - high_rock_t * 16.0
    sand_g = 179.0 - alt_t * 46.0 - high_rock_t * 14.0
    sand_b = 123.0 - alt_t * 34.0 - high_rock_t * 8.0

    lush_r = 56.0 + alt_t * 56.0 + high_rock_t * 26.0
    lush_g = 109.0 - alt_t * 10.0 + high_rock_t * 8.0
    lush_b = 53.0 + alt_t * 28.0 + high_rock_t * 18.0

    land_r = sand_r * (1.0 - green_fertility) + lush_r * green_fertility
    land_g = sand_g * (1.0 - green_fertility) + lush_g * green_fertility
    land_b = sand_b * (1.0 - green_fertility) + lush_b * green_fertility

    # 北部高纬（亚拉腊/高加索/阿尔卑斯）雪线略低于南侧热沙高原
    snow_line = np.where(lat_grid > 38.5, 2700.0, 3250.0)
    snow = np.clip((elev - snow_line) / 1050.0, 0.0, 1.0)

    land_r = (land_r * (1.0 - snow) + 242.0 * snow) * hillshade
    land_g = (land_g * (1.0 - snow) + 245.0 * snow) * hillshade
    land_b = (land_b * (1.0 - snow) + 249.0 * snow) * hillshade

    # 嵌入全区域清澈河流主干水线
    river_mix = np.clip(river_core * 0.76, 0.0, 0.85)
    land_r = land_r * (1.0 - river_mix) + 34.0 * river_mix
    land_g = land_g * (1.0 - river_mix) + 104.0 * river_mix
    land_b = land_b * (1.0 - river_mix) + 136.0 * river_mix

    # 合成海陆并输出 2560x1440 WEBP
    rgb = np.zeros((OUT_H, OUT_W, 3), dtype=np.float32)
    rgb[:, :, 0] = ocean_r * (1.0 - is_land) + land_r * is_land
    rgb[:, :, 1] = ocean_g * (1.0 - is_land) + land_g * is_land
    rgb[:, :, 2] = ocean_b * (1.0 - is_land) + land_b * is_land

    os.makedirs(os.path.dirname(OUT_PATH), exist_ok=True)
    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    out.save(OUT_PATH, "WEBP", quality=89, method=5)
    size_kb = os.path.getsize(OUT_PATH) / 1024.0
    print(
        f"Baked Full Middle East Atlas ({OUT_W}x{OUT_H}, {LON_MIN}E..{LON_MAX}E, {LAT_MIN}N..{LAT_MAX}N) -> {OUT_PATH} ({size_kb:.1f} KB)"
    )


if __name__ == "__main__":
    main()

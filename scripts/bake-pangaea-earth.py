#!/opt/homebrew/bin/python3
"""
烘焙《创世记》第 1 章第 9–19 节专用「真实地球质感 · 五洲合一盘古超大陆（Pangaea）」双贴图：
- 仅提取各洲真实陆地与自然大陆架（零矩形框切边！100% 保留真实海岸线分形细节）；
- 亚欧非、北美、南美、澳洲无缝拼合为一整块连绵超级大陆，背面与两极为 360° 无接缝真实深蓝大洋。
"""

from __future__ import annotations

from concurrent.futures import ThreadPoolExecutor
import math
import os
import time
import urllib.request

import numpy as np
from PIL import Image, ImageFilter

CACHE_DIR = "/tmp/bible_world_tile_cache"
os.makedirs(CACHE_DIR, exist_ok=True)


def fetch_tile(kind: str, z: int, x: int, y: int) -> np.ndarray:
    ext = "png" if kind == "terrarium" else "jpg"
    cpath = os.path.join(CACHE_DIR, f"{kind}_z{z}_{x}_{y}.{ext}")
    if os.path.exists(cpath) and os.path.getsize(cpath) > 200:
        return np.asarray(Image.open(cpath).convert("RGB"), dtype=np.float32)

    if kind == "terrarium":
        url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png"
    else:
        url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/g/{z}/{y}/{x}.jpg"

    last_err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "SeeBible-PangaeaBaker/1.0"})
            with urllib.request.urlopen(req, timeout=15) as resp:
                raw = resp.read()
            with open(cpath, "wb") as f:
                f.write(raw)
            return np.asarray(Image.open(cpath).convert("RGB"), dtype=np.float32)
        except Exception as exc:
            last_err = exc
            time.sleep(0.35 * (attempt + 1))
    raise RuntimeError(f"Failed {kind} z={z} {x}/{y}: {last_err}")


def blur_f(arr: np.ndarray, radius: float) -> np.ndarray:
    if arr.ndim == 2:
        im = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), mode="L")
        return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0
    im = Image.fromarray(np.clip(arr * 255.0, 0, 255).astype(np.uint8), mode="RGB")
    return np.asarray(im.filter(ImageFilter.GaussianBlur(radius)), dtype=np.float32) / 255.0


def bilinear_sample(grid: np.ndarray, lon_deg: np.ndarray, lat_deg: np.ndarray) -> np.ndarray:
    h, w = grid.shape[:2]
    u = ((lon_deg + 180.0) % 360.0) / 360.0
    v = np.clip((90.0 - lat_deg) / 180.0, 0.0, 1.0)
    x = u * (w - 1)
    y = v * (h - 1)
    x0 = np.floor(x).astype(np.int32)
    y0 = np.floor(y).astype(np.int32)
    x1 = (x0 + 1) % w
    y1 = np.minimum(y0 + 1, h - 1)
    fx = (x - x0).astype(np.float32)
    fy = (y - y0).astype(np.float32)
    if grid.ndim == 3:
        fx = fx[:, :, None]
        fy = fy[:, :, None]
    v00 = grid[y0, x0]
    v10 = grid[y0, x1]
    v01 = grid[y1, x0]
    v11 = grid[y1, x1]
    return (v00 * (1.0 - fx) + v10 * fx) * (1.0 - fy) + (v01 * (1.0 - fx) + v11 * fx) * fy


def soft_box(lon: np.ndarray, lat: np.ndarray, lon0: float, lon1: float, lat0: float, lat1: float, pad: float = 5.0) -> np.ndarray:
    wx = np.clip((lon - lon0) / pad, 0.0, 1.0) * np.clip((lon1 - lon) / pad, 0.0, 1.0)
    wy = np.clip((lat - lat0) / pad, 0.0, 1.0) * np.clip((lat1 - lat) / pad, 0.0, 1.0)
    return wx * wy


def rotate_lonlat(lon: np.ndarray, lat: np.ndarray, cx: float, cy: float, deg: float) -> tuple[np.ndarray, np.ndarray]:
    rad = math.radians(deg)
    cs, sn = math.cos(rad), math.sin(rad)
    dx = lon - cx
    dy = lat - cy
    return cx + dx * cs - dy * sn, cy + dx * sn + dy * cs


def main() -> None:
    t0 = time.time()
    z = 4
    n = 1 << z
    tile = 256
    coords = [(x, y) for y in range(n) for x in range(n)]

    terr_merc = np.zeros((n * tile, n * tile, 3), dtype=np.float32)
    s2_merc = np.zeros((n * tile, n * tile, 3), dtype=np.float32)

    with ThreadPoolExecutor(max_workers=24) as ex:
        for (x, y), arr in zip(coords, ex.map(lambda c: fetch_tile("terrarium", z, c[0], c[1]), coords)):
            terr_merc[y * tile : (y + 1) * tile, x * tile : (x + 1) * tile] = arr
        for (x, y), arr in zip(coords, ex.map(lambda c: fetch_tile("s2", z, c[0], c[1]), coords)):
            s2_merc[y * tile : (y + 1) * tile, x * tile : (x + 1) * tile] = arr

    elev_merc = (terr_merc[:, :, 0] * 256.0 + terr_merc[:, :, 1] + terr_merc[:, :, 2] / 256.0) - 32768.0
    del terr_merc

    w, h = 2048, 1024
    u = (np.arange(w, dtype=np.float64) + 0.5) / w
    v = (np.arange(h, dtype=np.float64) + 0.5) / h
    lon_1d = (u - 0.5) * 360.0
    lat_1d = (0.5 - v) * 180.0
    lat_clamped = np.clip(np.radians(lat_1d), -1.4835, 1.4835)

    mx = u * (n * tile - 1)
    my = (1.0 - np.log(np.tan(lat_clamped) + 1.0 / np.cos(lat_clamped)) / math.pi) * 0.5 * (n * tile - 1)
    ix = np.clip(np.floor(mx).astype(np.int32), 0, n * tile - 2)
    iy = np.clip(np.floor(my).astype(np.int32), 0, n * tile - 2)
    fx = (mx - ix).astype(np.float32)[None, :]
    fy = (my - iy).astype(np.float32)[:, None]

    src_elev = (
        (elev_merc[iy[:, None], ix[None, :]] * (1.0 - fx) + elev_merc[iy[:, None], ix[None, :] + 1] * fx) * (1.0 - fy)
        + (elev_merc[iy[:, None] + 1, ix[None, :]] * (1.0 - fx) + elev_merc[iy[:, None] + 1, ix[None, :] + 1] * fx) * fy
    ).astype(np.float32)

    fx3, fy3 = fx[:, :, None], fy[:, :, None]
    src_s2 = (
        (
            (s2_merc[iy[:, None], ix[None, :]] * (1.0 - fx3) + s2_merc[iy[:, None], ix[None, :] + 1] * fx3) * (1.0 - fy3)
            + (s2_merc[iy[:, None] + 1, ix[None, :]] * (1.0 - fx3) + s2_merc[iy[:, None] + 1, ix[None, :] + 1] * fx3) * fy3
        )
        / 255.0
    ).astype(np.float32)
    del elev_merc, s2_merc

    lat_g = lat_1d.astype(np.float32)[:, None]
    lon_g = lon_1d.astype(np.float32)[None, :]
    tgt_lon, tgt_lat = np.broadcast_arrays(lon_g, lat_g)

    # 北极与南极外海清为深洋，保护内陆盆地为干陆
    src_elev = np.where(lat_g > 83.5, -2800.0, src_elev)
    src_elev = np.where(lat_g < -62.0, -2800.0, src_elev)
    in_dry_depression = (
        ((lat_g > 28.0) & (lat_g < 47.0) & (lon_g > 24.0) & (lon_g < 56.0) & (src_elev > -30.0))
        | ((lat_g > 29.5) & (lat_g < 33.2) & (lon_g > 35.0) & (lon_g < 36.0) & (src_elev > -375.0))
    )
    src_elev = np.where(in_dry_depression & (src_elev < 8.0), 14.0, src_elev)

    # ── 五洲板块拼合逆映射（适度聚拢经纬度跨度，让亚欧非、南北美、澳洲五洲完整呈现在地球正面半球！） ──
    shift_center = -8.0
    tlon = (tgt_lon - shift_center) * 1.38
    tlat = (tgt_lat + 4.0) * 1.16

    # 1) 亚欧非板块：完整延伸至西伯利亚东端白令海角 (179°E)，并显式剔除右下角原始澳洲避免重影！
    ae_lon = np.where(tlon > 34.0, 34.0 + (tlon - 34.0) * 1.48, tlon)
    ae_lat = tlat - 2.5
    ae_box = soft_box(ae_lon, ae_lat, -24.0, 179.0, -37.0, 81.0, pad=6.0)
    # 剔除亚欧非框内的澳洲本体区域 (lon > 109, lat < -9.5)，澳洲由第 4 板块单独拼合进印度洋湾
    aus_exclude = soft_box(ae_lon, ae_lat, 108.0, 160.0, -46.0, -9.2, pad=3.5)
    ae_box = ae_box * (1.0 - aus_exclude)
    ae_elev = bilinear_sample(src_elev, ae_lon, ae_lat)
    ae_s2 = bilinear_sample(src_s2, ae_lon, ae_lat)

    # 2) 南美洲板块：东移紧贴西非海岸，使巴西与西非、安哥拉真正合拢连为一体！
    sa_lon, sa_lat = rotate_lonlat(tlon - 51.0, tlat - 11.0, -52.0, -14.0, -25.0)
    sa_box = soft_box(sa_lon, sa_lat, -84.0, -33.0, -56.5, 13.0, pad=5.0)
    sa_elev = bilinear_sample(src_elev, sa_lon, sa_lat)
    sa_s2 = bilinear_sample(src_s2, sa_lon, sa_lat)

    # 3) 北美洲板块（不含格陵兰冰盖，避免覆盖西欧）：东海岸与摩洛哥/伊比利亚紧密相接，南端与南美相连！
    na_lon, na_lat = rotate_lonlat(tlon - 56.5, tlat + 7.5, -88.0, 36.0, 14.0)
    na_box = soft_box(na_lon, na_lat, -169.0, -51.5, 8.5, 74.0, pad=5.0)
    # 排除格陵兰西南角 (-56..-51, >58) 与南美哥伦比亚重叠区
    greenland_exc = soft_box(na_lon, na_lat, -58.0, -45.0, 58.0, 82.0, pad=3.0)
    south_exc = soft_box(na_lon, na_lat, -80.0, -50.0, 5.0, 12.5, pad=2.5)
    na_box = na_box * (1.0 - greenland_exc) * (1.0 - south_exc)
    na_elev = bilinear_sample(src_elev, na_lon, na_lat)
    na_s2 = bilinear_sample(src_s2, na_lon, na_lat)

    # 4) 澳洲大陆板块：西北向紧贴东非与南亚连接处，合拢进冈瓦纳大陆南翼！
    au_lon, au_lat = rotate_lonlat(tlon + 82.5, tlat - 21.0, 133.0, -25.0, -22.0)
    au_box = soft_box(au_lon, au_lat, 111.5, 154.5, -44.5, -10.2, pad=4.0)
    au_elev = bilinear_sample(src_elev, au_lon, au_lat)
    au_s2 = bilinear_sample(src_s2, au_lon, au_lat)

    # ── 360° 无缝球面连续深海海盆基底（用球面三角函数生成真实大洋海脊起伏，零 ±180° 接缝！） ──
    lon_rad = np.radians(tgt_lon)
    lat_rad = np.radians(tgt_lat)
    sx = np.cos(lat_rad) * np.cos(lon_rad)
    sy = np.sin(lat_rad)
    sz = np.cos(lat_rad) * np.sin(lon_rad)
    abyss_wave = (
        np.sin(sx * 4.2 + sz * 3.1) * np.cos(sy * 3.7 - sx * 2.4) * 0.5
        + np.sin(sy * 6.5 + sz * 5.3) * 0.28
        + np.cos(sx * 8.4 - sy * 4.8) * 0.22
    )
    base_ocean_elev = -2650.0 + abyss_wave * 820.0

    plates = [
        (ae_elev, ae_s2, ae_box),
        (sa_elev, sa_s2, sa_box),
        (na_elev, na_s2, na_box),
        (au_elev, au_s2, au_box),
    ]

    # 仅让各板块的「真实陆地与大陆架 (p_elev > -320m)」参与拼合！外海一律回归 360° 无缝基底深海！
    merged_elev = base_ocean_elev.copy()
    merged_s2 = np.zeros_like(src_s2)
    weight_sum = np.zeros((h, w), dtype=np.float32)
    land_affinity = np.zeros((h, w), dtype=np.float32)

    for p_elev, p_s2, p_box in plates:
        # 仅在真实陆架与陆地 (> -420m) 激活板块，绝不把深海矩形框带进来！
        shelf_gate = np.clip((p_elev + 420.0) / 440.0, 0.0, 1.0) * p_box
        shelf_gate_soft = blur_f(shelf_gate, 2.5)
        land_affinity += blur_f(np.clip((p_elev + 260.0) / 300.0, 0.0, 1.0) * p_box, 5.5)

        cand_elev = base_ocean_elev * (1.0 - shelf_gate_soft) + p_elev * shelf_gate_soft
        merged_elev = np.maximum(merged_elev, cand_elev)

        w_col = np.power(np.clip((p_elev + 120.0) / 220.0, 0.0, 1.0) * p_box, 0.8).astype(np.float32)
        merged_s2 += p_s2 * w_col[:, :, None]
        weight_sum += w_col

    # 板块相邻缝合隆起：当两个大陆板块海岸靠近时，中间窄海峡自然隆起缝合为平缓山谷与丘陵，真正连成一整块超大陆！
    suture = np.clip((land_affinity - 0.74) * 2.6, 0.0, 1.0)
    suture = blur_f(suture, 3.5)
    suture_hill = 140.0 + 260.0 * suture + 90.0 * abyss_wave
    merged_elev = np.where(
        (merged_elev < suture_hill) & (suture > 0.08),
        merged_elev * (1.0 - suture) + suture_hill * suture,
        merged_elev,
    )

    # 环绕整块盘古超大陆生成自然平滑的绿松石大陆架坡度 (-45m -> -350m -> 深海)
    is_land_raw = (merged_elev >= 0.0).astype(np.float32)
    near_coast_1 = blur_f(is_land_raw, 4.0)
    near_coast_2 = blur_f(is_land_raw, 14.0)
    natural_ocean_elev = (
        -65.0 * near_coast_1
        - 480.0 * np.clip(near_coast_2 - near_coast_1 * 0.5, 0.0, 1.0)
        + base_ocean_elev * np.clip(1.0 - near_coast_2 * 1.35, 0.0, 1.0)
    )
    elev = np.where(merged_elev >= 0.0, merged_elev, np.maximum(merged_elev, natural_ocean_elev))
    is_ocean = elev < 0.0

    # 为缝合带与海岸边缘做干净的陆地色彩扩散修复，消除任何海水蓝渗入陆地接缝
    raw_s2 = merged_s2 / np.maximum(1e-4, weight_sum[:, :, None])
    s2_lum = 0.299 * raw_s2[:, :, 0] + 0.587 * raw_s2[:, :, 1] + 0.114 * raw_s2[:, :, 2]
    need_fill = (
        (~is_ocean)
        & ((weight_sum < 0.28) | ((s2_lum < 0.26) & (raw_s2[:, :, 2] > raw_s2[:, :, 0] * 1.20)))
    )
    pure_land = ((~is_ocean) & (~need_fill)).astype(np.float32)
    denom = np.maximum(1e-4, blur_f(pure_land, 14.0))
    filled_s2 = np.zeros_like(raw_s2)
    for c in range(3):
        filled_s2[:, :, c] = blur_f(raw_s2[:, :, c] * pure_land, 14.0) / denom
    fill_w = np.clip(blur_f(need_fill.astype(np.float32), 2.5) * 1.85, 0.0, 1.0)
    s2 = raw_s2 * (1.0 - fill_w[:, :, None]) + filled_s2 * fill_w[:, :, None]

    # ── 国家地理 × 真实卫星暖金翠绿调色（与 public/dem/earth_marble.webp 完全同源！） ──
    s2_lifted = 0.08 + 0.89 * np.power(np.clip(s2, 0.0, 1.0), 0.78)
    r, g, b = s2_lifted[:, :, 0], s2_lifted[:, :, 1], s2_lifted[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    veg = np.clip(np.minimum((g - b) * 4.2, (g - r * 0.92) * 5.2), 0.0, 1.0)

    barren_r = np.clip(0.55 + 0.35 * lum, 0.0, 1.0)
    barren_g = np.clip(0.44 + 0.30 * lum, 0.0, 1.0)
    barren_b = np.clip(0.32 + 0.22 * lum, 0.0, 1.0)
    barren_land = np.stack([barren_r, barren_g, barren_b], axis=-1)

    sat_boost = 1.18
    r = np.clip(lum + (r - lum) * sat_boost, 0.0, 1.0)
    g = np.clip(lum + (g - lum) * sat_boost, 0.0, 1.0)
    b = np.clip(lum + (b - lum) * sat_boost, 0.0, 1.0)

    r_g = np.clip(r * 1.05 + 0.024 + veg * 0.025, 0.0, 1.0)
    g_g = np.clip(g * 1.03 + 0.018 + veg * 0.17, 0.0, 1.0)
    b_g = np.clip(b * 0.87 - 0.006 + veg * 0.015, 0.0, 1.0)
    land = np.stack([r_g, g_g, b_g], axis=-1)

    parchment_warm = np.array([0.89, 0.81, 0.65], dtype=np.float32)
    land = land * 0.87 + parchment_warm * (0.13 * (0.55 + 0.45 * lum[:, :, None]))

    snow_col = np.array([0.95, 0.95, 0.94], dtype=np.float32)
    alpine_snow = np.clip((elev - 3200.0) / 1400.0, 0.0, 1.0) * 0.76
    polar_snow = np.clip((np.abs(tlat) - 70.0) / 9.0, 0.0, 1.0) * 0.62
    snow = np.clip(np.maximum(alpine_snow, polar_snow), 0.0, 1.0)
    land = land * (1.0 - snow[:, :, None]) + snow_col * snow[:, :, None]
    barren_land = barren_land * (1.0 - snow[:, :, None] * 0.65) + snow_col * (snow[:, :, None] * 0.65)

    m_per_px = (180.0 / h) * 111320.0
    gy, gx = np.gradient(np.maximum(0.0, elev + 120.0), m_per_px, m_per_px)
    gx *= 3.8
    gy *= 3.8
    inv_l = 1.0 / np.sqrt(1.0 + gx * gx + gy * gy)
    nx, ny, nz = -gx * inv_l, -gy * inv_l, inv_l

    def dshade(az_deg: float, alt_deg: float) -> np.ndarray:
        az, alt = math.radians(az_deg), math.radians(alt_deg)
        return np.clip(nx * math.cos(alt) * math.sin(az) - ny * math.cos(alt) * math.cos(az) + nz * math.sin(alt), 0.0, 1.0)

    hs = 0.60 * dshade(315.0, 38.0) + 0.25 * dshade(275.0, 44.0) + 0.15 * dshade(355.0, 48.0)
    shade_val = np.clip(0.74 + 0.38 * hs, 0.64, 1.14)
    land = np.clip(land * shade_val[:, :, None], 0.0, 1.0)
    barren_land = np.clip(barren_land * shade_val[:, :, None], 0.0, 1.0)

    depth = np.clip(-elev, 0.0, 4800.0)
    t_shallow = np.clip(depth / 180.0, 0.0, 1.0)
    t_deep = np.clip((depth - 180.0) / 2400.0, 0.0, 1.0)
    c_coast = np.array([0.34, 0.66, 0.75], dtype=np.float32)
    c_shelf = np.array([0.13, 0.41, 0.59], dtype=np.float32)
    c_abyss = np.array([0.06, 0.20, 0.39], dtype=np.float32)

    ocean = c_coast * (1.0 - t_shallow[:, :, None]) + c_shelf * t_shallow[:, :, None]
    ocean = ocean * (1.0 - t_deep[:, :, None]) + c_abyss * t_deep[:, :, None]
    ocean = np.clip(ocean * np.clip(0.93 + 0.14 * hs, 0.88, 1.06)[:, :, None], 0.0, 1.0)

    ocean_soft = blur_f(is_ocean.astype(np.float32), 0.75)
    out_lush = land * (1.0 - ocean_soft[:, :, None]) + ocean * ocean_soft[:, :, None]
    out_barren = barren_land * (1.0 - ocean_soft[:, :, None]) + ocean * ocean_soft[:, :, None]

    os.makedirs("public/cosmic", exist_ok=True)
    lush_path = "public/cosmic/earth_pangaea_marble.webp"
    barren_path = "public/cosmic/earth_pangaea_barren.webp"
    mask_path = "public/cosmic/earth_pangaea_mask.webp"

    Image.fromarray(np.clip(out_lush * 255.0, 0, 255).astype(np.uint8), mode="RGB").save(
        lush_path, "WEBP", quality=85, method=5
    )
    Image.fromarray(np.clip(out_barren * 255.0, 0, 255).astype(np.uint8), mode="RGB").resize(
        (1024, 512), Image.Resampling.LANCZOS
    ).save(barren_path, "WEBP", quality=82, method=5)

    land_dist = blur_f((~is_ocean).astype(np.float32), 16.0)
    elev_norm = np.clip(elev / 2400.0, 0.0, 1.0)
    emerge_h = np.where(
        is_ocean,
        np.clip(0.28 - depth / 2200.0 * 0.28, 0.0, 0.28),
        np.clip(0.32 + 0.44 * land_dist + 0.24 * elev_norm, 0.32, 1.0),
    )
    veg_order = np.clip(0.35 + 0.65 * blur_f(veg, 3.0), 0.0, 1.0) * (~is_ocean).astype(np.float32)
    mask_rgb = np.stack([emerge_h, veg_order, ocean_soft], axis=-1)
    Image.fromarray(np.clip(mask_rgb * 255.0, 0, 255).astype(np.uint8), mode="RGB").resize(
        (1024, 512), Image.Resampling.LANCZOS
    ).save(mask_path, "WEBP", quality=86, method=5)

    print(
        f"Baked Pangaea Earth v2 in {time.time() - t0:.1f}s:\n"
        f"  {lush_path} ({os.path.getsize(lush_path)/1024:.1f} KB)\n"
        f"  {barren_path} ({os.path.getsize(barren_path)/1024:.1f} KB)\n"
        f"  {mask_path} ({os.path.getsize(mask_path)/1024:.1f} KB)"
    )


if __name__ == "__main__":
    main()

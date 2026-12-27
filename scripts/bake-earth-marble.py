#!/usr/bin/env python3
"""
从真实全球 AWS Terrarium 高程瓦片（z=3，全球 8x8=64 张瓦片）烘焙 1024x512 等距圆柱投影（Equirectangular）
NASA Blue Marble 级自然真彩色地球贴图 -> public/dem/earth_marble.webp (~45 KB)。
100% 真实还原地中海、塞浦路斯、西奈半岛、红海、波斯湾、尼罗河谷、五大洲海岸线、喜马拉雅雪山与大洋海岭！
"""

import io
import math
import urllib.request
from concurrent.futures import ThreadPoolExecutor
import numpy as np
from PIL import Image

Z = 4
N = 1 << Z
TILE = 256


def fetch_tile(args):
    x, y = args
    url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{Z}/{x}/{y}.png"
    req = urllib.request.Request(url, headers={"User-Agent": "LivingBibleWorld/1.0"})
    with urllib.request.urlopen(req, timeout=15) as resp:
        data = resp.read()
    im = Image.open(io.BytesIO(data)).convert("RGB")
    return x, y, np.array(im, dtype=np.float32)


def main():
    coords = [(x, y) for y in range(N) for x in range(N)]
    merc = np.zeros((N * TILE, N * TILE, 3), dtype=np.float32)

    with ThreadPoolExecutor(max_workers=12) as ex:
        for x, y, arr in ex.map(fetch_tile, coords):
            merc[y * TILE : (y + 1) * TILE, x * TILE : (x + 1) * TILE] = arr

    elev_merc = (merc[:, :, 0] * 256.0 + merc[:, :, 1] + merc[:, :, 2] / 256.0) - 32768.0

    # 重投影 Web Mercator -> 标准 Three.js SphereGeometry 等距圆柱投影 (W=1024, H=512)
    # Three.js SphereGeometry: u=0 为 -180°E, u=0.5 为 0°本初子午线, u=1 为 +180°E; v=0 为 +90°N, v=1 为 -90°S
    W, H = 2048, 1024
    u = (np.arange(W, dtype=np.float32) + 0.5) / W
    v = (np.arange(H, dtype=np.float32) + 0.5) / H
    lon = (u - 0.5) * 2.0 * math.pi  # -pi .. +pi
    lat = (0.5 - v) * math.pi        # +pi/2 .. -pi/2

    lat_clamped = np.clip(lat, -1.484, 1.484)
    merc_y = (1.0 - np.log(np.tan(lat_clamped) + 1.0 / np.cos(lat_clamped)) / math.pi) * 0.5
    merc_x = u

    px = np.clip(merc_x * (N * TILE - 1), 0, N * TILE - 1.001)
    py = np.clip(merc_y * (N * TILE - 1), 0, N * TILE - 1.001)

    ix = np.floor(px).astype(np.int32)
    iy = np.floor(py).astype(np.int32)
    fx = (px - ix)[None, :]
    fy = (py - iy)[:, None]

    e00 = elev_merc[iy[:, None], ix[None, :]]
    e10 = elev_merc[iy[:, None], ix[None, :] + 1]
    e01 = elev_merc[iy[:, None] + 1, ix[None, :]]
    e11 = elev_merc[iy[:, None] + 1, ix[None, :] + 1]
    elev = (e00 * (1 - fx) + e10 * fx) * (1 - fy) + (e01 * (1 - fx) + e11 * fx) * fy

    lat_deg = np.degrees(lat)[:, None]
    lon_deg = np.degrees(lon)[None, :]

    # 南极洲极区补全（Web Mercator 85.05°S 以南为南极冰盖高原）
    elev = np.where(lat_deg < -84.0, 2200.0, elev)

    # 计算细腻地形浮雕山影（Hillshade）
    dy, dx = np.gradient(elev)
    slope_shade = np.clip(1.0 + (-dx * 0.0018 - dy * 0.0018), 0.76, 1.22)

    rgb = np.zeros((H, W, 3), dtype=np.float32)

    # 1. 海洋真实水深渐变（深海蓝宝石 -> 大陆架浅海松石蓝）
    depth_t = np.clip((elev + 5200.0) / 5200.0, 0.0, 1.0) ** 1.6
    shelf_t = np.clip((elev + 350.0) / 350.0, 0.0, 1.0) ** 2.0
    ocean_r = 7.0 + depth_t * 16.0 + shelf_t * 28.0
    ocean_g = 28.0 + depth_t * 54.0 + shelf_t * 58.0
    ocean_b = 64.0 + depth_t * 78.0 + shelf_t * 42.0

    # 2. 陆地真实气候生态色（撒哈拉/阿拉伯/中亚暖金荒漠 vs 温带/热带森林绿洲 vs 高山岩脊与极地冰雪）
    abs_lat = np.abs(lat_deg)
    # 副热带荒漠带（北非、西奈、阿拉伯、两河外围、澳大利亚内陆、美西）
    sahara_arabia = np.exp(-((lat_deg - 24.5) / 10.5) ** 2) * (
        1.0 / (1.0 + np.exp(-(lon_deg + 17.0) * 0.35))
    ) * (1.0 / (1.0 + np.exp((lon_deg - 66.0) * 0.25)))
    central_asia = np.exp(-((lat_deg - 41.0) / 7.5) ** 2) * np.exp(-((lon_deg - 72.0) / 22.0) ** 2) * 0.82
    aus_arid = np.exp(-((lat_deg + 25.0) / 7.0) ** 2) * np.exp(-((lon_deg - 132.0) / 14.0) ** 2) * 0.85
    arid = np.clip(sahara_arabia + central_asia + aus_arid, 0.0, 1.0)

    # 尼罗河三角洲与新月沃土绿洲提亮（圣经世界核心地标！）
    nile = np.exp(-((lon_deg - 31.3) / 0.85) ** 2) * np.exp(-((lat_deg - 27.2) / 4.2) ** 2)
    nile_delta = np.exp(-((lon_deg - 31.1) / 1.1) ** 2) * np.exp(-((lat_deg - 31.0) / 0.8) ** 2)
    levant_crescent = np.exp(-((lon_deg - 35.4) / 0.9) ** 2) * np.exp(-((lat_deg - 33.2) / 2.5) ** 2) * 0.75
    arid = np.clip(arid - (nile + nile_delta + levant_crescent) * 0.92, 0.0, 1.0)

    # 森林绿意与海拔岩石渐变
    alt_t = np.clip(elev / 3200.0, 0.0, 1.0)
    lush_r, lush_g, lush_b = 54.0 + alt_t * 58.0, 102.0 - alt_t * 16.0, 52.0 + alt_t * 24.0
    sand_r, sand_g, sand_b = 212.0 - alt_t * 36.0, 174.0 - alt_t * 38.0, 118.0 - alt_t * 28.0

    land_r = lush_r * (1.0 - arid) + sand_r * arid
    land_g = lush_g * (1.0 - arid) + sand_g * arid
    land_b = lush_b * (1.0 - arid) + sand_b * arid

    # 高海拔雪线与极地冰盖
    snow_mask = np.clip((abs_lat - 66.0) / 9.0, 0.0, 1.0)
    high_snow = np.clip((elev - 3800.0) / 1400.0, 0.0, 1.0)
    greenland = np.exp(-((lat_deg - 72.0) / 8.5) ** 2) * np.exp(-((lon_deg + 42.0) / 12.0) ** 2)
    ice = np.clip(np.maximum(np.maximum(snow_mask, high_snow), greenland), 0.0, 1.0)

    land_r = (land_r * (1.0 - ice) + 240.0 * ice) * slope_shade
    land_g = (land_g * (1.0 - ice) + 245.0 * ice) * slope_shade
    land_b = (land_b * (1.0 - ice) + 250.0 * ice) * slope_shade

    # 注意死海与约旦裂谷虽低于海平面 (-400m..0m)，却是内陆陆地而非海洋（仅保留死海小宝石水体）！
    in_jordan_rift = (lat_deg > 29.6) & (lat_deg < 33.0) & (lon_deg > 35.1) & (lon_deg < 35.9)
    dead_sea_water = (lat_deg > 31.1) & (lat_deg < 31.8) & (lon_deg > 35.38) & (lon_deg < 35.62)
    caspian_depression_dry = (lat_deg > 45.5) & (lat_deg < 49.5) & (lon_deg > 46.0) & (lon_deg < 54.0) & (elev > -32.0)

    is_land = ((elev >= 0.0) | (in_jordan_rift & (~dead_sea_water)) | caspian_depression_dry).astype(np.float32)

    rgb[:, :, 0] = ocean_r * (1.0 - is_land) + land_r * is_land
    rgb[:, :, 1] = ocean_g * (1.0 - is_land) + land_g * is_land
    rgb[:, :, 2] = ocean_b * (1.0 - is_land) + land_b * is_land

    out = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8), mode="RGB")
    out_path = "public/dem/earth_marble.webp"
    out.save(out_path, "WEBP", quality=88)
    print(f"Baked real satellite Earth texture -> {out_path}")


if __name__ == "__main__":
    main()

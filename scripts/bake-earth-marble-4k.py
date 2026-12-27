#!/opt/homebrew/bin/python3
"""
烘焙与《创世全图》《大中东 4K》100% 同源同色阶的 4K 全球真实卫星古地貌地球贴图 -> public/dem/earth_marble.webp (4096x2048)
数据源：ESA / EOX Sentinel-2 Cloudless 2024 (z=4, 全地球 256 块瓦片) + AWS Terrarium DEM (z=4, 真实全球海深与山脉高程)
确保从「创世全图」向任意方向平拖出界延展至欧亚非、美洲与大洋，或拉远切入「中东地图」「世界地图」「蔚蓝地球」时，
100% 无缝同色、零白边断层、零色差跳变！
"""

import io
import math
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor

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
        url = f"https://tiles.maps.eox.at/wmts/1.0.0/s2cloudless-2024_3857/default/GoogleMapsCompatible/{z}/{y}/{x}.jpg"

    last_err = None
    for attempt in range(4):
        try:
            req = urllib.request.Request(url, headers={"User-Agent": "LivingBibleWorld/2.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                data = resp.read()
            tmp = cpath + ".tmp"
            with open(tmp, "wb") as f:
                f.write(data)
            os.replace(tmp, cpath)
            return np.asarray(Image.open(io.BytesIO(data)).convert("RGB"), dtype=np.float32)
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


def main():
    t0 = time.time()
    z = 4
    n = 1 << z
    tile = 256
    coords = [(x, y) for y in range(n) for x in range(n)]

    print(f"Fetching global z={z} Terrarium ({len(coords)} tiles) & Sentinel-2 2024 ({len(coords)} tiles)...")
    terr_merc = np.zeros((n * tile, n * tile, 3), dtype=np.float32)
    s2_merc = np.zeros((n * tile, n * tile, 3), dtype=np.float32)

    with ThreadPoolExecutor(max_workers=24) as ex:
        for (x, y), arr in zip(coords, ex.map(lambda c: fetch_tile("terrarium", z, c[0], c[1]), coords)):
            terr_merc[y * tile : (y + 1) * tile, x * tile : (x + 1) * tile] = arr
        for (x, y), arr in zip(coords, ex.map(lambda c: fetch_tile("s2", z, c[0], c[1]), coords)):
            s2_merc[y * tile : (y + 1) * tile, x * tile : (x + 1) * tile] = arr

    elev_merc = (terr_merc[:, :, 0] * 256.0 + terr_merc[:, :, 1] + terr_merc[:, :, 2] / 256.0) - 32768.0
    del terr_merc

    # 重投影为标准 Three.js 4K 等距圆柱地球贴图 (4096 x 2048, lon -180..+180, lat +90..-90)
    w, h = 4096, 2048
    u = (np.arange(w, dtype=np.float64) + 0.5) / w
    v = (np.arange(h, dtype=np.float64) + 0.5) / h
    lon_deg = (u - 0.5) * 360.0
    lat_deg = (0.5 - v) * 180.0
    lat_clamped = np.clip(np.radians(lat_deg), -1.4835, 1.4835)

    mx = u * (n * tile - 1)
    my = (1.0 - np.log(np.tan(lat_clamped) + 1.0 / np.cos(lat_clamped)) / math.pi) * 0.5 * (n * tile - 1)
    ix = np.clip(np.floor(mx).astype(np.int32), 0, n * tile - 2)
    iy = np.clip(np.floor(my).astype(np.int32), 0, n * tile - 2)
    fx = (mx - ix).astype(np.float32)[None, :]
    fy = (my - iy).astype(np.float32)[:, None]

    e00 = elev_merc[iy[:, None], ix[None, :]]
    e10 = elev_merc[iy[:, None], ix[None, :] + 1]
    e01 = elev_merc[iy[:, None] + 1, ix[None, :]]
    e11 = elev_merc[iy[:, None] + 1, ix[None, :] + 1]
    elev = ((e00 * (1.0 - fx) + e10 * fx) * (1.0 - fy) + (e01 * (1.0 - fx) + e11 * fx) * fy).astype(np.float32)

    fx3, fy3 = fx[:, :, None], fy[:, :, None]
    c00 = s2_merc[iy[:, None], ix[None, :]]
    c10 = s2_merc[iy[:, None], ix[None, :] + 1]
    c01 = s2_merc[iy[:, None] + 1, ix[None, :]]
    c11 = s2_merc[iy[:, None] + 1, ix[None, :] + 1]
    s2 = (((c00 * (1.0 - fx3) + c10 * fx3) * (1.0 - fy3) + (c01 * (1.0 - fx3) + c11 * fx3) * fy3) / 255.0).astype(
        np.float32
    )
    del elev_merc, s2_merc

    lat_g = lat_deg.astype(np.float32)[:, None]
    lon_g = lon_deg.astype(np.float32)[None, :]

    # 南极冰盖高程与色彩补齐（Web Mercator 85°S 以南）
    elev = np.where(lat_g < -84.0, 2200.0, elev)
    elev = np.where(lat_g > 85.0, -2400.0, elev)

    # 识别真实水陆边界（保护里海低地、约旦裂谷干地、撒哈拉盖塔拉洼地与阿法尔干谷）
    dead_sea = (lat_g > 31.04) & (lat_g < 31.79) & (lon_g > 35.34) & (lon_g < 35.63) & (elev < -375.0)
    in_jordan_dry = (lat_g > 29.55) & (lat_g < 33.15) & (lon_g > 35.05) & (lon_g < 35.95) & (~dead_sea)
    in_qattara_dry = (lat_g > 28.4) & (lat_g < 31.05) & (lon_g > 24.8) & (lon_g < 29.85)
    in_afar_dry = (lat_g > 11.2) & (lat_g < 14.85) & (lon_g > 39.7) & (lon_g < 41.25)
    caspian_box = (lat_g > 36.4) & (lat_g < 47.0) & (lon_g > 41.5) & (lon_g < 55.6)
    caspian_dry = caspian_box & (elev > -26.5)

    is_ocean = (elev < 0.0) & (~in_jordan_dry) & (~in_qattara_dry) & (~in_afar_dry) & (~caspian_dry)

    # 清理 Sentinel-2 海岸深蓝海水渗入像素
    s2_lum = 0.299 * s2[:, :, 0] + 0.587 * s2[:, :, 1] + 0.114 * s2[:, :, 2]
    coastal_dark = (
        (~is_ocean)
        & (elev < 24.0)
        & (s2_lum < 0.26)
        & (s2[:, :, 2] > s2[:, :, 0] * 1.25)
        & (s2[:, :, 2] > s2[:, :, 1] * 1.04)
    )
    if np.any(coastal_dark):
        cd_f = np.clip(blur_f(coastal_dark.astype(np.float32), 2.0) * 2.2, 0.0, 1.0)
        cd_valid = ((~is_ocean) & (cd_f < 0.1)).astype(np.float32)
        cd_denom = np.maximum(1e-4, blur_f(cd_valid, 10.0))
        cd_rep = np.zeros_like(s2)
        for c in range(3):
            cd_rep[:, :, c] = blur_f(s2[:, :, c] * cd_valid, 10.0) / cd_denom
        s2 = s2 * (1.0 - cd_f[:, :, None]) + cd_rep * cd_f[:, :, None]

    # 与 bake-middle-east-4k-satellite.py 100% 相同的「国家地理 × 真实卫星暖金融合」调色！
    s2_lifted = np.power(np.clip(s2, 0.0, 1.0), 0.78)
    s2_lifted = 0.08 + 0.89 * s2_lifted

    r, g, b = s2_lifted[:, :, 0], s2_lifted[:, :, 1], s2_lifted[:, :, 2]
    lum = 0.299 * r + 0.587 * g + 0.114 * b
    veg = np.clip(np.minimum((g - b) * 4.2, (g - r * 0.92) * 5.2), 0.0, 1.0)

    sat_boost = 1.16
    r = np.clip(lum + (r - lum) * sat_boost, 0.0, 1.0)
    g = np.clip(lum + (g - lum) * sat_boost, 0.0, 1.0)
    b = np.clip(lum + (b - lum) * sat_boost, 0.0, 1.0)

    r_g = np.clip(r * 1.06 + 0.026 + veg * 0.03, 0.0, 1.0)
    g_g = np.clip(g * 1.02 + 0.018 + veg * 0.16, 0.0, 1.0)
    b_g = np.clip(b * 0.87 - 0.006 + veg * 0.015, 0.0, 1.0)
    land = np.stack([r_g, g_g, b_g], axis=-1)

    parchment_warm = np.array([0.89, 0.81, 0.65], dtype=np.float32)
    land = land * 0.86 + parchment_warm * (0.14 * (0.55 + 0.45 * lum[:, :, None]))

    # 高山与极地冰川（南极洲 / 格陵兰 / 喜马拉雅）自然雪白
    snow_col = np.array([0.95, 0.95, 0.94], dtype=np.float32)
    polar_snow = np.clip((-lat_g - 74.0) / 8.0, 0.0, 1.0)
    alpine_snow = np.clip((elev - 3300.0) / 1400.0, 0.0, 1.0) * 0.72
    snow = np.clip(np.maximum(polar_snow, alpine_snow), 0.0, 1.0)
    land = land * (1.0 - snow[:, :, None]) + snow_col * snow[:, :, None]

    # 全球多方向柔和山体阴影（喜马拉雅、阿尔卑斯、安第斯、落基山、扎格罗斯立体凸显！）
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

    # 与中东 4K 完全一致的国家地理海底等深线海洋色板
    depth = np.clip(-elev, 0.0, 4800.0)
    t_shallow = np.clip(depth / 180.0, 0.0, 1.0)
    t_deep = np.clip((depth - 180.0) / 2600.0, 0.0, 1.0)
    c_coast = np.array([0.36, 0.66, 0.74], dtype=np.float32)
    c_shelf = np.array([0.14, 0.42, 0.59], dtype=np.float32)
    c_abyss = np.array([0.07, 0.21, 0.39], dtype=np.float32)

    ocean = c_coast * (1.0 - t_shallow[:, :, None]) + c_shelf * t_shallow[:, :, None]
    ocean = ocean * (1.0 - t_deep[:, :, None]) + c_abyss * t_deep[:, :, None]
    ocean = np.clip(ocean * np.clip(0.92 + 0.16 * hs, 0.86, 1.08)[:, :, None], 0.0, 1.0)

    ocean_soft = blur_f(is_ocean.astype(np.float32), 0.7)
    out = land * (1.0 - ocean_soft[:, :, None]) + ocean * ocean_soft[:, :, None]

    out_path = "public/dem/earth_marble.webp"
    Image.fromarray(np.clip(out * 255.0, 0, 255).astype(np.uint8), mode="RGB").save(out_path, "WEBP", quality=84, method=5)
    print(f"Saved 4K Global Earth -> {out_path} ({os.path.getsize(out_path) / 1024:.1f} KB) in {time.time() - t0:.1f}s!")


if __name__ == "__main__":
    main()

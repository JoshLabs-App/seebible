#!/opt/homebrew/bin/python3
"""
100% 忠于真实圣经历史地理烘焙《创世记》33章 30m 卫星 DEM：
1. 严禁人为乱挖深沟、严禁把河东平原篡改成窄山谷！保留约旦河谷（The Ghor, 35.56°E..35.64°E）真实的 8~10 公里宽广平坦冲积草场原貌！
2. 真实水文拓扑（依据圣经地图集与卫星河床）：
   - 约旦河（Jordan River）：在约 35.555°E 蜿蜒自北向南流向死海；
   - 雅博河（Wadi Zarqa / Jabbok）：从东边基列山地（35.82°E, 32.185°N）流出山口（毗努伊勒 Tulul edh-Dhahab 35.69°E, 32.187°N），
     经北侧（32.195°N -> 32.185°N -> 32.155°N 亚当渡口北）向西南汇入约旦河！
   - 雅博河以南（35.575°E..35.645°E, 32.04°N..32.18°N）整片约旦河东平原 **100% 干燥平坦、零河流横截**！
     雅各昨夜已渡过雅博河来到南岸平原（创 32:22-23），今晨在这片一览无余的开阔平原上举目远望南方迎面北上的以扫四百人！
"""

import json, math, os, urllib.request
import numpy as np
from PIL import Image

LON_MIN, LON_MAX = 35.20, 35.82
LAT_MIN, LAT_MAX = 31.98, 32.32
ZOOM = 12

def deg2num(lat_deg, lon_deg, zoom):
    lat_rad = math.radians(lat_deg)
    n = 2.0 ** zoom
    xtile = (lon_deg + 180.0) / 360.0 * n
    ytile = (1.0 - math.asinh(math.tan(lat_rad)) / math.pi) / 2.0 * n
    return xtile, ytile

x0_f, y0_f = deg2num(LAT_MAX, LON_MIN, ZOOM)
x1_f, y1_f = deg2num(LAT_MIN, LON_MAX, ZOOM)
tx0, ty0 = int(math.floor(x0_f)), int(math.floor(y0_f))
tx1, ty1 = int(math.floor(x1_f)), int(math.floor(y1_f))

w_tiles = tx1 - tx0 + 1
h_tiles = ty1 - ty0 + 1
mosaic = np.zeros((h_tiles * 256, w_tiles * 256), dtype=np.float32)

cache_dir = "/tmp/dem_tiles_cache"
os.makedirs(cache_dir, exist_ok=True)

for ty in range(ty0, ty1 + 1):
    for tx in range(tx0, tx1 + 1):
        cpath = f"{cache_dir}/z{ZOOM}_{tx}_{ty}.png"
        if not os.path.exists(cpath):
            url = f"https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{ZOOM}/{tx}/{ty}.png"
            req = urllib.request.Request(url, headers={"User-Agent": "LivingBibleWorld/1.0"})
            with urllib.request.urlopen(req, timeout=20) as resp:
                open(cpath, "wb").write(resp.read())
        im = Image.open(cpath).convert("RGB")
        arr = np.asarray(im, dtype=np.float32)
        elev = (arr[:, :, 0] * 256.0 + arr[:, :, 1] + arr[:, :, 2] / 256.0) - 32768.0
        mosaic[(ty - ty0) * 256:(ty - ty0 + 1) * 256, (tx - tx0) * 256:(tx - tx0 + 1) * 256] = elev

OUT_W, OUT_H = 512, 320
grid_elev = np.zeros((OUT_H, OUT_W), dtype=np.float32)

for row in range(OUT_H):
    lat = LAT_MAX - (LAT_MAX - LAT_MIN) * (row / (OUT_H - 1))
    for col in range(OUT_W):
        lon = LON_MIN + (LON_MAX - LON_MIN) * (col / (OUT_W - 1))
        xf, yf = deg2num(lat, lon, ZOOM)
        px = (xf - tx0) * 256.0
        py = (yf - ty0) * 256.0
        ix = min(mosaic.shape[1] - 2, max(0, int(px)))
        iy = min(mosaic.shape[0] - 2, max(0, int(py)))
        fx, fy = px - ix, py - iy
        v00, v10 = mosaic[iy, ix], mosaic[iy, ix + 1]
        v01, v11 = mosaic[iy + 1, ix], mosaic[iy + 1, ix + 1]
        grid_elev[row, col] = (v00 * (1 - fx) + v10 * fx) * (1 - fy) + (v01 * (1 - fx) + v11 * fx) * fy

def smooth_1d(arr, k=9):
    pad = k // 2
    padded = np.pad(arr, (pad, pad), mode='edge')
    return np.convolve(padded, np.ones(k, dtype=np.float32) / k, mode='valid')

# 仅轻微平滑现代建筑噪点，100% 保持真实大地宏观坡度
k = np.array([0.2, 0.6, 0.2], dtype=np.float32)
grid_elev = np.apply_along_axis(lambda m: np.convolve(np.pad(m, (1, 1), mode='edge'), k, mode='valid'), 0, grid_elev)
grid_elev = np.apply_along_axis(lambda m: np.convolve(np.pad(m, (1, 1), mode='edge'), k, mode='valid'), 1, grid_elev)

water_mask = np.zeros((OUT_H, OUT_W), dtype=np.float32)

# 1) 约旦河真实河道（35.53°E..35.575°E 裂谷最低线 Zor 河漫滩，仅浅切 6m 自然河槽）
jordan_cols = []
for r in range(OUT_H):
    c_start = int((35.52 - LON_MIN) / (LON_MAX - LON_MIN) * OUT_W)
    c_end = int((35.58 - LON_MIN) / (LON_MAX - LON_MIN) * OUT_W)
    jordan_cols.append(c_start + int(np.argmin(grid_elev[r, c_start:c_end])))

jordan_smooth = smooth_1d(np.array(jordan_cols, dtype=np.float32), k=11)
for r in range(OUT_H):
    jc = jordan_smooth[r] + math.sin(r * 0.26) * 1.8
    bed_e = float(grid_elev[r, int(round(jc))]) - 6.0
    for c in range(max(0, int(jc) - 8), min(OUT_W, int(jc) + 9)):
        d = abs(c - jc)
        w = max(0.0, 1.0 - d / 3.6)
        water_mask[r, c] = max(water_mask[r, c], w)
        if d < 3.2:
            blend = max(0.0, 1.0 - (d / 3.2) ** 2)
            grid_elev[r, c] = grid_elev[r, c] * (1.0 - blend * 0.8) + bed_e * (blend * 0.8)

# 2) 雅博河真实北线河道（从东基列山谷 -> 35.69°E,32.187°N 毗努伊勒出山口 -> 保持在 32.19°N..32.20°N 北侧绕过疏割北缘直接西注约旦河！）
# 这样整个南侧平原（32.04°N..32.18°N）100% 是完整无割裂的约旦河东大草原！
def latlon_to_rc(lat, lon):
    r = (LAT_MAX - lat) / (LAT_MAX - LAT_MIN) * (OUT_H - 1)
    c = (lon - LON_MIN) / (LON_MAX - LON_MIN) * (OUT_W - 1)
    return r, c

# 在东段基列山内 (lon >= 35.66E) 追踪真实 Wadi Zarqa 谷底；出山进入平原后 (35.56E..35.66E) 沿真实北侧河道 (32.195N..32.202N) 汇入约旦河
c_join = int(round(jordan_smooth[int((LAT_MAX - 32.20) / (LAT_MAX - LAT_MIN) * (OUT_H - 1))]))
c_mouth = int((35.66 - LON_MIN) / (LON_MAX - LON_MIN) * (OUT_W - 1))

r_top = int((LAT_MAX - 32.23) / (LAT_MAX - LAT_MIN) * OUT_H)
r_bot = int((LAT_MAX - 32.16) / (LAT_MAX - LAT_MIN) * OUT_H)

jabbok_r_by_c = {}
prev_r = r_top + int(np.argmin(grid_elev[r_top:r_bot, OUT_W - 1]))
for c in range(OUT_W - 1, c_mouth - 1, -1):
    wa, wb = max(r_top, prev_r - 4), min(r_bot, prev_r + 5)
    best_r = wa + int(np.argmin(grid_elev[wa:wb, c]))
    jabbok_r_by_c[c] = float(best_r)
    prev_r = best_r

mouth_r = jabbok_r_by_c[c_mouth]
target_join_r, _ = latlon_to_rc(32.202, 35.555)
for c in range(c_mouth - 1, c_join - 1, -1):
    t = (c_mouth - c) / max(1, c_mouth - c_join)
    jabbok_r_by_c[c] = mouth_r * (1 - t) + target_join_r * t + math.sin(t * math.pi * 2.0) * 1.6

cols_sorted = sorted(jabbok_r_by_c.keys(), reverse=True)
jr_arr = smooth_1d(np.array([jabbok_r_by_c[c] for c in cols_sorted], dtype=np.float32), k=7)

bed_list = [float(grid_elev[int(round(jr_arr[i])), cols_sorted[i]]) - 6.0 for i in range(len(cols_sorted))]
bed_list = np.minimum.accumulate(bed_list)

for i, c in enumerate(cols_sorted):
    jr = jr_arr[i]
    bed_e = bed_list[i]
    for r in range(max(0, int(jr) - 7), min(OUT_H, int(jr) + 8)):
        d = abs(r - jr)
        w = max(0.0, 1.0 - d / 2.9)
        water_mask[r, c] = max(water_mask[r, c], w)
        if d < 2.6:
            blend = max(0.0, 1.0 - (d / 2.6) ** 2)
            grid_elev[r, c] = grid_elev[r, c] * (1.0 - blend * 0.85) + bed_e * (blend * 0.85)

min_e = float(np.min(grid_elev))
max_e = float(np.max(grid_elev))
norm_e = np.clip((grid_elev - min_e) / (max_e - min_e), 0.0, 1.0)
e16 = np.round(norm_e * 65535.0).astype(np.uint16)

rgb = np.zeros((OUT_H, OUT_W, 3), dtype=np.uint8)
rgb[:, :, 0] = (e16 >> 8).astype(np.uint8)
rgb[:, :, 1] = (e16 & 255).astype(np.uint8)
rgb[:, :, 2] = np.round(np.clip(water_mask, 0.0, 1.0) * 255.0).astype(np.uint8)

out_png = "public/dem/ch33_levant_dem.png"
Image.fromarray(rgb, mode="RGB").save(out_png, optimize=True)

# 核验关键圣经地标在世界坐标系中的精确平面坐标 (wx, wz) 与海拔！
check_pts = {
    "penuel_ford_north": (32.192, 35.665),
    "meeting_plain_jacob": (32.172, 35.622),
    "meeting_plain_esau_front": (32.142, 35.622),
    "seir_south_road": (32.045, 35.625),
    "succoth": (32.182, 35.602),
    "jordan_ford": (32.192, 35.552),
    "wadi_fara_mid": (32.208, 35.420),
    "shechem": (32.2136, 35.2819),
}
print(f"Saved {out_png} | min_e={min_e:.2f}, max_e={max_e:.2f}")
for name, (lat, lon) in check_pts.items():
    r, c = latlon_to_rc(lat, lon)
    ri, ci = int(round(r)), int(round(c))
    wx = round((c / (OUT_W - 1) - 0.5) * 84.0, 2)
    wz = round((r / (OUT_H - 1) - 0.5) * 52.0, 2)
    print(f"  {name:26s}: wx={wx:6.2f}, wz={wz:6.2f} | elev={grid_elev[ri, ci]:6.1f}m | water={water_mask[ri, ci]:.2f}")

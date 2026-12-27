#!/usr/bin/env python3
"""
烘焙 NASA SDO 天文台级太阳光球层 1024x512 无缝等距圆柱贴图 -> public/cosmic/sun_photosphere.webp
特性：
1. 三维球面坐标 (S^2) 上直接计算多层周期性 3D Voronoi 对流米粒组织（Solar Granulation），天然零接缝、零极点挤压；
2. 结合 3D FBM 等离子体湍流与领域扭曲（Domain Warping），呈现沸腾的亮米粒胞与深暗米粒间暗沟（Intergranular Lanes）；
3. 在南北纬 10°–26° 太阳黑子活动带生成双极太阳黑子群（深暗本影 Umbra + 放射丝状半影 Penumbra）及周围明亮光斑（Faculae）。
仅依赖 numpy 与 PIL。
"""

from pathlib import Path
import math
import numpy as np
from PIL import Image


OUT_PATH = Path(__file__).resolve().parent.parent / "public" / "cosmic" / "sun_photosphere.webp"
WIDTH = 1024
HEIGHT = 512


def make_perm_table(seed: int = 20261202) -> np.ndarray:
    rng = np.random.default_rng(seed)
    p = np.arange(256, dtype=np.int32)
    rng.shuffle(p)
    return np.concatenate([p, p])


PERM = make_perm_table(20261202)


def fade(t: np.ndarray) -> np.ndarray:
    return t * t * t * (t * (t * 6.0 - 15.0) + 10.0)


def lerp(a: np.ndarray, b: np.ndarray, t: np.ndarray) -> np.ndarray:
    return a + t * (b - a)


def value_noise_3d(x: np.ndarray, y: np.ndarray, z: np.ndarray) -> np.ndarray:
    """向量化 3D 平滑值噪声，输出范围 [0, 1]。"""
    xi = np.floor(x).astype(np.int32)
    yi = np.floor(y).astype(np.int32)
    zi = np.floor(z).astype(np.int32)

    xf = x - xi
    yf = y - yi
    zf = z - zi

    u = fade(xf)
    v = fade(yf)
    w = fade(zf)

    xi &= 255
    yi &= 255
    zi &= 255

    def h(ix: np.ndarray, iy: np.ndarray, iz: np.ndarray) -> np.ndarray:
        idx = PERM[PERM[PERM[ix] + iy] + iz]
        return idx.astype(np.float32) / 255.0

    c000 = h(xi, yi, zi)
    c100 = h(xi + 1, yi, zi)
    c010 = h(xi, yi + 1, zi)
    c110 = h(xi + 1, yi + 1, zi)
    c001 = h(xi, yi, zi + 1)
    c101 = h(xi + 1, yi, zi + 1)
    c011 = h(xi, yi + 1, zi + 1)
    c111 = h(xi + 1, yi + 1, zi + 1)

    x00 = lerp(c000, c100, u)
    x10 = lerp(c010, c110, u)
    x01 = lerp(c001, c101, u)
    x11 = lerp(c011, c111, u)

    y0 = lerp(x00, x10, v)
    y1 = lerp(x01, x11, v)
    return lerp(y0, y1, w)


def fbm_3d(x: np.ndarray, y: np.ndarray, z: np.ndarray, octaves: int = 4) -> np.ndarray:
    total = np.zeros_like(x, dtype=np.float32)
    amp = 0.5
    freq = 1.0
    norm = 0.0
    for _ in range(octaves):
        total += value_noise_3d(x * freq, y * freq, z * freq) * amp
        norm += amp
        amp *= 0.5
        freq *= 2.03
    return total / norm


def voronoi_3d_granulation(
    px: np.ndarray,
    py: np.ndarray,
    pz: np.ndarray,
    jitter: float = 0.82,
    seed_offset: int = 0,
) -> tuple[np.ndarray, np.ndarray]:
    """
    向量化 3D Voronoi 细胞距离场：返回 (f1, f2_minus_f1)
    f2_minus_f1 越小越靠近对流胞暗沟（Intergranular Lane），越大越靠近热对流中心。
    """
    ix = np.floor(px).astype(np.int32)
    iy = np.floor(py).astype(np.int32)
    iz = np.floor(pz).astype(np.int32)

    f1 = np.full_like(px, 99.0, dtype=np.float32)
    f2 = np.full_like(px, 99.0, dtype=np.float32)

    for dz in (-1, 0, 1):
        nz = iz + dz
        hz_base = (nz + seed_offset * 17) & 255
        for dy in (-1, 0, 1):
            ny = iy + dy
            hy_base = PERM[hz_base] + (ny & 255)
            for dx in (-1, 0, 1):
                nx = ix + dx
                h0 = PERM[PERM[hy_base] + (nx & 255)]
                h1 = PERM[(h0 + 73) & 255]
                h2 = PERM[(h0 + 157) & 255]

                ox = nx + 0.5 + (h0.astype(np.float32) / 255.0 - 0.5) * jitter
                oy = ny + 0.5 + (h1.astype(np.float32) / 255.0 - 0.5) * jitter
                oz = nz + 0.5 + (h2.astype(np.float32) / 255.0 - 0.5) * jitter

                ddx = px - ox
                ddy = py - oy
                ddz = pz - oz
                d2 = ddx * ddx + ddy * ddy + ddz * ddz

                closer1 = d2 < f1
                f2 = np.where(closer1, f1, np.minimum(f2, d2))
                f1 = np.where(closer1, d2, f1)

    d1 = np.sqrt(f1)
    d2 = np.sqrt(f2)
    return d1, np.clip(d2 - d1, 0.0, 1.5)


def smoothstep(e0: float, e1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - e0) / (e1 - e0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def build_sun_photosphere() -> Image.Image:
    # 标准 Three.js SphereGeometry 等距圆柱 UV 映射
    u = (np.arange(WIDTH, dtype=np.float32) + 0.5) / WIDTH
    v = (np.arange(HEIGHT, dtype=np.float32) + 0.5) / HEIGHT
    uu, vv = np.meshgrid(u, v)

    lon = (uu - 0.5) * 2.0 * math.pi
    lat = (0.5 - vv) * math.pi

    cos_lat = np.cos(lat)
    sx = cos_lat * np.cos(lon)
    sy = np.sin(lat)
    sz = -cos_lat * np.sin(lon)

    # 分块计算以保持低内存峰值（每次 64 行）
    gran_field = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    fine_field = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    super_field = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    turb_large = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    turb_fine = np.zeros((HEIGHT, WIDTH), dtype=np.float32)

    chunk_rows = 64
    for r0 in range(0, HEIGHT, chunk_rows):
        r1 = min(HEIGHT, r0 + chunk_rows)
        x = sx[r0:r1]
        y = sy[r0:r1]
        z = sz[r0:r1]

        # 1. 领域扭曲 3D 湍流：打破规则多边形感，形成沸腾磁流对流
        wx = fbm_3d(x * 7.5 + 1.3, y * 7.5 + 4.1, z * 7.5 + 2.7, octaves=3) - 0.5
        wy = fbm_3d(x * 7.5 + 8.2, y * 7.5 + 0.9, z * 7.5 + 5.4, octaves=3) - 0.5
        wz = fbm_3d(x * 7.5 + 3.6, y * 7.5 + 6.7, z * 7.5 + 9.1, octaves=3) - 0.5

        # 主米粒层（约 180 个对流胞绕赤道一圈，细腻SDO光球质感）
        gx = (x + wx * 0.14) * 28.0
        gy = (y + wy * 0.14) * 28.0
        gz = (z + wz * 0.14) * 28.0
        d1_main, edge_main = voronoi_3d_granulation(gx, gy, gz, jitter=0.84, seed_offset=1)
        # 隆起圆顶轮廓 + 锐利对流暗沟
        cell_main = smoothstep(0.02, 0.34, edge_main) * (1.0 - 0.18 * d1_main * d1_main)
        gran_field[r0:r1] = np.clip(cell_main, 0.0, 1.0)

        # 次级微米粒撕裂细节
        fx = (x + wx * 0.08) * 58.0 + 13.7
        fy = (y + wy * 0.08) * 58.0 + 5.1
        fz = (z + wz * 0.08) * 58.0 + 21.3
        _, edge_fine = voronoi_3d_granulation(fx, fy, fz, jitter=0.88, seed_offset=4)
        fine_field[r0:r1] = smoothstep(0.015, 0.28, edge_fine)

        # 超米粒网络（Supergranulation, ~12° 尺度亮暗网络）
        ux = (x + wx * 0.12) * 8.5 + 3.1
        uy = (y + wy * 0.12) * 8.5 + 7.4
        uz = (z + wz * 0.12) * 8.5 + 1.9
        _, edge_super = voronoi_3d_granulation(ux, uy, uz, jitter=0.78, seed_offset=7)
        # 超米粒边界略带明亮磁网络
        super_field[r0:r1] = 1.0 - smoothstep(0.0, 0.24, edge_super)

        # 宏观与微观等离子体湍流
        turb_large[r0:r1] = fbm_3d(x * 3.8 + 4.0, y * 3.8 + 2.0, z * 3.8 + 6.0, octaves=4)
        turb_fine[r0:r1] = fbm_3d(x * 22.0 + 11.0, y * 22.0 + 7.0, z * 22.0 + 3.0, octaves=3)

    # 组合光球基础对流亮度 [0..1]
    photosphere = (
        0.54 * gran_field
        + 0.24 * (gran_field * fine_field)
        + 0.14 * turb_fine
        + 0.08 * turb_large
    )
    # 加强米粒与暗沟对比度
    photosphere = np.clip((photosphere - 0.18) / 0.78, 0.0, 1.0)
    photosphere = np.power(photosphere, 0.88)

    # 2. 真实太阳活动区：双极太阳黑子群（Sunspots: 本影 Umbra + 丝状半影 Penumbra）与光斑（Faculae）
    # (lat_deg, lon_deg, umbra_rad_deg, penumbra_rad_deg, strength)
    sunspot_specs = [
        # 主黑子群 A（正面偏中）
        (16.5, 18.0, 2.4, 5.8, 1.0),
        (14.8, 25.5, 1.5, 3.6, 0.92),
        (17.6, 21.4, 0.9, 2.0, 0.85),
        # 主黑子群 B（南半球活跃带）
        (-19.2, -54.0, 2.8, 6.6, 1.0),
        (-17.5, -45.5, 1.6, 3.8, 0.90),
        (-20.4, -49.2, 1.0, 2.2, 0.82),
        # 活跃群 C（背面偏东）
        (21.0, 118.0, 2.2, 5.2, 0.96),
        (19.4, 125.0, 1.2, 2.9, 0.86),
        # 活跃群 D（背面偏西）
        (-13.5, -138.0, 2.0, 4.7, 0.94),
        (-12.2, -131.5, 1.1, 2.6, 0.84),
        # 小型新生磁孔群 E
        (11.5, -96.0, 1.3, 3.0, 0.88),
        (-15.0, 74.0, 1.5, 3.5, 0.90),
    ]

    umbra_mask = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    penumbra_mask = np.zeros((HEIGHT, WIDTH), dtype=np.float32)
    faculae_mask = np.zeros((HEIGHT, WIDTH), dtype=np.float32)

    for lat_d, lon_d, u_deg, p_deg, strength in sunspot_specs:
        la = math.radians(lat_d)
        lo = math.radians(lon_d)
        cx = math.cos(la) * math.cos(lo)
        cy = math.sin(la)
        cz = -math.cos(la) * math.sin(lo)

        # 球面角距离（弧度 -> 度）
        dot_c = np.clip(sx * cx + sy * cy + sz * cz, -1.0, 1.0)
        ang_deg = np.degrees(np.arccos(dot_c))

        # 若整块远离 22 度外，直接跳过绝大多数计算
        if np.min(ang_deg) > 22.0:
            continue

        # 局部切空间投影坐标用于计算半影放射丝状条纹
        # 构建正交基 (east, north)
        ex = -math.sin(lo)
        ey = 0.0
        ez = -math.cos(lo)
        nx_v = -math.sin(la) * math.cos(lo)
        ny_v = math.cos(la)
        nz_v = math.sin(la) * math.sin(lo)

        tx = sx * ex + sy * ey + sz * ez
        ty = sx * nx_v + sy * ny_v + sz * nz_v
        phi = np.arctan2(ty, tx)

        # 湍流扰动黑子不规则边缘
        edge_warp = (turb_fine - 0.5) * 1.15 + (turb_large - 0.5) * 0.75
        r_warped = ang_deg + edge_warp * (0.45 + 0.35 * (ang_deg / max(p_deg, 0.5)))

        # 本影：极暗中心核
        u_m = (1.0 - smoothstep(u_deg * 0.55, u_deg * 1.15, r_warped)) * strength

        # 半影：带有密集放射状纤维（Penumbral Filaments）
        p_outer = 1.0 - smoothstep(p_deg * 0.68, p_deg * 1.12, r_warped)
        p_ring = np.clip(p_outer - u_m, 0.0, 1.0)
        radial_rays = (
            0.5
            + 0.32 * np.cos(phi * 34.0 + turb_fine * 5.2)
            + 0.18 * np.sin(phi * 62.0 - turb_large * 7.0)
        )
        # 半影暗度随径向纤丝调制
        p_m = p_ring * (0.42 + 0.58 * radial_rays) * strength

        # 光斑（Faculae）：围绕活动黑子群的明亮磁网络
        fac_envelope = np.exp(-((ang_deg - p_deg * 1.45) / (p_deg * 1.35)) ** 2)
        fac_veins = np.clip(super_field * 0.75 + turb_fine * 0.45 - 0.25, 0.0, 1.0)
        f_m = fac_envelope * fac_veins * strength * (1.0 - p_outer)

        umbra_mask = np.maximum(umbra_mask, u_m)
        penumbra_mask = np.maximum(penumbra_mask, p_m)
        faculae_mask = np.clip(faculae_mask + f_m, 0.0, 1.0)

    # 低纬活动带额外的细腻超米粒磁网络光斑
    active_belt = np.exp(-((np.abs(np.degrees(lat)) - 17.0) / 11.0) ** 2)
    belt_network = active_belt * np.clip(super_field - 0.48, 0.0, 1.0) * turb_large * 0.55
    faculae_mask = np.clip(faculae_mask + belt_network, 0.0, 1.0)

    # 3. 物理色温映射（HDR 等离子体色调：暗铜红 -> 炽橙金 -> 白金高热 -> 黑子深炭赤）
    # 基础热强度 I in [0..1]
    intensity = photosphere * (1.0 - 0.48 * penumbra_mask) * (1.0 - 0.84 * umbra_mask)
    intensity = np.clip(intensity + faculae_mask * 0.34, 0.04, 1.25)

    # 非线性热辐射颜色梯度（模拟黑体辐射 + SDO HMI/AIA 色调层次）
    t = np.clip(intensity, 0.0, 1.0)
    t_hot = np.clip((intensity - 0.45) / 0.80, 0.0, 1.0)

    # R 通道：暗沟即保持高赤热感，亮部趋近饱和炽白
    r = 92.0 + 163.0 * np.power(t, 0.58)
    # G 通道：从深琥珀橙迅速攀升至白金暖黄
    g = 24.0 + 178.0 * np.power(t, 1.15) + 52.0 * np.power(t_hot, 1.4)
    # B 通道：暗部极低（呈现深邃火红橙），米粒高光与光斑出现炽白蓝成分
    b = 4.0 + 78.0 * np.power(t, 2.35) + 128.0 * np.power(t_hot, 1.85)

    # 半影纤丝微偏冷棕赤、本影保留微弱暗赤余烬而非死黑
    r = r * (1.0 - 0.16 * penumbra_mask) * (1.0 - 0.58 * umbra_mask)
    g = g * (1.0 - 0.34 * penumbra_mask) * (1.0 - 0.78 * umbra_mask)
    b = b * (1.0 - 0.50 * penumbra_mask) * (1.0 - 0.88 * umbra_mask)

    rgb = np.stack([r, g, b], axis=-1)
    rgb = np.clip(rgb, 0.0, 255.0).astype(np.uint8)
    return Image.fromarray(rgb, mode="RGB")


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)
    img = build_sun_photosphere()

    # 精确控制体积在 80–220 KB 之间（优先靠近 150 KB 高清晰档）
    chosen_q = 75
    for q in range(88, 35, -3):
        img.save(OUT_PATH, format="WEBP", quality=q, method=6)
        size_kb = OUT_PATH.stat().st_size / 1024.0
        chosen_q = q
        if 80.0 <= size_kb <= 215.0:
            break

    final_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"已生成 {OUT_PATH} ({img.width}x{img.height}, quality={chosen_q}, {final_kb:.1f} KB)")


if __name__ == "__main__":
    main()

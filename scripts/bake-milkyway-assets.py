#!/usr/bin/env python3
"""
烘焙哈勃 / ESO / Gaia UGC 12158 级四旋臂棒旋银河系高动态星盘贴图 -> public/cosmic/milky_way_disk.webp (1024x1024 RGBA WebP)。

核心升级：
1. 周期性对数螺旋随动坐标系（Log-Spiral Sheared Periodic FBM / Ridged FBM），360度无缝生成无数沿旋臂切向拉丝分叉的星流羽翼与暗尘埃丝缕
2. SBbc 倾斜花生状中央恒星棒（Bar）与暖金象牙白核球（Bulge）
3. 锐利深邃的暗棕黑星际尘埃吸收带（Dark Dust Lanes + 边缘红化效应），在臂内凹侧与棒前缘雕琢强烈明暗层次
4. 璀璨蓝白 OB 星协亮脊 + 清晰分明的红宝石色 H-alpha 电离氢造星云团
5. 臂间空隙通透、外缘平滑指数衰减至 Alpha = 0（零圆形边界）
"""

from pathlib import Path
import math
import numpy as np
from PIL import Image

SIZE = 1024
R_WORLD_MAX = 36.0
OUT_PATH = Path(__file__).resolve().parent.parent / "public" / "cosmic" / "milky_way_disk.webp"


def periodic_value_noise_2d(
    u: np.ndarray,
    v: np.ndarray,
    res_u: int,
    res_v: int,
    rng: np.random.Generator,
    periodic_u: bool = False,
    periodic_v: bool = True,
) -> np.ndarray:
    """支持任意浮点坐标矩阵 (u, v in [0, 1)) 的双五次平滑周期噪声"""
    grid = rng.random((res_v + 1, res_u + 1), dtype=np.float32)
    if periodic_u:
        grid[:, -1] = grid[:, 0]
    if periodic_v:
        grid[-1, :] = grid[0, :]

    fu_coord = np.mod(u, 1.0) * res_u
    fv_coord = np.mod(v, 1.0) * res_v

    iu = np.floor(fu_coord).astype(np.int32) % res_u
    iv = np.floor(fv_coord).astype(np.int32) % res_v
    fu = fu_coord - np.floor(fu_coord)
    fv = fv_coord - np.floor(fv_coord)

    su = fu * fu * fu * (fu * (fu * 6.0 - 15.0) + 10.0)
    sv = fv * fv * fv * (fv * (fv * 6.0 - 15.0) + 10.0)

    iu1 = (iu + 1) % res_u if periodic_u else np.minimum(iu + 1, res_u)
    iv1 = (iv + 1) % res_v if periodic_v else np.minimum(iv + 1, res_v)

    n00 = grid[iv, iu]
    n10 = grid[iv, iu1]
    n01 = grid[iv1, iu]
    n11 = grid[iv1, iu1]

    nx0 = n00 * (1.0 - su) + n10 * su
    nx1 = n01 * (1.0 - su) + n11 * su
    return nx0 * (1.0 - sv) + nx1 * sv


def coord_fbm(
    u: np.ndarray,
    v: np.ndarray,
    base_u: int,
    base_v: int,
    octaves: int,
    seed: int,
    periodic_u: bool = False,
    periodic_v: bool = True,
) -> np.ndarray:
    rng = np.random.default_rng(seed)
    acc = np.zeros_like(u, dtype=np.float32)
    amp = 0.5
    norm = 0.0
    ru, rv = base_u, base_v
    for _ in range(octaves):
        acc += amp * periodic_value_noise_2d(u, v, ru, rv, rng, periodic_u, periodic_v)
        norm += amp
        amp *= 0.5
        ru = min(ru * 2, 512)
        rv = min(rv * 2, 512)
    return acc / max(norm, 1e-6)


def coord_ridged_fbm(
    u: np.ndarray,
    v: np.ndarray,
    base_u: int,
    base_v: int,
    octaves: int,
    seed: int,
    periodic_u: bool = False,
    periodic_v: bool = True,
) -> np.ndarray:
    """沿自定义流线坐标系生成锐利分叉暗尘埃纤维脊"""
    rng = np.random.default_rng(seed)
    acc = np.zeros_like(u, dtype=np.float32)
    amp = 0.55
    weight = np.ones_like(u, dtype=np.float32)
    norm = 0.0
    ru, rv = base_u, base_v
    for _ in range(octaves):
        n = periodic_value_noise_2d(u, v, ru, rv, rng, periodic_u, periodic_v) * 2.0 - 1.0
        ridge = 1.0 - np.abs(n)
        ridge = ridge * ridge * weight
        weight = np.clip(ridge * 1.9, 0.12, 1.0)
        acc += ridge * amp
        norm += amp
        amp *= 0.5
        ru = min(ru * 2, 512)
        rv = min(rv * 2, 512)
    return np.clip(acc / max(norm, 1e-6), 0.0, 1.0)


def smoothstep(edge0: float, edge1: float, x: np.ndarray) -> np.ndarray:
    t = np.clip((x - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def wrap_angle_pi(a: np.ndarray) -> np.ndarray:
    return (a + math.pi) % (2.0 * math.pi) - math.pi


def main() -> None:
    OUT_PATH.parent.mkdir(parents=True, exist_ok=True)

    lin = (np.arange(SIZE, dtype=np.float32) + 0.5) / SIZE * 2.0 - 1.0
    nx, nz = np.meshgrid(lin, lin)
    xw = nx * R_WORLD_MAX
    zw = nz * R_WORLD_MAX
    r_w = np.sqrt(xw * xw + zw * zw)
    r_norm = r_w / R_WORLD_MAX
    theta = np.arctan2(zw, xw)  # [-pi, pi]

    # 笛卡尔坐标 (0..1)
    cx = (nx + 1.0) * 0.5
    cz = (nz + 1.0) * 0.5

    # 对数螺旋随动坐标 (u_rad: 径向对数尺度, v_phi: 随螺旋共转的周期相位 [0, 1))
    wind = 2.45 * np.log1p(r_w * 0.36)
    u_rad = np.clip(np.log1p(r_w * 0.42) / np.log1p(R_WORLD_MAX * 0.42), 0.0, 0.999)
    # 注意：v_phi 在角度差 2*pi 处无缝周期衔接！
    v_phi = np.mod((theta - wind) / (2.0 * math.pi), 1.0)

    # 在对数螺旋坐标中生成高剪切拉丝噪声（径向频率低、周向频率高 -> 顺旋臂切向无限拉丝分叉！）
    shear_fbm_coarse = coord_fbm(u_rad, v_phi, base_u=5, base_v=14, octaves=4, seed=101, periodic_u=False, periodic_v=True)
    shear_fbm_fine = coord_fbm(u_rad, v_phi, base_u=14, base_v=40, octaves=4, seed=202, periodic_u=False, periodic_v=True)
    shear_ridge_dust = coord_ridged_fbm(u_rad, v_phi, base_u=10, base_v=28, octaves=5, seed=303, periodic_u=False, periodic_v=True)

    # 再叠一层中等剪切比（用于羽状支流 Spurs 跨出主旋臂）
    v_spur = np.mod((theta - wind * 0.72) / (2.0 * math.pi), 1.0)
    spur_fbm = coord_fbm(u_rad, v_spur, base_u=10, base_v=22, octaves=4, seed=404, periodic_u=False, periodic_v=True)

    # 局部精细笛卡尔团簇噪声（用来雕刻离散星协与 H-alpha 造星云团）
    cart_fbm_low = coord_fbm(cx, cz, base_u=8, base_v=8, octaves=4, seed=505, periodic_u=False, periodic_v=False)
    cart_fbm_hi = coord_fbm(cx, cz, base_u=38, base_v=38, octaves=4, seed=606, periodic_u=False, periodic_v=False)
    cart_sparkle = coord_fbm(cx, cz, base_u=96, base_v=96, octaves=3, seed=707, periodic_u=False, periodic_v=False)

    # 对螺旋相位角进行自然大尺度与局部扰动（破除数学对称僵硬感）
    theta_warped = (
        theta
        + (cart_fbm_low - 0.5) * 0.42 * smoothstep(2.5, 14.0, r_w)
        + (shear_fbm_coarse - 0.5) * 0.22
    )

    # 1. SBbc 中央花生状恒星棒 & 核球
    bar_angle = -0.38
    cb, sb = math.cos(bar_angle), math.sin(bar_angle)
    xb = xw * cb + zw * sb
    zb = -xw * sb + zw * cb
    bar_dist = np.power(
        np.power(np.abs(xb) / 6.8, 2.2) + np.power(np.abs(zb) / 2.45, 2.2),
        1.0 / 2.2,
    )
    bar_density = np.exp(-bar_dist * bar_dist * 1.55) * (0.85 + 0.30 * shear_fbm_fine)
    bulge_core = np.exp(-(r_w * r_w) / (2.8 * 2.8)) * 1.35 + np.exp(-r_w / 1.45) * 0.78

    # 2. 四条对数螺旋臂（2 主臂 + 2 次臂）
    arm_angles_base = [0.0, math.pi * 0.5, math.pi, math.pi * 1.5]
    arm_weights = [1.0, 0.68, 1.0, 0.68]

    spiral_spine = np.zeros_like(r_w)
    spiral_feather = np.zeros_like(r_w)
    dust_lane_mask = np.zeros_like(r_w)
    hii_arm_band = np.zeros_like(r_w)

    arm_radial_env = smoothstep(2.5, 7.2, r_w) * np.exp(-np.power(r_w / 25.0, 2.3))
    arm_sigma = 0.21 + 0.12 * smoothstep(5.0, 30.0, r_w)

    for base_a, w_arm in zip(arm_angles_base, arm_weights):
        arm_theta = base_a + wind
        dphi = wrap_angle_pi(theta_warped - arm_theta)

        # 主脊锐度更紧致，留下深邃暗背景反差
        ridge = np.exp(-0.5 * (dphi / (arm_sigma * 0.62)) ** 2)
        halo = np.exp(-0.5 * (dphi / (arm_sigma * 1.45)) ** 2)

        # 内凹侧（dphi < 0）聚集强烈暗尘埃吸收带
        inner_offset = dphi + arm_sigma * 0.48
        inner_dust = np.exp(-0.5 * (inner_offset / (arm_sigma * 0.44)) ** 2)
        dust_lane_mask = np.maximum(dust_lane_mask, inner_dust * (0.78 + 0.22 * w_arm))

        # 尘埃带边缘紧贴电离氢造星区
        hii_offset = dphi - arm_sigma * 0.05
        hii_band = np.exp(-0.5 * (hii_offset / (arm_sigma * 0.42)) ** 2)
        hii_arm_band = np.maximum(hii_arm_band, hii_band * w_arm)

        spiral_spine += ridge * w_arm
        spiral_feather += halo * w_arm

    # 3. 猎户座旋臂支流（Orion Spur），精确穿过太阳位置 (14.5, 8.6)
    orion_theta = math.pi * 0.5 + wind + 0.455
    dphi_orion = wrap_angle_pi(theta_warped - orion_theta)
    orion_env = smoothstep(9.0, 13.0, r_w) * (1.0 - smoothstep(19.5, 26.0, r_w))
    orion_ridge = np.exp(-0.5 * (dphi_orion / 0.14) ** 2) * orion_env * 0.88
    orion_dust = np.exp(-0.5 * ((dphi_orion + 0.10) / 0.10) ** 2) * orion_env * 0.72

    spiral_spine = (spiral_spine + orion_ridge) * arm_radial_env
    spiral_feather = (spiral_feather + orion_ridge * 0.75) * arm_radial_env
    hii_arm_band = np.maximum(hii_arm_band, orion_ridge * 0.85)
    dust_lane_mask = (
        np.maximum(dust_lane_mask, orion_dust)
        * smoothstep(1.8, 5.2, r_w)
        * (1.0 - smoothstep(23.5, 32.5, r_w))
    )

    # 恒星棒前缘直向暗尘埃流
    bar_dust_1 = (
        np.exp(-((zb - 0.55 - xb * 0.11) / 0.48) ** 2)
        * smoothstep(0.7, 2.1, xb)
        * (1.0 - smoothstep(4.8, 7.2, xb))
    )
    bar_dust_2 = (
        np.exp(-((zb + 0.55 - xb * 0.11) / 0.48) ** 2)
        * smoothstep(0.7, 2.1, -xb)
        * (1.0 - smoothstep(4.8, 7.2, -xb))
    )
    dust_lane_mask = np.clip(dust_lane_mask + (bar_dust_1 + bar_dust_2) * 0.82, 0.0, 1.0)

    # 4. 羽状星流丝缕（Spurs & Feathers）与低雾度臂间微光
    # 用沿对数螺旋拉伸的高频噪声切割旋臂，形成真实丝缕纹理
    filament_tex = np.power(np.clip(shear_fbm_fine * 0.65 + spur_fbm * 0.45, 0.0, 1.0), 1.35)
    sparkle_tex = np.power(np.clip((cart_sparkle - 0.44) * 2.4, 0.0, 1.0), 1.6)

    spiral_lobe = (spiral_spine * 1.15 + spiral_feather * 0.34) * (0.42 + 1.08 * filament_tex)
    # 臂间微光保持克制与通透，绝不铺成灰白浑浊底色
    diffuse_disk = (
        np.exp(-r_w / 10.5)
        * (0.09 + 0.12 * spur_fbm)
        * (1.0 - smoothstep(18.0, 32.0, r_w))
    )

    # 5. 暗尘埃纤维吸收（Ridged Multifractal 沿着剪切螺旋拉丝！）
    # 在主尘埃带之外，也允许细微丝缕在旋臂中穿插分叉，但主要集中于 dust_lane_mask
    dust_filaments = np.power(shear_ridge_dust, 1.35)
    # 增加一条锐利次级分支丝缕
    dust_veins = np.clip((dust_filaments - 0.25) * 1.55, 0.0, 1.0)
    dust_optical_depth = (
        dust_lane_mask * (0.42 + 2.25 * dust_veins)
        + spiral_feather * dust_veins * 0.55 * smoothstep(3.0, 8.0, r_w)
    )
    dust_transmittance = np.exp(-dust_optical_depth * 1.52)
    dust_reddening = np.clip((1.0 - dust_transmittance) * dust_transmittance * 3.8, 0.0, 1.0)

    # 6. 鲜明璀璨的 H-alpha 玫红造星结节与年轻 OB 蓝白星团
    hii_raw = np.clip((cart_fbm_hi * 0.55 + cart_sparkle * 0.45 - 0.52) * 3.6, 0.0, 1.0)
    hii_knots = (
        np.power(hii_raw, 1.65)
        * hii_arm_band
        * arm_radial_env
        * (0.55 + 0.85 * (1.0 - dust_transmittance * 0.4))
    )
    ob_raw = np.clip((cart_sparkle * 0.62 + shear_fbm_fine * 0.38 - 0.52) * 3.5, 0.0, 1.0)
    ob_clusters = np.power(ob_raw, 1.75) * (spiral_spine + orion_ridge * 0.6) * arm_radial_env * dust_transmittance

    # 7. 物理光谱色彩合成（高对比度深邃宇宙质感）
    col_core = np.array([1.00, 0.90, 0.70], dtype=np.float32)
    col_bar = np.array([0.96, 0.74, 0.44], dtype=np.float32)
    col_arm_white = np.array([0.90, 0.94, 1.00], dtype=np.float32)
    col_arm_blue = np.array([0.36, 0.62, 1.00], dtype=np.float32)
    col_disk_base = np.array([0.38, 0.48, 0.74], dtype=np.float32)
    col_halpha = np.array([1.00, 0.22, 0.46], dtype=np.float32)
    col_dust_warm = np.array([0.46, 0.20, 0.10], dtype=np.float32)

    rgb = np.zeros((SIZE, SIZE, 3), dtype=np.float32)

    bar_dust_mod = 0.38 + 0.62 * dust_transmittance
    core_term = bulge_core * (0.82 + 0.18 * bar_dust_mod)
    bar_term = bar_density * (0.52 + 0.48 * bar_dust_mod)
    for c in range(3):
        rgb[:, :, c] += core_term * col_core[c] * 1.25
        rgb[:, :, c] += bar_term * col_bar[c] * 0.88

    arm_blue_mix = np.clip(smoothstep(4.5, 21.0, r_w) * 0.84 + ob_clusters * 0.25, 0.0, 1.0)
    for c in range(3):
        arm_col = col_arm_white[c] * (1.0 - arm_blue_mix) + col_arm_blue[c] * arm_blue_mix
        starlight = (spiral_lobe + spiral_spine * sparkle_tex * 0.42) * arm_col * 1.05
        disk_light = starlight + diffuse_disk * col_disk_base[c] * 0.72
        ob_light = ob_clusters * (0.72 if c == 0 else (0.86 if c == 1 else 1.0)) * 1.65
        hii_light = hii_knots * col_halpha[c] * 2.25

        rgb[:, :, c] += (disk_light + ob_light) * dust_transmittance
        rgb[:, :, c] += hii_light * (0.45 + 0.55 * dust_transmittance)
        rgb[:, :, c] += dust_reddening * col_dust_warm[c] * (spiral_lobe + bar_density * 0.55) * 0.68

    # 8. 径向外缘平滑指数渐隐至 Alpha = 0
    edge_noise_r = r_norm + (cart_fbm_low - 0.5) * 0.11
    outer_fade = (1.0 - smoothstep(0.60, 0.94, edge_noise_r)) * np.exp(-np.power(r_norm / 0.74, 3.2))
    hard_safe = 1.0 - smoothstep(0.90, 0.98, r_norm)
    outer_fade = np.clip(outer_fade * hard_safe, 0.0, 1.0)

    # 9. Alpha 通道：
    # 亮脊与核心饱满，暗尘埃带保留深褐遮光实感，臂间空隙通透！
    luma = 0.299 * rgb[:, :, 0] + 0.587 * rgb[:, :, 1] + 0.114 * rgb[:, :, 2]
    dust_opacity = np.clip((1.0 - dust_transmittance) * (spiral_feather * 0.9 + bar_density * 0.75 + 0.06), 0.0, 0.85)
    star_alpha = np.power(np.clip(luma * 1.28, 0.0, 1.0), 0.82)
    alpha = np.clip(np.maximum(star_alpha, dust_opacity * 0.88) * outer_fade, 0.0, 0.98)

    # 10. Reinhard/Filmic 色调映射，保留核心温暖象牙金黄感（B 通道略压以防死白）
    rgb = rgb / (1.0 + rgb * 0.55)
    rgb = np.power(np.clip(rgb, 0.0, 1.0), 1.0 / 1.15)
    rgb *= outer_fade[:, :, None]

    rgba = np.zeros((SIZE, SIZE, 4), dtype=np.uint8)
    rgba[:, :, :3] = np.clip(rgb * 255.0 + 0.5, 0.0, 255.0).astype(np.uint8)
    rgba[:, :, 3] = np.clip(alpha * 255.0 + 0.5, 0.0, 255.0).astype(np.uint8)

    img = Image.fromarray(rgba, mode="RGBA")
    img.save(OUT_PATH, format="WEBP", quality=93, method=6)

    size_kb = OUT_PATH.stat().st_size / 1024.0
    print(f"Saved {OUT_PATH} ({SIZE}x{SIZE} RGBA WebP, {size_kb:.1f} KB)")
    print(
        f"Stats -> center RGBA={rgba[SIZE//2, SIZE//2].tolist()}, "
        f"corner max Alpha={int(rgba[0:16, 0:16, 3].max())}, "
        f"edge ring max Alpha={int(np.maximum(rgba[0, :, 3].max(), rgba[:, 0, 3].max()))}"
    )


if __name__ == "__main__":
    main()

"""波斯阿契美尼德双牛头柱廊接见大殿 Apadana（以斯帖记 1 / 尼希米记 1）：Blender 无界面生成 → public/models/persepolis-apadana.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/persepolis_apadana.py -- --out public/models/persepolis-apadana.glb
比例：1 场景单位 = 1 米。石灰石台基 36×30×3.2 m，双翼对称礼仪大石阶，24 根高耸槽纹双牛头石柱（高 11.5 m）承托香柏木横梁。
朝向：正面双礼仪阶梯与前廊朝 Blender -Y（glTF Y-up +Z）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

def parse_out_arg(default_rel: str) -> str:
    argv = sys.argv[sys.argv.index('--') + 1:] if '--' in sys.argv else []
    p = argparse.ArgumentParser()
    p.add_argument('--out', default=None)
    args, _ = p.parse_known_args(argv)
    if args.out:
        return os.path.abspath(args.out)
    return os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', default_rel))

def make_img(name: str, arr: np.ndarray, non_color: bool = False):
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    rgba = np.concatenate([np.clip(arr, 0.0, 1.0), np.ones((h, w, 1), dtype=np.float32)], axis=2).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img

def build_pbr_mat(name: str, albedo: np.ndarray, height: np.ndarray, rough: np.ndarray, metallic: float = 0.0):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    alb_img = make_img(f'{name}_alb', albedo, False)
    gy, gx = np.gradient(height)
    nrm = np.stack([-gx * 4.5, -gy * 4.5, np.ones_like(height)], axis=2)
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    nrm_img = make_img(f'{name}_nrm', nrm * 0.5 + 0.5, True)
    orm = np.stack([np.ones_like(rough), np.clip(rough, 0.04, 1.0), np.full_like(rough, metallic)], axis=2)
    orm_img = make_img(f'{name}_orm', orm, True)
    def tex(im):
        t = nt.nodes.new('ShaderNodeTexImage'); t.image = im; return t
    nt.links.new(tex(alb_img).outputs['Color'], bsdf.inputs['Base Color'])
    sep = nt.nodes.new('ShaderNodeSeparateColor')
    nt.links.new(tex(orm_img).outputs['Color'], sep.inputs['Color'])
    nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
    nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
    nm = nt.nodes.new('ShaderNodeNormalMap')
    nt.links.new(tex(nrm_img).outputs['Color'], nm.inputs['Color'])
    nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
    return mat

def gen_persepolis_stone_mat(name: str, dark: bool = False):
    S = 512
    rng = np.random.default_rng(611 if not dark else 612)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.04, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.02, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.74, 0.69, 0.61]) if not dark else np.array([0.46, 0.45, 0.43])
    col = base[None, None, :] * (0.88 + 0.14 * noise[..., None]) * (1 - 0.25 * seam[..., None])
    r = np.full((S, S), 0.72 if not dark else 0.66) + 0.08 * noise
    return build_pbr_mat(name, col, (1 - seam) * 0.78 + 0.16 * noise, r, 0.0)

def gen_cedar_beam_mat(name: str):
    S = 256
    rng = np.random.default_rng(613)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 20) * 2.5)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.45, 0.26, 0.14])[None, None, :] * (0.85 + 0.18 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.70), 0.0)

def gen_gold_frieze_mat(name: str):
    S = 256
    rng = np.random.default_rng(614)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.92, 0.74, 0.24])[None, None, :] * (0.90 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.22), 0.92)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.14):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if az >= ax and az >= ay:
                loop[uv_layer].uv = (co.x * uv_scale, co.y * uv_scale)
            elif ax >= ay:
                loop[uv_layer].uv = (co.y * uv_scale, co.z * uv_scale)
            else:
                loop[uv_layer].uv = (co.x * uv_scale, co.z * uv_scale)

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.14):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    if smooth:
        me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def add_box(bm, cx, cy, cz, sx, sy, sz, rx=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_cyl(bm, cx, cy, cz, r1, r2, h, segs=18):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=Matrix.Translation((cx, cy, cz)))

def add_bull_column(bm: bmesh.types.BMesh, cx: float, cy: float, z0: float, total_h: float):
    """阿契美尼德钟形莲座 + 槽纹高柱 + 双对跪公牛柱头（斯 1:6）"""
    # 1. 方座 + 倒扣莲花钟形柱础
    add_box(bm, cx, cy, z0 + 0.25, 1.55, 1.55, 0.50)
    add_cyl(bm, cx, cy, z0 + 0.85, 0.72, 0.44, 0.70, 20)
    add_cyl(bm, cx, cy, z0 + 1.28, 0.52, 0.46, 0.18, 20)
    # 2. 细长高耸石柱身
    shaft_h = total_h - 3.30
    add_cyl(bm, cx, cy, z0 + 1.37 + shaft_h / 2, 0.46, 0.39, shaft_h, 20)
    # 3. 双卷涡花萼柱颈（volute collar）
    neck_z = z0 + 1.37 + shaft_h
    add_cyl(bm, cx, cy, neck_z + 0.30, 0.38, 0.54, 0.60, 18)
    add_box(bm, cx, cy, neck_z + 0.88, 0.82, 0.94, 0.65)
    # 4. 标志性双跪公牛柱头（前后背对伏卧双牛，中间凹槽承托屋梁）
    cap_z = neck_z + 1.48
    add_box(bm, cx, cy, cap_z - 0.10, 0.74, 1.40, 0.48)  # 公共牛背鞍座
    for sy in (-1, 1):
        # 牛胸、双折跪前腿、牛头与弯角
        add_box(bm, cx, cy + sy * 0.76, cap_z + 0.08, 0.62, 0.52, 0.58)
        add_box(bm, cx, cy + sy * 1.12, cap_z + 0.24, 0.44, 0.44, 0.38, rx=sy * 0.22)
        for sx in (-0.20, 0.20):
            add_box(bm, cx + sx, cy + sy * 0.95, cap_z - 0.24, 0.14, 0.36, 0.20)
            m_horn = Matrix.Translation((cx + sx * 1.35, cy + sy * 1.22, cap_z + 0.46)) @ Matrix.Rotation(sy * -0.4, 4, 'X')
            bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.055, radius2=0.015, depth=0.34, matrix=m_horn)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_plinth = gen_persepolis_stone_mat('PersepolisTerraceLimestone', dark=True)
    m_col = gen_persepolis_stone_mat('ApadanaColumnsStone', dark=False)
    m_cedar = gen_cedar_beam_mat('RoyalCedarBeams')
    m_gold = gen_gold_frieze_mat('RoyalWingedSunGold')

    BASE_Z = 3.2

    # 1. 高台石砌台基（36×30×3.2 m）与正面双翼对称礼仪大台阶
    bm_plinth = bmesh.new()
    add_box(bm_plinth, 0, 1.5, BASE_Z / 2, 36.0, 29.0, BASE_Z)
    # 正面（-Y）中央凸出迎宾检阅台（刻画万邦献礼石雕壁基）
    add_box(bm_plinth, 0, -14.2, BASE_Z / 2, 13.0, 3.0, BASE_Z)
    # 左右对称展开双石阶（从外侧向中央汇聚登上台基）
    for side in (-1, 1):
        steps = 14
        for s in range(steps):
            f = s / steps
            sx = side * (16.5 - f * 10.0)
            sh = BASE_Z * (f + 1 / steps)
            add_box(bm_plinth, sx, -14.2, sh / 2, 0.85, 2.8, sh)
            add_box(bm_plinth, sx, -15.75, sh + 0.32, 0.85, 0.35, 0.64)
        # 台阶扶墙小锯齿垛口
        for k in range(6):
            kx = side * (15.5 - k * 1.6)
            kz = BASE_Z * (k / 6) + 0.95
            add_box(bm_plinth, kx, -15.75, kz, 0.45, 0.35, 0.45)
    # 东/西侧次阶梯
    for sx in (-1, 1):
        for s in range(10):
            f = s / 10
            sh = BASE_Z * (f + 0.1)
            add_box(bm_plinth, sx * (19.6 - f * 2.2), 1.5, sh / 2, 0.45, 6.0, sh)
    finalize_mesh('apadana_terrace_stairs', bm_plinth, m_plinth, uv_scale=0.14)

    # 2. 二十四根高耸双牛头石柱（前廊 2×6 = 12 根 + 主殿大厅 3×4 = 12 根）与殿门框壁
    bm_cols = bmesh.new()
    col_h = 11.4
    # 前廊柱列（y = -10.5, -6.5; 6 列）
    for py in (-10.5, -6.5):
        for i in range(6):
            px = -11.5 + i * 4.6
            add_bull_column(bm_cols, px, py, BASE_Z, col_h)
    # 主殿内柱列（y = -0.5, +4.5, +9.5; 4 列）
    for py in (-0.5, 4.5, 9.5):
        for i in range(4):
            px = -7.5 + i * 5.0
            add_bull_column(bm_cols, px, py, BASE_Z, col_h)
    # 殿左右侧残垣门框与后墙柱龛（呈现遗址兼复原柱廊意象）
    for sx in (-1, 1):
        add_box(bm_cols, sx * 14.5, 4.5, BASE_Z + 5.2, 2.2, 18.0, 10.4)
        # 埃及式凹面飞檐门框
        add_box(bm_cols, sx * 14.5, -3.5, BASE_Z + 10.6, 2.6, 4.2, 0.85)
    # 后壁礼仪王座大门框
    for sx in (-1, 1):
        add_box(bm_cols, sx * 6.5, 13.8, BASE_Z + 5.4, 9.2, 2.0, 10.8)
    add_box(bm_cols, 0, 13.8, BASE_Z + 9.2, 5.2, 2.2, 3.2)
    finalize_mesh('apadana_bull_columns', bm_cols, m_col, smooth=True, uv_scale=0.18)

    # 3. 香柏木屋架大梁（精准卡在双牛头凹槽中，局部复原前廊与主梁以便透视柱头）
    bm_beams = bmesh.new()
    beam_z = BASE_Z + col_h - 0.15
    for i in range(6):
        px = -11.5 + i * 4.6
        add_box(bm_beams, px, -8.5, beam_z, 0.56, 7.6, 0.72)
    for py in (-10.5, -6.5):
        add_box(bm_beams, 0, py, beam_z + 0.62, 26.2, 0.62, 0.56)
    # 主殿后段局部屋盖横梁
    for i in range(4):
        px = -7.5 + i * 5.0
        add_box(bm_beams, px, 4.5, beam_z, 0.60, 14.5, 0.72)
    for py in (-0.5, 4.5, 9.5):
        add_box(bm_beams, 0, py, beam_z + 0.62, 19.0, 0.62, 0.56)
    finalize_mesh('apadana_cedar_beams', bm_beams, m_cedar, uv_scale=0.28)

    # 4. 殿门与前廊金色翼日盘/波斯皇室徽记饰带
    bm_gold = bmesh.new()
    # 后门楣翼日盘徽记
    add_cyl(bm_gold, 0, 12.6, BASE_Z + 8.6, 0.52, 0.52, 0.25, 18)
    add_box(bm_gold, 0, 12.6, BASE_Z + 8.6, 3.6, 0.22, 0.48)
    # 前廊檐口金色玫瑰花饰带
    add_box(bm_gold, 0, -10.85, beam_z + 1.05, 26.4, 0.24, 0.34)
    finalize_mesh('apadana_gold_frieze', bm_gold, m_gold, smooth=True, uv_scale=0.6)

def main():
    out = parse_out_arg('public/models/persepolis-apadana.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('PERSEPOLIS_APADANA_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

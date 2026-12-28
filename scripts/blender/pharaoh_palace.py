"""新王国埃及纸莎草列柱王宫庭院与双座雕像（出埃及记 5）：Blender 无界面生成 → public/models/pharaoh-palace.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/pharaoh_palace.py -- --out public/models/pharaoh-palace.glb
比例：1 场景单位 = 1 米。砂岩礼仪平台 26×34 m，梯形双塔门高 10.2 m，双粉红花岗岩方尖碑高 10.8 m，十二根纸莎草列柱庭院与法老双座雕像正殿。
朝向：正面双塔门与方尖碑朝 Blender -Y（glTF Y-up +Z）。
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

def gen_sandstone_mat(name: str):
    S = 512
    rng = np.random.default_rng(631)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.05, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.025, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.86, 0.76, 0.57])[None, None, :] * (0.88 + 0.14 * noise[..., None]) * (1 - 0.25 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.78 + 0.15 * noise, np.full((S, S), 0.80), 0.0)

def gen_granite_mat(name: str):
    S = 256
    rng = np.random.default_rng(632)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    speck = rng.random((S, S))
    col = np.array([0.62, 0.44, 0.39])[None, None, :] * (0.82 + 0.22 * noise[..., None] - 0.15 * (speck > 0.75)[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.46), 0.0)

def gen_polychrome_gold_mat(name: str):
    S = 256
    rng = np.random.default_rng(633)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.93, 0.74, 0.22])[None, None, :] * (0.90 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.22 * noise, np.full((S, S), 0.20), 0.94)

def gen_banner_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    col = np.array([0.64, 0.16, 0.14])[None, None, :] * (0.90 + 0.10 * np.sin(u * 24)[..., None])
    return build_pbr_mat(name, col, np.full((S, S), 0.2), np.full((S, S), 0.78), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.15):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.15):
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

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_battered_block(bm, cx, cy, z0, h, wx0, wy0, wx1, wy1):
    hx0, hy0 = wx0 / 2, wy0 / 2
    hx1, hy1 = wx1 / 2, wy1 / 2
    v0 = [bm.verts.new((cx - hx0, cy - hy0, z0)), bm.verts.new((cx + hx0, cy - hy0, z0)),
          bm.verts.new((cx + hx0, cy + hy0, z0)), bm.verts.new((cx - hx0, cy + hy0, z0))]
    v1 = [bm.verts.new((cx - hx1, cy - hy1, z0 + h)), bm.verts.new((cx + hx1, cy - hy1, z0 + h)),
          bm.verts.new((cx + hx1, cy + hy1, z0 + h)), bm.verts.new((cx - hx1, cy + hy1, z0 + h))]
    bm.faces.new(list(reversed(v0)))
    bm.faces.new(v1)
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))

def add_papyrus_column(bm, cx, cy, z0, h):
    # 圆盘基础 + 收束纸莎草茎身 + 盛开钟形伞状柱头 + 方柱顶垫石
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.82, radius2=0.72, depth=0.35,
        matrix=Matrix.Translation((cx, cy, z0 + 0.175)))
    shaft_h = h - 1.75
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.62, radius2=0.46, depth=shaft_h,
        matrix=Matrix.Translation((cx, cy, z0 + 0.35 + shaft_h / 2)))
    # 倒钟形纸莎草柱头
    cap_z = z0 + 0.35 + shaft_h
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=18, radius1=0.44, radius2=0.98, depth=1.05,
        matrix=Matrix.Translation((cx, cy, cap_z + 0.525)))
    add_box(bm, cx, cy, cap_z + 1.22, 1.12, 1.12, 0.34)

def add_seated_pharaoh(bm, cx, cy, z0):
    """新王国法老坐像（端坐块状宝座，双手扶膝，Nemes 头巾与王权胡须）"""
    # 宝座方台与高靠背
    add_box(bm, cx, cy + 0.25, z0 + 1.15, 1.55, 1.65, 2.30)
    add_box(bm, cx, cy + 0.92, z0 + 2.75, 1.35, 0.42, 1.85)
    # 腿膝与足台
    add_box(bm, cx, cy - 0.58, z0 + 0.32, 1.38, 1.15, 0.64)
    add_box(bm, cx, cy - 0.52, z0 + 1.30, 1.18, 0.95, 1.35)
    # 躯干与端正双臂
    add_box(bm, cx, cy + 0.08, z0 + 2.75, 1.26, 0.78, 1.48)
    for sx in (-0.54, 0.54):
        add_box(bm, cx + sx, cy - 0.26, z0 + 2.25, 0.30, 0.74, 0.92)
    # 头颅、Nemes 头巾翼与上冠
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.45,
        matrix=Matrix.Translation((cx, cy - 0.05, z0 + 3.92)))
    for sx in (-1, 1):
        add_box(bm, cx + sx * 0.42, cy + 0.02, z0 + 3.74, 0.26, 0.54, 0.88)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=12, radius1=0.22, radius2=0.14, depth=0.62,
        matrix=Matrix.Translation((cx, cy - 0.05, z0 + 4.55)))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_sand = gen_sandstone_mat('EgyptianSandstone')
    m_granite = gen_granite_mat('AswanPinkGranite')
    m_gold = gen_polychrome_gold_mat('EgyptianElectrumGold')
    m_banner = gen_banner_mat('RoyalPylonBanner')

    BASE_Z = 0.90

    # 1. 砂岩王宫建筑群：台基、双塔门、开敞柱廊庭院与接见大殿
    bm_stone = bmesh.new()
    add_box(bm_stone, 0, 0, BASE_Z / 2, 26.0, 34.0, BASE_Z)

    # 双梯形塔门（Pylon，y = -11.5 m，高 10.2 m）
    for sx in (-1, 1):
        add_battered_block(bm_stone, sx * 6.4, -11.5, BASE_Z, 10.2, 9.4, 3.6, 8.0, 2.7)
        # 埃及凹面飞檐挑头
        add_box(bm_stone, sx * 6.4, -11.5, BASE_Z + 10.4, 8.5, 3.1, 0.48)
    # 中央高耸门楣与通道翼墙
    add_box(bm_stone, 0, -11.5, BASE_Z + 6.9, 4.2, 2.8, 2.0)

    # 左右围合庭院墙与 10 根纸莎草列柱廊（y = -6.5..+3.5）
    for sx in (-1, 1):
        add_box(bm_stone, sx * 10.6, -1.5, BASE_Z + 3.4, 1.4, 16.5, 6.8)
        for j in range(5):
            py = -6.5 + j * 2.5
            add_papyrus_column(bm_stone, sx * 7.6, py, BASE_Z, 6.2)
        # 列柱顶檐梁与侧廊顶板
        add_box(bm_stone, sx * 9.0, -1.5, BASE_Z + 6.55, 3.8, 13.5, 0.70)

    # 后方抬高王座接见大殿台基与多柱前廊（y = +5.5..+14.5）
    DAIS_Z = BASE_Z + 0.80
    add_box(bm_stone, 0, 10.0, BASE_Z + 0.40, 22.0, 10.5, 0.80)
    # 登殿三阶宽石梯
    for s in range(3):
        add_box(bm_stone, 0, 4.4 - s * 0.45, BASE_Z + 0.80 - s * 0.25, 7.6, 0.55, 0.80 - s * 0.50)
    # 殿前 4 根高大纸莎草正柱
    for px in (-6.6, -2.4, 2.4, 6.6):
        add_papyrus_column(bm_stone, px, 6.4, DAIS_Z, 7.2)
    # 大殿主厅与檐口飞檐
    add_box(bm_stone, 0, 11.4, DAIS_Z + 3.8, 20.6, 6.8, 7.6)
    add_box(bm_stone, 0, 8.8, DAIS_Z + 7.55, 21.4, 11.2, 0.78)
    finalize_mesh('palace_sandstone_architecture', bm_stone, m_sand, smooth=True, uv_scale=0.14)

    # 2. 阿斯旺粉红花岗岩双座法老巨像 + 塔门前一对高耸方尖碑
    bm_granite = bmesh.new()
    # 塔门前一对红花岗岩方尖碑
    for sx in (-1, 1):
        ox = sx * 3.6
        oy = -14.8
        add_box(bm_granite, ox, oy, BASE_Z + 0.65, 1.8, 1.8, 1.30)
        add_battered_block(bm_granite, ox, oy, BASE_Z + 1.30, 8.4, 1.15, 1.15, 0.68, 0.68)
    # 正殿入口两侧法老坐像（出 5 摩西亚伦进见法老王宫庭院）
    for sx in (-1, 1):
        add_seated_pharaoh(bm_granite, sx * 3.8, 4.2, DAIS_Z)
    finalize_mesh('palace_granite_colossi_obelisks', bm_granite, m_granite, smooth=True, uv_scale=0.22)

    # 3. 方尖碑顶镀金金字塔尖（pyramidion）+ 门楣翼日盘浮雕
    bm_gold = bmesh.new()
    for sx in (-1, 1):
        ox = sx * 3.6
        oy = -14.8
        z_tip = BASE_Z + 9.70
        hb = 0.34
        v0 = [bm_gold.verts.new((ox - hb, oy - hb, z_tip)), bm_gold.verts.new((ox + hb, oy - hb, z_tip)),
              bm_gold.verts.new((ox + hb, oy + hb, z_tip)), bm_gold.verts.new((ox - hb, oy + hb, z_tip))]
        vt = bm_gold.verts.new((ox, oy, z_tip + 1.05))
        bm_gold.faces.new(list(reversed(v0)))
        for i in range(4):
            bm_gold.faces.new((v0[i], v0[(i + 1) % 4], vt))
    # 塔门与大殿翼日盘
    for py, pz in ((-12.95, BASE_Z + 7.1), (3.15, DAIS_Z + 7.55)):
        bmesh.ops.create_cone(bm_gold, cap_ends=True, cap_tris=False, segments=16, radius1=0.45, radius2=0.45, depth=0.25,
            matrix=Matrix.Translation((0, py, pz)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
        add_box(bm_gold, 0, py, pz, 3.2, 0.20, 0.40)
    finalize_mesh('palace_electrum_gold', bm_gold, m_gold, smooth=True, uv_scale=0.5)

    # 4. 塔门前礼仪旗杆与王室旌旗（新王国塔门标准凹槽立柱）
    bm_banners = bmesh.new()
    for sx in (-1, 1):
        for off in (4.2, 7.8):
            fx = sx * off
            bmesh.ops.create_cone(bm_banners, cap_ends=True, cap_tris=False, segments=10, radius1=0.14, radius2=0.09, depth=12.2,
                matrix=Matrix.Translation((fx, -13.15, BASE_Z + 6.1)))
            add_box(bm_banners, fx, -13.65, BASE_Z + 10.6, 0.08, 0.90, 2.8)
    finalize_mesh('palace_pylon_banners', bm_banners, m_banner, smooth=True, uv_scale=0.6)

def main():
    out = parse_out_arg('public/models/pharaoh-palace.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('PHARAOH_PALACE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

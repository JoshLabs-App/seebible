"""希律第二圣殿外院与高台（约翰福音 2 / 约瑟夫斯《犹太古史》15.11 记载）：Blender 无界面生成 → public/models/herod-temple.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/herod_temple.py -- --out public/models/herod-temple.glb
比例：1:4 建筑沙盘比例（1 场景单位 = 4 米）。圣殿山大高台约 480×300 m → 120×75 单位；主殿立面 100×100 肘（~45m）→ 11.25 单位。
朝向：南向皇家柱廊与胡尔达双门朝 -Y（西墙在 -X，主殿门朝东 +X 或按沙盘标准朝南/东清晰展示）。本模型设圣殿山南北轴为 Y、东西轴为 X（东面 +X，西墙 -X，皇家柱廊南面 -Y），正东橄榄山视角朝向主殿正面。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

SCALE = 0.25  # 1 unit = 4 m
CUBIT_M = 0.45 * SCALE  # 缩尺后的 1 肘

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
    nrm = np.stack([-gx * 4.0, -gy * 4.0, np.ones_like(height)], axis=2)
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

def gen_herodian_stone_mat(name: str, brightness: float = 0.88):
    S = 512
    rng = np.random.default_rng(201 if brightness < 0.9 else 202)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 16, 8
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    # 希律凸面琢边石（drafted-margin bossed ashlar）
    margin = np.maximum(
        np.clip(1 - np.minimum(fv, 1 - fv) / 0.10, 0, 1),
        np.clip(1 - np.minimum(fu, 1 - fu) / 0.05, 0, 1)
    )
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([brightness, brightness * 0.94, brightness * 0.82])[None, None, :]
    col = col * (0.90 + 0.08 * (1 - margin[..., None]) - 0.06 * noise[..., None])
    h = 0.85 * (1 - margin) - 0.1 * noise
    r = np.clip(0.70 + 0.18 * margin + 0.08 * noise, 0, 1)
    return build_pbr_mat(name, col, h, r, 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(203)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rib = 0.5 + 0.5 * np.sin(u * 32 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.70, 0.34, 0.21])[None, None, :] * (0.85 + 0.16 * rib[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * rib - 0.1 * noise, np.full((S, S), 0.78), 0.0)

def gen_gold_mat(name: str):
    S = 256
    rng = np.random.default_rng(204)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.97, 0.80, 0.28])[None, None, :] * (0.92 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.15 * noise, np.full((S, S), 0.16), 0.96)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.08):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.08):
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

def add_cyl(bm, cx, cy, cz, r, h, segs=12):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h, matrix=Matrix.Translation((cx, cy, cz)))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_wall = gen_herodian_stone_mat('HerodianAshlar', 0.82)
    m_marble = gen_herodian_stone_mat('HerodianWhiteMarble', 0.96)
    m_roof = gen_terracotta_mat('StoaTerracotta')
    m_gold = gen_gold_mat('HerodTempleGold')

    # 1. 圣殿山大高台（南北 120 单位 × 东西 75 单位，高 8.0 单位 ≈ 32m 挡土巨墙）
    bm_plat = bmesh.new()
    PW, PL, PH = 75.0, 120.0, 8.0
    add_box(bm_plat, 0, 0, PH / 2, PW, PL, PH)
    # 西墙罗宾逊拱门拱座（南西角）与西南台阶
    add_box(bm_plat, -PW / 2 - 1.4, -PL / 2 + 6.0, PH * 0.55, 2.8, 3.6, 2.6)
    # 南面胡尔达双门与三门大台阶（约瑟夫斯记载朝南广阶）
    for gx in (-12.0, 12.0):
        for s in range(6):
            add_box(bm_plat, gx, -PL / 2 - 0.5 - s * 0.7, (6 - s) * 0.45, 11.0, 0.8, (6 - s) * 0.9)
    # 西北角安东尼亚堡垒高塔剪影（徒 21:31）
    add_box(bm_plat, -PW / 2 + 5.0, PL / 2 - 5.0, PH + 4.0, 10.0, 10.0, 8.0)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(bm_plat, -PW / 2 + 5.0 + sx * 4.2, PL / 2 - 5.0 + sy * 4.2, PH + 9.0, 2.0, 2.0, 2.5)
    finalize_mesh('herod_platform_walls', bm_plat, m_wall, uv_scale=0.06)

    # 2. 外院周边柱廊（所罗门廊在东 +X，皇家柱廊在南 -Y，北/西柱廊）
    bm_stoa, bm_roof = bmesh.new(), bmesh.new()
    # 东、北、西三面柱廊基座与立柱
    stoa_d, stoa_h = 4.2, 4.2
    # 东廊（所罗门廊，约 10:23，徒 3:11）
    add_box(bm_stoa, PW / 2 - 0.6, 0, PH + stoa_h / 2, 1.2, PL - 2.0, stoa_h)
    add_box(bm_stoa, PW / 2 - stoa_d / 2, 0, PH + stoa_h + 0.35, stoa_d, PL - 2.0, 0.7)
    add_box(bm_roof, PW / 2 - stoa_d / 2, 0, PH + stoa_h + 1.0, stoa_d + 0.4, PL - 1.6, 0.7)
    for i in range(28):
        cy = -PL / 2 + 6.0 + i * ((PL - 12.0) / 27)
        add_cyl(bm_stoa, PW / 2 - stoa_d + 0.5, cy, PH + stoa_h / 2, 0.28, stoa_h, 10)
    # 西廊 & 北廊
    add_box(bm_stoa, -PW / 2 + 0.6, 0, PH + stoa_h / 2, 1.2, PL - 2.0, stoa_h)
    add_box(bm_roof, -PW / 2 + stoa_d / 2, 0, PH + stoa_h + 1.0, stoa_d + 0.4, PL - 1.6, 0.7)
    add_box(bm_stoa, 0, PL / 2 - 0.6, PH + stoa_h / 2, PW - 2.0, 1.2, stoa_h)
    add_box(bm_roof, 0, PL / 2 - stoa_d / 2, PH + stoa_h + 1.0, PW - 1.6, stoa_d + 0.4, 0.7)
    for i in range(18):
        cx = -PW / 2 + 5.0 + i * ((PW - 10.0) / 17)
        add_cyl(bm_stoa, cx, PL / 2 - stoa_d + 0.5, PH + stoa_h / 2, 0.28, stoa_h, 10)

    # 南面皇家柱廊（Royal Stoa，三排柱大厅 + 高耸中殿）
    rs_d, rs_h = 10.5, 6.2
    rs_y = -PL / 2 + rs_d / 2
    add_box(bm_stoa, 0, -PL / 2 + 0.7, PH + rs_h / 2, PW - 2.0, 1.4, rs_h)
    for row_y in (-PL / 2 + 3.8, -PL / 2 + 6.8, -PL / 2 + 9.8):
        for i in range(20):
            cx = -PW / 2 + 3.5 + i * ((PW - 7.0) / 19)
            add_cyl(bm_stoa, cx, row_y, PH + rs_h / 2, 0.34, rs_h, 10)
    # 皇家柱廊人字坡陶瓦屋顶
    add_box(bm_roof, 0, rs_y, PH + rs_h + 0.6, PW - 1.4, rs_d + 0.6, 1.1)
    add_box(bm_roof, 0, rs_y, PH + rs_h + 1.5, PW - 1.8, rs_d * 0.48, 0.9)
    finalize_mesh('herod_outer_porticoes', bm_stoa, m_wall, smooth=True, uv_scale=0.10)
    finalize_mesh('herod_stoa_roofs', bm_roof, m_roof, uv_scale=0.14)

    # 3. 内院（女院 + 以色列院 + 祭司院 + 高大白色大理石主殿）
    bm_inner = bmesh.new()
    IX, IY = 4.0, 8.0
    IW, IL, IH = 34.0, 26.0, 2.2
    # 圣殿高阶基台与围墙（Soreg 外邦人止步矮墙）
    add_box(bm_inner, IX, IY, PH + 0.4, IW + 6.0, IL + 6.0, 0.8)
    # 围合内院四壁
    add_box(bm_inner, IX, IY + IL / 2, PH + 0.8 + IH / 2, IW, 1.0, IH)
    add_box(bm_inner, IX, IY - IL / 2, PH + 0.8 + IH / 2, IW, 1.0, IH)
    add_box(bm_inner, IX - IW / 2, IY, PH + 0.8 + IH / 2, 1.0, IL, IH)
    # 东门美门/尼迦诺门楼（徒 3:2）
    add_box(bm_inner, IX + IW / 2, IY - IL * 0.25, PH + 0.8 + IH / 2, 1.2, IL * 0.45, IH)
    add_box(bm_inner, IX + IW / 2, IY + IL * 0.25, PH + 0.8 + IH / 2, 1.2, IL * 0.45, IH)
    add_box(bm_inner, IX + IW / 2, IY, PH + 0.8 + IH + 0.9, 2.2, 5.2, 2.4)

    # 主殿 Sanctuary（面朝东 +X，100×100 肘双翼宽大门楼 + 圣所殿身，约 2:20）
    TX, TY = IX - 6.5, IY
    TZ = PH + 1.4
    facade_w, facade_d, facade_h = 3.2, 11.25, 11.25
    body_l, body_w, body_h = 11.5, 6.2, 10.6
    # 主殿立面双翼墙
    add_box(bm_inner, TX + body_l / 2, TY, TZ + facade_h / 2, facade_d, facade_w, facade_h)
    # 主殿核心长方体
    add_box(bm_inner, TX - 1.0, TY, TZ + body_h / 2, body_l, body_w, body_h)
    # 四壁阶梯级（12级进殿）
    for s in range(4):
        add_box(bm_inner, TX + body_l / 2 + 2.0 + s * 0.45, TY, PH + 0.8 + (4 - s) * 0.15, 0.5, 5.0, (4 - s) * 0.3)
    finalize_mesh('herod_inner_sanctuary', bm_inner, m_marble, uv_scale=0.14)

    # 4. 殿面金门、金葡萄与圣殿檐口金饰（约瑟夫斯《犹太战记》5.5.4）
    bm_gold = bmesh.new()
    fx = TX + body_l / 2 + facade_d / 2 + 0.08
    add_box(bm_gold, fx, TY, TZ + 3.6, 0.35, 3.2, 6.8)
    # 门楣上方金葡萄树雕刻带与檐顶金刺饰
    add_box(bm_gold, fx, TY, TZ + 8.0, 0.45, 5.6, 1.0)
    add_box(bm_gold, TX + body_l / 2, TY, TZ + facade_h + 0.25, facade_d + 0.2, facade_w + 0.2, 0.5)
    add_box(bm_gold, TX - 1.0, TY, TZ + body_h + 0.22, body_l + 0.2, body_w + 0.2, 0.44)
    finalize_mesh('herod_gold_facade', bm_gold, m_gold, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/herod-temple.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('HEROD_TEMPLE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

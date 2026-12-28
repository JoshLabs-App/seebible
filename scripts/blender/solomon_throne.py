"""所罗门象牙包金六阶十二狮宝座（列王纪上 10:18–20）：Blender 无界面生成 → public/models/solomon-throne.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/solomon_throne.py -- --out public/models/solomon-throne.glb
比例：1 场景单位 = 1 米。红斑岩礼仪地台 4.2×4.6 m，六层台阶逐级升至 1.44 m，象牙包金圆顶宝座总高 ~3.18 m；扶手旁 2 狮 + 六阶左右共 12 狮。
朝向：正面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_ivory_mat(name: str):
    S = 512
    rng = np.random.default_rng(701)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 36 * math.pi + np.sin(v * 10) * 1.2)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.96, 0.92, 0.82])[None, None, :] * (0.93 + 0.05 * grain[..., None] - 0.04 * noise[..., None])
    return build_pbr_mat(name, col, 0.14 * grain + 0.10 * noise, np.full((S, S), 0.28), 0.0)

def gen_gold_mat(name: str, warm: float = 1.0):
    S = 512
    rng = np.random.default_rng(702 if warm == 1.0 else 703)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 60 * math.pi) * np.cos(v * 60 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.97, 0.78 * warm, 0.23])[None, None, :] * (0.90 + 0.12 * hammer[..., None] + 0.05 * noise[..., None])
    return build_pbr_mat(name, col, 0.30 * hammer + 0.20 * noise, np.full((S, S), 0.17), 0.98)

def gen_porphyry_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(704)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 8, 4
    fv = (v * rows) % 1
    fu = (u * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.04, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.46, 0.18, 0.20])[None, None, :] * (0.86 + 0.18 * noise[..., None]) * (1 - 0.25 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.75 + 0.18 * noise, np.full((S, S), 0.55), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.8):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = True, uv_scale: float = 0.8):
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

def add_lion(bm: bmesh.types.BMesh, x: float, y: float, z: float, scale: float = 1.0):
    """雄健金狮（面向 -Y 凝视阶前）"""
    def p(lx, ly, lz, sx, sy, sz, rx=0.0):
        add_box(bm, x + lx * scale, y + ly * scale, z + lz * scale, sx * scale, sy * scale, sz * scale, rx=rx)
    # 蹲伏后躯与抬头胸躯
    p(0.0, 0.08, 0.16, 0.18, 0.32, 0.20)
    p(0.0, -0.06, 0.25, 0.21, 0.18, 0.22, rx=0.30)
    # 威严狮鬃与头颅
    p(0.0, -0.11, 0.38, 0.22, 0.18, 0.22)
    bmesh.ops.create_uvsphere(bm, u_segments=10, v_segments=8, radius=0.085 * scale,
        matrix=Matrix.Translation((x, y - 0.18 * scale, z + 0.39 * scale)))
    # 前伸双前爪与蹲坐后腿
    for sx in (-0.065, 0.065):
        p(sx, -0.17, 0.10, 0.055, 0.16, 0.20)
        p(sx, 0.14, 0.08, 0.06, 0.14, 0.16)
    # 卷起狮尾
    p(0.0, 0.26, 0.24, 0.035, 0.05, 0.16, rx=-0.35)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_ivory = gen_ivory_mat('SolomonIvory')
    m_gold = gen_gold_mat('SolomonPureGold', 1.0)
    m_gold_lions = gen_gold_mat('SolomonLionsGold', 0.94)
    m_porphyry = gen_porphyry_stone_mat('RoyalPorphyryDais')

    # 1. 六层礼仪石阶底座与两侧扶墙基台（王上 10:19）
    bm_dais = bmesh.new()
    add_box(bm_dais, 0, 0, 0.08, 4.2, 4.6, 0.16)
    STEP_H = 0.22
    STEP_D = 0.44
    # 6 级台阶（y 从 -1.85 向 +0.35 逐级攀升），两侧保留狮子阶梯栏台
    for s in range(6):
        sz_top = 0.16 + (s + 1) * STEP_H
        sy_front = -1.90 + s * STEP_D
        add_box(bm_dais, 0, sy_front + STEP_D / 2, sz_top / 2, 2.2, STEP_D + 0.04, sz_top)
        for sx in (-1, 1):
            add_box(bm_dais, sx * 1.32, sy_front + STEP_D / 2, sz_top / 2, 0.46, STEP_D + 0.04, sz_top)
    # 宝座顶部高台（y = +0.74..+2.05, z = 1.48）
    TOP_Z = 0.16 + 6 * STEP_H  # 1.48 m
    add_box(bm_dais, 0, 1.42, TOP_Z / 2, 3.10, 1.38, TOP_Z)
    finalize_mesh('throne_porphyry_steps', bm_dais, m_porphyry, smooth=False, uv_scale=0.6)

    # 2. 象牙主体宝座（王上 10:18“大象牙宝座”，含半圆形高靠背）
    bm_ivory = bmesh.new()
    ty = 1.42
    # 宝座底座箱与座面
    add_box(bm_ivory, 0, ty, TOP_Z + 0.26, 1.24, 0.88, 0.52)
    # 左右扶手象牙立板
    for sx in (-1, 1):
        add_box(bm_ivory, sx * 0.54, ty - 0.02, TOP_Z + 0.64, 0.14, 0.82, 0.36)
    # 高靠背立壁 + 顶部半圆形拱背（王上 10:19 “宝座后面是圆的”）
    add_box(bm_ivory, 0, ty + 0.36, TOP_Z + 0.96, 1.18, 0.14, 0.92)
    bmesh.ops.create_cone(
        bm_ivory, cap_ends=True, cap_tris=False, segments=24,
        radius1=0.59, radius2=0.59, depth=0.14,
        matrix=Matrix.Translation((0, ty + 0.36, TOP_Z + 1.42)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    )
    finalize_mesh('throne_ivory_core', bm_ivory, m_ivory, smooth=True, uv_scale=1.2)

    # 3. 精金包裹饰边、圆背金环冠与扶手金饰（王上 10:18）
    bm_gold = bmesh.new()
    # 宝座底座金边线脚与四角金柱
    add_box(bm_gold, 0, ty, TOP_Z + 0.04, 1.34, 0.96, 0.08)
    add_box(bm_gold, 0, ty, TOP_Z + 0.52, 1.32, 0.94, 0.06)
    for sx in (-1, 1):
        add_box(bm_gold, sx * 0.54, ty - 0.02, TOP_Z + 0.84, 0.18, 0.88, 0.06)
        add_box(bm_gold, sx * 0.62, ty + 0.36, TOP_Z + 0.96, 0.08, 0.20, 1.02)
    # 圆拱靠背的外圈精金护框与中央金日盘浮雕
    bmesh.ops.create_cone(
        bm_gold, cap_ends=True, cap_tris=False, segments=24,
        radius1=0.64, radius2=0.64, depth=0.09,
        matrix=Matrix.Translation((0, ty + 0.40, TOP_Z + 1.42)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    )
    bmesh.ops.create_uvsphere(
        bm_gold, u_segments=14, v_segments=10, radius=0.14,
        matrix=Matrix.Translation((0, ty + 0.26, TOP_Z + 1.38))
    )
    # 六阶正面金嵌条
    for s in range(6):
        sz_top = 0.16 + (s + 1) * STEP_H
        sy_front = -1.90 + s * STEP_D
        add_box(bm_gold, 0, sy_front, sz_top - 0.02, 2.22, 0.04, 0.04)
    finalize_mesh('throne_gold_cladding', bm_gold, m_gold, smooth=True, uv_scale=1.4)

    # 4. 扶手旁 2 只金狮 + 六级台阶两旁 12 只金狮（王上 10:19–20）
    bm_lions = bmesh.new()
    # 扶手旁二狮
    for sx in (-1, 1):
        add_lion(bm_lions, sx * 0.86, ty - 0.12, TOP_Z, scale=1.18)
    # 六阶左右共十二狮
    for s in range(6):
        sz_top = 0.16 + (s + 1) * STEP_H
        sy_mid = -1.90 + (s + 0.5) * STEP_D
        for sx in (-1, 1):
            add_lion(bm_lions, sx * 1.32, sy_mid, sz_top, scale=0.82)
    finalize_mesh('throne_fourteen_gold_lions', bm_lions, m_gold_lions, smooth=True, uv_scale=1.8)

def main():
    out = parse_out_arg('public/models/solomon-throne.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('SOLOMON_THRONE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

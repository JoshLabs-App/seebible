"""约柜与施恩座二基路伯（出埃及记 25:10–22）：Blender 无界面生成 → public/models/ark-covenant.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/ark_covenant.py -- --out public/models/ark-covenant.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。柜身 2.5×1.5×1.5 肘 = 1.125×0.675×0.675 m；含施恩座二基路伯总高约 1.18 m；杠长 2.35 m。
朝向：正面朝 Blender -Y（glTF Y-up +Z）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

CUBIT = 0.45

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

def gen_hammered_gold_mat(name: str, warm_shift: float = 1.0):
    S = 512
    rng = np.random.default_rng(301 if warm_shift == 1.0 else 302)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    # 锤击精金细微凹凸纹理（出 25:18 锤出来的）
    hammer = 0.5 + 0.25 * np.sin(u * 60 * math.pi + np.sin(v * 30)) * np.cos(v * 60 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.97, 0.78 * warm_shift, 0.24])[None, None, :] * (0.90 + 0.12 * hammer[..., None] + 0.06 * noise[..., None])
    h = 0.35 * hammer + 0.25 * noise
    r = np.clip(0.18 + 0.08 * (1 - hammer) + 0.04 * noise, 0.06, 0.45)
    return build_pbr_mat(name, col, h, r, 0.98)

def gen_acacia_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(303)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 18) * 3)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.42, 0.24, 0.12])[None, None, :] * (0.84 + 0.20 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.65), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 1.2):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 1.2):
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

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_y=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_y, 4, 'Y') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_torus(bm, cx, cy, cz, major_r, minor_r, maj_seg=20, min_seg=10):
    verts_grid = []
    for i in range(maj_seg):
        theta = 2 * math.pi * i / maj_seg
        ring = []
        for j in range(min_seg):
            phi = 2 * math.pi * j / min_seg
            r = major_r + minor_r * math.cos(phi)
            x = cx + minor_r * math.sin(phi)
            y = cy + r * math.cos(theta)
            z = cz + r * math.sin(theta)
            ring.append(bm.verts.new((x, y, z)))
        verts_grid.append(ring)
    for i in range(maj_seg):
        ni = (i + 1) % maj_seg
        for j in range(min_seg):
            nj = (j + 1) % min_seg
            bm.faces.new((verts_grid[i][j], verts_grid[ni][j], verts_grid[ni][nj], verts_grid[i][nj]))

def add_cherub(bm, side: int, base_z: float):
    # side = -1 (左端) 或 +1 (右端)，二基路伯面对面、低头俯视施恩座，翅膀高张遮掩（出 25:20）
    cx = side * 0.36
    # 跪立躯干与底座
    add_box(bm, cx, 0.0, base_z + 0.14, 0.13, 0.16, 0.28)
    # 微微前倾的头（面向中心 x=0）
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.058,
        matrix=Matrix.Translation((cx - side * 0.045, 0.0, base_z + 0.32)))
    # 祈祷手臂前伸
    for sy in (-0.06, 0.06):
        add_box(bm, cx - side * 0.07, sy, base_z + 0.21, 0.12, 0.032, 0.035, rot_y=side * 0.32)
    # 展开并向上拱起遮掩施恩座的羽翼（每侧双翼片弧线分段构造）
    for wy in (-0.09, 0.09):
        segs = 6
        for k in range(segs):
            t0 = k / segs
            t1 = (k + 1) / segs
            tm = (t0 + t1) / 2
            # 从肩部向上并向中央拱起，翼尖悬停于中心两侧上方
            px = cx + side * (-0.02 - 0.30 * (tm ** 1.15))
            pz = base_z + 0.22 + 0.27 * math.sin(tm * math.pi * 0.68)
            ang = side * (0.95 - tm * 1.15)
            feather_len = 0.095
            feather_h = 0.16 * (1.0 - 0.35 * tm)
            add_box(bm, px, wy, pz, feather_len, 0.024, feather_h, rot_y=ang)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_gold = gen_hammered_gold_mat('PureBeatenGold', 1.0)
    m_gold_trim = gen_hammered_gold_mat('GoldTrimAccent', 0.94)
    m_acacia = gen_acacia_wood_mat('AcaciaCore')

    # 柜身精确圣经尺寸：2.5×1.5×1.5 肘 = 1.125×0.675×0.675 m
    L, W, H = 2.5 * CUBIT, 1.5 * CUBIT, 1.5 * CUBIT
    FOOT_H = 0.055

    # 1. 包金约柜本体、四脚、上下镶边与四围金牙边（出 25:11）
    bm_chest = bmesh.new()
    # 底座阶梯线脚
    add_box(bm_chest, 0, 0, FOOT_H + 0.03, L + 0.04, W + 0.04, 0.06)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(bm_chest, sx * (L / 2 - 0.05), sy * (W / 2 - 0.05), FOOT_H / 2, 0.09, 0.09, FOOT_H)
    # 主柜身
    body_cz = FOOT_H + H / 2
    add_box(bm_chest, 0, 0, body_cz, L, W, H)
    # 柜壁四面沉雕嵌板线脚
    for sy in (-1, 1):
        add_box(bm_chest, 0, sy * (W / 2 + 0.008), body_cz, L - 0.12, 0.018, H - 0.14)
    for sx in (-1, 1):
        add_box(bm_chest, sx * (L / 2 + 0.008), 0, body_cz, 0.018, W - 0.12, H - 0.14)
    # 四围金牙边（crown molding around top rim）
    rim_z = FOOT_H + H
    add_box(bm_chest, 0, 0, rim_z + 0.015, L + 0.05, W + 0.05, 0.045)
    # 四个角上的金环（出 25:12，位于四脚上方两侧）
    ring_z = FOOT_H + 0.14
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_torus(bm_chest, sx * (L / 2 - 0.08), sy * (W / 2 + 0.042), ring_z, 0.048, 0.013)
    finalize_mesh('ark_gold_chest', bm_chest, m_gold, smooth=True, uv_scale=1.4)

    # 2. 两根皂荚木包金扛杠（出 25:13-15，常穿在环内不抽出来）
    bm_poles = bmesh.new()
    pole_len = 2.35
    for sy in (-1, 1):
        py = sy * (W / 2 + 0.042)
        bmesh.ops.create_cone(
            bm_poles, cap_ends=True, cap_tris=False, segments=14,
            radius1=0.024, radius2=0.024, depth=pole_len,
            matrix=Matrix.Translation((0, py, ring_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        )
        # 两端露出内芯木头端帽
        for sx in (-1, 1):
            add_box(bm_poles, sx * (pole_len / 2 + 0.015), py, ring_z, 0.03, 0.052, 0.052)
    finalize_mesh('ark_carrying_poles', bm_poles, m_acacia, smooth=True, uv_scale=2.0)

    # 3. 施恩座（2.5×1.5 肘精金盖）与二基路伯（出 25:17-22）
    bm_mercy = bmesh.new()
    lid_z = rim_z + 0.052
    add_box(bm_mercy, 0, 0, lid_z, L + 0.02, W + 0.02, 0.036)
    add_cherub(bm_mercy, -1, lid_z + 0.018)
    add_cherub(bm_mercy, 1, lid_z + 0.018)
    finalize_mesh('ark_mercy_seat_cherubim', bm_mercy, m_gold_trim, smooth=True, uv_scale=1.6)

def main():
    out = parse_out_arg('public/models/ark-covenant.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('ARK_COVENANT_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

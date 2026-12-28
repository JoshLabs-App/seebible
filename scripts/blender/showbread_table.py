"""会幕包金陈设饼桌与十二无酵饼/金碟（出埃及记 25:23–30；利未记 24:5–6）：Blender 无界面生成 → public/models/showbread-table.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/showbread_table.py -- --out public/models/showbread-table.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。桌面 2×1 肘 = 0.90×0.45 m，高 1.5 肘 = 0.675 m，扛杠长 1.75 m。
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
    rng = np.random.default_rng(531 if warm_shift == 1.0 else 532)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 56 * math.pi + np.sin(v * 24)) * np.cos(v * 56 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.97, 0.78 * warm_shift, 0.23])[None, None, :] * (0.90 + 0.12 * hammer[..., None] + 0.05 * noise[..., None])
    r = np.clip(0.17 + 0.08 * (1 - hammer) + 0.04 * noise, 0.06, 0.42)
    return build_pbr_mat(name, col, 0.35 * hammer + 0.22 * noise, r, 0.98)

def gen_acacia_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(533)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 18) * 3)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.42, 0.24, 0.12])[None, None, :] * (0.84 + 0.20 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.65), 0.0)

def gen_bread_mat(name: str):
    S = 256
    rng = np.random.default_rng(534)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    crust = 0.5 + 0.5 * np.sin(u * 14) * np.cos(v * 14)
    col = np.array([0.79, 0.60, 0.34])[None, None, :] * (0.85 + 0.14 * crust[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * noise + 0.25 * crust, np.full((S, S), 0.84), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 1.6):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 1.6):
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

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_gold = gen_hammered_gold_mat('ShowbreadTableGold', 1.0)
    m_gold_vessels = gen_hammered_gold_mat('ShowbreadVesselsGold', 0.94)
    m_acacia = gen_acacia_wood_mat('AcaciaCore')
    m_bread = gen_bread_mat('UnleavenedShowbread')

    L, W, H = 2.0 * CUBIT, 1.0 * CUBIT, 1.5 * CUBIT  # 0.90m x 0.45m x 0.675m
    TOP_T = 0.040
    APRON_H = 0.075  # 一掌宽的横梁（出 25:25）

    # 1. 包金桌子本体、四围金牙边、横梁、四脚与四金环
    bm_table = bmesh.new()
    # 桌面与四围金牙边
    add_box(bm_table, 0, 0, H - TOP_T / 2, L, W, TOP_T)
    add_box(bm_table, 0, 0, H + 0.008, L + 0.032, W + 0.032, 0.022)
    # 一掌宽围腰横梁 + 下沿第二道金牙边
    apron_cz = H - TOP_T - APRON_H / 2
    add_box(bm_table, 0, 0, apron_cz, L - 0.04, W - 0.04, APRON_H)
    add_box(bm_table, 0, 0, apron_cz - APRON_H / 2 - 0.008, L - 0.01, W - 0.01, 0.018)
    # 四只桌脚（带上下线脚）
    leg_h = H - TOP_T - APRON_H
    for sx in (-1, 1):
        for sy in (-1, 1):
            lx = sx * (L / 2 - 0.055)
            ly = sy * (W / 2 - 0.055)
            add_box(bm_table, lx, ly, leg_h / 2, 0.056, 0.056, leg_h)
            add_box(bm_table, lx, ly, 0.022, 0.074, 0.074, 0.044)
    # 靠近横梁的四个金环（出 25:26-27）
    ring_z = apron_cz - 0.015
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_torus(bm_table, sx * (L / 2 - 0.055), sy * (W / 2 + 0.018), ring_z, 0.036, 0.009)
    finalize_mesh('showbread_table_gold', bm_table, m_gold, smooth=True, uv_scale=1.6)

    # 2. 两根皂荚木包金扛杠（出 25:28）
    bm_poles = bmesh.new()
    pole_len = 1.75
    for sy in (-1, 1):
        py = sy * (W / 2 + 0.018)
        bmesh.ops.create_cone(
            bm_poles, cap_ends=True, cap_tris=False, segments=14,
            radius1=0.018, radius2=0.018, depth=pole_len,
            matrix=Matrix.Translation((0, py, ring_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        )
        for sx in (-1, 1):
            add_box(bm_poles, sx * (pole_len / 2 + 0.012), py, ring_z, 0.024, 0.040, 0.040)
    finalize_mesh('showbread_table_poles', bm_poles, m_acacia, smooth=True, uv_scale=2.2)

    # 3. 十二个无酵陈设饼（分两排，每排六个叠放，利 24:5-6）
    bm_bread = bmesh.new()
    stack_xs = (-0.15, 0.15)
    for bx in stack_xs:
        for k in range(6):
            bz = H + 0.025 + k * 0.038
            bmesh.ops.create_cone(
                bm_bread, cap_ends=True, cap_tris=False, segments=22,
                radius1=0.105, radius2=0.095, depth=0.026,
                matrix=Matrix.Translation((bx, 0, bz))
            )
    finalize_mesh('showbread_loaves', bm_bread, m_bread, smooth=True, uv_scale=2.4)

    # 4. 精金饼架托盘、金碟、乳香金盂与奠祭的爵瓶（出 25:29）
    bm_vessels = bmesh.new()
    # 两叠饼底部与层间金托盘+两侧金柱架
    for bx in stack_xs:
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=22,
            radius1=0.122, radius2=0.128, depth=0.010,
            matrix=Matrix.Translation((bx, 0, H + 0.014))
        )
        for k in range(1, 6):
            bmesh.ops.create_cone(
                bm_vessels, cap_ends=True, cap_tris=False, segments=20,
                radius1=0.112, radius2=0.112, depth=0.006,
                matrix=Matrix.Translation((bx, 0, H + 0.019 + k * 0.038 - 0.010))
            )
        # 每叠饼两侧的金撑杆
        for sy in (-1, 1):
            add_box(bm_vessels, bx, sy * 0.122, H + 0.13, 0.014, 0.014, 0.24)
        # 饼叠顶上的精金乳香小盂（利 24:7）
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=16,
            radius1=0.026, radius2=0.044, depth=0.032,
            matrix=Matrix.Translation((bx, 0, H + 0.248))
        )
    # 桌左右两端金碟与爵/奠祭金瓶
    for sx in (-1, 1):
        vx = sx * 0.34
        # 金盘碟
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=18,
            radius1=0.048, radius2=0.068, depth=0.016,
            matrix=Matrix.Translation((vx, -0.09, H + 0.018))
        )
        # 奠祭细颈金瓶（爵与瓶）
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=16,
            radius1=0.032, radius2=0.044, depth=0.065,
            matrix=Matrix.Translation((vx, 0.09, H + 0.042))
        )
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=16,
            radius1=0.044, radius2=0.018, depth=0.055,
            matrix=Matrix.Translation((vx, 0.09, H + 0.102))
        )
        bmesh.ops.create_cone(
            bm_vessels, cap_ends=True, cap_tris=False, segments=16,
            radius1=0.018, radius2=0.030, depth=0.035,
            matrix=Matrix.Translation((vx, 0.09, H + 0.145))
        )
    finalize_mesh('showbread_gold_vessels', bm_vessels, m_gold_vessels, smooth=True, uv_scale=2.2)

def main():
    out = parse_out_arg('public/models/showbread-table.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('SHOWBREAD_TABLE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

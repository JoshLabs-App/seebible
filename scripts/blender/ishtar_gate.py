"""巴比伦青金蓝釉砖伊什塔尔双塔城门（但以理书 1 / 列王纪下 25）：Blender 无界面生成 → public/models/ishtar-gate.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/ishtar_gate.py -- --out public/models/ishtar-gate.glb
比例：1 场景单位 = 1 米。游行大道铺装台座 30×28 m，双前塔高 15 m，后主门楼高 17.5 m，带拱形门洞与锯齿垛口。
朝向：正面（游行大道入口）朝 Blender -Y（glTF Y-up +Z）。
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

def gen_lapis_brick_mat(name: str):
    S = 512
    rng = np.random.default_rng(601)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 20, 10
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.07, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.035, 0, 1))
    blk = ((np.sin(row * 31.7 + np.floor(u * cols + (row % 2) * 0.5) * 17.3) * 9999.1) % 1)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.07, 0.22, 0.54])[None, None, :]
    col = base * (0.82 + 0.24 * blk[..., None] + 0.08 * noise[..., None]) * (1 - 0.35 * seam[..., None])
    r = np.clip(0.22 + 0.28 * seam + 0.06 * noise, 0.08, 0.7)
    return build_pbr_mat(name, col, (1 - seam) * 0.8 + 0.1 * noise, r, 0.0)

def gen_gold_glaze_mat(name: str):
    S = 256
    rng = np.random.default_rng(602)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 8
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.88, 0.68, 0.20])[None, None, :] * (0.88 + 0.14 * noise[..., None]) * (1 - 0.30 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.75 + 0.15 * noise, np.full((S, S), 0.26), 0.15)

def gen_paving_mat(name: str):
    S = 512
    rng = np.random.default_rng(603)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 10, 10
    fv = (v * rows) % 1
    fu = (u * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.05, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.05, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.78, 0.70, 0.56])[None, None, :] * (0.86 + 0.14 * noise[..., None]) * (1 - 0.30 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.70 + 0.18 * noise, np.full((S, S), 0.84), 0.0)

def gen_bronze_door_mat(name: str):
    S = 256
    rng = np.random.default_rng(604)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 60)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.52, 0.34, 0.18])[None, None, :] * (0.86 + 0.16 * grain[..., None] + 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * grain + 0.2 * noise, np.full((S, S), 0.42), 0.65)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, uv_scale: float = 0.14):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_crenellations(bm, x0, x1, y0, y1, z_base, step=1.05):
    # 美索不达米亚标志性三阶锯齿垛口
    nx = max(2, int(abs(x1 - x0) / step))
    ny = max(2, int(abs(y1 - y0) / step))
    for i in range(nx):
        px = x0 + (i + 0.5) * (x1 - x0) / nx
        for py in (y0, y1):
            add_box(bm, px, py, z_base + 0.35, 0.72, 0.42, 0.70)
            add_box(bm, px, py, z_base + 0.85, 0.46, 0.42, 0.35)
            add_box(bm, px, py, z_base + 1.15, 0.22, 0.42, 0.28)
    for j in range(1, ny - 1):
        py = y0 + (j + 0.5) * (y1 - y0) / ny
        for px in (x0, x1):
            add_box(bm, px, py, z_base + 0.35, 0.42, 0.72, 0.70)
            add_box(bm, px, py, z_base + 0.85, 0.42, 0.46, 0.35)
            add_box(bm, px, py, z_base + 1.15, 0.42, 0.22, 0.28)

def add_arch_span(bm, cy, depth, span_w, spring_z, top_z, arch_r, segs=14):
    """构建半圆拱券上方实体门楣墙"""
    hw = span_w / 2
    for i in range(segs):
        a0 = math.pi * i / segs
        a1 = math.pi * (i + 1) / segs
        x0, z0 = -arch_r * math.cos(a0), spring_z + arch_r * math.sin(a0)
        x1, z1 = -arch_r * math.cos(a1), spring_z + arch_r * math.sin(a1)
        x_out0 = max(-hw, min(hw, x0 * 1.15))
        x_out1 = max(-hw, min(hw, x1 * 1.15))
        hy = depth / 2
        v0 = bm.verts.new((x0, cy - hy, z0))
        v1 = bm.verts.new((x1, cy - hy, z1))
        v2 = bm.verts.new((x_out1, cy - hy, top_z))
        v3 = bm.verts.new((x_out0, cy - hy, top_z))
        v4 = bm.verts.new((x0, cy + hy, z0))
        v5 = bm.verts.new((x1, cy + hy, z1))
        v6 = bm.verts.new((x_out1, cy + hy, top_z))
        v7 = bm.verts.new((x_out0, cy + hy, top_z))
        bm.faces.new((v0, v1, v2, v3))
        bm.faces.new((v7, v6, v5, v4))
        bm.faces.new((v0, v4, v5, v1))
        bm.faces.new((v3, v2, v6, v7))
    # 左右角填充三角墙
    for sx in (-1, 1):
        add_box(bm, sx * (hw + arch_r) * 0.5, cy, (spring_z + top_z) / 2, max(0.2, hw - arch_r * 0.85), depth, top_z - spring_z)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_lapis = gen_lapis_brick_mat('BabylonLapisBrick')
    m_gold_glaze = gen_gold_glaze_mat('IshtarGoldGlaze')
    m_pave = gen_paving_mat('ProcessionalLimestone')
    m_door = gen_bronze_door_mat('CedarBronzeGates')

    # 1. 游行大道石灰石地面基座（30×28 m）
    bm_pave = bmesh.new()
    add_box(bm_pave, 0, 0, -0.35, 30.0, 28.0, 0.70)
    # 游行大道中轴微凸石板路
    add_box(bm_pave, 0, 0, 0.06, 6.2, 27.6, 0.12)
    finalize_mesh('ishtar_processional_paving', bm_pave, m_pave, uv_scale=0.14)

    # 2. 青金蓝琉璃釉砖双塔、后门楼、游行大道护墙与城墙段
    bm_blue = bmesh.new()
    # 前双塔（宽 5.2×6.0×14.2 m，夹住中轴门洞）
    for sx in (-1, 1):
        tx = sx * 5.2
        add_box(bm_blue, tx, -3.5, 7.1, 5.2, 6.0, 14.2)
        add_box(bm_blue, tx, -3.5, 0.45, 5.7, 6.5, 0.90)  # 塔基石台
        add_crenellations(bm_blue, tx - 2.35, tx + 2.35, -6.25, -0.75, 14.2)
        # 游行大道前段矮护墙
        add_box(bm_blue, sx * 4.4, -10.2, 2.2, 1.4, 7.4, 4.4)
        add_crenellations(bm_blue, sx * 4.4 - 0.4, sx * 4.4 + 0.4, -13.6, -6.8, 4.4)

    # 前门拱券上部墙体（拱高 6.8m，顶部 12.2m）
    add_arch_span(bm_blue, -3.5, 5.2, 5.2, 4.6, 12.2, 2.6, segs=16)
    add_crenellations(bm_blue, -2.5, 2.5, -5.85, -1.15, 12.2)

    # 后侧更高主门楼（宽 17.6×6.2×16.8 m，中部同样开拱门连通大道）
    for sx in (-1, 1):
        add_box(bm_blue, sx * 5.7, 3.2, 8.4, 6.2, 6.2, 16.8)
        add_crenellations(bm_blue, sx * 5.7 - 2.8, sx * 5.7 + 2.8, 0.35, 6.05, 16.8)
    add_arch_span(bm_blue, 3.2, 5.6, 5.2, 5.2, 15.2, 2.6, segs=16)
    add_crenellations(bm_blue, -2.5, 2.5, 0.65, 5.75, 15.2)

    # 左右相连巴比伦外城墙翼段
    for sx in (-1, 1):
        add_box(bm_blue, sx * 11.4, 2.0, 5.4, 5.6, 5.2, 10.8)
        add_crenellations(bm_blue, sx * 11.4 - 2.5, sx * 11.4 + 2.5, -0.35, 4.35, 10.8)
    finalize_mesh('ishtar_lapis_towers', bm_blue, m_lapis, uv_scale=0.14)

    # 3. 金色/赭黄釉砖水平饰带、拱券彩框与龙牛浮雕嵌板
    bm_gold = bmesh.new()
    # 前双塔金色水平带与三排动物浮雕框（代表穆什胡舒龙与圣牛）
    for sx in (-1, 1):
        tx = sx * 5.2
        for hz in (2.2, 5.4, 8.6, 11.8, 13.7):
            add_box(bm_gold, tx, -3.5, hz, 5.36, 6.16, 0.32)
        # 塔前立面与内侧面的三排浮雕浮块
        for rz in (3.6, 6.9, 10.1):
            for rx_off in (-1.2, 1.2):
                add_box(bm_gold, tx + rx_off, -6.58, rz, 1.45, 0.16, 0.92)
            # 侧壁对向大道浮雕
            add_box(bm_gold, tx - sx * 2.68, -3.5, rz, 0.16, 2.2, 0.92)
        # 游行大道护墙连续狮子浮雕列（每侧 3 组）
        for ly in (-12.0, -10.0, -8.0):
            add_box(bm_gold, sx * 3.64, ly, 2.2, 0.14, 1.35, 0.85)
        add_box(bm_gold, sx * 4.4, -10.2, 3.8, 1.52, 7.5, 0.28)
        # 后主门楼金带
        for hz in (3.2, 7.4, 11.6, 15.8):
            add_box(bm_gold, sx * 5.7, 3.2, hz, 6.36, 6.36, 0.34)
        # 外城墙金带
        add_box(bm_gold, sx * 11.4, 2.0, 9.8, 5.7, 5.36, 0.32)

    # 门洞上方几何花饰彩带
    for cy_arch, top_z in ((-3.5, 11.5), (3.2, 14.5)):
        add_box(bm_gold, 0, cy_arch, top_z, 5.4, 5.4, 0.36)
    finalize_mesh('ishtar_gold_relief_bands', bm_gold, m_gold_glaze, uv_scale=0.28)

    # 4. 包铜香柏木城门双扇（略呈敞开状迎接游行大道）
    bm_doors = bmesh.new()
    for sx in (-1, 1):
        add_box(bm_doors, sx * 2.15, -2.2, 3.4, 0.32, 2.3, 6.8, rot_z=sx * 0.42)
    finalize_mesh('ishtar_bronze_gates', bm_doors, m_door, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/ishtar-gate.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('ISHTAR_GATE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

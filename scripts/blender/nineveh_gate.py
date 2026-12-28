"""亚述尼尼微城墙与人首翼牛门楼（约拿书 3）：Blender 无界面生成 → public/models/nineveh-gate.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/nineveh_gate.py -- --out public/models/nineveh-gate.glb
比例：1 场景单位 = 1 米。石板台座 28×22 m，拱券门楼双塔高 14.2 m，外展锯齿垛口城墙，门洞两侧守卫一对雪花石膏人首翼牛（Lamassu）巨像。
朝向：正面门洞与一对人首翼牛朝向 Blender -Y（glTF Y-up +Z）。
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

def gen_mudbrick_mat(name: str):
    S = 512
    rng = np.random.default_rng(731)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 20, 10
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.78, 0.65, 0.46])[None, None, :] * (0.86 + 0.14 * noise[..., None]) * (1 - 0.28 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.72 + 0.2 * noise, np.full((S, S), 0.88), 0.0)

def gen_alabaster_mat(name: str):
    S = 512
    rng = np.random.default_rng(732)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    vein = 0.5 + 0.5 * np.sin((u * 10 + np.sin(v * 6) * 1.5) * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.87, 0.82, 0.72])[None, None, :] * (0.88 + 0.10 * vein[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.22 * vein + 0.18 * noise, np.full((S, S), 0.54), 0.0)

def gen_glazed_arch_mat(name: str):
    S = 256
    rng = np.random.default_rng(733)
    u = np.linspace(0, 1, S)[None, :]
    band = ((u * 16) % 1) > 0.5
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    blue = np.array([0.14, 0.30, 0.58])[None, None, :]
    gold = np.array([0.86, 0.68, 0.22])[None, None, :]
    col = np.where(band[..., None], blue, gold) * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.28), 0.10)

def gen_bronze_gate_mat(name: str):
    S = 256
    rng = np.random.default_rng(734)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 60)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.46, 0.30, 0.16])[None, None, :] * (0.86 + 0.16 * grain[..., None] + 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * grain + 0.2 * noise, np.full((S, S), 0.45), 0.60)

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

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_crenellations(bm, x0, x1, y0, y1, z_base, step=1.10):
    nx = max(2, int(abs(x1 - x0) / step))
    ny = max(2, int(abs(y1 - y0) / step))
    for i in range(nx):
        px = x0 + (i + 0.5) * (x1 - x0) / nx
        for py in (y0, y1):
            add_box(bm, px, py, z_base + 0.35, 0.74, 0.45, 0.70)
            add_box(bm, px, py, z_base + 0.85, 0.48, 0.45, 0.35)
            add_box(bm, px, py, z_base + 1.15, 0.24, 0.45, 0.26)
    for j in range(1, ny - 1):
        py = y0 + (j + 0.5) * (y1 - y0) / ny
        for px in (x0, x1):
            add_box(bm, px, py, z_base + 0.35, 0.45, 0.74, 0.70)
            add_box(bm, px, py, z_base + 0.85, 0.45, 0.48, 0.35)
            add_box(bm, px, py, z_base + 1.15, 0.45, 0.24, 0.26)

def add_arch_span(bm, cy, depth, span_w, spring_z, top_z, arch_r, segs=14):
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
    for sx in (-1, 1):
        add_box(bm, sx * (hw + arch_r) * 0.5, cy, (spring_z + top_z) / 2, max(0.2, hw - arch_r * 0.85), depth, top_z - spring_z)

def add_lamassu(bm: bmesh.types.BMesh, cx: float, cy: float, z0: float, side: int):
    """亚述人首翼牛（Lamassu）巨像：石座 + 雄牛身 + 贴背双羽翼 + 带角冠方须人首"""
    # 1. 石雕台座
    add_box(bm, cx, cy, z0 + 0.28, 1.38, 3.60, 0.56)
    bz = z0 + 0.56
    # 2. 雄壮牛躯与背石板
    add_box(bm, cx, cy + 0.15, bz + 1.55, 1.05, 2.75, 1.25)
    # 3. 标志性五足（前二直立腿 + 侧面迈步后腿）
    for sy_leg in (-1.02, -0.45, 0.55, 1.22):
        add_box(bm, cx - 0.34, cy + sy_leg, bz + 0.55, 0.30, 0.34, 1.10)
        add_box(bm, cx + 0.34, cy + sy_leg, bz + 0.55, 0.30, 0.34, 1.10)
    # 4. 贴背弧展翼牛羽毛双翼（沿牛躯两胁上展）
    for wx in (-0.58, 0.58):
        for k in range(4):
            add_box(bm, cx + wx, cy + 0.10 + k * 0.42, bz + 2.15 + k * 0.10, 0.18, 0.52, 0.85 - k * 0.10)
    # 5. 威严方须人首与多层亚述角冠（面向 -Y 凝视来者）
    add_box(bm, cx, cy - 1.15, bz + 2.35, 0.88, 0.92, 0.95)  # 颈与方胡须
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.46,
        matrix=Matrix.Translation((cx, cy - 1.18, bz + 2.88)))
    # 多层圆筒角冠（Polos / Horned Crown）
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.46, radius2=0.42, depth=0.58,
        matrix=Matrix.Translation((cx, cy - 1.15, bz + 3.44)))
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=0.49, radius2=0.49, depth=0.12,
        matrix=Matrix.Translation((cx, cy - 1.15, bz + 3.22)))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_brick = gen_mudbrick_mat('NinevehMudbrick')
    m_alabaster = gen_alabaster_mat('AssyrianAlabaster')
    m_glaze = gen_glazed_arch_mat('NinevehGlazedArch')
    m_gate = gen_bronze_gate_mat('AssyrianBronzeGates')

    # 1. 石板广场与尼尼微大城墙基座、门楼双塔、城墙垛口
    bm_wall = bmesh.new()
    add_box(bm_wall, 0, 0, -0.35, 28.0, 22.0, 0.70)
    # 门楼双塔（宽 5.2×7.2×14.0 m）
    for sx in (-1, 1):
        tx = sx * 4.9
        add_box(bm_wall, tx, -1.8, 7.0, 5.2, 7.2, 14.0)
        # 亚述双塔扶壁凸肋
        for rx in (-1.6, 0.0, 1.6):
            add_box(bm_wall, tx + rx, -5.52, 6.8, 0.65, 0.28, 13.6)
        add_crenellations(bm_wall, tx - 2.35, tx + 2.35, -5.15, 1.55, 14.0)
    # 拱形中央门洞上部城楼
    add_arch_span(bm_wall, -1.8, 6.6, 4.8, 4.8, 12.2, 2.4, segs=16)
    add_crenellations(bm_wall, -2.3, 2.3, -4.85, 1.25, 12.2)

    # 左右厚重尼尼微外城墙段
    for sx in (-1, 1):
        add_box(bm_wall, sx * 10.6, 0.4, 5.2, 6.4, 5.4, 10.4)
        add_crenellations(bm_wall, sx * 10.6 - 2.9, sx * 10.6 + 2.9, -2.05, 2.85, 10.4)
    finalize_mesh('nineveh_mudbrick_gatehouse', bm_wall, m_brick, uv_scale=0.14)

    # 2. 雪花石膏护墙石基与门洞一对巨型人首翼牛（Lamassu）
    bm_ala = bmesh.new()
    # 城墙与双塔下部高 2.2m 石膏浮雕护基（orthostats）
    for sx in (-1, 1):
        add_box(bm_ala, sx * 4.9, -1.8, 1.1, 5.45, 7.45, 2.2)
        add_box(bm_ala, sx * 10.6, 0.4, 1.1, 6.5, 5.65, 2.2)
    # 门洞两侧守卫的一对亚述人首翼牛巨像
    for sx in (-1, 1):
        add_lamassu(bm_ala, sx * 2.55, -5.15, 0.0, sx)
    finalize_mesh('nineveh_lamassu_orthostats', bm_ala, m_alabaster, smooth=True, uv_scale=0.26)

    # 3. 蓝黄琉璃釉砖门洞拱券饰带与城楼水平带
    bm_glaze = bmesh.new()
    add_box(bm_glaze, 0, -5.15, 8.2, 5.0, 0.25, 0.55)
    add_box(bm_glaze, 0, -5.15, 11.4, 5.0, 0.25, 0.40)
    for sx in (-1, 1):
        add_box(bm_glaze, sx * 4.9, -5.46, 13.1, 5.3, 0.25, 0.40)
    finalize_mesh('nineveh_glazed_frieze', bm_glaze, m_glaze, uv_scale=0.35)

    # 4. 重型包铜香柏木城门双扇与入城石板大道
    bm_gate = bmesh.new()
    for sx in (-1, 1):
        add_box(bm_gate, sx * 1.95, -0.4, 3.4, 0.28, 2.2, 6.8, rot_z=sx * 0.36)
    finalize_mesh('nineveh_bronze_gates', bm_gate, m_gate, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/nineveh-gate.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('NINEVEH_GATE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

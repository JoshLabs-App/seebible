"""古埃及新王国六辐轻型双轮战车与箭囊轭木（出埃及记 14:7 / 图坦卡蒙战车考古）：Blender 无界面生成 → public/models/egyptian-chariot.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/egyptian_chariot.py -- --out public/models/egyptian-chariot.glb
比例：1 场景单位 = 1 米。实测文物尺寸：车长含辕杆 3.45 m × 轮距宽 1.82 m × 高 1.28 m；标准 6 辐轻轮、D 形敞后车厢、双马颈轭与侧挂弓箭囊。
朝向：车辕前进方向朝 Blender +X，左右车轮沿 ±Y（glTF Y-up +Z）。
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

def build_pbr_mat(name: str, albedo: np.ndarray, height: np.ndarray, rough: np.ndarray, metallic: float = 0.0, double_sided: bool = False):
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
    mat.use_backface_culling = not double_sided
    return mat

def gen_bentwood_mat(name: str):
    S = 256
    rng = np.random.default_rng(2001)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 100)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.48, 0.30, 0.16])[None, None, :] * (0.85 + 0.14 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * grain - 0.1 * noise, np.full((S, S), 0.65), 0.0)

def gen_gilded_bronze_mat(name: str):
    S = 256
    rng = np.random.default_rng(2002)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.66, 0.24])[None, None, :] * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.15 * noise, np.full((S, S), 0.26), 0.92)

def gen_painted_leather_mat(name: str):
    S = 256
    rng = np.random.default_rng(2003)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    stripe = (np.sin(v * 14 * math.pi) > 0.65).astype(np.float32)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.58, 0.16, 0.12])[None, None, :] * (1 - stripe[..., None]) + np.array([0.78, 0.58, 0.20])[None, None, :] * stripe[..., None]
    col = base * (0.88 + 0.10 * noise[..., None])
    return build_pbr_mat(name, col, 0.2 * stripe + 0.1 * noise, np.full((S, S), 0.58), 0.0, double_sided=True)

def gen_rawhide_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    mesh = 0.5 + 0.25 * np.sin(u * 40 * math.pi) + 0.25 * np.sin(v * 40 * math.pi)
    col = np.array([0.72, 0.56, 0.36])[None, None, :] * (0.84 + 0.16 * mesh[..., None])
    return build_pbr_mat(name, col, 0.5 * mesh, np.full((S, S), 0.82), 0.0, double_sided=True)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.8):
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

def add_cyl_pt(bm, p0, p1, r0, r1, segs=10):
    from mathutils import Vector
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return
    mid = (v0 + v1) * 0.5
    q = diff.normalized().to_track_quat('Z', 'Y')
    m = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=length, matrix=m)

def add_wheel_rim(bm, cy, r_in, r_out, width, cz=0.48, cx=-0.65, segs=24):
    y0, y1 = cy - width / 2, cy + width / 2
    b_in, b_out, t_in, t_out = [], [], [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        b_in.append(bm.verts.new((cx + r_in * ca, y0, cz + r_in * sa)))
        b_out.append(bm.verts.new((cx + r_out * ca, y0, cz + r_out * sa)))
        t_in.append(bm.verts.new((cx + r_in * ca, y1, cz + r_in * sa)))
        t_out.append(bm.verts.new((cx + r_out * ca, y1, cz + r_out * sa)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((b_out[i], b_out[j], t_out[j], t_out[i]))
        bm.faces.new((t_in[i], t_in[j], b_in[j], b_in[i]))
        bm.faces.new((t_out[i], t_out[j], t_in[j], t_in[i]))
        bm.faces.new((b_in[i], b_in[j], b_out[j], b_out[i]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_wood = gen_bentwood_mat('EgyptianAcaciaWood')
    m_gold = gen_gilded_bronze_mat('EgyptianGildedTrim')
    m_leather = gen_painted_leather_mat('EgyptianRedLeather')
    m_raw = gen_rawhide_mat('EgyptianRawhideFloor')

    AX, AZ = -0.65, 0.48  # 后车轴位置与车轮半径 0.48m

    # 1. 曲木车轴、双六辐轮圈与车辐（严格 6 根辐条）、弯曲长车辕、双马颈轭木
    bm_wood = bmesh.new()
    # 横贯后车轴
    add_cyl_pt(bm_wood, (AX, -0.96, AZ), (AX, 0.96, AZ), 0.042, 0.042, segs=12)
    # 左右两个六辐车轮
    for sy in (-1, 1):
        wy = sy * 0.88
        # 轮毂（Nave）
        add_cyl_pt(bm_wood, (AX, wy - 0.10, AZ), (AX, wy + 0.10, AZ), 0.075, 0.075, segs=14)
        # 曲木轮辋（Felloe）
        add_wheel_rim(bm_wood, wy, 0.42, 0.48, 0.055, cz=AZ, cx=AX, segs=24)
        # 严格 6 根轮辐（每 60° 一根）
        for s in range(6):
            a = s * math.pi / 3.0
            p_in = (AX + 0.06 * math.cos(a), wy, AZ + 0.06 * math.sin(a))
            p_out = (AX + 0.43 * math.cos(a), wy, AZ + 0.43 * math.sin(a))
            add_cyl_pt(bm_wood, p_in, p_out, 0.022, 0.017, segs=8)

    # 弯曲车辕（Draft Pole：从后轴下穿出，优雅向上扬起至前端马轭处）
    pole_pts = [
        (-0.72, 0.0, AZ - 0.05),
        (-0.15, 0.0, AZ - 0.04),
        (0.55, 0.0, 0.56),
        (1.35, 0.0, 0.80),
        (2.15, 0.0, 0.96),
        (2.65, 0.0, 1.00),
    ]
    for i in range(len(pole_pts) - 1):
        add_cyl_pt(bm_wood, pole_pts[i], pole_pts[i + 1], 0.036, 0.030, segs=10)

    # 双马横木颈轭（Yoke）与马颈U形轭鞍（Yoke-saddles）
    yx, yz = 2.52, 0.98
    add_cyl_pt(bm_wood, (yx, -0.78, yz), (yx, 0.78, yz), 0.032, 0.032, segs=10)
    for hy in (-0.48, 0.48):
        add_cyl_pt(bm_wood, (yx, hy, yz), (yx - 0.06, hy - 0.14, yz - 0.24), 0.022, 0.018, segs=8)
        add_cyl_pt(bm_wood, (yx, hy, yz), (yx - 0.06, hy + 0.14, yz - 0.24), 0.022, 0.018, segs=8)

    # D 形车厢底框与扶手栏杆
    cab_pts = []
    for i in range(13):
        a = -math.pi * 0.5 + math.pi * i / 12
        cx_p = -0.75 + 0.55 + 0.52 * math.cos(a)
        cy_p = 0.52 * math.sin(a)
        cab_pts.append((cx_p, cy_p))
    for i in range(len(cab_pts) - 1):
        p0, p1 = cab_pts[i], cab_pts[i + 1]
        add_cyl_pt(bm_wood, (p0[0], p0[1], AZ + 0.02), (p1[0], p1[1], AZ + 0.02), 0.025, 0.025, segs=8)
        add_cyl_pt(bm_wood, (p0[0], p0[1], AZ + 0.76), (p1[0], p1[1], AZ + 0.76), 0.024, 0.024, segs=8)
    # 车厢后侧垂直立柱
    for sy in (-1, 1):
        add_cyl_pt(bm_wood, (-0.75, sy * 0.52, AZ), (-0.75, sy * 0.52, AZ + 0.76), 0.026, 0.026, segs=8)
        add_cyl_pt(bm_wood, (-0.25, sy * 0.52, AZ), (-0.25, sy * 0.52, AZ + 0.76), 0.022, 0.022, segs=8)
    finalize_mesh('chariot_acacia_wood', bm_wood, m_wood, smooth=True, uv_scale=1.2)

    # 2. 彩绘红金皮革半圆形护挡壁 + 侧挂斜置弓袋与箭囊
    bm_leather = bmesh.new()
    bot_v, top_v = [], []
    for p in cab_pts:
        bot_v.append(bm_leather.verts.new((p[0], p[1], AZ + 0.04)))
        top_v.append(bm_leather.verts.new((p[0], p[1], AZ + 0.74)))
    for i in range(len(cab_pts) - 1):
        bm_leather.faces.new((bot_v[i], bot_v[i + 1], top_v[i + 1], top_v[i]))
    # 车厢右侧斜挂箭囊（Quiver）与左侧弧形弓囊（Bow-case）
    add_cyl_pt(bm_leather, (-0.65, -0.58, AZ + 0.25), (-0.18, -0.56, AZ + 0.75), 0.075, 0.095, segs=12)
    add_cyl_pt(bm_leather, (-0.60, 0.58, AZ + 0.20), (-0.10, 0.56, AZ + 0.78), 0.065, 0.085, segs=12)
    finalize_mesh('chariot_painted_leather', bm_leather, m_leather, smooth=True, uv_scale=1.4)

    # 3. 编织生皮车厢踏板与箭杆
    bm_raw = bmesh.new()
    bmesh.ops.create_cube(bm_raw, size=1.0, matrix=Matrix.Translation((-0.45, 0.0, AZ + 0.02)) @ Matrix.Diagonal((0.92, 0.96, 0.025, 1.0)))
    # 箭囊露出的羽箭矢尾（4支）
    for k in range(4):
        off = (k - 1.5) * 0.03
        add_cyl_pt(bm_raw, (-0.22, -0.56 + off, AZ + 0.70), (-0.10, -0.56 + off, AZ + 0.86), 0.008, 0.008, segs=6)
    finalize_mesh('chariot_rawhide_arrows', bm_raw, m_raw, uv_scale=2.0)

    # 4. 镀金青铜车轴帽、轭端饰与车轮包边
    bm_gold = bmesh.new()
    for sy in (-1, 1):
        add_cyl_pt(bm_gold, (AX, sy * 0.96, AZ), (AX, sy * 1.04, AZ), 0.048, 0.032, segs=12)
        add_cyl_pt(bm_gold, (yx, sy * 0.76, yz), (yx, sy * 0.84, yz), 0.036, 0.024, segs=10)
    add_cyl_pt(bm_gold, (2.63, 0.0, 1.00), (2.74, 0.0, 1.01), 0.034, 0.022, segs=10)
    finalize_mesh('chariot_gilded_bronze', bm_gold, m_gold, smooth=True, uv_scale=2.0)

def main():
    out = parse_out_arg('public/models/egyptian-chariot.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('EGYPTIAN_CHARIOT_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

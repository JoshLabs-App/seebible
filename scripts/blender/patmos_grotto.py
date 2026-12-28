"""拔摩岛海崖玄武岩山洞与石桌岩壁（启示录 1:9 / 爱琴海拔摩岛）：Blender 无界面生成 → public/models/patmos-grotto.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/patmos_grotto.py -- --out public/models/patmos-grotto.glb
比例：1 场景单位 = 1 米。海崖玄武岩山体 9.0 m × 7.5 m × 高 5.6 m，含海岸岩台、半封闭海崖石洞、天然扁平写书石桌、石枕卧台、青铜油灯与羊皮书卷。
朝向：海崖山洞口朝向爱琴海方向 Blender -Y（glTF Y-up +Z）。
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
    nrm = np.stack([-gx * 5.0, -gy * 5.0, np.ones_like(height)], axis=2)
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

def gen_basalt_cliff_mat(name: str):
    """爱琴海火山玄武岩海崖（提亮风化灰岩青岩色阶，凸显碎岩节理避免发黑）"""
    S = 512
    rng = np.random.default_rng(1901)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    cracks = np.abs(np.sin(u * 20 + 2.2 * np.sin(v * 14)))
    strata = 0.5 + 0.5 * np.sin(v * 26 + 1.1 * np.cos(u * 10))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    mineral = np.clip(0.80 + 0.24 * cracks + 0.14 * strata - 0.16 * noise, 0.55, 1.15)
    col = np.array([0.44, 0.45, 0.49])[None, None, :] * mineral[..., None]
    return build_pbr_mat(name, col, 0.55 * cracks + 0.30 * strata - 0.22 * noise, np.full((S, S), 0.84), 0.0, double_sided=True)

def gen_cliff_shelf_mat(name: str):
    """洞内天然石阶与写书石桌（浅灰褐风化安山岩，与玄武岩壁形成明度分层）"""
    S = 256
    rng = np.random.default_rng(1902)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    chisel = 0.5 + 0.5 * np.sin(u * 36 + v * 18)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.58, 0.55, 0.51])[None, None, :] * (0.85 + 0.10 * chisel[..., None] + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * chisel + 0.35 * noise, np.full((S, S), 0.78), 0.0)

def gen_bronze_mat(name: str):
    S = 128
    rng = np.random.default_rng(1903)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.60, 0.44, 0.22])[None, None, :] * (0.85 + 0.15 * noise[..., None])
    return build_pbr_mat(name, col, 0.15 * noise, np.full((S, S), 0.34), 0.90)

def gen_parchment_mat(name: str):
    S = 256
    rng = np.random.default_rng(1904)
    v = np.linspace(0, 1, S)[:, None]
    lines = 0.5 + 0.5 * np.sin(v * 48 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.89, 0.82, 0.66])[None, None, :] * (0.88 + 0.06 * lines[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.15 * lines + 0.08 * noise, np.full((S, S), 0.86), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.22):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.22):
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

def add_box(bm, cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.03, rx=0.0, ry=0.0, rz=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    edges = list({e for v in ret['verts'] for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect='EDGES')

def merge_fractured_rock(dst_bm, cx, cy, cz, sx, sy, sz, cuts=3, amp=0.14, seed=1, rx=0.0, ry=0.0, rz=0.0):
    """生成带玄武岩碎裂节理起伏的多面体岩块并合入目标 bmesh。"""
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    bmesh.ops.subdivide_edges(tmp, edges=list(tmp.edges), cuts=cuts, use_grid_fill=True)
    rng = np.random.default_rng(seed)
    m_xform = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    for v in tmp.verts:
        wx, wy, wz = (m_xform @ v.co)
        ridge = math.sin(wx * 2.4 + wz * 1.9) * 0.45 + math.cos(wy * 2.8 - wz * 3.1) * 0.35
        jit = (rng.random() - 0.5) * 0.70
        n = v.co.normalized() if v.co.length > 1e-5 else v.co
        v.co = m_xform @ (v.co + n * amp * (ridge + jit))
    me = bpy.data.meshes.new('_tmp_basalt')
    tmp.to_mesh(me)
    tmp.free()
    dst_bm.from_mesh(me)
    bpy.data.meshes.remove(me)

def add_cyl(bm, cx, cy, cz, r1, r2, h, segs=12, rx=0.0, ry=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_basalt = gen_basalt_cliff_mat('PatmosBasaltCliff')
    m_shelf = gen_cliff_shelf_mat('PatmosRockLedge')
    m_bronze = gen_bronze_mat('PatmosBronzeLamp')
    m_scroll = gen_parchment_mat('PatmosParchmentScroll')

    # 1. 玄武岩海崖山体与高分辨率天然碎岩拱形山洞外壳
    bm_cliff = bmesh.new()
    # 海岸峭壁层叠基座与前缘碎石岩礁
    merge_fractured_rock(bm_cliff, 0, 0.2, 0.22, 9.2, 7.4, 0.46, cuts=4, amp=0.08, seed=90)
    # 洞口两侧低矮海蚀岩礁
    merge_fractured_rock(bm_cliff, -3.5, -2.5, 0.48, 2.0, 2.2, 0.75, cuts=2, amp=0.14, seed=95, rz=0.25)
    merge_fractured_rock(bm_cliff, 3.4, -2.3, 0.44, 2.1, 2.0, 0.68, cuts=2, amp=0.14, seed=96, rz=-0.20)

    # 崖面岩洞穹顶（提高分段并加入天然火山岩裂隙起伏 + 拱顶外沿厚度）
    rng = np.random.default_rng(91)
    rings, segs = 16, 28
    grid_outer = []
    grid_inner = []
    for ir in range(rings + 1):
        vt = ir / rings
        y = -2.1 + vt * 5.0
        rx = 3.75 * (1.0 - 0.34 * vt ** 1.75)
        rz = 4.35 * (1.0 - 0.28 * vt ** 1.55)
        row_out = []
        row_in = []
        for iseg in range(segs + 1):
            ang = math.pi * iseg / segs
            wave = 0.11 * math.sin(ang * 5 + vt * 7) + 0.06 * math.cos(ang * 9 - vt * 5)
            jit = 1.0 + wave + 0.055 * (rng.random() - 0.5)
            x_out = math.cos(ang) * rx * jit
            z_out = max(0.45, math.sin(ang) * rz * jit + 0.45)
            # 洞内壁层，形成真实岩洞壁厚与天然起伏
            thick = 0.58 + 0.14 * math.sin(ang * 3 + vt * 4)
            x_in = math.cos(ang) * max(1.2, rx * jit - thick)
            z_in = max(0.45, math.sin(ang) * max(1.4, rz * jit - thick) + 0.45)
            row_out.append(bm_cliff.verts.new((x_out, y, z_out)))
            row_in.append(bm_cliff.verts.new((x_in, y, z_in)))
        grid_outer.append(row_out)
        grid_inner.append(row_in)
    for ir in range(rings):
        for iseg in range(segs):
            bm_cliff.faces.new((grid_outer[ir][iseg], grid_outer[ir][iseg + 1], grid_outer[ir + 1][iseg + 1], grid_outer[ir + 1][iseg]))
            bm_cliff.faces.new((grid_inner[ir][iseg], grid_inner[ir + 1][iseg], grid_inner[ir + 1][iseg + 1], grid_inner[ir][iseg + 1]))
    # 封合洞口前缘岩眉端面（ir = 0）
    for iseg in range(segs):
        bm_cliff.faces.new((grid_outer[0][iseg], grid_inner[0][iseg], grid_inner[0][iseg + 1], grid_outer[0][iseg + 1]))

    # 后壁与洞口两侧高耸碎岩玄武岩柱脊（拔摩岛岩壁天然棱角剪影）
    for idx, (bx, by, bz, sx, sy, sz, rx, ry, rz) in enumerate([
        (0.0, 2.55, 2.75, 5.6, 2.3, 4.7, 0.05, 0.0, 0.04),
        (-2.85, 1.35, 2.25, 2.4, 3.8, 3.9, 0.04, 0.08, -0.18),
        (2.85, 1.25, 2.05, 2.3, 3.7, 3.6, -0.04, -0.06, 0.16),
        (-0.85, 2.25, 4.85, 3.4, 2.5, 1.7, 0.08, 0.0, 0.10),
        (1.45, 2.15, 4.45, 2.8, 2.3, 1.5, -0.06, 0.05, -0.12),
        (-3.65, -0.35, 1.65, 1.5, 2.2, 2.7, 0.0, 0.12, -0.22),
        (3.55, -0.25, 1.55, 1.5, 2.1, 2.5, 0.0, -0.10, 0.20),
    ]):
        merge_fractured_rock(bm_cliff, bx, by, bz, sx, sy, sz, cuts=3, amp=0.14, seed=200 + idx, rx=rx, ry=ry, rz=rz)
    finalize_mesh('patmos_basalt_cliff', bm_cliff, m_basalt, smooth=False, uv_scale=0.20)

    # 2. 清晰海崖石阶（6 级倒角台阶 + 两侧护缘石）、洞内石台、写书石桌与天然石卧榻
    bm_shelf = bmesh.new()
    # 6 级清晰岩石台阶（从海岸岩台登上洞口）
    for s in range(6):
        sy = -3.35 + s * 0.42
        sz = 0.12 + s * 0.09
        add_beveled_box(bm_shelf, -0.85, sy, sz, 2.25, 0.46, 0.18, bevel=0.025)
    # 台阶左右护缘矮石坎
    for side_x in (-2.05, 0.35):
        add_beveled_box(bm_shelf, side_x, -2.25, 0.42, 0.24, 2.45, 0.34, bevel=0.025, rx=-0.16)
    # 洞口内部平坦岩台地面（分块天然石板铺垫）
    add_beveled_box(bm_shelf, 0.0, -0.15, 0.52, 5.4, 3.9, 0.16, bevel=0.03)
    add_beveled_box(bm_shelf, 0.15, -0.55, 0.62, 3.8, 2.6, 0.07, bevel=0.02)

    # 天然岩壁写书石桌（偏右前侧，清晰雕琢基座 + 厚实斜削桌缘 + 平整桌面 + 旁侧圆石凳）
    add_beveled_box(bm_shelf, 0.95, 0.15, 0.84, 1.05, 0.72, 0.48, bevel=0.04, rz=-0.12)
    add_beveled_box(bm_shelf, 0.95, 0.15, 1.12, 1.24, 0.82, 0.14, bevel=0.03, rz=-0.12)
    add_beveled_box(bm_shelf, 0.95, 0.15, 1.28, 1.44, 0.96, 0.14, bevel=0.03, rz=-0.12)
    # 约翰写书坐石凳
    add_beveled_box(bm_shelf, 0.18, -0.28, 0.78, 0.56, 0.52, 0.36, bevel=0.035, rz=0.18)

    # 左侧岩壁天然石卧台与石枕凸起 + 壁龛岩台
    add_beveled_box(bm_shelf, -1.55, 0.45, 0.76, 1.02, 2.05, 0.44, bevel=0.035)
    add_beveled_box(bm_shelf, -1.55, 1.20, 1.03, 0.58, 0.38, 0.14, bevel=0.025)
    add_beveled_box(bm_shelf, -1.88, 0.45, 1.28, 0.28, 1.35, 0.10, bevel=0.02)
    finalize_mesh('patmos_grotto_stone_desk', bm_shelf, m_shelf, smooth=True, uv_scale=0.35)

    # 3. 精细青铜油灯盏（灯座 + 灯碗 + 灯嘴 + 弯柄）
    bm_bronze = bmesh.new()
    add_cyl(bm_bronze, 1.28, -0.04, 1.37, 0.08, 0.06, 0.03, 16)
    add_cyl(bm_bronze, 1.28, -0.04, 1.41, 0.07, 0.11, 0.07, 16)
    add_cyl(bm_bronze, 1.28, -0.04, 1.45, 0.11, 0.08, 0.025, 16)
    add_cyl(bm_bronze, 1.38, -0.04, 1.42, 0.032, 0.018, 0.13, 10, ry=math.pi / 2)
    add_beveled_box(bm_bronze, 1.18, -0.04, 1.45, 0.08, 0.025, 0.07, bevel=0.008)
    finalize_mesh('patmos_bronze_oil_lamp', bm_bronze, m_bronze, smooth=True, uv_scale=2.0)

    # 4. 展开的羊皮纸书卷（启示录七教会书信，含双卷轴木杆端帽）
    bm_scroll = bmesh.new()
    add_beveled_box(bm_scroll, 0.85, 0.18, 1.36, 0.54, 0.40, 0.025, bevel=0.006, rz=-0.10)
    add_cyl(bm_scroll, 0.58, 0.21, 1.385, 0.042, 0.042, 0.44, 14, rx=math.pi / 2)
    add_cyl(bm_scroll, 1.12, 0.15, 1.385, 0.042, 0.042, 0.44, 14, rx=math.pi / 2)
    # 卷轴上下木柄端头
    for dx, dy in ((0.58, 0.21), (1.12, 0.15)):
        for end_y in (-0.25, 0.25):
            add_cyl(bm_scroll, dx, dy + end_y, 1.385, 0.022, 0.022, 0.07, 10, rx=math.pi / 2)
    finalize_mesh('patmos_revelation_scroll', bm_scroll, m_scroll, smooth=True, uv_scale=2.0)

def main():
    out = parse_out_arg('public/models/patmos-grotto.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('PATMOS_GROTTO_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

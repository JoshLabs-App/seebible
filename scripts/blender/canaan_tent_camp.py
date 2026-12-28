"""列祖黑山羊绒张拉帐棚营地与石灶（创世记 12:8 / 18:1）：Blender 无界面生成 → public/models/canaan-tent-camp.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/canaan_tent_camp.py -- --out public/models/canaan-tent-camp.glb
比例：1 场景单位 = 1 米。营地范围 9.8 m × 7.6 m × 顶脊高 3.15 m，含深褐黑条纹山羊绒双坡张拉大帐、木撑杆与拉绳木桩、内室编织地毯、灶石火塘与陶罐。
朝向：敞开迎客前檐朝向 Blender -Y（glTF Y-up +Z）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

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

def gen_goathair_mat(name: str):
    """列祖黑山羊绒粗织帐篷布（黑褐相间手织条纹，歌 1:5 基达的帐棚）"""
    S = 512
    rng = np.random.default_rng(2101)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    band = 0.5 + 0.5 * np.sin(v * 14 * math.pi)
    weave = 0.5 + 0.25 * np.sin(u * 120 * math.pi) + 0.25 * np.sin(v * 120 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    dark_wool = np.array([0.11, 0.09, 0.08])[None, None, :]
    brown_wool = np.array([0.24, 0.18, 0.13])[None, None, :]
    col = (dark_wool * band[..., None] + brown_wool * (1 - band[..., None])) * (0.85 + 0.16 * weave[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * weave - 0.1 * noise, np.full((S, S), 0.90), 0.0, double_sided=True)

def gen_kilim_rug_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    stripe = (np.sin(u * 16 * math.pi) > 0.3).astype(np.float32)
    diamond = (np.abs(((u * 8) % 1) - 0.5) + np.abs(((v * 6) % 1) - 0.5) < 0.35).astype(np.float32)
    c1 = np.array([0.56, 0.20, 0.14])[None, None, :]
    c2 = np.array([0.74, 0.58, 0.32])[None, None, :]
    c3 = np.array([0.22, 0.18, 0.15])[None, None, :]
    col = c1 * (1 - stripe[..., None]) + c2 * stripe[..., None]
    col = col * (1 - 0.75 * diamond[..., None]) + c3 * (0.75 * diamond[..., None])
    return build_pbr_mat(name, col, 0.3 * diamond, np.full((S, S), 0.88), 0.0)

def gen_acacia_pole_mat(name: str):
    S = 256
    rng = np.random.default_rng(2102)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.46, 0.32, 0.18])[None, None, :] * (0.85 + 0.16 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * noise, np.full((S, S), 0.80), 0.0)

def gen_fieldstone_mat(name: str):
    S = 256
    rng = np.random.default_rng(2103)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.62, 0.57, 0.48])[None, None, :] * (0.82 + 0.22 * noise[..., None])
    return build_pbr_mat(name, col, 0.5 * noise, np.full((S, S), 0.88), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(2104)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.66, 0.36, 0.22])[None, None, :] * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.74), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.30):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.30):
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

def add_cyl_pt(bm, p0, p1, r0, r1, segs=8):
    v0, v1 = Vector(p0), Vector(p1)
    diff = v1 - v0
    length = diff.length
    if length < 1e-5:
        return
    mid = (v0 + v1) * 0.5
    q = diff.normalized().to_track_quat('Z', 'Y')
    m = Matrix.Translation(mid) @ q.to_matrix().to_4x4()
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r0, radius2=r1, depth=length, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_hair = gen_goathair_mat('CanaanGoatHair')
    m_rug = gen_kilim_rug_mat('CanaanKilimRug')
    m_wood = gen_acacia_pole_mat('CanaanAcaciaPoles')
    m_stone = gen_fieldstone_mat('CanaanHearthStone')
    m_clay = gen_terracotta_mat('CanaanWaterJars')

    # 1. 黑山羊绒张拉帐篷顶幕（带中心脊柱波浪垂坠弧度）+ 后帘 + 内室隔帘
    bm_tent = bmesh.new()
    nx, ny = 24, 16
    verts = []
    # 主顶篷：x ∈ [-3.2, 3.2], y ∈ [-1.7, 2.2]
    pole_xs = [-2.4, 0.0, 2.4]
    for ix in range(nx + 1):
        x = -3.2 + 6.4 * ix / nx
        row = []
        # 离三根主撑杆越近，屋脊越高，呈现天然张拉双曲马鞍垂坠面
        ridge_h = 2.65 + 0.48 * max(math.exp(-((x - px) ** 2) / 0.85) for px in pole_xs)
        for iy in range(ny + 1):
            yt = iy / ny  # 0=前檐(-1.7), 1=后檐(+2.2)
            y = -1.7 + 3.9 * yt
            if yt < 0.42:
                # 前斜坡至前檐高度 1.95 m（敞开待客）
                t = yt / 0.42
                z = 1.95 + (ridge_h - 1.95) * (t ** 0.85) - 0.14 * math.sin(math.pi * t)
            else:
                # 后斜坡垂坠落至地面后帘高度 0.85 m
                t = (yt - 0.42) / 0.58
                z = ridge_h - (ridge_h - 0.85) * (t ** 1.15) - 0.16 * math.sin(math.pi * t)
            row.append(bm_tent.verts.new((x, y, z)))
        verts.append(row)
    for ix in range(nx):
        for iy in range(ny):
            bm_tent.faces.new((verts[ix][iy], verts[ix + 1][iy], verts[ix + 1][iy + 1], verts[ix][iy + 1]))

    # 后垂帘与左右侧帘
    for ix in range(nx):
        v0, v1 = verts[ix][ny], verts[ix + 1][ny]
        b0 = bm_tent.verts.new((v0.co.x, v0.co.y + 0.15, 0.02))
        b1 = bm_tent.verts.new((v1.co.x, v1.co.y + 0.15, 0.02))
        bm_tent.faces.new((v0, v1, b1, b0))
    for side_ix in (0, nx):
        for iy in range(ny):
            v0, v1 = verts[side_ix][iy], verts[side_ix][iy + 1]
            sx_out = -3.35 if side_ix == 0 else 3.35
            b0 = bm_tent.verts.new((sx_out, v0.co.y, 0.02))
            b1 = bm_tent.verts.new((sx_out, v1.co.y, 0.02))
            bm_tent.faces.new((v0, v1, b1, b0))
    # 帐内男女眷分界软幕布（x = 0.65）
    c_verts = [
        bm_tent.verts.new((0.65, -0.35, 0.02)),
        bm_tent.verts.new((0.65, 2.05, 0.02)),
        bm_tent.verts.new((0.65, 2.05, 1.85)),
        bm_tent.verts.new((0.65, -0.35, 2.35)),
    ]
    bm_tent.faces.new(c_verts)
    finalize_mesh('canaan_tent_goathair', bm_tent, m_hair, smooth=True, uv_scale=0.35)

    # 2. 皂荚木帐杆（3根高主柱 + 4根前檐柱 + 2根后柱）、拉绳与地钉
    bm_wood = bmesh.new()
    for px in pole_xs:
        add_cyl_pt(bm_wood, (px, -0.06, 0.0), (px, -0.06, 3.12), 0.055, 0.045, 10)
    for px in (-3.15, -1.05, 1.05, 3.15):
        add_cyl_pt(bm_wood, (px, -1.68, 0.0), (px, -1.68, 1.96), 0.038, 0.032, 8)
    # 四向绷紧拉绳与木地钉
    ropes = [
        ((-3.2, -1.7, 1.95), (-4.4, -2.9, 0.08)),
        ((0.0, -1.7, 1.95), (0.0, -3.1, 0.08)),
        ((3.2, -1.7, 1.95), (4.4, -2.9, 0.08)),
        ((-3.2, 2.2, 0.85), (-4.4, 3.3, 0.08)),
        ((0.0, 2.2, 0.85), (0.0, 3.5, 0.08)),
        ((3.2, 2.2, 0.85), (4.4, 3.3, 0.08)),
        ((-3.2, 0.1, 1.65), (-4.6, 0.1, 0.08)),
        ((3.2, 0.1, 1.65), (4.6, 0.1, 0.08)),
    ]
    for p_top, p_peg in ropes:
        add_cyl_pt(bm_wood, p_top, p_peg, 0.012, 0.012, 6)
        add_cyl_pt(bm_wood, (p_peg[0], p_peg[1], 0.0), (p_peg[0] * 1.04, p_peg[1] * 1.04, 0.24), 0.025, 0.018, 6)
    finalize_mesh('canaan_tent_poles_ropes', bm_wood, m_wood, uv_scale=1.0)

    # 3. 帐篷内迎客编织地毯
    bm_rug = bmesh.new()
    bmesh.ops.create_cube(bm_rug, size=1.0, matrix=Matrix.Translation((-1.2, 0.2, 0.03)) @ Matrix.Diagonal((3.4, 2.8, 0.04, 1.0)))
    finalize_mesh('canaan_tent_kilim_rug', bm_rug, m_rug, uv_scale=0.35)

    # 4. 帐门外围石垒火塘（石灶）与营地边沿矮石台
    bm_stone = bmesh.new()
    hx, hy = -1.65, -2.65
    for i in range(9):
        a = 2 * math.pi * i / 9
        sx = hx + 0.42 * math.cos(a)
        sy = hy + 0.42 * math.sin(a)
        bmesh.ops.create_uvsphere(bm_stone, u_segments=8, v_segments=6, radius=0.14,
            matrix=Matrix.Translation((sx, sy, 0.10)) @ Matrix.Diagonal((1.2, 0.9, 0.7, 1.0)))
    finalize_mesh('canaan_stone_hearth', bm_stone, m_stone, smooth=True, uv_scale=1.2)

    # 5. 帐边双陶水罐与烹饪陶锅
    bm_clay = bmesh.new()
    for jx, jy in [(1.85, -1.45), (2.25, -1.25)]:
        add_cyl_pt(bm_clay, (jx, jy, 0.02), (jx, jy, 0.34), 0.12, 0.20, 14)
        add_cyl_pt(bm_clay, (jx, jy, 0.34), (jx, jy, 0.52), 0.20, 0.08, 14)
    # 火塘陶锅
    add_cyl_pt(bm_clay, (hx, hy, 0.10), (hx, hy, 0.30), 0.16, 0.19, 14)
    finalize_mesh('canaan_camp_jars', bm_clay, m_clay, smooth=True, uv_scale=1.5)

def main():
    out = parse_out_arg('public/models/canaan-tent-camp.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('CANAAN_TENT_CAMP_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

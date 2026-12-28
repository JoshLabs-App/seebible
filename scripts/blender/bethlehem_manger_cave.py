"""伯利恒石灰岩客店岩洞与石槽马槽（路加福音 2:7–16）：Blender 无界面生成 → public/models/bethlehem-manger-cave.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/bethlehem_manger_cave.py -- --out public/models/bethlehem-manger-cave.glb
比例：1 场景单位 = 1 米。岩洞石窟宽 6.8 m × 深 5.8 m × 高 3.8 m，内设一世纪凿石马槽、干草、系畜木柱与矮石栏。
朝向：岩洞拱门朝 Blender -Y（glTF Y-up +Z）。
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

def gen_cave_limestone_mat(name: str):
    S = 512
    rng = np.random.default_rng(1101)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    strata = 0.5 + 0.5 * np.sin(v * 24 + 1.8 * np.sin(u * 10))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.74, 0.67, 0.56])[None, None, :] * (0.80 + 0.16 * strata[..., None] - 0.14 * noise[..., None])
    return build_pbr_mat(name, col, 0.6 * strata - 0.25 * noise, np.full((S, S), 0.88), 0.0, double_sided=True)

def gen_dressed_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(1102)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 8, 5
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.07, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.77, 0.64])[None, None, :] * (0.88 + 0.10 * (1 - seam[..., None]) - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.8 - 0.1 * noise, np.full((S, S), 0.80), 0.0)

def gen_olive_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(1103)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 120 + 2.5 * np.sin(v * 20))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.40, 0.27, 0.16])[None, None, :] * (0.82 + 0.16 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * grain - 0.1 * noise, np.full((S, S), 0.78), 0.0)

def gen_straw_mat(name: str):
    S = 256
    rng = np.random.default_rng(1104)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    fibers = 0.5 + 0.5 * np.sin((u * 90 + v * 45) * math.pi)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.80, 0.66, 0.34])[None, None, :] * (0.82 + 0.18 * fibers[..., None] - 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.5 * fibers - 0.2 * noise, np.full((S, S), 0.92), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(1105)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.66, 0.35, 0.22])[None, None, :] * (0.86 + 0.14 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.74), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.28):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.28):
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

def add_cyl(bm, cx, cy, cz, r1, r2, h, segs=14, rx=0.0, ry=0.0, rz=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_cave = gen_cave_limestone_mat('BethlehemCaveLimestone')
    m_stone = gen_dressed_stone_mat('BethlehemAshlarStone')
    m_wood = gen_olive_wood_mat('BethlehemOliveWood')
    m_straw = gen_straw_mat('BethlehemStraw')
    m_clay = gen_terracotta_mat('BethlehemClay')

    # 1. 石灰岩山丘岩洞壳体（开放拱门朝向 -Y，内部留出敞亮空间）
    bm_cave = bmesh.new()
    # 铺垫凹凸岩台基座
    add_box(bm_cave, 0, -0.3, 0.10, 7.2, 6.2, 0.20)
    # 岩洞弧形穹顶与后壁、左右岩壁（分环片组合，呈现粗糙石灰岩山体质感）
    rng = np.random.default_rng(42)
    rings, segs = 10, 18
    grid_verts = []
    for ir in range(rings + 1):
        v_t = ir / rings  # 0=洞口(-2.2m) -> 1=后壁收口(+2.6m)
        y = -2.1 + v_t * 4.7
        arch_shrink = 1.0 - 0.42 * (v_t ** 2.2)
        rx = 3.15 * arch_shrink
        rz = 3.45 * (1.0 - 0.36 * (v_t ** 2.0))
        row = []
        for iseg in range(segs + 1):
            ang = math.pi * iseg / segs
            jitter = 1.0 + 0.06 * math.sin(ang * 5 + v_t * 7) + 0.04 * (rng.random() - 0.5)
            x = math.cos(ang) * rx * jitter
            z = max(0.18, math.sin(ang) * rz * jitter + 0.18)
            row.append(bm_cave.verts.new((x, y, z)))
        grid_verts.append(row)
    for ir in range(rings):
        for iseg in range(segs):
            bm_cave.faces.new((grid_verts[ir][iseg], grid_verts[ir][iseg + 1], grid_verts[ir + 1][iseg + 1], grid_verts[ir + 1][iseg]))
    # 岩洞后壁封堵岩块
    for k in range(5):
        kx = -1.3 + k * 0.65
        add_box(bm_cave, kx, 2.35 + 0.15 * (k % 2), 1.35, 0.95, 0.85, 2.5, rz=0.12 * (k - 2))
    # 山坡外部岩石台阶与右侧客店残墙
    add_box(bm_cave, -2.9, -1.3, 0.85, 1.35, 2.2, 1.4, ry=0.22)
    add_box(bm_cave, 2.9, -1.2, 0.90, 1.35, 2.4, 1.5, ry=-0.20)
    finalize_mesh('bethlehem_cave_rock', bm_cave, m_cave, smooth=True, uv_scale=0.22)

    # 2. 砌石矮院墙、拱门石框与核心【一世纪凿石马槽】
    bm_stone = bmesh.new()
    # 洞口两侧半高庭院矮石墙
    add_box(bm_stone, -2.55, -2.75, 0.55, 2.0, 0.42, 0.85)
    add_box(bm_stone, 2.55, -2.75, 0.55, 2.0, 0.42, 0.85)
    # 洞口内侧凿石墙龛（油灯壁龛）
    add_box(bm_stone, -1.95, 0.25, 0.95, 0.55, 0.75, 1.1)
    # 主角：凿石马槽（考古实测一世纪犹大石槽约 1.15m x 0.62m x 0.52m，厚壁挖空）
    mx, my, mz = 0.0, -0.35, 0.20
    # 马槽底板与四面厚石壁
    add_box(bm_stone, mx, my, mz + 0.08, 1.25, 0.68, 0.16)
    add_box(bm_stone, mx, my - 0.27, mz + 0.34, 1.25, 0.14, 0.42)
    add_box(bm_stone, mx, my + 0.27, mz + 0.34, 1.25, 0.14, 0.42)
    add_box(bm_stone, mx - 0.55, my, mz + 0.34, 0.15, 0.42, 0.42)
    add_box(bm_stone, mx + 0.55, my, mz + 0.34, 0.15, 0.42, 0.42)
    # 马槽垫石底座
    add_box(bm_stone, mx - 0.42, my, mz + 0.02, 0.28, 0.58, 0.08)
    add_box(bm_stone, mx + 0.42, my, mz + 0.02, 0.28, 0.58, 0.08)
    finalize_mesh('bethlehem_stone_manger', bm_stone, m_stone, uv_scale=0.45)

    # 3. 橄榄木系畜木柱、木栅栏门与岩洞前木遮棚横梁
    bm_wood = bmesh.new()
    for sx in (-1.45, 1.45):
        add_cyl(bm_wood, sx, -2.75, 1.05, 0.08, 0.07, 1.9, 10)
    add_cyl(bm_wood, 0.0, -2.75, 1.92, 0.07, 0.07, 3.3, 10, ry=math.pi / 2)
    for px in (-1.0, -0.5, 0.5, 1.0):
        add_cyl(bm_wood, px, -2.35, 1.96, 0.04, 0.04, 1.1, 8, rx=math.pi / 2)
    # 洞内栓骡马木桩
    add_cyl(bm_wood, 1.45, 0.45, 0.72, 0.06, 0.05, 1.1, 10)
    finalize_mesh('bethlehem_olive_timber', bm_wood, m_wood, uv_scale=0.6)

    # 4. 石槽内金黄干草垫 + 地角草垛
    bm_straw = bmesh.new()
    bmesh.ops.create_uvsphere(bm_straw, u_segments=12, v_segments=8, radius=0.35,
        matrix=Matrix.Translation((0.0, -0.35, 0.56)) @ Matrix.Diagonal((1.35, 0.55, 0.35, 1.0)))
    bmesh.ops.create_uvsphere(bm_straw, u_segments=10, v_segments=6, radius=0.42,
        matrix=Matrix.Translation((1.35, -0.85, 0.32)) @ Matrix.Diagonal((1.1, 0.9, 0.55, 1.0)))
    finalize_mesh('bethlehem_hay_straw', bm_straw, m_straw, smooth=True, uv_scale=1.2)

    # 5. 陶土水罐与石龛小油灯
    bm_clay = bmesh.new()
    # 陶罐
    add_cyl(bm_clay, -1.45, -1.10, 0.42, 0.14, 0.22, 0.36, 14)
    add_cyl(bm_clay, -1.45, -1.10, 0.64, 0.22, 0.10, 0.16, 14)
    add_cyl(bm_clay, -1.45, -1.10, 0.76, 0.09, 0.11, 0.10, 14)
    # 岩壁油灯盏
    add_cyl(bm_clay, -1.65, 0.25, 1.42, 0.08, 0.10, 0.06, 12)
    finalize_mesh('bethlehem_terracotta_props', bm_clay, m_clay, smooth=True, uv_scale=1.5)

def main():
    out = parse_out_arg('public/models/bethlehem-manger-cave.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('BETHLEHEM_MANGER_CAVE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

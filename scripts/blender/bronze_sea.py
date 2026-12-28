"""铜海与十二铜牛底座（列王纪上 7:23–26）：Blender 无界面生成 → public/models/bronze-sea.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/bronze_sea.py -- --out public/models/bronze-sea.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。铜海直径 10 肘 = 4.50 m（半径 2.25 m），深 5 肘 = 2.25 m，立于 12 只面向四方的铜牛背上，总高约 3.8 m。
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

def gen_bronze_mat(name: str, patina: bool = False):
    S = 512
    rng = np.random.default_rng(401 if not patina else 402)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    brushed = 0.5 + 0.25 * np.sin(u * 80 * math.pi) + 0.25 * np.cos(v * 20 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.74, 0.49, 0.23]) if not patina else np.array([0.56, 0.42, 0.24])
    col = base[None, None, :] * (0.86 + 0.14 * brushed[..., None] + 0.08 * noise[..., None])
    if patina:
        pat = np.clip((noise - 0.65) * 2.5, 0, 1) * 0.25
        col = col * (1 - pat[..., None]) + np.array([0.24, 0.42, 0.34])[None, None, :] * pat[..., None]
    r = np.full((S, S), 0.28 if not patina else 0.38) + 0.08 * noise
    return build_pbr_mat(name, col, 0.3 * brushed + 0.2 * noise, r, 0.92)

def gen_stone_mat(name: str):
    S = 256
    rng = np.random.default_rng(403)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.82, 0.76, 0.65])[None, None, :] * (0.86 + 0.16 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.84), 0.0)

def gen_water_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    ripple = 0.5 + 0.5 * np.sin((u * 18 + v * 12) * math.pi) * np.cos((u * 10 - v * 16) * math.pi)
    col = np.array([0.09, 0.28, 0.34])[None, None, :] * (0.85 + 0.20 * ripple[..., None])
    return build_pbr_mat(name, col, 0.22 * ripple, np.full((S, S), 0.08), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.4):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = True, uv_scale: float = 0.4):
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

def add_ox(bm: bmesh.types.BMesh, x: float, y: float, z: float, yaw: float):
    """造型凝练的青铜公牛：臀部朝内、头角朝外，承托铜海（王上 7:25）"""
    rot = Matrix.Translation((x, y, z)) @ Matrix.Rotation(yaw, 4, 'Z')
    def part(lx, ly, lz, sx, sy, sz, rx=0.0):
        m = rot @ Matrix.Translation((lx, ly, lz)) @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
        bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    # 躯干（沿本地 +Y 朝外）
    part(0.0, 0.0, 0.72, 0.46, 0.92, 0.48)
    # 健壮肩峰 / 颈部
    part(0.0, 0.46, 0.84, 0.36, 0.34, 0.44, rx=-0.35)
    # 头颅
    part(0.0, 0.74, 0.88, 0.28, 0.36, 0.28, rx=0.25)
    # 一对弯曲铜角
    for sx in (-1, 1):
        m_horn = rot @ Matrix.Translation((sx * 0.22, 0.78, 1.04)) @ Matrix.Rotation(sx * 0.55, 4, 'Y')
        bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=8, radius1=0.045, radius2=0.014, depth=0.34, matrix=m_horn)
    # 四腿稳立台基
    for sx in (-0.15, 0.15):
        for sy in (-0.34, 0.32):
            part(sx, sy, 0.30, 0.12, 0.14, 0.60)

def build_basin_lathe(bm: bmesh.types.BMesh, z_base: float, r_max: float, depth: float, segs: int = 48):
    # 外轮廓 → 百合花翻口 → 内壁（厚度约 0.16m = 一掌宽，王上 7:26）
    wall_t = 0.15
    profile = [
        (0.01, z_base),
        (r_max * 0.58, z_base + depth * 0.04),
        (r_max * 0.85, z_base + depth * 0.24),
        (r_max * 0.98, z_base + depth * 0.55),
        (r_max * 1.00, z_base + depth * 0.86),
        (r_max * 1.10, z_base + depth * 1.00),  # 百合花外翻杯缘
        (r_max * 1.04, z_base + depth * 1.04),
        (r_max * 0.94, z_base + depth * 0.90),
        (r_max * 0.90, z_base + depth * 0.55),
        (r_max * 0.76, z_base + depth * 0.24),
        (r_max * 0.48, z_base + wall_t),
        (0.01, z_base + wall_t),
    ]
    rings = []
    for r, pz in profile:
        ring = []
        for i in range(segs):
            a = 2 * math.pi * i / segs
            ring.append(bm.verts.new((r * math.cos(a), r * math.sin(a), pz)))
        rings.append(ring)
    for k in range(len(rings) - 1):
        for i in range(segs):
            ni = (i + 1) % segs
            bm.faces.new((rings[k][i], rings[k][ni], rings[k + 1][ni], rings[k + 1][i]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_bronze = gen_bronze_mat('PolishedBronze', patina=False)
    m_oxen = gen_bronze_mat('PatinaBronzeOxen', patina=True)
    m_stone = gen_stone_mat('SeaPlinthStone')
    m_water = gen_water_mat('BasinWater')

    # 1. 圆形石台基（半径 2.9m，高 0.36m）
    bm_plinth = bmesh.new()
    bmesh.ops.create_cone(bm_plinth, cap_ends=True, cap_tris=False, segments=36,
        radius1=2.95, radius2=2.82, depth=0.36, matrix=Matrix.Translation((0, 0, 0.18)))
    finalize_mesh('sea_stone_plinth', bm_plinth, m_stone, smooth=True, uv_scale=0.3)

    # 2. 十二只铜牛（每面 3 只，共 4 组面向东/南/西/北，王上 7:25）
    bm_oxen = bmesh.new()
    ox_z = 0.36
    ring_r = 1.68
    for g in range(4):
        base_ang = g * (math.pi / 2)
        for sub in (-0.36, 0.0, 0.36):
            ang = base_ang + sub * 0.85
            ox = ring_r * math.cos(ang)
            oy = ring_r * math.sin(ang)
            # 公牛局部 +Y 朝外，绕 Z 旋转 ang - pi/2
            add_ox(bm_oxen, ox, oy, ox_z, base_ang - math.pi / 2 + sub * 0.25)
    finalize_mesh('sea_twelve_oxen', bm_oxen, m_oxen, smooth=False, uv_scale=0.9)

    # 3. 铜海大盆（直径 10 肘 = 4.5m → R = 2.25m，深 5 肘 = 2.25m）与两行野瓜环饰（王上 7:24）
    bm_basin = bmesh.new()
    basin_z = 1.42
    R, D = 5 * CUBIT, 5 * CUBIT
    build_basin_lathe(bm_basin, basin_z, R, D, segs=48)
    # 两行环绕野瓜球饰（每圈 36 颗）
    for row_frac, rad_scale in ((0.68, 0.99), (0.78, 1.00)):
        kz = basin_z + D * row_frac
        kr = R * rad_scale
        for i in range(36):
            a = 2 * math.pi * i / 36
            bmesh.ops.create_uvsphere(bm_basin, u_segments=8, v_segments=6, radius=0.095,
                matrix=Matrix.Translation((kr * math.cos(a), kr * math.sin(a), kz)))
    finalize_mesh('sea_bronze_basin', bm_basin, m_bronze, smooth=True, uv_scale=0.35)

    # 4. 盆内清水面
    bm_water = bmesh.new()
    bmesh.ops.create_cone(bm_water, cap_ends=True, cap_tris=False, segments=36,
        radius1=R * 0.90, radius2=R * 0.90, depth=0.08, matrix=Matrix.Translation((0, 0, basin_z + D * 0.84)))
    finalize_mesh('sea_water_surface', bm_water, m_water, smooth=True, uv_scale=0.4)

def main():
    out = parse_out_arg('public/models/bronze-sea.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('BRONZE_SEA_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

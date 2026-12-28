"""耶路撒冷毕士大双池与五道石柱廊（约翰福音 5:2 / 耶路撒冷考古遗址）：Blender 无界面生成 → public/models/pool-bethesda.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/pool_bethesda.py -- --out public/models/pool-bethesda.glb
比例：1 场景单位 = 1 米。缩尺地标建筑群 18 m × 24 m × 高 5.2 m，南北双水池、池底台阶与环绕四周及中央隔堤的五道敞廊柱列。
朝向：正面（南池立面）朝 Blender -Y（glTF Y-up +Z）。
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
    nrm = np.stack([-gx * 4.2, -gy * 4.2, np.ones_like(height)], axis=2)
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

def gen_jerusalem_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(1301)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.055, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.03, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.89, 0.82, 0.69])[None, None, :] * (0.88 + 0.10 * (1 - seam[..., None]) - 0.07 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.1 * noise, np.full((S, S), 0.76), 0.0)

def gen_pool_water_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    wave = 0.5 + 0.25 * np.sin(u * 26 + v * 12) + 0.25 * np.cos(v * 30 - u * 10)
    col = np.array([0.14, 0.36, 0.38])[None, None, :] * (0.86 + 0.20 * wave[..., None])
    return build_pbr_mat(name, col, 0.12 * wave, np.full((S, S), 0.10), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(1302)
    u = np.linspace(0, 1, S)[None, :]
    rib = 0.5 + 0.5 * np.sin(u * 26 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.69, 0.35, 0.22])[None, None, :] * (0.86 + 0.14 * rib[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * rib - 0.1 * noise, np.full((S, S), 0.78), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.16):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.16):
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

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_column(bm, cx, cy, z_base, h=3.1, r=0.22):
    add_box(bm, cx, cy, z_base + 0.12, 0.58, 0.58, 0.24)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=14, radius1=r, radius2=r * 0.88, depth=h - 0.48,
        matrix=Matrix.Translation((cx, cy, z_base + 0.24 + (h - 0.48) / 2)))
    add_box(bm, cx, cy, z_base + h - 0.12, 0.62, 0.62, 0.24)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_jerusalem_stone_mat('BethesdaJerusalemStone')
    m_water = gen_pool_water_mat('BethesdaPoolWater')
    m_roof = gen_terracotta_mat('BethesdaRoofTiles')

    # 1. 石砌基台、双池护岸、下池石阶与五道柱廊（4道外廊 + 1道中央隔堤柱廊）
    bm_stone = bmesh.new()
    W, L = 18.0, 24.0
    # 底层基座与池底石板
    add_box(bm_stone, 0, 0, 0.20, W + 0.8, L + 0.8, 0.40)
    # 东、西两侧宽阔石廊堤（各宽 2.6m，高 1.50m）
    add_box(bm_stone, -W / 2 + 1.3, 0, 0.95, 2.6, L, 1.10)
    add_box(bm_stone, W / 2 - 1.3, 0, 0.95, 2.6, L, 1.10)
    # 南、北两端石廊堤（各长 2.6m，高 1.50m）
    add_box(bm_stone, 0, -L / 2 + 1.3, 0.95, W - 5.2, 2.6, 1.10)
    add_box(bm_stone, 0, L / 2 - 1.3, 0.95, W - 5.2, 2.6, 1.10)
    # 第五道柱廊所在的中央隔堤（将大池分为南北双池，宽 2.8m）
    add_box(bm_stone, 0, 0, 0.95, W - 5.2, 2.8, 1.10)

    # 双池池内下水台阶（北池、南池西侧各4级阶梯）
    for py_center in (-5.4, 5.4):
        for s in range(4):
            add_box(bm_stone, -W / 2 + 2.6 + (s + 0.5) * 0.35, py_center, 0.45 + (3 - s) * 0.22, 0.36, 7.6, 0.24)

    # 外围四面围墙矮壁与柱廊立柱
    top_z = 1.50
    # 南北柱廊（各5根石柱）
    for iy in (-L / 2 + 2.1, L / 2 - 2.1):
        for ix in range(-2, 3):
            add_column(bm_stone, ix * 3.1, iy, top_z, h=3.1, r=0.21)
    # 东西柱廊（各6根石柱，避开南北角交汇）
    for ix in (-W / 2 + 2.1, W / 2 - 2.1):
        for iy in (-6.8, -3.4, 0.0, 3.4, 6.8):
            add_column(bm_stone, ix, iy, top_z, h=3.1, r=0.21)
    # 第五道柱廊（中央隔堤双排5对柱子，极具辨识度的“五个廊子”标志）
    for ix in range(-2, 3):
        add_column(bm_stone, ix * 2.8, -0.95, top_z, h=3.1, r=0.20)
        add_column(bm_stone, ix * 2.8, 0.95, top_z, h=3.1, r=0.20)

    # 柱顶石过梁檐口（Entablature）
    beam_z = top_z + 3.25
    add_box(bm_stone, -W / 2 + 1.3, 0, beam_z, 2.5, L, 0.36)
    add_box(bm_stone, W / 2 - 1.3, 0, beam_z, 2.5, L, 0.36)
    add_box(bm_stone, 0, -L / 2 + 1.3, beam_z, W - 5.0, 2.5, 0.36)
    add_box(bm_stone, 0, L / 2 - 1.3, beam_z, W - 5.0, 2.5, 0.36)
    add_box(bm_stone, 0, 0, beam_z, W - 5.0, 2.6, 0.36)
    finalize_mesh('bethesda_limestone_porticoes', bm_stone, m_stone, smooth=True, uv_scale=0.14)

    # 2. 南、北双水池水面
    bm_water = bmesh.new()
    add_box(bm_water, 0, -5.4, 1.05, W - 5.2, 8.0, 0.08)
    add_box(bm_water, 0, 5.4, 1.05, W - 5.2, 8.0, 0.08)
    finalize_mesh('bethesda_twin_pools_water', bm_water, m_water, smooth=True, uv_scale=0.25)

    # 3. 五道柱廊红陶瓦屋顶
    bm_roof = bmesh.new()
    rz = top_z + 3.60
    add_box(bm_roof, -W / 2 + 1.3, 0, rz, 2.8, L + 0.4, 0.34)
    add_box(bm_roof, W / 2 - 1.3, 0, rz, 2.8, L + 0.4, 0.34)
    add_box(bm_roof, 0, -L / 2 + 1.3, rz, W - 4.8, 2.8, 0.34)
    add_box(bm_roof, 0, L / 2 - 1.3, rz, W - 4.8, 2.8, 0.34)
    # 中央第五柱廊双坡顶脊
    add_box(bm_roof, 0, 0, rz + 0.08, W - 4.8, 2.9, 0.46)
    finalize_mesh('bethesda_terracotta_roofs', bm_roof, m_roof, uv_scale=0.22)

def main():
    out = parse_out_arg('public/models/pool-bethesda.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('POOL_BETHESDA_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

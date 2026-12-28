"""迦密山十二天然石块筑坛、木柴与环形蓄水沟（列王纪上 18:30–38）：Blender 无界面生成 → public/models/carmel-altar.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/carmel_altar.py -- --out public/models/carmel-altar.glb
比例：1 场景单位 = 1 米。山巅岩盘直径约 7.2 m，外围环形深水沟直径约 4.6 m（注满清水），中央由 12 块未经雕琢天然大石砌成石坛，顶置交叉木柴与祭牲石台。
朝向：正面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_limestone_mat(name: str, wet: bool = False):
    S = 512
    rng = np.random.default_rng(711 if not wet else 712)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    strata = 0.5 + 0.5 * np.sin((v * 14 + np.sin(u * 8)) * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.74, 0.70, 0.62]) if not wet else np.array([0.52, 0.50, 0.45])
    col = base[None, None, :] * (0.82 + 0.18 * strata[..., None] - 0.10 * noise[..., None])
    r = np.full((S, S), 0.88 if not wet else 0.34) + 0.08 * noise
    return build_pbr_mat(name, col, 0.45 * strata + 0.35 * noise, r, 0.0)

def gen_water_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    ripple = 0.5 + 0.5 * np.sin((u * 18 + v * 12) * math.pi) * np.cos((u * 10 - v * 16) * math.pi)
    col = np.array([0.10, 0.30, 0.36])[None, None, :] * (0.85 + 0.20 * ripple[..., None])
    return build_pbr_mat(name, col, 0.18 * ripple, np.full((S, S), 0.06), 0.0)

def gen_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(713)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 18) * 3)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.36, 0.22, 0.12])[None, None, :] * (0.82 + 0.20 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * grain, np.full((S, S), 0.48), 0.0)

def gen_scrub_mat(name: str):
    S = 128
    rng = np.random.default_rng(714)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.26, 0.34, 0.20])[None, None, :] * (0.82 + 0.24 * noise[..., None])
    return build_pbr_mat(name, col, 0.5 * noise, np.full((S, S), 0.90), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.5):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.5):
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

def add_rough_boulder(bm: bmesh.types.BMesh, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float, seed: int):
    rng = np.random.default_rng(seed)
    res = bmesh.ops.create_icosphere(bm, subdivisions=1, radius=0.5)
    rot = Matrix.Rotation(float(rng.uniform(0, 6.28)), 4, 'Z')
    for v in res['verts']:
        jitter = 0.80 + 0.38 * float(rng.random())
        p = (rot @ Matrix.Diagonal((sx * jitter, sy * jitter, sz * (0.85 + 0.25 * float(rng.random())), 1.0))) @ v.co
        v.co = (p.x + cx, p.y + cy, p.z + cz)

def add_annular_ring(bm: bmesh.types.BMesh, r_in: float, r_out: float, z_bot: float, z_top: float, segs: int = 36):
    b_in, b_out, t_in, t_out = [], [], [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        b_in.append(bm.verts.new((r_in * ca, r_in * sa, z_bot)))
        b_out.append(bm.verts.new((r_out * ca, r_out * sa, z_bot)))
        t_in.append(bm.verts.new((r_in * ca, r_in * sa, z_top)))
        t_out.append(bm.verts.new((r_out * ca, r_out * sa, z_top)))
    for i in range(segs):
        ni = (i + 1) % segs
        bm.faces.new((t_in[i], t_out[i], t_out[ni], t_in[ni]))
        bm.faces.new((b_out[i], b_in[i], b_in[ni], b_out[ni]))
        bm.faces.new((b_out[i], b_out[ni], t_out[ni], t_out[i]))
        bm.faces.new((b_in[ni], b_in[i], t_in[i], t_in[ni]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_rock = gen_limestone_mat('CarmelLimestone', wet=False)
    m_wet_stone = gen_limestone_mat('CarmelWetAltarStones', wet=True)
    m_water = gen_water_mat('TrenchWater')
    m_wood = gen_wood_mat('SoakedAltarWood')
    m_scrub = gen_scrub_mat('CarmelScrub')

    # 1. 迦密山巅岩盘（外环平台 + 环形蓄水沟槽底与中心坛台）
    bm_ground = bmesh.new()
    # 底层整块岩盘
    bmesh.ops.create_cone(bm_ground, cap_ends=True, cap_tris=False, segments=36, radius1=3.75, radius2=3.45, depth=0.34,
        matrix=Matrix.Translation((0, 0, -0.17)))
    # 蓄水沟外围山岩环圈（沟内径 1.55m, 外径 2.45m, 岩埂外径 3.45m）
    add_annular_ring(bm_ground, 2.38, 3.45, 0.0, 0.24, segs=36)
    # 中央石坛承台（半径 1.52m, 高 0.24m，使水沟下凹 0.24m 深）
    bmesh.ops.create_cone(bm_ground, cap_ends=True, cap_tris=False, segments=28, radius1=1.55, radius2=1.45, depth=0.24,
        matrix=Matrix.Translation((0, 0, 0.12)))
    # 沟沿挖出的碎石堆土埂
    for k in range(18):
        a = 2 * math.pi * k / 18 + 0.1
        add_rough_boulder(bm_ground, 2.55 * math.cos(a), 2.55 * math.sin(a), 0.24, 0.42, 0.36, 0.20, 800 + k)
    finalize_mesh('carmel_limestone_summit', bm_ground, m_rock, smooth=False, uv_scale=0.45)

    # 2. 环形蓄水沟注满清水（王上 18:35 “水就流在坛的四围，沟里也满了水”）
    bm_water = bmesh.new()
    add_annular_ring(bm_water, 1.52, 2.42, 0.01, 0.17, segs=36)
    finalize_mesh('carmel_water_trench', bm_water, m_water, smooth=True, uv_scale=0.8)

    # 3. 十二块天然粗石筑坛（按以色列十二支派数目取 12 块石，浇透清水微湿反光）
    bm_altar = bmesh.new()
    # 下层 6 块大粗石环列（z ≈ 0.46m）
    for i in range(6):
        a = 2 * math.pi * i / 6
        add_rough_boulder(bm_altar, 0.72 * math.cos(a), 0.72 * math.sin(a), 0.46, 0.78, 0.74, 0.52, 900 + i)
    # 上层 6 块大粗石交错压缝叠砌（z ≈ 0.84m），加中央填石构成稳固平台
    for i in range(6):
        a = 2 * math.pi * (i + 0.5) / 6
        add_rough_boulder(bm_altar, 0.58 * math.cos(a), 0.58 * math.sin(a), 0.82, 0.72, 0.68, 0.46, 910 + i)
    # 坛心平石垫面承托木柴
    bmesh.ops.create_cone(bm_altar, cap_ends=True, cap_tris=False, segments=12, radius1=0.72, radius2=0.66, depth=0.35,
        matrix=Matrix.Translation((0, 0, 0.84)))
    finalize_mesh('carmel_twelve_stones_altar', bm_altar, m_wet_stone, smooth=False, uv_scale=0.8)

    # 4. 坛上整齐摆好的劈柴木堆（王上 18:33）
    bm_wood = bmesh.new()
    for layer in range(3):
        lz = 1.09 + layer * 0.105
        rot = (layer % 2) * (math.pi / 2)
        for k in range(5):
            off = -0.36 + k * 0.18
            m = Matrix.Translation((0, 0, lz)) @ Matrix.Rotation(rot, 4, 'Z') @ Matrix.Translation((0, off, 0)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
            bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=8, radius1=0.056, radius2=0.050, depth=1.08, matrix=m)
    finalize_mesh('carmel_sacrificial_wood', bm_wood, m_wood, smooth=True, uv_scale=1.4)

    # 5. 迦密山地中海岩隙灌丛点缀
    bm_scrub = bmesh.new()
    for i, (px, py) in enumerate([(-2.85, -1.2), (2.75, -1.45), (-2.60, 1.85), (2.80, 1.55), (0.3, 3.0)]):
        add_rough_boulder(bm_scrub, px, py, 0.34, 0.45, 0.42, 0.28, 950 + i)
    finalize_mesh('carmel_scrub', bm_scrub, m_scrub, smooth=False, uv_scale=1.2)

def main():
    out = parse_out_arg('public/models/carmel-altar.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('CARMEL_ALTAR_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

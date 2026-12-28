"""会幕包金香坛与四角+扛杠（出埃及记 30:1–6）：Blender 无界面生成 → public/models/golden-incense-altar.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/golden_incense_altar.py -- --out public/models/golden-incense-altar.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。坛身方 1×1 肘 = 0.45×0.45 m，高 2 肘 = 0.90 m，含四角总高 ~1.06 m，扛杠长 1.48 m。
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
    rng = np.random.default_rng(501 if warm_shift == 1.0 else 502)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 64 * math.pi + np.sin(v * 28)) * np.cos(v * 64 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.97, 0.78 * warm_shift, 0.23])[None, None, :] * (0.90 + 0.12 * hammer[..., None] + 0.06 * noise[..., None])
    h = 0.35 * hammer + 0.22 * noise
    r = np.clip(0.17 + 0.08 * (1 - hammer) + 0.04 * noise, 0.06, 0.45)
    return build_pbr_mat(name, col, h, r, 0.98)

def gen_acacia_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(503)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 18) * 3)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.42, 0.24, 0.12])[None, None, :] * (0.84 + 0.20 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.65), 0.0)

def gen_incense_ember_mat(name: str):
    S = 256
    rng = np.random.default_rng(504)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    glow = np.clip((noise - 0.55) * 2.2, 0, 1)
    ash = np.array([0.32, 0.28, 0.26])[None, None, :]
    ember = np.array([0.95, 0.42, 0.10])[None, None, :]
    col = ash * (1 - glow[..., None]) + ember * glow[..., None]
    return build_pbr_mat(name, col, 0.5 * noise, np.full((S, S), 0.85), 0.0)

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

def add_horn(bm, sx: int, sy: int, base_x: float, base_y: float, base_z: float):
    # 出 30:2 四角与坛接连一块：从角部向上外弯收尖
    segs = 7
    rings = []
    for k in range(segs + 1):
        t = k / segs
        r = 0.032 * (1.0 - 0.78 * t) + 0.004
        px = base_x + sx * 0.038 * math.sin(t * math.pi * 0.72)
        py = base_y + sy * 0.038 * math.sin(t * math.pi * 0.72)
        pz = base_z + 0.145 * (t ** 0.85)
        ring = []
        for j in range(10):
            a = 2 * math.pi * j / 10
            ring.append(bm.verts.new((px + r * math.cos(a), py + r * math.sin(a), pz)))
        rings.append(ring)
    for k in range(segs):
        for j in range(10):
            nj = (j + 1) % 10
            bm.faces.new((rings[k][j], rings[k][nj], rings[k + 1][nj], rings[k + 1][j]))
    bm.faces.new(rings[-1])
    bm.faces.new(list(reversed(rings[0])))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_gold = gen_hammered_gold_mat('IncenseAltarGold', 1.0)
    m_gold_trim = gen_hammered_gold_mat('IncenseAltarTrim', 0.93)
    m_acacia = gen_acacia_wood_mat('AcaciaCore')
    m_ember = gen_incense_ember_mat('FrankincenseEmbers')

    W, H = 1.0 * CUBIT, 2.0 * CUBIT  # 0.45m x 0.45m x 0.90m

    # 1. 包金坛身、阶梯底座、四面框线、金牙边与四角
    bm_altar = bmesh.new()
    # 两级阶梯底座与四足角垫
    add_box(bm_altar, 0, 0, 0.025, W + 0.07, W + 0.07, 0.05)
    add_box(bm_altar, 0, 0, 0.068, W + 0.035, W + 0.035, 0.038)
    # 主立方坛身（出 30:2）
    add_box(bm_altar, 0, 0, 0.087 + (H - 0.12) / 2, W, W, H - 0.12)
    # 四面沉雕框线嵌板
    for sy in (-1, 1):
        add_box(bm_altar, 0, sy * (W / 2 + 0.007), H * 0.50, W - 0.10, 0.014, H - 0.28)
    for sx in (-1, 1):
        add_box(bm_altar, sx * (W / 2 + 0.007), 0, H * 0.50, 0.014, W - 0.10, H - 0.28)
    # 坛顶四围金牙边（出 30:3）
    add_box(bm_altar, 0, 0, H - 0.032, W + 0.055, W + 0.055, 0.048)
    add_box(bm_altar, 0, 0, H - 0.004, W + 0.025, W + 0.025, 0.020)
    # 顶面烧香台框边
    for sy in (-1, 1):
        add_box(bm_altar, 0, sy * (W / 2 - 0.02), H + 0.012, W + 0.01, 0.045, 0.030)
    for sx in (-1, 1):
        add_box(bm_altar, sx * (W / 2 - 0.02), 0, H + 0.012, 0.045, W - 0.07, 0.030)
    # 四角（出 30:2）
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_horn(bm_altar, sx, sy, sx * (W / 2 - 0.022), sy * (W / 2 - 0.022), H + 0.020)
    # 牙边以下两旁金环（出 30:4）
    ring_z = H - 0.125
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_torus(bm_altar, sx * (W / 2 - 0.075), sy * (W / 2 + 0.034), ring_z, 0.036, 0.010)
    finalize_mesh('incense_altar_gold_body', bm_altar, m_gold, smooth=True, uv_scale=1.8)

    # 2. 顶部精金香炉盘与饰带
    bm_pan = bmesh.new()
    bmesh.ops.create_cone(bm_pan, cap_ends=True, cap_tris=False, segments=24, radius1=0.14, radius2=0.165, depth=0.032,
        matrix=Matrix.Translation((0, 0, H + 0.018)))
    finalize_mesh('incense_altar_pan', bm_pan, m_gold_trim, smooth=True, uv_scale=2.2)

    # 3. 炉盘内乳香与炭火余烬
    bm_incense = bmesh.new()
    bmesh.ops.create_cone(bm_incense, cap_ends=True, cap_tris=False, segments=20, radius1=0.135, radius2=0.03, depth=0.045,
        matrix=Matrix.Translation((0, 0, H + 0.042)))
    finalize_mesh('incense_altar_embers', bm_incense, m_ember, smooth=True, uv_scale=3.0)

    # 4. 两根皂荚木包金扛杠（出 30:5）
    bm_poles = bmesh.new()
    pole_len = 1.48
    for sy in (-1, 1):
        py = sy * (W / 2 + 0.034)
        bmesh.ops.create_cone(
            bm_poles, cap_ends=True, cap_tris=False, segments=14,
            radius1=0.019, radius2=0.019, depth=pole_len,
            matrix=Matrix.Translation((0, py, ring_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        )
        for sx in (-1, 1):
            add_box(bm_poles, sx * (pole_len / 2 + 0.012), py, ring_z, 0.024, 0.042, 0.042)
    finalize_mesh('incense_altar_poles', bm_poles, m_acacia, smooth=True, uv_scale=2.2)

def main():
    out = parse_out_arg('public/models/golden-incense-altar.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('GOLDEN_INCENSE_ALTAR_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

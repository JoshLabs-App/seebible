"""一世纪罗马双桅运粮大船（使徒行传 27:6–44）：Blender 无界面生成 → public/models/roman-grain-ship.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/roman_grain_ship.py -- --out public/models/roman-grain-ship.glb
比例：1 场景单位 = 1 米。亚历山大运粮船实尺：船长 36.0 m × 船宽 9.6 m × 船深 4.8 m，高耸主桅（20.5 m）+ 倾斜前桅 artemon（徒 27:40）+ 天鹅颈船尾饰 + 双侧舵桨 + 船尾四锚（徒 27:29）。
朝向：船首朝 Blender +X，左/右舷沿 ±Y。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

L, W, H = 36.0, 9.6, 4.6
HALF_L, HALF_W = L / 2, W / 2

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

def gen_roman_hull_mat(name: str):
    TW, TH = 1024, 512
    rng = np.random.default_rng(1101)
    u = np.linspace(0, 1, TW)[None, :]
    v = np.linspace(0, 1, TH)[:, None]
    PLANKS = 20
    row = np.floor(v * PLANKS)
    fv = v * PLANKS - row
    seam = np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1)
    grain = 0.5 + 0.5 * np.sin(u * 420 + np.sin(v * 90 + row * 2) * 3)
    noise = rng.random((TH // 4, TW // 4)).repeat(4, 0).repeat(4, 1)
    # 罗马商船：上部赭红/松木舷墙 + 下部铅皮/松焦油防蛀船底
    upper = np.array([0.56, 0.34, 0.20])[None, None, :]
    ochre_band = np.clip((v - 0.72) / 0.06, 0, 1) * np.clip((0.90 - v) / 0.04, 0, 1)
    tar_lower = np.clip((0.36 - v) / 0.05, 0, 1)
    col = upper * (0.85 + 0.14 * grain[..., None] - 0.08 * noise[..., None])
    col = col * (1 - 0.35 * ochre_band[..., None]) + np.array([0.68, 0.22, 0.14])[None, None, :] * (0.35 * ochre_band[..., None])
    col = col * (1 - 0.80 * tar_lower[..., None]) + np.array([0.14, 0.13, 0.12])[None, None, :] * (0.80 * tar_lower[..., None])
    col = col * (1 - 0.65 * seam[..., None])
    h = (1 - seam) * (0.65 + 0.2 * grain) - 0.1 * noise
    r = np.clip(0.74 - 0.15 * tar_lower, 0.30, 0.92)
    return build_pbr_mat(name, col, h, r, 0.0, double_sided=True)

def gen_solid_mat(name: str, rgb, rough_val: float, metallic: float, seed: int, double_sided: bool = False):
    S = 256
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    weave = 0.5 + 0.25 * np.sin(u * 100 * math.pi) + 0.25 * np.cos(v * 60 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(rgb)[None, None, :] * (0.88 + 0.14 * weave[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * weave + 0.2 * noise, np.full((S, S), rough_val), metallic, double_sided)

def hull_beam(x: float) -> float:
    ax, flat = abs(x), HALF_L * 0.26
    if ax <= flat:
        return 1.0
    t = min(1.0, (ax - flat) / (HALF_L - flat))
    return max(0.04, math.cos(t * math.pi * 0.485) ** 0.68)

def hull_sheer(x: float) -> float:
    t = x / HALF_L
    return 0.95 * (t ** 2) + (0.65 * (-t) if t < 0 else 0.20 * t)

def build_hull(m_hull):
    xs, vs = 56, 20
    verts, faces, uvs = [], [], []
    for ix in range(xs + 1):
        x = -HALF_L + L * ix / xs
        bw = HALF_W * hull_beam(x)
        lift = hull_sheer(x)
        for iv in range(vs * 2 + 1):
            sv = (iv / vs) - 1.0
            av = abs(sv)
            sgn = -1.0 if sv < 0 else 1.0
            # 圆腹商船剖面
            y = sgn * bw * math.sin(av * math.pi * 0.52) ** 0.78
            z = (av ** 1.55) * (H + lift)
            verts.append((x, y, z))
            uvs.append(((x + HALF_L) / L, av))
    row_len = vs * 2 + 1
    for ix in range(xs):
        for iv in range(row_len - 1):
            a = ix * row_len + iv
            b = (ix + 1) * row_len + iv
            faces.append((a, b, b + 1, a + 1))
    me = bpy.data.meshes.new('roman_grain_hull')
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    me.shade_smooth()
    me.materials.append(m_hull)
    ob = bpy.data.objects.new('roman_grain_hull', me)
    bpy.context.scene.collection.objects.link(ob)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.25):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.25):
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

def add_sail_sheet(bm, x_mast: float, z_bot: float, z_top: float, half_w: float, billow: float):
    # 鼓风微胀的横帆（四角略收、中心向前鼓起）
    nx, nz = 10, 8
    grid = []
    for iz in range(nz + 1):
        vz = iz / nz
        z = z_bot + vz * (z_top - z_bot)
        row = []
        for ix in range(nx + 1):
            vx = (ix / nx) * 2.0 - 1.0  # -1 .. +1
            y = vx * half_w
            x = x_mast + billow * math.cos(vx * math.pi * 0.5) * math.sin(vz * math.pi)
            row.append(bm.verts.new((x, y, z)))
        grid.append(row)
    for iz in range(nz):
        for ix in range(nx):
            bm.faces.new((grid[iz][ix], grid[iz][ix + 1], grid[iz + 1][ix + 1], grid[iz + 1][ix]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_hull = gen_roman_hull_mat('RomanHullTimber')
    m_deck = gen_solid_mat('RomanDeckTimber', [0.46, 0.31, 0.18], 0.78, 0.0, 1102)
    m_sail = gen_solid_mat('RomanLinenSail', [0.89, 0.85, 0.75], 0.86, 0.0, 1103, double_sided=True)
    m_iron = gen_solid_mat('IronAnchors', [0.24, 0.24, 0.26], 0.45, 0.85, 1104)

    # 1. 深腹罗马木壳（36×9.6×4.6 m）
    build_hull(m_hull)

    # 2. 甲板、舱盖、船尾阁楼、天鹅颈船尾饰、双侧舵桨、双桅杆
    bm_wood = bmesh.new()
    # 主甲板（分前后舱面）
    add_box(bm_wood, 0, 0, 3.85, L * 0.88, W * 0.84, 0.25)
    # 货舱口盖板与堆放小麦木桶/双耳陶罐箱
    add_box(bm_wood, 2.0, 0, 4.25, 7.5, 4.4, 0.65)
    # 船尾舱楼（Stern Cabin，徒 27 保罗与百夫长驻所）
    add_box(bm_wood, -12.2, 0, 5.4, 7.2, 5.8, 2.6)
    add_box(bm_wood, -12.2, 0, 6.85, 7.6, 6.2, 0.35)
    # 高耸弯曲船尾天鹅颈饰（Aplustre / Goose-neck）
    for k in range(5):
        ang = k * 0.26
        add_box(bm_wood, -17.6 - k * 0.45, 0, 5.6 + k * 0.95, 0.45, 0.42, 1.35, ry=-0.35 + ang)
    # 双侧大型船尾舵桨（徒 27:40 解开舵绳）
    for sy in (-1, 1):
        add_box(bm_wood, -14.8, sy * 4.5, 2.5, 0.28, 0.22, 6.2, rx=sy * 0.22, ry=0.45)
        add_box(bm_wood, -16.5, sy * 5.0, 0.5, 1.25, 0.14, 2.6, rx=sy * 0.22, ry=0.45)

    # 中主桅（Mainmast，高 20.5m）与横帆桁
    bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=14, radius1=0.36, radius2=0.18, depth=20.5,
        matrix=Matrix.Translation((0.5, 0, 14.0)))
    bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=12, radius1=0.18, radius2=0.12, depth=15.5,
        matrix=Matrix.Translation((0.8, 0, 18.6)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    # 前斜桅（Artemon，徒 27:40 拉起头篷）
    bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=12, radius1=0.22, radius2=0.12, depth=12.5,
        matrix=Matrix.Translation((14.2, 0, 8.8)) @ Matrix.Rotation(0.55, 4, 'Y'))
    bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=10, radius1=0.12, radius2=0.09, depth=8.2,
        matrix=Matrix.Translation((16.5, 0, 12.0)) @ Matrix.Rotation(math.pi / 2, 4, 'X'))
    finalize_mesh('roman_deck_masts_rudders', bm_wood, m_deck, uv_scale=0.25)

    # 3. 鼓风主横帆 + 前桅小斜帆（artemon）
    bm_sail = bmesh.new()
    add_sail_sheet(bm_sail, 1.0, 7.6, 18.4, 7.2, 2.4)
    add_sail_sheet(bm_sail, 16.5, 6.2, 11.8, 3.8, 1.2)
    finalize_mesh('roman_squaresails', bm_sail, m_sail, smooth=True, uv_scale=0.35)

    # 4. 船尾四个大铁锚（徒 27:29 从船尾抛下四个锚）
    bm_anchors = bmesh.new()
    for sx in (-13.6, -15.4):
        for sy in (-1, 1):
            ax, ay, az = sx, sy * 3.8, 4.4
            add_box(bm_anchors, ax, ay, az, 0.14, 0.14, 1.6)
            add_box(bm_anchors, ax, ay, az + 0.65, 0.95, 0.12, 0.12)
            add_box(bm_anchors, ax, ay, az - 0.72, 1.05, 0.12, 0.22)
    finalize_mesh('roman_four_anchors', bm_anchors, m_iron, uv_scale=1.0)

def main():
    out = parse_out_arg('public/models/roman-grain-ship.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('ROMAN_GRAIN_SHIP_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

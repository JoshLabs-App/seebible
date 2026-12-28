"""1986 出土一世纪加利利古渔船（马可福音 4:35–41 / 吉诺萨尔遗址）：Blender 无界面生成 → public/models/galilee-boat.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/galilee_boat.py -- --out public/models/galilee-boat.glb
比例：1 场景单位 = 1 米。实测考古尺寸：船长 8.20 m × 船宽 2.30 m × 船深 1.25 m（雪松船板 + 橡木船肋）。
朝向：船首朝 Blender +X，左/右舷沿 ±Y。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

L, W, H = 8.20, 2.30, 1.22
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

def gen_planked_wood_mat(name: str, base_rgb, wet_bottom: bool = False):
    TW, TH = 1024, 512
    rng = np.random.default_rng(701 if wet_bottom else 702)
    u = np.linspace(0, 1, TW)[None, :]
    v = np.linspace(0, 1, TH)[:, None]
    PLANKS = 14
    row = np.floor(v * PLANKS)
    fv = v * PLANKS - row
    seam = np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1)
    grain = 0.5 + 0.5 * np.sin(u * 380 + np.sin(v * 80 + row * 2) * 3)
    noise = rng.random((TH // 4, TW // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(base_rgb)[None, None, :] * (0.82 + 0.14 * grain[..., None] - 0.10 * noise[..., None])
    pitch = np.array([0.14, 0.10, 0.07])[None, None, :]
    col = col * (1 - 0.72 * seam[..., None]) + pitch * (0.72 * seam[..., None])
    if wet_bottom:
        wet = np.clip((0.36 - v) / 0.08, 0, 1)
        col = col * (1 - 0.42 * wet[..., None]) + pitch * (0.42 * wet[..., None])
    h = (1 - seam) * (0.65 + 0.2 * grain) - 0.1 * noise
    r = np.clip(0.76 - (0.14 if wet_bottom else 0.0) * (1 - v), 0.25, 0.95)
    return build_pbr_mat(name, col, h, r, 0.0, double_sided=True)

def gen_cloth_mat(name: str, rgb, seed: int):
    S = 256
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    weave = 0.5 + 0.25 * np.sin(u * 140 * math.pi) + 0.25 * np.sin(v * 140 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(rgb)[None, None, :] * (0.86 + 0.12 * weave[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * weave, np.full((S, S), 0.88), 0.0, double_sided=True)

def hull_beam(x: float) -> float:
    ax, flat = abs(x), HALF_L * 0.28
    if ax <= flat:
        return 1.0
    t = min(1.0, (ax - flat) / (HALF_L - flat))
    return max(0.03, math.cos(t * math.pi * 0.49) ** 0.78)

def hull_sheer(x: float) -> float:
    # 船首微翘，船尾稍高
    t = x / HALF_L
    return 0.16 * (t ** 2) + (0.08 * (-t) if t < 0 else 0.04 * t)

def build_hull_shell(m_hull):
    xs, vs = 48, 16
    verts, faces, uvs = [], [], []
    # 单张完整双舷平底弧腹船壳：v ∈ [-1, 1]，0 为龙骨底中心，±1 为左/右舷缘
    for ix in range(xs + 1):
        x = -HALF_L + L * ix / xs
        bw = HALF_W * hull_beam(x)
        lift = hull_sheer(x)
        for iv in range(vs * 2 + 1):
            sv = (iv / vs) - 1.0  # -1 .. +1
            av = abs(sv)
            sgn = -1.0 if sv < 0 else 1.0
            # 平底微弧（加利利浅水搁浅船型特征）
            y = sgn * bw * math.sin(av * math.pi * 0.5) ** 0.72
            z = (av ** 1.75) * (H + lift)
            verts.append((x, y, z))
            uvs.append(((x + HALF_L) / L, av))
    row_len = vs * 2 + 1
    for ix in range(xs):
        for iv in range(row_len - 1):
            a = ix * row_len + iv
            b = (ix + 1) * row_len + iv
            c = b + 1
            d = a + 1
            faces.append((a, b, c, d))
    me = bpy.data.meshes.new('galilee_hull_planks')
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    me.shade_smooth()
    me.materials.append(m_hull)
    ob = bpy.data.objects.new('galilee_hull_planks', me)
    bpy.context.scene.collection.objects.link(ob)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.6):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.6):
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

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_hull = gen_planked_wood_mat('GalileeCedarHull', [0.48, 0.32, 0.18], wet_bottom=True)
    m_oak = gen_planked_wood_mat('GalileeOakFrames', [0.36, 0.24, 0.14], wet_bottom=False)
    m_sail = gen_cloth_mat('GalileeLinenSail', [0.88, 0.84, 0.74], 703)
    m_cushion = gen_cloth_mat('SternCushion', [0.58, 0.24, 0.16], 704)

    # 1. 雪松船壳（8.2×2.3×1.22 m）
    build_hull_shell(m_hull)

    # 2. 橡木船肋骨、龙骨、前后甲板、四道坐凳（thwarts）、双侧船桨与桅杆
    bm_oak = bmesh.new()
    # 龙骨与首尾柱
    add_box(bm_oak, 0, 0, -0.04, L * 0.94, 0.14, 0.14)
    add_box(bm_oak, HALF_L - 0.18, 0, 0.85, 0.14, 0.12, 1.45, ry=0.35)
    add_box(bm_oak, -HALF_L + 0.18, 0, 0.88, 0.14, 0.12, 1.50, ry=-0.30)

    # 内部 11 道船肋
    for i in range(11):
        rx = -HALF_L * 0.74 + i * (L * 0.74 / 10)
        bw = HALF_W * hull_beam(rx) * 1.85
        add_box(bm_oak, rx, 0, 0.08, 0.08, bw * 0.65, 0.08)
        for sy in (-1, 1):
            add_box(bm_oak, rx, sy * bw * 0.42, 0.56, 0.08, 0.08, 0.92, rx=sy * 0.32)

    # 船尾甲板（可 4:38 耶稣枕着枕头睡觉之处）与船首小甲板
    add_box(bm_oak, -HALF_L * 0.68, 0, 0.82, 1.55, 1.52, 0.07)
    add_box(bm_oak, HALF_L * 0.72, 0, 0.80, 1.15, 1.25, 0.07)

    # 四道横跨划桨坐凳（thwarts）+ 四支木桨
    for tx in (-1.35, -0.40, 0.55, 1.50):
        bw = HALF_W * hull_beam(tx) * 1.90
        add_box(bm_oak, tx, 0, 0.88, 0.26, bw, 0.06)
    for ox, sy in [(-0.40, -1), (0.55, 1), (-1.35, 1), (1.50, -1)]:
        # 桨杆与桨叶横搁船边
        bmesh.ops.create_cone(bm_oak, cap_ends=True, cap_tris=False, segments=8, radius1=0.025, radius2=0.025, depth=2.7,
            matrix=Matrix.Translation((ox, sy * 0.95, 1.02)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(sy * 0.22, 4, 'Z'))
        add_box(bm_oak, ox, sy * 2.15, 0.84, 0.14, 0.58, 0.025, rx=-sy * 0.12)

    # 桅杆与斜帆桁（高 5.2m）
    bmesh.ops.create_cone(bm_oak, cap_ends=True, cap_tris=False, segments=12, radius1=0.075, radius2=0.048, depth=5.2,
        matrix=Matrix.Translation((0.35, 0, 2.75)))
    bmesh.ops.create_cone(bm_oak, cap_ends=True, cap_tris=False, segments=10, radius1=0.045, radius2=0.032, depth=4.2,
        matrix=Matrix.Translation((0.35, 0, 4.45)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(0.28, 4, 'Y'))
    finalize_mesh('galilee_oak_frames_rig', bm_oak, m_oak, uv_scale=0.6)

    # 3. 卷收在桁木上的麻布帆 + 船头渔网堆 + 船尾枕头
    bm_sail = bmesh.new()
    bmesh.ops.create_cone(bm_sail, cap_ends=True, cap_tris=False, segments=12, radius1=0.12, radius2=0.10, depth=3.6,
        matrix=Matrix.Translation((0.35, 0, 4.35)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Rotation(0.28, 4, 'Y'))
    # 船首渔网卷堆
    bmesh.ops.create_uvsphere(bm_sail, u_segments=10, v_segments=8, radius=0.32,
        matrix=Matrix.Translation((2.45, 0.15, 0.96)) @ Matrix.Diagonal((1.4, 1.1, 0.65, 1.0)))
    finalize_mesh('galilee_sail_nets', bm_sail, m_sail, smooth=True, uv_scale=1.0)

    bm_cush = bmesh.new()
    add_box(bm_cush, -HALF_L * 0.70, 0, 0.92, 0.42, 0.56, 0.14)
    finalize_mesh('galilee_stern_cushion', bm_cush, m_cushion, smooth=True, uv_scale=2.0)

def main():
    out = parse_out_arg('public/models/galilee-boat.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('GALILEE_BOAT_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

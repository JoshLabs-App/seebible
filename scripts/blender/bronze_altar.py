"""会幕包铜燔祭坛与铜网栅栏（出埃及记 27:1–8）：Blender 无界面生成 → public/models/bronze-altar.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/bronze_altar.py -- --out public/models/bronze-altar.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。坛身 5×5 肘 = 2.25×2.25 m，高 3 肘 = 1.35 m，含四角总高 ~1.62 m，扛杠长 3.65 m。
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

def gen_bronze_mat(name: str, dark: bool = False):
    S = 512
    rng = np.random.default_rng(511 if not dark else 512)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 48 * math.pi) * np.cos(v * 48 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.74, 0.48, 0.22]) if not dark else np.array([0.55, 0.36, 0.18])
    col = base[None, None, :] * (0.86 + 0.14 * hammer[..., None] + 0.08 * noise[..., None])
    pat = np.clip((noise - 0.72) * 3.0, 0, 1) * 0.18
    col = col * (1 - pat[..., None]) + np.array([0.24, 0.40, 0.32])[None, None, :] * pat[..., None]
    r = np.clip((0.28 if not dark else 0.36) + 0.08 * noise, 0.08, 0.7)
    return build_pbr_mat(name, col, 0.32 * hammer + 0.22 * noise, r, 0.93)

def gen_wood_mat(name: str, charred: bool = False):
    S = 256
    rng = np.random.default_rng(513 if not charred else 514)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 80 + np.sin(v * 16) * 2.5)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.38, 0.22, 0.11]) if not charred else np.array([0.24, 0.15, 0.09])
    col = base[None, None, :] * (0.82 + 0.20 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.76), 0.0)

def gen_charcoal_mat(name: str):
    S = 256
    rng = np.random.default_rng(515)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    glow = np.clip((noise - 0.60) * 2.4, 0, 1)
    ash = np.array([0.16, 0.14, 0.13])[None, None, :]
    ember = np.array([0.96, 0.35, 0.06])[None, None, :]
    col = ash * (1 - glow[..., None]) + ember * glow[..., None]
    return build_pbr_mat(name, col, 0.6 * noise, np.full((S, S), 0.88), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.55):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.55):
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

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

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

def add_horn(bm, sx: int, sy: int, bx: float, by: float, bz: float):
    segs = 7
    rings = []
    for k in range(segs + 1):
        t = k / segs
        r = 0.075 * (1.0 - 0.76 * t) + 0.010
        px = bx + sx * 0.095 * math.sin(t * math.pi * 0.70)
        py = by + sy * 0.095 * math.sin(t * math.pi * 0.70)
        pz = bz + 0.27 * (t ** 0.85)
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
    m_bronze = gen_bronze_mat('TabernacleBronze', dark=False)
    m_grate = gen_bronze_mat('BronzeGrating', dark=True)
    m_acacia = gen_wood_mat('AcaciaCore', charred=False)
    m_wood = gen_wood_mat('SacrificialFirewood', charred=True)
    m_coal = gen_charcoal_mat('AltarEmbers')

    W, H = 5.0 * CUBIT, 3.0 * CUBIT  # 2.25m x 2.25m x 1.35m
    WALL_T = 0.18
    LEDGE_Z = H * 0.50

    # 1. 空心包铜坛身、围腰板、角上铜角、四角铜环（出 27:1-5）
    bm_body = bmesh.new()
    # 底层基座框
    add_box(bm_body, 0, 0, 0.06, W + 0.14, W + 0.14, 0.12)
    # 坛身四壁（中空炉膛，壁厚 WALL_T）
    for sy in (-1, 1):
        add_box(bm_body, 0, sy * (W / 2 - WALL_T / 2), H / 2, W, WALL_T, H)
    for sx in (-1, 1):
        add_box(bm_body, sx * (W / 2 - WALL_T / 2), 0, H / 2, WALL_T, W - 2 * WALL_T, H)
    # 四面半腰围腰板（ledge / curb，出 27:5）
    add_box(bm_body, 0, 0, LEDGE_Z, W + 0.16, W + 0.16, 0.085)
    # 上沿压边线脚与四壁垂直加强肋
    for sy in (-1, 1):
        add_box(bm_body, 0, sy * (W / 2 + 0.02), H - 0.04, W + 0.10, 0.07, 0.08)
    for sx in (-1, 1):
        add_box(bm_body, sx * (W / 2 + 0.02), 0, H - 0.04, 0.07, W + 0.04, 0.08)
    # 四角铜角（出 27:2）
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_horn(bm_body, sx, sy, sx * (W / 2 - 0.09), sy * (W / 2 - 0.09), H)
    # 坛两旁四个铜环（出 27:4-7）
    ring_z = LEDGE_Z - 0.02
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_torus(bm_body, sx * (W / 2 - 0.25), sy * (W / 2 + 0.12), ring_z, 0.075, 0.020)
    finalize_mesh('bronze_altar_body', bm_body, m_bronze, smooth=True, uv_scale=0.6)

    # 2. 坛半腰内置铜网与围腰板下方外置铜网栅栏（出 27:4-5）
    bm_grate = bmesh.new()
    inner_w = W - 2 * WALL_T - 0.02
    bars = 9
    for i in range(bars):
        off = -inner_w * 0.44 + i * (inner_w * 0.88 / (bars - 1))
        add_box(bm_grate, off, 0, LEDGE_Z, 0.026, inner_w, 0.032)
        add_box(bm_grate, 0, off, LEDGE_Z, inner_w, 0.026, 0.032)
    # 围腰板以下四面外置铜网护栏（体现“把网安在坛四面的围腰板以下”）
    skirt_h = LEDGE_Z - 0.16
    skirt_cz = 0.12 + skirt_h / 2
    for sy in (-1, 1):
        py = sy * (W / 2 + 0.045)
        for i in range(8):
            px = -W * 0.42 + i * (W * 0.84 / 7)
            add_box(bm_grate, px, py, skirt_cz, 0.024, 0.024, skirt_h)
        for j in range(3):
            pz = 0.22 + j * 0.16
            add_box(bm_grate, 0, py, pz, W * 0.90, 0.022, 0.022)
    for sx in (-1, 1):
        px = sx * (W / 2 + 0.045)
        for i in range(8):
            py = -W * 0.42 + i * (W * 0.84 / 7)
            add_box(bm_grate, px, py, skirt_cz, 0.024, 0.024, skirt_h)
        for j in range(3):
            pz = 0.22 + j * 0.16
            add_box(bm_grate, px, 0, pz, 0.022, W * 0.90, 0.022)
    finalize_mesh('bronze_altar_grating', bm_grate, m_grate, smooth=False, uv_scale=1.2)

    # 3. 坛膛炭火灰烬层与交叉燔祭木柴
    bm_coal = bmesh.new()
    add_box(bm_coal, 0, 0, LEDGE_Z + 0.045, inner_w * 0.92, inner_w * 0.92, 0.06)
    finalize_mesh('bronze_altar_embers', bm_coal, m_coal, smooth=False, uv_scale=1.2)

    bm_logs = bmesh.new()
    for i in range(5):
        off = -0.58 + i * 0.29
        add_box(bm_logs, 0, off, LEDGE_Z + 0.12, 1.38, 0.09, 0.09, rot_z=0.05 * (i - 2))
        add_box(bm_logs, off, 0, LEDGE_Z + 0.21, 0.09, 1.32, 0.09, rot_z=-0.04 * (i - 2))
    finalize_mesh('bronze_altar_firewood', bm_logs, m_wood, smooth=True, uv_scale=1.0)

    # 4. 两根皂荚木包铜扛杠（出 27:6-7）
    bm_poles = bmesh.new()
    pole_len = 3.65
    for sy in (-1, 1):
        py = sy * (W / 2 + 0.12)
        bmesh.ops.create_cone(
            bm_poles, cap_ends=True, cap_tris=False, segments=14,
            radius1=0.042, radius2=0.042, depth=pole_len,
            matrix=Matrix.Translation((0, py, ring_z)) @ Matrix.Rotation(math.pi / 2, 4, 'Y')
        )
        for sx in (-1, 1):
            add_box(bm_poles, sx * (pole_len / 2 + 0.02), py, ring_z, 0.04, 0.09, 0.09)
    finalize_mesh('bronze_altar_poles', bm_poles, m_acacia, smooth=True, uv_scale=1.2)

def main():
    out = parse_out_arg('public/models/bronze-altar.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('BRONZE_ALTAR_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

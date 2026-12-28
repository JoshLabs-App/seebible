"""雅典卫城帕特农多立克神庙缩尺体块（使徒行传 17:16–34）：Blender 无界面生成 → public/models/areopagus-parthenon.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/areopagus_parthenon.py -- --out public/models/areopagus-parthenon.glb
比例：1:2 建筑体块比例（1 场景单位 = 2 米，原型 69.5×30.9×13.7 m → 34.75×15.45×6.85 单位），正宗 8×17 多立克围柱廊（含收分柱身、柱头方板 abacus、三陇板檐部与东/西山花）。
朝向：东立面正门朝 Blender -Y（glTF Y-up +Z）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

SCALE = 0.5  # 1 unit = 2 m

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

def gen_pentelic_marble_mat(name: str, fluted: bool = False):
    S = 512
    rng = np.random.default_rng(901 if not fluted else 902)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    # 彭特利库斯大理石暖蜜金光泽（含微量铁氧化物暖色调）
    vein = 0.5 + 0.5 * np.sin((u * 8 + v * 5 + noise * 0.5) * math.pi)
    col = np.array([0.94, 0.89, 0.80])[None, None, :] * (0.90 + 0.06 * vein[..., None] - 0.05 * noise[..., None])
    if fluted:
        flute = np.abs(np.sin(u * 20 * math.pi))
        col = col * (0.88 + 0.12 * flute[..., None])
        h = 0.7 * flute + 0.1 * noise
    else:
        h = 0.2 * vein + 0.15 * noise
    return build_pbr_mat(name, col, h, np.full((S, S), 0.56), 0.0)

def gen_terracotta_marble_roof(name: str):
    S = 256
    rng = np.random.default_rng(903)
    u = np.linspace(0, 1, S)[None, :]
    rib = 0.5 + 0.5 * np.sin(u * 36 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.72, 0.58])[None, None, :] * (0.86 + 0.14 * rib[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * rib + 0.1 * noise, np.full((S, S), 0.68), 0.0)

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

def add_doric_column(bm_shaft, bm_cap, x, y, z0, r_bot, h):
    cap_h = 0.42
    shaft_h = h - cap_h
    bmesh.ops.create_cone(bm_shaft, cap_ends=True, cap_tris=False, segments=20,
        radius1=r_bot, radius2=r_bot * 0.78, depth=shaft_h,
        matrix=Matrix.Translation((x, y, z0 + shaft_h / 2)))
    # 多立克圆盘柱颈（echinus）+ 方形顶板（abacus）
    bmesh.ops.create_cone(bm_cap, cap_ends=True, cap_tris=False, segments=16,
        radius1=r_bot * 0.78, radius2=r_bot * 1.12, depth=cap_h * 0.55,
        matrix=Matrix.Translation((x, y, z0 + shaft_h + cap_h * 0.275)))
    add_box(bm_cap, x, y, z0 + shaft_h + cap_h * 0.78, r_bot * 2.25, r_bot * 2.25, cap_h * 0.45)

def add_pediment_roof(bm, w, l, z_eave, rise):
    hw, hl = w / 2, l / 2
    vs = [
        bm.verts.new((-hw, -hl, z_eave)),
        bm.verts.new((hw, -hl, z_eave)),
        bm.verts.new((0, -hl, z_eave + rise)),
        bm.verts.new((-hw, hl, z_eave)),
        bm.verts.new((hw, hl, z_eave)),
        bm.verts.new((0, hl, z_eave + rise)),
    ]
    bm.faces.new((vs[0], vs[1], vs[2]))
    bm.faces.new((vs[5], vs[4], vs[3]))
    bm.faces.new((vs[0], vs[2], vs[5], vs[3]))
    bm.faces.new((vs[2], vs[1], vs[4], vs[5]))
    bm.faces.new((vs[0], vs[3], vs[4], vs[1]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_marble = gen_pentelic_marble_mat('PentelicMarble', fluted=False)
    m_fluted = gen_pentelic_marble_mat('PentelicFlutedColumn', fluted=True)
    m_roof = gen_terracotta_marble_roof('ParthenonMarbleTiles')

    W, L = 30.88 * SCALE, 69.50 * SCALE  # ~15.44 × 34.75
    # 1. 三层大理石台基（crepidoma / stylobate）
    bm_base = bmesh.new()
    for s in range(3):
        pad = (2 - s) * 0.65
        add_box(bm_base, 0, 0, s * 0.28 + 0.14, W + pad * 2, L + pad * 2, 0.28)
    Z0 = 0.84

    # 2. 8 × 17 多立克外围列柱（共 46 根）与内殿立面门廊 6×2 柱
    bm_cols = bmesh.new()
    col_h = 10.43 * SCALE
    col_r = 0.95 * SCALE
    nx, ny = 8, 17
    margin = 0.72
    xs = [-W / 2 + margin + i * ((W - 2 * margin) / (nx - 1)) for i in range(nx)]
    ys = [-L / 2 + margin + j * ((L - 2 * margin) / (ny - 1)) for j in range(ny)]
    for i, cx in enumerate(xs):
        for j, cy in enumerate(ys):
            if i in (0, nx - 1) or j in (0, ny - 1):
                add_doric_column(bm_cols, bm_base, cx, cy, Z0, col_r, col_h)

    # 内殿 Cella（雅典娜神像殿室，中空外框结构）
    cw, cl = W * 0.62, L * 0.72
    add_box(bm_base, -cw / 2 + 0.35, 0, Z0 + col_h / 2, 0.7, cl, col_h)
    add_box(bm_base, cw / 2 - 0.35, 0, Z0 + col_h / 2, 0.7, cl, col_h)
    add_box(bm_base, 0, 0.18 * cl, Z0 + col_h / 2, cw, 0.7, col_h)
    # 门廊 6 柱（前后双门廊）
    for py in (-cl / 2 - 0.8, cl / 2 + 0.8):
        for k in range(6):
            px = -cw / 2 + 0.6 + k * ((cw - 1.2) / 5)
            add_doric_column(bm_cols, bm_base, px, py, Z0, col_r * 0.85, col_h * 0.96)

    # 檐部（Architrave + Frieze 含三陇板 triglyphs + Cornice）
    z_ent = Z0 + col_h
    ent_h = 1.65
    add_box(bm_base, 0, 0, z_ent + ent_h / 2, W + 0.2, L + 0.2, ent_h)
    # 三陇板垂直凸饰（沿四面檐壁）
    for i in range(15):
        tx = -W / 2 + 0.8 + i * ((W - 1.6) / 14)
        for sy in (-1, 1):
            add_box(bm_base, tx, sy * (L / 2 + 0.14), z_ent + 0.88, 0.36, 0.10, 0.65)
    for j in range(33):
        ty = -L / 2 + 0.8 + j * ((L - 1.6) / 32)
        for sx in (-1, 1):
            add_box(bm_base, sx * (W / 2 + 0.14), ty, z_ent + 0.88, 0.10, 0.36, 0.65)
    # 檐口挑檐（Cornice）
    add_box(bm_base, 0, 0, z_ent + ent_h + 0.16, W + 0.75, L + 0.75, 0.32)

    # 东/西山花低浮雕三角框墙体
    ped_z = z_ent + ent_h + 0.32
    ped_rise = 1.95
    add_pediment_roof(bm_base, W + 0.5, 0.55, ped_z, ped_rise)
    bm_ped_back = bmesh.new()
    # 仅填充屋顶整体与山花
    finalize_mesh('parthenon_marble_structure', bm_base, m_marble, smooth=False, uv_scale=0.16)
    bm_ped_back.free()
    finalize_mesh('parthenon_doric_columns', bm_cols, m_fluted, smooth=True, uv_scale=0.45)

    # 3. 浅坡大理石瓦顶
    bm_roof = bmesh.new()
    add_pediment_roof(bm_roof, W + 0.85, L + 0.85, ped_z, ped_rise + 0.12)
    finalize_mesh('parthenon_roof_pediments', bm_roof, m_roof, uv_scale=0.22)

def main():
    out = parse_out_arg('public/models/areopagus-parthenon.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('AREOPAGUS_PARTHENON_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

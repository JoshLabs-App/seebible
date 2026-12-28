"""旷野会幕院与圣所（出埃及记 26–27）：Blender 无界面生成 → public/models/tabernacle.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/tabernacle.py -- --out public/models/tabernacle.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。外院 100×50×5 肘 = 45.0×22.5×2.25 m；圣所 30×10×10 肘 = 13.5×4.5×4.5 m。
朝向：东门朝 Blender -Y（导出 glTF Y-up 后朝 +Z 正面）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix

CUBIT = 0.45  # 1 圣经肘 = 0.45 m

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
    nrm = np.stack([-gx * 4.0, -gy * 4.0, np.ones_like(height)], axis=2)
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    nrm_img = make_img(f'{name}_nrm', nrm * 0.5 + 0.5, True)
    orm = np.stack([np.ones_like(rough), np.clip(rough, 0.04, 1.0), np.full_like(rough, metallic)], axis=2)
    orm_img = make_img(f'{name}_orm', orm, True)
    def tex(im):
        t = nt.nodes.new('ShaderNodeTexImage')
        t.image = im
        return t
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

def gen_linen_mat(name: str, striped_gate: bool = False):
    S = 512
    rng = np.random.default_rng(11 if not striped_gate else 19)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    weave = 0.5 + 0.25 * np.sin(u * 320 * math.pi) + 0.25 * np.sin(v * 320 * math.pi)
    fold = 0.5 + 0.5 * np.sin(u * 14 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    if striped_gate:
        # 蓝色、紫色、朱红色、细麻四色门帘（出 27:16）
        palette = np.array([
            [0.14, 0.24, 0.54],
            [0.38, 0.14, 0.42],
            [0.66, 0.14, 0.14],
            [0.88, 0.85, 0.78],
        ])
        band = (np.floor((u * 12 + 0.1 * np.sin(v * 18)) % 4)).astype(int)
        base = palette[band]
    else:
        base = np.broadcast_to(np.array([0.90, 0.87, 0.80]), (S, S, 3)).copy()
    col = base * (0.86 + 0.10 * weave[..., None] + 0.06 * fold[..., None] - 0.05 * noise[..., None])
    h = 0.4 * weave + 0.5 * fold - 0.1 * noise
    r = np.full((S, S), 0.86) - 0.06 * weave
    return build_pbr_mat(name, col, h, r, 0.0, double_sided=True)

def gen_leather_mat(name: str, rgb, seed: int):
    S = 256
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    seam = np.clip(1.0 - np.minimum((u * 4) % 1, 1 - (u * 4) % 1) / 0.03, 0, 1)
    grain = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(rgb)[None, None, :] * (0.82 + 0.24 * grain[..., None]) * (1 - 0.35 * seam[..., None])
    h = 0.7 * grain - 0.3 * seam
    r = 0.72 + 0.15 * grain
    return build_pbr_mat(name, col, h, r, 0.0, double_sided=True)

def gen_metal_mat(name: str, rgb, rough_val: float, seed: int):
    S = 256
    rng = np.random.default_rng(seed)
    grain = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(rgb)[None, None, :] * (0.90 + 0.18 * grain[..., None])
    h = 0.3 * grain
    r = np.full((S, S), rough_val) + 0.08 * (grain - 0.5)
    return build_pbr_mat(name, col, h, r, 0.92, double_sided=False)

def gen_sand_mat(name: str):
    S = 256
    rng = np.random.default_rng(42)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    ripple = 0.5 + 0.5 * np.sin((u * 14 + v * 6) * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.78, 0.67, 0.49])[None, None, :] * (0.88 + 0.10 * ripple[..., None] + 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * ripple + 0.3 * noise, np.full((S, S), 0.92), 0.0)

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
    return ob

def add_box(bm: bmesh.types.BMesh, cx: float, cy: float, cz: float, sx: float, sy: float, sz: float):
    mat = Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=mat)

def add_cyl(bm: bmesh.types.BMesh, cx: float, cy: float, cz: float, r: float, h: float, segs: int = 12):
    mat = Matrix.Translation((cx, cy, cz))
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h, matrix=mat)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_sand = gen_sand_mat('WildernessSand')
    m_linen = gen_linen_mat('WhiteLinen', striped_gate=False)
    m_gate = gen_linen_mat('FourColorGate', striped_gate=True)
    m_bronze = gen_metal_mat('CastBronze', [0.72, 0.48, 0.24], 0.36, 3)
    m_gold = gen_metal_mat('BeatenGold', [0.95, 0.76, 0.28], 0.22, 5)
    m_silver = gen_metal_mat('SilverCap', [0.88, 0.90, 0.93], 0.20, 6)
    m_hide_outer = gen_leather_mat('PorpoiseHide', [0.22, 0.19, 0.17], 7)
    m_ram_red = gen_leather_mat('RedRamSkin', [0.56, 0.16, 0.12], 8)
    m_goat = gen_leather_mat('GoatHairCurtain', [0.16, 0.15, 0.14], 9)

    # 外院尺寸：东西长 100 肘（沿 Y：-22.5 到 +22.5，东门在 -Y），南北宽 50 肘（沿 X：-11.25 到 +11.25）
    CL, CW, CH = 100 * CUBIT, 50 * CUBIT, 5 * CUBIT
    HL, HW = CL / 2, CW / 2

    # 1. 沙地营地基底
    bm_ground = bmesh.new()
    add_box(bm_ground, 0, 0, -0.15, CW + 8.0, CL + 8.0, 0.30)
    finalize_mesh('courtyard_ground', bm_ground, m_sand, uv_scale=0.12)

    # 2. 外院 60 根铜座木柱 + 银柱顶
    bm_posts, bm_bases, bm_caps = bmesh.new(), bmesh.new(), bmesh.new()
    post_coords = []
    # 西墙 10 柱 / 南北各 20 柱 / 东墙左右各 4 柱 + 门 4 柱
    for i in range(21):
        y = -HL + i * (CL / 20)
        post_coords.append((-HW, y))
        post_coords.append((HW, y))
    for i in range(1, 10):
        x = -HW + i * (CW / 10)
        post_coords.append((x, HL))
        if abs(x) >= 10 * CUBIT - 0.05:
            post_coords.append((x, -HL))
    for x, y in post_coords:
        add_cyl(bm_bases, x, y, 0.11, 0.14, 0.22, 10)
        add_cyl(bm_posts, x, y, CH / 2 + 0.05, 0.065, CH + 0.10, 10)
        add_cyl(bm_caps, x, y, CH + 0.12, 0.085, 0.10, 10)
    finalize_mesh('courtyard_bronze_sockets', bm_bases, m_bronze, smooth=True, uv_scale=1.0)
    finalize_mesh('courtyard_pillars', bm_posts, m_bronze, smooth=True, uv_scale=0.6)
    finalize_mesh('courtyard_silver_caps', bm_caps, m_silver, smooth=True, uv_scale=1.0)

    # 3. 外院细麻帷子（出 27:9-15）与东门四色门帘（出 27:16，宽 20 肘）
    bm_curtains = bmesh.new()
    gate_hw = 10 * CUBIT
    add_box(bm_curtains, -HW, 0, CH / 2, 0.06, CL, CH)
    add_box(bm_curtains, HW, 0, CH / 2, 0.06, CL, CH)
    add_box(bm_curtains, 0, HL, CH / 2, CW, 0.06, CH)
    side_w = (CW - 20 * CUBIT) / 2
    add_box(bm_curtains, -(gate_hw + side_w / 2), -HL, CH / 2, side_w, 0.06, CH)
    add_box(bm_curtains, (gate_hw + side_w / 2), -HL, CH / 2, side_w, 0.06, CH)
    finalize_mesh('courtyard_linen_walls', bm_curtains, m_linen, uv_scale=0.35)

    bm_gate = bmesh.new()
    add_box(bm_gate, 0, -HL + 0.06, CH / 2, 20 * CUBIT, 0.07, CH)
    finalize_mesh('courtyard_east_gate', bm_gate, m_gate, uv_scale=0.25)

    # 4. 院内器物：铜祭坛（5×5×3 肘）与铜洗濯盆
    bm_altar = bmesh.new()
    ax, ay = 0.0, -HL + 24 * CUBIT
    aw, ah = 5 * CUBIT, 3 * CUBIT
    add_box(bm_altar, ax, ay, ah / 2, aw, aw, ah)
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(bm_altar, ax + sx * (aw / 2 - 0.12), ay + sy * (aw / 2 - 0.12), ah + 0.18, 0.16, 0.16, 0.36)
        # 两根扛抬铜杠
        add_cyl(bm_altar, ax + sx * (aw / 2 + 0.12), ay, ah * 0.55, 0.04, aw + 2.0, 8)
    # 洗濯盆
    ly = -HL + 42 * CUBIT
    add_cyl(bm_altar, 0, ly, 0.45, 0.65, 0.90, 16)
    add_cyl(bm_altar, 0, ly, 1.05, 1.05, 0.38, 18)
    finalize_mesh('courtyard_altar_laver', bm_altar, m_bronze, smooth=True, uv_scale=0.6)

    # 5. 会幕圣所主体（30×10×10 肘，位于西院中心 y = +10 肘附近）
    TL, TW, TH = 30 * CUBIT, 10 * CUBIT, 10 * CUBIT
    ty0 = 6.0 * CUBIT  # 圣所中心 Y
    bm_boards = bmesh.new()
    # 包金竖板（北南各 20 块，西 8 块）
    add_box(bm_boards, -TW / 2, ty0, TH / 2, 0.18, TL, TH)
    add_box(bm_boards, TW / 2, ty0, TH / 2, 0.18, TL, TH)
    add_box(bm_boards, 0, ty0 + TL / 2, TH / 2, TW, 0.18, TH)
    # 东入口五根包金柱（出 26:37）
    for i in range(5):
        px = -TW / 2 + 0.35 + i * ((TW - 0.70) / 4)
        add_cyl(bm_boards, px, ty0 - TL / 2, TH / 2, 0.10, TH, 10)
    finalize_mesh('sanctuary_gold_boards', bm_boards, m_gold, uv_scale=0.4)

    # 圣所门帘（出 26:36）
    bm_tgate = bmesh.new()
    add_box(bm_tgate, 0, ty0 - TL / 2 + 0.10, TH / 2, TW - 0.25, 0.06, TH - 0.1)
    finalize_mesh('sanctuary_door_curtain', bm_tgate, m_gate, uv_scale=0.35)

    # 四层罩棚与斜坡屋盖（山羊毛 + 染红公羊皮 + 外层海狗皮，附拉绳锚桩）
    bm_goat, bm_ram, bm_outer, bm_pegs = bmesh.new(), bmesh.new(), bmesh.new(), bmesh.new()
    ridge_h = TH + 1.55
    eave_x = TW / 2 + 1.1
    eave_z = 0.35
    # 屋脊及两坡篷盖分层包覆
    for bm_target, offset, y_pad in [(bm_goat, -0.08, 0.15), (bm_ram, 0.0, 0.25), (bm_outer, 0.09, 0.45)]:
        y_min, y_max = ty0 - TL / 2 - y_pad, ty0 + TL / 2 + y_pad
        pts = [
            (-eave_x - offset, y_min, eave_z),
            (-TW / 2 - offset, y_min, TH + offset),
            (0.0, y_min, ridge_h + offset),
            (TW / 2 + offset, y_min, TH + offset),
            (eave_x + offset, y_min, eave_z),
        ]
        front_vs = [bm_target.verts.new(p) for p in pts]
        back_vs = [bm_target.verts.new((p[0], y_max, p[2])) for p in pts]
        for k in range(len(pts) - 1):
            bm_target.faces.new((front_vs[k], front_vs[k + 1], back_vs[k + 1], back_vs[k]))
        # 后山墙封堵
        if bm_target is bm_outer:
            top_mid = bm_target.verts.new((0.0, y_max, TH))
            bm_target.faces.new((back_vs[1], back_vs[2], back_vs[3], top_mid))

    # 铜橛子与拉绳（出 27:19）
    for s in (-1, 1):
        for i in range(7):
            py = ty0 - TL / 2 + i * (TL / 6)
            px = s * (eave_x + 1.4)
            add_cyl(bm_pegs, px, py, 0.18, 0.04, 0.42, 6)
    finalize_mesh('sanctuary_goat_layer', bm_goat, m_goat, uv_scale=0.3)
    finalize_mesh('sanctuary_ram_layer', bm_ram, m_ram_red, uv_scale=0.3)
    finalize_mesh('sanctuary_outer_hide', bm_outer, m_hide_outer, uv_scale=0.25)
    finalize_mesh('sanctuary_bronze_pegs', bm_pegs, m_bronze, uv_scale=1.0)

def main():
    out = parse_out_arg('public/models/tabernacle.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('TABERNACLE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

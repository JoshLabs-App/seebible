"""罗马弗拉维圆形大斗兽场缩尺多层拱廊（保罗罗马传道时期罗马城地标）：Blender 无界面生成 → public/models/rome-colosseum.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/rome_colosseum.py -- --out public/models/rome-colosseum.glb
比例：1 场景单位 = 1 米。缩尺地标椭圆形平面 24.0 m × 19.6 m × 高 8.4 m，含三层立面拱廊柱墩、第四层实心阁楼壁（Attic）、内部阶梯看台与十字形地下室（Hypogeum）。
朝向：椭圆长轴沿 X 轴，主立面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_travertine_mat(name: str):
    S = 512
    rng = np.random.default_rng(1701)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.055, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.03, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.87, 0.80, 0.67])[None, None, :] * (0.87 + 0.11 * (1 - seam[..., None]) - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.12 * noise, np.full((S, S), 0.76), 0.0)

def gen_roman_brick_mat(name: str):
    S = 256
    rng = np.random.default_rng(1702)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows = 20
    fv = (v * rows) % 1
    seam = np.clip(1 - np.minimum(fv, 1 - fv) / 0.09, 0, 1)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.66, 0.43, 0.30])[None, None, :] * (0.85 + 0.12 * (1 - seam[..., None]) - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.7 - 0.12 * noise, np.full((S, S), 0.86), 0.0)

def gen_arena_sand_mat(name: str):
    S = 256
    rng = np.random.default_rng(1703)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.82, 0.72, 0.52])[None, None, :] * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.92), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.14):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.14):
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

def add_elliptic_ring(bm, rx_in, ry_in, rx_out, ry_out, z0, z1, segs=36):
    b_in, b_out, t_in, t_out = [], [], [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        b_in.append(bm.verts.new((rx_in * ca, ry_in * sa, z0)))
        b_out.append(bm.verts.new((rx_out * ca, ry_out * sa, z0)))
        t_in.append(bm.verts.new((rx_in * ca, ry_in * sa, z1)))
        t_out.append(bm.verts.new((rx_out * ca, ry_out * sa, z1)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((b_out[i], b_out[j], t_out[j], t_out[i]))
        bm.faces.new((t_in[i], t_in[j], b_in[j], b_in[i]))
        bm.faces.new((t_out[i], t_out[j], t_in[j], t_in[i]))
        bm.faces.new((b_in[i], b_in[j], b_out[j], b_out[i]))

def add_box_rot(bm, cx, cy, cz, sx, sy, sz, rz):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_trav = gen_travertine_mat('RomanTravertine')
    m_brick = gen_roman_brick_mat('RomanBrickCore')
    m_sand = gen_arena_sand_mat('ArenaSandFloor')

    RX, RY = 11.8, 9.6
    BAYS = 32

    # 1. 钙华石灰岩外立面：台基 + 三层 32 间拱门柱墩 + 四层实心顶层（Attic）
    bm_trav = bmesh.new()
    # 椭圆基座铺地台
    add_elliptic_ring(bm_trav, 4.5, 3.2, RX + 0.65, RY + 0.65, 0.0, 0.45, segs=36)

    # 三层拱廊（高 0.45 -> 6.45 m，每层高 2.0 m）
    for tier in range(3):
        z_bot = 0.45 + tier * 2.0
        z_pier_top = z_bot + 1.60
        # 本层 32 根柱墩（形成开阔拱券列廊节奏）
        for i in range(BAYS):
            a = 2 * math.pi * i / BAYS
            # 南侧部分顶层微残缺风格仅留到三层，北侧完整四层（经典斗兽场双层轮廓）
            px = (RX - 0.15) * math.cos(a)
            py = (RY - 0.15) * math.sin(a)
            tan_ang = math.atan2(RY * math.cos(a), -RX * math.sin(a))
            add_box_rot(bm_trav, px, py, (z_bot + z_pier_top) / 2, 0.62, 0.88, 1.60, tan_ang)
            # 拱门贴壁半柱装饰
            ox = (RX + 0.25) * math.cos(a)
            oy = (RY + 0.25) * math.sin(a)
            add_box_rot(bm_trav, ox, oy, (z_bot + z_pier_top) / 2, 0.30, 0.28, 1.55, tan_ang)
        # 本层水平环状檐口（Entablature ring）
        add_elliptic_ring(bm_trav, RX - 0.65, RY - 0.65, RX + 0.32, RY + 0.32, z_pier_top, z_bot + 2.0, segs=36)

    # 第四层实心顶层阁楼壁（Attic：6.45 -> 8.35 m）+ 顶部遮阳天幕木桅石托座
    add_elliptic_ring(bm_trav, RX - 0.65, RY - 0.65, RX + 0.22, RY + 0.22, 6.45, 8.20, segs=36)
    add_elliptic_ring(bm_trav, RX - 0.70, RY - 0.70, RX + 0.40, RY + 0.40, 8.20, 8.45, segs=36)
    for i in range(BAYS):
        a = 2 * math.pi * i / BAYS
        px = (RX + 0.28) * math.cos(a)
        py = (RY + 0.28) * math.sin(a)
        tan_ang = math.atan2(RY * math.cos(a), -RX * math.sin(a))
        add_box_rot(bm_trav, px, py, 7.35, 0.28, 0.24, 1.68, tan_ang)
    finalize_mesh('colosseum_travertine_facade', bm_trav, m_trav, smooth=True, uv_scale=0.14)

    # 2. 内部红砖混凝土阶梯看台（Cavea）与地下室拱廊隔墙（Hypogeum）
    bm_brick = bmesh.new()
    # 7 级椭圆看台阶梯向场心下沉
    for s in range(7):
        t = s / 6.0
        r_in_x = 5.4 + t * 5.2
        r_in_y = 3.8 + t * 4.4
        z_top = 1.65 + t * 4.55
        add_elliptic_ring(bm_brick, r_in_x, r_in_y, r_in_x + 0.95, r_in_y + 0.85, 0.45, z_top, segs=36)
    # 竞技场中央十字地下通道砖墙矮墙
    add_box_rot(bm_brick, 0, 0, 0.55, 8.8, 0.32, 0.50, 0.0)
    add_box_rot(bm_brick, 0, 0, 0.55, 0.32, 5.6, 0.50, 0.0)
    for ox in (-2.4, 2.4):
        add_box_rot(bm_brick, ox, 0, 0.52, 0.24, 4.2, 0.44, 0.0)
    finalize_mesh('colosseum_brick_cavea', bm_brick, m_brick, smooth=True, uv_scale=0.18)

    # 3. 椭圆竞技场黄沙半边覆盖（另一半露出地下通道遗址结构）
    bm_sand = bmesh.new()
    bmesh.ops.create_cone(bm_sand, cap_ends=True, cap_tris=False, segments=32, radius1=1.0, radius2=1.0, depth=0.12,
        matrix=Matrix.Translation((0, 0, 0.38)) @ Matrix.Diagonal((5.4, 3.8, 1.0, 1.0)))
    finalize_mesh('colosseum_arena_floor', bm_sand, m_sand, smooth=True, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/rome-colosseum.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('ROME_COLOSSEUM_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

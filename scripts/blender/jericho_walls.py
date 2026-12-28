"""耶利哥双重石基泥砖城墙与城门（约书亚记 6 / 耶利哥遗址 Tell es-Sultan 考古复原）：Blender 无界面生成 → public/models/jericho-walls.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/jericho_walls.py -- --out public/models/jericho-walls.glb
比例：1 场景单位 = 1 米。展示宽 36m × 纵深 26m 的典型双重防线剖段：外护坡石墙（高 4.5m）+ 外泥砖墙 + 斜坡夯土（Glacis）+ 内城高位泥砖城墙与四室城门楼（高 12m）+ 靠墙民居与朱红线绳（书 2:15）。
朝向：城外迎敌正面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_rubble_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(601)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    cell = np.sin(u * 26 * math.pi + np.sin(v * 14 * math.pi)) * np.cos(v * 22 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    seam = np.clip(1.0 - np.abs(cell) / 0.14, 0, 1)
    col = np.array([0.64, 0.58, 0.50])[None, None, :] * (0.88 + 0.14 * noise[..., None]) * (1 - 0.35 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.7 + 0.2 * noise, np.full((S, S), 0.90), 0.0)

def gen_mudbrick_mat(name: str):
    S = 512
    rng = np.random.default_rng(602)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 16, 8
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.76, 0.62, 0.45])[None, None, :] * (0.88 + 0.14 * noise[..., None]) * (1 - 0.22 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.6 + 0.2 * noise, np.full((S, S), 0.88), 0.0)

def gen_solid_mat(name: str, rgb, rough_val: float, seed: int):
    S = 128
    rng = np.random.default_rng(seed)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array(rgb)[None, None, :] * (0.88 + 0.18 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), rough_val), 0.0)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, uv_scale: float = 0.14):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.08):
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))
    edges = list({e for v in ret['verts'] for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect='EDGES')

def add_ramp_wedge(bm, x0, x1, y0, y1, z_front, z_back):
    vs0 = [bm.verts.new((x0, y0, 0)), bm.verts.new((x1, y0, 0)), bm.verts.new((x1, y0, z_front)), bm.verts.new((x0, y0, z_front))]
    vs1 = [bm.verts.new((x0, y1, 0)), bm.verts.new((x1, y1, 0)), bm.verts.new((x1, y1, z_back)), bm.verts.new((x0, y1, z_back))]
    bm.faces.new(list(reversed(vs0)))
    bm.faces.new(vs1)
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((vs0[i], vs0[ni], vs1[ni], vs1[i]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_rubble_stone_mat('JerichoCyclopeanStone')
    m_mud = gen_mudbrick_mat('JerichoMudbrick')
    m_glacis = gen_solid_mat('JerichoGlacisEarth', [0.68, 0.58, 0.44], 0.94, 603)
    m_wood = gen_solid_mat('GateCedarTimber', [0.38, 0.24, 0.14], 0.78, 604)
    m_cord = gen_solid_mat('RahabScarletCord', [0.78, 0.10, 0.10], 0.82, 605)

    W = 36.0
    # 1. 加厚双重石基护坡墙（外护坡石墙：高 4.8m，带大型巨石块扶壁与坡道护墙）+ 内墙石基座 + 角楼石基
    bm_stone = bmesh.new()
    # 城前地面与护坡石阶台
    add_box(bm_stone, 0, -2.0, -0.35, W + 6.0, 34.0, 0.70)
    # 加厚外护坡石墙（左右分两段留出城门坡道口，带叠涩收分墙顶石檐）
    add_ramp_wedge(bm_stone, -W / 2, -3.5, -12.8, -9.4, 4.6, 5.1)
    add_ramp_wedge(bm_stone, 3.5, W / 2, -12.8, -9.4, 4.6, 5.1)
    # 外护坡巨石扶壁墩与底座巨石块
    for side in (-1, 1):
        for k in range(5):
            bx = side * (5.2 + k * 2.9)
            add_beveled_box(bm_stone, bx, -12.9, 2.1, 1.35, 0.85, 4.2, bevel=0.10)
            add_beveled_box(bm_stone, bx + side * 1.4, -13.05, 0.75, 1.50, 0.65, 1.5, bevel=0.08)
    # 进城斜坡道两侧矮石护墙
    for sx in (-1, 1):
        add_ramp_wedge(bm_stone, sx * 3.5 - 0.45, sx * 3.5 + 0.45, -13.6, -1.8, 0.85, 6.8)
    # 外城两侧角楼石基座
    for sx in (-1, 1):
        add_beveled_box(bm_stone, sx * 16.8, -10.8, 2.6, 4.6, 4.6, 5.2, bevel=0.12)
    # 内城墙高位加厚石基（坐落于夯土坡顶 y = 1.6..4.8）
    add_beveled_box(bm_stone, -10.8, 3.2, 5.2, 14.8, 3.4, 3.4, bevel=0.10)
    add_beveled_box(bm_stone, 10.8, 3.2, 5.2, 14.8, 3.4, 3.4, bevel=0.10)
    # 内城两侧角楼石基座
    for sx in (-1, 1):
        add_beveled_box(bm_stone, sx * 16.8, 3.2, 5.5, 4.8, 4.8, 4.0, bevel=0.12)
    finalize_mesh('jericho_stone_revetment', bm_stone, m_stone, uv_scale=0.16)

    # 2. 加厚斜坡夯土（Glacis）与石筋防滑肋条 + 通往城门的斜坡土道
    bm_glacis = bmesh.new()
    add_ramp_wedge(bm_glacis, -W / 2, -3.5, -9.6, 2.2, 4.0, 6.8)
    add_ramp_wedge(bm_glacis, 3.5, W / 2, -9.6, 2.2, 4.0, 6.8)
    # 夯土斜坡分级护坡肋（防止雨水冲蚀）
    for side in (-1, 1):
        for k in range(3):
            rx = side * (6.2 + k * 4.5)
            add_ramp_wedge(bm_glacis, rx - 0.55, rx + 0.55, -9.4, 1.8, 4.2, 7.0)
    # 城内平台夯土
    add_box(bm_glacis, 0, 8.8, 3.2, W + 1.0, 10.8, 6.4)
    # 进城大斜坡土道与阶梯夯土垫层
    add_ramp_wedge(bm_glacis, -3.3, 3.3, -13.6, 2.0, 0.45, 6.5)
    finalize_mesh('jericho_glacis_mound', bm_glacis, m_glacis, uv_scale=0.10)

    # 3. 外泥砖墙 + 内城高位泥砖城墙 + 泥砖垛口雉堞 + 四室城门楼 + 左右角楼 + 靠墙民居
    bm_mud = bmesh.new()
    # 加厚外泥砖墙（立于石基之上，高 3.8m）+ 垛口雉堞
    for side_x in (-10.8, 10.8):
        add_beveled_box(bm_mud, side_x, -10.5, 6.6, 14.4, 1.9, 3.8, bevel=0.07)
        # 外城墙顶女儿墙垛口（每侧 6 垛）
        for k in range(6):
            mx = side_x - 5.8 + k * 2.3
            add_beveled_box(bm_mud, mx, -11.2, 8.95, 1.15, 0.55, 0.95, bevel=0.05)
            add_beveled_box(bm_mud, mx, -11.2, 9.50, 1.28, 0.65, 0.20, bevel=0.04)

    # 内城高位泥砖墙（高 6.2m，总高约 13.0m）+ 墙顶双排垛口雉堞
    for side_x in (-10.8, 10.8):
        add_beveled_box(bm_mud, side_x, 3.2, 9.9, 14.6, 2.8, 6.2, bevel=0.08)
        # 城墙顶巡逻步道挑檐
        add_beveled_box(bm_mud, side_x, 3.2, 13.05, 14.8, 3.1, 0.35, bevel=0.05)
        for k in range(6):
            mx = side_x - 6.0 + k * 2.4
            add_beveled_box(bm_mud, mx, 1.95, 13.75, 1.20, 0.65, 1.05, bevel=0.05)
            add_beveled_box(bm_mud, mx, 1.95, 14.36, 1.34, 0.74, 0.22, bevel=0.04)
            # 内侧矮挡墙垛
            add_beveled_box(bm_mud, mx, 4.45, 13.55, 1.20, 0.50, 0.65, bevel=0.04)

    # 外城与内城四座角楼（高耸防御角楼 + 四面箭垛）
    for sx in (-1, 1):
        # 外角楼
        add_beveled_box(bm_mud, sx * 16.8, -10.8, 7.6, 4.2, 4.2, 5.2, bevel=0.08)
        add_beveled_box(bm_mud, sx * 16.8, -10.8, 10.35, 4.5, 4.5, 0.45, bevel=0.06)
        for dx in (-1.5, 0.0, 1.5):
            for dy in (-1.9, 1.9):
                add_beveled_box(bm_mud, sx * 16.8 + dx, -10.8 + dy, 11.05, 0.95, 0.55, 0.95, bevel=0.04)
        # 内角楼
        add_beveled_box(bm_mud, sx * 16.8, 3.2, 11.8, 4.4, 4.4, 8.8, bevel=0.09)
        add_beveled_box(bm_mud, sx * 16.8, 3.2, 16.4, 4.7, 4.7, 0.50, bevel=0.06)
        for dx in (-1.6, 0.0, 1.6):
            for dy in (-2.0, 2.0):
                add_beveled_box(bm_mud, sx * 16.8 + dx, 3.2 + dy, 17.15, 1.05, 0.55, 1.05, bevel=0.04)

    # 四室泥砖城门楼与双侧防御墩台（3 对内凸门室石砖墩柱形成典型古近东四室城门！）
    for sx in (-1, 1):
        # 城门两侧主墩台塔楼
        add_beveled_box(bm_mud, sx * 4.6, 3.2, 10.6, 3.4, 7.4, 8.8, bevel=0.09)
        add_beveled_box(bm_mud, sx * 4.6, 3.2, 15.25, 3.8, 7.8, 0.70, bevel=0.06)
        # 城门塔楼顶垛口
        for dy in (-3.2, -1.1, 1.1, 3.2):
            add_beveled_box(bm_mud, sx * 4.6 - sx * 1.45, 3.2 + dy, 16.05, 0.60, 1.10, 0.95, bevel=0.04)
            add_beveled_box(bm_mud, sx * 4.6 + sx * 1.45, 3.2 + dy, 16.05, 0.60, 1.10, 0.95, bevel=0.04)
        # 城门通道内部 3 对内凸门墩（形成四室卫兵室）
        for py in (0.4, 3.2, 6.0):
            add_beveled_box(bm_mud, sx * 2.45, py, 8.8, 1.25, 1.10, 5.2, bevel=0.06)
    # 城门上方横跨门楼过梁与门楼顶垛口
    add_beveled_box(bm_mud, 0.0, 3.2, 13.0, 6.2, 5.4, 3.2, bevel=0.08)
    for mx in (-2.2, -0.75, 0.75, 2.2):
        add_beveled_box(bm_mud, mx, 0.75, 15.1, 1.05, 0.55, 0.95, bevel=0.04)

    # 靠外泥砖墙而建的民居小屋（书 2:15 喇合的房子在城墙边上，带屋顶女儿墙与旁侧偏房）
    add_beveled_box(bm_mud, -12.5, -8.1, 5.5, 4.4, 3.6, 3.2, bevel=0.06)
    add_beveled_box(bm_mud, -12.5, -8.1, 7.35, 4.6, 3.8, 0.55, bevel=0.04)
    add_beveled_box(bm_mud, -8.9, -8.2, 4.9, 2.6, 2.8, 2.2, bevel=0.06)
    add_beveled_box(bm_mud, 12.0, -8.0, 5.3, 4.8, 3.6, 3.0, bevel=0.06)
    add_beveled_box(bm_mud, 12.0, -8.0, 7.05, 5.0, 3.8, 0.50, bevel=0.04)
    finalize_mesh('jericho_mudbrick_walls_gate', bm_mud, m_mud, uv_scale=0.14)

    # 4. 城门厚重木门板（带横木加强栓与门楣木梁）、城墙拉结木梁与民居窗框
    bm_wood = bmesh.new()
    for sx in (-1, 1):
        add_beveled_box(bm_wood, sx * 1.45, 1.45, 8.9, 2.60, 0.34, 4.6, bevel=0.03)
        for bz in (7.4, 8.9, 10.4):
            add_beveled_box(bm_wood, sx * 1.45, 1.24, bz, 2.50, 0.14, 0.24, bevel=0.02)
    # 城门门洞上方雪松木过梁
    add_beveled_box(bm_wood, 0.0, 1.35, 11.4, 5.4, 0.55, 0.38, bevel=0.03)
    # 内外泥砖墙水平抗震雪松木拉结梁（典型青铜时代城墙结构）
    for side_x in (-10.8, 10.8):
        add_box(bm_wood, side_x, -11.46, 6.4, 13.8, 0.14, 0.22)
        add_box(bm_wood, side_x, 1.78, 9.6, 14.0, 0.16, 0.26)
        add_box(bm_wood, side_x, 1.78, 11.8, 14.0, 0.16, 0.26)
    # 喇合窗框与屋顶椽木端头
    add_beveled_box(bm_wood, -12.5, -11.45, 6.6, 1.05, 0.24, 1.15, bevel=0.02)
    for rx in (-13.8, -12.9, -12.0, -11.1):
        add_box(bm_wood, rx, -9.95, 6.95, 0.18, 0.45, 0.18)
    finalize_mesh('jericho_timber_gate', bm_wood, m_wood, uv_scale=0.4)

    # 5. 喇合窗上的朱红线绳（书 2:18, 21，加粗并带自然垂落波折以在全景视图中清晰可见）
    bm_cord = bmesh.new()
    add_beveled_box(bm_cord, -12.5, -11.55, 4.4, 0.16, 0.12, 4.1, bevel=0.02)
    add_beveled_box(bm_cord, -12.5, -11.55, 6.35, 0.42, 0.14, 0.18, bevel=0.02)
    finalize_mesh('jericho_scarlet_cord', bm_cord, m_cord, uv_scale=1.0)

def main():
    out = parse_out_arg('public/models/jericho-walls.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('JERICHO_WALLS_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

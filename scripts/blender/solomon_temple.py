"""所罗门第一圣殿含雅斤波阿斯铜柱（列王纪上 6–7）：Blender 无界面生成 → public/models/solomon-temple.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/solomon_temple.py -- --out public/models/solomon-temple.glb
比例：1 肘 = 0.45 m（1 场景单位 = 1 米）。主殿 60×20×30 肘（+ 廊子 10 肘，三层旁屋 5/6/7 肘），铜柱高 23 肘（18+5）。
朝向：东面入口与雅斤波阿斯铜柱朝向 Blender -Y（glTF Y-up +Z）。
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

def gen_ashlar_mat(name: str):
    S = 512
    rng = np.random.default_rng(101)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows = 12
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / 6) * 6) % 1
    seam = np.maximum(
        np.clip(1 - np.minimum(fv, 1 - fv) / 0.05, 0, 1),
        np.clip(1 - np.minimum(fu, 1 - fu) / 0.025, 0, 1)
    )
    blk = ((np.sin(row * 41.2 + np.floor(u * 6 + (row % 2) * 0.5) * 19.7) * 9999.1) % 1)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    stone = np.array([0.87, 0.80, 0.67])[None, None, :]
    col = stone * (0.88 + 0.10 * blk[..., None] - 0.08 * noise[..., None]) * (1 - 0.28 * seam[..., None])
    h = (1 - seam) * (0.85 - 0.15 * noise)
    r = np.clip(0.76 + 0.16 * seam + 0.08 * noise, 0, 1)
    return build_pbr_mat(name, col, h, r, 0.0)

def gen_cedar_mat(name: str):
    S = 256
    rng = np.random.default_rng(102)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 120 + np.sin(v * 20) * 2)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.46, 0.27, 0.15])[None, None, :] * (0.85 + 0.18 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain - 0.1 * noise, np.full((S, S), 0.72), 0.0)

def gen_metal_mat(name: str, rgb, rough_val: float, seed: int):
    S = 256
    rng = np.random.default_rng(seed)
    u = np.linspace(0, 1, S)[None, :]
    ring = 0.5 + 0.5 * np.sin(u * 40 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array(rgb)[None, None, :] * (0.88 + 0.10 * ring[..., None] + 0.10 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * ring + 0.2 * noise, np.full((S, S), rough_val), 0.94)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.18):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.18):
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

def add_cyl(bm, cx, cy, cz, r1, r2, h, segs=18):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=Matrix.Translation((cx, cy, cz)))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_ashlar_mat('JerusalemLimestone')
    m_cedar = gen_cedar_mat('LebanonCedar')
    m_bronze = gen_metal_mat('SolomonBronze', [0.76, 0.50, 0.24], 0.30, 103)
    m_gold = gen_metal_mat('TempleGold', [0.96, 0.78, 0.26], 0.18, 104)

    # 1. 石砌高台基座（2.7m 高）与东面 10 级石阶
    bm_plinth = bmesh.new()
    PL_W, PL_L, PL_H = 44 * CUBIT, 92 * CUBIT, 6 * CUBIT
    add_box(bm_plinth, 0, 2.0, PL_H / 2, PL_W, PL_L, PL_H)
    steps = 10
    stair_w = 22 * CUBIT
    stair_d = 12 * CUBIT
    for i in range(steps):
        sh = PL_H * (i + 1) / steps
        sy = -PL_L / 2 + 2.0 - stair_d * (1 - (i + 0.5) / steps)
        add_box(bm_plinth, 0, sy, sh / 2, stair_w, stair_d / steps + 0.05, sh)
    finalize_mesh('temple_plinth_stairs', bm_plinth, m_stone, uv_scale=0.14)

    # 2. 主殿体量（总长 70 肘 = 廊子 10 + 圣所 40 + 至圣所 20，宽 20 肘，高 30 肘）
    # 沿 Y 排列：廊子在 -Y 端，至圣所在 +Y 端
    bm_walls = bmesh.new()
    BASE_Z = PL_H
    core_w, core_l, core_h = 22 * CUBIT, 62 * CUBIT, 30 * CUBIT
    porch_l, porch_h = 10 * CUBIT, 30 * CUBIT
    # 主殿墙体（中空感通过门廊与凸出檐部表现）
    add_box(bm_walls, 0, 4 * CUBIT, BASE_Z + core_h / 2, core_w, core_l, core_h)
    # 廊子左右立柱墙与高耸门楣（王上 6:3）
    porch_y = 4 * CUBIT - core_l / 2 - porch_l / 2
    add_box(bm_walls, -core_w / 2 + 1.2 * CUBIT, porch_y, BASE_Z + porch_h / 2, 2.4 * CUBIT, porch_l, porch_h)
    add_box(bm_walls, core_w / 2 - 1.2 * CUBIT, porch_y, BASE_Z + porch_h / 2, 2.4 * CUBIT, porch_l, porch_h)
    add_box(bm_walls, 0, porch_y, BASE_Z + porch_h - 3.5 * CUBIT, core_w, porch_l, 7 * CUBIT)
    # 门廊侧壁雉堞矮墙与严紧窗棂壁龛（王上 6:4）
    for s in (-1, 1):
        for i in range(6):
            wy = -16 * CUBIT + i * (40 * CUBIT / 5)
            add_box(bm_walls, s * (core_w / 2 + 0.12), wy, BASE_Z + 24 * CUBIT, 0.25, 1.4 * CUBIT, 2.8 * CUBIT)
    # 三层旁屋（5 / 6 / 7 肘阶梯式贴合东西南/南北西三面，王上 6:5-6）
    tier_h = 5.5 * CUBIT
    for tier in range(3):
        ext = (7 - tier) * CUBIT
        tz = BASE_Z + (tier + 0.5) * tier_h
        add_box(bm_walls, -(core_w / 2 + ext / 2), 6 * CUBIT, tz, ext, core_l - 2 * CUBIT, tier_h - 0.12)
        add_box(bm_walls, (core_w / 2 + ext / 2), 6 * CUBIT, tz, ext, core_l - 2 * CUBIT, tier_h - 0.12)
        add_box(bm_walls, 0, 4 * CUBIT + core_l / 2 + ext / 2, tz, core_w + 2 * ext, ext, tier_h - 0.12)
    finalize_mesh('temple_limestone_mass', bm_walls, m_stone, uv_scale=0.15)

    # 3. 黎巴嫩香柏木顶梁与平顶女墙（王上 6:9-10）
    bm_cedar = bmesh.new()
    add_box(bm_cedar, 0, 1 * CUBIT, BASE_Z + core_h + 0.35, core_w + 0.8, core_l + porch_l + 0.6, 0.70)
    # 旁屋木挑檐
    for tier in range(3):
        ext = (7 - tier) * CUBIT + 0.25
        tz = BASE_Z + (tier + 1) * tier_h
        add_box(bm_cedar, -(core_w / 2 + ext / 2), 6 * CUBIT, tz, ext, core_l - 1.5 * CUBIT, 0.22)
        add_box(bm_cedar, (core_w / 2 + ext / 2), 6 * CUBIT, tz, ext, core_l - 1.5 * CUBIT, 0.22)
    finalize_mesh('temple_cedar_roof', bm_cedar, m_cedar, uv_scale=0.3)

    # 4. 殿门包金双扇大门（王上 6:31-35）
    bm_gold = bmesh.new()
    door_y = 4 * CUBIT - core_l / 2 - 0.15
    add_box(bm_gold, 0, door_y, BASE_Z + 8 * CUBIT, 7.5 * CUBIT, 0.45, 16 * CUBIT)
    # 门框金饰线脚
    add_box(bm_gold, 0, door_y - 0.2, BASE_Z + 16.4 * CUBIT, 9.2 * CUBIT, 0.65, 1.0 * CUBIT)
    finalize_mesh('temple_gold_doors', bm_gold, m_gold, uv_scale=0.4)

    # 5. 雅斤与波阿斯双铜柱（柱身 18 肘 + 柱顶 5 肘 = 23 肘，圆周 12 肘 → 半径 ~0.86m，王上 7:15-22）
    bm_pillars = bmesh.new()
    col_y = porch_y - porch_l / 2 - 2.2 * CUBIT
    shaft_h = 18 * CUBIT
    cap_h = 5 * CUBIT
    r_shaft = (12 * CUBIT) / (2 * math.pi)
    for sx in (-1, 1):
        cx = sx * 6.5 * CUBIT
        # 石座铜 plinth
        add_cyl(bm_pillars, cx, col_y, BASE_Z + 0.25, r_shaft * 1.35, r_shaft * 1.25, 0.50, 20)
        # 18 肘铜柱身
        add_cyl(bm_pillars, cx, col_y, BASE_Z + 0.50 + shaft_h / 2, r_shaft, r_shaft * 0.94, shaft_h, 24)
        # 网子与两行石榴环饰
        for ring_z in (BASE_Z + 0.50 + shaft_h + 0.35, BASE_Z + 0.50 + shaft_h + 1.25):
            add_cyl(bm_pillars, cx, col_y, ring_z, r_shaft * 1.22, r_shaft * 1.22, 0.25, 20)
        # 5 肘百合花柱顶（王上 7:19, 22）
        add_cyl(bm_pillars, cx, col_y, BASE_Z + 0.50 + shaft_h + cap_h * 0.45, r_shaft * 0.95, r_shaft * 1.48, cap_h * 0.65, 24)
        add_cyl(bm_pillars, cx, col_y, BASE_Z + 0.50 + shaft_h + cap_h * 0.88, r_shaft * 1.48, r_shaft * 1.10, cap_h * 0.24, 24)

    # 东院铜祭坛与铜海由独立权威 GLB 挂载，严禁在圣殿主模型内重复内嵌
    finalize_mesh('temple_jachin_boaz_bronze', bm_pillars, m_bronze, smooth=True, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/solomon-temple.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('SOLOMON_TEMPLE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

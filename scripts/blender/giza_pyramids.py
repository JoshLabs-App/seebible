"""埃及古王国吉萨三大金字塔与狮身人面像缩尺地形台座（创世记 12 / 出埃及记背景）：Blender 无界面生成 → public/models/giza-pyramids.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/giza_pyramids.py -- --out public/models/giza-pyramids.glb
比例：缩尺地形微缩沙盘（整体高原台座 44×36 m，胡夫金字塔底宽 14 m 高 9 m，卡夫拉金字塔带顶层光滑白色石灰岩帽，孟卡拉金字塔及皇后小金字塔，东南侧狮身人面像与河谷神庙堤道）。
朝向：河谷神庙与狮身人面像面向东方（Blender -Y，glTF Y-up +Z）。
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

def gen_giza_block_mat(name: str):
    S = 512
    rng = np.random.default_rng(621)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 28, 14
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.10, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.05, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.72, 0.50])[None, None, :] * (0.86 + 0.14 * noise[..., None]) * (1 - 0.30 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.8 + 0.15 * noise, np.full((S, S), 0.88), 0.0)

def gen_tura_cap_mat(name: str):
    S = 256
    rng = np.random.default_rng(622)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.94, 0.90, 0.80])[None, None, :] * (0.93 + 0.07 * noise[..., None])
    return build_pbr_mat(name, col, 0.12 * noise, np.full((S, S), 0.52), 0.0)

def gen_desert_plateau_mat(name: str):
    S = 512
    rng = np.random.default_rng(623)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    dune = 0.5 + 0.5 * np.sin((u * 10 + np.sin(v * 6)) * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.86, 0.74, 0.52])[None, None, :] * (0.88 + 0.10 * dune[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * dune + 0.25 * noise, np.full((S, S), 0.92), 0.0)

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
    return ob

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_stepped_pyramid(bm: bmesh.types.BMesh, cx: float, cy: float, z0: float, base_w: float, height: float, tiers: int = 10, cap_cut: float = 1.0):
    """阶梯风化巨石堆砌金字塔身；若 cap_cut < 1.0 则顶部留给光滑石灰岩帽"""
    max_z = z0 + height * cap_cut
    for k in range(tiers):
        f0 = (k / tiers) * cap_cut
        f1 = ((k + 1) / tiers) * cap_cut
        w0 = base_w * (1.0 - f0)
        w1 = base_w * (1.0 - f1)
        zk0 = z0 + height * f0
        zk1 = z0 + height * f1
        h0, h1 = w0 / 2, w1 / 2
        v0 = [bm.verts.new((cx - h0, cy - h0, zk0)), bm.verts.new((cx + h0, cy - h0, zk0)),
              bm.verts.new((cx + h0, cy + h0, zk0)), bm.verts.new((cx - h0, cy + h0, zk0))]
        v1 = [bm.verts.new((cx - h1, cy - h1, zk1)), bm.verts.new((cx + h1, cy - h1, zk1)),
              bm.verts.new((cx + h1, cy + h1, zk1)), bm.verts.new((cx - h1, cy + h1, zk1))]
        bm.faces.new(list(reversed(v0)))
        bm.faces.new(v1)
        for i in range(4):
            ni = (i + 1) % 4
            bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))
    return max_z

def add_smooth_pyramid_cap(bm: bmesh.types.BMesh, cx: float, cy: float, z_start: float, base_w: float, height: float, cap_cut: float):
    w_bot = base_w * (1.0 - cap_cut)
    hb = w_bot / 2
    z_top = z_start + height * (1.0 - cap_cut)
    v0 = [bm.verts.new((cx - hb, cy - hb, z_start)), bm.verts.new((cx + hb, cy - hb, z_start)),
          bm.verts.new((cx + hb, cy + hb, z_start)), bm.verts.new((cx - hb, cy + hb, z_start))]
    vt = bm.verts.new((cx, cy, z_top))
    bm.faces.new(list(reversed(v0)))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((v0[i], v0[ni], vt))

def add_sphinx(bm: bmesh.types.BMesh, cx: float, cy: float, z0: float):
    """吉萨大狮身人面像：面向 -Y（东方河谷），蹲伏狮身+前爪+梦想石碑+Nemes法老头巾"""
    # 岩石基坑洼地护台
    add_box(bm, cx, cy, z0 + 0.16, 3.2, 6.2, 0.32)
    # 蹲伏狮身（长沿 Y 轴）
    add_box(bm, cx, cy + 0.8, z0 + 0.92, 1.55, 3.4, 1.25)
    add_box(bm, cx, cy + 2.35, z0 + 0.65, 1.35, 0.85, 0.72)  # 后臀
    # 雄健胸肩
    add_box(bm, cx, cy - 0.90, z0 + 1.15, 1.68, 1.15, 1.50)
    # 前伸左右狮爪
    for sx in (-0.52, 0.52):
        add_box(bm, cx + sx, cy - 2.15, z0 + 0.50, 0.44, 1.85, 0.44)
    # 双爪间梦想石碑（Dream Stele）
    add_box(bm, cx, cy - 1.75, z0 + 0.82, 0.52, 0.14, 0.82)
    # 颈与法老头颅
    bmesh.ops.create_uvsphere(bm, u_segments=14, v_segments=10, radius=0.58,
        matrix=Matrix.Translation((cx, cy - 1.05, z0 + 2.35)))
    # Nemes 标志性双侧垂肩头巾翼
    for sx in (-1, 1):
        add_box(bm, cx + sx * 0.52, cy - 0.92, z0 + 2.10, 0.34, 0.72, 1.10)
    add_box(bm, cx, cy - 0.72, z0 + 2.55, 1.12, 0.76, 0.62)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_plateau = gen_desert_plateau_mat('GizaDesertPlateau')
    m_blocks = gen_giza_block_mat('GizaLimestoneBlocks')
    m_cap = gen_tura_cap_mat('TuraWhiteLimestoneCap')

    # 1. 吉萨沙岩高原双层地形台座（44×36 m）
    bm_plat = bmesh.new()
    add_box(bm_plat, 0, 0, 0.40, 44.0, 36.0, 0.80)
    # 略高起的西部金字塔岩石台地
    add_box(bm_plat, -2.5, 1.5, 1.05, 36.0, 29.0, 0.50)
    finalize_mesh('giza_limestone_plateau', bm_plat, m_plateau, uv_scale=0.10)

    # 2. 三大金字塔、六座皇后小金字塔、河谷堤道与狮身人面像
    bm_stone = bmesh.new()
    Z_PLAT = 1.30
    # (a) 胡夫大金字塔（东北象限，最大，底边 14.0m，高 8.9m）
    add_stepped_pyramid(bm_stone, 8.2, 6.8, Z_PLAT, 14.0, 8.9, tiers=14, cap_cut=0.97)
    # 东侧三座皇后小金字塔
    for qy in (2.8, 6.4, 10.0):
        add_stepped_pyramid(bm_stone, 17.5, qy, Z_PLAT, 2.5, 1.6, tiers=5, cap_cut=1.0)
    # (b) 卡夫拉金字塔（中段略高处，底边 12.8m，高 8.5m，顶部 24% 留给白色图拉帽尖）
    khafre_cut_z = add_stepped_pyramid(bm_stone, -1.8, -0.6, Z_PLAT + 0.15, 12.8, 8.5, tiers=10, cap_cut=0.76)
    # (c) 孟卡拉金字塔（西南象限，底边 7.0m，高 4.5m）
    add_stepped_pyramid(bm_stone, -12.0, -8.8, Z_PLAT, 7.0, 4.5, tiers=9, cap_cut=1.0)
    for qx in (-14.5, -12.0, -9.5):
        add_stepped_pyramid(bm_stone, qx, -14.0, Z_PLAT, 2.0, 1.3, tiers=4, cap_cut=1.0)

    # 祭庙与斜穿高原连向狮身人面像的卡夫拉大堤道（causeway）
    add_box(bm_stone, 5.4, -0.6, Z_PLAT + 0.35, 2.4, 3.0, 0.70)  # 卡夫拉祭庙基址
    add_box(bm_stone, 9.0, -5.2, Z_PLAT + 0.20, 1.3, 10.5, 0.45, rot_z=0.58)
    add_box(bm_stone, 14.6, -11.4, 1.05, 3.6, 3.2, 0.85)  # 河谷神庙基址

    # 狮身人面像（位于吉萨东南侧石灰岩平台，面向 -Y/东方）
    add_sphinx(bm_stone, 10.2, -10.8, 0.80)
    finalize_mesh('giza_pyramids_sphinx', bm_stone, m_blocks, uv_scale=0.16)

    # 3. 卡夫拉金字塔顶端标志性光滑白色图拉石灰岩护面层
    bm_cap = bmesh.new()
    add_smooth_pyramid_cap(bm_cap, -1.8, -0.6, khafre_cut_z, 12.8, 8.5, 0.76)
    finalize_mesh('giza_khafre_white_cap', bm_cap, m_cap, uv_scale=0.22)

def main():
    out = parse_out_arg('public/models/giza-pyramids.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('GIZA_PYRAMIDS_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

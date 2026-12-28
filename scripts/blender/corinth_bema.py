"""哥林多大市集高台大理石审判台 Bema（使徒行传 18:12 / 哥林多考古遗址）：Blender 无界面生成 → public/models/corinth-bema.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/corinth_bema.py -- --out public/models/corinth-bema.glb
比例：1 场景单位 = 1 米。主体 12.0 m × 8.8 m × 高 4.8 m，包括大市集石铺台基、宽阔正面仪式台阶、双侧弧形石凳壁龛（Exedrae）、大理石护栏平台与立柱。
朝向：审判台正面石阶朝 Blender -Y（glTF Y-up +Z）。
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

def gen_blue_marble_mat(name: str):
    """哥林多蓝灰纹白色大理石"""
    S = 512
    rng = np.random.default_rng(1801)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    vein = 0.5 + 0.5 * np.sin(u * 12 + 2.4 * np.sin(v * 10))
    rows, cols = 10, 5
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.04, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.02, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.88, 0.89, 0.90])[None, None, :] * (0.90 + 0.07 * vein[..., None] - 0.05 * noise[..., None]) * (1 - 0.24 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.8 - 0.08 * noise, np.full((S, S), 0.45), 0.0)

def gen_limestone_core_mat(name: str):
    S = 512
    rng = np.random.default_rng(1802)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 10, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.03, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.80, 0.74, 0.62])[None, None, :] * (0.87 + 0.11 * (1 - seam[..., None]) - 0.09 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.12 * noise, np.full((S, S), 0.80), 0.0)

def gen_bronze_mat(name: str):
    S = 128
    rng = np.random.default_rng(1803)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.55, 0.40, 0.22])[None, None, :] * (0.86 + 0.14 * noise[..., None])
    return build_pbr_mat(name, col, 0.15 * noise, np.full((S, S), 0.36), 0.88)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.20):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.20):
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

def add_col(bm, cx, cy, z0, h, r):
    add_box(bm, cx, cy, z0 + 0.14, r * 2.8, r * 2.8, 0.28)
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=16, radius1=r, radius2=r * 0.86, depth=h - 0.56,
        matrix=Matrix.Translation((cx, cy, z0 + 0.28 + (h - 0.56) / 2)))
    add_box(bm, cx, cy, z0 + h - 0.14, r * 3.0, r * 3.0, 0.28)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_marble = gen_blue_marble_mat('CorinthBlueMarble')
    m_core = gen_limestone_core_mat('CorinthPorosLimestone')
    m_bronze = gen_bronze_mat('CorinthBronzePlaque')

    # 1. 石灰岩市集铺地基座与主讲台石芯（Podium Core）
    bm_core = bmesh.new()
    add_box(bm_core, 0, 0, 0.14, 12.2, 9.0, 0.28)
    # 主审判台实心台基（9.4 m × 4.6 m × 高 1.95 m）
    add_box(bm_core, 0, 0.85, 1.25, 9.4, 4.6, 1.95)
    # 两侧半封闭庭院翼墙（Exedrae 等待室石壁）
    for sx in (-1, 1):
        add_box(bm_core, sx * 5.2, -0.5, 1.45, 1.0, 5.4, 2.35)
        add_box(bm_core, sx * 4.5, -2.9, 1.15, 2.2, 0.85, 1.75)
    finalize_mesh('corinth_bema_limestone_core', bm_core, m_core, uv_scale=0.18)

    # 2. 白色与蓝纹大理石正面阔阶、平台面、栏板、方伯座椅（Sella）与双纪念柱
    bm_marble = bmesh.new()
    # 正面 6 级大理石仪式宽阶
    for s in range(6):
        t = s / 6.0
        add_box(bm_marble, 0, -1.65 - (5 - s) * 0.40, 0.28 + (s + 0.5) * 0.30, 6.2, 0.44, (s + 1) * 0.30)
    # 台顶大理石饰面与柱墩基座
    add_box(bm_marble, 0, 0.85, 2.28, 9.7, 4.8, 0.16)
    # 讲台前沿雕花大理石栏板与护栏柱（留出中央登台口）
    for sx in (-1, 1):
        add_box(bm_marble, sx * 2.95, -1.35, 2.75, 3.3, 0.26, 0.82)
        add_box(bm_marble, sx * 4.65, 0.85, 2.75, 0.28, 4.5, 0.82)
    add_box(bm_marble, 0, 3.05, 2.85, 9.5, 0.32, 1.05)
    # 两侧长凳（Exedrae 大理石长椅）
    for sx in (-1, 1):
        add_box(bm_marble, sx * 4.45, -0.45, 0.55, 0.65, 3.4, 0.52)
    # 后排四根纪念性科林斯大理石柱 + 顶梁（哥林多广场遗址高耸识别标志）
    for cx in (-3.8, -1.3, 1.3, 3.8):
        add_col(bm_marble, cx, 2.75, 2.36, h=2.45, r=0.22)
    add_box(bm_marble, 0, 2.75, 4.96, 8.8, 0.72, 0.36)
    # 中央地方官大理石高座（迦流审判宝座 Sella）与石踏台
    add_box(bm_marble, 0, 1.35, 2.52, 1.65, 1.25, 0.32)
    add_box(bm_marble, 0, 1.55, 2.95, 0.88, 0.68, 0.62)
    add_box(bm_marble, 0, 1.84, 3.45, 0.88, 0.14, 0.62)
    finalize_mesh('corinth_bema_marble_tribunal', bm_marble, m_marble, smooth=True, uv_scale=0.22)

    # 3. 讲台正面拉丁文铭牌铜板装饰
    bm_bronze = bmesh.new()
    add_box(bm_bronze, 0, -1.48, 1.45, 2.2, 0.08, 0.72)
    finalize_mesh('corinth_bema_bronze_inlay', bm_bronze, m_bronze, uv_scale=0.8)

def main():
    out = parse_out_arg('public/models/corinth-bema.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('CORINTH_BEMA_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

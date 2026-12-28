"""犹大山地垒石葡萄园守望楼与凿岩榨酒池（以赛亚书 5:1–2 / 马太福音 21:33）：Blender 无界面生成 → public/models/stone-watchtower-vineyard.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/stone_watchtower_vineyard.py -- --out public/models/stone-watchtower-vineyard.glb
比例：1 场景单位 = 1 米。山地梯田台地 9.6 m × 8.4 m × 守望楼高 4.9 m，含干砌块石微倾梯形守望楼、葡萄园矮石篱、葡萄藤木架及双级凿岩榨酒池（踏池+导流槽+集汁深池）。
朝向：守望楼正门与凿岩榨酒池朝向 Blender -Y（glTF Y-up +Z）。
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
    nrm = np.stack([-gx * 4.8, -gy * 4.8, np.ones_like(height)], axis=2)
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

def gen_dry_fieldstone_mat(name: str):
    """犹大山地干砌乱石墙（Shomerah 守望楼石块，缝隙阴影明显）"""
    S = 512
    rng = np.random.default_rng(2201)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 10, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.45 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.11, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.07, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.78, 0.72, 0.60])[None, None, :] * (0.82 + 0.16 * (1 - seam[..., None]) - 0.12 * noise[..., None]) * (1 - 0.40 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.18 * noise, np.full((S, S), 0.88), 0.0)

def gen_bedrock_press_mat(name: str):
    S = 256
    rng = np.random.default_rng(2202)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.78, 0.67])[None, None, :] * (0.84 + 0.14 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * noise, np.full((S, S), 0.80), 0.0)

def gen_vine_wood_mat(name: str):
    S = 256
    rng = np.random.default_rng(2203)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.38, 0.25, 0.15])[None, None, :] * (0.82 + 0.20 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * noise, np.full((S, S), 0.84), 0.0)

def gen_vine_leaf_mat(name: str):
    S = 256
    rng = np.random.default_rng(2204)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.28, 0.42, 0.18])[None, None, :] * (0.80 + 0.24 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.76), 0.0)

def gen_terrace_soil_mat(name: str):
    S = 256
    rng = np.random.default_rng(2205)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.52, 0.40, 0.28])[None, None, :] * (0.82 + 0.20 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * noise, np.full((S, S), 0.94), 0.0)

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

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_tapered_prism(bm, cx, cy, z0, z1, w0, w1):
    h0, h1 = w0 / 2, w1 / 2
    b = [bm.verts.new((cx - h0, cy - h0, z0)), bm.verts.new((cx + h0, cy - h0, z0)),
         bm.verts.new((cx + h0, cy + h0, z0)), bm.verts.new((cx - h0, cy + h0, z0))]
    t = [bm.verts.new((cx - h1, cy - h1, z1)), bm.verts.new((cx + h1, cy - h1, z1)),
         bm.verts.new((cx + h1, cy + h1, z1)), bm.verts.new((cx - h1, cy + h1, z1))]
    bm.faces.new((b[3], b[2], b[1], b[0]))
    bm.faces.new((t[0], t[1], t[2], t[3]))
    for i in range(4):
        j = (i + 1) % 4
        bm.faces.new((b[i], b[j], t[j], t[i]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_dry_fieldstone_mat('JudeanDryFieldstone')
    m_rock = gen_bedrock_press_mat('JudeanBedrock')
    m_wood = gen_vine_wood_mat('VineyardTimber')
    m_leaf = gen_vine_leaf_mat('VineyardFoliage')
    m_soil = gen_terrace_soil_mat('TerraceSoil')

    # 1. 山地梯田红土台地
    bm_soil = bmesh.new()
    add_box(bm_soil, 0, 0, 0.14, 9.6, 8.4, 0.28)
    finalize_mesh('vineyard_terrace_soil', bm_soil, m_soil, uv_scale=0.25)

    # 2. 干砌乱石葡萄园守望楼（Shomerah，下宽上收微倾方塔 + 顶层哨台女儿墙）+ 葡萄园围篱矮石墙
    bm_stone = bmesh.new()
    tx, ty = -1.8, 0.8
    # 下层石室塔身（宽 3.4m 收至 2.95m，高 3.9m）
    add_tapered_prism(bm_stone, tx, ty, 0.28, 4.18, 3.45, 2.95)
    # 塔顶石垛护墙（留出瞭望口）
    add_box(bm_stone, tx, ty - 1.32, 4.55, 3.0, 0.32, 0.74)
    add_box(bm_stone, tx, ty + 1.32, 4.55, 3.0, 0.32, 0.74)
    add_box(bm_stone, tx - 1.32, ty, 4.55, 0.32, 2.4, 0.74)
    add_box(bm_stone, tx + 1.32, ty, 4.55, 0.32, 2.4, 0.74)
    # 正门石框与过梁
    add_box(bm_stone, tx, ty - 1.65, 1.25, 1.35, 0.35, 1.95)
    # 围绕葡萄园的 L 形干砌矮石篱笆（Gader，赛 5:5）
    add_box(bm_stone, -4.3, -0.4, 0.72, 0.55, 7.2, 0.88)
    add_box(bm_stone, -0.2, 3.6, 0.72, 8.6, 0.55, 0.88)
    add_box(bm_stone, 4.3, 0.4, 0.72, 0.55, 6.2, 0.88)
    finalize_mesh('watchtower_dry_masonry', bm_stone, m_stone, uv_scale=0.26)

    # 3. 凿岩榨酒池（Gat：高位宽平踩葡萄槽 + 导流石槽 + 低位深集汁方池）
    bm_rock = bmesh.new()
    gx, gy = 1.95, -0.85
    # 整块露头石灰岩台
    add_box(bm_rock, gx, gy, 0.45, 3.2, 3.6, 0.36)
    # 上方踩葡萄池四围池壁（净空 2.2 × 1.8m）
    add_box(bm_rock, gx, gy + 1.55, 0.78, 2.8, 0.32, 0.42)
    add_box(bm_rock, gx - 1.25, gy + 0.65, 0.78, 0.32, 1.6, 0.42)
    add_box(bm_rock, gx + 1.25, gy + 0.65, 0.78, 0.32, 1.6, 0.42)
    add_box(bm_rock, gx - 0.72, gy - 0.25, 0.78, 1.35, 0.32, 0.42)
    add_box(bm_rock, gx + 0.72, gy - 0.25, 0.78, 1.35, 0.32, 0.42)
    # 下方较低的集汁方池（Yekev）围壁
    add_box(bm_rock, gx, gy - 1.35, 0.65, 1.75, 0.28, 0.34)
    add_box(bm_rock, gx - 0.74, gy - 0.85, 0.65, 0.28, 0.95, 0.34)
    add_box(bm_rock, gx + 0.74, gy - 0.85, 0.65, 0.28, 0.95, 0.34)
    finalize_mesh('vineyard_rockcut_winepress', bm_rock, m_rock, uv_scale=0.32)

    # 4. 守望楼木门、楼顶木棚架、斜靠木梯与葡萄藤木架
    bm_wood = bmesh.new()
    add_box(bm_wood, tx, ty - 1.62, 1.18, 0.95, 0.18, 1.72)
    # 守望楼顶遮阳木架与立柱
    for px in (tx - 1.1, tx + 1.1):
        bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=8, radius1=0.06, radius2=0.05, depth=1.35,
            matrix=Matrix.Translation((px, ty - 1.1, 4.85)))
    add_box(bm_wood, tx, ty - 0.4, 5.52, 2.6, 1.6, 0.10)
    # 两排葡萄藤架木桩与老藤枝干
    for vx in (-1.2, 0.2, 1.6, 3.0):
        for vy in (-3.0, -2.0):
            bmesh.ops.create_cone(bm_wood, cap_ends=True, cap_tris=False, segments=8, radius1=0.05, radius2=0.04, depth=0.95,
                matrix=Matrix.Translation((vx, vy, 0.72)))
    for vy in (-3.0, -2.0):
        add_box(bm_wood, 0.9, vy, 1.12, 4.6, 0.06, 0.06)
    finalize_mesh('vineyard_wood_trellis', bm_wood, m_wood, uv_scale=0.7)

    # 5. 葡萄叶丛冠层
    bm_leaf = bmesh.new()
    for vx in (-1.0, 0.0, 1.0, 2.0, 3.0):
        for vy in (-3.0, -2.0):
            bmesh.ops.create_uvsphere(bm_leaf, u_segments=8, v_segments=6, radius=0.38,
                matrix=Matrix.Translation((vx, vy, 1.18)) @ Matrix.Diagonal((1.3, 0.85, 0.65, 1.0)))
    finalize_mesh('vineyard_grape_foliage', bm_leaf, m_leaf, smooth=True, uv_scale=1.2)

def main():
    out = parse_out_arg('public/models/stone-watchtower-vineyard.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('STONE_WATCHTOWER_VINEYARD_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

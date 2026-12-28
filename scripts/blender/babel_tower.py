"""巴别多层泥砖塔庙雏形（创世记 11:1–9）：Blender 无界面生成 → public/models/babel-tower.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/babel_tower.py -- --out public/models/babel-tower.glb
比例：1 场景单位 = 1 米。底边 46×46 m，五层阶梯泥砖/烧砖塔台加未完工顶层与木脚手架（忠实体现创 11:8「停工不造那城」），总高约 36 m。
朝向：三重登塔主阶梯朝向 Blender -Y（glTF Y-up +Z）。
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

def gen_baked_brick_mat(name: str):
    """烧砖与石漆灰泥程序化贴图（创 11:3：拿砖当石头，又拿石漆当灰泥）"""
    S = 512
    rng = np.random.default_rng(501)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 20, 10
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    mortar = np.maximum(
        np.clip(1 - np.minimum(fv, 1 - fv) / 0.09, 0, 1),
        np.clip(1 - np.minimum(fu, 1 - fu) / 0.045, 0, 1)
    )
    tone = ((np.sin(row * 31.7 + np.floor(u * cols) * 14.3) * 4321.9) % 1)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    brick_col = np.array([0.74, 0.50, 0.32])[None, None, :] * (0.86 + 0.16 * tone[..., None] - 0.10 * noise[..., None])
    bitumen = np.array([0.14, 0.12, 0.10])[None, None, :]  # 石漆深暗灰泥缝
    col = brick_col * (1 - 0.72 * mortar[..., None]) + bitumen * (0.72 * mortar[..., None])
    h = (1 - mortar) * (0.85 - 0.15 * noise)
    r = np.clip(0.84 - 0.12 * mortar + 0.10 * noise, 0.1, 1.0)
    return build_pbr_mat(name, col, h, r, 0.0)

def gen_mudbrick_mat(name: str):
    S = 256
    rng = np.random.default_rng(502)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.66, 0.54, 0.39])[None, None, :] * (0.86 + 0.18 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * noise, np.full((S, S), 0.90), 0.0)

def gen_timber_mat(name: str):
    S = 256
    rng = np.random.default_rng(503)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 100)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.42, 0.28, 0.16])[None, None, :] * (0.85 + 0.18 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * grain + 0.10 * noise, np.full((S, S), 0.78), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.12):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, uv_scale: float = 0.12):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def add_battered_tier(bm: bmesh.types.BMesh, z0: float, h: float, w_bot: float, w_top: float, buttresses: int):
    hb, ht = w_bot / 2, w_top / 2
    v0 = [bm.verts.new((-hb, -hb, z0)), bm.verts.new((hb, -hb, z0)), bm.verts.new((hb, hb, z0)), bm.verts.new((-hb, hb, z0))]
    v1 = [bm.verts.new((-ht, -ht, z0 + h)), bm.verts.new((ht, -ht, z0 + h)), bm.verts.new((ht, ht, z0 + h)), bm.verts.new((-ht, ht, z0 + h))]
    bm.faces.new(v1)
    bm.faces.new(list(reversed(v0)))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))
    # 美索不达米亚扶壁凹槽（每面均匀分布）
    for i in range(buttresses):
        t = (i + 0.5) / buttresses - 0.5
        pos = t * (w_top * 0.84)
        bw, bd = 0.85, 0.55
        for side_x, side_y, sx, sy in [(0, -ht - bd * 0.3, bw, bd), (0, ht + bd * 0.3, bw, bd),
                                       (-ht - bd * 0.3, 0, bd, bw), (ht + bd * 0.3, 0, bd, bw)]:
            cx = pos if side_x == 0 else side_x
            cy = pos if side_y == 0 else side_y
            bmesh.ops.create_cube(bm, size=1.0,
                matrix=Matrix.Translation((cx, cy, z0 + h / 2)) @ Matrix.Diagonal((sx, sy, h * 0.94, 1.0)))

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_y=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_y, 4, 'Y') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_brick = gen_baked_brick_mat('BabelKilnBrick')
    m_mud = gen_mudbrick_mat('BabelMudCore')
    m_wood = gen_timber_mat('BabelScaffolding')

    bm_tiers = bmesh.new()
    tiers = [
        (0.0, 9.5, 46.0, 42.5, 11),
        (9.5, 7.5, 35.5, 32.8, 9),
        (17.0, 6.2, 26.5, 24.4, 7),
        (23.2, 5.2, 18.8, 17.2, 5),
    ]
    for z0, h, wb, wt, nb in tiers:
        add_battered_tier(bm_tiers, z0, h, wb, wt, nb)

    # 三重登塔阶梯（正前 -Y 汇合阶梯，向上延伸至第三层平台）
    # 中轴坡道梯
    for s in range(18):
        f = s / 18
        sy = -29.0 + f * 14.5
        sz = 0.5 + f * 16.5
        add_box(bm_tiers, 0.0, sy, sz / 2, 4.4, 1.1, sz)
    # 左右翼对称侧阶梯（紧贴第一层正壁爬升）
    for side in (-1, 1):
        for s in range(12):
            f = s / 12
            sx = side * (16.5 - f * 12.5)
            sz = 0.8 + f * 9.0
            add_box(bm_tiers, sx, -21.8, sz / 2, 1.3, 3.2, sz)
    # 阶梯合流门楼
    add_box(bm_tiers, 0.0, -17.5, 11.2, 7.2, 4.6, 4.2)

    # 顶层未完工砖垛（创 11:8 停工痕迹：半边垒至 34m，另半边参差缺口）
    z4 = 28.4
    add_box(bm_tiers, -2.5, 1.5, z4 + 2.6, 7.2, 9.5, 5.2)
    add_box(bm_tiers, 3.2, 3.0, z4 + 1.8, 4.5, 6.5, 3.6)
    add_box(bm_tiers, 2.5, -3.2, z4 + 0.9, 5.2, 4.2, 1.8)
    finalize_mesh('babel_baked_brick_ziggurat', bm_tiers, m_brick, uv_scale=0.10)

    # 平原夯土基座与泥砖散堆
    bm_base = bmesh.new()
    add_box(bm_base, 0, -2.0, -0.4, 62.0, 66.0, 0.8)
    add_box(bm_base, -18.0, -24.0, 0.55, 3.8, 2.8, 1.1)
    add_box(bm_base, 17.5, -24.5, 0.45, 3.2, 2.6, 0.9)
    finalize_mesh('babel_shinar_plain_base', bm_base, m_mud, uv_scale=0.08)

    # 未完工顶层木脚手架与吊木斜梁
    bm_scaf = bmesh.new()
    for sx in (-6.8, -2.0, 2.8, 6.6):
        add_box(bm_scaf, sx, -5.8, z4 + 3.2, 0.28, 0.28, 6.4)
        add_box(bm_scaf, sx, 5.8, z4 + 3.2, 0.28, 0.28, 6.4)
    for hz in (z4 + 2.4, z4 + 5.2):
        add_box(bm_scaf, 0.0, -5.8, hz, 14.0, 0.24, 0.26)
        add_box(bm_scaf, 0.0, 5.8, hz, 14.0, 0.24, 0.26)
    # 起重吊臂斜梁
    add_box(bm_scaf, 1.8, -2.0, z4 + 6.8, 8.5, 0.32, 0.34, rot_y=-0.42)
    finalize_mesh('babel_unfinished_scaffolding', bm_scaf, m_wood, uv_scale=0.4)

def main():
    out = parse_out_arg('public/models/babel-tower.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('BABEL_TOWER_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

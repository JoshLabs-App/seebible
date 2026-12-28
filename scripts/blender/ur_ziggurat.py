"""古吾珥阶梯塔庙与大斜坡（创世记 11:31 / 伊拉克乌尔遗址 Tell el-Muqayyar 复原）：Blender 无界面生成 → public/models/ur-ziggurat.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/ur_ziggurat.py -- --out public/models/ur-ziggurat.glb
比例：1 场景单位 = 1 米。实测新苏美尔大塔庙基底 64×45 m，三层收分泥砖/烧砖阶梯塔台 + 东北面标志性三重汇合大斜坡阶梯 + 顶层月神南纳蓝釉带神庙，总高 ~27 m。
朝向：三重汇合大斜坡正面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_sumerian_brick_mat(name: str, ochre: bool = True):
    S = 512
    rng = np.random.default_rng(1001 if ochre else 1002)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 18, 9
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.80, 0.62, 0.42]) if ochre else np.array([0.14, 0.28, 0.56])
    col = base[None, None, :] * (0.86 + 0.16 * noise[..., None]) * (1 - 0.30 * seam[..., None])
    r = np.full((S, S), 0.86 if ochre else 0.32)
    return build_pbr_mat(name, col, (1 - seam) * 0.75 + 0.15 * noise, r, 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.10):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, uv_scale: float = 0.10):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)

def add_battered_rect_tier(bm, cx, cy, z0, h, wx_bot, wy_bot, wx_top, wy_top, bx_count, by_count):
    hxb, hyb = wx_bot / 2, wy_bot / 2
    hxt, hyt = wx_top / 2, wy_top / 2
    v0 = [bm.verts.new((cx - hxb, cy - hyb, z0)), bm.verts.new((cx + hxb, cy - hyb, z0)),
          bm.verts.new((cx + hxb, cy + hyb, z0)), bm.verts.new((cx - hxb, cy + hyb, z0))]
    v1 = [bm.verts.new((cx - hxt, cy - hyt, z0 + h)), bm.verts.new((cx + hxt, cy - hyt, z0 + h)),
          bm.verts.new((cx + hxt, cy + hyt, z0 + h)), bm.verts.new((cx - hxt, cy + hyt, z0 + h))]
    bm.faces.new(v1)
    bm.faces.new(list(reversed(v0)))
    for i in range(4):
        ni = (i + 1) % 4
        bm.faces.new((v0[i], v0[ni], v1[ni], v1[i]))
    # 沿四壁添加美索不达米亚扶壁凸柱（buttresses）
    for i in range(bx_count):
        px = cx + ((i + 0.5) / bx_count - 0.5) * wx_top * 0.88
        for sy in (-1, 1):
            bmesh.ops.create_cube(bm, size=1.0,
                matrix=Matrix.Translation((px, cy + sy * (hyt + 0.25), z0 + h / 2)) @ Matrix.Diagonal((0.95, 0.70, h * 0.94, 1.0)))
    for j in range(by_count):
        py = cy + ((j + 0.5) / by_count - 0.5) * wy_top * 0.88
        for sx in (-1, 1):
            bmesh.ops.create_cube(bm, size=1.0,
                matrix=Matrix.Translation((cx + sx * (hxt + 0.25), py, z0 + h / 2)) @ Matrix.Diagonal((0.70, 0.95, h * 0.94, 1.0)))

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_brick = gen_sumerian_brick_mat('UrBakedBrick', ochre=True)
    m_glaze = gen_sumerian_brick_mat('UrBlueGlazedBrick', ochre=False)

    bm = bmesh.new()
    # 沙地台基垫板
    add_box(bm, 0, -2.0, -0.35, 76.0, 62.0, 0.70)

    # 第一层（64×45×11 m）
    add_battered_rect_tier(bm, 0, 0, 0.0, 11.0, 64.0, 45.0, 60.0, 41.5, 15, 11)
    # 第二层（略偏后 +2.5 m 留出前阶平台）
    add_battered_rect_tier(bm, 0, 2.2, 11.0, 5.8, 42.0, 29.0, 39.2, 26.5, 10, 7)
    # 第三层
    add_battered_rect_tier(bm, 0, 3.0, 16.8, 4.4, 24.0, 18.0, 22.0, 16.2, 6, 5)

    # 标志性三重汇合大斜坡阶梯（正前 -Y）：中轴长斜坡 + 左右紧贴一层的对称斜梯
    for s in range(24):
        f = s / 24
        sy = -33.5 + f * 15.0
        sz = 0.4 + f * 11.0
        add_box(bm, 0.0, sy, sz / 2, 4.2, 0.9, sz)
        # 左右梯壁矮栏
        for sx in (-2.4, 2.4):
            add_box(bm, sx, sy, sz + 0.35, 0.65, 0.9, 0.70)
    # 左右翼对称台阶，沿一层前壁向中轴门楼爬升
    for side in (-1, 1):
        for s in range(18):
            f = s / 18
            sx = side * (25.5 - f * 21.5)
            sz = 0.5 + f * 10.6
            add_box(bm, sx, -22.2, sz / 2, 1.4, 3.4, sz)
            add_box(bm, sx, -24.1, sz + 0.35, 1.4, 0.55, 0.70)
    # 合流门楼与二层续阶
    add_box(bm, 0.0, -18.5, 12.6, 7.6, 5.2, 4.2)
    for s in range(10):
        f = s / 10
        sy = -16.0 + f * 5.2
        sz = 11.0 + f * 5.8
        add_box(bm, 0.0, sy, (sz + 11.0) / 2 - 5.5, 3.8, 0.8, sz)
    finalize_mesh('ur_ziggurat_brick_mass', bm, m_brick, uv_scale=0.09)

    # 顶层月神南纳蓝釉砖神庙（立于第三层平台顶部 z = 21.2 m）
    bm_shrine = bmesh.new()
    add_box(bm_shrine, 0, 3.2, 21.2 + 2.4, 13.5, 10.5, 4.8)
    add_box(bm_shrine, 0, 3.2, 21.2 + 5.1, 14.1, 11.1, 0.7)
    finalize_mesh('ur_summit_glazed_shrine', bm_shrine, m_glaze, uv_scale=0.16)

def main():
    out = parse_out_arg('public/models/ur-ziggurat.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('UR_ZIGGURAT_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

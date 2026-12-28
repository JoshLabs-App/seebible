"""第二圣殿未动铁器白石燔祭坛及南向斜坡 Keves（《米示拿·尺寸篇》3:1–4；申 27:5；拉 3:2）：
Blender 无界面生成 → public/models/second-temple-stone-altar.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/second_temple_stone_altar.py -- --out public/models/second-temple-stone-altar.glb
比例：1 肘 = 0.45 m。基座 32×32 肘（14.4 m）逐层收分（Yesod → Sovev → 坛顶），南侧斜坡长 32 肘宽 16 肘。
朝向：南向斜坡朝 Blender -Y（glTF Y-up +Z），故 rotY=0 时斜坡精确朝南（+Z）。
"""
import argparse, os, sys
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

def build_pbr_mat(name: str, albedo: np.ndarray, height: np.ndarray, rough: np.ndarray):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes['Principled BSDF']
    alb_img = make_img(f'{name}_alb', albedo, False)
    gy, gx = np.gradient(height)
    nrm = np.stack([-gx * 4.0, -gy * 4.0, np.ones_like(height)], axis=2)
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    nrm_img = make_img(f'{name}_nrm', nrm * 0.5 + 0.5, True)
    orm = np.stack([np.ones_like(rough), np.clip(rough, 0.04, 1.0), np.zeros_like(rough)], axis=2)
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

def gen_whitewashed_stone_mat(name: str):
    S = 256
    rng = np.random.default_rng(801)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.93, 0.90, 0.83])[None, None, :] * (0.92 + 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.88))

def gen_coal_mat(name: str):
    S = 128
    rng = np.random.default_rng(802)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    glow = np.clip((noise - 0.60) * 2.3, 0, 1)
    col = np.array([0.16, 0.14, 0.13])[None, None, :] * (1 - glow[..., None]) + np.array([0.96, 0.35, 0.06])[None, None, :] * glow[..., None]
    return build_pbr_mat(name, col, 0.5 * noise, np.full((S, S), 0.90))

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.2):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 0.22)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    return ob

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_wedge_ramp(bm, w: float, length: float, h_top: float, y_top: float):
    """连续平滑无阶梯斜坡 Keves（南端 y_top - length 接地 z=0，北端 y_top 接至绕行台 z=h_top）"""
    x0, x1 = -w / 2, w / 2
    y0, y1 = y_top - length, y_top
    v000 = bm.verts.new((x0, y0, 0.0))
    v100 = bm.verts.new((x1, y0, 0.0))
    v010 = bm.verts.new((x0, y1, 0.0))
    v110 = bm.verts.new((x1, y1, 0.0))
    v011 = bm.verts.new((x0, y1, h_top))
    v111 = bm.verts.new((x1, y1, h_top))
    bm.faces.new((v000, v100, v111, v011))  # 坡面
    bm.faces.new((v010, v110, v111, v011))  # 北接面
    bm.faces.new((v000, v010, v011))        # 西侧三角
    bm.faces.new((v100, v111, v110))        # 东侧三角
    bm.faces.new((v000, v010, v110, v100))  # 底面

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_white = gen_whitewashed_stone_mat('UnhewnPlasterStone')
    m_coal = gen_coal_mat('StoneAltarEmbers')

    # 1. 32×32 肘逐层收分白石祭坛（Middot 3:1）+ 南侧 32×16 肘无阶斜坡（Middot 3:3）
    bm = bmesh.new()
    w1, h1 = 32 * CUBIT, 1 * CUBIT
    w2, h2 = 30 * CUBIT, 5 * CUBIT
    w3, h3 = 28 * CUBIT, 3 * CUBIT
    w4, h4 = 24 * CUBIT, 1 * CUBIT

    add_box(bm, 0, 0, h1 / 2, w1, w1, h1)
    add_box(bm, 0, 0, h1 + h2 / 2, w2, w2, h2)
    add_box(bm, 0, 0, h1 + h2 + h3 / 2, w3, w3, h3)
    add_box(bm, 0, 0, h1 + h2 + h3 + h4 / 2, w4, w4, h4)

    # 四角 1×1×1 肘石角（Middot 3:1）
    top_z = h1 + h2 + h3 + h4
    for sx in (-1, 1):
        for sy in (-1, 1):
            add_box(bm, sx * (w4 / 2 - 0.55 * CUBIT), sy * (w4 / 2 - 0.55 * CUBIT), top_z + 0.5 * CUBIT, 1.1 * CUBIT, 1.1 * CUBIT, 1.0 * CUBIT)

    # 南向平滑斜坡 Keves（Middot 3:3：长 32 肘，宽 16 肘，接于南侧绕行台）
    add_wedge_ramp(bm, 16 * CUBIT, 28 * CUBIT, h1 + h2 + h3, -w3 / 2)
    finalize_mesh('stone_altar_unhewn_keves', bm, m_white)

    # 2. 坛顶灰烬炭火层
    bm_coal = bmesh.new()
    add_box(bm_coal, 0, 0, top_z + 0.08, w4 * 0.72, w4 * 0.72, 0.16)
    finalize_mesh('stone_altar_embers', bm_coal, m_coal)

def main():
    out = parse_out_arg('public/models/second-temple-stone-altar.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('SECOND_TEMPLE_STONE_ALTAR_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

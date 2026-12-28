"""所罗巴伯波斯归回期简朴第二圣殿（拉 3:12, 6:3；Ritmeyer 500 肘台地基准）：Blender 无界面生成 → public/models/zerubbabel-temple.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/zerubbabel_temple.py -- --out public/models/zerubbabel-temple.glb
特点：质朴灰白石灰岩砌体 + 黎巴嫩香柏木平顶横梁 + 简朴铜木大门；绝无希律大理石柱廊、重金立面与罗马安东尼亚堡。
朝向：正面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_weathered_ashlar_mat(name: str):
    S = 512
    rng = np.random.default_rng(701)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows = 14
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / 7) * 7) % 1
    seam = np.maximum(
        np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1),
        np.clip(1 - np.minimum(fu, 1 - fu) / 0.03, 0, 1)
    )
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    stone = np.array([0.81, 0.75, 0.64])[None, None, :]
    col = stone * (0.90 - 0.08 * noise[..., None]) * (1 - 0.25 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * (0.8 - 0.15 * noise), np.full((S, S), 0.86))

def gen_cedar_mat(name: str):
    S = 256
    rng = np.random.default_rng(702)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + np.sin(v * 18) * 2)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.42, 0.26, 0.15])[None, None, :] * (0.84 + 0.18 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain, np.full((S, S), 0.76))

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.16):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, uv_scale: float = 0.16):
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

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_weathered_ashlar_mat('ZerubbabelAshlar')
    m_cedar = gen_cedar_mat('ZerubbabelCedar')

    # 1. 简朴石基与东阶（比所罗门低矮朴素）
    bm_plinth = bmesh.new()
    PL_W, PL_L, PL_H = 38 * CUBIT, 76 * CUBIT, 4 * CUBIT
    add_box(bm_plinth, 0, 1.5, PL_H / 2, PL_W, PL_L, PL_H)
    steps = 8
    stair_w, stair_d = 18 * CUBIT, 10 * CUBIT
    for i in range(steps):
        sh = PL_H * (i + 1) / steps
        sy = -PL_L / 2 + 1.5 - stair_d * (1 - (i + 0.5) / steps)
        add_box(bm_plinth, 0, sy, sh / 2, stair_w, stair_d / steps + 0.05, sh)
    finalize_mesh('zerubbabel_plinth_stairs', bm_plinth, m_stone, uv_scale=0.14)

    # 2. 质朴石墙主殿 + 简朴前廊（无包金雕饰、无希律高耸双翼）
    bm_walls = bmesh.new()
    BASE_Z = PL_H
    core_w, core_l, core_h = 20 * CUBIT, 54 * CUBIT, 24 * CUBIT
    porch_l, porch_h = 8 * CUBIT, 23 * CUBIT
    add_box(bm_walls, 0, 3 * CUBIT, BASE_Z + core_h / 2, core_w, core_l, core_h)
    porch_y = 3 * CUBIT - core_l / 2 - porch_l / 2
    add_box(bm_walls, -core_w / 2 + 1.4 * CUBIT, porch_y, BASE_Z + porch_h / 2, 2.8 * CUBIT, porch_l, porch_h)
    add_box(bm_walls, core_w / 2 - 1.4 * CUBIT, porch_y, BASE_Z + porch_h / 2, 2.8 * CUBIT, porch_l, porch_h)
    add_box(bm_walls, 0, porch_y, BASE_Z + porch_h - 3.0 * CUBIT, core_w, porch_l, 6 * CUBIT)
    # 简朴矮侧室（仅两层低矮石室）
    for tier in range(2):
        ext = (5.5 - tier * 1.2) * CUBIT
        tz = BASE_Z + (tier + 0.5) * (5.5 * CUBIT)
        add_box(bm_walls, -(core_w / 2 + ext / 2), 5 * CUBIT, tz, ext, core_l - 3 * CUBIT, 5.2 * CUBIT)
        add_box(bm_walls, (core_w / 2 + ext / 2), 5 * CUBIT, tz, ext, core_l - 3 * CUBIT, 5.2 * CUBIT)
    # 简朴女墙垛口
    add_box(bm_walls, 0, 3 * CUBIT - porch_l / 2, BASE_Z + core_h + 0.4, core_w + 0.4, core_l + porch_l + 0.4, 0.8)
    finalize_mesh('zerubbabel_stone_sanctuary', bm_walls, m_stone, uv_scale=0.16)

    # 3. 黎巴嫩香柏木顶梁与质朴木门（拉 6:4「三层大石头、一层新木料」）
    bm_wood = bmesh.new()
    add_box(bm_wood, 0, 3 * CUBIT - porch_l / 2, BASE_Z + core_h + 0.05, core_w + 0.6, core_l + porch_l + 0.6, 0.45)
    # 嵌木筋带（拉 6:4 特征）
    for hz in (BASE_Z + 8 * CUBIT, BASE_Z + 16 * CUBIT):
        add_box(bm_wood, 0, 3 * CUBIT, hz, core_w + 0.25, core_l + 0.25, 0.42)
    door_y = 3 * CUBIT - core_l / 2 - 0.15
    add_box(bm_wood, 0, door_y, BASE_Z + 6.5 * CUBIT, 6.2 * CUBIT, 0.45, 13 * CUBIT)
    finalize_mesh('zerubbabel_cedar_beams_doors', bm_wood, m_cedar, uv_scale=0.28)

def main():
    out = parse_out_arg('public/models/zerubbabel-temple.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('ZERUBBABEL_TEMPLE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

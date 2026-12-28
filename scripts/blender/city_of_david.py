"""耶路撒冷大卫城阶梯石护坡与锡安城堡（撒母耳记下 5:6–10）：Blender 无界面生成 → public/models/city-of-david.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/city_of_david.py -- --out public/models/city-of-david.glb
比例：1 场景单位 = 1 米。缩尺山脊地形台座 26×32 m，汲沦谷东坡 10 级铁器时代阶梯石护坡（Stepped Stone Structure）直上山脊锡安城堡/大卫王宫（总高 ~16 m）。
朝向：标志性阶梯石护坡与锡安堡垒正面朝向 Blender -Y（glTF Y-up +Z）。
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

def gen_judean_stone_mat(name: str, weathered: bool = False):
    S = 512
    rng = np.random.default_rng(721 if not weathered else 722)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 16, 8
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    base = np.array([0.85, 0.77, 0.62]) if not weathered else np.array([0.74, 0.67, 0.54])
    col = base[None, None, :] * (0.85 + 0.15 * noise[..., None]) * (1 - 0.32 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.8 + 0.16 * noise, np.full((S, S), 0.84), 0.0)

def gen_hillside_mat(name: str):
    S = 512
    rng = np.random.default_rng(723)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    strata = 0.5 + 0.5 * np.sin((v * 18 + np.sin(u * 8)) * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.70, 0.62, 0.46])[None, None, :] * (0.82 + 0.16 * strata[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * strata + 0.3 * noise, np.full((S, S), 0.90), 0.0)

def gen_cedar_roof_mat(name: str):
    S = 256
    rng = np.random.default_rng(724)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 60)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.48, 0.30, 0.16])[None, None, :] * (0.84 + 0.16 * grain[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.35 * grain + 0.15 * noise, np.full((S, S), 0.76), 0.0)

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

def add_box(bm, cx, cy, cz, sx, sy, sz, rot_z=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rot_z, 4, 'Z') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_hill = gen_hillside_mat('OphelRidgeBedrock')
    m_buttress = gen_judean_stone_mat('SteppedStoneStructure', weathered=True)
    m_citadel = gen_judean_stone_mat('ZionCitadelAshlar', weathered=False)
    m_cedar = gen_cedar_roof_mat('DavidPalaceCedar')

    # 1. 大卫城山脊陡坡岩基（南坡/东坡朝 -Y 下泄至基训泉谷底）
    bm_hill = bmesh.new()
    add_box(bm_hill, 0, 0, 0.5, 26.0, 32.0, 1.0)
    # 逐层抬升的山脊岩脊核心
    for tier in range(5):
        f = tier / 5
        tz = 1.0 + tier * 1.6
        ty = 2.0 + tier * 1.9
        tw = 22.0 - tier * 1.5
        td = 24.0 - tier * 3.8
        add_box(bm_hill, 0, ty, tz + 0.8, tw, td, 1.6)
    finalize_mesh('david_city_ridge_bedrock', bm_hill, m_hill, uv_scale=0.12)

    # 2. 铁器时代标志性阶梯石护坡（Stepped Stone Structure，10 级叠砌巨石护壁与扶墙墩）
    bm_step = bmesh.new()
    for s in range(10):
        f = s / 10
        sz = 1.6 + s * 0.82
        sy = -8.5 + s * 0.92
        sw = 13.5 - s * 0.35
        add_box(bm_step, 0, sy, sz / 2 + 0.5, sw, 1.25, sz - 0.5)
    # 沿护坡两侧及中部纵向防滑石扶墙肋
    for px in (-4.8, -1.6, 1.6, 4.8):
        for s in range(5):
            sz = 2.2 + s * 1.55
            sy = -8.0 + s * 1.85
            add_box(bm_step, px, sy, sz / 2 + 0.5, 0.95, 1.6, sz - 0.3)
    # 山脚东侧基训泉水源护堡（Fortified Spring Tower）
    add_box(bm_step, 7.6, -10.8, 2.2, 4.4, 4.0, 3.6)
    add_box(bm_step, 7.6, -10.8, 4.2, 4.6, 4.2, 0.5)
    finalize_mesh('david_city_stepped_stone_structure', bm_step, m_buttress, uv_scale=0.16)

    # 3. 锡安城堡（Citadel of Zion / 大石头宫堡）与山脊梯级民居院落
    bm_cit = bmesh.new()
    SUMMIT_Z = 9.0
    # 城堡厚重石筑城墙围合与四角望楼（撒下 5:7, 9 大卫从米罗往里修筑）
    add_box(bm_cit, 0, 6.2, SUMMIT_Z + 2.4, 14.8, 11.4, 4.8)
    # 护坡顶缘前沿堡垒雉堞女墙与双角塔
    for sx in (-1, 1):
        tx = sx * 6.4
        add_box(bm_cit, tx, 0.8, SUMMIT_Z + 3.4, 3.2, 3.2, 6.8)
        for dx in (-1.1, 0.0, 1.1):
            add_box(bm_cit, tx + dx, -0.65, SUMMIT_Z + 7.1, 0.65, 0.45, 0.65)
            add_box(bm_cit, tx + dx, 2.25, SUMMIT_Z + 7.1, 0.65, 0.45, 0.65)
    # 城堡正中主堡高塔（大卫王堡垒中心塔楼）
    add_box(bm_cit, 0, 5.4, SUMMIT_Z + 5.6, 6.8, 5.8, 3.2)
    for dx in (-2.6, -1.3, 0.0, 1.3, 2.6):
        add_box(bm_cit, dx, 2.65, SUMMIT_Z + 7.5, 0.65, 0.45, 0.65)
        add_box(bm_cit, dx, 8.15, SUMMIT_Z + 7.5, 0.65, 0.45, 0.65)

    # 城垣两侧及后脊阶梯式平顶院落民居（依山势错落）
    houses = [
        (-8.4, 1.5, 6.8, 3.6, 4.2, 3.2),
        (-8.6, 6.2, 7.6, 3.8, 4.4, 3.4),
        (8.4, 1.2, 6.6, 3.8, 4.2, 3.2),
        (8.6, 6.0, 7.4, 3.6, 4.6, 3.4),
        (-4.2, 12.6, 8.8, 4.8, 3.8, 3.2),
        (4.2, 12.8, 8.6, 4.6, 3.8, 3.2),
    ]
    for hx, hy, hz, sx, sy, sz in houses:
        add_box(bm_cit, hx, hy, hz + sz / 2, sx, sy, sz)
    finalize_mesh('david_city_zion_citadel', bm_cit, m_citadel, uv_scale=0.16)

    # 4. 香柏木王宫平顶屋梁与门窗过梁（撒下 5:11 推罗王希兰送来香柏木建大卫宫室）
    bm_cedar = bmesh.new()
    add_box(bm_cedar, 0, 5.4, SUMMIT_Z + 7.25, 6.2, 5.2, 0.25)
    add_box(bm_cedar, 0, 0.6, SUMMIT_Z + 2.8, 2.4, 0.6, 3.2)  # 城堡南门香柏木大门
    for hx, hy, hz, sx, sy, sz in houses:
        add_box(bm_cedar, hx, hy, hz + sz + 0.10, sx - 0.3, sy - 0.3, 0.20)
    finalize_mesh('david_city_cedar_roofs', bm_cedar, m_cedar, uv_scale=0.35)

def main():
    out = parse_out_arg('public/models/city-of-david.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('CITY_OF_DAVID_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

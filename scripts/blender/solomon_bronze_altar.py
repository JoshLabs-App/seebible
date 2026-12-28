"""所罗门第一圣殿大型固定青铜燔祭坛（代下 4:1）：Blender 无界面生成 → public/models/solomon-bronze-altar.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/solomon_bronze_altar.py -- --out public/models/solomon-bronze-altar.glb
比例：1 肘 = 0.45 m。坛身 20×20 肘 = 9.0×9.0 m，高 10 肘 = 4.5 m（无扛杠，区别于出 27 章 5×5 肘会幕便携坛）。
朝向：登坛斜坡朝 Blender -Y（glTF Y-up +Z）。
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

def gen_bronze_mat(name: str):
    S = 256
    rng = np.random.default_rng(601)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 40 * math.pi) * np.cos(v * 40 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.74, 0.48, 0.22])[None, None, :] * (0.86 + 0.14 * hammer[..., None] + 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * hammer + 0.2 * noise, np.full((S, S), 0.30), 0.92)

def gen_stone_mat(name: str):
    S = 256
    rng = np.random.default_rng(602)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.78, 0.66])[None, None, :] * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.85), 0.0)

def gen_coal_mat(name: str):
    S = 128
    rng = np.random.default_rng(603)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    glow = np.clip((noise - 0.58) * 2.2, 0, 1)
    col = np.array([0.16, 0.14, 0.13])[None, None, :] * (1 - glow[..., None]) + np.array([0.96, 0.36, 0.07])[None, None, :] * glow[..., None]
    return build_pbr_mat(name, col, 0.5 * noise, np.full((S, S), 0.88), 0.0)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, 0.25)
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

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_bronze = gen_bronze_mat('SolomonAltarBronze')
    m_stone = gen_stone_mat('SolomonAltarPlinth')
    m_coal = gen_coal_mat('SolomonAltarEmbers')

    W = 20.0 * CUBIT   # 9.0m
    H = 10.0 * CUBIT   # 4.5m

    # 1. 石砌基台与无杠阶梯坡道（代下 4:1，无扛杠）
    bm_stone = bmesh.new()
    add_box(bm_stone, 0, 0, 0.25, W + 0.9, W + 0.9, 0.50)
    steps = 8
    ramp_w = 6.0 * CUBIT
    ramp_len = 8.0 * CUBIT
    for i in range(steps):
        sh = (H * 0.65) * (i + 1) / steps
        sy = -W / 2 - ramp_len * (1 - (i + 0.5) / steps)
        add_box(bm_stone, 0, sy, sh / 2, ramp_w, ramp_len / steps + 0.05, sh)
    finalize_mesh('solomon_altar_plinth', bm_stone, m_stone)

    # 2. 20×20 肘固定青铜坛体、环绕绕行台（Sovev）与四角铜角
    bm_bronze = bmesh.new()
    add_box(bm_bronze, 0, 0, 0.50 + H * 0.45, W, W, H * 0.90)
    add_box(bm_bronze, 0, 0, 0.50 + H * 0.72, W + 0.45, W + 0.45, 0.35)
    top_w = W * 0.84
    add_box(bm_bronze, 0, 0, 0.50 + H * 0.94, top_w, top_w, H * 0.14)
    # 坛壁护墙边沿
    rim_z = 0.50 + H + 0.22
    for sy in (-1, 1):
        add_box(bm_bronze, 0, sy * (top_w * 0.46), rim_z, top_w, 0.42, 0.44)
    for sx in (-1, 1):
        add_box(bm_bronze, sx * (top_w * 0.46), 0, rim_z, 0.42, top_w - 0.8, 0.44)
    # 四角铜角
    for sx in (-1, 1):
        for sy in (-1, 1):
            bmesh.ops.create_cone(
                bm_bronze, cap_ends=True, cap_tris=False, segments=8,
                radius1=0.28, radius2=0.06, depth=0.72,
                matrix=Matrix.Translation((sx * top_w * 0.45, sy * top_w * 0.45, rim_z + 0.44))
            )
    finalize_mesh('solomon_altar_bronze_body', bm_bronze, m_bronze, smooth=True)

    # 3. 坛顶燔祭炭火层
    bm_coal = bmesh.new()
    add_box(bm_coal, 0, 0, 0.50 + H + 0.10, top_w * 0.76, top_w * 0.76, 0.18)
    finalize_mesh('solomon_altar_embers', bm_coal, m_coal)

def main():
    out = parse_out_arg('public/models/solomon-bronze-altar.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('SOLOMON_BRONZE_ALTAR_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

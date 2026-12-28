"""耶路撒冷一世纪两层石灰岩平顶楼房与外侧石阶（路加福音 22:10–14）：Blender 无界面生成 → public/models/upper-room.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/upper_room.py -- --out public/models/upper-room.glb
比例：1 场景单位 = 1 米。建筑主体 10.2 m × 8.4 m × 高 7.2 m，底楼石室 + 外侧直达二楼马可楼大厅的独立石阶梯 + 平顶女儿墙与雪松屋梁。
朝向：正面（外侧石阶与二楼阳台门）朝 Blender -Y（glTF Y-up +Z）。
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
    nrm = np.stack([-gx * 4.2, -gy * 4.2, np.ones_like(height)], axis=2)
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

def gen_jerusalem_ashlar_mat(name: str):
    S = 512
    rng = np.random.default_rng(1501)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 12, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.03, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.88, 0.80, 0.67])[None, None, :] * (0.87 + 0.11 * (1 - seam[..., None]) - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.12 * noise, np.full((S, S), 0.78), 0.0)

def gen_plaster_roof_mat(name: str):
    S = 256
    rng = np.random.default_rng(1502)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.84, 0.78, 0.68])[None, None, :] * (0.88 + 0.10 * noise[..., None])
    return build_pbr_mat(name, col, 0.25 * noise, np.full((S, S), 0.88), 0.0)

def gen_cedar_mat(name: str):
    S = 256
    rng = np.random.default_rng(1503)
    u = np.linspace(0, 1, S)[None, :]
    grain = 0.5 + 0.5 * np.sin(u * 90)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.41, 0.26, 0.15])[None, None, :] * (0.84 + 0.14 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain - 0.1 * noise, np.full((S, S), 0.72), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(1504)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.67, 0.36, 0.23])[None, None, :] * (0.87 + 0.13 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.74), 0.0)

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

def add_cyl(bm, cx, cy, cz, r, h, segs=12, rx=0.0, ry=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r, depth=h, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_jerusalem_ashlar_mat('UpperRoomLimestone')
    m_plaster = gen_plaster_roof_mat('UpperRoomLimePlaster')
    m_wood = gen_cedar_mat('UpperRoomCedar')
    m_clay = gen_terracotta_mat('UpperRoomTerracotta')

    # 1. 石灰岩双层楼房主体 + 独立外侧石阶 + 平顶女儿墙
    bm_stone = bmesh.new()
    W, D = 8.8, 6.6
    # 石板庭院基座
    add_box(bm_stone, 0.2, -0.4, 0.12, 10.6, 8.6, 0.24)
    # 底层一楼石墙（厚墙承重，高 3.1 m）
    add_box(bm_stone, -0.4, 0.2, 1.75, W, D, 3.05)
    # 一楼南面拱门石框突出装饰（-Y）
    add_box(bm_stone, -1.6, -D / 2 + 0.15, 1.35, 1.6, 0.35, 2.30)
    # 二楼楼房主体（马可楼高大客厅，略退台留出阳台走廊，高 3.25 m）
    add_box(bm_stone, -0.4, 0.3, 4.88, W, D - 0.3, 3.25)
    # 二楼窗口外突出石窗台与石框
    for wx in (-2.8, -0.4, 2.0):
        add_box(bm_stone, wx, -D / 2 + 0.30, 4.95, 0.95, 0.32, 1.35)
    # 平顶屋面女儿墙（犹太律法申 22:8 房顶四围栏杆）
    rz = 6.50
    add_box(bm_stone, -0.4, -D / 2 + 0.35, rz + 0.35, W, 0.32, 0.70)
    add_box(bm_stone, -0.4, D / 2 + 0.05, rz + 0.35, W, 0.32, 0.70)
    add_box(bm_stone, -0.4 - W / 2 + 0.16, 0.2, rz + 0.35, 0.32, D - 0.3, 0.70)
    add_box(bm_stone, -0.4 + W / 2 - 0.16, 0.2, rz + 0.35, 0.32, D - 0.3, 0.70)

    # 标志性外侧石阶梯（11级实心石梯，沿东/前外墙升至二楼石平台）
    steps = 11
    for s in range(steps):
        t = (s + 0.5) / steps
        sx_pos = -3.4 + s * 0.52
        sz_h = 0.24 + (s + 1) * (3.06 / steps)
        add_box(bm_stone, sx_pos, -D / 2 - 0.45, sz_h / 2 + 0.12, 0.56, 1.25, sz_h)
    # 二楼楼梯尽头外挑石平台与石栏杆
    add_box(bm_stone, 2.8, -D / 2 - 0.45, 1.78, 1.85, 1.35, 3.12)
    add_box(bm_stone, 2.8, -D / 2 - 1.05, 3.62, 1.85, 0.18, 0.56)
    finalize_mesh('upper_room_limestone', bm_stone, m_stone, uv_scale=0.18)

    # 2. 石灰灰泥平顶屋面（露台地面）
    bm_plaster = bmesh.new()
    add_box(bm_plaster, -0.4, 0.2, 6.54, W - 0.5, D - 0.8, 0.10)
    finalize_mesh('upper_room_roof_plaster', bm_plaster, m_plaster, uv_scale=0.30)

    # 3. 雪松木门、二楼百叶木窗、外露屋顶木梁头（犹太房屋标志特征）与天台遮阳棚架
    bm_wood = bmesh.new()
    # 一楼大门与二楼楼梯口木门
    add_box(bm_wood, -1.6, -D / 2 + 0.10, 1.28, 1.15, 0.16, 2.10)
    add_box(bm_wood, 2.4, -D / 2 + 0.12, 4.35, 1.10, 0.18, 2.15)
    # 二楼三扇木框窗扇
    for wx in (-2.8, -0.4, 2.0):
        add_box(bm_wood, wx, -D / 2 + 0.22, 4.95, 0.72, 0.12, 1.12)
    # 外露一、二楼楼板雪松梁头（每侧8根）
    for i in range(8):
        bx = -3.8 + i * 1.02
        add_cyl(bm_wood, bx, -D / 2 + 0.20, 3.24, 0.08, 0.65, 8, rx=math.pi / 2)
        add_cyl(bm_wood, bx, -D / 2 + 0.20, 6.46, 0.08, 0.65, 8, rx=math.pi / 2)
    # 屋顶木柱棚架
    for px in (-2.4, 1.2):
        for py in (-1.2, 1.4):
            add_cyl(bm_wood, px, py, 7.35, 0.06, 1.65, 8)
    for py in (-1.2, 1.4):
        add_box(bm_wood, -0.6, py, 8.18, 4.0, 0.10, 0.10)
    finalize_mesh('upper_room_cedar_timber', bm_wood, m_wood, uv_scale=0.6)

    # 4. 石阶旁与平台上的陶水罐（记号：“拿着一瓶水迎面而来”）
    bm_clay = bmesh.new()
    for jx, jy, jz in [(2.2, -D / 2 - 0.72, 3.34), (-2.6, -D / 2 - 0.55, 0.24)]:
        add_cyl(bm_clay, jx, jy, jz + 0.18, 0.12, 0.36, 14)
        add_cyl(bm_clay, jx, jy, jz + 0.42, 0.08, 0.14, 14)
    finalize_mesh('upper_room_water_jars', bm_clay, m_clay, smooth=True, uv_scale=1.5)

def main():
    out = parse_out_arg('public/models/upper-room.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('UPPER_ROOM_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

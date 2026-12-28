"""撒玛利亚叙加雅各深井、石圈与木汲水架（约翰福音 4:5–15）：Blender 无界面生成 → public/models/jacobs-well.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/jacobs_well.py -- --out public/models/jacobs-well.glb
比例：1 场景单位 = 1 米。八角石铺平台 5.2 m × 5.2 m，井口石圈外径 1.50 m × 高 0.88 m，配双石柱、木绞盘与陶水罐。
朝向：正面（水罐与石凳侧）朝 Blender -Y（glTF Y-up +Z）。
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

def gen_samaria_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(1201)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 10, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.07, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.04, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    moss = np.clip(noise - 0.65, 0, 1) * 1.4
    base = np.array([0.78, 0.73, 0.63])[None, None, :] * (0.86 + 0.12 * (1 - seam[..., None]) - 0.10 * noise[..., None])
    col = base * (1 - 0.25 * moss[..., None]) + np.array([0.42, 0.46, 0.32])[None, None, :] * (0.25 * moss[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.15 * noise, np.full((S, S), 0.84), 0.0)

def gen_deep_water_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    r = np.sqrt((u - 0.5) ** 2 + (v - 0.5) ** 2)
    ripple = 0.5 + 0.5 * np.sin(r * 45)
    col = np.array([0.05, 0.14, 0.16])[None, None, :] * (0.85 + 0.25 * ripple[..., None])
    return build_pbr_mat(name, col, 0.15 * ripple, np.full((S, S), 0.12), 0.0)

def gen_timber_mat(name: str):
    S = 256
    rng = np.random.default_rng(1202)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    grain = 0.5 + 0.5 * np.sin(u * 90 + 2.0 * np.sin(v * 18))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.44, 0.30, 0.18])[None, None, :] * (0.84 + 0.14 * grain[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * grain - 0.1 * noise, np.full((S, S), 0.76), 0.0)

def gen_rope_mat(name: str):
    S = 256
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    twist = 0.5 + 0.5 * np.sin((u * 40 + v * 60) * math.pi)
    col = np.array([0.70, 0.58, 0.38])[None, None, :] * (0.82 + 0.18 * twist[..., None])
    return build_pbr_mat(name, col, 0.6 * twist, np.full((S, S), 0.90), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(1203)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.68, 0.36, 0.22])[None, None, :] * (0.88 + 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.70), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.35):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.35):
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

def add_hollow_ring(bm, cx, cy, z0, z1, r_in, r_out, segs=24):
    bot_in, bot_out, top_in, top_out = [], [], [], []
    for i in range(segs):
        a = 2 * math.pi * i / segs
        ca, sa = math.cos(a), math.sin(a)
        bot_in.append(bm.verts.new((cx + r_in * ca, cy + r_in * sa, z0)))
        bot_out.append(bm.verts.new((cx + r_out * ca, cy + r_out * sa, z0)))
        top_in.append(bm.verts.new((cx + r_in * ca, cy + r_in * sa, z1)))
        top_out.append(bm.verts.new((cx + r_out * ca, cy + r_out * sa, z1)))
    for i in range(segs):
        j = (i + 1) % segs
        bm.faces.new((bot_out[i], bot_out[j], top_out[j], top_out[i]))
        bm.faces.new((top_in[i], top_in[j], bot_in[j], bot_in[i]))
        bm.faces.new((top_out[i], top_out[j], top_in[j], top_in[i]))
        bm.faces.new((bot_in[i], bot_in[j], bot_out[j], bot_out[i]))

def add_box(bm, cx, cy, cz, sx, sy, sz):
    bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Translation((cx, cy, cz)) @ Matrix.Diagonal((sx, sy, sz, 1.0)))

def add_cyl(bm, cx, cy, cz, r1, r2, h, segs=16, rx=0.0, ry=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r1, radius2=r2, depth=h, matrix=m)

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_stone = gen_samaria_stone_mat('SamariaLimestone')
    m_water = gen_deep_water_mat('WellDeepWater')
    m_wood = gen_timber_mat('WellTimber')
    m_rope = gen_rope_mat('WellHempRope')
    m_clay = gen_terracotta_mat('SamariaWaterJar')

    # 1. 石砌两级台阶地台 + 厚石井圈 + 井口石凳（耶稣正午坐于井旁）
    bm_stone = bmesh.new()
    # 两层八边形石铺地台
    add_cyl(bm_stone, 0, 0, 0.08, 2.75, 2.70, 0.16, segs=8)
    add_cyl(bm_stone, 0, 0, 0.22, 2.20, 2.15, 0.12, segs=8)
    # 主井圈石壁（三层砌石环 + 略宽磨光井口石缘）
    add_hollow_ring(bm_stone, 0, 0, 0.28, 1.02, 0.48, 0.74, segs=24)
    add_hollow_ring(bm_stone, 0, 0, 1.02, 1.16, 0.46, 0.80, segs=24)
    # 井旁条石坐凳（两块条石与支撑石墩）
    add_box(bm_stone, -1.25, -0.35, 0.44, 0.42, 1.25, 0.14)
    add_box(bm_stone, -1.25, -0.78, 0.34, 0.36, 0.24, 0.16)
    add_box(bm_stone, -1.25, 0.08, 0.34, 0.36, 0.24, 0.16)
    # 井旁饮水槽石块
    add_box(bm_stone, 1.22, 0.15, 0.40, 0.48, 0.88, 0.22)
    finalize_mesh('jacobs_well_masonry', bm_stone, m_stone, smooth=True, uv_scale=0.35)

    # 2. 井内幽深水面（位于井圈内底部）
    bm_water = bmesh.new()
    add_cyl(bm_water, 0, 0, 0.36, 0.47, 0.47, 0.04, segs=24)
    finalize_mesh('jacobs_well_water', bm_water, m_water, smooth=True, uv_scale=1.0)

    # 3. 双木立柱、斜撑、顶梁与汲水木绞盘（Windlass）
    bm_wood = bmesh.new()
    for sx in (-0.88, 0.88):
        add_box(bm_wood, sx, 0, 1.38, 0.14, 0.14, 2.25)
        add_box(bm_wood, sx, 0, 0.32, 0.24, 0.38, 0.16)
    # 顶梁与两坡小遮雨檐架
    add_box(bm_wood, 0, 0, 2.52, 2.15, 0.18, 0.14)
    add_cyl(bm_wood, 0, 0, 2.08, 0.09, 0.09, 1.66, segs=14, ry=math.pi / 2)
    # 摇柄曲手
    add_box(bm_wood, 1.02, 0.10, 2.08, 0.06, 0.26, 0.05)
    add_cyl(bm_wood, 1.12, 0.20, 2.08, 0.025, 0.025, 0.22, segs=8, ry=math.pi / 2)
    finalize_mesh('jacobs_well_timber_frame', bm_wood, m_wood, uv_scale=0.6)

    # 4. 缠绕在绞盘上的麻绳与垂入井底的长绳（约 4:11「你没有打水的器具，井又深」）
    bm_rope = bmesh.new()
    for i in range(7):
        add_cyl(bm_rope, -0.24 + i * 0.08, 0, 2.08, 0.11, 0.11, 0.065, segs=14, ry=math.pi / 2)
    add_cyl(bm_rope, 0.0, 0.08, 1.24, 0.018, 0.018, 1.68, segs=8)
    finalize_mesh('jacobs_well_rope', bm_rope, m_rope, smooth=True, uv_scale=2.0)

    # 5. 撒玛利亚妇人搁在石台上的陶土水罐（Hydria）与提水皮/陶桶
    bm_clay = bmesh.new()
    jx, jy, jz = 0.65, -0.95, 0.28
    add_cyl(bm_clay, jx, jy, jz + 0.16, 0.11, 0.19, 0.32, 16)
    add_cyl(bm_clay, jx, jy, jz + 0.38, 0.19, 0.07, 0.14, 16)
    add_cyl(bm_clay, jx, jy, jz + 0.48, 0.07, 0.09, 0.08, 16)
    # 垂挂在绳端的陶汲水罐
    add_cyl(bm_clay, 0.0, 0.08, 0.62, 0.12, 0.15, 0.24, 14)
    finalize_mesh('jacobs_well_jars', bm_clay, m_clay, smooth=True, uv_scale=1.5)

def main():
    out = parse_out_arg('public/models/jacobs-well.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('JACOBS_WELL_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

"""以弗所半圆形大理石露天大剧场与舞台楼（使徒行传 19:29 / 皮翁山坡遗址）：Blender 无界面生成 → public/models/ephesus-theater.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/ephesus_theater.py -- --out public/models/ephesus-theater.glb
比例：1 场景单位 = 1 米。缩尺地标 26 m × 22 m × 高 10.5 m，包含三层半圆形梯级观众席（Cavea）、径向通道、圆形乐池与三层立面舞台楼（Scaenae Frons）。
朝向：剧场敞口与舞台楼朝 Blender -Y（glTF Y-up +Z），扇形观众席向 +Y 山坡展开。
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

def gen_marble_mat(name: str):
    S = 512
    rng = np.random.default_rng(1601)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    vein = 0.5 + 0.5 * np.sin(u * 14 + 2.5 * np.sin(v * 9))
    rows, cols = 14, 7
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.04, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.02, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.92, 0.89, 0.83])[None, None, :] * (0.90 + 0.06 * vein[..., None] - 0.05 * noise[..., None]) * (1 - 0.25 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.08 * noise, np.full((S, S), 0.55), 0.0)

def gen_cavea_stone_mat(name: str):
    S = 512
    rng = np.random.default_rng(1602)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows = 18
    fv = (v * rows) % 1
    seam = np.clip(1 - np.minimum(fv, 1 - fv) / 0.08, 0, 1)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.82, 0.77, 0.67])[None, None, :] * (0.88 + 0.10 * (1 - seam[..., None]) - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.8 - 0.1 * noise, np.full((S, S), 0.78), 0.0)

def gen_hill_mat(name: str):
    S = 256
    rng = np.random.default_rng(1603)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.52, 0.47, 0.36])[None, None, :] * (0.82 + 0.24 * noise[..., None])
    return build_pbr_mat(name, col, 0.4 * noise, np.full((S, S), 0.92), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(1604)
    u = np.linspace(0, 1, S)[None, :]
    rib = 0.5 + 0.5 * np.sin(u * 28 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.68, 0.35, 0.22])[None, None, :] * (0.86 + 0.14 * rib[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * rib - 0.1 * noise, np.full((S, S), 0.76), 0.0)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.14):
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

def add_arc_step(bm, r_in, r_out, z0, z1, a0=-0.12, a1=math.pi + 0.12, segs=30):
    b_in, b_out, t_in, t_out = [], [], [], []
    for i in range(segs + 1):
        a = a0 + (a1 - a0) * i / segs
        ca, sa = math.cos(a), math.sin(a)
        b_in.append(bm.verts.new((r_in * ca, r_in * sa - 2.0, z0)))
        b_out.append(bm.verts.new((r_out * ca, r_out * sa - 2.0, z0)))
        t_in.append(bm.verts.new((r_in * ca, r_in * sa - 2.0, z1)))
        t_out.append(bm.verts.new((r_out * ca, r_out * sa - 2.0, z1)))
    for i in range(segs):
        bm.faces.new((b_out[i], b_out[i + 1], t_out[i + 1], t_out[i]))
        bm.faces.new((t_in[i], t_in[i + 1], b_in[i + 1], b_in[i]))
        bm.faces.new((t_out[i], t_out[i + 1], t_in[i + 1], t_in[i]))
        bm.faces.new((b_in[i], b_in[i + 1], b_out[i + 1], b_out[i]))
    bm.faces.new((b_in[0], b_out[0], t_out[0], t_in[0]))
    bm.faces.new((b_out[-1], b_in[-1], t_in[-1], t_out[-1]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_marble = gen_marble_mat('EphesusMarble')
    m_cavea = gen_cavea_stone_mat('EphesusCaveaLimestone')
    m_hill = gen_hill_mat('MountPionSlope')
    m_roof = gen_terracotta_mat('EphesusStageRoof')

    # 1. 皮翁山坡护墙底座与扇形外托台
    bm_hill = bmesh.new()
    add_box(bm_hill, 0, 1.5, 0.18, 26.5, 22.0, 0.36)
    add_arc_step(bm_hill, 12.2, 13.0, 0.36, 9.2, a0=0.05, a1=math.pi - 0.05, segs=26)
    finalize_mesh('ephesus_hill_retaining', bm_hill, m_hill, smooth=True, uv_scale=0.14)

    # 2. 半圆形三层梯级观众席（Cavea：15 级阶梯 + 两道环廊过道 Diazomata + 径向阶梯分隔）
    bm_cavea = bmesh.new()
    # 马蹄形台阶逐级上升
    r_cur = 4.2
    z_cur = 0.36
    for tier in range(3):
        steps_in_tier = 5
        for s in range(steps_in_tier):
            add_arc_step(bm_cavea, r_cur, r_cur + 0.56, 0.36, z_cur + 0.52, a0=-0.08, a1=math.pi + 0.08, segs=32)
            r_cur += 0.52
            z_cur += 0.48
        # 环廊通道（Diazoma）
        add_arc_step(bm_cavea, r_cur, r_cur + 0.72, 0.36, z_cur + 0.25, a0=-0.08, a1=math.pi + 0.08, segs=32)
        r_cur += 0.68
        z_cur += 0.45
    # 扇形观众席两端挡墙（Analemma walls）
    for sx in (-1, 1):
        add_box(bm_cavea, sx * 8.4, -2.2, 3.8, 8.6, 0.75, 6.8)
    finalize_mesh('ephesus_cavea_seating', bm_cavea, m_cavea, smooth=True, uv_scale=0.14)

    # 3. 大理石圆形乐池（Orchestra）与三层柱式舞台楼（Scaenae Frons）
    bm_marble = bmesh.new()
    # 乐池铺装圆盘
    bmesh.ops.create_cone(bm_marble, cap_ends=True, cap_tris=False, segments=30, radius1=4.35, radius2=4.35, depth=0.14,
        matrix=Matrix.Translation((0, -2.0, 0.42)))
    # 舞台台基（Proskenion，高 1.4m）与前方柱饰壁龛
    sy = -6.2
    add_box(bm_marble, 0, sy, 1.05, 16.4, 3.2, 1.40)
    # 舞台后墙（三层罗马柱式立面，保留三座壁龛门洞感）
    add_box(bm_marble, 0, sy - 1.2, 4.45, 15.8, 0.95, 5.5)
    # 两层 8 根大理石列柱与水平檐部
    for floor, fz, ch in [(0, 1.75, 2.55), (1, 4.55, 2.35)]:
        for i in range(8):
            cx = -6.6 + i * (13.2 / 7)
            if abs(cx) < 0.8 and floor == 0:
                continue  # 留出中央皇家门
            bmesh.ops.create_cone(bm_marble, cap_ends=True, cap_tris=False, segments=12, radius1=0.22, radius2=0.18, depth=ch,
                matrix=Matrix.Translation((cx, sy - 0.35, fz + ch / 2)))
        add_box(bm_marble, 0, sy - 0.65, fz + ch + 0.18, 16.0, 1.35, 0.36)
    # 舞台中央三角门楣山花
    add_box(bm_marble, 0, sy - 0.65, 7.45, 5.2, 1.40, 0.65)
    finalize_mesh('ephesus_marble_scaenae', bm_marble, m_marble, smooth=True, uv_scale=0.16)

    # 4. 舞台楼红陶斜屋顶
    bm_roof = bmesh.new()
    add_box(bm_roof, 0, sy - 0.9, 7.95, 16.2, 2.8, 0.36)
    finalize_mesh('ephesus_stage_roof', bm_roof, m_roof, uv_scale=0.20)

def main():
    out = parse_out_arg('public/models/ephesus-theater.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('EPHESUS_THEATER_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

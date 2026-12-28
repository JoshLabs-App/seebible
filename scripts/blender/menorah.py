"""会幕纯金七灯台杏花杯萼（出埃及记 25:31–40）：Blender 无界面生成 → public/models/menorah.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/menorah.py -- --out public/models/menorah.glb
比例：1 场景单位 = 1 米。总高约 1.58 m，总展宽约 1.10 m；单块精金锤成，主干 4 组与六枝各 3 组杏花形杯、球、花。
朝向：七盏灯枝在 X-Z 平面展开，正面朝 Blender -Y（glTF Y-up +Z）。
"""
import argparse, math, os, sys
import bpy, bmesh
import numpy as np
from mathutils import Matrix, Vector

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

def gen_hammered_gold_mat(name: str, warm_shift: float = 1.0):
    S = 512
    rng = np.random.default_rng(521 if warm_shift == 1.0 else 522)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    hammer = 0.5 + 0.25 * np.sin(u * 72 * math.pi + np.sin(v * 32)) * np.cos(v * 72 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.98, 0.80 * warm_shift, 0.25])[None, None, :] * (0.91 + 0.10 * hammer[..., None] + 0.05 * noise[..., None])
    h = 0.30 * hammer + 0.20 * noise
    r = np.clip(0.15 + 0.07 * (1 - hammer) + 0.04 * noise, 0.06, 0.40)
    return build_pbr_mat(name, col, h, r, 0.99)

def gen_flame_mat(name: str):
    S = 128
    v = np.linspace(0, 1, S)[:, None]
    u = np.linspace(0, 1, S)[None, :]
    core = np.exp(-((u - 0.5) ** 2) * 8) * (1 - 0.4 * v)
    col = np.array([1.0, 0.72, 0.20])[None, None, :] * (0.75 + 0.25 * core[..., None])
    return build_pbr_mat(name, col, 0.1 * core, np.full((S, S), 0.18), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 2.0):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = True, uv_scale: float = 2.0):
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
    return ob

def sweep_tube(bm: bmesh.types.BMesh, pts, radii, segs: int = 12):
    rings = []
    n_pts = len(pts)
    for k, (p, r) in enumerate(zip(pts, radii)):
        p_vec = Vector(p)
        if k == 0:
            tan = (Vector(pts[1]) - p_vec).normalized()
        elif k == n_pts - 1:
            tan = (p_vec - Vector(pts[-2])).normalized()
        else:
            tan = (Vector(pts[k + 1]) - Vector(pts[k - 1])).normalized()
        up = Vector((0, 1, 0)) if abs(tan.y) < 0.9 else Vector((1, 0, 0))
        u_ax = tan.cross(up).normalized()
        v_ax = tan.cross(u_ax).normalized()
        ring = []
        for j in range(segs):
            a = 2 * math.pi * j / segs
            v_pos = p_vec + (u_ax * math.cos(a) + v_ax * math.sin(a)) * r
            ring.append(bm.verts.new(v_pos))
        rings.append(ring)
    for k in range(n_pts - 1):
        for j in range(segs):
            nj = (j + 1) % segs
            bm.faces.new((rings[k][j], rings[k][nj], rings[k + 1][nj], rings[k + 1][j]))
    bm.faces.new(rings[-1])
    bm.faces.new(list(reversed(rings[0])))

def add_almond_cluster(bm: bmesh.types.BMesh, pos: Vector, tangent: Vector, scale: float = 1.0):
    """杏花形状的杯、球、花一组（出 25:33）"""
    rot = tangent.to_track_quat('Z', 'Y').to_matrix().to_4x4()
    base_m = Matrix.Translation(pos) @ rot
    # 1. 杏花杯（cup）
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=14,
        radius1=0.018 * scale, radius2=0.032 * scale, depth=0.036 * scale,
        matrix=base_m @ Matrix.Translation((0, 0, -0.022 * scale))
    )
    # 2. 球（knop / bud）
    bmesh.ops.create_uvsphere(
        bm, u_segments=14, v_segments=10, radius=0.030 * scale,
        matrix=base_m
    )
    # 3. 盛开杏花瓣冠（flower）
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=12,
        radius1=0.020 * scale, radius2=0.038 * scale, depth=0.028 * scale,
        matrix=base_m @ Matrix.Translation((0, 0, 0.026 * scale))
    )

def add_lamp_bowl(bm: bmesh.types.BMesh, cx: float, cy: float, cz: float):
    # 精金灯盏（外撇油杯 + 微尖灯嘴）
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=18,
        radius1=0.024, radius2=0.056, depth=0.062,
        matrix=Matrix.Translation((cx, cy, cz + 0.031))
    )
    # 盏缘金环
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=18,
        radius1=0.058, radius2=0.054, depth=0.014,
        matrix=Matrix.Translation((cx, cy, cz + 0.064))
    )
    # 盏内橄榄油碟面与灯嘴
    bmesh.ops.create_cone(
        bm, cap_ends=True, cap_tris=False, segments=10,
        radius1=0.018, radius2=0.008, depth=0.036,
        matrix=Matrix.Translation((cx, cy - 0.050, cz + 0.058)) @ Matrix.Rotation(math.pi / 2, 4, 'X')
    )

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_gold = gen_hammered_gold_mat('MenorahPureGold', 1.0)
    m_flame = gen_flame_mat('MenorahLampFlame')

    bm = bmesh.new()
    # 1. 阶梯六角圆盘重底座 + 三狮爪/梯形支脚
    tiers = [
        (0.025, 0.29, 0.26, 0.050, 6),
        (0.072, 0.24, 0.21, 0.044, 6),
        (0.118, 0.16, 0.11, 0.050, 18),
        (0.165, 0.09, 0.055, 0.046, 18),
    ]
    for tz, r1, r2, h, segs in tiers:
        bmesh.ops.create_cone(
            bm, cap_ends=True, cap_tris=False, segments=segs,
            radius1=r1, radius2=r2, depth=h,
            matrix=Matrix.Translation((0, 0, tz))
        )

    # 2. 中心主干（z = 0.18 -> 1.44m）与四组杏花杯球花（出 25:34）
    top_z = 1.44
    shaft_pts = [(0.0, 0.0, 0.18 + (top_z - 0.18) * k / 16) for k in range(17)]
    shaft_r = [0.034 - 0.014 * (k / 16) for k in range(17)]
    sweep_tube(bm, shaft_pts, shaft_r, segs=16)

    for zc in (0.48, 0.72, 0.96, 1.24):
        add_almond_cluster(bm, Vector((0, 0, zc)), Vector((0, 0, 1)), scale=1.18)

    # 3. 左右各三枝弧形金枝（出 25:32-33）：从主干三处球节生出，均齐至 z = 1.44m
    branch_specs = [
        (0.48, 0.52),  # 最下外侧一对
        (0.72, 0.35),  # 中层一对
        (0.96, 0.18),  # 上层内侧一对
    ]
    lamp_xs = [0.0]
    for z_start, x_end in branch_specs:
        for side in (-1, 1):
            pts = []
            radii = []
            steps = 20
            for k in range(steps + 1):
                t = k / steps
                ang = t * math.pi * 0.5
                px = side * x_end * math.sin(ang)
                pz = z_start + (top_z - z_start) * (1.0 - math.cos(ang))
                pts.append((px, 0.0, pz))
                radii.append(0.024 - 0.008 * t)
            sweep_tube(bm, pts, radii, segs=12)
            # 每枝 3 组杏花杯、球、花（出 25:33）
            for frac in (0.28, 0.58, 0.84):
                idx = int(frac * steps)
                p0 = Vector(pts[idx])
                tan = (Vector(pts[min(idx + 1, steps)]) - Vector(pts[max(idx - 1, 0)])).normalized()
                add_almond_cluster(bm, p0, tan, scale=0.88)
            lamp_xs.append(side * x_end)

    # 4. 七个精金灯盏（出 25:37）
    for lx in lamp_xs:
        add_lamp_bowl(bm, lx, 0.0, top_z)
    finalize_mesh('menorah_gold_body', bm, m_gold, smooth=True, uv_scale=2.0)

    # 5. 七盏灯焰（低矮温润灯芯火苗）
    bm_flames = bmesh.new()
    for lx in lamp_xs:
        bmesh.ops.create_cone(
            bm_flames, cap_ends=True, cap_tris=False, segments=12,
            radius1=0.014, radius2=0.002, depth=0.052,
            matrix=Matrix.Translation((lx, -0.044, top_z + 0.090))
        )
    finalize_mesh('menorah_flames', bm_flames, m_flame, smooth=True, uv_scale=4.0)

def main():
    out = parse_out_arg('public/models/menorah.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('MENORAH_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

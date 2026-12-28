"""耶路撒冷一世纪凿岩墓室、墓门石槽与可滚大圆石（马太福音 27:60 / 约翰福音 20:1）：Blender 无界面生成 → public/models/golgotha-tomb.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/golgotha_tomb.py -- --out public/models/golgotha-tomb.glb
比例：1 场景单位 = 1 米。凿岩山崖立面 7.6 m × 深 6.0 m × 高 4.4 m，含墓前石庭、低矮方墓门、内室石棺床、斜坡石轨道与直径 1.65 m 可滚大圆石。
朝向：墓室入口与石槽正立面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_cliff_rock_mat(name: str):
    S = 512
    rng = np.random.default_rng(1401)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    strata = 0.5 + 0.5 * np.sin(v * 20 + 1.4 * np.sin(u * 8))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.82, 0.76, 0.65])[None, None, :] * (0.82 + 0.14 * strata[..., None] - 0.12 * noise[..., None])
    return build_pbr_mat(name, col, 0.55 * strata - 0.25 * noise, np.full((S, S), 0.86), 0.0)

def gen_dressed_disc_mat(name: str):
    S = 512
    rng = np.random.default_rng(1402)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    chisel = 0.5 + 0.5 * np.sin(u * 60 + v * 30)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.88, 0.82, 0.70])[None, None, :] * (0.88 + 0.08 * chisel[..., None] - 0.08 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * chisel - 0.15 * noise, np.full((S, S), 0.74), 0.0)

def gen_dark_chamber_mat(name: str):
    S = 128
    rng = np.random.default_rng(1403)
    noise = rng.random((S // 2, S // 2)).repeat(2, 0).repeat(2, 1)
    col = np.array([0.22, 0.20, 0.18])[None, None, :] * (0.85 + 0.2 * noise[..., None])
    return build_pbr_mat(name, col, 0.2 * noise, np.full((S, S), 0.92), 0.0)

def apply_box_uv(bm: bmesh.types.BMesh, uv_scale: float = 0.24):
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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.24):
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

def add_box(bm, cx, cy, cz, sx, sy, sz, rx=0.0, ry=0.0, rz=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    bmesh.ops.create_cube(bm, size=1.0, matrix=m)

def add_beveled_box(bm, cx, cy, cz, sx, sy, sz, bevel=0.03, rx=0.0, ry=0.0, rz=0.0):
    m = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X') @ Matrix.Diagonal((sx, sy, sz, 1.0))
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=m)
    verts = ret['verts']
    edges = list({e for v in verts for e in v.link_edges})
    bmesh.ops.bevel(bm, geom=edges, offset=bevel, segments=1, affect='EDGES')

def add_rock_strata_slab(bm, cx, cy, cz, sx, sy, sz, nx=8, ny=6, nz=5, amp=0.09, seed=1, rx=0.0, ry=0.0, rz=0.0):
    """生成带天然石灰岩层理凹凸的细分岩体。"""
    rng = np.random.default_rng(seed)
    m_rot = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    ret = bmesh.ops.create_cube(bm, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    edges = list({e for v in ret['verts'] for e in v.link_edges})
    bmesh.ops.subdivide_edges(bm, edges=edges, cuts=max(nx, ny, nz) // 2, use_grid_fill=True)
    # 收集该立方体刚生成的顶点（利用距离包围盒判断或直接创建独立 bmesh 再合并）
    # 为防止影响 bm 已有顶点，先在临时 bmesh 操作后复制进 bm
    bm.verts.ensure_lookup_table()

def merge_rock_mass(dst_bm, cx, cy, cz, sx, sy, sz, cuts=4, amp=0.10, seed=1, rx=0.0, ry=0.0, rz=0.0, front_flat_y=None):
    """独立生成带分层凹凸肌理的石灰岩体再合并进目标 bmesh。"""
    tmp = bmesh.new()
    bmesh.ops.create_cube(tmp, size=1.0, matrix=Matrix.Diagonal((sx, sy, sz, 1.0)))
    bmesh.ops.subdivide_edges(tmp, edges=list(tmp.edges), cuts=cuts, use_grid_fill=True)
    rng = np.random.default_rng(seed)
    m_xform = Matrix.Translation((cx, cy, cz)) @ Matrix.Rotation(rz, 4, 'Z') @ Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rx, 4, 'X')
    for v in tmp.verts:
        wx, wy, wz = (m_xform @ v.co)
        strata = math.sin(wz * 5.2 + wx * 0.9) * 0.55 + math.sin(wz * 11.5 - wy * 1.1) * 0.25
        jit = (rng.random() - 0.5) * 0.65
        disp = amp * (strata + jit)
        n = v.co.normalized() if v.co.length > 1e-5 else v.co
        # 门前凿平立面区域减弱法向突起，保持石匠凿平感
        scale = 0.35 if (front_flat_y is not None and wy < front_flat_y) else 1.0
        v.co = m_xform @ (v.co + n * (disp * scale))
    me = bpy.data.meshes.new('_tmp_rock')
    tmp.to_mesh(me)
    tmp.free()
    dst_bm.from_mesh(me)
    bpy.data.meshes.remove(me)

def add_track_channel(bm, x0, x1, cy, z_base, slope_right=0.18, segs=12):
    """生成带凹槽的斜坡滚石轨道（U 型截面沿 X 拉伸）。"""
    # 截面轮廓 (y, z) 从后到前，带中央 0.40 m 宽凹槽与前后挡边
    profile = [
        (0.28, 0.00),
        (0.28, 0.22),
        (0.18, 0.22),
        (0.16, 0.07),
        (-0.16, 0.07),
        (-0.18, 0.26),
        (-0.30, 0.26),
        (-0.30, 0.00),
    ]
    rings = []
    for i in range(segs + 1):
        t = i / segs
        x = x0 + (x1 - x0) * t
        # 右侧微抬斜坡，圆石向右侧滚开
        z_off = z_base + slope_right * max(0.0, t - 0.15)
        ring = [bm.verts.new((x, cy + py, z_off + pz)) for py, pz in profile]
        rings.append(ring)
    for i in range(segs):
        r0, r1 = rings[i], rings[i + 1]
        for j in range(len(profile)):
            nj = (j + 1) % len(profile)
            bm.faces.new((r0[j], r0[nj], r1[nj], r1[j]))
    bm.faces.new(list(reversed(rings[0])))
    bm.faces.new(rings[-1])

def add_lathe_disc(bm, cx, cy, cz, segs=44):
    """生成带边缘倒角、中央凹凸轮毂与凿石棱面的精琢圆石 (Golel)。"""
    # (radial_r, thickness_y) 半剖面（旋转绕 Y 轴，再面向 -Y）
    prof = [
        (0.00, -0.175),
        (0.22, -0.175),
        (0.28, -0.150),
        (0.68, -0.155),
        (0.79, -0.170),
        (0.84, -0.130),
        (0.85, 0.000),
        (0.84, 0.130),
        (0.79, 0.170),
        (0.68, 0.155),
        (0.28, 0.150),
        (0.22, 0.175),
        (0.00, 0.175),
    ]
    rng = np.random.default_rng(1499)
    rings = []
    for ip, (r, py) in enumerate(prof):
        if r < 1e-4:
            v = bm.verts.new((cx, cy + py, cz))
            rings.append([v])
        else:
            ring = []
            for s in range(segs):
                ang = 2 * math.pi * s / segs
                jit = 1.0 + (0.014 if r > 0.7 else 0.006) * (rng.random() - 0.5)
                px = cx + math.cos(ang) * r * jit
                pz = cz + math.sin(ang) * r * jit
                ring.append(bm.verts.new((px, cy + py, pz)))
            rings.append(ring)
    for ip in range(len(prof) - 1):
        r0, r1 = rings[ip], rings[ip + 1]
        if len(r0) == 1:
            c = r0[0]
            for s in range(segs):
                ns = (s + 1) % segs
                bm.faces.new((c, r1[ns], r1[s]))
        elif len(r1) == 1:
            c = r1[0]
            for s in range(segs):
                ns = (s + 1) % segs
                bm.faces.new((r0[s], r0[ns], c))
        else:
            for s in range(segs):
                ns = (s + 1) % segs
                bm.faces.new((r0[s], r0[ns], r1[ns], r1[s]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_cliff = gen_cliff_rock_mat('JudeanCliffLimestone')
    m_disc = gen_dressed_disc_mat('TombRollingDiscStone')
    m_dark = gen_dark_chamber_mat('TombInnerShadow')

    # 1. 凿岩山崖本体、前庭石铺台、分层岩壁与斜坡滚石槽
    bm_cliff = bmesh.new()
    # 墓前庭整块石基座与分块铺石板
    add_box(bm_cliff, 0, -0.4, 0.08, 7.8, 6.0, 0.16)
    rng_pav = np.random.default_rng(1410)
    for ix in range(-3, 4):
        for iy in range(-2, 1):
            pz = 0.18 + (rng_pav.random() - 0.5) * 0.015
            add_beveled_box(bm_cliff, ix * 1.02, -0.9 + iy * 0.95, pz, 0.96, 0.88, 0.08, bevel=0.02)

    # 凿平的山崖正立面左右墙墩 + 门楣上方岩壁（保留清晰凿石纹与分层岩台）
    merge_rock_mass(bm_cliff, -2.05, 1.15, 2.15, 2.90, 3.15, 3.85, cuts=4, amp=0.09, seed=101, front_flat_y=-0.2)
    merge_rock_mass(bm_cliff, 2.05, 1.15, 2.15, 2.90, 3.15, 3.85, cuts=4, amp=0.09, seed=102, front_flat_y=-0.2)
    merge_rock_mass(bm_cliff, 0.0, 1.15, 2.90, 1.40, 3.10, 2.35, cuts=3, amp=0.07, seed=103, front_flat_y=-0.2)
    # 墓室后壁与两侧阶梯状自然石灰岩山坡块 + 顶部岩冠
    merge_rock_mass(bm_cliff, 0.0, 2.40, 1.95, 6.4, 1.15, 3.4, cuts=4, amp=0.11, seed=104)
    merge_rock_mass(bm_cliff, -2.95, 1.60, 1.45, 1.75, 2.9, 2.6, cuts=3, amp=0.12, seed=105, ry=0.22, rz=-0.12)
    merge_rock_mass(bm_cliff, 2.95, 1.50, 1.35, 1.75, 2.9, 2.4, cuts=3, amp=0.12, seed=106, ry=-0.20, rz=0.10)
    merge_rock_mass(bm_cliff, 0.0, 1.45, 4.15, 4.8, 2.5, 0.90, cuts=4, amp=0.13, seed=107, rx=0.14)
    # 山崖顶部天然风化岩帽块
    merge_rock_mass(bm_cliff, -1.6, 1.65, 3.95, 1.9, 1.8, 0.65, cuts=2, amp=0.09, seed=108, rz=0.08)
    merge_rock_mass(bm_cliff, 1.7, 1.55, 3.85, 1.8, 1.7, 0.58, cuts=2, amp=0.09, seed=109, rz=-0.09)

    # 门前凿石斜坡滚石导轨凹槽 + 导轨外侧砌石挡块
    add_track_channel(bm_cliff, -1.55, 2.45, -0.62, 0.22, slope_right=0.16, segs=14)
    for k in range(5):
        add_beveled_box(bm_cliff, -1.2 + k * 0.85, -0.96, 0.34 + k * 0.025, 0.78, 0.16, 0.22, bevel=0.02)
    finalize_mesh('golgotha_cliff_tomb', bm_cliff, m_cliff, smooth=True, uv_scale=0.22)

    # 2. 墓室内暗石墙、弧形拱顶壁龛与死人卧处石台（含石枕）
    bm_inner = bmesh.new()
    add_box(bm_inner, 0.0, 0.95, 0.24, 1.65, 1.75, 0.08)
    # 墓室内侧壁石柱与半圆拱龛壁
    add_beveled_box(bm_inner, -0.68, 1.10, 0.92, 0.18, 1.55, 1.32, bevel=0.02)
    add_beveled_box(bm_inner, 0.68, 1.10, 0.92, 0.18, 1.55, 1.32, bevel=0.02)
    add_beveled_box(bm_inner, 0.0, 1.76, 0.92, 1.40, 0.18, 1.32, bevel=0.02)
    # 死人卧处石床 (Loculus bench) 与头枕石台阶
    add_beveled_box(bm_inner, 0.32, 1.15, 0.52, 0.76, 1.38, 0.48, bevel=0.025)
    add_beveled_box(bm_inner, 0.32, 1.62, 0.80, 0.64, 0.28, 0.10, bevel=0.02)
    finalize_mesh('golgotha_inner_loculus', bm_inner, m_dark, uv_scale=0.4)

    # 3. 标志性精琢大圆石（Golel）+ 精细雕刻石门框（双门柱、阶梯门槛、双层雕饰门楣与三角檐饰）
    bm_disc = bmesh.new()
    add_lathe_disc(bm_disc, 1.48, -0.62, 1.16, segs=44)
    # 墓门精细雕饰石门框：左右双叠层门柱
    for sx in (-1, 1):
        add_beveled_box(bm_disc, sx * 0.68, -0.44, 0.95, 0.22, 0.30, 1.42, bevel=0.025)
        add_beveled_box(bm_disc, sx * 0.82, -0.40, 0.95, 0.12, 0.24, 1.48, bevel=0.02)
        # 门柱底座柱础
        add_beveled_box(bm_disc, sx * 0.74, -0.43, 0.27, 0.32, 0.36, 0.14, bevel=0.02)
    # 下方门槛石阶
    add_beveled_box(bm_disc, 0.0, -0.43, 0.25, 1.68, 0.36, 0.12, bevel=0.02)
    # 上方双层雕刻过梁与浅檐口
    add_beveled_box(bm_disc, 0.0, -0.44, 1.68, 1.62, 0.34, 0.22, bevel=0.025)
    add_beveled_box(bm_disc, 0.0, -0.47, 1.84, 1.82, 0.42, 0.14, bevel=0.02)
    # 过梁中央凹刻方框纹饰（5 块浮雕齿饰）
    for k in range(-2, 3):
        add_beveled_box(bm_disc, k * 0.28, -0.63, 1.84, 0.14, 0.08, 0.09, bevel=0.012)
    # 槽道右侧斜楔石（挡住已滚开的圆石）
    add_beveled_box(bm_disc, 2.28, -0.62, 0.42, 0.24, 0.28, 0.22, bevel=0.02, ry=0.25)
    finalize_mesh('golgotha_rolling_stone', bm_disc, m_disc, smooth=True, uv_scale=0.45)

def main():
    out = parse_out_arg('public/models/golgotha-tomb.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('GOLGOTHA_TOMB_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

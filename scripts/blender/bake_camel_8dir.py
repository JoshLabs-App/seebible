"""
Blender 5.2 无头烘焙：古近东单峰商队骆驼 AoE2 风格 5 方向 × 4 步态帧 (5x4 = 20 格) 手绘质感精灵图集。
- 严格对齐 public/sprites/camel.webp 的暖金驼毛、红赭靛蓝菱形编织驼鞍毯、腹带、笼头缰绳与手绘深褐勾线风格；
- 真实四足三关节（肩/胯 -> 膝/飞节 -> 掌骨 -> 双趾肉垫）同侧步态循环（0/1/2/3 共 4 帧），躯干平稳零弹跳；
- 5 个精确等距俯视角度（0° 正前、45° 斜前、90° 正侧、135° 斜后、180° 正后），film_transparent 纯透明直出（零地面阴影、零绿边）；
- 输出 public/sprites/crowd/camel_8dir.webp (1600x1280) 与质检大表 qa_camel.jpg。

用法：
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/bake_camel_8dir.py
"""

import math
import os
from pathlib import Path
import sys
import tempfile

import bpy
import bmesh
from mathutils import Euler, Matrix, Vector
import numpy as np

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
OUT_WEBP = REPO_ROOT / "public" / "sprites" / "crowd" / "camel_8dir.webp"
QA_JPG = Path("/Users/joshua/.gemini/antigravity/brain/b0ce5587-a1d0-4d8c-8d83-0cb89cddd999/scratch/walk8dir/qa_camel.jpg")


def make_img(name: str, arr: np.ndarray, non_color: bool = False):
    h, w, _ = arr.shape
    img = bpy.data.images.new(name, w, h, alpha=False)
    img.colorspace_settings.name = "Non-Color" if non_color else "sRGB"
    rgba = np.concatenate(
        [np.clip(arr, 0.0, 1.0), np.ones((h, w, 1), dtype=np.float32)], axis=2
    ).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    return img


def build_painterly_mat(
    name: str,
    albedo: np.ndarray,
    height: np.ndarray,
    rough: float = 0.85,
    bump_strength: float = 2.6,
):
    mat = bpy.data.materials.new(name)
    mat.use_nodes = True
    nt = mat.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    bsdf.inputs["Roughness"].default_value = rough
    bsdf.inputs["Metallic"].default_value = 0.0
    if "Specular IOR Level" in bsdf.inputs:
        bsdf.inputs["Specular IOR Level"].default_value = 0.18

    alb_img = make_img(f"{name}_alb", albedo, False)
    t_alb = nt.nodes.new("ShaderNodeTexImage")
    t_alb.image = alb_img
    nt.links.new(t_alb.outputs["Color"], bsdf.inputs["Base Color"])

    gy, gx = np.gradient(height)
    nrm = np.stack([-gx * bump_strength, -gy * bump_strength, np.ones_like(height)], axis=2)
    nrm /= np.linalg.norm(nrm, axis=2, keepdims=True)
    nrm_img = make_img(f"{name}_nrm", nrm * 0.5 + 0.5, True)
    t_nrm = nt.nodes.new("ShaderNodeTexImage")
    t_nrm.image = nrm_img
    nm = nt.nodes.new("ShaderNodeNormalMap")
    nt.links.new(t_nrm.outputs["Color"], nm.inputs["Color"])
    nt.links.new(nm.outputs["Normal"], bsdf.inputs["Normal"])
    return mat


def make_materials():
    S = 256
    rng = np.random.default_rng(77)
    u = np.linspace(0, 1, S, dtype=np.float32)[None, :]
    v = np.linspace(0, 1, S, dtype=np.float32)[:, None]
    n1 = rng.random((S // 4, S // 4), dtype=np.float32).repeat(4, 0).repeat(4, 1)
    n2 = rng.random((S // 2, S // 2), dtype=np.float32).repeat(2, 0).repeat(2, 1)
    fur_streak = 0.5 + 0.5 * np.sin(u * 68.0 + n1 * 3.5)

    # 1. 暖金黄褐驼毛（匹配 camel.webp 原画色板）
    tan_hi = np.array([0.76, 0.58, 0.36], dtype=np.float32)
    tan_lo = np.array([0.56, 0.39, 0.22], dtype=np.float32)
    mix_f = np.clip(0.35 + 0.42 * fur_streak + 0.23 * n2 - 0.18 * (1.0 - v), 0.0, 1.0)[..., None]
    fur_col = tan_lo * (1.0 - mix_f) + tan_hi * mix_f
    m_fur = build_painterly_mat("CamelFur", fur_col, 0.35 * fur_streak + 0.2 * n2, rough=0.88)

    # 2. 驼峰顶深褐鬃毛与膝垫/蹄甲
    mane_col = np.array([0.33, 0.21, 0.11], dtype=np.float32)[None, None, :] * (
        0.82 + 0.28 * fur_streak[..., None]
    )
    m_mane = build_painterly_mat("CamelMane", mane_col, 0.45 * fur_streak, rough=0.92)

    # 3. 浅米驼唇与鼻吻
    muz_col = np.array([0.83, 0.70, 0.52], dtype=np.float32)[None, None, :] * (
        0.90 + 0.14 * n1[..., None]
    )
    m_muzzle = build_painterly_mat("CamelMuzzle", muz_col, 0.15 * n1, rough=0.84)

    # 4. 古近东几何菱形编织驼鞍毯（红赭 + 靛灰 + 暖金边饰，完全对齐 camel.webp）
    cx = np.abs(u - 0.5) * 2.0
    cy = np.abs(v - 0.5) * 2.0
    border = (cx > 0.74) | (cy > 0.74)
    inner_border = ((cx > 0.62) & (cx <= 0.74)) | ((cy > 0.62) & (cy <= 0.74))
    diamond = (cx + cy) < 0.58
    diamond_core = (cx + cy) < 0.26
    weave = 0.5 + 0.25 * np.sin(u * 120 * math.pi) + 0.25 * np.sin(v * 120 * math.pi)

    c_red = np.array([0.55, 0.21, 0.15], dtype=np.float32)
    c_slate = np.array([0.23, 0.26, 0.30], dtype=np.float32)
    c_gold = np.array([0.78, 0.60, 0.35], dtype=np.float32)
    c_cream = np.array([0.84, 0.75, 0.58], dtype=np.float32)

    rug = np.broadcast_to(c_red, (S, S, 3)).copy()
    rug[diamond] = c_slate
    rug[diamond_core] = c_gold
    rug[inner_border] = c_cream
    rug[border] = c_gold
    stripe_band = ((np.sin(u * 26 * math.pi) > 0.25) & border)
    rug[stripe_band] = c_red
    rug = rug * (0.86 + 0.20 * weave[..., None])
    m_rug = build_painterly_mat("CamelKilimRug", rug, 0.45 * weave, rough=0.86)

    # 5. 麻绳笼头与腹带
    rope_col = np.array([0.42, 0.31, 0.19], dtype=np.float32)[None, None, :] * (
        0.85 + 0.22 * fur_streak[..., None]
    )
    m_rope = build_painterly_mat("CamelRope", rope_col, 0.35 * fur_streak, rough=0.88)

    # 6. 深色温润眼珠
    eye_col = np.full((32, 32, 3), [0.10, 0.07, 0.05], dtype=np.float32)
    m_eye = build_painterly_mat("CamelEye", eye_col, np.zeros((32, 32), dtype=np.float32), rough=0.28)

    return {
        "fur": m_fur,
        "mane": m_mane,
        "muzzle": m_muzzle,
        "rug": m_rug,
        "rope": m_rope,
        "eye": m_eye,
    }


def apply_box_uv(bm: bmesh.types.BMesh, scale: float = 1.2):
    uv_layer = bm.loops.layers.uv.verify()
    for f in bm.faces:
        n = f.normal
        ax, ay, az = abs(n.x), abs(n.y), abs(n.z)
        for loop in f.loops:
            co = loop.vert.co
            if ay >= ax and ay >= az:
                loop[uv_layer].uv = ((co.x + 0.7) * scale, (co.z - 0.8) * scale)
            elif az >= ax:
                loop[uv_layer].uv = ((co.x + 0.7) * scale, (co.y + 0.5) * scale)
            else:
                loop[uv_layer].uv = ((co.y + 0.5) * scale, (co.z - 0.8) * scale)


def make_obj(name: str, bm: bmesh.types.BMesh, mat, subdiv: int = 1, uv_scale: float = 1.2, parent=None):
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    apply_box_uv(bm, uv_scale)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.shade_smooth()
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)
    if subdiv > 0:
        mod = ob.modifiers.new("Subd", "SUBSURF")
        mod.levels = subdiv
        mod.render_levels = subdiv
    if parent is not None:
        ob.parent = parent
    return ob


def add_lofted_tube(
    bm: bmesh.types.BMesh,
    stations: list[tuple[Vector, float, float]],
    ring_segs: int = 16,
    cap_ends: bool = True,
):
    """沿中心线列表 stations=[(pos, rx_width, rz_height), ...] 放样平滑有机截面管体（前进方向 +X，左右 ±Y，上下 +Z）。"""
    rings = []
    n_st = len(stations)
    for i, (center, rw, rh) in enumerate(stations):
        if i == 0:
            tan = (stations[1][0] - center).normalized()
        elif i == n_st - 1:
            tan = (center - stations[i - 1][0]).normalized()
        else:
            tan = (stations[i + 1][0] - stations[i - 1][0]).normalized()

        side = Vector((0.0, 1.0, 0.0))
        if abs(tan.dot(side)) > 0.95:
            side = Vector((1.0, 0.0, 0.0))
        up = tan.cross(side).normalized()
        side = up.cross(tan).normalized()

        ring = []
        for k in range(ring_segs):
            ang = 2.0 * math.pi * k / ring_segs
            ca, sa = math.cos(ang), math.sin(ang)
            pt = center + side * (ca * rw) + up * (sa * rh)
            ring.append(bm.verts.new(pt))
        rings.append(ring)

    for i in range(n_st - 1):
        r0, r1 = rings[i], rings[i + 1]
        for k in range(ring_segs):
            kn = (k + 1) % ring_segs
            bm.faces.new((r0[k], r1[k], r1[kn], r0[kn]))

    if cap_ends and rings:
        c0 = sum((v.co for v in rings[0]), Vector()) / ring_segs
        v_c0 = bm.verts.new(c0)
        for k in range(ring_segs):
            kn = (k + 1) % ring_segs
            bm.faces.new((v_c0, rings[0][kn], rings[0][k]))

        c1 = sum((v.co for v in rings[-1]), Vector()) / ring_segs
        v_c1 = bm.verts.new(c1)
        for k in range(ring_segs):
            kn = (k + 1) % ring_segs
            bm.faces.new((v_c1, rings[-1][k], rings[-1][kn]))


def add_capsule_seg(bm: bmesh.types.BMesh, p0: Vector, p1: Vector, r0: float, r1: float, segs: int = 12):
    diff = p1 - p0
    L = diff.length
    if L < 1e-4:
        return
    stations = [
        (p0 - diff.normalized() * (r0 * 0.35), r0 * 0.45, r0 * 0.45),
        (p0, r0, r0),
        (p0.lerp(p1, 0.5), (r0 + r1) * 0.5, (r0 + r1) * 0.5),
        (p1, r1, r1),
        (p1 + diff.normalized() * (r1 * 0.35), r1 * 0.45, r1 * 0.45),
    ]
    add_lofted_tube(bm, stations, ring_segs=segs, cap_ends=True)


def build_camel_rig(mats: dict):
    root = bpy.data.objects.new("CamelRoot", None)
    bpy.context.scene.collection.objects.link(root)

    # 1. 躯干 + 高耸单驼峰（X: 后臀 -0.78 -> 前胸 +0.68，腰腹 Z~1.24..1.58，驼峰顶 Z~2.04）
    bm_body = bmesh.new()
    body_stations = [
        (Vector((-0.82, 0.0, 1.38)), 0.12, 0.14),
        (Vector((-0.70, 0.0, 1.44)), 0.24, 0.25),
        (Vector((-0.48, 0.0, 1.54)), 0.31, 0.34),
        (Vector((-0.22, 0.0, 1.66)), 0.33, 0.44),  # 驼峰上升
        (Vector((-0.02, 0.0, 1.69)), 0.32, 0.46),  # 单峰最高处 Z ≈ 2.15
        (Vector((0.20, 0.0, 1.61)), 0.33, 0.39),
        (Vector((0.46, 0.0, 1.47)), 0.31, 0.35),   # 深厚前胸
        (Vector((0.66, 0.0, 1.38)), 0.24, 0.27),
        (Vector((0.77, 0.0, 1.34)), 0.14, 0.16),
    ]
    add_lofted_tube(bm_body, body_stations, ring_segs=20, cap_ends=True)
    make_obj("CamelTorso", bm_body, mats["fur"], subdiv=2, uv_scale=1.1, parent=root)

    # 驼峰顶深色绒鬃
    bm_crest = bmesh.new()
    crest_stations = [
        (Vector((-0.30, 0.0, 2.02)), 0.06, 0.05),
        (Vector((-0.14, 0.0, 2.13)), 0.085, 0.08),
        (Vector((0.02, 0.0, 2.15)), 0.085, 0.085),
        (Vector((0.16, 0.0, 2.05)), 0.06, 0.05),
    ]
    add_lofted_tube(bm_crest, crest_stations, ring_segs=12, cap_ends=True)
    make_obj("CamelCrest", bm_crest, mats["mane"], subdiv=1, uv_scale=2.0, parent=root)

    # 2. 古近东菱形编织驼鞍毯（自然垂披于驼峰两侧）+ 腹带绳索
    bm_rug = bmesh.new()
    nx, ny = 14, 16
    x_vals = np.linspace(-0.46, 0.32, nx)
    ang_vals = np.linspace(-1.26, 1.26, ny)
    grid = []
    for ix, xv in enumerate(x_vals):
        row_v = []
        hump_bell = math.exp(-((xv + 0.03) / 0.30) ** 2)
        z_spine = 1.70 + 0.51 * hump_bell
        w_rib = 0.365 + 0.020 * hump_bell
        h_rib = 0.38 + 0.14 * hump_bell
        for iy, av in enumerate(ang_vals):
            # av=0 在脊背正上方，±1.26 垂至两侧肋部外缘（完整包裹驼峰不穿模）
            py = math.sin(av) * w_rib
            pz = z_spine + (math.cos(av) - 1.0) * h_rib + 0.02
            row_v.append(bm_rug.verts.new((xv, py, pz)))
        grid.append(row_v)
    for ix in range(nx - 1):
        for iy in range(ny - 1):
            bm_rug.faces.new((grid[ix][iy], grid[ix + 1][iy], grid[ix + 1][iy + 1], grid[ix][iy + 1]))
    bmesh.ops.solidify(bm_rug, geom=bm_rug.faces[:] + bm_rug.verts[:] + bm_rug.edges[:], thickness=0.024)

    # 专属展开 UV 让菱形图案完整居中显示在两侧鞍毯上
    uv_layer = bm_rug.loops.layers.uv.verify()
    for f in bm_rug.faces:
        for loop in f.loops:
            co = loop.vert.co
            u_coord = np.clip((co.x - (-0.46)) / (0.32 - (-0.46)), 0.02, 0.98)
            v_coord = np.clip(abs(co.y) / 0.35, 0.02, 0.98)
            loop[uv_layer].uv = (float(u_coord), float(v_coord))
    bmesh.ops.recalc_face_normals(bm_rug, faces=bm_rug.faces)
    me_rug = bpy.data.meshes.new("CamelRug")
    bm_rug.to_mesh(me_rug)
    bm_rug.free()
    me_rug.shade_smooth()
    me_rug.materials.append(mats["rug"])
    ob_rug = bpy.data.objects.new("CamelRug", me_rug)
    bpy.context.scene.collection.objects.link(ob_rug)
    mod_rug = ob_rug.modifiers.new("Subd", "SUBSURF")
    mod_rug.levels = 1
    mod_rug.render_levels = 1
    ob_rug.parent = root

    # 腹带与鞍毯边缘捆绳
    bm_cinch = bmesh.new()
    cinch_pts = []
    for k in range(22):
        a = -1.15 + (2.30 * k / 21.0)
        # 绕过腹底 (cos -> -1)
        ang_bottom = math.pi + (k / 21.0 - 0.5) * 2.5
        py = math.sin(ang_bottom) * 0.335
        pz = 1.56 + math.cos(ang_bottom) * 0.42
        cinch_pts.append((Vector((0.06, py, pz)), 0.018, 0.018))
    add_lofted_tube(bm_cinch, cinch_pts, ring_segs=8, cap_ends=True)
    make_obj("CamelCinch", bm_cinch, mats["rope"], subdiv=1, parent=root)

    # 3. 优雅天鹅 S 形脖颈 + 头颅 + 双耳 + 笼头缰绳（挂在 neck_pivot 上以便迈步时微幅自然点头）
    neck_pivot = bpy.data.objects.new("NeckPivot", None)
    neck_pivot.location = Vector((0.62, 0.0, 1.35))
    bpy.context.scene.collection.objects.link(neck_pivot)
    neck_pivot.parent = root

    bm_neck = bmesh.new()
    # 相对 neck_pivot (0.62, 0, 1.35) 的局部坐标：先微下沉再昂首向上
    neck_stations = [
        (Vector((-0.04, 0.0, 0.02)), 0.16, 0.19),
        (Vector((0.14, 0.0, -0.10)), 0.145, 0.175),
        (Vector((0.32, 0.0, -0.06)), 0.13, 0.155),
        (Vector((0.46, 0.0, 0.12)), 0.115, 0.135),
        (Vector((0.54, 0.0, 0.34)), 0.105, 0.12),
        (Vector((0.58, 0.0, 0.54)), 0.098, 0.11),
    ]
    add_lofted_tube(bm_neck, neck_stations, ring_segs=16, cap_ends=True)

    # 头颅后脑与面颊
    head_stations = [
        (Vector((0.52, 0.0, 0.60)), 0.10, 0.105),
        (Vector((0.63, 0.0, 0.63)), 0.115, 0.115),
        (Vector((0.77, 0.0, 0.60)), 0.088, 0.095),
        (Vector((0.88, 0.0, 0.57)), 0.068, 0.074),
    ]
    add_lofted_tube(bm_neck, head_stations, ring_segs=16, cap_ends=True)

    # 左右小圆耳
    for sy in (-1.0, 1.0):
        ear_st = [
            (Vector((0.56, sy * 0.085, 0.69)), 0.024, 0.030),
            (Vector((0.53, sy * 0.135, 0.76)), 0.030, 0.036),
            (Vector((0.52, sy * 0.150, 0.79)), 0.015, 0.018),
        ]
        add_lofted_tube(bm_neck, ear_st, ring_segs=10, cap_ends=True)
    make_obj("CamelNeckHead", bm_neck, mats["fur"], subdiv=2, uv_scale=1.4, parent=neck_pivot)

    # 浅色鼻吻与下唇
    bm_muz = bmesh.new()
    muz_st = [
        (Vector((0.84, 0.0, 0.575)), 0.066, 0.070),
        (Vector((0.95, 0.0, 0.565)), 0.062, 0.064),
        (Vector((1.01, 0.0, 0.560)), 0.038, 0.042),
    ]
    add_lofted_tube(bm_muz, muz_st, ring_segs=14, cap_ends=True)
    make_obj("CamelMuzzleMesh", bm_muz, mats["muzzle"], subdiv=1, parent=neck_pivot)

    # 双眼
    bm_eyes = bmesh.new()
    for sy in (-1.0, 1.0):
        bmesh.ops.create_uvsphere(
            bm_eyes,
            u_segments=12,
            v_segments=10,
            radius=0.026,
            matrix=Matrix.Translation(Vector((0.70, sy * 0.096, 0.645))),
        )
    make_obj("CamelEyes", bm_eyes, mats["eye"], subdiv=0, parent=neck_pivot)

    # 笼头与垂挂缰绳圈
    bm_halter = bmesh.new()
    # 鼻环
    nose_ring = []
    for k in range(17):
        a = 2.0 * math.pi * k / 16.0
        nose_ring.append(
            (Vector((0.88, math.cos(a) * 0.074, 0.575 + math.sin(a) * 0.078)), 0.013, 0.013)
        )
    add_lofted_tube(bm_halter, nose_ring, ring_segs=7, cap_ends=False)
    # 两侧颊绳至耳后
    for sy in (-1.0, 1.0):
        add_capsule_seg(
            bm_halter,
            Vector((0.88, sy * 0.070, 0.59)),
            Vector((0.57, sy * 0.095, 0.67)),
            0.012,
            0.012,
            segs=7,
        )
    # 颈下自然悬垂缰绳弧线
    rein_st = []
    for k in range(15):
        t = k / 14.0
        rx = 0.86 * (1.0 - t) + 0.06 * t
        rz = 0.50 * (1.0 - t) + 0.04 * t - math.sin(t * math.pi) * 0.36
        rein_st.append((Vector((rx, 0.0, rz)), 0.013, 0.013))
    add_lofted_tube(bm_halter, rein_st, ring_segs=7, cap_ends=True)
    make_obj("CamelHalter", bm_halter, mats["rope"], subdiv=1, parent=neck_pivot)

    # 4. 尾巴（挂在 tail_pivot 上，行走时轻柔摆动）
    tail_pivot = bpy.data.objects.new("TailPivot", None)
    tail_pivot.location = Vector((-0.80, 0.0, 1.40))
    bpy.context.scene.collection.objects.link(tail_pivot)
    tail_pivot.parent = root

    bm_tail = bmesh.new()
    tail_st = [
        (Vector((0.0, 0.0, 0.0)), 0.036, 0.036),
        (Vector((-0.07, 0.0, -0.22)), 0.028, 0.028),
        (Vector((-0.09, 0.0, -0.44)), 0.024, 0.024),
    ]
    add_lofted_tube(bm_tail, tail_st, ring_segs=10, cap_ends=True)
    make_obj("CamelTailStem", bm_tail, mats["fur"], subdiv=1, parent=tail_pivot)

    bm_tuft = bmesh.new()
    tuft_st = [
        (Vector((-0.085, 0.0, -0.41)), 0.032, 0.032),
        (Vector((-0.10, 0.0, -0.53)), 0.046, 0.038),
        (Vector((-0.10, 0.0, -0.63)), 0.016, 0.016),
    ]
    add_lofted_tube(bm_tuft, tuft_st, ring_segs=10, cap_ends=True)
    make_obj("CamelTailTuft", bm_tuft, mats["mane"], subdiv=1, parent=tail_pivot)

    # 5. 四条三段铰接长腿（大腿/上臂 -> 膝盖/飞节 -> 细掌骨+球节+双趾骆驼肉掌）
    legs = {}
    leg_Configs = [
        ("FL", Vector((0.50, 0.185, 1.24)), 0.56, 0.58, True),
        ("FR", Vector((0.50, -0.185, 1.24)), 0.56, 0.58, True),
        ("HL", Vector((-0.58, 0.195, 1.28)), 0.58, 0.60, False),
        ("HR", Vector((-0.58, -0.195, 1.28)), 0.58, 0.60, False),
    ]
    for lname, hip_pos, upper_len, lower_len, is_front in leg_Configs:
        hip_piv = bpy.data.objects.new(f"Hip_{lname}", None)
        hip_piv.location = hip_pos
        bpy.context.scene.collection.objects.link(hip_piv)
        hip_piv.parent = root

        bm_up = bmesh.new()
        r_top = 0.135 if is_front else 0.155
        up_st = [
            (Vector((0.0, 0.0, 0.05)), r_top * 0.85, r_top * 0.9),
            (Vector((0.0, 0.0, -upper_len * 0.30)), r_top, r_top * 1.05),
            (Vector((0.0, 0.0, -upper_len * 0.72)), 0.082, 0.088),
            (Vector((0.0, 0.0, -upper_len)), 0.072, 0.078),
        ]
        add_lofted_tube(bm_up, up_st, ring_segs=14, cap_ends=True)
        make_obj(f"UpperLeg_{lname}", bm_up, mats["fur"], subdiv=1, parent=hip_piv)

        # 骆驼标志性膝部角质垫
        bm_pad = bmesh.new()
        pad_x = 0.052 if is_front else -0.052
        bmesh.ops.create_uvsphere(
            bm_pad,
            u_segments=12,
            v_segments=10,
            radius=0.052,
            matrix=Matrix.Translation(Vector((pad_x, 0.0, -upper_len)))
            @ Matrix.Diagonal(Vector((0.65, 0.85, 1.15, 1.0))),
        )
        make_obj(f"KneePad_{lname}", bm_pad, mats["mane"], subdiv=1, parent=hip_piv)

        knee_piv = bpy.data.objects.new(f"Knee_{lname}", None)
        knee_piv.location = Vector((0.0, 0.0, -upper_len))
        bpy.context.scene.collection.objects.link(knee_piv)
        knee_piv.parent = hip_piv

        bm_low = bmesh.new()
        low_st = [
            (Vector((0.0, 0.0, 0.02)), 0.068, 0.072),
            (Vector((0.0, 0.0, -lower_len * 0.45)), 0.048, 0.052),
            (Vector((0.0, 0.0, -lower_len * 0.84)), 0.054, 0.056),  # 球节
            (Vector((0.02, 0.0, -lower_len)), 0.062, 0.045),
        ]
        add_lofted_tube(bm_low, low_st, ring_segs=14, cap_ends=True)
        make_obj(f"LowerLeg_{lname}", bm_low, mats["fur"], subdiv=1, parent=knee_piv)

        ankle_piv = bpy.data.objects.new(f"Ankle_{lname}", None)
        ankle_piv.location = Vector((0.02, 0.0, -lower_len))
        bpy.context.scene.collection.objects.link(ankle_piv)
        ankle_piv.parent = knee_piv

        # 宽厚双趾沙地骆驼掌
        bm_foot = bmesh.new()
        for toe_y in (-0.028, 0.028):
            foot_st = [
                (Vector((-0.05, toe_y, -0.03)), 0.038, 0.034),
                (Vector((0.02, toe_y * 1.15, -0.045)), 0.044, 0.036),
                (Vector((0.095, toe_y * 1.18, -0.052)), 0.032, 0.026),
            ]
            add_lofted_tube(bm_foot, foot_st, ring_segs=10, cap_ends=True)
        make_obj(f"Foot_{lname}", bm_foot, mats["mane"], subdiv=1, parent=ankle_piv)

        legs[lname] = (hip_piv, knee_piv, ankle_piv, is_front)

    return root, neck_pivot, tail_pivot, legs


def pose_camel_walk(root, neck_pivot, tail_pivot, legs: dict, frame_idx: int, total_frames: int = 4):
    """
    真实骆驼同侧步态（Pacing Gait：左前+左后同侧迈步，右前+右后交替迈步）：
    - 旋转绕 Y 轴（Blender 右手系绕 +Y 正角度将 -Z 腿向 -X 摆，负角度将 -Z 腿向 +X 前迈！）
    - 躯干高度零弹跳，四足迈幅饱满清晰，从 0° 正面和 180° 背面也能一眼看到左右蹄交替抬起与落地！
    """
    phase_base = (2.0 * math.pi * frame_idx) / total_frames
    leg_phases = {
        "FL": phase_base,
        "HL": phase_base + 0.32,
        "FR": phase_base + math.pi,
        "HR": phase_base + math.pi + 0.32,
    }

    for lname, (hip, knee, ankle, is_front) in legs.items():
        ph = leg_phases[lname]
        # cos(ph): +1 = 最前伸触地，-1 = 最后蹬离地；sin(ph) > 0 为后蹬 -> 屈膝前摆期？
        # 注意：随时间 ph 增加，x_foot 应满足站立期向后推（dx/dph < 0），摆动期向前迈（dx/dph > 0）！
        # 取 forward = -sin(ph)：在 ph in (-pi/2 .. pi/2) 时 df/dph = -cos(ph) < 0（支撑向后蹬地）；
        # 在 ph in (pi/2 .. 3pi/2) 时 df/dph = -cos(ph) > 0（抬腿向前摆动），此时 lift = max(0, -cos(ph)) > 0！
        fwd = -math.sin(ph)
        swing_lift = max(0.0, -math.cos(ph))  # 0 在前后极点，1.0 在前摆正中最高点！

        if is_front:
            # 前腿：绕 +Y 负角使腿下端朝 +X 前伸；屈膝（向后折小腿）为绕 +Y 正角！
            hip_ang = -fwd * 0.40 - swing_lift * 0.24
            knee_ang = swing_lift * 0.82 + max(0.0, -fwd) * 0.08
            ankle_ang = -(hip_ang + knee_ang) * 0.85
        else:
            # 后腿：飞节自然微曲，抬腿时屈曲更明显
            hip_ang = -fwd * 0.36 - swing_lift * 0.16
            knee_ang = -0.10 + swing_lift * 0.62
            ankle_ang = -(hip_ang + knee_ang) * 0.85

        hip.rotation_euler = Euler((0.0, hip_ang, 0.0), "XYZ")
        knee.rotation_euler = Euler((0.0, knee_ang, 0.0), "XYZ")
        ankle.rotation_euler = Euler((0.0, ankle_ang, 0.0), "XYZ")

    # 颈部微幅自然点头平衡（每步 2 次轻柔律动），尾巴轻摆，背部平稳零弹跳
    neck_pivot.rotation_euler = Euler((0.0, math.sin(phase_base * 2.0) * 0.045, 0.0), "XYZ")
    tail_pivot.rotation_euler = Euler(
        (math.sin(phase_base) * 0.13, 0.08 + math.cos(phase_base * 2.0) * 0.04, 0.0), "XYZ"
    )
    root.location = Vector((0.0, 0.0, 0.0))


def setup_scene_and_lights():
    scn = bpy.context.scene
    eevee_names = [e for e in ("BLENDER_EEVEE_NEXT", "BLENDER_EEVEE") if e in bpy.types.RenderSettings.bl_rna.properties["engine"].enum_items.keys()]
    scn.render.engine = eevee_names[0] if eevee_names else "CYCLES"
    if scn.render.engine == "CYCLES":
        scn.cycles.samples = 36
        scn.cycles.use_denoising = True
    scn.render.resolution_x = 512
    scn.render.resolution_y = 512
    scn.render.film_transparent = True
    scn.render.image_settings.file_format = "PNG"
    scn.render.image_settings.color_mode = "RGBA"

    # 柔和沙漠天光环境（不投射任何地面阴影，立体感饱满温润）
    world = bpy.data.worlds.new("CamelStudioWorld")
    world.use_nodes = True
    bg = world.node_tree.nodes["Background"]
    bg.inputs["Color"].default_value = (0.95, 0.90, 0.80, 1.0)
    bg.inputs["Strength"].default_value = 0.85
    scn.world = world

    cam_data = bpy.data.cameras.new("SpriteCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = 3.12
    cam_obj = bpy.data.objects.new("SpriteCam", cam_data)
    scn.collection.objects.link(cam_obj)
    scn.camera = cam_obj

    # 相机绑定三点暖金画室光（使 5 个方向的光影立体度完全一致，左右镜像翻转也毫无阴阳脸违和）
    rig = bpy.data.objects.new("CamLightRig", None)
    scn.collection.objects.link(rig)
    cam_obj.parent = rig

    def add_sun(name, energy, color, rot_deg):
        ld = bpy.data.lights.new(name, type="SUN")
        ld.energy = energy
        ld.color = color
        lo = bpy.data.objects.new(name, ld)
        scn.collection.objects.link(lo)
        lo.parent = rig
        lo.rotation_euler = Euler([math.radians(d) for d in rot_deg], "XYZ")

    add_sun("KeySun", 2.85, (1.0, 0.95, 0.86), (44, -22, 18))
    add_sun("FillSun", 1.15, (0.88, 0.92, 1.0), (62, 35, -28))
    add_sun("RimSun", 1.35, (1.0, 0.90, 0.72), (-35, 160, 0))

    return scn, rig, cam_obj


def pack_via_system_python(raw_dir: Path, out_webp: Path, qa_jpg: Path, cell_size: int = 320):
    """调用系统 Python3 (含 Pillow + SciPy) 为 Blender 直出纯透明 RGBA 叠加暖深褐手绘轮廓线并打包 5x4 图集。"""
    import shutil
    import subprocess

    sys_py = next(
        (p for p in ("/opt/homebrew/bin/python3", "/usr/local/bin/python3", shutil.which("python3")) if p and os.path.exists(p)),
        "python3",
    )
    helper_code = r'''
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw

def dilate_bool(m: np.ndarray, iters: int = 1) -> np.ndarray:
    out = m
    for _ in range(iters):
        p = np.pad(out, 1, mode="constant", constant_values=False)
        out = (
            p[1:-1, 1:-1] | p[:-2, 1:-1] | p[2:, 1:-1] | p[1:-1, :-2] | p[1:-1, 2:]
            | p[:-2, :-2] | p[:-2, 2:] | p[2:, :-2] | p[2:, 2:]
        )
    return out

def erode_bool(m: np.ndarray, iters: int = 1) -> np.ndarray:
    out = m
    for _ in range(iters):
        p = np.pad(out, 1, mode="constant", constant_values=False)
        out = p[1:-1, 1:-1] & p[:-2, 1:-1] & p[2:, 1:-1] & p[1:-1, :-2] & p[1:-1, 2:]
    return out

raw_dir = Path(sys.argv[1])
out_webp = Path(sys.argv[2])
qa_jpg = Path(sys.argv[3])
cell_size = int(sys.argv[4])

cols, rows = 5, 4
sheet = Image.new("RGBA", (cell_size * cols, cell_size * rows), (0, 0, 0, 0))
baseline_y = cell_size - int(round(cell_size * 0.03))
col_stats = []

for c in range(cols):
    styled_frames = []
    bboxes = []
    for r in range(rows):
        im = Image.open(raw_dir / f"c{c}_r{r}.png").convert("RGBA")
        arr = np.array(im).astype(np.float32)
        alpha = arr[:, :, 3] / 255.0
        fg = alpha > 0.42
        if not np.any(fg):
            raise RuntimeError(f"Empty render at col={c}, row={r}")

        eroded = erode_bool(fg, iters=2)
        rim_band = fg & (~eroded)

        rgb = arr[:, :, :3]
        ink_col = np.array([58.0, 38.0, 22.0], dtype=np.float32)
        rgb[rim_band] = rgb[rim_band] * 0.46 + ink_col * 0.54
        # 裁去极薄的边缘半透明毛刺，彻底杜绝浅色毛边
        clean_alpha = np.where(alpha < 0.24, 0.0, alpha)

        out_rgba = np.zeros_like(arr, dtype=np.uint8)
        out_rgba[:, :, :3] = np.clip(rgb, 0, 255).astype(np.uint8)
        out_rgba[:, :, 3] = np.clip(clean_alpha * 255.0, 0, 255).astype(np.uint8)

        ys, xs = np.where(out_rgba[:, :, 3] > 18)
        y0, y1 = int(ys.min()), int(ys.max()) + 1
        x0, x1 = int(xs.min()), int(xs.max()) + 1
        bboxes.append((x0, y0, x1, y1))
        styled_frames.append(out_rgba)

    union_x0 = min(b[0] for b in bboxes)
    union_y0 = min(b[1] for b in bboxes)
    union_x1 = max(b[2] for b in bboxes)
    union_y1 = max(b[3] for b in bboxes)
    uw = union_x1 - union_x0
    uh = union_y1 - union_y0
    scale = min((cell_size * 0.86) / max(1, uh), (cell_size * 0.92) / max(1, uw))
    nw = max(1, int(round(uw * scale)))
    nh = max(1, int(round(uh * scale)))
    paste_x = (cell_size - nw) // 2
    paste_y = max(0, baseline_y - nh)

    for r in range(rows):
        crop = styled_frames[r][union_y0:union_y1, union_x0:union_x1, :]
        pil_c = Image.fromarray(crop, mode="RGBA").resize((nw, nh), Image.Resampling.LANCZOS)
        cell = Image.new("RGBA", (cell_size, cell_size), (0, 0, 0, 0))
        cell.paste(pil_c, (paste_x, paste_y), pil_c)
        sheet.paste(cell, (c * cell_size, r * cell_size), cell)
    col_stats.append((nw, nh))

out_webp.parent.mkdir(parents=True, exist_ok=True)
sheet.save(out_webp, format="WEBP", quality=90, method=6)

pad_top = 36
qa_w, qa_h = cell_size * cols, cell_size * rows + pad_top
yy, xx = np.indices((qa_h, qa_w))
board = ((xx // 16) + (yy // 16)) % 2
bg_arr = np.where(
    board[..., None] == 0,
    np.array([222, 226, 230], dtype=np.uint8),
    np.array([190, 196, 202], dtype=np.uint8),
)
qa = Image.fromarray(bg_arr, mode="RGB")
draw = ImageDraw.Draw(qa)
draw.rectangle([0, 0, qa_w, pad_top], fill=(24, 28, 36))
qa.paste(sheet, (0, pad_top), sheet)
labels = ["0° Front", "45° Front-R", "90° Right", "135° Back-R", "180° Back"]
for r in range(rows):
    yb = pad_top + r * cell_size + baseline_y
    if r > 0:
        draw.line([(0, pad_top + r * cell_size), (qa_w, pad_top + r * cell_size)], fill=(96, 102, 116), width=1)
    draw.line([(0, yb), (qa_w, yb)], fill=(235, 88, 68), width=1)
for c, lbl in enumerate(labels):
    x0 = c * cell_size
    if c > 0:
        draw.line([(x0, 0), (x0, qa_h)], fill=(96, 102, 116), width=1)
    draw.text((x0 + 10, 10), f"[{c}] {lbl} {col_stats[c][0]}x{col_stats[c][1]}", fill=(244, 224, 152))
qa_jpg.parent.mkdir(parents=True, exist_ok=True)
qa.save(qa_jpg, format="JPEG", quality=92)
print(f"[bake_camel_8dir] Saved {out_webp} ({out_webp.stat().st_size} bytes) & QA {qa_jpg}")
'''
    subprocess.run([sys_py, "-c", helper_code, str(raw_dir), str(out_webp), str(qa_jpg), str(cell_size)], check=True)


def main():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    mats = make_materials()
    root, neck_pivot, tail_pivot, legs = build_camel_rig(mats)
    scn, rig, cam_obj = setup_scene_and_lights()

    # AoE2 俯视约 24° 等距视角：
    # 骆驼前进方向为 +X！
    # col=0 (0° Front 迎面朝镜头走来): 相机在 +X 侧望向原点；
    # col=2 (90° Right 朝屏幕右方 +X 行走): 相机在 -Y 侧望向原点（屏幕右方即 +X！）；
    # col=4 (180° Back 背对镜头远去): 相机在 -X 侧望向原点！
    # 验证方位角 azim_deg (相机在 XY 平面的极角):
    #   col 0 (0°):   azim = 0°    -> cam at (+X,  0), camel (+X) walks TOWARD cam!
    #   col 1 (45°):  azim = -45°  -> cam at (+X, -Y), camel (+X) walks Front-Right!
    #   col 2 (90°):  azim = -90°  -> cam at ( 0, -Y), camel (+X) walks RIGHT!
    #   col 3 (135°): azim = -135° -> cam at (-X, -Y), camel (+X) walks Rear-Right!
    #   col 4 (180°): azim = -180° -> cam at (-X,  0), camel (+X) walks AWAY from cam!
    azims_deg = [0.0, -45.0, -90.0, -135.0, -180.0]
    elev_rad = math.radians(22.0)
    dist = 7.5
    target = Vector((0.14, 0.0, 1.12))

    with tempfile.TemporaryDirectory() as tmp:
        tmp_dir = Path(tmp)
        raw_grid: list[list[Path]] = []
        for c, az_deg in enumerate(azims_deg):
            az = math.radians(az_deg)
            cx = target.x + dist * math.cos(elev_rad) * math.cos(az)
            cy = target.y + dist * math.cos(elev_rad) * math.sin(az)
            cz = target.z + dist * math.sin(elev_rad)
            rig.location = target
            cam_offset = Vector((cx, cy, cz)) - target
            cam_obj.location = Vector((0.0, 0.0, dist))
            # 让 rig 的 +Z 指向相机位置，+Y 朝世界上方投影，从而相机局部 (0,0,dist) 朝 -Z 正对 target
            z_axis = cam_offset.normalized()
            x_axis = Vector((0.0, 0.0, 1.0)).cross(z_axis).normalized()
            y_axis = z_axis.cross(x_axis).normalized()
            rot_mat = Matrix((x_axis, y_axis, z_axis)).transposed().to_4x4()
            rig.matrix_world = Matrix.Translation(target) @ rot_mat
            cam_obj.rotation_euler = Euler((0.0, 0.0, 0.0), "XYZ")

            col_files = []
            for r in range(4):
                pose_camel_walk(root, neck_pivot, tail_pivot, legs, r, 4)
                p = tmp_dir / f"c{c}_r{r}.png"
                scn.render.filepath = str(p)
                bpy.ops.render.render(write_still=True)
                col_files.append(p)
            raw_grid.append(col_files)

        pack_via_system_python(tmp_dir, OUT_WEBP, QA_JPG, cell_size=320)


if __name__ == "__main__":
    main()

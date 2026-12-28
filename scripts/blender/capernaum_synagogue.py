"""加利利迦百农玄武岩与石灰岩会堂（马可福音 1:21 / 迦百农遗址考据）：Blender 无界面生成 → public/models/capernaum-synagogue.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/capernaum_synagogue.py -- --out public/models/capernaum-synagogue.glb
比例：1 场景单位 = 1 米。礼拜主殿 24.4×18.7 m + 东侧带柱廊边院，下层为 1 世纪加利利黑色玄武岩台基（1.35 m 高），上层为乳白加利利石灰岩三门立面（总高 ~11.2 m）。
朝向：面向耶路撒冷的三拱门南立面朝 Blender -Y（glTF Y-up +Z）。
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

def gen_basalt_mat(name: str):
    """加利利火山玄武岩块石（1世纪底层基座，深灰黑粗砺）"""
    S = 512
    rng = np.random.default_rng(801)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 10, 6
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.09, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.05, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.21, 0.21, 0.22])[None, None, :] * (0.82 + 0.26 * noise[..., None]) * (1 - 0.40 * seam[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.75 - 0.15 * noise, np.full((S, S), 0.90), 0.0)

def gen_limestone_mat(name: str):
    """加利利奶白色精琢石灰岩"""
    S = 512
    rng = np.random.default_rng(802)
    u = np.linspace(0, 1, S)[None, :]
    v = np.linspace(0, 1, S)[:, None]
    rows, cols = 14, 7
    row = np.floor(v * rows)
    fv = v * rows - row
    fu = ((u + (row % 2) * 0.5 / cols) * cols) % 1
    seam = np.maximum(np.clip(1 - np.minimum(fv, 1 - fv) / 0.05, 0, 1), np.clip(1 - np.minimum(fu, 1 - fu) / 0.025, 0, 1))
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.92, 0.87, 0.77])[None, None, :] * (0.90 + 0.08 * (1 - seam[..., None]) - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, (1 - seam) * 0.85 - 0.1 * noise, np.full((S, S), 0.74), 0.0)

def gen_terracotta_mat(name: str):
    S = 256
    rng = np.random.default_rng(803)
    u = np.linspace(0, 1, S)[None, :]
    rib = 0.5 + 0.5 * np.sin(u * 28 * math.pi)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.68, 0.34, 0.22])[None, None, :] * (0.86 + 0.14 * rib[..., None] - 0.06 * noise[..., None])
    return build_pbr_mat(name, col, 0.45 * rib - 0.1 * noise, np.full((S, S), 0.78), 0.0)

def gen_cedar_mat(name: str):
    S = 256
    rng = np.random.default_rng(804)
    noise = rng.random((S // 4, S // 4)).repeat(4, 0).repeat(4, 1)
    col = np.array([0.38, 0.23, 0.13])[None, None, :] * (0.86 + 0.16 * noise[..., None])
    return build_pbr_mat(name, col, 0.3 * noise, np.full((S, S), 0.72), 0.0)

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

def finalize_mesh(name: str, bm: bmesh.types.BMesh, mat, smooth: bool = False, uv_scale: float = 0.16):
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

def add_cyl(bm, cx, cy, cz, r, h, segs=14):
    bmesh.ops.create_cone(bm, cap_ends=True, cap_tris=False, segments=segs, radius1=r, radius2=r * 0.92, depth=h, matrix=Matrix.Translation((cx, cy, cz)))

def add_pitched_roof(bm, cx, cy, z_eave, w, l, rise):
    hw, hl = w / 2, l / 2
    pts = [
        bm.verts.new((cx - hw, cy - hl, z_eave)),
        bm.verts.new((cx + hw, cy - hl, z_eave)),
        bm.verts.new((cx, cy - hl, z_eave + rise)),
        bm.verts.new((cx - hw, cy + hl, z_eave)),
        bm.verts.new((cx + hw, cy + hl, z_eave)),
        bm.verts.new((cx, cy + hl, z_eave + rise)),
    ]
    bm.faces.new((pts[0], pts[1], pts[2]))
    bm.faces.new((pts[5], pts[4], pts[3]))
    bm.faces.new((pts[0], pts[2], pts[5], pts[3]))
    bm.faces.new((pts[2], pts[1], pts[4], pts[5]))
    bm.faces.new((pts[0], pts[3], pts[4], pts[1]))

def build():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    m_basalt = gen_basalt_mat('GalileeBasalt')
    m_lime = gen_limestone_mat('GalileeLimestone')
    m_roof = gen_terracotta_mat('SynagogueRoofTiles')
    m_wood = gen_cedar_mat('SynagogueDoors')

    # 1. 玄武岩台基（主殿 18.7×24.4 m + 东侧庭院 10.5×24.4 m，高 1.35 m）
    bm_basalt = bmesh.new()
    HW, HL, BH = 18.7, 24.4, 1.35
    CX_MAIN = -4.5
    add_box(bm_basalt, CX_MAIN, 0, BH / 2, HW + 0.6, HL + 0.6, BH)
    # 东侧边院玄武岩铺地与基台
    CX_COURT = CX_MAIN + HW / 2 + 5.2
    add_box(bm_basalt, CX_COURT, 0, BH * 0.35, 10.6, HL + 0.4, BH * 0.70)
    # 南向主入口玄武岩石阶（面向耶路撒冷方向 -Y）
    for s in range(4):
        add_box(bm_basalt, CX_MAIN, -HL / 2 - 0.45 - s * 0.42, (4 - s) * 0.16, 14.0, 0.46, (4 - s) * 0.32)
    finalize_mesh('synagogue_basalt_stylobate', bm_basalt, m_basalt, uv_scale=0.22)

    # 2. 石灰岩主殿墙体、三拱门南立面（中央大门 + 两侧小门 + 山墙）与东侧柱廊院墙
    bm_lime = bmesh.new()
    WH = 7.4
    BZ = BH
    # 西、北、东三面主墙
    add_box(bm_lime, CX_MAIN - HW / 2 + 0.45, 0, BZ + WH / 2, 0.90, HL, WH)
    add_box(bm_lime, CX_MAIN + HW / 2 - 0.45, 0, BZ + WH / 2, 0.90, HL, WH)
    add_box(bm_lime, CX_MAIN, HL / 2 - 0.45, BZ + WH / 2, HW, 0.90, WH)

    # 南立面三门柱墩分段（中门宽 2.6m，左右门各宽 1.6m）
    sy_front = -HL / 2 + 0.45
    pier_xs = [
        (CX_MAIN - 8.2, 2.3),
        (CX_MAIN - 4.0, 2.2),
        (CX_MAIN + 4.0, 2.2),
        (CX_MAIN + 8.2, 2.3),
    ]
    for px, pw in pier_xs:
        add_box(bm_lime, px, sy_front, BZ + WH / 2, pw, 0.95, WH)
    # 门楣上方连墙与山花三角楣
    add_box(bm_lime, CX_MAIN, sy_front, BZ + 5.7, HW, 0.95, 3.4)
    # 门框雕饰过梁
    add_box(bm_lime, CX_MAIN, sy_front - 0.15, BZ + 4.2, 3.6, 1.15, 0.55)
    for sx in (-1, 1):
        add_box(bm_lime, CX_MAIN + sx * 6.0, sy_front - 0.12, BZ + 3.4, 2.2, 1.10, 0.45)
    # 四根立面贴壁柱（pilasters）
    for px in (CX_MAIN - 8.6, CX_MAIN - 3.0, CX_MAIN + 3.0, CX_MAIN + 8.6):
        add_box(bm_lime, px, sy_front - 0.52, BZ + WH * 0.48, 0.65, 0.35, WH * 0.92)
    # 南山墙三角石山花
    add_pitched_roof(bm_lime, CX_MAIN, sy_front, BZ + WH, HW + 0.4, 1.0, 2.5)

    # 东侧带柱廊边院（U 型外围柱廊）
    add_box(bm_lime, CX_COURT + 5.0, 0, BZ * 0.7 + 2.3, 0.65, HL, 4.6)
    add_box(bm_lime, CX_COURT, HL / 2 - 0.32, BZ * 0.7 + 2.3, 10.0, 0.65, 4.6)
    add_box(bm_lime, CX_COURT, -HL / 2 + 0.32, BZ * 0.7 + 2.3, 10.0, 0.65, 4.6)
    for i in range(6):
        cy = -HL / 2 + 2.8 + i * ((HL - 5.6) / 5)
        add_cyl(bm_lime, CX_COURT + 2.5, cy, BZ * 0.7 + 2.1, 0.28, 4.2, 14)
        add_box(bm_lime, CX_COURT + 2.5, cy, BZ * 0.7 + 4.3, 0.78, 0.78, 0.36)
    add_box(bm_lime, CX_COURT + 3.7, 0, BZ * 0.7 + 4.7, 3.2, HL - 0.4, 0.45)
    finalize_mesh('synagogue_limestone_walls', bm_lime, m_lime, smooth=True, uv_scale=0.16)

    # 3. 红陶瓦人字坡屋顶 + 边院半坡屋檐
    bm_roof = bmesh.new()
    add_pitched_roof(bm_roof, CX_MAIN, 0, BZ + WH, HW + 0.8, HL + 0.6, 2.65)
    add_box(bm_roof, CX_COURT + 3.7, 0, BZ * 0.7 + 5.15, 3.6, HL + 0.2, 0.42)
    finalize_mesh('synagogue_terracotta_roof', bm_roof, m_roof, uv_scale=0.22)

    # 4. 三扇雪松木门
    bm_doors = bmesh.new()
    add_box(bm_doors, CX_MAIN, sy_front + 0.15, BZ + 1.95, 2.5, 0.24, 3.9)
    for sx in (-1, 1):
        add_box(bm_doors, CX_MAIN + sx * 6.0, sy_front + 0.15, BZ + 1.55, 1.5, 0.22, 3.1)
    finalize_mesh('synagogue_cedar_doors', bm_doors, m_wood, uv_scale=0.5)

def main():
    out = parse_out_arg('public/models/capernaum-synagogue.glb')
    build()
    os.makedirs(os.path.dirname(out), exist_ok=True)
    bpy.ops.export_scene.gltf(
        filepath=out, export_format='GLB', export_yup=True,
        export_image_format='WEBP', export_image_quality=80, export_apply=True
    )
    print('CAPERNAUM_SYNAGOGUE_OK', out, os.path.getsize(out))

if __name__ == '__main__':
    main()

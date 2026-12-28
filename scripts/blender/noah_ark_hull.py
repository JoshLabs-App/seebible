"""挪亚方舟外壳：Blender 无界面生成 → public/models/noah-ark-hull.glb
跑法：/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/noah_ark_hull.py
形状与 src/engine/NoahArkHullGeometry.ts 同一套公式（300×50×30 肘 = 100×16.67×10 场景单位），
改尺寸改下面 L/W/HULL_H 后重跑即可。网格名与代码约定：hull_port / hull_stbd_stern / hull_stbd_bow / hull_stbd_mid。
"""
import bpy, math, os
import numpy as np

L, W, HULL_H, KEEL_H = 100.0, 16.67, 9.4, 0.9
HALF_L, HALF_W, BASE_Y = L / 2, W / 2, KEEL_H
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..', 'public', 'models', 'noah-ark-hull.glb')

def beam(x):
    ax, flat = abs(x), HALF_L * 0.62
    if ax <= flat: return 1.0
    t = min(1, (ax - flat) / (HALF_L - flat))
    return max(0.055, math.cos(t * math.pi * 0.485) ** 0.72)

def section(v):
    if v < 0.15: return 0.6 + 0.28 * math.sin(v / 0.15 * math.pi / 2)
    if v < 0.55: return 0.88 + 0.12 * math.sin((v - 0.15) / 0.4 * math.pi / 2)
    t = (v - 0.55) / 0.45
    return 1.0 - 0.065 * t * t

def sheer(x):
    ax, s = abs(x), HALF_L * 0.56
    if ax <= s: return 0
    t = (ax - s) / (HALF_L - s)
    return 1.15 * t * t

# ── 程序化歌斐木叠板贴图：板缝、沥青缝、木纹、磨损、水线下松香 ──
TW, TH = 2048, 512
rng = np.random.default_rng(7)
u = np.linspace(0, 1, TW)[None, :]
v = np.linspace(0, 1, TH)[:, None]
PLANKS = 22
row = np.floor(v * PLANKS)
fv = v * PLANKS - row
row_off = (np.sin(row * 12.9898) * 43758.5453) % 1
plank_len = 1 / 14
fu = ((u + row_off * plank_len) / plank_len) % 1
seam_h = np.clip(1 - np.minimum(fv, 1 - fv) / 0.06, 0, 1)
seam_v = np.clip(1 - np.minimum(fu, 1 - fu) / 0.012, 0, 1)
seam = np.maximum(seam_h, seam_v)
grain = 0.5 + 0.5 * np.sin(u * 900 + np.sin(v * 140 + row * 3) * 3 + row * 5)
tone = ((np.sin(row * 78.233) * 12345.678) % 1)[..., 0:1] if False else ((np.sin(row * 78.233 + np.floor((u + row_off * plank_len) / plank_len) * 4.1) * 12345.678) % 1)
noise = rng.random((TH // 8, TW // 8)).repeat(8, 0).repeat(8, 1)
wood = np.array([0.52, 0.36, 0.22])
lum = 0.78 + 0.16 * tone + 0.08 * grain - 0.1 * noise
col = wood[None, None, :] * lum[..., None]
pitch = np.array([0.12, 0.08, 0.05])
water = np.clip((0.32 - v) / 0.04, 0, 1)  # 水线下松香涂层（创 6:14）
col = col * (1 - water[..., None] * 0.85) + pitch * water[..., None] * 0.85 * (0.9 + 0.2 * noise[..., None])
col = col * (1 - seam[..., None] * 0.82) + pitch * seam[..., None] * 0.82
col = np.clip(col, 0, 1)
height = (1 - seam) * (0.7 + 0.3 * grain * 0.3) - 0.1 * noise

def save_img(name, arr, non_color=False):
    img = bpy.data.images.new(name, TW, TH, alpha=False)
    img.colorspace_settings.name = 'Non-Color' if non_color else 'sRGB'
    rgba = np.concatenate([np.clip(arr, 0.0, 1.0), np.ones((TH, TW, 1), dtype=np.float32)], axis=2).astype(np.float32)
    img.pixels.foreach_set(rgba.ravel())
    img.update()
    img.pack()
    img.file_format = 'JPEG'
    return img

albedo = save_img('ark_albedo', col ** (1 / 2.2) if False else col, False)
gy, gx = np.gradient(height)
n = np.stack([-gx * 6, -gy * 6, np.ones_like(height)], axis=2)
n /= np.linalg.norm(n, axis=2, keepdims=True)
normal = save_img('ark_normal', n * 0.5 + 0.5, True)
rough_arr = np.clip(0.7 + 0.2 * seam - 0.05 * water, 0, 1)
orm = np.stack([np.ones_like(rough_arr), rough_arr, np.zeros_like(rough_arr)], axis=2)
ormimg = save_img('ark_orm', orm, True)

mat = bpy.data.materials.new('ArkHull')
mat.use_nodes = True
nt = mat.node_tree
bsdf = nt.nodes['Principled BSDF']
def tex(img):
    t = nt.nodes.new('ShaderNodeTexImage'); t.image = img; return t
nt.links.new(tex(albedo).outputs['Color'], bsdf.inputs['Base Color'])
sep = nt.nodes.new('ShaderNodeSeparateColor')
nt.links.new(tex(ormimg).outputs['Color'], sep.inputs['Color'])
nt.links.new(sep.outputs['Green'], bsdf.inputs['Roughness'])
nt.links.new(sep.outputs['Blue'], bsdf.inputs['Metallic'])
nm = nt.nodes.new('ShaderNodeNormalMap')
nt.links.new(tex(normal).outputs['Color'], nm.inputs['Color'])
nt.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
mat.use_backface_culling = False

def hull_side(name, x0, x1, xs, vs, side):
    verts, faces, uvs = [], [], []
    for ix in range(xs + 1):
        x = x0 + (x1 - x0) * ix / xs
        e, lift = beam(x), sheer(x)
        for iv in range(vs + 1):
            vv = iv / vs
            z3 = side * HALF_W * e * section(vv)
            y3 = BASE_Y + vv * (HULL_H + lift)
            verts.append((x, -z3, y3))  # three(x,y,z) → blender(x,-z,y)
            uvs.append(((x + HALF_L) / L, vv))
    st = vs + 1
    for ix in range(xs):
        for iv in range(vs):
            a, b, c, d = ix * st + iv, (ix + 1) * st + iv, (ix + 1) * st + iv + 1, ix * st + iv + 1
            faces.append((a, b, c, d) if side == 1 else (a, d, c, b))
    me = bpy.data.meshes.new(name)
    me.from_pydata(verts, [], faces)
    uvl = me.uv_layers.new()
    for poly in me.polygons:
        for li in poly.loop_indices:
            uvl.data[li].uv = uvs[me.loops[li].vertex_index]
    me.shade_smooth() if hasattr(me, 'shade_smooth') else [setattr(p, 'use_smooth', True) for p in me.polygons]
    me.materials.append(mat)
    ob = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(ob)

bpy.ops.wm.read_factory_settings(use_empty=True) if False else None
for ob in list(bpy.data.objects):
    if ob.type != 'MESH' or not ob.name.startswith('hull_'): bpy.data.objects.remove(ob)
hull_side('hull_port', -HALF_L, HALF_L, 96, 24, -1)
hull_side('hull_stbd_stern', -HALF_L, -31, 28, 24, 1)
hull_side('hull_stbd_bow', 31, HALF_L, 28, 24, 1)
hull_side('hull_stbd_mid', -31, 31, 48, 24, 1)

os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, export_format='GLB', export_yup=True,
    export_image_format='WEBP', export_image_quality=80, export_apply=True)
print('ARK_OK', OUT, os.path.getsize(OUT))

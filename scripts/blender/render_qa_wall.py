"""圣经世界（SeeBible）全部 37 座 .glb 3D 模型无头 Blender 渲染与 7×6 审片总览墙生成脚本。

运行方式：
  /Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender/render_qa_wall.py

输出：
  - assets-source/sprint-raw/_qa/models-3d-wall.jpg
  - /Users/joshua/.gemini/antigravity/brain/8beb025e-b357-49a1-a1ff-aeb140af02be/qa-sheets/models-3d-wall.jpg
"""
from __future__ import annotations

import argparse
import math
import os
import shutil
import subprocess
import sys
import tempfile
import time


REPO_ROOT = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", ".."))
MODELS_DIR = os.path.join(REPO_ROOT, "public", "models")
OUT_MAIN = os.path.join(REPO_ROOT, "assets-source", "sprint-raw", "_qa", "models-3d-wall.jpg")
OUT_COPY = (
    "/Users/joshua/.gemini/antigravity/brain/"
    "8beb025e-b357-49a1-a1ff-aeb140af02be/qa-sheets/models-3d-wall.jpg"
)
THUMB_SIZE = 320
COLS = 7
ROWS = 6


def find_system_python() -> str:
    for candidate in ("/opt/homebrew/bin/python3", "/usr/local/bin/python3", shutil.which("python3") or "python3"):
        if candidate and os.path.exists(candidate):
            return candidate
    return "python3"


def assemble_wall(items: list[dict], out_main: str, out_copy: str) -> None:
    """用 Pillow 将 37 张 320x320 PNG 拼合为 7×6 高清审片总览墙。"""
    from PIL import Image, ImageDraw, ImageFont

    cell_w = THUMB_SIZE
    footer_h = 44
    cell_h = THUMB_SIZE + footer_h
    pad = 14
    header_h = 64

    canvas_w = pad + COLS * (cell_w + pad)
    canvas_h = header_h + pad + ROWS * (cell_h + pad)

    wall = Image.new("RGB", (canvas_w, canvas_h), (242, 243, 246))
    draw = ImageDraw.Draw(wall)

    font_candidates = [
        "/System/Library/Fonts/HelveticaNeue.ttc",
        "/System/Library/Fonts/Helvetica.ttc",
        "/System/Library/Fonts/Avenir Next.ttc",
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
    ]
    font_path = next((p for p in font_candidates if os.path.exists(p)), None)

    def load_font(size: int):
        if font_path:
            try:
                return ImageFont.truetype(font_path, size)
            except Exception:
                pass
        return ImageFont.load_default()

    font_title = load_font(24)
    font_sub = load_font(15)
    font_name = load_font(14)
    font_meta = load_font(12)

    # Header bar
    draw.rectangle([0, 0, canvas_w, header_h], fill=(28, 32, 38))
    draw.text(
        (pad + 4, 14),
        f"SeeBible 3D Models QA Wall  |  {len(items)} GLB Assets  |  7x6 Overview (320x320)",
        fill=(245, 246, 248),
        font=font_title,
    )
    draw.text(
        (canvas_w - 335, 22),
        "3/4 Museum View  |  Workbench Studio + Albedo",
        fill=(165, 173, 186),
        font=font_sub,
    )

    for idx, item in enumerate(items):
        row = idx // COLS
        col = idx % COLS
        if row >= ROWS:
            break
        x0 = pad + col * (cell_w + pad)
        y0 = header_h + pad + row * (cell_h + pad)

        # Card background + border
        draw.rectangle([x0 - 1, y0 - 1, x0 + cell_w, y0 + cell_h], fill=(255, 255, 255), outline=(212, 216, 224), width=1)

        thumb_path = item["thumb"]
        if os.path.exists(thumb_path):
            with Image.open(thumb_path) as im:
                im_rgb = im.convert("RGB")
                if im_rgb.size != (THUMB_SIZE, THUMB_SIZE):
                    im_rgb = im_rgb.resize((THUMB_SIZE, THUMB_SIZE), Image.Resampling.LANCZOS)
                wall.paste(im_rgb, (x0, y0))
        else:
            draw.rectangle([x0, y0, x0 + cell_w, y0 + THUMB_SIZE], fill=(235, 210, 210))
            draw.text((x0 + 90, y0 + 150), "RENDER FAILED", fill=(160, 30, 30), font=font_name)

        # Footer strip
        fy = y0 + THUMB_SIZE
        draw.rectangle([x0, fy, x0 + cell_w, y0 + cell_h], fill=(250, 251, 253))
        draw.line([x0, fy, x0 + cell_w, fy], fill=(224, 228, 234), width=1)

        name = item["name"]
        kb = item["kb"]
        label = f"{idx + 1:02d}. {name}"
        meta = f"{kb:.1f} KB  |  {item.get('tris', 0):,} tris"
        draw.text((x0 + 8, fy + 5), label, fill=(28, 33, 41), font=font_name)
        draw.text((x0 + 8, fy + 24), meta, fill=(104, 114, 128), font=font_meta)

    os.makedirs(os.path.dirname(out_main), exist_ok=True)
    os.makedirs(os.path.dirname(out_copy), exist_ok=True)
    wall.save(out_main, "JPEG", quality=93, optimize=True)
    shutil.copy2(out_main, out_copy)
    print(f"[QA_WALL] Saved main: {out_main}")
    print(f"[QA_WALL] Saved copy: {out_copy}")


def blender_render_all() -> None:
    import bpy
    import numpy as np
    from mathutils import Vector

    glb_files = sorted(
        f for f in os.listdir(MODELS_DIR) if f.lower().endswith(".glb")
    )
    print(f"[QA_WALL] Found {len(glb_files)} .glb models in {MODELS_DIR}")
    if not glb_files:
        raise RuntimeError(f"No .glb files found in {MODELS_DIR}")

    tmp_dir = tempfile.mkdtemp(prefix="seebible_qa_3d_")
    items: list[dict] = []

    def clear_scene() -> None:
        bpy.ops.object.select_all(action="SELECT")
        bpy.ops.object.delete(use_global=False)
        for datablock in (
            bpy.data.meshes,
            bpy.data.materials,
            bpy.data.images,
            bpy.data.cameras,
            bpy.data.lights,
            bpy.data.textures,
        ):
            for item in list(datablock):
                if item.users == 0:
                    datablock.remove(item)

    def setup_world_and_lights(center: Vector, diag: float):
        scene = bpy.context.scene
        if not scene.world:
            scene.world = bpy.data.worlds.new("QAWorld")
        world = scene.world
        world.color = (0.91, 0.92, 0.94)
        world.use_nodes = True
        nt = world.node_tree
        nt.nodes.clear()
        bg = nt.nodes.new("ShaderNodeBackground")
        # 浅灰白柔和博物馆环境光
        bg.inputs["Color"].default_value = (0.91, 0.92, 0.94, 1.0)
        bg.inputs["Strength"].default_value = 0.85
        out = nt.nodes.new("ShaderNodeOutputWorld")
        nt.links.new(bg.outputs["Background"], out.inputs["Surface"])

        # 太阳暖白主光 (从右前上方斜射)
        sun_key_data = bpy.data.lights.new("SunKey", type="SUN")
        sun_key_data.energy = 2.6
        sun_key_data.color = (1.0, 0.96, 0.90)
        sun_key_data.angle = math.radians(4.0)
        sun_key = bpy.data.objects.new("SunKey", sun_key_data)
        scene.collection.objects.link(sun_key)
        key_dir = Vector((0.65, -0.55, 1.15)).normalized()
        sun_key.location = center + key_dir * max(diag * 2.0, 5.0)
        sun_key.rotation_euler = (-key_dir).to_track_quat("-Z", "Y").to_euler()

        # 柔和冷白补光 (从左后方补足暗部纹理)
        sun_fill_data = bpy.data.lights.new("SunFill", type="SUN")
        sun_fill_data.energy = 1.0
        sun_fill_data.color = (0.86, 0.93, 1.0)
        sun_fill_data.angle = math.radians(15.0)
        sun_fill = bpy.data.objects.new("SunFill", sun_fill_data)
        scene.collection.objects.link(sun_fill)
        fill_dir = Vector((-0.85, -0.25, 0.65)).normalized()
        sun_fill.location = center + fill_dir * max(diag * 2.0, 5.0)
        sun_fill.rotation_euler = (-fill_dir).to_track_quat("-Z", "Y").to_euler()

    def compute_world_bbox():
        bpy.context.view_layer.update()
        min_v = np.array([math.inf, math.inf, math.inf], dtype=np.float64)
        max_v = np.array([-math.inf, -math.inf, -math.inf], dtype=np.float64)
        total_tris = 0
        has_mesh = False

        for obj in bpy.context.scene.objects:
            if obj.type != "MESH" or not obj.data:
                continue
            mesh = obj.data
            n_verts = len(mesh.vertices)
            if n_verts == 0:
                continue
            has_mesh = True
            total_tris += sum(max(0, len(p.vertices) - 2) for p in mesh.polygons)

            coords = np.empty(n_verts * 3, dtype=np.float64)
            mesh.vertices.foreach_get("co", coords)
            coords = coords.reshape((n_verts, 3))
            mat = np.array(obj.matrix_world, dtype=np.float64)
            world_coords = coords @ mat[:3, :3].T + mat[:3, 3]
            min_v = np.minimum(min_v, world_coords.min(axis=0))
            max_v = np.maximum(max_v, world_coords.max(axis=0))

        if not has_mesh:
            return Vector((0.0, 0.0, 0.0)), 1.0, 0

        bmin = Vector(min_v.tolist())
        bmax = Vector(max_v.tolist())
        center = (bmin + bmax) * 0.5
        diag = (bmax - bmin).length
        if diag < 1e-4:
            diag = 1.0
        return center, diag, total_tris

    def setup_camera(center: Vector, diag: float):
        scene = bpy.context.scene
        cam_data = bpy.data.cameras.new("QACam")
        cam_data.lens = 42.0
        cam_data.sensor_width = 36.0
        cam_data.clip_start = max(diag * 0.005, 0.01)
        cam_data.clip_end = max(diag * 20.0, 500.0)
        cam = bpy.data.objects.new("QACam", cam_data)
        scene.collection.objects.link(cam)
        scene.camera = cam

        # 3/4 博物馆俯视机位：正面(-Y)偏右(+X)约38°，俯角约30°，距离约1.45 * diag
        az = math.radians(38.0)
        el = math.radians(30.0)
        dir_vec = Vector((
            math.cos(el) * math.sin(az),
            -math.cos(el) * math.cos(az),
            math.sin(el),
        )).normalized()
        dist = 1.45 * diag
        cam.location = center + dir_vec * dist
        look_dir = (center - cam.location).normalized()
        cam.rotation_euler = look_dir.to_track_quat("-Z", "Y").to_euler()

    def configure_engine(mode: str):
        scene = bpy.context.scene
        scene.render.resolution_x = THUMB_SIZE
        scene.render.resolution_y = THUMB_SIZE
        scene.render.resolution_percentage = 100
        scene.render.image_settings.file_format = "PNG"
        scene.render.image_settings.color_mode = "RGBA"
        scene.render.film_transparent = False
        scene.view_settings.view_transform = "Standard"
        scene.view_settings.exposure = 0.0

        if mode == "EEVEE":
            scene.render.engine = "BLENDER_EEVEE"
            if hasattr(scene, "eevee") and hasattr(scene.eevee, "taa_render_samples"):
                scene.eevee.taa_render_samples = 16
        elif mode == "CYCLES":
            scene.render.engine = "CYCLES"
            scene.cycles.device = "CPU"
            scene.cycles.samples = 8
            scene.cycles.use_denoising = True
        else:
            scene.render.engine = "BLENDER_WORKBENCH"
            if hasattr(scene.display, "shading"):
                scene.display.shading.light = "STUDIO"
                scene.display.shading.studio_light = "Default"
                scene.display.shading.color_type = "TEXTURE"
                scene.display.shading.show_shadows = True
                scene.display.shading.shadow_intensity = 0.42
                scene.display.shading.show_cavity = True
                scene.display.shading.cavity_type = "BOTH"
                scene.display.shading.background_type = "WORLD"

    # 使用 Workbench Studio+Texture 模式确保清晰展示几何轮廓与 Base Color（规避全黑 _nrm/_orm 贴图导致的着黑/泛白干扰）
    engine_mode = "BLENDER_WORKBENCH"
    t0 = time.time()
    try:
        for idx, filename in enumerate(glb_files):
            filepath = os.path.join(MODELS_DIR, filename)
            name = os.path.splitext(filename)[0]
            kb = os.path.getsize(filepath) / 1024.0
            thumb_path = os.path.join(tmp_dir, f"{idx:02d}_{name}.png")

            clear_scene()
            bpy.ops.import_scene.gltf(filepath=filepath)
            center, diag, tris = compute_world_bbox()
            setup_world_and_lights(center, diag)
            setup_camera(center, diag)

            rendered = False
            for attempt_mode in (engine_mode, "CYCLES", "EEVEE"):
                try:
                    configure_engine(attempt_mode)
                    bpy.context.scene.render.filepath = thumb_path
                    bpy.ops.render.render(write_still=True)
                    engine_mode = attempt_mode
                    rendered = True
                    break
                except Exception as exc:
                    print(f"[QA_WALL] {filename} engine {attempt_mode} failed: {exc}")

            if not rendered:
                raise RuntimeError(f"All render engines failed on {filename}")

            print(f"[QA_WALL] [{idx + 1:02d}/{len(glb_files)}] {name} ({kb:.1f} KB, diag={diag:.2f}, tris={tris}) via {engine_mode}")
            items.append({
                "name": name,
                "kb": kb,
                "tris": tris,
                "diag": diag,
                "thumb": thumb_path,
            })

        print(f"[QA_WALL] Rendered {len(items)}/{len(glb_files)} thumbnails in {time.time() - t0:.1f}s")

        # 拼图（若 Blender 内置 Python 无 Pillow，则自动调用系统 python3 执行 --assemble）
        try:
            import PIL  # noqa: F401
            assemble_wall(items, OUT_MAIN, OUT_COPY)
        except ImportError:
            import json
            manifest_path = os.path.join(tmp_dir, "items.json")
            with open(manifest_path, "w", encoding="utf-8") as f:
                json.dump(items, f, ensure_ascii=False)
            sys_py = find_system_python()
            subprocess.run(
                [sys_py, os.path.abspath(__file__), "--assemble", manifest_path],
                check=True,
            )
    finally:
        # 清理中间单个临时缩略图与临时目录
        shutil.rmtree(tmp_dir, ignore_errors=True)
        print(f"[QA_WALL] Cleaned temp dir: {tmp_dir}")


def main() -> None:
    if "--assemble" in sys.argv:
        import json
        p = argparse.ArgumentParser()
        p.add_argument("--assemble", required=True)
        args, _ = p.parse_known_args(sys.argv[1:])
        with open(args.assemble, "r", encoding="utf-8") as f:
            items = json.load(f)
        assemble_wall(items, OUT_MAIN, OUT_COPY)
        return

    blender_render_all()


if __name__ == "__main__":
    main()

#!/usr/bin/env python3
"""
Generate 5x5 QA contact sheets for all PNGs in assets-source/sprint-raw/{props,sacred,buildings,persons,fauna,flora,covers}/
and copy sheets to the conversation qa-sheets directory.
"""
import argparse
import glob
import math
import os
import shutil
import numpy as np
from PIL import Image, ImageDraw, ImageFont


def inspect_png(path: str):
    im = Image.open(path).convert("RGB")
    w, h = im.size
    arr = np.array(im, dtype=np.int16)
    corners = np.concatenate([
        arr[:16, :16].reshape(-1, 3),
        arr[:16, -16:].reshape(-1, 3),
        arr[-16:, :16].reshape(-1, 3),
        arr[-16:, -16:].reshape(-1, 3),
    ], axis=0)
    mean_rgb = corners.mean(axis=0)
    std_rgb = float(corners.std(axis=0).max())
    d_white = float(np.linalg.norm(mean_rgb - np.array([255, 255, 255])))
    d_sage = float(np.linalg.norm(mean_rgb - np.array([210, 222, 210])))
    min_d = min(d_white, d_sage)

    border = np.concatenate([
        arr[:4, :, :].reshape(-1, 3),
        arr[-4:, :, :].reshape(-1, 3),
        arr[:, :4, :].reshape(-1, 3),
        arr[:, -4:, :].reshape(-1, 3),
    ], axis=0)
    border_diff = np.linalg.norm(border - mean_rgb, axis=1)
    touch_ratio = float((border_diff > 28).mean())
    bg_ok = (std_rgb <= 12.0 and min_d <= 35.0)
    crop_ok = (touch_ratio <= 0.05)
    return im, w, h, bg_ok, crop_ok, std_rgb, min_d, touch_ratio


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--raw-dir", default="assets-source/sprint-raw")
    ap.add_argument("--out-dir", default="assets-source/sprint-raw/_qa")
    ap.add_argument("--copy-dir", default="/Users/joshua/.gemini/antigravity/brain/8beb025e-b357-49a1-a1ff-aeb140af02be/qa-sheets")
    args = ap.parse_args()

    buckets = ["props", "sacred", "buildings", "persons", "fauna", "flora", "covers"]
    files = []
    for b in buckets:
        d = os.path.join(args.raw_dir, b)
        if os.path.isdir(d):
            for f in sorted(os.listdir(d)):
                if f.endswith(".png"):
                    p = os.path.join(d, f)
                    if os.path.getsize(p) > 20000:
                        files.append((b, f[:-4], p))

    os.makedirs(args.out_dir, exist_ok=True)
    if args.copy_dir:
        os.makedirs(args.copy_dir, exist_ok=True)

    cols, rows = 5, 5
    per_sheet = cols * rows
    cell_w, cell_h = 320, 380
    thumb_box = (300, 310)
    pad = 12
    font = ImageFont.load_default()

    total_sheets = max(1, math.ceil(len(files) / per_sheet))
    sheet_paths = []
    drift_items = []
    crop_items = []

    for s_idx in range(total_sheets):
        chunk = files[s_idx * per_sheet : (s_idx + 1) * per_sheet]
        canvas = Image.new("RGB", (cols * cell_w + pad * 2, rows * cell_h + pad * 2 + 40), (240, 242, 245))
        draw = ImageDraw.Draw(canvas)
        draw.text((pad, 12), f"SeeBible Sprint Raw QA Sheet {s_idx+1}/{total_sheets} ({len(chunk)} items)", fill=(30, 35, 40), font=font)

        for idx, (bucket, name, path) in enumerate(chunk):
            r = idx // cols
            c = idx % cols
            x0 = pad + c * cell_w
            y0 = 40 + pad + r * cell_h
            draw.rectangle([x0 + 4, y0 + 4, x0 + cell_w - 4, y0 + cell_h - 4], fill=(255, 255, 255), outline=(210, 215, 220))

            im, w, h, bg_ok, crop_ok, std_rgb, min_d, touch = inspect_png(path)
            if bucket == "covers":
                cover_ok = (w < h and os.path.getsize(path) > 20000)
                if not cover_ok:
                    drift_items.append(f"{bucket}/{name} (cover size={w}x{h})")
                status = "COVER:OK" if cover_ok else "COVER:ERR"
                status_color = (22, 130, 60) if cover_ok else (195, 50, 40)
                label2 = f"{w}x{h} | {status}"
            else:
                if not bg_ok:
                    drift_items.append(f"{bucket}/{name} (std={std_rgb:.1f}, d={min_d:.1f})")
                if not crop_ok:
                    crop_items.append(f"{bucket}/{name} (touch={touch*100:.1f}%)")
                status = "BG:OK" if bg_ok else "BG:DRIFT"
                status_color = (22, 130, 60) if bg_ok else (195, 50, 40)
                label2 = f"{w}x{h} | {status}" + ("" if crop_ok else " | EDGE!")

            im_copy = im.copy()
            im_copy.thumbnail(thumb_box, Image.Resampling.LANCZOS)
            tw, th = im_copy.size
            tx = x0 + (cell_w - tw) // 2
            ty = y0 + 8 + (thumb_box[1] - th) // 2
            canvas.paste(im_copy, (tx, ty))

            label1 = f"{bucket}/{name}"[:36]
            draw.text((x0 + 10, y0 + 324), label1, fill=(25, 30, 35), font=font)
            draw.text((x0 + 10, y0 + 344), label2, fill=status_color, font=font)

        out_name = f"raw-sheet-{s_idx+1:02d}.jpg"
        out_path = os.path.join(args.out_dir, out_name)
        canvas.save(out_path, "JPEG", quality=88)
        sheet_paths.append(out_path)
        if args.copy_dir:
            shutil.copy2(out_path, os.path.join(args.copy_dir, out_name))

    print(f"Generated {len(sheet_paths)} sheets for {len(files)} PNGs: {sheet_paths}")
    print(f"BG drift ({len(drift_items)}): {drift_items}")
    print(f"Edge touch ({len(crop_items)}): {crop_items}")


if __name__ == "__main__":
    main()

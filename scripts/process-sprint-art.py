#!/usr/bin/env python3
"""
将 assets-source/sprint-raw/ 下的 319 张高清原图（253 张孤立透明立牌 + 66 张封面）批量本机免费加工为 WebP：
- props/*.png (68)     -> public/sprites/props-ext/<id>.webp   (DLC 分层，避免撑爆 8MB Core Pack)
- sacred/*.png (20)    -> public/sprites/sacred/<id>.webp
- buildings/*.png (55) -> public/sprites/buildings/<id>.webp
- persons/*.png (75)   -> public/sprites/persons-hd/<id>.webp
- fauna/*.png (20)     -> public/sprites/fauna/<id>.webp
- flora/*.png (15)     -> public/sprites/flora/<id>.webp
- covers/*.png (66)    -> public/covers/<id>.webp               (600x800 RGB WebP，不抠图)
"""
import concurrent.futures
import importlib.util
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'assets-source/sprint-raw'
VISION_SWIFT = ROOT / 'scripts/vision-cutout.swift'

# 导入 scripts/process-person-sprite.py 的纯熟抠底算法，零重复逻辑
_spec = importlib.util.spec_from_file_location('process_person_sprite', ROOT / 'scripts/process-person-sprite.py')
_pps = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_pps)

SPRITE_BUCKETS = [
    ('props', 'public/sprites/props-ext'),
    ('sacred', 'public/sprites/sacred'),
    ('buildings', 'public/sprites/buildings'),
    ('persons', 'public/sprites/persons-hd'),
    ('fauna', 'public/sprites/fauna'),
    ('flora', 'public/sprites/flora'),
]


def corner_std(rgb: np.ndarray) -> float:
    h, w, _ = rgb.shape
    c = np.vstack([
        rgb[:12, :12].reshape(-1, 3),
        rgb[:12, max(0, w - 12):w].reshape(-1, 3),
        rgb[max(0, h - 12):h, :12].reshape(-1, 3),
        rgb[max(0, h - 12):h, max(0, w - 12):w].reshape(-1, 3),
    ]).astype(np.float32)
    return float(c.std(axis=0).max())


def crop_pad_preserve_aspect(rgba_img: Image.Image, max_edge: int = 768, pad_ratio: float = 0.02) -> tuple[Image.Image, float]:
    arr = np.array(rgba_img)
    alpha = arr[:, :, 3]
    ys, xs = np.where(alpha > 14)
    if len(ys) == 0:
        raise ValueError('抠图后前景为空')
    y0, y1 = int(ys.min()), int(ys.max()) + 1
    x0, x1 = int(xs.min()), int(xs.max()) + 1
    cropped = rgba_img.crop((x0, y0, x1, y1))

    cw, ch = cropped.size
    pad_w = max(2, int(round(cw * pad_ratio)))
    pad_h = max(2, int(round(ch * pad_ratio)))
    pw, ph = cw + pad_w * 2, ch + pad_h * 2
    padded = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    padded.paste(cropped, (pad_w, pad_h), cropped)

    scale = min(1.0, max_edge / max(pw, ph))
    nw = max(4, round((pw * scale) / 4) * 4)
    nh = max(4, round((ph * scale) / 4) * 4)
    out = padded.resize((nw, nh), Image.Resampling.LANCZOS)

    out_arr = np.array(out)
    trans_ratio = float((out_arr[:, :, 3] <= 14).mean())
    return out, trans_ratio


def process_sprite(task: tuple[str, str, str]) -> dict:
    bucket, fname, out_rel_dir = task
    in_path = RAW_DIR / bucket / fname
    out_path = ROOT / out_rel_dir / (Path(fname).stem + '.webp')
    out_path.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(in_path).convert('RGBA')
    arr = np.array(im)
    rgb = arr[:, :, :3]
    cstd = corner_std(rgb)
    method_used = 'chroma-flood'

    if np.min(arr[:, :, 3]) <= 240:
        method_used = 'pre-alpha'
    elif cstd <= 18.0:
        bg = _pps.estimate_bg_color(rgb)
        bg_mask = _pps.build_bg_mask(rgb, bg, tol=32.0)
        arr = _pps.decontaminate_edges(arr, bg, bg_mask)
        im = Image.fromarray(arr, mode='RGBA')
    else:
        method_used = 'apple-vision'
        with tempfile.TemporaryDirectory() as td:
            tmp_png = Path(td) / 'vision.png'
            subprocess.run(['swift', str(VISION_SWIFT), str(in_path), str(tmp_png)], check=True, capture_output=True)
            im = Image.open(tmp_png).convert('RGBA')
            varr = np.array(im)
            varr[:, :, 3] = np.where(varr[:, :, 3] < 18, 0, varr[:, :, 3])
            im = Image.fromarray(varr, mode='RGBA')

    final_img, trans_ratio = crop_pad_preserve_aspect(im, max_edge=768, pad_ratio=0.02)
    final_img.save(out_path, 'WEBP', quality=84, method=6)
    warn = None
    if trans_ratio < 0.05 or trans_ratio > 0.94:
        warn = f'transparent_ratio={trans_ratio:.3f}'
    return {
        'ok': True,
        'kind': bucket,
        'id': Path(fname).stem,
        'method': method_used,
        'size': list(final_img.size),
        'bytes': out_path.stat().st_size,
        'transRatio': round(trans_ratio, 3),
        'warn': warn,
    }


def process_cover(fname: str) -> dict:
    in_path = RAW_DIR / 'covers' / fname
    out_path = ROOT / 'public/covers' / (Path(fname).stem + '.webp')
    out_path.parent.mkdir(parents=True, exist_ok=True)
    im = Image.open(in_path).convert('RGB')
    resized = im.resize((600, 800), Image.Resampling.LANCZOS)
    resized.save(out_path, 'WEBP', quality=84, method=6)
    return {
        'ok': True,
        'kind': 'covers',
        'id': Path(fname).stem,
        'method': 'cover-600x800',
        'size': [600, 800],
        'bytes': out_path.stat().st_size,
        'warn': None,
    }


def main():
    sprite_tasks = []
    for bucket, out_rel_dir in SPRITE_BUCKETS:
        bdir = RAW_DIR / bucket
        if not bdir.is_dir():
            continue
        for f in sorted(bdir.iterdir()):
            if f.suffix.lower() == '.png' and f.stat().st_size > 20480:
                sprite_tasks.append((bucket, f.name, out_rel_dir))

    cover_dir = RAW_DIR / 'covers'
    cover_files = [
        f.name for f in sorted(cover_dir.iterdir())
        if f.suffix.lower() == '.png' and f.stat().st_size > 20480
    ] if cover_dir.is_dir() else []

    print(f'开始批量加工：孤立立牌 {len(sprite_tasks)} 张 + 满版封面 {len(cover_files)} 张 (max_workers=4)...')
    results = []
    warns = []
    errors = []

    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as ex:
        futs = [ex.submit(process_sprite, t) for t in sprite_tasks] + [ex.submit(process_cover, c) for c in cover_files]
        for fut in concurrent.futures.as_completed(futs):
            try:
                r = fut.result()
                results.append(r)
                if r.get('warn'):
                    warns.append(f"{r['kind']}/{r['id']}: {r['warn']}")
            except Exception as exc:
                errors.append(str(exc))

    qa_out = RAW_DIR / '_qa/webp-processing-report.json'
    qa_out.parent.mkdir(parents=True, exist_ok=True)
    total_mb = sum(r['bytes'] for r in results) / 1048576
    report = {
        'processed': len(results),
        'errors': errors,
        'warns': warns,
        'totalWebpMB': round(total_mb, 2),
        'visionFallbacks': [f"{r['kind']}/{r['id']}" for r in results if r['method'] == 'apple-vision'],
    }
    qa_out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'加工完成：{len(results)}/319 成功，错误 {len(errors)}，透明告警 {len(warns)}，WebP 总计 {total_mb:.2f} MB')
    if report['visionFallbacks']:
        print('Vision 兜底项:', report['visionFallbacks'])
    if warns:
        print('透明比例告警:', warns[:15])
    if errors:
        print('错误详情:', errors[:10], file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()

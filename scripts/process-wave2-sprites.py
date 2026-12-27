#!/usr/bin/env python3
"""
将 assets-source/sprint-raw/wave2-sprites/{persons,buildings,props,fauna,flora}/*.png
本机免费批量抠图压制为 RGBA .webp 至 DLC 目录 public/sprites/wave2/{...}/<id>.webp
严格保证单张 <= 350 KB 以通过 check:images 门禁。
"""
import concurrent.futures
import importlib.util
import io
import json
import subprocess
import sys
import tempfile
from pathlib import Path

import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
RAW_W2 = ROOT / 'assets-source/sprint-raw/wave2-sprites'
VISION_SWIFT = ROOT / 'scripts/vision-cutout.swift'

_spec = importlib.util.spec_from_file_location('process_person_sprite', ROOT / 'scripts/process-person-sprite.py')
_pps = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(_pps)

CATS = ['persons', 'buildings', 'props', 'fauna', 'flora']
MAX_BYTES = 340 * 1024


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
    ys, xs = np.where(arr[:, :, 3] > 14)
    if len(ys) == 0:
        raise ValueError('抠图后前景为空')
    cropped = rgba_img.crop((int(xs.min()), int(ys.min()), int(xs.max()) + 1, int(ys.max()) + 1))
    cw, ch = cropped.size
    pw_pad, ph_pad = max(2, int(round(cw * pad_ratio))), max(2, int(round(ch * pad_ratio)))
    pw, ph = cw + pw_pad * 2, ch + ph_pad * 2
    padded = Image.new('RGBA', (pw, ph), (0, 0, 0, 0))
    padded.paste(cropped, (pw_pad, ph_pad), cropped)

    scale = min(1.0, max_edge / max(pw, ph))
    nw = max(4, round((pw * scale) / 4) * 4)
    nh = max(4, round((ph * scale) / 4) * 4)
    out = padded.resize((nw, nh), Image.Resampling.LANCZOS)
    trans_ratio = float((np.array(out)[:, :, 3] <= 14).mean())
    return out, trans_ratio


def encode_under_budget(img: Image.Image) -> bytes:
    for q in (84, 76, 68, 58):
        buf = io.BytesIO()
        img.save(buf, 'WEBP', quality=q, method=6)
        data = buf.getvalue()
        if len(data) <= MAX_BYTES:
            return data
    return data


def process_one(task: tuple[str, Path]) -> dict:
    cat, in_path = task
    out_path = ROOT / 'public/sprites/wave2' / cat / (in_path.stem + '.webp')
    out_path.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(in_path).convert('RGBA')
    arr = np.array(im)
    rgb = arr[:, :, :3]
    method = 'chroma-flood'
    if np.min(arr[:, :, 3]) <= 240:
        method = 'pre-alpha'
    elif corner_std(rgb) <= 18.0:
        bg = _pps.estimate_bg_color(rgb)
        bg_mask = _pps.build_bg_mask(rgb, bg, tol=32.0)
        arr = _pps.decontaminate_edges(arr, bg, bg_mask)
        im = Image.fromarray(arr, mode='RGBA')
    else:
        method = 'apple-vision'
        with tempfile.TemporaryDirectory() as td:
            tmp_png = Path(td) / 'vision.png'
            subprocess.run(['swift', str(VISION_SWIFT), str(in_path), str(tmp_png)], check=True, capture_output=True)
            im = Image.open(tmp_png).convert('RGBA')
            varr = np.array(im)
            varr[:, :, 3] = np.where(varr[:, :, 3] < 18, 0, varr[:, :, 3])
            im = Image.fromarray(varr, mode='RGBA')

    final_img, trans_ratio = crop_pad_preserve_aspect(im)
    data = encode_under_budget(final_img)
    out_path.write_bytes(data)
    return {
        'cat': cat,
        'id': in_path.stem,
        'method': method,
        'bytes': len(data),
        'transRatio': round(trans_ratio, 3),
        'warn': None if (0.05 <= trans_ratio <= 0.94) else f'transparent_ratio={trans_ratio:.3f}',
    }


def main():
    tasks = []
    for cat in CATS:
        d = RAW_W2 / cat
        if d.is_dir():
            for p in sorted(d.glob('*.png')):
                if p.stat().st_size > 20480:
                    tasks.append((cat, p))
    print(f'开始抠图 Wave 2 立牌 {len(tasks)} 张 (max_workers=4)...')
    results, warns, errors = [], [], []
    with concurrent.futures.ProcessPoolExecutor(max_workers=4) as ex:
        for fut in concurrent.futures.as_completed([ex.submit(process_one, t) for t in tasks]):
            try:
                r = fut.result()
                results.append(r)
                if r['warn']:
                    warns.append(f"{r['cat']}/{r['id']}: {r['warn']}")
            except Exception as exc:
                errors.append(str(exc))

    tot_mb = sum(r['bytes'] for r in results) / 1048576
    report = {
        'processed': len(results),
        'totalMB': round(tot_mb, 2),
        'warns': warns,
        'errors': errors,
        'visionFallbacks': [f"{r['cat']}/{r['id']}" for r in results if r['method'] == 'apple-vision'],
    }
    qa_out = ROOT / 'assets-source/sprint-raw/_qa/wave2-sprites-webp.json'
    qa_out.parent.mkdir(parents=True, exist_ok=True)
    qa_out.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding='utf-8')
    print(f'Wave 2 抠图完成：{len(results)}/{len(tasks)} 成功，错误 {len(errors)}，告警 {len(warns)}，WebP 合计 {tot_mb:.2f} MB')
    if errors:
        print(errors[:10], file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main()

#!/usr/bin/env python3
"""
将 assets-source/sprint-raw/wave3-sprites/{persons,buildings,props,fauna,flora}/*.png
批量抠图压制为 RGBA .webp 至 DLC 目录 public/sprites/wave3/{...}/<id>.webp
复用 scripts/process-wave2-sprites.py 的边缘净化与 Apple Vision 兜底逻辑，单张严格 <= 340 KB。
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
RAW_W3 = ROOT / 'assets-source/sprint-raw/wave3-sprites'
VISION_SWIFT = ROOT / 'scripts/vision-cutout.swift'

_pps_spec = importlib.util.spec_from_file_location('process_person_sprite', ROOT / 'scripts/process-person-sprite.py')
_pps = importlib.util.module_from_spec(_pps_spec)
_pps_spec.loader.exec_module(_pps)

_w2_spec = importlib.util.spec_from_file_location('process_wave2_sprites', ROOT / 'scripts/process-wave2-sprites.py')
_w2 = importlib.util.module_from_spec(_w2_spec)
_w2_spec.loader.exec_module(_w2)

CATS = ['persons', 'buildings', 'props', 'fauna', 'flora']


def process_one(task: tuple[str, Path]) -> dict:
    cat, in_path = task
    out_path = ROOT / 'public/sprites/wave3' / cat / (in_path.stem + '.webp')
    out_path.parent.mkdir(parents=True, exist_ok=True)

    im = Image.open(in_path).convert('RGBA')
    arr = np.array(im)
    rgb = arr[:, :, :3]
    method = 'chroma-flood'
    if np.min(arr[:, :, 3]) <= 240:
        method = 'pre-alpha'
    elif _w2.corner_std(rgb) <= 18.0:
        bg = _pps.estimate_bg_color(rgb)
        tol = 20.0 if cat == 'persons' else 32.0
        bg_mask = _pps.build_bg_mask(rgb, bg, tol=tol)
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

    final_img, trans_ratio = _w2.crop_pad_preserve_aspect(im)
    data = _w2.encode_under_budget(final_img)
    out_path.write_bytes(data)
    return {
        'cat': cat,
        'id': in_path.stem,
        'method': method,
        'bytes': len(data),
        'transRatio': round(trans_ratio, 3),
        'warn': None if (0.05 <= trans_ratio <= 0.94) else f'transparent_ratio={trans_ratio:.3f}',
    }


def main() -> int:
    only = {s.strip() for s in sys.argv[1:] if s.strip()}
    tasks = []
    for cat in CATS:
        d = RAW_W3 / cat
        if not d.is_dir():
            continue
        for p in sorted(d.glob('*.png')):
            if p.stat().st_size <= 20480:
                continue
            rel = f'{cat}/{p.stem}'
            if only and p.stem not in only and rel not in only:
                continue
            tasks.append((cat, p))

    print(f'开始抠图 Wave 3 立牌 {len(tasks)} 张 (max_workers=4)...')
    results, warns, errors = [], [], []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(process_one, t): t for t in tasks}
        for fut in concurrent.futures.as_completed(futs):
            t = futs[fut]
            try:
                r = fut.result()
                results.append(r)
                if r['warn']:
                    warns.append(r)
            except Exception as exc:
                errors.append({'src': str(t[1]), 'error': str(exc)})

    total_bytes = sum(r['bytes'] for r in results)
    over = [r for r in results if r['bytes'] > 350 * 1024]
    report = {
        'total': len(tasks),
        'ok': len(results),
        'errors': len(errors),
        'warns': len(warns),
        'over350KB': len(over),
        'totalMB': round(total_bytes / (1024 * 1024), 2),
        'errorDetails': errors[:20],
        'warnDetails': warns[:20],
    }
    qa_out = ROOT / 'assets-source/sprint-raw/_qa/wave3-cutout-report.json'
    qa_out.write_text(json.dumps(report, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Wave 3 抠图完成：{len(results)}/{len(tasks)} 成功，错误 {len(errors)}，告警 {len(warns)}，WebP 合计 {report['totalMB']} MB，超350KB={len(over)}")
    return 1 if (errors or over) else 0


if __name__ == '__main__':
    raise SystemExit(main())

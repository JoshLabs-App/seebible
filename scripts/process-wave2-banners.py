#!/usr/bin/env python3
"""
将 Wave 2 横幅与故事卡原图批量压制为高质量 WebP 并写入 public/banners/：
- eras-2k/*.png (12 张) -> public/banners/eras/<stem>.webp (1280x720)
- book-scenes-2k/*.png (66 张) -> public/banners/books/<stem>.webp (1280x720)
- landmarks-16x9/*.png (137 张) -> public/banners/landmarks/<stem>.webp (1280x720)
- stories-3x4/{miracles,parables}/*.png (120 张) -> public/banners/stories/{miracles,parables}/<stem>.webp (768x1024)
单张严格 <= 340 KB（质量阶梯 82 -> 74 -> 66 -> 58）。
"""
import concurrent.futures
import io
import json
import sys
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
RAW_DIR = ROOT / 'assets-source/sprint-raw'
OUT_DIR = ROOT / 'public/banners'
MAX_BYTES = 340 * 1024
QUALITY_STEPS = (82, 74, 66, 58)

SPECS = [
    ('eras', RAW_DIR / 'eras-2k', OUT_DIR / 'eras', (1280, 720)),
    ('books', RAW_DIR / 'book-scenes-2k', OUT_DIR / 'books', (1280, 720)),
    ('landmarks', RAW_DIR / 'landmarks-16x9', OUT_DIR / 'landmarks', (1280, 720)),
    ('stories/miracles', RAW_DIR / 'stories-3x4/miracles', OUT_DIR / 'stories/miracles', (768, 1024)),
    ('stories/parables', RAW_DIR / 'stories-3x4/parables', OUT_DIR / 'stories/parables', (768, 1024)),
]


def encode_under_budget(img: Image.Image) -> tuple[bytes, int]:
    data = b''
    used_q = QUALITY_STEPS[-1]
    for q in QUALITY_STEPS:
        buf = io.BytesIO()
        img.save(buf, 'WEBP', quality=q, method=6)
        data = buf.getvalue()
        used_q = q
        if len(data) <= MAX_BYTES:
            return data, used_q
    return data, used_q


def process_one(task: tuple[str, Path, Path, tuple[int, int]]) -> dict:
    group, src_path, dst_path, target_size = task
    dst_path.parent.mkdir(parents=True, exist_ok=True)
    with Image.open(src_path) as im:
        rgb = im.convert('RGB')
        fitted = ImageOps.fit(rgb, target_size, method=Image.Resampling.LANCZOS)
        data, q = encode_under_budget(fitted)
    if len(data) == 0:
        raise ValueError(f'空输出文件: {dst_path}')
    if len(data) > MAX_BYTES:
        raise ValueError(f'超出体积上限 ({len(data)} B > {MAX_BYTES} B): {dst_path}')
    dst_path.write_bytes(data)
    return {
        'group': group,
        'id': src_path.stem,
        'out': str(dst_path.relative_to(ROOT)),
        'size': list(target_size),
        'quality': q,
        'bytes': len(data),
    }


def main() -> int:
    tasks = []
    counts_by_group = {}
    for group, src_dir, dst_dir, target_size in SPECS:
        files = sorted(
            p for p in src_dir.glob('*.png')
            if p.is_file() and p.stat().st_size > 20480
        ) if src_dir.is_dir() else []
        counts_by_group[group] = len(files)
        for p in files:
            tasks.append((group, p, dst_dir / f'{p.stem}.webp', target_size))

    print(f'开始压制 Wave 2 横幅与故事卡 {len(tasks)} 张 (max_workers=4): {counts_by_group}')
    results = []
    errors = []
    with concurrent.futures.ThreadPoolExecutor(max_workers=4) as pool:
        futs = {pool.submit(process_one, t): t for t in tasks}
        for fut in concurrent.futures.as_completed(futs):
            t = futs[fut]
            try:
                results.append(fut.result())
            except Exception as exc:
                errors.append({'src': str(t[1]), 'error': str(exc)})

    total_bytes = sum(r['bytes'] for r in results)
    max_bytes = max((r['bytes'] for r in results), default=0)
    summary = {
        'total': len(tasks),
        'ok': len(results),
        'errors': len(errors),
        'totalMB': round(total_bytes / (1024 * 1024), 2),
        'maxKB': round(max_bytes / 1024, 1),
        'byGroup': counts_by_group,
        'errorDetails': errors[:20],
    }
    qa_out = RAW_DIR / '_qa/wave2-banners-report.json'
    qa_out.parent.mkdir(parents=True, exist_ok=True)
    qa_out.write_text(json.dumps(summary, ensure_ascii=False, indent=2) + '\n', encoding='utf-8')
    print(f"Wave 2 横幅压制完成：{summary['ok']}/{summary['total']} 成功，错误 {summary['errors']}，总计 {summary['totalMB']} MB，最大单张 {summary['maxKB']} KB")
    if errors or summary['ok'] != summary['total']:
        for err in errors:
            print('ERR:', err, file=sys.stderr)
        return 1
    return 0


if __name__ == '__main__':
    raise SystemExit(main())

#!/usr/bin/env python3
"""资产库抠底洁净度与风格一致性自动审计门禁（D-327 第 10 条）。

读取 public/assetlib/catalog.json 中所有资产的 far 档 96px WebP 本地文件，执行：
1. 透明抠底洁净度检查：四角 2×2 与四边外框像素（alpha >= 245）防未抠底矩形图；
2. 按类别风格色板与亮度一致性检查：仅统计前景像素（alpha >= 32）的 BT.601 亮度与 HSV 饱和度。
"""

import json
import sys
import time
from collections import defaultdict
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CATALOG_PATH = ROOT / 'public' / 'assetlib' / 'catalog.json'

OPAQUE_ALPHA = 245
FG_ALPHA = 32
BORDER_OPAQUE_LIMIT = 0.90
LUMA_MIN = 22.0
LUMA_MAX = 242.0
SAT_MAX = 0.92

# 存量特例白名单（key 为资产 id，value 为原因）；当前 460 项均通过审计，保持为空
BASELINE_ALLOWLIST: dict[str, str] = {}


def audit_image(img_path: Path) -> tuple[bool, float, float, float, int]:
    """返回 (corners_opaque, border_rate, avg_luma, avg_sat, fg_count)。"""
    with Image.open(img_path) as im:
        rgba = im.convert('RGBA')
        w, h = rgba.size
        raw = rgba.tobytes()

    if w < 4 or h < 4:
        return False, 0.0, 0.0, 0.0, 0

    corners_opaque = all(
        raw[(y * w + x) * 4 + 3] >= OPAQUE_ALPHA
        for y in (0, 1, h - 2, h - 1)
        for x in (0, 1, w - 2, w - 1)
    )

    border_total = 0
    border_opaque = 0
    for x in range(w):
        for y in (0, h - 1):
            border_total += 1
            if raw[(y * w + x) * 4 + 3] >= OPAQUE_ALPHA:
                border_opaque += 1
    for y in range(1, h - 1):
        for x in (0, w - 1):
            border_total += 1
            if raw[(y * w + x) * 4 + 3] >= OPAQUE_ALPHA:
                border_opaque += 1
    border_rate = border_opaque / border_total if border_total else 0.0

    luma_sum = 0.0
    sat_sum = 0.0
    fg_count = 0
    for r, g, b, a in zip(raw[0::4], raw[1::4], raw[2::4], raw[3::4]):
        if a < FG_ALPHA:
            continue
        fg_count += 1
        luma_sum += 0.299 * r + 0.587 * g + 0.114 * b
        mx = r if (r >= g and r >= b) else (g if g >= b else b)
        if mx > 0:
            mn = r if (r <= g and r <= b) else (g if g <= b else b)
            sat_sum += (mx - mn) / mx

    if fg_count == 0:
        return corners_opaque, border_rate, 0.0, 0.0, 0
    return corners_opaque, border_rate, luma_sum / fg_count, sat_sum / fg_count, fg_count


def main() -> int:
    t0 = time.perf_counter()
    if not CATALOG_PATH.is_file():
        print(f'[check-asset-style] 失败：缺少目录文件 {CATALOG_PATH}', file=sys.stderr)
        return 1

    catalog = json.loads(CATALOG_PATH.read_text(encoding='utf-8'))
    assets: dict[str, dict] = catalog.get('assets', {})

    stats_by_kind: dict[str, list[tuple[float, float]]] = defaultdict(list)
    violations: list[str] = []
    allowlist_hits = 0

    for aid, entry in assets.items():
        kind = str(entry.get('kind', 'unknown'))
        far_url = entry.get('tiers', {}).get('far', {}).get('url', '')
        if not far_url:
            violations.append(f'{aid} ({kind}): missing-far-url')
            continue

        img_path = ROOT / 'public' / far_url.lstrip('/')
        if not img_path.is_file():
            violations.append(f'{aid} ({kind}): missing-file {img_path}')
            continue

        corners_opaque, border_rate, avg_luma, avg_sat, fg_count = audit_image(img_path)
        if fg_count == 0:
            violations.append(f'{aid} ({kind}): empty-foreground')
            continue

        stats_by_kind[kind].append((avg_luma, avg_sat))

        reasons: list[str] = []
        if corners_opaque and border_rate >= BORDER_OPAQUE_LIMIT:
            reasons.append(f'opaque-box (四角全不透明, 外框不透明率 {border_rate:.2f})')
        if avg_luma < LUMA_MIN:
            reasons.append(f'too-dark (luma={avg_luma:.1f} < {LUMA_MIN:.0f})')
        elif avg_luma > LUMA_MAX:
            reasons.append(f'overexposed (luma={avg_luma:.1f} > {LUMA_MAX:.0f})')
        if avg_sat > SAT_MAX:
            reasons.append(f'oversaturated (sat={avg_sat:.3f} > {SAT_MAX:.2f})')

        if reasons:
            if aid in BASELINE_ALLOWLIST:
                allowlist_hits += 1
            else:
                violations.append(f'{aid} ({kind}): ' + '; '.join(reasons))

    elapsed = time.perf_counter() - t0
    for kind in sorted(stats_by_kind):
        vals = stats_by_kind[kind]
        lumas = [v[0] for v in vals]
        sats = [v[1] for v in vals]
        print(
            f'  {kind:<8s} ({len(vals):>3d} 项): '
            f'luma {min(lumas):5.1f}..{max(lumas):5.1f} (均值 {sum(lumas) / len(lumas):5.1f}) | '
            f'sat {min(sats):.3f}..{max(sats):.3f} (均值 {sum(sats) / len(sats):.3f})'
        )

    if violations:
        print(
            f'[check-asset-style] 失败：发现 {len(violations)} 项违规'
            f'（扫描 {len(assets)} 项，耗时 {elapsed:.2f} 秒，基线白名单 {allowlist_hits} 项）：',
            file=sys.stderr,
        )
        for v in violations:
            print(f'  - {v}', file=sys.stderr)
        return 1

    print(
        f'[check-asset-style] 通过：扫描 {len(assets)} 项，'
        f'耗时 {elapsed:.2f} 秒（基线白名单 {allowlist_hits} 项）'
    )
    return 0


if __name__ == '__main__':
    sys.exit(main())

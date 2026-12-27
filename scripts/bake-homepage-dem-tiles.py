#!/usr/bin/env python3
"""
烘焙首页耶路撒冷视口所需的高程瓦片（13 张）：
- 从 AWS S3 Terrarium 下载源 PNG
- 清零 B 通道（仅 1/256m = 3.9mm 亚米噪点），完整保留 R/G 通道 1 米整数高程精度
- 以无损 WebP (lossless=True, method=6) 写入 public/dem-tiles/{z}/{x}/{y}.webp
"""
from __future__ import annotations

import io
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
OUT_ROOT = ROOT / "public" / "dem-tiles"
S3_BASE = "https://s3.amazonaws.com/elevation-tiles-prod/terrarium"

TILES: list[tuple[int, int, int]] = [
    (5, 19, 13),
    (11, 1224, 832),
    (11, 1224, 833),
    (12, 2448, 1665),
    (12, 2448, 1666),
    (12, 2448, 1667),
    (12, 2449, 1665),
    (12, 2449, 1666),
    (13, 4897, 3332),
    (13, 4897, 3333),
    (13, 4897, 3334),
    (13, 4898, 3332),
    (13, 4898, 3333),
    (13, 4898, 3334),
]


def bake_one(coord: tuple[int, int, int]) -> tuple[str, int, int]:
    z, x, y = coord
    url = f"{S3_BASE}/{z}/{x}/{y}.png"
    req = urllib.request.Request(url, headers={"User-Agent": "seebible-dem-baker/1.0"})
    with urllib.request.urlopen(req, timeout=20) as resp:
        raw = resp.read()
    img = Image.open(io.BytesIO(raw)).convert("RGB")
    r, g, _b = img.split()
    if z <= 5:
        g = g.point(lambda v: v & 0xF0)
    elif z == 11:
        g = g.point(lambda v: v & 0xFC)
    zero_b = Image.new("L", img.size, 0)
    quantized = Image.merge("RGB", (r, g, zero_b))

    out_path = OUT_ROOT / str(z) / str(x) / f"{y}.webp"
    out_path.parent.mkdir(parents=True, exist_ok=True)
    quantized.save(out_path, format="WEBP", lossless=True, method=6)
    return f"{z}/{x}/{y}", len(raw), out_path.stat().st_size


def main() -> None:
    total_src = 0
    total_out = 0
    with ThreadPoolExecutor(max_workers=6) as ex:
        for key, src_bytes, out_bytes in ex.map(bake_one, TILES):
            total_src += src_bytes
            total_out += out_bytes
            print(f"{key:14s}  {src_bytes/1024:6.1f} KB PNG -> {out_bytes/1024:5.1f} KB WebP")
    print(f"TOTAL: {total_src/1024:.1f} KB PNG -> {total_out/1024:.1f} KB WebP")


if __name__ == "__main__":
    main()

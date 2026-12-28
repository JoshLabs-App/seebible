#!/usr/bin/env python3
"""D-370：按视觉标准的石灰岩色生成「凿石」贴图 public/textures/city/jerusalem_dressed_limestone.webp。
底图用 judean_roof_plaster.webp 的明暗纹理，只把整体色相挪到让「令牌 --arch-linen × 贴图均色」落在标准色 (a,b) 上。"""
import json, re, sys
from pathlib import Path
import numpy as np
from PIL import Image
sys.path.insert(0, str(Path(__file__).parent))
from colorlab import to_lab

ROOT = Path(__file__).resolve().parents[2]
spec = json.loads((ROOT / 'src/data/archaeology/visualSpecs/herod_temple.json').read_text())
lim = spec['colors']['limestone']
shift = lim.get('lightingShiftAb', [0, 0])
ta, tb = lim['lab'][1] - shift[0], lim['lab'][2] - shift[1]  # 扣掉地图暖光带来的偏移
css = (ROOT / 'src/styles/tokens.css').read_text()
hexv = re.search(r'--arch-linen:\s*#([0-9a-fA-F]{6})', css).group(1)
linen = np.array([int(hexv[i:i + 2], 16) for i in (0, 2, 4)], float)
src = np.asarray(Image.open(ROOT / 'public/textures/city/judean_roof_plaster.webp').convert('RGB')).astype(float)
gray = src.mean(-1, keepdims=True)
best = None
for wr in np.linspace(0.9, 1.1, 41):
    for wb in np.linspace(0.9, 1.15, 51):
        tint = np.array([wr, 1.0, wb])
        mean = np.clip(gray.mean() * tint, 0, 255)
        lab = to_lab(linen * mean / 255.0)
        err = (lab[1] - ta) ** 2 + (lab[2] - tb) ** 2
        if best is None or err < best[0]:
            best = (err, tint, lab)
_, tint, lab = best
detail = src - src.mean((0, 1))  # 保留原贴图的细微色斑
out = np.clip(gray * tint + detail * 0.35, 0, 255).astype(np.uint8)
dst = ROOT / 'public/textures/city/jerusalem_dressed_limestone.webp'
Image.fromarray(out).save(dst, 'WEBP', quality=80, method=6)
print(f'tint={tint.round(3).tolist()} 预计 albedo Lab=({lab[0]:.1f},{lab[1]:.1f},{lab[2]:.1f}) 目标 a,b=({ta},{tb}) → {dst.name} {dst.stat().st_size // 1024}KB')

#!/usr/bin/env python3
"""第一步「照片转数据」的取色（D-370）：从视觉标准里列的参考照片取石灰岩主色，写回标准文件。
用法：python3 scripts/visual-spec/sample-colors.py src/data/archaeology/visualSpecs/herod_temple.json"""
import json, sys
from pathlib import Path
import numpy as np
sys.path.insert(0, str(Path(__file__).parent))
from colorlab import stone_lab

ROOT = Path(__file__).resolve().parents[2]
spec_path = Path(sys.argv[1])
spec = json.loads(spec_path.read_text())
for key, col in spec.get('colors', {}).items():
    per = []
    for u in col['photos']:
        lab = stone_lab(ROOT / 'public' / u.lstrip('/'))
        if lab is not None:
            per.append(lab)
            print(f'{key} {u}: Lab({lab[0]:.1f},{lab[1]:.1f},{lab[2]:.1f})')
    med = np.median(np.array(per), axis=0)
    col['lab'] = [round(float(x), 1) for x in med]
    col['method'] = f'每张照片 8 色聚类，取石头色簇（L 45–92、|a|<8、1<b<25）按面积加权，{len(per)} 张取中位数'
spec_path.write_text(json.dumps(spec, ensure_ascii=False, indent=2) + '\n')
print('写回', spec_path)

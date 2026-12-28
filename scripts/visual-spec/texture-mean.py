#!/usr/bin/env python3
"""打印贴图均色 JSON [r,g,b]（check-visual-spec.mjs 调用）。"""
import json, sys
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from colorlab import mean_rgb
print(json.dumps([round(float(x), 2) for x in mean_rgb(sys.argv[1])]))

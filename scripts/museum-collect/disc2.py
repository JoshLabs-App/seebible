#!/usr/bin/env python3
"""批量 Commons 搜索（每个查询取前 5，只列授权可收且边长≥700 的）。用法：disc2.py 输出文件 查询…"""
import sys, re, commons
out = open(sys.argv[1], 'w', encoding='utf8')
for q in sys.argv[2:]:
    out.write(f'== {q}\n'); out.flush()
    try:
        for m in commons.search(q, 6):
            if not re.search(r'^(CC0|Public domain|PD|CC BY)', m['license'] or ''): continue
            if max(m['width'] or 0, m['height'] or 0) < 700: continue
            out.write(f"{m['title'][5:90]} | {m['width']}x{m['height']} | {m['license']} | {m['artist'][:20]}\n")
    except Exception as e: out.write(f'ERR {e}\n')
    out.flush()

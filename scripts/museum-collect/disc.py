#!/usr/bin/env python3
"""批量取英文维基百科条目里的图（不走 Commons 搜索，搜索常忙）。用法：disc.py 输出文件 条目1 条目2 …
每条目列出授权可收、边长≥700 的图：文件名 | 尺寸 | 授权 | 作者。"""
import sys, re, commons
out = open(sys.argv[1], 'w', encoding='utf8')
for q in sys.argv[2:]:
    out.write(f'== {q}\n'); out.flush()
    try:
        ex, t, imgs = commons.article(q, 60)
        out.write(f'   [{t}] {ex[:160].replace(chr(10)," ")}\n')
        n = 0
        for m in commons.info(imgs[:30]):
            if n >= 8: break
            if not re.search(r'^(CC0|Public domain|PD|CC BY)', m['license'] or ''): continue
            if max(m['width'] or 0, m['height'] or 0) < 700: continue
            n += 1
            out.write(f"{m['title'][5:88]} | {m['width']}x{m['height']} | {m['license']} | {m['artist'][:22]}\n")
    except Exception as e: out.write(f'ERR {e}\n')
    out.flush()

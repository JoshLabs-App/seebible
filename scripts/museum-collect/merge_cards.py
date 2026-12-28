#!/usr/bin/env python3
"""把新一批卡片并进某馆的 data/<hall>.json（同 id 覆盖；可同时补馆级字段）。
用法：merge_cards.py <hall> <批次文件.json>   批次文件 = {"hall_patch": {"eras": {...}}, "cards": [...]}"""
import sys, json, os
hall, f = sys.argv[1], sys.argv[2]
p = os.path.join(os.path.dirname(__file__), 'data', f'{hall}.json')
D = json.load(open(p, encoding='utf8')); B = json.load(open(f, encoding='utf8'))
for k, v in (B.get('hall_patch') or {}).items():
    if isinstance(v, dict) and isinstance(D['hall'].get(k), dict): D['hall'][k].update(v)
    else: D['hall'][k] = v
ids = {c['id']: i for i, c in enumerate(D['cards'])}
for c in B['cards']:
    if c['id'] in ids: D['cards'][ids[c['id']]] = c
    else: D['cards'].append(c)
json.dump(D, open(p, 'w', encoding='utf8'), ensure_ascii=False, indent=1)
print(hall, '共', len(D['cards']), '张')

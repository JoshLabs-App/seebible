#!/usr/bin/env python3
"""核对各件 refUrls 是否真能打开（来源链接核对）。用法：check_urls.py <hall id>；失败的会列出，改数据文件后重跑。"""
import sys, json, os, urllib.request, time
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
D = json.load(open(f'{ROOT}/scripts/museum-collect/data/{sys.argv[1]}.json', encoding='utf8'))
seen = {}
bad = 0
for c in D['cards']:
    for u in c['refUrls']:
        if u not in seen:
            try:
                r = urllib.request.urlopen(urllib.request.Request(u, headers={'User-Agent': 'Mozilla/5.0 SeeBibleMuseumCollector/1.0'}), timeout=25)
                seen[u] = r.status
            except Exception as e:
                seen[u] = str(e)[:60]
            time.sleep(0.4)
        if seen[u] != 200: bad += 1; print('失败', c['id'], u, seen[u])
if '--prune' in sys.argv:
    for c in D['cards']: c['refUrls'] = [u for u in c['refUrls'] if seen.get(u) == 200]
    json.dump(D, open(f'{ROOT}/scripts/museum-collect/data/{sys.argv[1]}.json', 'w', encoding='utf8'), ensure_ascii=False, indent=1)
    print('已删去打不开的链接')
print('核对', len(seen), '个链接，失败引用', bad)

#!/usr/bin/env python3
"""取大都会馆方网页上的记录（说明 + Geography/Culture/Medium 等栏），存 ~/Desktop/APP/TEMP/museum-collect/work/met-pages.json，供 recordcheck.py 比对。
原因：大都会接口对新入藏的件常缺产地/文化栏（例：鱼形香料盒 2025.104 接口为空，网页写「Austrian, Vienna」），脚本直连网页会被限流 429，所以用 Orca 浏览器取。
用法：fetch_met_pages.py <对象号 …>（缺省：取 data/*.json 里所有 MET 来源且尚未缓存的对象）；需要 /tmp/mp 里放一个 orca 浏览器页面 id（orca tab create 得到）。"""
import subprocess, json, sys, time, os, glob, re
HERE = os.path.dirname(os.path.abspath(__file__))
CACHE = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/met-pages.json')
out = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
ids = sys.argv[1:]
if not ids:
    for f in glob.glob(f'{HERE}/data/*_*.json'):
        for c in json.load(open(f, encoding='utf8'))['cards']:
            for p in c['photos']:
                if p['file'].startswith('MET:'): ids.append(p['file'].split(':')[1])
    ids = [i for i in dict.fromkeys(ids) if i not in out]
P = open('/tmp/mp').read().strip()
def run(*a): return subprocess.run(['orca', *a, '--json'], capture_output=True, text=True).stdout
for oid in ids:
    run('goto', '--page', P, '--url', f'https://www.metmuseum.org/art/collection/search/{oid}')
    time.sleep(5)
    r = run('eval', '--page', P, '--expression', "(()=>{const t=document.body.innerText;const j=t.indexOf('More Artwork');return t.slice(0,j>0?j:6000)})()")
    try: txt = json.loads(r)['result']['result']
    except Exception: txt = ''
    if len(txt) > 400 and 'Object Number' in txt:
        out[oid] = txt; json.dump(out, open(CACHE, 'w'), ensure_ascii=False); print(oid, len(txt))
    else: print(oid, '取失败（可能被限流），稍后重试')

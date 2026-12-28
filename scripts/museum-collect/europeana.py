#!/usr/bin/env python3
"""Europeana 检索与记录元数据（博物馆收集用，与 commons.py 同一套返回结构，build_hall 可同等对待）。
用法：
  europeana.py search "查询词" [条数] [nc]   → 列出候选（默认只列授权可收的：公有领域/CC0/CC BY/CC BY-SA；加 nc 再列 BY-NC / BY-NC-SA）
  europeana.py info /22/_101193             → 完整元数据 JSON
授权口径（JOSHUA 2026-12-22）：收 公有领域、CC0、CC BY、CC BY-SA、CC BY-NC、CC BY-NC-SA（项目非商用，NC 件如实标明）；
不收 禁止衍生（ND）、授权不明、保留所有权利。用 Europeana 公共演示钥匙 api2demo（不含任何个人信息）。"""
import sys, json, time, re, os, urllib.parse, urllib.request
UA = 'SeeBibleMuseumCollector/1.0 (non-commercial educational Bible museum)'
KEY = os.environ.get('EUROPEANA_KEY', 'api2demo')
_last = 0.0
RIGHTS = [  # (url 片段, 授权名, 可收)
    ('publicdomain/mark', 'Public domain (PDM 1.0)', True), ('publicdomain/zero', 'CC0 1.0', True),
    ('licenses/by-nc-nd', None, False), ('licenses/by-nd', None, False),
    ('licenses/by-nc-sa', 'CC BY-NC-SA', True), ('licenses/by-nc/', 'CC BY-NC', True),
    ('licenses/by-sa', 'CC BY-SA', True), ('licenses/by/', 'CC BY', True),
]

def get(url):
    global _last
    w = 1.2 - (time.time() - _last)
    if w > 0: time.sleep(w)
    for a in range(5):
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=40) as r:
                _last = time.time(); return json.load(r)
        except Exception:
            _last = time.time(); time.sleep(5 * (a + 1))
    raise RuntimeError('europeana failed ' + url)

def lic_of(url):
    url = (url or '')
    for frag, name, ok in RIGHTS:
        if frag in url:
            ver = re.search(r'/([0-9.]+)/?$', url)
            return ((name + (' ' + ver.group(1) if ver and 'CC' in (name or '') and name[-1] != ' ' and not name.startswith('CC0') else '')) if name else None), ok
    return None, False

def first(x):
    if isinstance(x, dict):
        for v in x.values(): return first(v)
    if isinstance(x, list): return first(x[0]) if x else ''
    return x or ''

def info(rid):
    d = get(f'https://api.europeana.eu/record/v2{rid}.json?wskey={KEY}')
    o = d['object']; ag = o['aggregations'][0]
    rights = ag.get('edmRights', {}); rurl = first(rights).replace('http://', 'https://')
    lic, ok = lic_of(rurl)
    shown = ag.get('edmIsShownBy') or ''
    wr = {w.get('about'): w for w in ag.get('webResources', [])}
    w = wr.get(shown, {})
    px = o['proxies'][0]
    creator = first(px.get('dcCreator')) or first(px.get('dcContributor'))
    title = first(px.get('dcTitle')) or first(px.get('dcDescription'))
    prov = first(ag.get('edmDataProvider')) or first(ag.get('edmProvider'))
    return {'title': 'EU:' + rid, 'rid': rid, 'name': title, 'width': int(w.get('ebucoreWidth') or 0) or None, 'height': int(w.get('ebucoreHeight') or 0) or None,
            'url': shown, 'descurl': ag.get('edmIsShownAt') or f'https://www.europeana.eu/item{rid}',
            'license': lic or ('不收：' + rurl), 'licenseOk': ok, 'licenseUrl': rurl, 'artist': creator, 'credit': f'{prov}（经 Europeana）',
            'desc': title, 'restrictions': '', 'provider': prov, 'europeanaUrl': f'https://www.europeana.eu/item{rid}'}

def search(q, n=10, nc=False):
    qs = urllib.parse.urlencode({'wskey': KEY, 'query': q, 'rows': n, 'media': 'true', 'thumbnail': 'true', 'profile': 'standard', 'qf': 'TYPE:IMAGE'})
    d = get(f'https://api.europeana.eu/record/v2/search.json?{qs}')
    out = []
    for it in d.get('items', []):
        lic, ok = lic_of(first(it.get('rights')))
        if not ok: continue
        if lic and 'NC' in lic and not nc: continue
        out.append((it['id'], lic, (first(it.get('title')) or '')[:70], first(it.get('dataProvider'))[:34], first(it.get('dcCreator'))[:30]))
    return d.get('totalResults'), out

if __name__ == '__main__':
    if sys.argv[1] == 'search':
        tot, out = search(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 10, 'nc' in sys.argv[4:])
        print('共', tot)
        for r in out: print(' | '.join(map(str, r)))
    else:
        print(json.dumps(info(sys.argv[2]), ensure_ascii=False, indent=1))

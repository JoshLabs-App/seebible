#!/usr/bin/env python3
"""大英博物馆藏品（经 Orca 内置浏览器读取；网站对脚本直连返回 403，不绕过——由 JOSHUA 授权用浏览器取）。
授权依据：大英博物馆每张图的「Use this image」页逐张写明是否可按 CC BY-NC-SA 4.0 非商用共享；只收页面明确写了的。
用法：
  bm.py search "关键词" [条数]      → 列出 对象编号 | 标题
  bm.py obj W_1880-0617-1941         → 取回并缓存元数据（含逐张图的授权句），打印摘要
限速：每次页面操作间隔 ≥4 秒。页面 id 存 ~/Desktop/APP/TEMP/museum-collect/work/bm-page.txt（没有就新开一个标签）。"""
import sys, os, json, time, subprocess, re
O = os.environ.get('ORCA_CLI_COMMAND', 'orca')
W = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/')
CACHE = W + 'bm-cache.json'
_last = [0.0]

def sh(*a):
    r = subprocess.run([O, *a], capture_output=True, text=True)
    try: return json.loads(r.stdout)
    except Exception: return {'ok': False, 'raw': r.stdout[:300] + r.stderr[:300]}

def page():
    f = W + 'bm-page.txt'
    if os.path.exists(f):
        p = open(f).read().strip()
        if sh('tab', 'list', '--json').get('ok') and p in json.dumps(sh('tab', 'list', '--json')): return p
    p = sh('tab', 'create', '--url', 'https://www.britishmuseum.org/', '--json')['result']['browserPageId']
    open(f, 'w').write(p); time.sleep(6); reject_cookies(p); return p

def reject_cookies(p):
    sh('eval', '--page', p, '--expression', "[...document.querySelectorAll('button,a')].filter(e=>/^Reject all/i.test(e.innerText.trim())).slice(0,1).forEach(e=>e.click());'ok'", '--json')

def go(p, url):
    w = 4.5 - (time.time() - _last[0])
    if w > 0: time.sleep(w)
    r = sh('goto', '--page', p, '--url', url, '--json'); _last[0] = time.time()
    time.sleep(3.5)
    return r

def ev(p, js):
    r = sh('eval', '--page', p, '--expression', js, '--json')
    try: return json.loads(r['result']['result'])
    except Exception: return None

SEARCH_JS = r"""JSON.stringify([...document.querySelectorAll("a[href*='/collection/object/']")].slice(0,__N__).map(a=>{const c=a.closest('li')||a.parentElement;return [a.href.split('/object/')[1],(c?c.innerText:a.innerText).replace(/\s+/g,' ').slice(0,170)]}))"""

def search(q, n=12):
    p = page()
    go(p, 'https://www.britishmuseum.org/collection/search?' + '&'.join('keyword=' + w for w in q.split()))
    for _ in range(8):
        r = ev(p, SEARCH_JS.replace('__N__', str(n)))
        if r: return r
        time.sleep(3)
    return []

FIELDS = "JSON.stringify({title:(document.querySelector('h1')||{}).innerText, dl:[...document.querySelectorAll('dt')].map(t=>[t.innerText.trim(),(t.nextElementSibling||{}).innerText?.trim().replace(/\\s+/g,' ').slice(0,500)]), imgs:[...new Set([...document.querySelectorAll('img')].map(i=>i.currentSrc||i.src).filter(s=>/media\\.britishmuseum\\.org.*mid_/.test(s)))]})"

def obj(oid, check_images=3):
    cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    if oid in cache and all(i.get('seen') for i in cache[oid]['images']): return cache[oid]
    p = page()
    go(p, 'https://www.britishmuseum.org/collection/object/' + oid)
    d = ev(p, FIELDS) or {}
    # 只取本对象自己的图：对象页上方大图区，按出现顺序取前几张
    imgs = d.get('imgs', [])[:check_images]
    out = {'id': oid, 'url': 'https://www.britishmuseum.org/collection/object/' + oid, 'title': d.get('title'), 'fields': dict((k, v) for k, v in d.get('dl', []) if k), 'images': []}
    for u in imgs:
        m = re.search(r'mid_(\d{8})_(\d{3})\.jpg', u)
        asset = str(int(m.group(1))) + m.group(2)
        go(p, 'https://www.britishmuseum.org/collection/image/' + asset)
        t = ''
        for _ in range(8):  # 该页异步加载，等到出现「Using this image」再判
            time.sleep(4)
            t = ev(p, "JSON.stringify((document.querySelector('main')||document.body).innerText.slice(0,2500))") or ''
            if 'Using this image' in t: break
        ok = 'can be shared under a Creative Commons Attribution-NonCommercial-ShareAlike 4.0' in t
        credit = (re.search(r'(© The Trustees of the British Museum)', t) or [None, ''])[1]
        out['images'].append({'seen': 'Using this image' if 'Using this image' in t else '', 'asset': asset, 'url': u, 'page': 'https://www.britishmuseum.org/collection/image/' + asset, 'ccByNcSa40': ok, 'credit': credit, 'desc': (re.search(r'Description\s+(.*?)\s+©', t, re.S) or [None, ''])[1][:300]})
    if all('Using this image' in (i.get('seen') or 'Using this image') for i in out['images']): pass
    cache[oid] = out; json.dump(cache, open(CACHE, 'w'), ensure_ascii=False, indent=1)
    return out

if __name__ == '__main__':
    if sys.argv[1] == 'search':
        for i, t in search(sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 12): print(i, '|', t)
    else:
        o = obj(sys.argv[2]); print(json.dumps({'title': o['title'], 'fields': {k: v[:120] for k, v in o['fields'].items() if k in ('Museum number', 'Title', 'Description', 'Production date', 'Findspot', 'Cultures/periods', 'Dimensions')}, 'images': o['images']}, ensure_ascii=False, indent=1))

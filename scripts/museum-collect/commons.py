#!/usr/bin/env python3
"""Wikimedia Commons 检索与元数据取回（博物馆收集用）。
用法：
  commons.py search "查询词" [条数]   → 列出候选：标题、尺寸、授权、作者
  commons.py info "File:xxx.jpg" ...   → 取回完整元数据 JSON（授权、作者、来源、描述）
Commons 限流：请求间隔 ≥2.5 秒，必须带 User-Agent。联系方式如需要，经环境变量 COMMONS_CONTACT 提供，不写进脚本。"""
import sys, json, time, re, os, urllib.parse, urllib.request, html

API = 'https://commons.wikimedia.org/w/api.php'
UA = 'SeeBibleMuseumCollector/1.0 (non-commercial educational Bible museum)' + (' ' + os.environ['COMMONS_CONTACT'] if os.environ.get('COMMONS_CONTACT') else '')
_last = 0.0

def call(params, api=None):
    global _last
    wait = 2.6 - (time.time() - _last)
    if wait > 0: time.sleep(wait)
    params = dict(params, format='json', formatversion='2')
    url = (api or API) + '?' + urllib.parse.urlencode(params)
    for attempt in range(5):
        try:
            req = urllib.request.Request(url, headers={'User-Agent': UA})
            with urllib.request.urlopen(req, timeout=40) as r:
                _last = time.time()
                data = json.load(r)
                if 'error' in data and data['error'].get('code') in ('cirrussearch-too-busy-error', 'ratelimited', 'maxlag'):
                    time.sleep(8 * (attempt + 1)); continue
                return data
        except Exception as e:
            _last = time.time()
            time.sleep(6 * (attempt + 1))
    raise RuntimeError('commons api failed')

def strip(s):
    return html.unescape(re.sub(r'<[^>]+>', '', s or '')).strip()

def meta(page):
    ii = (page.get('imageinfo') or [{}])[0]
    em = ii.get('extmetadata', {})
    g = lambda k: strip(em.get(k, {}).get('value', ''))
    return {
        'title': page['title'], 'width': ii.get('width'), 'height': ii.get('height'), 'size': ii.get('size'),
        'mime': ii.get('mime'), 'url': ii.get('url'), 'descurl': ii.get('descriptionurl'),
        'license': g('LicenseShortName'), 'licenseUrl': strip(em.get('LicenseUrl', {}).get('value', '')),
        'artist': g('Artist'), 'credit': g('Credit'), 'desc': g('ImageDescription'),
        'date': g('DateTimeOriginal'), 'restrictions': g('Restrictions'), 'copyrighted': g('Copyrighted'),
        'usage': g('UsageTerms'), 'attribReq': g('AttributionRequired'), 'cats': g('Categories')[:300],
    }

PROPS = dict(prop='imageinfo', iiprop='url|size|mime|extmetadata|mediatype')

def search(q, n=8):
    d = call(dict(action='query', generator='search', gsrsearch=q + ' filetype:bitmap', gsrnamespace='6', gsrlimit=str(n), **PROPS))
    pages = d.get('query', {}).get('pages', [])
    pages.sort(key=lambda p: p.get('index', 0))
    return [meta(p) for p in pages]

def info(titles):
    out = []
    for i in range(0, len(titles), 20):
        d = call(dict(action='query', titles='|'.join(titles[i:i+20]), **PROPS))
        out += [meta(p) for p in d.get('query', {}).get('pages', []) if 'imageinfo' in p]
    return out

WP = 'https://en.wikipedia.org/w/api.php'

def article(title, n=40):
    """英文维基百科条目里用到的图片（不走搜索，搜索常忙）。返回 (条目摘要, [File:标题...])"""
    d = call(dict(action='query', titles=title, prop='extracts|images', exintro='1', explaintext='1', imlimit=str(n), redirects='1'), api=WP)
    pg = d['query']['pages'][0]
    imgs = [i['title'] for i in pg.get('images', []) if re.search(r'\.(jpe?g|png|tiff?|webp)$', i['title'], re.I)]
    return pg.get('extract', ''), pg.get('title'), imgs

def category(cat, n=60):
    d = call(dict(action='query', list='categorymembers', cmtitle=cat, cmtype='file', cmlimit=str(n)))
    return [m['title'] for m in d['query']['categorymembers']]

if __name__ == '__main__':
    cmd = sys.argv[1]
    if cmd == 'search':
        n = int(sys.argv[3]) if len(sys.argv) > 3 else 8
        for m in search(sys.argv[2], n):
            print(f"{m['title'][5:90]} | {m['width']}x{m['height']} | {m['license']} | {m['artist'][:30]}")
    elif cmd == 'article':
        ex, t, imgs = article(sys.argv[2])
        print(t, '::', ex[:300].replace('\n', ' '))
        for m in info(imgs[:30]):
            print(f"  {m['title'][5:80]} | {m['width']}x{m['height']} | {m['license']} | {m['artist'][:25]}")
    elif cmd == 'cat':
        for t in category(sys.argv[2]): print(t)
    elif cmd == 'info':
        print(json.dumps(info(sys.argv[2:]), ensure_ascii=False, indent=1))

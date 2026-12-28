#!/usr/bin/env python3
"""开放获取馆藏（CC0）检索与取回：大都会博物馆 Met、克利夫兰艺术博物馆 CMA、芝加哥艺术博物馆 AIC。
照片写法（data/<馆>.json 的 photos[].file）：
  MET:<对象编号>:<第几张图，0=主图，1…=附图>     例 MET:544442:0
  CMA:<作品编号>                                  例 CMA:1950.191
  AIC:<作品编号>
授权口径：只收馆方标 CC0 / 公有领域（Met isPublicDomain=true；CMA share_license_status=CC0；AIC is_public_domain=true），其余一律不收。
用法：oa.py search met|cma|aic "查询词" [条数]；oa.py obj MET:544442:0 …（打印元数据 JSON）"""
import sys, json, os, re, subprocess, urllib.parse, time
CACHE = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/oa-cache.json')

def curl(url):
    for a in range(4):
        r = subprocess.run(['curl', '-sL', '--max-time', '60', '-A', 'SeeBibleMuseumCollector/1.0 (non-commercial educational)', '-H', 'AIC-User-Agent: SeeBibleMuseumCollector (non-commercial educational)', url], capture_output=True)
        if r.returncode == 0 and r.stdout:
            try: return json.loads(r.stdout)
            except Exception: pass
        time.sleep(3 * (a + 1))
    raise RuntimeError('oa fetch failed ' + url)

_MF = {}
def cudl_manifest(i):
    if i not in _MF: _MF[i] = curl('https://cudl.lib.cam.ac.uk/iiif/' + i)
    return _MF[i]

def met_obj(oid):
    return curl(f'https://collectionapi.metmuseum.org/public/collection/v1/objects/{oid}')

def met_image(o, k):
    imgs = [o['primaryImage']] + list(o.get('additionalImages') or [])
    u = imgs[k]
    w = u.replace('/original/', '/web-large/')  # 约 1000–1200 像素，够压成 720 宽
    code = subprocess.run(['curl', '-sIL', '-o', '/dev/null', '-w', '%{http_code}', '--max-time', '30', '-A', 'SeeBibleMuseumCollector/1.0 (non-commercial educational)', w], capture_output=True, text=True).stdout
    return w if code == '200' else u  # 个别图没有 web-large 版，退回原图（后面会压缩）

def info(t):
    c = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    if t in c: return c[t]
    p = t.split(':')
    if p[0] == 'MET':
        o = met_obj(p[1]); k = int(p[2]) if len(p) > 2 else 0
        who = ' '.join(x for x in [o.get('artistDisplayName'), ] if x)
        m = {'title': t, 'width': None, 'height': None, 'url': met_image(o, k), 'descurl': o['objectURL'],
             'license': 'CC0 1.0（Met Open Access）' if o.get('isPublicDomain') else '不收：Met 未标公有领域', 'licenseOk': bool(o.get('isPublicDomain')),
             'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh', 'artist': '纽约大都会艺术博物馆（The Metropolitan Museum of Art）',
             'credit': f"The Metropolitan Museum of Art，藏品号 {o['accessionNumber']}，{o['title']}，{o['objectDate']}，{o['medium']}；{o.get('creditLine','')}",
             'desc': o['title'], 'restrictions': '', 'meta': {k_: o.get(k_) for k_ in ('title', 'objectDate', 'medium', 'dimensions', 'culture', 'period', 'accessionNumber', 'department', 'creditLine', 'geographyType', 'country', 'region', 'excavation', 'objectName')}}
    elif p[0] == 'CMA':
        d = curl('https://openaccess-api.clevelandart.org/api/artworks/' + urllib.parse.quote(p[1]))['data']
        ok = d.get('share_license_status') == 'CC0'
        im = (d.get('images') or {}).get('web') or {}
        if len(p) > 2 and p[2].startswith('alt'):
            im = ((d.get('alternate_images') or [])[int(p[2][3:])] or {}).get('web') or {}
        m = {'title': t, 'width': im.get('width'), 'height': im.get('height'), 'url': im.get('url'), 'descurl': d.get('url'), 'license': 'CC0 1.0（Cleveland Open Access）' if ok else '不收：CMA 未标 CC0',
             'licenseOk': ok, 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh', 'artist': '克利夫兰艺术博物馆（The Cleveland Museum of Art）',
             'credit': f"The Cleveland Museum of Art，藏品号 {d.get('accession_number')}，{d.get('title')}，{d.get('creation_date')}，{d.get('technique','')}；{d.get('creditline','')}", 'desc': d.get('title'), 'restrictions': '',
             'meta': {k_: d.get(k_) for k_ in ('title', 'creation_date', 'technique', 'dimensions', 'culture', 'department', 'accession_number', 'creditline', 'provenance')}}
    elif p[0] == 'SI':
        # SI:<记录号 如 nmafa_2004-7-7>:<第几张图，从 0 起>；密钥读本机 ~/Desktop/APP/00/projects/smithsonian-api-key.txt，不进仓库
        key = [l.split('=', 1)[1].strip() for l in open(os.path.expanduser('~/Desktop/APP/00/projects/smithsonian-api-key.txt')) if l.startswith('SMITHSONIAN_API_KEY=')][0]
        d = curl(f'https://api.si.edu/openaccess/api/v1.0/content/edanmdm:{p[1]}?api_key={key}')['response']
        c = d['content']; dn = c['descriptiveNonRepeating']; fr = c.get('freetext', {})
        media = (dn.get('online_media') or {}).get('media', []); k = int(p[2]) if len(p) > 2 else 0
        g = lambda n: ' '.join(x['content'] for x in fr.get(n, []))
        ok = bool(media) and media[k].get('usage', {}).get('access') == 'CC0' and dn.get('metadata_usage', {}).get('access') == 'CC0'
        unit = {'NMAfA': '史密森尼国家非洲艺术博物馆（National Museum of African Art, Smithsonian Institution）', 'NMAH': '史密森尼国家美国历史博物馆（National Museum of American History）', 'NMAA': '史密森尼国家亚洲艺术博物馆（Freer|Sackler）'}.get(dn.get('unit_code'), '史密森尼学会（Smithsonian Institution）')
        m = {'title': t, 'width': None, 'height': None, 'url': (media[k]['content'] + '&max=1400') if media else None, 'descurl': (dn.get('record_link') or dn.get('guid') or '').replace('http://', 'https://') or f'https://www.si.edu/object/{p[1]}',
             'license': 'CC0 1.0（Smithsonian Open Access）' if ok else '不收：史密森尼未标 CC0', 'licenseOk': ok, 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh', 'artist': unit,
             'credit': f"{unit}，{g('objectNumber') or g('identifier')[:40]}，{d['title']}，{g('date')}；{g('creditLine')}", 'desc': d['title'], 'restrictions': '',
             'meta': {'title': d['title'], 'date': g('date'), 'medium': g('physicalDescription') or g('medium'), 'creditLine': g('creditLine'), 'unit': dn.get('unit_code')}}
    elif p[0] == 'AIC':
        d = curl(f'https://api.artic.edu/api/v1/artworks/{p[1]}?fields=id,title,date_display,medium_display,dimensions,place_of_origin,department_title,is_public_domain,image_id,credit_line,main_reference_number')['data']
        ok = bool(d.get('is_public_domain')) and bool(d.get('image_id'))
        m = {'title': t, 'width': None, 'height': None, 'url': f"https://www.artic.edu/iiif/2/{d.get('image_id')}/full/1200,/0/default.jpg", 'descurl': f'https://www.artic.edu/artworks/{p[1]}',
             'license': 'CC0 1.0（Art Institute of Chicago Open Access）' if ok else '不收：AIC 未标公有领域', 'licenseOk': ok, 'licenseUrl': 'https://creativecommons.org/publicdomain/zero/1.0/deed.zh',
             'artist': '芝加哥艺术博物馆（The Art Institute of Chicago）', 'credit': f"The Art Institute of Chicago，{d.get('main_reference_number')}，{d.get('title')}，{d.get('date_display')}，{d.get('medium_display')}；{d.get('credit_line','')}",
             'desc': d.get('title'), 'restrictions': '', 'meta': d}
    elif p[0] == 'CUDL':
        # CUDL:<剑桥数字图书馆编号 如 MS-NN-00002-00041>:<第几张页面，从 1 起>；清单自带「下载的图按 CC BY-NC 4.0 授权」声明
        mf = cudl_manifest(p[1]); cv = mf['sequences'][0]['canvases'][int(p[2]) - 1]
        sid = cv['images'][0]['resource']['service']['@id']
        att = mf.get('attribution') or ''; ok = 'CC BY-NC 4.0' in att
        m = {'title': t, 'width': cv.get('width'), 'height': cv.get('height'), 'url': sid + '/full/!1400,1400/0/default.jpg', 'descurl': f'https://cudl.lib.cam.ac.uk/view/{p[1]}/{p[2]}',
             'license': 'CC BY-NC 4.0' if ok else '不收：清单未写 CC BY-NC 4.0', 'licenseOk': ok, 'licenseUrl': 'https://creativecommons.org/licenses/by-nc/4.0/', 'artist': '剑桥大学图书馆（Cambridge University Library）',
             'credit': f"Cambridge University Library，{ {x['label']: x['value'] for x in mf.get('metadata', []) if isinstance(x.get('value'), str)}.get('Classmark', p[1]) }，{mf.get('label')}，{cv.get('label')}页（https://cudl.lib.cam.ac.uk/view/{p[1]}）", 'desc': mf.get('label'), 'restrictions': '', 'meta': {'canvas': cv.get('label')}}
    else: raise ValueError(t)
    c = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
    c[t] = m; json.dump(c, open(CACHE, 'w'), ensure_ascii=False)
    return m

def search(src, q, n=12):
    out = []
    if src == 'met':
        dep = '&departmentId=' + os.environ['MET_DEPT'] if os.environ.get('MET_DEPT') else ''
        ids = curl('https://collectionapi.metmuseum.org/public/collection/v1.1/search?hasImages=true' + dep + '&q=' + urllib.parse.quote(q)).get('objectIDs') or []
        for i in ids[:n]:
            o = met_obj(i)
            if not o.get('isPublicDomain') or not o.get('primaryImage'): continue
            out.append(f"MET:{i}:0 | {o['title'][:60]} | {o['objectDate']} | {o['department']} | {o.get('culture','')[:20]} | {o['accessionNumber']} | 附图{len(o.get('additionalImages') or [])}")
    elif src == 'cma':
        d = curl('https://openaccess-api.clevelandart.org/api/artworks/?cc0=1&has_image=1&limit=%d&q=%s' % (n, urllib.parse.quote(q)))
        for a in d['data']: out.append(f"CMA:{a['accession_number']} | {a['title'][:60]} | {a.get('creation_date')} | {a.get('department')} | {a.get('culture')}")
    elif src == 'aic':
        d = curl('https://api.artic.edu/api/v1/artworks/search?limit=%d&fields=id,title,date_display,is_public_domain,image_id,department_title&q=%s' % (n, urllib.parse.quote(q)))
        for a in d['data']:
            if a.get('is_public_domain') and a.get('image_id'): out.append(f"AIC:{a['id']} | {a['title'][:60]} | {a.get('date_display')} | {a.get('department_title')}")
    return out

if __name__ == '__main__':
    if sys.argv[1] == 'search':
        for l in search(sys.argv[2], sys.argv[3], int(sys.argv[4]) if len(sys.argv) > 4 else 12): print(l)
    else:
        for t in sys.argv[2:]: print(json.dumps(info(t), ensure_ascii=False, indent=1))

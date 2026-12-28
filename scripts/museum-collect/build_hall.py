#!/usr/bin/env python3
"""按 scripts/museum-collect/data/<hall>.json 生成一座文物专题馆（沿用 D-521 的做法：定案卡 + 冻结史料 + 配图表）。
用法（用带 Pillow 的 Python）：
  /opt/homebrew/opt/python@3.14/bin/python3.14 scripts/museum-collect/build_hall.py <hall id> [--no-images]
做的事：
  1. 逐张核对 Commons 元数据：授权必须在白名单（CC0 / 公有领域 / CC BY / CC BY-SA），否则整张拒收并列出原因；
  2. 下载并压成 public/museum-refs/<hall>/<card>-<n>.webp（已存在不重做）；
  3. 写定案卡 src/data/archaeology/<hall>.dossier.json；
  4. 写冻结史料 docs/sources-frozen/<hall>/（经文原文取自本机和合本、事实清单、出土地、照片授权清单）与 manifest.json（SHA-256）；
  5. 更新 src/data/archaeology/museumVisuals.json（展馆头图、各卡参考照片的作者/授权/出处）。
之后手工：登记 check-archaeology-sources / check-gate-integrity / gen-museum-packs / museumSiteCameras，再 npm run museum:pack。"""
import sys, os, json, re, hashlib, subprocess, datetime
sys.path.insert(0, os.path.dirname(__file__))
import commons, fetch_image, europeana, bm, oa
PFX = ('EU:', 'BM:', 'MET:', 'CMA:', 'AIC:', 'CUDL:', 'SI:', 'WEB:')
WEBMETA = {}  # WEB:xxx 照片自带元数据（授权未明的真实文物照，JOSHUA 2026-12-22 放宽；授权栏必须如实写「授权未明，非商用使用」）

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
TODAY = datetime.date.today().isoformat()
CACHE = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/meta-cache.json')
OK_LIC = [r'^授权未明，非商用使用$', r'^CC0', r'^Public domain', r'^PD', r'^CC BY(-NC)?(-SA)? [0-9.]+', r'^No known copyright', r'^Pd']
LIC_URL = {'Public domain': 'https://en.wikipedia.org/wiki/Public_domain', 'CC0': 'https://creativecommons.org/publicdomain/zero/1.0/deed.en'}

def bm_meta(t):
    # 'BM:<对象编号>:<第几张图，从 0 起>'；授权必须是该图「Use this image」页明确写了 CC BY-NC-SA 4.0
    _, oid, k = t.split(':'); k = int(k)
    o = bm.obj(oid, check_images=k + 1)
    im = o['images'][k]
    f = o['fields']
    return {'title': t, 'width': None, 'height': None, 'url': im['url'], 'descurl': im['page'], 'license': 'CC BY-NC-SA 4.0' if im['ccByNcSa40'] else '不收：该图页未写明 CC BY-NC-SA',
            'licenseOk': bool(im['ccByNcSa40']), 'licenseUrl': 'https://creativecommons.org/licenses/by-nc-sa/4.0/', 'artist': '© The Trustees of the British Museum',
            'credit': f"大英博物馆 {f.get('Museum number','')}（{o['url']}）", 'desc': im.get('desc', ''), 'restrictions': ''}

def load_cache():
    try: return json.load(open(CACHE))
    except Exception: return {}

def meta_for(titles):
    cache = load_cache()
    need = [t for t in titles if t not in cache]
    if need:
        eu = [t for t in need if t.startswith('EU:')]
        for t in eu: cache[t] = europeana.info(t[3:])
        for t in [t for t in need if t.startswith('BM:')]: cache[t] = bm_meta(t)
        for t in [t for t in need if t.startswith(('MET:', 'CMA:', 'AIC:', 'CUDL:', 'SI:'))]: cache[t] = oa.info(t)
        for m in commons.info([t for t in need if not t.startswith(PFX)]):
            cache[m['title']] = m
        # 标题可能被规范化（下划线/大小写）；按返回标题存
        json.dump(cache, open(CACHE, 'w'), ensure_ascii=False)
    return cache

def norm(t): return t if t.startswith(PFX) else t.replace('_', ' ')

WORK = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/')
_pool = None
def resolve(f):
    """文件名写 ~片段 时，到已取回的检索结果里按片段找唯一的完整标题；同时把那份元数据放进缓存（省一次请求）"""
    global _pool
    if not f.startswith('~'): return norm(f)  # 'EU:/22/_101193' 即 Europeana 记录
    if _pool is None:
        _pool = {}
        for fn in ('article-results.jsonl', 'extra-results.jsonl'):
            if os.path.exists(WORK + fn):
                for l in open(WORK + fn):
                    for m in json.loads(l)['r']: _pool[m['title']] = m
    hits = [t for t in _pool if f[1:].lower() in t.lower()]
    assert len(hits) >= 1, f'找不到文件：{f}'
    exact = [t for t in hits if t.lower() == ('file:' + f[1:]).lower()]
    hits = exact or hits
    assert len(hits) == 1, f'片段不唯一：{f} -> {hits[:4]}'
    cache = load_cache(); cache[hits[0]] = _pool[hits[0]]; json.dump(cache, open(CACHE, 'w'), ensure_ascii=False)
    return hits[0]

def lic_ok(lic):
    return any(re.search(p, lic or '') for p in OK_LIC)

def lic_label(m, t=''):
    l = m['license']
    if re.match(r'^(Public domain|PD)', l or '') and not t.startswith(PFX): return l + '（依 Commons 判定）'
    return l

def lic_url(m):
    if m['licenseUrl']: return m['licenseUrl'].replace('http://', 'https://')
    for k, v in LIC_URL.items():
        if (m['license'] or '').startswith(k): return v
    return ''

def sha(path): return hashlib.sha256(open(path, 'rb').read()).hexdigest()

def write(path, text):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    open(path, 'w', encoding='utf8').write(text)

def cuv_text(refs):
    out = subprocess.run(['node', os.path.join(ROOT, 'scripts/museum-collect/cuv.mjs')] + refs, capture_output=True, text=True, check=True).stdout
    res = {}
    for line in out.strip().splitlines():
        ref, txt = line.split('：', 1)
        res[ref] = txt
    return res

def main():
    hall_id = sys.argv[1]; images = '--no-images' not in sys.argv
    D = json.load(open(os.path.join(ROOT, f'scripts/museum-collect/data/{hall_id}.json'), encoding='utf8'))
    H, cards = D['hall'], D['cards']
    prefix = H['srcPrefix']
    ids = [c['id'] for c in cards]
    assert len(ids) == len(set(ids)), '展品 id 重复'
    for c in cards:
        for p in c['photos']: p['file'] = resolve(p['file'])
    for c in cards:
        for p in c['photos']:
            if p['file'].startswith('WEB:'):
                for k in ('url', 'page', 'author', 'credit'): assert p.get(k), f"{c['id']} {p['file']} 缺 {k}（WEB 照片必须写齐图片地址、出处页、作者/馆藏、馆藏号）"
                WEBMETA[p['file']] = {'title': p['file'], 'width': None, 'height': None, 'url': p['url'], 'descurl': p['page'], 'license': '授权未明，非商用使用', 'licenseOk': True,
                                      'licenseUrl': '', 'artist': p['author'], 'credit': p['credit'], 'desc': p.get('desc', ''), 'restrictions': ''}
    titles = sorted({p['file'] for c in cards for p in c['photos'] if not p['file'].startswith('WEB:')})
    cache = meta_for(titles)
    cache.update(WEBMETA)
    BAN = re.compile(r'最|完全|铁证|震撼|100%|绝对|确凿无疑|！')
    for c in cards:
        for k in ('summary', 'discovery', 'nowAt', 'link', 'debate', 'dims'):
            m_ = BAN.search(c[k])
            assert not m_, f'{c["id"]}.{k} 含违禁措辞「{m_.group()}」（D-534）'
    rejected, photo_log = [], {}
    for c in cards:
        good = []
        for i, p in enumerate(c['photos']):
            t = p['file']; m = cache.get(t)
            if not m: rejected.append((c['id'], t, '取不到 Commons 元数据')); continue
            why = []
            if not lic_ok(m['license']) or m.get('licenseOk') is False: why.append(f"授权不在白名单：{m['license']}")
            if m['restrictions']: why.append(f"有使用限制：{m['restrictions']}")
            if t.startswith(PFX) and not why:
                try: m['width'], m['height'] = fetch_image.raw_size(m['url'])
                except Exception as e: why.append(f'图取不到：{e}')
            if (m['width'] or 0) < 500 and (m['height'] or 0) < 500: why.append('像素过低')
            if why: rejected.append((c['id'], t, '；'.join(why))); continue
            good.append((p, m))
        c['_good'] = good
        if not good: rejected.append((c['id'], '整件', '没有任何一张合格照片，该件不入库'))
    cards = [c for c in cards if c['_good']]
    if images:
        for c in cards:
            for n, (p, m) in enumerate(c['_good'], 1):
                out = os.path.join(ROOT, f'public/museum-refs/{hall_id}/{c["id"]}-{n}.webp')
                if not os.path.exists(out):
                    print('下载', c['id'], n, p['file'][:60], flush=True)
                    if p['file'].startswith(PFX): fetch_image.fetch_url(m['url'], out, crop=p.get('crop'))
                    else: fetch_image.fetch(p['file'], out, crop=p.get('crop'))
    # ---- 配图表 ----
    vis_path = os.path.join(ROOT, 'src/data/archaeology/museumVisuals.json')
    vis = json.load(open(vis_path, encoding='utf8'))
    hero_card = next(c for c in cards if c['id'] == H['heroCard'])
    vis['cities'][hall_id] = {'heroImageUrl': f'/museum-refs/{hall_id}/{hero_card["id"]}-1.webp', 'heroImageCaption': H['heroCaption']}
    for c in cards:
        refs = []
        for n, (p, m) in enumerate(c['_good'], 1):
            author = p.get('author') or re.sub(r'\s+', ' ', m['artist']) or '佚名'
            if p.get('credit'): m = dict(m, credit=p['credit'])
            if re.match(r'^Unknown', author, re.I) or author in ('', 'na'): author = '佚名'
            if re.search(r'Unknown author|^Anonymous', author, re.I):  # Commons 作者栏常带“Anonymous (Category:…)Unknown author”乱码
                author = '沃尔特斯艺术博物馆（Walters Art Museum）' if re.search(r'Walters', (m.get('credit') or '') + m['title'], re.I) else '佚名'
            refs.append({'url': f'/museum-refs/{hall_id}/{c["id"]}-{n}.webp', 'captionZh': p['cap'], 'author': author,
                         'license': lic_label(m, p['file']), 'licenseUrl': lic_url(m), 'sourceUrl': m['descurl']})
            photo_log[f'{c["id"]}-{n}'] = {'file': m['title'], 'descurl': m['descurl'], 'author': author, 'license': lic_label(m, p['file']),
                                           'licenseUrl': lic_url(m), 'credit': m['credit'][:200], 'size': f"{m['width']}x{m['height']}", 'checkedOn': TODAY}
        vis['cards'][c['id']] = {'referencePhotos': refs}
    write(vis_path, json.dumps(vis, ensure_ascii=False, indent=2) + '\n')
    # ---- 冻结史料 ----
    fdir = os.path.join(ROOT, f'docs/sources-frozen/{hall_id}')
    allrefs = sorted({r for c in cards for r in [c['keyVerse']] + c['refs']})
    cuv = cuv_text(allrefs)
    pt = [f'# {H["nameZh"]}：经文原文（和合本）与古代文献\n', f'> 冻结日期：{TODAY}。经文逐字取自本机和合本真源（脚本 scripts/museum-collect/cuv.mjs），不凭记忆。\n']
    for c in cards:
        pt.append(f'\n## {c["nameZh"]}\n')
        if c.get('ancient'): pt.append(f'- 古代文献：{"；".join(c["ancient"])}')
        for r in dict.fromkeys([c['keyVerse']] + c['refs']): pt.append(f'- {r}：{cuv[r]}')
    write(os.path.join(fdir, 'primary-texts.md'), '\n'.join(pt) + '\n')
    bm = [f'# {H["nameZh"]}：考古事实与争议（冻结版）\n', f'> 冻结日期：{TODAY}。事实逐条对照各件所列参考页面；争议只列看法，不下定论。每件的照片授权见 photo-licenses.json。\n']
    for c in cards:
        bm += [f'\n## {c["nameZh"]}（{c["nameEn"]}）\n', f'- 是什么：{c["summary"]}', f'- 发现：{c["discovery"]}', f'- 现藏：{c["nowAt"]}',
               f'- 与经文：{c["link"]}', f'- 争议：{c["debate"]}', f'- 确定度：{c["certainty"]}']
        for u in c['refUrls']: bm.append(f'- 参考：{u}')
    write(os.path.join(fdir, 'archaeology-benchmarks.md'), '\n'.join(bm) + '\n')
    spots = {c['id']: {'nameZh': c['spotZh'], 'lat': c['coords'][0], 'lon': c['coords'][1]} for c in cards if c.get('coords')}
    write(os.path.join(fdir, 'findspots.json'), json.dumps({'note': '出土地坐标（WGS84，定位到遗址或现址，不是发掘坑位）', 'spots': spots}, ensure_ascii=False, indent=2) + '\n')
    write(os.path.join(fdir, 'photo-licenses.json'), json.dumps({'note': f'每张照片入库当日从 Wikimedia Commons 取回的作者、授权与出处（{TODAY}）', 'photos': photo_log}, ensure_ascii=False, indent=2) + '\n')
    def src(sid, title, authority, urls, fname):
        return {'id': sid, 'title': title, 'authority': authority, 'referenceUrls': urls, 'frozenDate': TODAY, 'file': fname, 'sha256': sha(os.path.join(fdir, fname))}
    sources = [src(f'src_{prefix}_primary_texts', '经文原文与古代文献', '和合本圣经', ['https://xd.askbible.me/'], 'primary-texts.md'),
               src(f'src_{prefix}_findspots', '出土地与现址坐标', '各遗址与馆藏地公开坐标', ['https://www.openbible.info/geo/'], 'findspots.json'),
               src(f'src_{prefix}_photo_licenses', '照片作者与授权清单', 'Wikimedia Commons 文件页', ['https://commons.wikimedia.org/'], 'photo-licenses.json')]
    for c in cards:
        sources.append(src(f'src_{prefix}_{c["id"]}', f'{c["nameZh"]}：参考条目', c.get('refAuthority', '维基百科（英文）与馆藏说明'), c['refUrls'], 'archaeology-benchmarks.md'))
    write(os.path.join(fdir, 'manifest.json'), json.dumps({'cityId': hall_id, 'schemaVersion': '1.0', 'frozenDate': TODAY, 'sources': sources}, ensure_ascii=False, indent=2) + '\n')
    # ---- 定案卡 ----
    dcards = []
    for c in cards:
        card = {'id': c['id'], 'nameZh': c['nameZh'], 'nameEn': c['nameEn']}
        if c.get('original'): card['originalTerm'] = c['original']
        card.update({'category': c['category'], 'eraPhases': [c['era']], 'dimensions': {'approxMeters': c['dims']},
                     'scriptureRefs': c['refs'], 'ancientTextRefs': c.get('ancient', []),
                     'keyVerse': {'ref': c['keyVerse'], 'textZh': ''.join(t for t in re.split(r'【\d+】', cuv[c['keyVerse']]) if t)},
                     'archaeologySummary': c['summary'], 'discovery': c['discovery'], 'nowAt': c['nowAt'], 'scriptureLink': c['link'],
                     'debate': c['debate'], 'certainty': c['certainty']})
        if c.get('coords'):
            card['coordinates'] = {'lat': c['coords'][0], 'lon': c['coords'][1]}
            card['mapFocus'] = {'eraId': c['map'][0], 'bookId': c['map'][1], 'chapter': c['map'][2], 'eraLabel': c['spotZh']}
        card['sourceIds'] = [f'src_{prefix}_{c["id"]}', f'src_{prefix}_primary_texts']
        dcards.append(card)
    dossier = {'schemaVersion': '1.0', 'cityId': hall_id, 'tier': 'A', 'kind': 'theme', 'exhibitsOnly': True, 'nameZh': H['nameZh'], 'nameEn': H['nameEn'],
               'decisionRef': H['decisionRef'], 'anchor': H['anchor'], 'frozenSourceManifest': f'docs/sources-frozen/{hall_id}/manifest.json',
               'museumProfile': {'summaryZh': H['summaryZh'].replace('{n}', str(len(cards))), 'historicalArcSummary': H['historicalArcSummary'],
                                 'eraOverviews': H['eras'], 'cards': dcards}}
    write(os.path.join(ROOT, f'src/data/archaeology/{hall_id}.dossier.json'), json.dumps(dossier, ensure_ascii=False, indent=2) + '\n')
    print(f'入库 {len(cards)} 件，照片 {sum(len(c["_good"]) for c in cards)} 张；拒收 {len(rejected)} 项')
    json.dump(rejected, open(os.path.expanduser(f'~/Desktop/APP/TEMP/museum-collect/work/rejected-{hall_id}.json'), 'w'), ensure_ascii=False, indent=1)
    for r in rejected: print('  拒收', r)

main()

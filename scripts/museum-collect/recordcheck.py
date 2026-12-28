"""卡片说明与馆方原始记录的自动比对（check_collect.py 的 R13–R17 用；2026-12-23 独立复审三：错误类型是「说明与馆方记录/实物相反」）。
只对 MET / CMA / AIC / SI 来源的卡做（这些有官方接口）；记录取不到时给警告 R17，不静默放过。
 R13 藏品号：卡的 dims 里「藏品号 X」必须等于馆方记录的编号；
 R14 年代：dims 里的年代与馆方记录的年代区间不相交 → 报错；
 R15 尺寸：dims 里「厘米」尺寸必须能在馆方记录的尺寸里找到（容差 2%）→ 否则报错；
 R16 材质：dims 里的材质词在馆方 medium 里找不到 → 报错；馆方 medium 里的主要材质（银/金/铜/青铜/象牙/玻璃/骨/乌银…）在 dims 里没出现 → 警告；
 R18 卡里写「没有记录/没有写出/不详」某地点或制作地，而馆方记录里有地点（城市/产地/出土地/文化栏带地名）→ 警告，需对着馆方页面核；
 R17 馆方记录取不到（网络或来源类型不支持）→ 警告。"""
import os, re, json, urllib.parse, sys
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
CACHE = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/record-cache.json')
_rc = json.load(open(CACHE)) if os.path.exists(CACHE) else {}

def _save():
    os.makedirs(os.path.dirname(CACHE), exist_ok=True); json.dump(_rc, open(CACHE, 'w'), ensure_ascii=False)

def _cmnums(s):
    out = []
    for unit, k in (('cm', 1), ('m', 100)):
        parts = re.split(r'(?<=\d)\s*' + unit + r'\b(?!m)' if unit == 'm' else r'\bcm\b', s or '')
        for chunk in parts[:-1]:
            chunk = re.split(r'in\.\s*\(?|\(|;', chunk)[-1]
            out += [float(x) * k for x in re.findall(r'(?<![\w/])\d+(?:\.\d+)?(?![\w/])', chunk)]
    return out

_mp = None
def _met_pages():
    global _mp
    if _mp is None:
        p = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/met-pages.json')
        _mp = json.load(open(p)) if os.path.exists(p) else {}
    return _mp

def record(token):
    """返回规范化的馆方记录 {acc,date,medium,cm,place,text}，取不到返回 None"""
    if token in _rc: return _rc[token]
    import oa
    s = token.split(':'); r = None
    try:
        if s[0] == 'MET':
            o = oa.met_obj(s[1])
            place = ' '.join(str(o.get(k) or '') for k in ('city', 'locale', 'locus', 'excavation', 'region', 'country', 'state', 'county', 'subregion', 'geographyType')).strip()
            cult = o.get('culture') or ''
            r = dict(acc=o['accessionNumber'], date=o['objectDate'], medium=o['medium'], cm=_cmnums(o.get('dimensions', '')), place=place, culture=cult, text=o.get('creditLine', ''))
            pg = _met_pages().get(s[1])
            if pg:  # 网页比接口全：产地/文化栏、年代、材质以网页为准
                fld = lambda n: (re.search(r'^' + n + r': *(.+)$', pg, re.M) or [None, ''])[1].strip()
                r['place'] = ' '.join(x for x in (fld('Geography'), fld('Culture'), r['place']) if x)
                r['culture'] = fld('Culture') or r['culture']
                r['page'] = True
            else: r['page'] = False
        elif s[0] == 'CMA':
            d = oa.curl('https://openaccess-api.clevelandart.org/api/artworks/' + urllib.parse.quote(s[1]))['data']
            cm = []
            for blk in (d.get('dimensions') or {}).values():
                if isinstance(blk, dict): cm += [v * 100 for k, v in blk.items() if k in ('width', 'height', 'depth', 'diameter', 'length') and isinstance(v, (int, float))]
            r = dict(acc=d.get('accession_number'), date=d.get('creation_date') or '', medium=d.get('technique') or '', cm=cm, place=str(d.get('find_spot') or ''), culture=', '.join(d.get('culture') or []), text=d.get('description') or '')
        elif s[0] == 'AIC':
            d = oa.curl(f'https://api.artic.edu/api/v1/artworks/{s[1]}?fields=id,title,date_display,medium_display,dimensions,place_of_origin,main_reference_number')['data']
            r = dict(acc=str(d.get('main_reference_number') or ''), date=d.get('date_display') or '', medium=d.get('medium_display') or '', cm=_cmnums(d.get('dimensions') or ''), place=d.get('place_of_origin') or '', culture='', text='')
        elif s[0] == 'SI':
            m = oa.info(token).get('meta') or {}
            key = [l.split('=', 1)[1].strip() for l in open(os.path.expanduser('~/Desktop/APP/00/projects/smithsonian-api-key.txt')) if l.startswith('SMITHSONIAN_API_KEY=')][0]
            d = oa.curl(f'https://api.si.edu/openaccess/api/v1.0/content/edanmdm:{s[1]}?api_key={key}')['response']
            fr = d['content'].get('freetext', {}); g = lambda n: ' '.join(x['content'] for x in fr.get(n, []))
            phys = g('physicalDescription')
            r = dict(acc='|'.join(x['content'] for x in fr.get('identifier', [])), date=g('date'), medium=phys, cm=_cmnums(phys), place=g('place'), culture='', text=g('notes'))
    except Exception as e:
        return None
    if r: _rc[token] = r; _save()
    return r

# ---- 年代 ----
def _ordn(s): return int(re.sub(r'\D', '', s))
def record_range(date):
    """馆方年代字符串 → (lo, hi) 年；解析不了返回 None"""
    d = date or ''
    bce = bool(re.search(r'B\.?C\.?E?\b|BCE', d)); sgn = -1 if bce else 1
    cs = re.findall(r'(\d+)(?:st|nd|rd|th)\s*(?:[–-]\s*(\d+)(?:st|nd|rd|th)\s*)?centur', d)
    if cs:
        a, b = int(cs[0][0]), int(cs[-1][1] or cs[-1][0])
        if bce: return (-max(a, b) * 100, -(min(a, b) - 1) * 100)
        return ((min(a, b) - 1) * 100 + 1, max(a, b) * 100)
    ms = [int(x) for x in re.findall(r'(\d{3,4})s\b', d)]
    if ms: y0, y1 = min(ms), max(ms); return (-y1 - 99, -y0) if bce else (y0, y1 + 99)
    d = re.sub(r'(\d{2})(\d{2})\s*[–-]\s*(\d{2})\b(?!\d)', lambda m: f'{m.group(1)}{m.group(2)}–{m.group(1)}{m.group(3)}', d)
    ys = [int(x) for x in re.findall(r'(?<![\d.])(\d{3,4})(?![\d.]*\s*(?:cm|in|g))', d)]
    if not ys:
        return None
    ys = [sgn * y for y in ys]
    return (min(ys), max(ys))

def card_range(dims):
    t = dims
    m = re.search(r'(约)?(公元)?(前)?\s*(\d{1,2})\s*(?:[–-]\s*(前)?\s*(\d{1,2})\s*)?世纪(初|中|末)?', t)
    if m:
        bce = bool(m.group(3) or m.group(5)); a = int(m.group(4)); b = int(m.group(6) or a)
        if bce: return (-max(a, b) * 100, -(min(a, b) - 1) * 100)
        return ((a - 1) * 100 + 1, b * 100)
    m = re.search(r'(前)?\s*(\d{3,4})\s*(?:[–-]\s*(前)?\s*(\d{2,4})\s*)?年', t)
    if m:
        bce = bool(m.group(1)); a = int(m.group(2)); b = m.group(4)
        b = int(b) if b else a
        if b < 100 and len(m.group(2)) >= 3: b = (a // 100) * 100 + b
        if bce or m.group(3): return (-max(a, b), -min(a, b))
        return (min(a, b), max(a, b))
    return None

# ---- 材质 ----
MAT = [('银', r'silver'), ('乌银', r'niello'), ('青铜', r'bronze'), ('铜', r'copper|bronze|brass'), ('象牙', r'ivory'), ('玻璃', r'glass'), ('骨', r'\bbone\b'),
       ('石灰岩', r'limestone'), ('雪花石', r'alabaster|gypsum'), ('石膏', r'gypsum|alabaster|gesso|plaster'), ('大理石', r'marble'), ('玄武岩', r'basalt'), ('皂石', r'steatite|soapstone'),
       ('陶', r'terracotta|ceramic|pottery|clay|earthenware|fired|ware'), ('泥', r'clay|mud'), ('纸草', r'papyrus'), ('羊皮', r'parchment|vellum|leather'), ('纸', r'paper|papyrus'),
       ('木', r'wood|oak|cedar'), ('铅', r'\blead\b'), ('铁', r'\biron\b'), ('金', r'gold|gilt|gilded'), ('石', r'stone|limestone|marble|basalt|gypsum|alabaster|diorite|steatite|granite|schist|chlorite|calcite|quartz|serpentin'),
       ('釉', r'glaz|faience'), ('彩绘', r'paint|pigment|tempera|distemper|gouache|polychrom'), ('珍珠', r'pearl'), ('宝石', r'gem|ruby|emerald|garnet|sapphire|amethyst|lapis|carnelian'), ('布', r'cloth|textile|linen|silk|wool|cotton')]
REV = [('silver', '银'), ('niello', '乌银'), ('bronze', '铜'), ('copper', '铜'), ('ivory', '象牙'), ('glass', '玻璃'), ('bone', '骨'), ('terracotta', '陶'), ('ceramic', '陶'), ('papyrus', '纸草|纸'), ('parchment', '羊皮|皮纸'), ('vellum', '羊皮|皮纸'),
       ('limestone', '石'), ('marble', '石'), ('gold', '金'), ('gilt', '金'), ('lead', '铅'), ('iron', '铁'), ('wood', '木'), ('clay', '泥|陶|土')]
def card_medium(dims):
    seg = dims.split('厘米')[0]
    seg = re.split(r'(?:，|,)\s*(?:高|宽|直径|口径|长|厚|径|残|通高|宽度|各|每)', seg)[0]
    return seg

def check_card(c):
    """返回 [(级别, 规则, 说明)]；级别 'E' 报错 'W' 警告"""
    out = []
    toks = [p['file'] for p in c['photos'] if p['file'].split(':')[0] in ('MET', 'CMA', 'AIC', 'SI')]
    if not toks:
        return [('N', 'R17', '没有官方接口来源，未自动比对馆方记录（需人工对馆方页面）')]
    recs = [(t, record(t)) for t in dict.fromkeys(t.rsplit(':', 1)[0] if t.startswith('MET:') or t.startswith('SI:') else t for t in toks)]
    recs = [(t, r) for t, r in recs if r] or []
    if not recs: return [('W', 'R17', '馆方记录取不到：' + '、'.join(toks))]
    dims = c.get('dims', '')
    m = re.search(r'藏品号\s*([^\s，；;]+(?:\s*[,，]\s*\.?\w+)*)', dims)
    accs = [re.sub(r'\s', '', a) for _, r in recs for a in str(r.get('acc') or '').split('|') if a]
    if m and accs:
        cand = re.sub(r'\s', '', m.group(1)).replace('，', ',')
        if not any(cand.rstrip('；;') == a or cand.startswith(a) or a.startswith(cand) or a in cand for a in accs):
            out.append(('E', 'R13', f'藏品号「{m.group(1)}」与馆方记录 {accs} 不符'))
    rng = card_range(dims)
    rr = [record_range(r['date']) for _, r in recs]
    rr = [x for x in rr if x]
    if rng and rr:
        if not any(not (rng[1] < x[0] - 30 or rng[0] > x[1] + 30) for x in rr):
            out.append(('E', 'R14', f'年代 {rng} 与馆方记录 {[r["date"] for _, r in recs]} 不相交'))
        elif len(rr) == 1 and (abs(rng[0] - rr[0][0]) > 80 or abs(rng[1] - rr[0][1]) > 80):
            out.append(('W', 'R14', f'年代 {rng} 与馆方记录 {recs[0][1]["date"]}（{rr[0]}）两端相差超过 80 年，请核对'))
    cms = [n for _, r in recs for n in r['cm']]
    cm_segs = [s for s in re.split(r'[，；;]', dims) if '厘米' in s or re.search(r'\d米', s)]
    for s in cm_segs:
        s = re.sub(r'藏品号.*', '', s); s = re.sub(r'\b\d{3,4}\.\d+\b|\b\d+\.\d+\.\d+(?:\.\d+)?\b', '', s); s = re.sub(r'(?:约)?(?:公元)?(?:前)?\s*\d+(?:\s*[–-]\s*(?:前)?\s*\d+)?\s*(?:年|世纪)', '', s)
        isM = '厘米' not in s
        nums = [float(x) * (100 if isM else 1) for x in re.findall(r'\d+(?:\.\d+)?', s)]
        for v in nums:
            if cms and not any(abs(v - w) <= max(0.25, 0.02 * w) for w in cms):
                out.append(('E', 'R15', f'尺寸 {v:g} 厘米在馆方记录 {sorted(set(round(x, 1) for x in cms))} 里找不到'))
    if cm_segs and not cms: out.append(('W', 'R15', '馆方记录没有可比对的厘米尺寸'))
    medium = ' ; '.join(r['medium'] for _, r in recs).lower()
    seg = card_medium(dims)
    seg = re.sub(r'羊皮纸|羊皮', '羊皮', seg); seg = re.sub(r'石榴石|红宝石|祖母绿|宝石|绿松石|青金石|玛瑙|红玉髓', '宝石', seg)
    seg = seg.replace('合金', '合·').replace('宝石', '宝·'); seg = seg.replace('乌银', '乌银·').replace('黑金', '乌银·').replace('镶金', '金').replace('金属', '金属·')
    seg_nomet = re.sub(r'鎏金|镀金|金属|乌银·|金箔(?=玻璃)', '', seg)
    if medium:
        for zh, en in MAT:
            if zh == '银' and '乌银·' in seg and '银' not in seg.replace('乌银·', ''): continue
            if zh == '金' and '金' not in seg_nomet.replace('金属·', ''): continue
            if zh in ('铜',) and '青铜' in seg: continue
            if zh == '石' and '石' not in re.sub(r'石膏|石灰岩|雪花石|大理石|玄武岩|皂石|砂岩|花岗岩', '', seg): continue
            if zh in seg and not re.search(en, medium):
                # 「铜」与「青铜」、「石」是泛称，记录有同族词即可
                out.append(('E', 'R16', f'材质「{zh}」在馆方 medium「{medium[:60]}」里找不到'))
        for en, zh in REV:
            if re.search(r'\b' + en + r'\b', medium) and not re.search(zh, seg):
                out.append(('W', 'R16', f'馆方 medium 有「{en}」，dims 的材质「{seg[:30]}」没写'))
    txt = ' '.join(c.get(k, '') for k in ('summary', 'discovery', 'dims'))
    # 卡里写「没有…制作地/产地/来历/原主」而馆方记录里有制作地（Made in / 文化栏带城市 / 产地栏）→ 警告；
    # 卡里写「没有…出土地」而馆方记录有出土栏（Found / From / Excavated / 城市 / 洞号）→ 警告
    made_claim = re.search(r'(没有|未|无|没写|不详|不明|只记|只写)[^。；]{0,16}(制作|产地|制于|来历|原主)', txt)
    find_claim = re.search(r'(没有|未|无|没写|不详|不明|只记|只写)[^。；]{0,16}(出土|发现)', txt) or re.search(r'出土(地点|地)?(不详|没有)', txt) or re.search(r'只(记|写)到', txt)
    made = []; found = []
    for _, r in recs:
        pl = r.get('place') or ''
        if re.search(r'Made in [A-Z]', pl): made.append(re.search(r'Made in [^;]+', pl).group())
        if ',' in (r.get('culture') or '') and not re.search(r'(?i)period|dynasty|empire|century', r['culture']): made.append(r['culture'])
        if re.search(r'\b(Found|From|Excavated)\b', pl) or re.search(r'Qumran|Cave|Tell|Nineveh|Persepolis|Thebes|Maghagha|Lachish', pl): found.append(pl)
        if r.get('find_spot'): found.append(r['find_spot'])
    if made_claim and made: out.append(('W', 'R18', f'卡里写了「{made_claim.group()}」，馆方记录有制作地「{made[0][:50]}」，请核对'))
    if find_claim and found: out.append(('W', 'R18', f'卡里写了「{find_claim.group()}」，馆方记录有出土/出处栏「{found[0][:50]}」，请核对'))
    return out

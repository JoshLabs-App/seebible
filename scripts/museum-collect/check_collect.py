#!/usr/bin/env python3
"""收集批次自检（独立复审 2026-12-22 暴露的同类错误，每批自动跑；build_hall 末尾与 finish_hall.sh 都会调）。
用法：check_collect.py [馆 id …]（缺省检查本工具链管的全部馆）。有 ERROR 退出码 1。
规则：
 R1 要求署名的授权（CC BY / BY-SA / BY-NC…）作者不得为「佚名」、空、缩写 CNG、带 uploader/User: 的上传人名；
 R2 公有领域照片的授权栏必须带「依 Commons 判定」（Commons 来源）或写明来源方依据；
 R3 读者可见文字里不得出现制作用语：Commons、条目、维基、拟定为；
 R4 Commons 描述/来源里出现影印、图版、临摹、示意、复制品等字样，而图注没有交代 → 报错；
 R5 文件名或来源里出现水印/全景网站痕迹（panoramio、watermark、Travels 等）→ 警告，需肉眼复看；
 R6 原文字段：script 只写文字种类（hieroglyph/cuneiform 等）或 transliteration 与英文名相同 → 警告；
 R8 original.script 里不得出现凭记忆写的楔形文字、圣书体、乌加列文等字符（无法核对），只写拉丁转写；
 R9 授权不清的照片：授权栏须原样写「授权未明，非商用使用」，署名与出处链接必须齐全（2026-12-22 JOSHUA 放宽，不得把不清的写成 CC/PD）；
 R10 引号里带经文出处的话（“……”（书 章:节））必须是和合本原文片段（quotes.py + 本机和合本真源）；不符改成和合本原文，或去掉引号写成概述；
 R11 署名栏不得有 Commons 乱码（Unknown author、Anonymous (Category:…)）；
 R12 公有领域照片署名佚名又没有来源/馆藏说明（出处不明）→ 警告，需肉眼确认文物与图一致，认不出的一律撤下（贝撒抄本照片 5 就是这样撤的）；
 R7 相同文物不得有同一张 Commons 图在两张卡里重复使用；
 R13–R18 说明与馆方原始记录比对（recordcheck.py，独立复审三 2026-12-23：错误类型是「说明与馆方记录/实物相反」）：藏品号、年代区间、厘米尺寸、材质词必须与馆方接口一致（错误）；馆方 medium 里的主要材质 dims 没写、卡里写「没有记录/没有写出」而馆方记录有地点（警告，需对着馆方页面核）；无官方接口的来源只计数提示。"""
import sys, os, json, re, glob
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import quotes, recordcheck
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HALLS = [os.path.basename(p)[:-5] for p in sorted(glob.glob(f'{ROOT}/scripts/museum-collect/data/*_*.json')) if 'rejected' not in p]
if len(sys.argv) > 1: HALLS = sys.argv[1:]
CACHE = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/meta-cache.json')
cache = json.load(open(CACHE)) if os.path.exists(CACHE) else {}
vis = json.load(open(f'{ROOT}/src/data/archaeology/museumVisuals.json', encoding='utf8'))['cards']
err, warn, seen, noapi = [], [], {}, []
READER = ['summary', 'discovery', 'nowAt', 'link', 'debate', 'dims']
FAC = re.compile(r'facsimile|plate|lithograph|drawing|rendition|illustration|from the book|Tafel|Wilpert|Tischendorf|photostat|reproduction|chromolith|engraving|影印|图版|临摹', re.I)
FAC_OK = re.compile(r'影印|图版|临摹|摹|翻拍|复制|示意|版画|印本|铜版')
WM = re.compile(r'panoramio|watermark|travels|stock|alamy|shutterstock', re.I)
SCRIPTWORDS = re.compile(r'^(hieroglyphs?|hieratic|cuneiform|akkadian|egyptian|script)\b', re.I)
for h in HALLS:
    D = json.load(open(f'{ROOT}/scripts/museum-collect/data/{h}.json', encoding='utf8'))
    pl = {}
    pp = f'{ROOT}/docs/sources-frozen/{h}/photo-licenses.json'
    if os.path.exists(pp): pl = json.load(open(pp, encoding='utf8'))['photos']
    for (qid, qf, qt, qrefs, why) in quotes.check(D['cards'], READER):
        err.append(f'{h}/{qid}.{qf} R10 引号经文与和合本不符（{"、".join(qrefs)}）：「{qt[:40]}」{why}')
    for c in D['cards']:
        cid = c['id']
        for _lv, _rule, _msg in recordcheck.check_card(c):
            if _lv == 'E': err.append(f'{h}/{cid} {_rule} {_msg}')
            elif _lv == 'W': warn.append(f'{h}/{cid} {_rule} {_msg}')
            else: noapi.append(cid)
        for k in READER:
            m = re.search(r'Commons|条目|维基|拟定为', c.get(k, ''))
            if m: err.append(f'{h}/{cid}.{k} R3 制作用语「{m.group()}」')
        for p in c['photos']:
            m = re.search(r'Commons|条目|维基', p['cap'])
            if m: err.append(f'{h}/{cid} 图注 R3 制作用语「{m.group()}」')
        o = c.get('original') or {}
        if o:
            if re.search(r'[\U00012000-\U0001254F\U00013000-\U0001342F\U00010380-\U000103DF\U00010900-\U0001091F]', o.get('script', '')): err.append(f'{h}/{cid} R8 楔形/圣书体/乌加列等古文字字符不得凭记忆写，改用拉丁转写')
            if SCRIPTWORDS.match(o.get('script', '')): warn.append(f'{h}/{cid} R6 original.script 只写了文字种类「{o["script"]}」')
            if o.get('transliteration', '').strip().lower() == c['nameEn'].strip().lower(): warn.append(f'{h}/{cid} R6 transliteration 与英文名相同')
        for n, r in enumerate((vis.get(cid) or {}).get('referencePhotos', []), 1):
            lic, au = r['license'], r['author']
            if re.search(r'Unknown author|Anonymous|Category:', au): err.append(f'{h}/{cid}-{n} R11 署名栏乱码「{au}」')
            _m = pl.get(f'{cid}-{n}', {})
            if re.match(r'^(Public domain|PD)', lic) and au in ('佚名', '', 'na') and not (_m.get('credit') or '').strip():
                warn.append(f'{h}/{cid}-{n} R12 公有领域照片署名佚名且 Commons 无来源说明：确认文物名与图一致（古抄本页的忠实翻拍可留），不一致或认不出的撤下')
            if lic.startswith('授权未明'):
                if lic != '授权未明，非商用使用': err.append(f'{h}/{cid}-{n} R9 授权不清必须原样写「授权未明，非商用使用」，现为「{lic}」')
                if not r.get('sourceUrl') or au in ('佚名', '', 'na'): err.append(f'{h}/{cid}-{n} R9 授权未明的照片必须有作者/馆藏署名和出处链接')
                continue
            if not re.match(r'^(Public domain|PD|CC0)', lic) and (au in ('佚名', '', 'na') or re.search(r'uploader|User:|^CNG$|No machine-readable', au)):
                err.append(f'{h}/{cid}-{n} R1 要求署名的授权（{lic}）但作者是「{au}」')
            if re.match(r'^(Public domain|PD)', lic) and '依' not in lic and 'Commons' not in lic:
                err.append(f'{h}/{cid}-{n} R2 公有领域缺「依 Commons 判定」')
            m = pl.get(f'{cid}-{n}', {})
            meta = cache.get(m.get('file', ''), {})
            text = ' '.join([meta.get('desc', ''), meta.get('credit', ''), m.get('credit', ''), m.get('file', '')])
            if m.get('file', '').startswith('File:') and FAC.search(text) and not FAC_OK.search(r['captionZh'] + c.get('dims', '')):
                err.append(f'{h}/{cid}-{n} R4 来源描述疑似影印/图版/临摹（{FAC.search(text).group()}），图注没交代')
            if WM.search(text): warn.append(f'{h}/{cid}-{n} R5 来源里有「{WM.search(text).group()}」，请肉眼复看水印')
            f = m.get('file', '')
            if f:
                if f in seen and seen[f] != cid: err.append(f'{h}/{cid}-{n} R7 与 {seen[f]} 重复使用同一张图')
                seen[f] = cid
if len(sys.argv) == 1:  # 全量：另外把不归本工具链管的老展馆（已发布的静态包）也过一遍 R10
    _old = []
    for _p in sorted(glob.glob(f'{ROOT}/public/data/packs/archaeology/*.json')):
        _d = json.load(open(_p, encoding='utf8'))
        if not isinstance(_d, dict) or 'cityId' not in _d or 'cards' not in _d or _d['cityId'] in HALLS: continue
        for _c in _d['cards']:
            _old.append(dict({k: v for k, v in _c.items() if isinstance(v, str)}, id=f"{_d['cityId']}/{_c.get('id', '')}"))
    _f = sorted({k for c in _old for k in c if k not in ('id', 'imageUrl')})
    for (qid, qf, qt, qrefs, why) in quotes.check(_old, _f):
        err.append(f'{qid}.{qf} R10 引号经文与和合本不符（{"、".join(qrefs)}）：「{qt[:40]}」{why}')
if noapi: print(f'提示 {len(noapi)} 张卡没有官方接口来源（Commons/网页/剑桥/沃尔特斯等），说明与馆方原始记录需人工对页面核对')
for w in warn: print('警告', w)
for e in err: print('错误', e)
print(f'[check_collect] {len(HALLS)} 馆，错误 {len(err)}，警告 {len(warn)}')
sys.exit(1 if err else 0)

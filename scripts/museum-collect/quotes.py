"""经文引文核对（check_collect.py R10 用）：说明文字里「“……”（书 章:节）」形式的引号经文，必须是和合本原文的片段。"""
import re, json, subprocess, os
HERE = os.path.dirname(os.path.abspath(__file__))
BOOK = r'(?:撒上|撒下|王上|王下|代上|代下|帖前|帖后|提前|提后|彼前|彼后|约一|约二|约三|林前|林后|[创出利民申书士得拉尼斯伯诗箴传歌赛耶哀结但何珥摩俄拿弥鸿哈番该亚玛太可路约徒罗加弗腓西多门来雅犹启])'
REF = re.compile(r'(?:(' + BOOK + r')\s*)?(\d+):(\d+)(?:[–-](\d+))?')
QUOTE = re.compile(r'“([^“”]{2,})”\s*（([^）]*)）')
PUNCT = re.compile(r'[，。；：？！、“”‘’（）()\s…·—「」『』,.;:?!]')
NOTE = re.compile(r'〔[^〕]*〕')
def norm(s): return PUNCT.sub('', NOTE.sub('', s))
def refs_in(tail):
    out, book = [], None
    for m in REF.finditer(tail):
        if m.group(1): book = m.group(1)
        if not book: continue
        a, b = m.group(3), m.group(4)
        out.append(f'{book} {m.group(2)}:{a}' + (f'–{b}' if b else ''))
    return out
def collect(cards, fields):
    """返回 [(card_id, field, quote, [refs])]。引号后紧跟「（书 章:节）」的那句要核；与它之间只隔很短叙述（如「他们说：」）的前面几句引号也一并核。"""
    items = []
    for c in cards:
        for f in fields:
            t = c.get(f, '') or ''
            for m in QUOTE.finditer(t):
                rs = refs_in(m.group(2))
                if not rs: continue
                items.append((c['id'], f, m.group(1), rs))
                end = m.start()
                while True:  # 往前找紧挨着的引号
                    pm = None
                    for q in re.finditer(r'“([^“”]{2,})”', t[:end]):
                        pm = q
                    if not pm or end - pm.end() > 14 or '）' in t[pm.end():end] or '。' in t[pm.end():end].replace('”', ''): break
                    items.append((c['id'], f, pm.group(1), rs)); end = pm.start()
    return items
def verse_texts(refs):
    p = subprocess.run(['node', os.path.join(HERE, 'cuvplain.mjs')], input='\n'.join(sorted(set(refs))), capture_output=True, text=True)
    return json.loads(p.stdout)
def check(cards, fields):
    items = collect(cards, fields)
    vt = verse_texts([r for it in items for r in it[3]])
    bad = []
    for cid, f, q, rs in items:
        texts = [vt.get(r) for r in rs]
        if any(t is None for t in texts): bad.append((cid, f, q, rs, '经文位置取不到')); continue
        whole = norm(''.join(texts))
        segs = [s for s in re.split(r'…+|\.{3,}', q) if norm(s)]
        for s in segs:
            if norm(s) not in whole:
                bad.append((cid, f, q, rs, '与和合本不符')); break
    return bad

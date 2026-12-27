#!/usr/bin/env python3
"""给博物馆里没有作者的图（museumVisuals.json 的 heroImageUrl / imageUrl，非实物照片）回填来源（O-70，D-579）。

用法：python3 scripts/backfill-museum-image-sources.py <sprint-raw 目录>
  <sprint-raw 目录> 是本机原图目录（assets-source/sprint-raw，不进库），读它的 manifest.jsonl 与 queue-3x4.json；
  提示词另从 scripts/gen-art-api.mjs（重画与精修批）里读。
写出：
  - src/data/archaeology/museumVisuals.json 的顶层 imageSources（按图片路径索引的短记录，界面用）
  - docs/art-records/museum-images-sources.json（含逐张提示词全文，原样存档）
可重复跑；没有记录的写「来源未记录」，不补编。
"""
import json, re, subprocess, sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
RAW = Path(sys.argv[1]) if len(sys.argv) > 1 else None
if not RAW or not RAW.is_dir():
    sys.exit('用法：python3 scripts/backfill-museum-image-sources.py <sprint-raw 目录>')

VIS_PATH = ROOT / 'src/data/archaeology/museumVisuals.json'
REC_PATH = ROOT / 'docs/art-records/museum-images-sources.json'
vis = json.loads(VIS_PATH.read_text())

# 1. 需要标注的图：展馆头图、展品配图（不含实物照片：照片有作者，走原有署名）
photo_urls = {p['url'] for c in vis['cards'].values() for p in c.get('referencePhotos', [])}
users = {}
for cid, v in vis['cities'].items():
    u = v.get('heroImageUrl')
    if u and u not in photo_urls:
        users.setdefault(u, []).append(f'hero:{cid}')
for cid, v in vis['cards'].items():
    u = v.get('imageUrl')
    if u and not v.get('leadIsPhoto') and u not in photo_urls:
        users.setdefault(u, []).append(f'card:{cid}')

# 2. 原始记录
manifest = {}
for line in (RAW / 'manifest.jsonl').read_text().splitlines():
    r = json.loads(line)
    manifest.setdefault(r['id'], []).append(r)
queue = {i['id']: i for i in json.loads((RAW / 'queue-3x4.json').read_text())['items']}
js = (ROOT / 'scripts/gen-art-api.mjs').read_text()
script_prompts = {}  # id -> (wave, prompt)，同 id 以后出现的（polish41）为准
for m in re.finditer(r"id: '(\w+)',\s*wave: '(\w+)',\s*category: '\w+',\s*backdrop: '[^']*',\s*prompt:\s*'((?:[^'\\]|\\.)*)'", js):
    script_prompts[m.group(1)] = (m.group(2), m.group(3).replace("\\'", "'"))

def git_last(path):
    out = subprocess.run(['git', 'log', '-1', '--format=%h|%ad|%s', '--date=short', '--', path],
                         capture_output=True, text=True, cwd=ROOT).stdout.strip()
    h, d, s = out.split('|', 2)
    return {'commit': h, 'date': d, 'subject': s}

# 3. 逐张判定（人工查证结果写在这里，依据见 docs/MUSEUM-IMAGE-SOURCES.md）
SELF_RENDER = {'temple_herod'}   # 2026-12-12 起换成地图里同一个 3D 圣殿模型的渲染（D-385/D-386）
ANTIGRAVITY = {'bronze_sea_oxen', 'golden_incense_altar', 'prop_millstone', 'prop_winepress_vat',
               'vehicle_caravan_packs', 'vehicle_siege_ram', 'vessel_roman_grain_ship'}
# 入库后换过图、换图时的出图工具没有记录的
REPLACED_UNRECORDED = {'corinth_bema_seat'}
INGEST_NOTE = {
    'genesis': '2026-12-02 至 12-06 创世记地标与场景批',
    'world': '2026-12-02 世界奇观建筑批',
    'scenes': '2026-12-03 场景立牌批',
    'props': '2026-12-04 至 12-06 器物批',
    'buildings': '2026-12-07 耶路撒冷古城批',
}
REF_FIX = {  # 展品配图对应的经文出处（manifest 里有就用 manifest 的）
}

records = {}
for url, who in sorted(users.items()):
    stem = Path(url).stem
    folder = url.split('/')[2] if url.count('/') >= 3 else ''
    rec = {'url': url, 'usedBy': who, 'lastChange': git_last('public' + url)}
    mrows = manifest.get(stem, [])
    if stem in SELF_RENDER:
        rec.update(
            kind='render3d', generated=False, generator='本项目 3D 圣殿模型渲染（scripts/visual-spec/render-museum-sprite.py）',
            generatedAt='2026-12-12', provenance='recorded', basis='own-3d-model',
            basisZh='用地图里同一个 3D 圣殿模型按固定机位渲染（只显示圣殿本体，透明底）；模型依据考据标准 herod_temple，不是遗址照片。',
            creditZh='本馆 3D 模型渲染图',
            retouchZh='换图前原是 2026-12-06 出的生成图，被这张渲染图取代。')
    elif stem in ANTIGRAVITY:
        m = mrows[0]
        rec.update(
            kind='generated', generated=True, generator='Antigravity 内置图像生成工具（Google，具体型号未记录）',
            generatedAt='2026-12-06', provenance='basis-unrecorded', basis='name-and-ref',
            basisZh=f'按器物名称和经文出处（{m.get("ref","")}）出图；提示词没有保存，也没有记录参考图，不是实物照片。',
            creditZh='生成的示意图', retouchZh='出图后抠掉底色、压成 WebP。',
            sourceFileName=Path(m['src']).name)
    elif stem in REPLACED_UNRECORDED:
        rec.update(
            kind='unrecorded', provenance='source-unrecorded',
            basisZh='2026-12-21 为 3D 展品补画的一版（按考据把审判台画成长条高台）；出图工具、提示词与参考图没有留下记录，不是遗址照片。',
            creditZh='示意图 · 来源未记录')
    elif any(r.get('mode') in ('queue', 'rework', 'polish41') for r in mrows):
        last = [r for r in mrows if r.get('mode') in ('queue', 'rework', 'polish41')][-1]
        qi = queue.get(stem)
        if last['mode'] in ('rework', 'polish41') and stem in script_prompts:
            wave, prompt = script_prompts[stem]
            ref = qi['ref'] if qi else (manifest[stem][0].get('ref') or '')
            zh = qi['zh'] if qi else ''
        else:
            wave, prompt = last.get('wave', 'queue'), qi['prompt']
            ref, zh = qi['ref'], qi['zh']
        refpart = f'（{ref}）' if ref else ''
        rec.update(
            kind='generated', generated=True, generator=last['model'], generatedAt=last['ts'][:10],
            provenance='recorded', basis='prompt-text', wave=wave,
            basisZh=f'按{("「"+zh+"」") if zh else "这件展品"}和经文出处{refpart}写成的英文描述生成；没有用参考图、遗址照片或考古报告。',
            creditZh='生成的示意图', retouchZh='出图后抠掉底色、压成 WebP。',
            prompt=prompt, negativeNotes=(qi or {}).get('negativeNotes', ''))
        if stem == 'jericho_fallen_walls':
            rec['noteZh'] = '线上用的是 2026-12-06 第一版；本机原图目录里 12-13 另有一版重画（画法不同），没有上线。'
    else:
        note = INGEST_NOTE.get(folder, '')
        rec.update(
            kind='unrecorded', provenance='source-unrecorded',
            basisZh='不是遗址照片；出图工具、提示词和参考图都没有留下记录。' + ('库里这张图最近一次入库或更换在' + rec['lastChange']['date'] + '。'),
            creditZh='示意图 · 来源未记录')
        if stem == 'stone_water_jar':
            rec['basisZh'] = '按 ART-BATCH-JOHN-1 第 7 项的文字要求（约 2:6，浅色石灰岩手凿石缸）出图；出图工具与提示词没有留下记录，不是实物照片。'
    records[url] = rec

# 4. 写回
short = {}
for url, r in records.items():
    s = {k: r[k] for k in ('kind', 'generated', 'generator', 'generatedAt', 'provenance', 'basis', 'basisZh', 'creditZh', 'retouchZh', 'noteZh') if k in r}
    short[url] = s
vis['imageSources'] = short
VIS_PATH.write_text(json.dumps(vis, ensure_ascii=False, indent=2) + '\n')
REC_PATH.parent.mkdir(parents=True, exist_ok=True)
REC_PATH.write_text(json.dumps({'note': '博物馆无作者图来源记录（O-70，D-579）。提示词原样取自 queue-3x4.json 与 scripts/gen-art-api.mjs，不手改。',
                                'count': len(records), 'items': records}, ensure_ascii=False, indent=2) + '\n')
from collections import Counter
print(len(records), Counter((r['kind'], r['provenance']) for r in records.values()))

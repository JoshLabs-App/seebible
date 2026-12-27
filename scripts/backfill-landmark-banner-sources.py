#!/usr/bin/env python3
"""
给 137 张地点横幅图（public/banners/landmarks/<id>.webp）回填来源字段。

只照出图记录写，不补编依据。记录在本机原图目录（不进库）：
  assets-source/sprint-raw/queue-art-wave2.json          每张的提示词
  assets-source/sprint-raw/manifest-wave2-art.jsonl      每张的落盘时间
  assets-source/sprint-raw/_qa/wave2-audit-report.json   看图审核结果
  assets-source/sprint-raw/_qa/wave2-fix-queue.json      裁边清单
  assets-source/sprint-raw/_qa/wave2-fix-round2.json     第二轮重画的提示词
出图模型写死在 scripts/gen-wave2-art.mjs（gemini-nano-banana-2.1，只传文字提示词，没有传参考图）。

用法：python3 scripts/backfill-landmark-banner-sources.py <sprint-raw 目录>
产出：
  public/data/packs/bible-landmarks-encyclopedia.json  每处地点新增 banner 字段（其余字段原样）
  docs/art-records/landmark-banners-wave2.json         逐张提示词与审核记录的存档
"""
import json
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
RAW = Path(sys.argv[1])
QA = RAW / '_qa'
PACK = ROOT / 'public/data/packs/bible-landmarks-encyclopedia.json'
HOME = ROOT / 'src/data/archaeology/museumHome.json'
ARCHIVE = ROOT / 'docs/art-records/landmark-banners-wave2.json'

MODEL = 'gemini-nano-banana-2.1'
BASIS_ENTRY = '按出图当时本条目的「地理」「历史」两段文字生成；没有用参考图、遗址照片或考古报告。'
BASIS_SHORT = '按地名、时代和地形的一句简短描述生成；没有用参考图、遗址照片或考古报告。'
EDIT_TRIM = '生成后四边裁掉一圈，去掉角落里模型画出的仿签名笔迹。'
EDIT_REDRAW_SAME = '第一版右下角有涂抹，按同一提示词重画过一次。'
EDIT_REDRAW_RABBAH = '第一版城外画了中世纪的投石机，与铁器时代不符，改写提示词重画过一次。'
# 本馆首页不摆的 4 张，原因照 museumHome.json 的说明
ISSUE_FACE = '画面里画了耶稣正脸，本馆首页不摆这张。'
ISSUE_RUINS = '画成了后来的残柱，不是当时的样子，本馆首页不摆这张。'


def load(p):
    return json.loads(Path(p).read_text(encoding='utf-8'))


queue = {i['id']: i for i in load(RAW / 'queue-art-wave2.json')['items'] if i['group'] == 's3b'}
manifest = {}
for line in (RAW / 'manifest-wave2-art.jsonl').read_text(encoding='utf-8').splitlines():
    if line.strip():
        rec = json.loads(line)
        if rec['id'].startswith('lm_'):
            manifest.setdefault(rec['id'], []).append(rec['ts'])
audit = {r['id']: r for r in load(QA / 'wave2-audit-report.json')['results'] if r['id'].startswith('lm_')}
trimmed = {i for i in load(QA / 'wave2-fix-queue.json')['trimmedIds'] if i.startswith('lm_')}
round2 = {i['id']: i for i in load(QA / 'wave2-fix-round2.json') if i['id'].startswith('lm_')}
excluded = load(HOME)['sceneExcluded']

text = PACK.read_text(encoding='utf-8')
pack = json.loads(text)
archive = []
for lm in pack['landmarks']:
    lid = lm['id']
    qid = f'lm_{lid}'
    # 后来重画过的图另有记录（docs/art-records/landmark-banners-redraw-*.json）：banner 不覆盖，第一版的存档照留
    redone = lm.get('banner', {}).get('generator') not in (None, MODEL)
    if not (ROOT / 'public/banners/landmarks' / f'{lid}.webp').exists():
        raise SystemExit(f'缺图: {lid}')
    q, runs = queue.get(qid), manifest.get(qid)
    if (not q or not runs) and redone:
        continue
    if not q or not runs:
        # 没有出图记录的不猜
        lm['banner'] = {
            'url': f'/banners/landmarks/{lid}.webp',
            'provenance': 'source-unrecorded',
            'creditZh': '来源未记录',
        }
        continue
    redrawn = qid in round2
    banner = {
        'url': f'/banners/landmarks/{lid}.webp',
        'captionZh': f'{lm["zh"]}复原示意图',
        'generated': True,
        'generator': MODEL,
        'generatedAt': runs[-1][:10],
        'provenance': 'recorded',
        'basis': 'place-description' if redrawn else 'entry-text',
        'basisZh': BASIS_SHORT if redrawn else BASIS_ENTRY,
        'creditZh': 'AI 生成示意图',
    }
    if redrawn:
        banner['retouchZh'] = EDIT_REDRAW_RABBAH
    elif qid in trimmed:
        banner['retouchZh'] = EDIT_TRIM
    elif len(runs) > 1:
        banner['retouchZh'] = EDIT_REDRAW_SAME
    if lid in excluded:
        banner['knownIssueZh'] = ISSUE_RUINS if lid == 'ke_persepolis' else ISSUE_FACE
    if not redone:
        lm['banner'] = banner
    a = audit.get(qid, {})
    archive.append({
        'id': lid,
        'file': f'public/banners/landmarks/{lid}.webp',
        'model': MODEL,
        'savedAtUtc': runs,
        'prompt': q['prompt'],
        **({'redrawPrompt': round2[qid]['prompt']} if redrawn else {}),
        'firstAudit': {'pass': a.get('pass'), 'reason': a.get('reason', '')},
        'trimmed': qid in trimmed,
    })

PACK.write_text(json.dumps(pack, ensure_ascii=False, indent=2) + ('\n' if text.endswith('\n') else ''), encoding='utf-8')
ARCHIVE.write_text(json.dumps({
    '_说明': '137 张地点横幅图的出图存档（Wave 2，2026-12-06 至 07）。由 scripts/backfill-landmark-banner-sources.py 从本机原图目录的记录抄出，原样保存，不手改。'
            'prompt 是当时发给模型的全文（只有文字，没有参考图）；savedAtUtc 是每次落盘的时间，两条表示重画过；'
            'firstAudit 是 gemini-flash-latest 第一次看图审核的结果；trimmed 表示裁过边去仿签名。',
    'script': 'scripts/gen-wave2-art.mjs',
    'queueBuilder': 'scripts/build-wave2-queues.py',
    'count': len(archive),
    'items': archive,
}, ensure_ascii=False, indent=1) + '\n', encoding='utf-8')
print(f'已回填 {len(pack["landmarks"])} 处，存档 {len(archive)} 张')

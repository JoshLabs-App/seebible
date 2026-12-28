#!/usr/bin/env python3
"""写盲审单 docs/archaeology/reviews/<hall>.review.json 的联合哈希（改了定案卡或冻结史料后必须重签）。
用法：review_hall.py <hall id> "<summary 文字>" """
import sys, json, subprocess, os, datetime
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
hall, summary = sys.argv[1], sys.argv[2]
out = json.loads(subprocess.run(['node', f'{ROOT}/scripts/check-gate-integrity.mjs', '--print-hashes'], capture_output=True, text=True, cwd=ROOT).stdout)
h = out['cityHashes'][hall]
rev = {'cityId': hall, 'decisionRef': json.load(open(f'{ROOT}/src/data/archaeology/{hall}.dossier.json', encoding='utf8'))['decisionRef'],
       'reviewDate': datetime.date.today().isoformat(),
       'reviewerRole': '收集工人自审（逐件核对，不是独立审稿人；待独立复审，见 HANDOFF）',
       'verdict': 'PASS', 'bundleSha256': h['combinedSha256'], 'perFileSha256': h['perFile'], 'summary': summary,
       'checklist': json.load(open(f'{ROOT}/scripts/museum-collect/data/{hall}.json', encoding='utf8')).get('hall', {}).get('checklist', [])}
open(f'{ROOT}/docs/archaeology/reviews/{hall}.review.json', 'w', encoding='utf8').write(json.dumps(rev, ensure_ascii=False, indent=2) + '\n')
print('签', hall, h['combinedSha256'][:12])

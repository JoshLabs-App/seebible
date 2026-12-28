#!/bin/sh
# 一座馆建好后的收尾：登记 → 签盲审单 → 打包 → 小图 → 校验。用法：finish_hall.sh <馆> "<机位 lat,lon,zoom,eraId,bookId,chapter,说明>" "<盲审摘要>"
set -e
cd "$(dirname "$0")/../.."
PY=/opt/homebrew/opt/python@3.14/bin/python3.14
python3 scripts/museum-collect/register_hall.py "$1" "$2" 2>/dev/null
python3 scripts/museum-collect/check_collect.py "$1"
python3 scripts/museum-collect/review_hall.py "$1" "$3"
npm run museum:pack 2>&1 | tail -1
$PY scripts/make-museum-thumbs.py | tail -1
node scripts/check-archaeology-sources.mjs 2>&1 | tail -6
node scripts/check-gate-integrity.mjs 2>&1 | tail -2 | cut -c1-160

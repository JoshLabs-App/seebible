#!/usr/bin/env python3
"""把一座新专题馆登记进各处清单（幂等）：check-archaeology-sources、check-gate-integrity、gen-museum-packs、museumSiteCameras。
用法：register_hall.py <hall id> "<lat,lon,zoom,eraId,bookId,chapter,中文说明>" """
import sys, json, re, os
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
hall, cam = sys.argv[1], sys.argv[2].split(',')
dos = json.load(open(f'{ROOT}/src/data/archaeology/{hall}.dossier.json', encoding='utf8'))
eras = list(dos['museumProfile']['eraOverviews'].keys())
def edit(rel, fn):
    p = f'{ROOT}/{rel}'; s = open(p, encoding='utf8').read(); n = fn(s)
    if n != s: open(p, 'w', encoding='utf8').write(n); print('改', rel)
def a(s):
    if f"  {hall}: [" not in s:
        s = s.replace("  egypt_goshen: ['e_sojourn', 'e_exodus', 'e_kingdom'],\n", "  egypt_goshen: ['e_sojourn', 'e_exodus', 'e_kingdom'],\n  " + hall + ": [" + ', '.join(f"'{e}'" for e in eras) + "],\n")
    if f"'{hall}'" not in s.split('EXHIBITS_ONLY_HALLS = new Set([')[1].split(']')[0]:
        s = re.sub(r"(EXHIBITS_ONLY_HALLS = new Set\(\[[^\]]*)\]", lambda m: m.group(1) + f", '{hall}']", s, 1)
    if f"'{hall}'" not in s.split('THEME_HALLS = new Set([')[1].split(']')[0]:
        s = re.sub(r"(THEME_HALLS = new Set\(\[[^\]]*)\]", lambda m: m.group(1) + f", '{hall}']", s, 1)
    return s
edit('scripts/check-archaeology-sources.mjs', a)
def g(s):
    if f"  {hall}: [" in s: return s
    return s.replace("};\n\nfunction computeBundleSha256", f"  {hall}: [\n    'src/data/archaeology/{hall}.dossier.json',\n    'docs/sources-frozen/{hall}/manifest.json',\n  ],\n}};\n\nfunction computeBundleSha256")
edit('scripts/check-gate-integrity.mjs', g)
def m(s):
    if f"'{hall}'," in s: return s
    return s.replace("    'egypt_goshen',\n", f"    'egypt_goshen',\n    '{hall}',\n", 1)
edit('scripts/gen-museum-packs.mjs', m)
def c(s):
    if f"  {hall}:" in s.split('const CARD_DETAIL_CAMERAS')[0]: return s
    lat, lon, zoom, era, book, ch, label = cam
    line = f"  {hall}: {{ lat: {lat}, lon: {lon}, zoom: {zoom}, pitch: 30, bearing: 0, eraId: '{era}', bookId: '{book}', chapter: {ch}, eraLabel: '{label}' }},\n"
    return s.replace("};\n\n/** 展品近景机位", line + "};\n\n/** 展品近景机位", 1)
edit('src/data/archaeology/museumSiteCameras.ts', c)

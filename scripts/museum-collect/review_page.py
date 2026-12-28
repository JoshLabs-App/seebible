#!/usr/bin/env python3
"""生成给 JOSHUA 过目的预览页 docs/museum-collection-review/index.html：每件新入库的展品、照片、来源链接、作者与授权，以及拒收清单。
用法：python3 scripts/museum-collect/review_page.py（图片用相对路径，直接双击打开，或在仓库根目录 python3 -m http.server 后访问 /docs/museum-collection-review/）"""
import json, os, html
ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
HALLS = ['manuscripts_codices', 'near_east_records', 'seals_coins_finds', 'rome_early_church', 'sites_excavations', 'byzantine_holy_land', 'ritual_traditions']
vis = json.load(open(f'{ROOT}/src/data/archaeology/museumVisuals.json', encoding='utf8'))
rej = json.load(open(f'{ROOT}/scripts/museum-collect/data/rejected.json', encoding='utf8'))
e = html.escape
out, total, photos, lic = [], 0, 0, {}
for h in HALLS:
    d = json.load(open(f'{ROOT}/src/data/archaeology/{h}.dossier.json', encoding='utf8'))
    mp = d['museumProfile']
    out.append(f'<h2>{e(d["nameZh"])} <span class="en">{e(d["nameEn"])}（{len(mp["cards"])} 件）</span></h2><p class="m">{e(mp["summaryZh"])}</p>')
    for c in mp['cards']:
        total += 1
        ph = vis['cards'][c['id']]['referencePhotos']
        photos += len(ph)
        imgs = ''
        for p in ph:
            lic[p['license']] = lic.get(p['license'], 0) + 1
            imgs += (f'<figure><a href="../../public{p["url"]}"><img loading="lazy" src="../../public{p["url"]}"></a><figcaption>{e(p["captionZh"])}<br>'
                     f'作者：{e(p["author"])}<br>授权：<a href="{e(p["licenseUrl"])}">{e(p["license"])}</a><br><a href="{e(p["sourceUrl"])}">原图出处（Commons）</a></figcaption></figure>')
        kv = c['keyVerse']
        out.append(f'<div class="row"><h3>{e(c["nameZh"])}</h3><div class="en">{e(c["nameEn"])} · {e(c["category"])} · 确定度：{e(c["certainty"])} · 时代：{e(mp["eraOverviews"][c["eraPhases"][0]]["titleZh"])}</div>'
                   f'<div class="ph">{imgs}</div>'
                   f'<p><b>是什么</b>：{e(c["archaeologySummary"])}</p><p><b>发现</b>：{e(c["discovery"])}</p><p><b>现藏</b>：{e(c["nowAt"])}</p>'
                   f'<p><b>与经文</b>：{e(c["scriptureLink"])}</p><p><b>争议</b>：{e(c["debate"])}</p>'
                   f'<p class="m"><b>代表经文</b> {e(kv["ref"])}：{e(kv["textZh"])}<br>相关经文：{e("；".join(c["scriptureRefs"]))}'
                   + (f' · 出土地坐标 {c["coordinates"]["lat"]}, {c["coordinates"]["lon"]}' if c.get('coordinates') else '') + '</p></div>')
rejhtml = ''.join(f'<tr><td>{e(r["hall"])}</td><td>{e(r["item"])}</td><td>{e(r["reason"])}</td></tr>' for r in rej)
css = ':root{--bg:#faf8f4;--fg:#222;--mut:#666;--card:#fff;--bd:#ddd}@media(prefers-color-scheme:dark){:root{--bg:#181818;--fg:#eee;--mut:#aaa;--card:#242424;--bd:#444}}body{background:var(--bg);color:var(--fg);font:15px/1.6 system-ui,sans-serif;margin:0;padding:16px;max-width:1100px;margin:auto}h1{font-size:22px}h2{margin-top:36px;border-bottom:1px solid var(--bd);padding-bottom:4px}table{border-collapse:collapse;width:100%}td,th{border:1px solid var(--bd);padding:4px 8px;text-align:left;vertical-align:top}.row{background:var(--card);border:1px solid var(--bd);border-radius:8px;padding:12px;margin:12px 0}.row h3{margin:0 0 2px;font-size:17px}.en,.m{color:var(--mut);font-size:13px}.ph{display:flex;flex-wrap:wrap;gap:12px;margin:8px 0}figure{margin:0;width:230px}figure img{width:100%;height:170px;object-fit:contain;background:#8882;border-radius:4px}figcaption{font-size:12px;color:var(--mut)}a{color:inherit}p{margin:6px 0}'
page = (f'<!doctype html><html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>博物馆新入库预览（首批）</title><style>{css}</style></head><body>'
        f'<h1>博物馆新入库预览（首批，待 JOSHUA 过目）</h1><p class="m">共 {total} 件，照片 {photos} 张，分 5 座新馆。照片全部来自维基共享资源（Wikimedia Commons），都是真实文物或真实馆藏的照片，没有 AI 生成图；授权只收 CC0、公有领域、CC BY、CC BY-SA，每张都记了作者、授权和原图出处。'
        f'授权分布：{"、".join(f"{k} {v} 张" for k, v in sorted(lic.items(), key=lambda x: -x[1]))}。盲审单目前是收集工人自审，待独立复审。</p>'
        + ''.join(out) + f'<h2>未入库及原因（{len(rej)} 项）</h2><table><tr><th>馆</th><th>候选</th><th>原因</th></tr>{rejhtml}</table></body></html>')
os.makedirs(f'{ROOT}/docs/museum-collection-review', exist_ok=True)
open(f'{ROOT}/docs/museum-collection-review/index.html', 'w', encoding='utf8').write(page)
print('生成', total, '件', photos, '张照片', lic)

#!/usr/bin/env python3
"""
章节场景大画面合理性门禁（D-492）：逐个卡带 public/data/tableaux/*.json、逐段经文自动核对。

能自动查的项（其余靠 docs/STAGE-PLAY-GUIDE.md 第 9 节的审片清单人工逐条看）：
1. 卡带结构：图层 id 唯一、图片存在；有与地图衔接的 anchor；经文段从 1 节起连续不重叠；show / set / focus / labels 指向存在的图层；
   标签所在图层在这一段可见；写了地点说明；src/data/tableaux.ts 登记与卡带文件一一对应。
2. 同比例：带人物抽样（figures）的图层，按这一段的位移缩放后，身高必须符合卡带的统一地面透视
   身高 = ground.a ×（脚 − ground.h0），误差 ±20%。摩西和众人站在同一地面就一样大。
3. 脚落地：人物的脚必须踩在这一段可见的「地面」层（seabed / far / bank 等 surface='ground'）上，
   不能悬在空中，也不能站在「水面」层（surface='water'）上。
4. 前后遮挡：两个物体层（非天空、非地面、非光影）在画面上有不透明像素重叠时，离观者远的
   （底边更靠上，水墙等可用 base 指定落地线）必须先画、被近的盖住；远的盖住近的就报错。
5. 主事件不被挡：每段 focus 图层的不透明像素被后画的层盖住不得超过 30%。
6. 各种屏幕：手机竖屏、iPad 竖屏 / 横屏、电脑横屏，按各自的镜头推近算，主事件的重心要落在顶部经文字幕
   和段名框之间、不出左右边；画面两侧不能露出图层以外的空白（宽屏要铺满，不留黑边）。
7. 页面控件（D-493）：大画面打开时仍可见的顶部栏、顶部经文字幕、播放坞、底栏和段名框（位置照抄 CSS，
   见 scripts/tableau/tableau_geom.py 的 page_controls）互不重叠；每个名字标签不压到它们，也不出屏。

用法：python3 scripts/check-tableaux.py [卡带.json ...]（不给参数就查全部）
"""

from __future__ import annotations

import json
import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

sys.path.insert(0, str(Path(__file__).resolve().parent / 'tableau'))
from tableau_geom import SCREENS, free_band, label_rect, overlaps, page_controls, to_screen  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
TABLEAU_DIR = ROOT / 'public' / 'data' / 'tableaux'
REGISTRY = ROOT / 'src' / 'data' / 'tableaux.ts'

RES = 0.004            # 世界网格一格 = 0.004 H
GX0, GX1, GY0, GY1 = -0.9, 0.9, -0.25, 1.25
SCALE_TOL = (0.8, 1.25)
OVERLAP_MIN = 0.0004   # 重叠面积（H²）超过它才算真遮挡
ORDER_SLACK = 0.03     # 落地线相差不到它当作同一深度
FOCUS_COVER_MAX = 0.30

_alpha_cache: dict[str, np.ndarray] = {}


def load_alpha(src: str) -> np.ndarray:
    if src not in _alpha_cache:
        im = Image.open(ROOT / 'public' / src.lstrip('/')).convert('RGBA')
        _alpha_cache[src] = np.asarray(im.getchannel('A'), dtype=np.float32) / 255.0
    return _alpha_cache[src]


def world_box(layer: dict, st: dict):
    x0, y0, x1, y1 = layer['box']
    s = st.get('s', 1.0)
    ox, oy = (x0 + x1) / 2, y1
    tx, ty = st.get('x', 0.0), st.get('y', 0.0)
    return (ox + (x0 - ox) * s + tx, oy + (y0 - oy) * s + ty, ox + (x1 - ox) * s + tx, oy + (y1 - oy) * s + ty)


def transform_pt(layer: dict, st: dict, x: float, y: float):
    x0, _, x1, y1 = layer['box']
    s = st.get('s', 1.0)
    ox, oy = (x0 + x1) / 2, y1
    return ox + (x - ox) * s + st.get('x', 0.0), oy + (y - oy) * s + st.get('y', 0.0)


def grid_shape():
    return int(round((GY1 - GY0) / RES)), int(round((GX1 - GX0) / RES))


def raster(layer: dict, st: dict) -> np.ndarray:
    """把图层（按本段位移缩放）的不透明度画进世界网格。光影层不参与。"""
    gh, gw = grid_shape()
    out = np.zeros((gh, gw), dtype=np.float32)
    if 'src' not in layer:
        return out
    bx0, by0, bx1, by1 = world_box(layer, st)
    c0, r0 = int(round((bx0 - GX0) / RES)), int(round((by0 - GY0) / RES))
    c1, r1 = int(round((bx1 - GX0) / RES)), int(round((by1 - GY0) / RES))
    w, h = c1 - c0, r1 - r0
    if w <= 0 or h <= 0:
        return out
    a = Image.fromarray((load_alpha(layer['src']) * 255).astype(np.uint8)).resize((w, h), Image.BILINEAR)
    a = np.asarray(a, dtype=np.float32) / 255.0
    rr0, cc0 = max(0, r0), max(0, c0)
    rr1, cc1 = min(gh, r1), min(gw, c1)
    if rr1 <= rr0 or cc1 <= cc0:
        return out
    out[rr0:rr1, cc0:cc1] = a[rr0 - r0:rr1 - r0, cc0 - c0:cc1 - c0]
    return out


def alpha_at(grid: np.ndarray, x: float, y: float) -> float:
    gh, gw = grid.shape
    c, r = int((x - GX0) / RES), int((y - GY0) / RES)
    if 0 <= r < gh and 0 <= c < gw:
        return float(grid[r, c])
    return 0.0


def base_line(layer: dict, st: dict) -> float:
    if 'base' in layer:
        return transform_pt(layer, st, 0.0, layer['base'])[1]
    return world_box(layer, st)[3]


def is_object(layer: dict) -> bool:
    return 'src' in layer and 'surface' not in layer and not layer['id'].lower().startswith('sky')


def inv_set(layer: dict, st: dict, wx: float, wy: float):
    """世界坐标（已含本段位移）→ 图层自身坐标，给 to_screen 用。"""
    x0, _, x1, y1 = layer['box']
    s = st.get('s', 1.0)
    ox, oy = (x0 + x1) / 2, y1
    return ox + (wx - st.get('x', 0.0) - ox) / s, oy + (wy - st.get('y', 0.0) - oy) / s


def covers_screen(layer: dict, beat: dict, W: float, H: float, sx: float, sy: float) -> bool:
    """屏幕上这一点是否落在图层（按本段与镜头摆放后的）框里，且图片在那里不透明。"""
    x0, y0, x1, y1 = layer['box']
    ax, ay = to_screen(layer, beat, W, H, x0, y0)
    bx, by = to_screen(layer, beat, W, H, x1, y1)
    if not (ax - 1 <= sx <= bx + 1 and ay - 1 <= sy <= by + 1):
        return False
    a = load_alpha(layer['src'])
    c = min(a.shape[1] - 1, max(0, int((sx - ax) / max(1e-6, bx - ax) * a.shape[1])))
    r = min(a.shape[0] - 1, max(0, int((sy - ay) / max(1e-6, by - ay) * a.shape[0])))
    return bool(a[r, c] > 0.5)


def check_doc(path: Path, errors: list, notes: list) -> None:
    rel = path.relative_to(ROOT)
    doc = json.loads(path.read_text(encoding='utf-8'))
    layers = doc.get('layers', [])
    by_id = {l['id']: l for l in layers}
    order = {l['id']: i for i, l in enumerate(layers)}
    err = lambda msg: errors.append(f'{rel}: {msg}')

    # 1. 结构
    if len(by_id) != len(layers):
        err('图层 id 有重复')
    for l in layers:
        if 'src' in l and not (ROOT / 'public' / l['src'].lstrip('/')).exists():
            err(f"图层 {l['id']} 的图片不存在：{l['src']}")
    if not doc.get('placeNote'):
        err('缺地点说明 placeNote')
    anchor = doc.get('anchor')
    if not anchor or anchor.get('layer') not in by_id or not isinstance(anchor.get('lat'), (int, float)) \
            or not isinstance(anchor.get('lon'), (int, float)):
        err('缺与地图衔接的 anchor {lat, lon, layer, at}（打开时从地图上这一点推进画面）')
    ground = doc.get('ground')
    if not ground:
        err('缺统一地面透视 ground {a, h0}')
        return
    A, H0 = ground['a'], ground['h0']
    expect = 1
    for b in doc['beats']:
        tag = f"{b['from']}–{b['to']} 节「{b['title']}」"
        if b['from'] != expect or b['to'] < b['from']:
            err(f'{tag} 经文段不连续（应从第 {expect} 节起）')
        expect = b['to'] + 1
        for key in ('show', 'set'):
            for lid in b.get(key, {}):
                if lid not in by_id:
                    err(f'{tag} 的 {key} 指向不存在的图层 {lid}')
        if not b.get('focus'):
            err(f'{tag} 没写主事件 focus')
        for lid in b.get('focus', []):
            if lid not in by_id or b['show'].get(lid, 0) <= 0:
                err(f'{tag} 的主事件 {lid} 不存在或这段不可见')
        for lab in b.get('labels', []):
            if b['show'].get(lab['layer'], 0) <= 0:
                err(f"{tag} 的标签「{lab['text']}」所在图层 {lab['layer']} 这段不可见")
    if errors:
        return

    for b in doc['beats']:
        tag = f"{b['from']}–{b['to']} 节「{b['title']}」"
        vis = [l for l in layers if b['show'].get(l['id'], 0) > 0.05]
        st = lambda l: b['set'].get(l['id'], {})
        grids = {l['id']: raster(l, st(l)) for l in vis if 'src' in l}

        for l in vis:
            for (fx_, feet, h, kind) in l.get('figures', []):
                s = st(l).get('s', 1.0)
                x2, feet2 = transform_pt(l, st(l), fx_, feet)
                # 2. 同比例
                want = A * (feet2 - H0)
                if feet2 <= H0 + 0.01:
                    err(f'{tag} {l["id"]} 里的{kind}脚在地平线以上（y={feet2:.3f}）')
                    continue
                ratio = h * s / want
                if not SCALE_TOL[0] <= ratio <= SCALE_TOL[1]:
                    err(f'{tag} {l["id"]} 里的{kind}（脚 y={feet2:.3f}）比例不对：身高是同一地面应有的 {ratio:.2f} 倍')
                # 3. 脚落地：取先于本层画、此处不透明的最上面一层地面/水面
                under = None
                for g in vis:
                    if order[g['id']] >= order[l['id']]:
                        break
                    if 'surface' in g and alpha_at(grids[g['id']], x2, feet2 + 0.002) > 0.5:
                        under = g
                if under is None:
                    err(f'{tag} {l["id"]} 里的{kind}（x={x2:.3f}, 脚 y={feet2:.3f}）脚下没有地面，像悬在空中')
                elif under['surface'] != 'ground':
                    err(f'{tag} {l["id"]} 里的{kind}（x={x2:.3f}, 脚 y={feet2:.3f}）站在水面层 {under["id"]} 上')

        # 4. 前后遮挡
        objs = [l for l in vis if is_object(l)]
        for i, a in enumerate(objs):
            for bl in objs[i + 1:]:
                ba, bb = base_line(a, st(a)), base_line(bl, st(bl))
                if ba <= bb + ORDER_SLACK:
                    continue
                overlap = float(np.sum((grids[a['id']] > 0.5) & (grids[bl['id']] > 0.5))) * RES * RES
                if overlap > OVERLAP_MIN:
                    err(f'{tag} 远处的 {bl["id"]}（落地线 {bb:.2f}）画在近处的 {a["id"]}（{ba:.2f}）上面，'
                        f'重叠 {overlap * 1e4:.0f}（万分之 H²）：远的应先画、被近的挡住')

        # 5. 主事件不被挡
        for fid in b['focus']:
            f = by_id[fid]
            if 'src' not in f:
                continue
            fmask = grids[fid] > 0.5
            area = float(np.sum(fmask))
            if area == 0:
                err(f'{tag} 主事件 {fid} 在画面上没有像素')
                continue
            cover = np.zeros_like(fmask)
            for l in vis:
                if order[l['id']] > order[fid] and 'src' in l and l['id'] not in b['focus']:
                    cover |= grids[l['id']] > 0.5
            frac = float(np.sum(fmask & cover)) / area
            if frac > FOCUS_COVER_MAX:
                err(f'{tag} 主事件 {fid} 被后画的图层挡住 {frac:.0%}')

            # 6. 各种屏幕：主事件重心
            rows, cols = np.nonzero(fmask & ~cover)
            if len(rows):
                wy = GY0 + (rows.mean() + 0.5) * RES
                wx = GX0 + (cols.mean() + 0.5) * RES
                for key, sname, W, H in SCREENS:
                    px, py = to_screen(f, b, W, H, *inv_set(f, st(f), wx, wy))
                    y0, y1 = free_band(key, W, H, b)
                    if not (y0 <= py <= y1) or not (0 <= px <= W):
                        err(f'{tag} {sname}上主事件 {fid} 落在画面 ({px / W:.0%}, {py / H:.0%})，'
                            f'应在顶部经文字幕和段名框之间（高度 {y0 / H:.0%}–{y1 / H:.0%}）')
        # 8. 页面控件：打开时仍可见的顶部栏、经文字幕、播放坞、底栏与段名框互不重叠，名字标签不压它们、不出屏
        for key, sname, W, H in SCREENS:
            ctl = page_controls(key, W, H, b)
            hud = ctl[-1]
            for c in ctl[:-1]:
                if overlaps(hud, c, pad=0):
                    err(f'{tag} {sname}上段名框压到了{c[0]}')
            for lab in b.get('labels', []):
                l = by_id[lab['layer']]
                px, py = to_screen(l, b, W, H, lab['at'][0], lab['at'][1])
                r = label_rect(lab['text'], px, py)
                hit = [c[0] for c in ctl if overlaps(r, c)]
                if hit:
                    err(f"{tag} {sname}上标签「{lab['text']}」落在 ({px / W:.0%}, {py / H:.0%})，压到了{'、'.join(hit)}")
                elif r[0] < 8 or r[2] > W - 8 or r[1] < 0:
                    err(f"{tag} {sname}上标签「{lab['text']}」落在 ({px / W:.0%}, {py / H:.0%})，出了屏幕")
        # 9. 宽屏铺满：画面左右边缘必须有不透明的天空和地面（落在 maxAspect 以内的屏幕）
        for _key, sname, W, H in SCREENS:
            if W / H > doc.get('maxAspect', 1):
                continue
            for edge_x in (0, W):
                for frac in (0.05, 0.5, 0.95):
                    if not any(covers_screen(l, b, W, H, edge_x, frac * H) for l in vis if 'src' in l and not is_object(l)):
                        err(f'{tag} {sname}画面{"左" if edge_x == 0 else "右"}边（高度 {frac:.0%}）露出空白，宽屏要把天空、海、岸铺满')
    notes.append(f'{rel}：{len(doc["beats"])} 段、{len(layers)} 层')


def main(argv: list[str]) -> int:
    paths = [Path(p).resolve() for p in argv] or sorted(TABLEAU_DIR.glob('*.json'))
    errors: list[str] = []
    notes: list[str] = []
    if not argv:
        reg = REGISTRY.read_text(encoding='utf-8') if REGISTRY.exists() else ''
        listed = set(re.findall(r"'/data/tableaux/([^']+\.json)'", reg))
        files = {p.name for p in paths}
        for name in sorted(files - listed):
            errors.append(f'public/data/tableaux/{name} 没在 src/data/tableaux.ts 登记')
        for name in sorted(listed - files):
            errors.append(f'src/data/tableaux.ts 登记的 {name} 文件不存在')
    for p in paths:
        check_doc(p, errors, notes)
    if errors:
        print(f'[check-tableaux] 不通过（{len(errors)} 处）：')
        for e in errors:
            print('  -', e)
        return 1
    print('[check-tableaux] 通过：' + '；'.join(notes or ['没有大画面卡带']))
    return 0


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))

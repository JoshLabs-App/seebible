#!/usr/bin/env python3
"""
场景大画面离线预览：按卡带 JSON 与网页同一套摆放规则，把每段经文的画面拼成一张审片表。

和 src/features/seamless/tableau/ 里的渲染规则一致：
  图层框 box=[x0,y0,x1,y1]（单位 H，x 从中线起算）；set 的位移以图层底边中点为原点缩放；
  镜头算法见 tableau_geom.py（与网页同一套）。
特效层（fx）只做近似。
每格还画出大画面打开时仍在屏幕上的页面控件（顶部栏、顶部经文字幕、播放坞、底栏）和段名框 + 回到地图，
位置与门禁 check:tableaux 用的同一套（tableau_geom.page_controls），标签按网页的实际字号画。

用法：python3 scripts/tableau/preview_tableau.py public/data/tableaux/exod-14.json /tmp/tableau-preview
"""

import json
import os
import sys

from PIL import Image, ImageDraw, ImageFont

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from tableau_geom import GUTTER, SCREENS, caption_size, label_rect, layer_k, page_controls  # noqa: E402

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
FX_COLORS = {
    'night': ((8, 14, 30), 0.82),
    'dusk': ((96, 52, 34), 0.55),
    'dark': ((4, 6, 12), 0.9),
    'glow': ((255, 196, 120), 0.55),
    'dust': ((176, 158, 128), 0.7),
}

_cache = {}


def load(src):
    if src not in _cache:
        _cache[src] = Image.open(os.path.join(ROOT, 'public', src.lstrip('/'))).convert('RGBA')
    return _cache[src]


def font(size):
    for p in ['/usr/share/fonts/truetype/wqy/wqy-zenhei.ttc', '/usr/share/fonts/opentype/noto/NotoSansCJK-Regular.ttc', '/usr/share/fonts/truetype/noto/NotoSansCJK-Regular.ttc',
              '/usr/share/fonts/noto-cjk/NotoSansCJK-Regular.ttc']:
        if os.path.exists(p):
            return ImageFont.truetype(p, size)
    return ImageFont.load_default()


def fx_image(kind, w, h, op):
    col, a = FX_COLORS[kind]
    im = Image.new('RGBA', (max(1, w), max(1, h)), (0, 0, 0, 0))
    px = im.load()
    for y in range(im.height):
        for x in range(0, im.width, 2):
            if kind in ('night',):
                t = 1.0
            elif kind == 'dusk':
                t = 0.3 + 0.7 * (y / im.height)
            else:
                dx = (x - im.width / 2) / (im.width / 2)
                dy = (y - im.height / 2) / (im.height / 2)
                t = max(0.0, 1 - (dx * dx + dy * dy) ** 0.5)
            v = (col[0], col[1], col[2], int(255 * a * op * t))
            px[x, y] = v
            if x + 1 < im.width:
                px[x + 1, y] = v
    return im


def render(doc, bi, W, H, key):
    b = doc['beats'][bi]
    stage = Image.new('RGBA', (W, H), (10, 10, 14, 255))
    boxw = min(W, H * doc.get('maxAspect', 1.0))
    cx0 = W / 2
    cam = b['cam']
    F = (cx0 + cam.get('fx', 0) * H, cam.get('fy', 0.3) * H)
    labels = []
    for L in doc['layers']:
        op = b['show'].get(L['id'], 0)
        if op <= 0:
            continue
        st = b['set'].get(L['id'], {})
        x0, y0, x1, y1 = L['box']
        k = layer_k(L, b, W, H)
        s = st.get('s', 1)
        ox, oy = cx0 + (x0 + x1) / 2 * H, y1 * H
        tx, ty = st.get('x', 0) * H, st.get('y', 0) * H

        def tr(px, py):
            p1x = ox + (px - ox) * s + tx
            p1y = oy + (py - oy) * s + ty
            return F[0] + (p1x - F[0]) * k - cam.get('fx', 0) * H, F[1] + (p1y - F[1]) * k

        ax, ay = tr(cx0 + x0 * H, y0 * H)
        bx, by = tr(cx0 + x1 * H, y1 * H)
        w, h = int(round(bx - ax)), int(round(by - ay))
        if w <= 0 or h <= 0 or w > 12000 or h > 12000:
            continue
        if 'fx' in L:
            im = fx_image(L['fx'], w, h, op)
        else:
            im = load(L['src']).resize((w, h), Image.BILINEAR)
            if op < 1:
                a = im.getchannel('A').point(lambda v: int(v * op))
                im.putalpha(a)
        layer = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        layer.paste(im, (int(round(ax)), int(round(ay))), im)
        stage.alpha_composite(layer)
        for lab in b.get('labels', []):
            if lab['layer'] == L['id']:
                lx, ly = tr(cx0 + lab['at'][0] * H, lab['at'][1] * H)
                labels.append((lab['text'], lx, ly))
    # 两侧超出画框的部分压暗（网页里同样处理）
    if boxw < W:
        d = ImageDraw.Draw(stage)
        m = int((W - boxw) / 2)
        d.rectangle([0, 0, m, H], fill=(12, 12, 16, 255))
        d.rectangle([W - m, 0, W, H], fill=(12, 12, 16, 255))
    over = Image.new('RGBA', (W, H), (0, 0, 0, 0))
    d = ImageDraw.Draw(over)
    f = font(12)
    for text, lx, ly in labels:
        x0, y0, x1, y1 = label_rect(text, lx, ly)
        d.rounded_rectangle([x0, y0, x1, y1], radius=10, fill=(20, 22, 28, 190))
        tw = d.textlength(text, font=f)
        d.text((lx - tw / 2, y0 + 3), text, font=f, fill=(245, 236, 214, 255))
    draw_controls(d, b, W, H, key)
    stage.alpha_composite(over)
    return stage


def draw_controls(d, b, W, H, key):
    """大画面打开时仍在屏幕上的页面控件，照网页 CSS 的位置画（半透明，审片时看标签有没有压到）。"""
    ctl = {c[0]: c[1:] for c in page_controls(key, W, H, b)}
    small = font(12)
    x0, y0, x1, y1 = ctl['顶部栏']
    d.rounded_rectangle([x0, y0, x0 + 150, y1], radius=18, fill=(235, 225, 209, 225), outline=(110, 82, 64, 160))
    d.text((x0 + 14, y0 + 11), '出埃及记 14 章', font=small, fill=(44, 35, 27, 255))
    for i in range(3):
        cx = x1 - 19 - i * 46
        d.ellipse([cx - 19, y0, cx + 19, y1], fill=(235, 225, 209, 225), outline=(110, 82, 64, 160))
    x0, y0, x1, y1 = ctl['经文字幕']
    d.rectangle([x0, y0, x1, y1], fill=(255, 250, 240, 46), outline=(255, 255, 255, 110))
    d.text((x0 + 6, y0 + 6), '顶部经文字幕（最多三行）', font=font(15), fill=(255, 255, 255, 235))
    x0, y0, x1, y1 = ctl['播放坞']
    d.rounded_rectangle([x0, y0, x1, y1], radius=26, fill=(235, 225, 209, 240), outline=(110, 82, 64, 160))
    d.text((x0 + 16, y0 + 10), '播放坞', font=small, fill=(44, 35, 27, 255))
    x0, y0, x1, y1 = ctl['底栏']
    d.rounded_rectangle([x0, y0, x1, y1], radius=29, fill=(235, 225, 209, 240), outline=(110, 82, 64, 160))
    d.text((x0 + 18, y0 + 20), '底栏', font=small, fill=(44, 35, 27, 255))
    x0, y0, x1, y1 = ctl['段名框']
    cw, _ch = caption_size(b, W)
    d.rounded_rectangle([x0, y0, x0 + cw, y1], radius=14, fill=(250, 244, 232, 235), outline=(150, 120, 80, 200))
    d.text((x0 + 12, y0 + 9), b['ref'], font=font(11), fill=(150, 90, 37, 255))
    d.text((x0 + 12 + len(b['ref']) * 7 + 8, y0 + 7), b['title'], font=font(14), fill=(44, 35, 27, 255))
    bw = 12.5 * 5 + 28
    d.rounded_rectangle([x1 - bw, y0 + (y1 - y0) / 2 - 16, x1, y0 + (y1 - y0) / 2 + 16], radius=16,
                        fill=(250, 244, 232, 235), outline=(150, 120, 80, 200))
    d.text((x1 - bw + 14, y0 + (y1 - y0) / 2 - 8), '回到地图', font=font(13), fill=(44, 35, 27, 255))


def main():
    src, out = sys.argv[1], sys.argv[2]
    doc = json.load(open(src, encoding='utf-8'))
    os.makedirs(out, exist_ok=True)
    for name, _label, W, H in SCREENS:
        tiles = [render(doc, i, W, H, name) for i in range(len(doc['beats']))]
        cols = 6 if W < H else 3
        rows = (len(tiles) + cols - 1) // cols
        sheet = Image.new('RGB', (cols * W, rows * H), (0, 0, 0))
        for i, t in enumerate(tiles):
            sheet.paste(t.convert('RGB'), ((i % cols) * W, (i // cols) * H))
            t.convert('RGB').save(os.path.join(out, f'{name}-{i:02d}.png'))
        sheet.thumbnail((2400, 2400))
        sheet.save(os.path.join(out, f'{name}-sheet.png'))
        print('审片表', os.path.join(out, f'{name}-sheet.png'))


if __name__ == '__main__':
    main()

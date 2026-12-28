#!/usr/bin/env python3
"""
生成出埃及记 14 章过红海大画面的「卡带」：public/data/tableaux/exod-14.json。

图层坐标单位 H = 舞台高度，x 从中线起算，y 从顶边起算；地平线 0.30。
每段经文（beats）列出要显示的图层（show，值是不透明度）、图层位移（set：x / y / s / r）、
镜头（cam：s 缩放、fx/fy 焦点）和头顶短名（labels）。没列在 show 里的图层淡出。
动作只在换段时发生一次（约 2.4 秒过渡），之后画面静止，不跑逐帧动画（D-404）。

用法：python3 scripts/tableau/exo14_cartridge.py
"""

import json
import os

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
T = '/sprites/tableau/exo14/'


def img(id, src, box, depth, **kw):
    d = {'id': id, 'src': src, 'box': [round(v, 4) for v in box], 'depth': depth}
    d.update(kw)
    return d


def fig(id, src, aspect, cx, feet, h, depth, **kw):
    w = h * aspect
    return img(id, src, [cx - w / 2, feet - h, cx + w / 2, feet], depth, **kw)


def fx(id, cls, box, depth):
    return {'id': id, 'fx': cls, 'box': box, 'depth': depth}


# 水墙图层框由 build_exo14_redsea.py 抠图时算出
with open(os.path.join(os.path.dirname(__file__), 'exo14_wall_boxes.json')) as _f:
    WALL_BOXES = json.load(_f)

# 每张人群层图里抽样的人物（x、脚、身高、种类），build 脚本写出，检查脚本核对比例与落地
with open(os.path.join(os.path.dirname(__file__), 'exo14_figures.json')) as _f:
    FIGURES = json.load(_f)

# 统一地面透视（与 build_exo14_redsea.py 相同）：身高 = A ×（脚 − H0）
GROUND_A, GROUND_H0 = 0.2646, 0.252

CLOUD = '/sprites/sacred/pillar_of_cloud.webp'
FIRE = '/sprites/sacred/pillar_of_fire.webp'
MOSES = '/sprites/persons-hd/moses_elder_red_sea_staff.webp'

def moses_fig(id, cx, feet, depth):
    """摩西立牌：图上下各有约 1.7% 透明边，杖高出头顶，身子约占可见高度 93%。按地面透视定身高。"""
    body = GROUND_A * (feet - GROUND_H0)
    h = body / (0.967 * 0.93)
    d = fig(id, MOSES, 0.5, cx, feet + h * 0.017, h, depth)
    d['figures'] = [[cx, feet, round(body, 4), 'moses']]
    return d


# 图层按画的先后排（后面的盖前面的）。远的先画：云柱火柱在 19 节后退到以色列人身后，
# 必须画在行列、水墙之前，分海后只从走廊尽头露出来，不能盖在水墙前面（D-492）。
LAYERS = [
    img('skyDay', T + 'sky-day.webp', [-1.1, -0.12, 1.1, 0.36], 0),
    img('skyDawn', T + 'sky-dawn.webp', [-1.1, -0.12, 1.1, 0.36], 0),
    img('skyNight', T + 'sky-night.webp', [-1.1, -0.12, 1.1, 0.36], 0),
    img('seabed', T + 'seabed.webp', [-1.05, 0.29, 1.05, 1.05], 0.5, surface='ground'),
    img('sea', T + 'sea-flat.webp', [-1.05, 0.29, 1.05, 1.05], 0.5, surface='water'),
    # 分海时水墙外侧仍是海（宽屏看得到），中间走廊镂空，深度与水墙相同才对得齐
    img('seaSides', T + 'sea-sides.webp', [-1.05, 0.29, 1.05, 0.70], 0.7, surface='water'),
    img('far', T + 'far-shore.webp', [-1.05, 0.20, 1.05, 0.335], 0.15, surface='ground'),
    img('armyFar', T + 'army-far.webp', [0.02, 0.268, 0.50, 0.306], 0.16),
    fx('fxDark', 'dark', [0.06, 0.10, 0.62, 0.34], 0.18),
    fig('pillarBack', CLOUD, 440 / 768, 0.15, 0.322, 0.14, 0.2),
    fig('fireBack', FIRE, 160 / 768, 0.18, 0.298, 0.105, 0.2),
    img('camp', T + 'camp.webp', [-0.36, 0.262, 0.36, 0.318], 0.18),
    fx('fxGlow', 'glow', [-0.34, 0.17, 0.30, 0.37], 0.18),
    moses_fig('mosesFar', -0.03, 0.316, 0.2),
    fig('pillarFront', CLOUD, 440 / 768, 0.09, 0.322, 0.14, 0.2),
    img('armyCorridor', T + 'army-corridor.webp', [-0.13, 0.282, 0.13, 0.405], 0.3),
    img('armyConfused', T + 'army-confused.webp', [-0.13, 0.282, 0.13, 0.405], 0.3),
    img('columnFar', T + 'column-far.webp', [-0.24, 0.285, 0.24, 0.48], 0.55),
    img('columnNear', T + 'column-near.webp', [-0.24, 0.36, 0.24, 0.69], 0.65),
    # 水墙下半是溅到岸边的浪花，真正立在海床上的位置按近岸水线 0.66 算（base）
    img('wallLeft', T + 'wall-left.webp', WALL_BOXES['left'], 0.7, base=0.66),
    img('wallRight', T + 'wall-right.webp', WALL_BOXES['right'], 0.7, base=0.66),
    img('foam', T + 'foam-close.webp', [-0.42, 0.28, 0.42, 0.72], 0.6, surface='water'),
    img('bank', T + 'near-bank.webp', [-1.05, 0.60, 1.05, 1.05], 0.95, surface='ground'),
    # 近岸人群，摩西在前排，和众人同一地面、同一比例（摩西画进这张图里）
    img('shore', T + 'shore-crowd.webp', [-0.80, 0.50, 0.80, 0.82], 1),
    fx('fxDusk', 'dusk', [-0.8, -0.2, 0.8, 1.2], 0.5),
    fx('fxNight', 'night', [-0.8, -0.2, 0.8, 1.2], 0.5),
    fx('fxDust', 'dust', [-0.13, 0.27, 0.13, 0.41], 0.3),
]

P_BACK = {'x': 0.03, 'y': -0.024, 's': 0.85}
# 分海以后（21 节起）云柱火柱退到走廊尽头、以色列人身后，隔在埃及人与以色列人之间
P_CORR = {'x': -0.15, 'y': -0.024, 's': 0.85}
F_CORR = {'x': -0.18}
GROUND = {'sea': 1, 'seabed': 1, 'far': 1, 'bank': 1}


def beat(frm, to, title, ref, cam, show, set_=None, labels=None, focus=None):
    """focus：这一段的主事件图层，检查脚本核对它不被挡住、在手机上不落进播放条。"""
    sh = dict(GROUND)
    if show.get('sea', 1) == 0:
        sh['seaSides'] = 1
    sh.update(show)
    sh = {k: v for k, v in sh.items() if v}
    return {'from': frm, 'to': to, 'title': title, 'ref': ref, 'cam': cam,
            'show': sh, 'set': set_ or {}, 'labels': labels or [], 'focus': focus or []}


def L(text, layer, x, y):
    return {'text': text, 'layer': layer, 'at': [x, y]}


ISRAEL_CAMP = L('以色列人', 'camp', -0.07, 0.283)
MOSES_FAR = L('摩西', 'mosesFar', -0.03, 0.294)
MOSES_NEAR = L('摩西', 'shore', -0.12, 0.79 - 0.1424 / 0.93 - 0.004)
ARMY_FAR = L('法老的车兵', 'armyFar', 0.17, 0.284)
AFTER = {'pillarBack': P_BACK, 'pillarFront': P_BACK}
SPLIT = {'pillarBack': P_CORR, 'pillarFront': P_CORR, 'fireBack': F_CORR}
CROSSED = {'columnFar': {'y': 0.03, 's': 1.08}, 'columnNear': {'y': 0.05, 's': 1.12}}
CLOSED = {'wallLeft': {'x': 0.17, 'y': 0.06}, 'wallRight': {'x': -0.17, 'y': 0.06}}

BEATS = [
    beat(1, 4, '转回安营在海边', '出 14:2', {'s': 2.3, 'fx': 0.03, 'fy': 0.30},
         {'skyDay': 1, 'camp': 1, 'mosesFar': 1, 'pillarFront': 1},
         {'armyFar': {'x': 0.14}},
         [ISRAEL_CAMP, MOSES_FAR, L('云柱', 'pillarFront', 0.09, 0.28)]),
    beat(5, 9, '法老带车兵追来', '出 14:9', {'s': 1.5, 'fx': 0.30, 'fy': 0.30},
         {'skyDay': 1, 'armyFar': 1, 'camp': 1, 'mosesFar': 1, 'pillarFront': 1},
         {'armyFar': {'x': 0.10}}, [L('法老的车兵', 'armyFar', 0.30, 0.284), L('以色列人', 'camp', 0.20, 0.283)]),
    beat(10, 14, '只管站住，看耶和华拯救', '出 14:13', {'s': 1.9, 'fx': 0.05, 'fy': 0.30},
         {'skyDay': 1, 'fxDusk': 0.45, 'armyFar': 1, 'camp': 1, 'mosesFar': 1, 'pillarFront': 1},
         {'armyFar': {'x': -0.04}}, [MOSES_FAR, ARMY_FAR]),
    beat(15, 18, '吩咐百姓往前走', '出 14:15', {'s': 1.75, 'fx': 0.0, 'fy': 0.30},
         {'skyDay': 1, 'fxDusk': 0.6, 'armyFar': 1, 'camp': 1, 'mosesFar': 1, 'pillarFront': 1},
         {'armyFar': {'x': -0.04}}, [MOSES_FAR]),
    beat(19, 20, '云柱转到营后', '出 14:19–20', {'s': 1.35, 'fx': 0.12, 'fy': 0.18},
         {'skyNight': 1, 'fxNight': 0.5, 'armyFar': 1, 'camp': 1, 'mosesFar': 1, 'pillarBack': 1,
          'fireBack': 0.85, 'fxDark': 0.85, 'fxGlow': 0.9},
         {'armyFar': {'x': -0.04}, **AFTER},
         [L('云柱', 'pillarBack', 0.15, 0.27), L('以色列营', 'camp', -0.01, 0.283), L('埃及营', 'armyFar', 0.24, 0.284)]),
    beat(21, 21, '摩西伸杖，大东风分开海水', '出 14:21', {'s': 1.0, 'fx': 0.0, 'fy': 0.30},
         {'skyNight': 1, 'fxNight': 0.45, 'sea': 0, 'armyFar': 1, 'camp': 1, 'mosesFar': 1, 'pillarBack': 1,
          'fireBack': 0.85, 'fxGlow': 0.7, 'wallLeft': 1, 'wallRight': 1},
         {'armyFar': {'x': -0.04}, **SPLIT}, [MOSES_FAR]),
    beat(22, 22, '下海中走干地', '出 14:22', {'s': 1.0, 'fx': 0.0, 'fy': 0.36},
         {'skyNight': 1, 'fxNight': 0.4, 'sea': 0, 'armyFar': 1, 'pillarBack': 1, 'fireBack': 0.85,
          'fxGlow': 0.5, 'columnFar': 1, 'wallLeft': 1, 'wallRight': 1},
         {'armyFar': {'x': -0.04}, **SPLIT, 'columnNear': {'y': -0.03, 's': 0.9}},
         [L('以色列人', 'columnFar', 0.0, 0.36)]),
    beat(23, 23, '埃及人跟着下到海中', '出 14:23', {'s': 1.1, 'fx': 0.0, 'fy': 0.34},
         {'skyNight': 1, 'fxNight': 0.4, 'sea': 0, 'pillarBack': 1, 'fireBack': 0.85, 'armyCorridor': 1,
          'columnNear': 1, 'wallLeft': 1, 'wallRight': 1},
         {'armyFar': {'x': -0.04}, **SPLIT},
         [L('埃及车兵', 'armyCorridor', 0.0, 0.305), L('以色列人', 'columnNear', 0.05, 0.5)]),
    beat(24, 25, '晨更时车轮脱落', '出 14:24–25', {'s': 1.25, 'fx': 0.0, 'fy': 0.33},
         {'skyDawn': 1, 'skyNight': 0.55, 'fxNight': 0.28, 'sea': 0, 'pillarBack': 1, 'fireBack': 1,
          'armyConfused': 1, 'fxDust': 0.8, 'columnNear': 1, 'wallLeft': 1, 'wallRight': 1},
         SPLIT,
         [L('埃及车兵', 'armyConfused', 0.0, 0.305)]),
    beat(26, 26, '向海伸杖，叫水合回', '出 14:26', {'s': 1.1, 'fx': 0.0, 'fy': 0.95},
         {'skyDawn': 1, 'fxNight': 0.12, 'sea': 0, 'pillarBack': 0.6, 'fireBack': 0.4, 'armyConfused': 1,
          'fxDust': 0.6, 'wallLeft': 1, 'wallRight': 1, 'shore': 1},
         {**SPLIT, **CROSSED}, [MOSES_NEAR]),
    beat(27, 29, '天一亮，海水复原', '出 14:27–28', {'s': 1.0, 'fx': 0.0, 'fy': 0.42},
         {'skyDawn': 1, 'foam': 1, 'shore': 1},
         {**CLOSED, **SPLIT, **CROSSED, 'armyConfused': {'y': 0.02, 's': 0.95}, 'shore': {'y': 0.08}}),
    beat(30, 31, '敬畏耶和华，信服摩西', '出 14:31', {'s': 1.12, 'fx': -0.03, 'fy': 0.9},
         {'skyDawn': 1, 'shore': 1},
         {**CLOSED, **SPLIT, **CROSSED},
         [L('以色列人', 'shore', 0.07, 0.6), MOSES_NEAR]),
]

# 每段的主事件（审片时它要看得清、不被挡、在手机上不落进底部播放条）
FOCUS = {1: ['camp'], 5: ['armyFar'], 10: ['mosesFar'], 15: ['mosesFar'], 19: ['pillarBack', 'fireBack'],
         21: ['wallLeft', 'wallRight'], 22: ['columnFar'], 23: ['armyCorridor'], 24: ['armyConfused'],
         26: ['shore'], 27: ['foam'], 30: ['shore']}
# 带人物的图层：写进抽样，供检查脚本核对比例与落地
for layer in LAYERS:
    if layer['id'] in FIGURES:
        layer['figures'] = FIGURES[layer['id']]

for b in BEATS:
    b['focus'] = FOCUS[b['from']]
    s = b['set']
    if b['to'] < 21:
        s.setdefault('wallLeft', {'y': 0.32, 's': 0.92})
        s.setdefault('wallRight', {'y': 0.32, 's': 0.92})
    if b['to'] < 22:
        s.setdefault('columnFar', {'y': -0.03, 's': 0.9})
        s.setdefault('columnNear', {'y': -0.03, 's': 0.9})
    if b['to'] < 23:
        s.setdefault('armyCorridor', {'y': -0.01, 's': 0.9})
        s.setdefault('armyConfused', {'y': -0.01, 's': 0.9})
    if b['from'] < 26:
        s.setdefault('shore', {'y': 0.03})

DOC = {
    'id': 'exo-14-red-sea', 'book': 'exod', 'chapter': 14, 'title': '过红海',
    'placeNote': '渡海地点历来有几种说法（大苦湖浅滩、蒂姆萨赫湖、苏伊士湾北端、亚喀巴湾等），这里按地图上标的芦苇海渡口一说示意。',
    'artNote': '按经文分段示意；人物与战车用本站立牌拼成，神的使者不造像。',
    # 与地图衔接：画面里渡口（走廊中段）对准地图上的芦苇海渡口（与 3D 奇观 exo-redsea 同一点）
    'anchor': {'lat': 30.24, 'lon': 32.38, 'layer': 'seabed', 'at': [0.0, 0.36]},
    'maxAspect': 2.2, 'horizon': 0.30, 'ground': {'a': GROUND_A, 'h0': GROUND_H0},
    'layers': LAYERS, 'beats': BEATS,
}

if __name__ == '__main__':
    out = os.path.join(ROOT, 'public', 'data', 'tableaux', 'exod-14.json')
    os.makedirs(os.path.dirname(out), exist_ok=True)
    with open(out, 'w', encoding='utf-8') as f:
        json.dump(DOC, f, ensure_ascii=False, indent=1)
        f.write('\n')
    print('写出', os.path.relpath(out, ROOT), len(BEATS), '段', len(LAYERS), '层')

#!/usr/bin/env python3
"""地名图片的地形底座表（D-559）：给每个带手绘图的地名算一个「压平高度」，写成 src/data/landmarkPads.ts。
做法：取地名周围的 30m 高程（AWS Terrarium z12），圆盘内「中心点高程与平均高程各取一半」作为压平高度；
起伏小的平地不做底座（图在平地本来就是稳的）；靠海 / 靠湖的地名不做（压平会把水面填成陆地）。
运行：python3 scripts/gen-landmark-pads.py（需要联网取瓦片，缓存在 /tmp/landmark-pads-tiles）。
底座半径等常量在 src/engine/seamless/demPad.ts，这里只出每处的压平高度和统计。"""
import json, math, subprocess, sys, urllib.request
from pathlib import Path
import numpy as np
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CACHE = Path('/tmp/landmark-pads-tiles')
CACHE.mkdir(exist_ok=True)
Z = 12
R_FLAT, R_SKIRT = 1100.0, 1300.0
# 躺平贴地的图：外框高宽比不超过它、又不是单体建筑 / 山 / 塔（下面人工排除）的「地面小景」类图
FLAT_ASPECT = 0.8
# 高宽比超过 FLAT_ASPECT 但本身是一块「地块」的图，也躺平（拉伸少一些，见 landmarkPictureGround.ts）
FLAT_BLOCKS = {'mount_carmel_summit', 'mount_of_beatitudes', 'jordan_river_bank', 'midian_camp'}
NOT_FLAT = {'capernaum_basalt', 'mountain_ararat', 'nineveh_citadel', 'ur_ziggurat', 'solomon_temple', 'persia_persepolis'}
MIN_RELIEF = 45.0  # 圆盘内 p90-p10 低于它视为平地，不做底座
# 靠海或靠湖的地名：压平会改水面，人工列出
SKIP_WATER = {'gp_capernaum', 'gp_magdala', 'gp_bethsaida', 'gp_bethany_jordan', 'ex_red_sea', 'ex_ezion_geber',
              # 耶路撒冷一带有按真实地形搭的三维城，压平会和城模对不上
              'gen_moriah', 'ke_jerusalem_temple', 'gp_jerusalem', 'ap_jerusalem',
              'ap_patmos', 'ap_fair_havens', 'ke_mahanaim', 'ap_ephesus'}  # 后四处：海岛 / 海岸 / 高程取不到，压平会把水面或空数据当陆地

DUMP = """
import { loadSrc } from './tests/_load.mjs';
const { LANDMARK_PICTURES } = await loadSrc('src/data/landmarkPictures.ts');
const { ALL_BIBLE_LANDMARKS } = await loadSrc('src/data/bibleAllRoutesData.ts');
const out = [];
for (const id of Object.keys(LANDMARK_PICTURES)) { const l = ALL_BIBLE_LANDMARKS.find((x) => x.id === id); if (l) out.push({ id, pic: LANDMARK_PICTURES[id], name: l.name, lat: l.lat, lon: l.lon }); }
console.log(JSON.stringify(out));
"""


def tile(z, x, y):
    f = CACHE / f'{z}_{x}_{y}.png'
    if not f.exists():
        url = f'https://s3.amazonaws.com/elevation-tiles-prod/terrarium/{z}/{x}/{y}.png'
        f.write_bytes(urllib.request.urlopen(url, timeout=30).read())
    a = np.asarray(Image.open(f).convert('RGB')).astype(np.float64)
    return a[..., 0] * 256 + a[..., 1] + a[..., 2] / 256 - 32768


def lonlat_to_px(lon, lat, z):
    n = 2 ** z * 256
    x = (lon + 180) / 360 * n
    r = math.radians(lat)
    y = (1 - math.log(math.tan(r) + 1 / math.cos(r)) / math.pi) / 2 * n
    return x, y


STRETCH, HALO, ZREF, SIZE_REF = 1.8, 26, 13, 1.23  # 与 landmarkPictureGround.ts 的 FLAT_STRETCH / 光晕宽 / 缩放 13 的倍率一致


def flat_pictures():
    """返回 {图名: 躺平图在缩放 13 下的地面高度（米）}（图以地名点为中心躺在地上，台地中心就是地名点）"""
    names = {}
    for f in sorted((ROOT / 'public/sprites/map').glob('*.webp')):
        a = np.asarray(Image.open(f).convert('RGBA'))[..., 3] > 40
        ys, xs = np.where(a)
        if (ys.max() - ys.min() + 1) / (xs.max() - xs.min() + 1) <= FLAT_ASPECT and f.stem not in NOT_FLAT or f.stem in FLAT_BLOCKS:
            bh = ys.max() - ys.min() + 1
            oh = round(bh * STRETCH) + 2 * HALO
            names[f.stem] = oh / 2 * SIZE_REF * 156543.03392 / 2 ** ZREF  # 乘 cos(纬度) 在用处再乘
    return names


def base_fractions():
    """{图名: 底座半宽占图宽（304 像素）的比例}：与 landmarkPictureGround.ts 的 findFootprint 同一算法——
    外框底部一条带（外框宽的 3 成与外框高的 5 成取小，至少 6 像素）里不透明像素的横向范围就是底座宽度。直立图的台地按它定。"""
    out = {}
    for f in sorted((ROOT / 'public/sprites/map').glob('*.webp')):
        img = Image.open(f).convert('RGBA')
        a = np.asarray(img)[..., 3] >= 40
        ys, xs = np.where(a)
        bw = xs.max() - xs.min() + 1
        bh = ys.max() - ys.min() + 1
        max_y = ys.max()
        band_h = max(6.0, min(0.3 * bw, 0.5 * bh))
        band_top = max(ys.min(), int(math.floor(max_y - band_h + 0.5)))
        cols = np.where(a[band_top:max_y + 1].any(axis=0))[0]
        band_w = max(8, cols.max() - cols.min() + 1)
        out[f.stem] = round(band_w / 2 / img.size[0], 3)
    return out


def main():
    flat = flat_pictures()
    base = base_fractions()
    sites = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', DUMP], cwd=ROOT))
    rows = []
    for s in sites:
        px, py = lonlat_to_px(s['lon'], s['lat'], Z)
        tx, ty = int(px // 256), int(py // 256)
        big = np.block([[tile(Z, tx + i, ty + j) for i in (-1, 0, 1)] for j in (-1, 0, 1)])
        cx, cy = px - (tx - 1) * 256, py - (ty - 1) * 256
        mpp = 156543.03392 * math.cos(math.radians(s['lat'])) / 2 ** Z
        yy, xx = np.mgrid[0:big.shape[0], 0:big.shape[1]]
        d = np.hypot(xx + 0.5 - cx, yy + 0.5 - cy) * mpp
        disc = big[d <= R_FLAT]
        wide = big[d <= R_FLAT + R_SKIRT]
        center = float(big[int(cy), int(cx)])
        mean = float(disc.mean())
        relief = float(np.percentile(disc, 90) - np.percentile(disc, 10))
        sea = float((wide <= 0.5).mean()) if center > 0.5 else 0.0
        water = s['id'] in SKIP_WATER or (center < 40 and sea > 0.02)
        pad = relief >= MIN_RELIEF and not water
        rows.append({**s, 'center': round(center, 1), 'mean': round(mean, 1), 'relief': round(relief, 1), 'sea': round(sea, 3),
                     'target': round(0.5 * center + 0.5 * mean, 1), 'pad': pad})
    for r in rows:
        print(f"{'PAD ' if r['pad'] else '--  '}{r['id']:22s} center={r['center']:8.1f} mean={r['mean']:8.1f} relief={r['relief']:6.1f} sea={r['sea']:.2f}", file=sys.stderr)
    pads = [r for r in rows if r['pad']]
    lines = [
        '/**',
        ' * 地名图片的地形底座（D-559）：由 scripts/gen-landmark-pads.py 生成，不要手改。',
        ' * 每项 [经度, 纬度, 压平高度（米）, 是否躺平图 1/0, 底座半宽占图宽的比例（直立图按图里底座实测；躺平图 0.45）]；半径与过渡带在 src/engine/seamless/demPad.ts。',
        ' */',
        'export const LANDMARK_PADS: readonly (readonly [number, number, number, number, number])[] = [',
    ]
    for r in pads:
        lines.append(f"  [{r['lon']}, {r['lat']}, {r['target']}, {1 if r['pic'] in flat else 0}, {0.45 if r['pic'] in flat else base[r['pic']]}], // {r['id']} {r['name']}")
    lines.append('];')
    lines += ['', '/** 躺平贴地的地名图（地面小景类）；其余是直立的建筑 / 山体 / 塔 */',
              'export const FLAT_LANDMARK_PICTURES: ReadonlySet<string> = new Set([']
    lines += [f"  '{n}'," for n in sorted(flat)]
    lines.append(']);')
    (ROOT / 'src/data/landmarkPads.ts').write_text('\n'.join(lines) + '\n')
    print(f'{len(pads)} / {len(rows)} 处做底座')


main()

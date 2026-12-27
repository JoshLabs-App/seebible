#!/usr/bin/env python3
"""资产库自动出图流水线（D-326 第 1 条）。

一张原图 → 三档 WebP（远 / 中 / 近）+ KTX2（中、近，显卡压缩格式，D-326 第 6 条）
+ 内容指纹文件名 + 远景图集 + 4×4 模糊色块（D-326 第 3 条）+ 登记 public/assetlib/catalog.json。
任何一档超出预算即 exit 1。

用法：npm run assets:build    （依赖本机 Pillow 与 basisu）
"""
import base64, concurrent.futures, hashlib, io, json, math, os, shutil, subprocess, sys, tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
REGISTRY = os.path.join(ROOT, 'src/data/assetLibrary/registry.json')
OUT_DIR = os.path.join(ROOT, 'public/assetlib/lib')
CATALOG = os.path.join(ROOT, 'public/assetlib/catalog.json')
SCENES_DIR = os.path.join(ROOT, 'public/data/scenes')
SCENES_INDEX = os.path.join(SCENES_DIR, 'index.json')
BOOKS_CAT_DIR = os.path.join(ROOT, 'public/assetlib/books')
CATALOG_INDEX = os.path.join(ROOT, 'public/assetlib/catalog-index.json')

# 档位：边长（像素）与单张预算（字节）。预算来自 D-325（5 / 30 / 100KB），按样板章实测放宽留余量。
TIERS = {'far': (96, 8_000), 'mid': (256, 40_000), 'near': (512, 150_000)}
KTX2_TIERS = {'mid': 60_000, 'near': 200_000}
ATLAS_CELL = 96


def h8(data: bytes) -> str:
    return hashlib.sha256(data).hexdigest()[:8]


def webp_bytes(img: Image.Image, q=80, budget=None) -> bytes:
    for qual in ((80, 72, 64, 56) if budget else (q,)):
        buf = io.BytesIO()
        img.save(buf, 'WEBP', quality=qual, method=6)
        data = buf.getvalue()
        if budget is None or len(data) <= budget:
            return data
    return data


def resized(img: Image.Image, edge: int) -> Image.Image:
    if max(img.size) <= edge:
        return img.copy()
    s = edge / max(img.size)
    return img.resize((max(4, round(img.width * s / 4) * 4), max(4, round(img.height * s / 4) * 4)), Image.LANCZOS)


def ktx2_bytes(img: Image.Image) -> bytes:
    with tempfile.TemporaryDirectory() as td:
        png = os.path.join(td, 'in.png')
        out = os.path.join(td, 'out.ktx2')
        img.save(png)
        subprocess.run(['basisu', '-ktx2', '-mipmap', '-y_flip', '-q', '128', '-file', png, '-output_file', out],
                       check=True, capture_output=True, cwd=td)
        with open(out, 'rb') as f:
            return f.read()


def placeholder(img: Image.Image) -> str:
    """4×4 RGBA 共 64 字节，base64 后 88 字符，打开章节立即可画。"""
    return base64.b64encode(img.convert('RGBA').resize((4, 4), Image.BOX).tobytes()).decode()


def build_one(a: dict):
    src = Image.open(os.path.join(ROOT, a['src'])).convert('RGBA')
    aid = a['id']
    os.makedirs(os.path.join(OUT_DIR, aid), exist_ok=True)
    entry = {k: a[k] for k in ('kind', 'zh', 'sizeM', 'evidence')}
    if 'heightM' in a:  # 真实高度（米），场景按统一比例尺定大小（D-510）
        entry['heightM'] = a['heightM']
    entry['aspect'] = round(src.width / src.height, 4)
    entry['ph'] = placeholder(src)
    entry['tiers'], entry['ktx2'] = {}, {}
    far_im = None
    a_errors = []
    for tier, (edge, budget) in TIERS.items():
        im = resized(src, edge)
        data = webp_bytes(im, budget=budget)
        name = f'{tier}.{h8(data)}.webp'
        with open(os.path.join(OUT_DIR, aid, name), 'wb') as f:
            f.write(data)
        entry['tiers'][tier] = {'url': f'/assetlib/lib/{aid}/{name}', 'bytes': len(data), 'w': im.width, 'h': im.height}
        if len(data) > budget:
            a_errors.append(f'{aid} {tier} {len(data)}B > {budget}B')
        if tier == 'far':
            far_im = im
        if tier in KTX2_TIERS:
            kd = ktx2_bytes(im)
            kname = f'{tier}.{h8(kd)}.ktx2'
            with open(os.path.join(OUT_DIR, aid, kname), 'wb') as f:
                f.write(kd)
            entry['ktx2'][tier] = {'url': f'/assetlib/lib/{aid}/{kname}', 'bytes': len(kd), 'w': im.width, 'h': im.height}
            if len(kd) > KTX2_TIERS[tier]:
                a_errors.append(f'{aid} {tier}.ktx2 {len(kd)}B > {KTX2_TIERS[tier]}B')
    entry['hash'] = h8(json.dumps(entry, sort_keys=True).encode())
    return aid, entry, far_im, a.get('aliases', []), a_errors


def main():
    reg = json.load(open(REGISTRY, encoding='utf-8'))
    if os.path.isdir(OUT_DIR):
        shutil.rmtree(OUT_DIR)  # 生成目录：旧指纹文件整体换新，不留旧版
    os.makedirs(OUT_DIR)
    all_items = reg['assets']
    total = len(all_items)
    ordered = [None] * total
    done = 0
    with concurrent.futures.ThreadPoolExecutor(max_workers=6) as ex:
        fut_to_idx = {ex.submit(build_one, a): idx for idx, a in enumerate(all_items)}
        for fut in concurrent.futures.as_completed(fut_to_idx):
            idx = fut_to_idx[fut]
            ordered[idx] = fut.result()
            done += 1
            if done % 50 == 0 or done == total:
                print(f'[{done}/{total}] {ordered[idx][0]}', flush=True)

    errors, assets, far_imgs, aliases = [], {}, [], {}
    for aid, entry, far_im, a_aliases, a_errors in ordered:
        assets[aid] = entry
        far_imgs.append((aid, far_im))
        for al in a_aliases:
            aliases[al] = aid
        errors.extend(a_errors)

    # 远景图集：所有远档拼一张，同类远景一次绘制
    cols = math.ceil(math.sqrt(len(far_imgs)))
    rows = math.ceil(len(far_imgs) / cols)
    atlas = Image.new('RGBA', (cols * ATLAS_CELL, rows * ATLAS_CELL), (0, 0, 0, 0))
    frames = {}
    for i, (aid, im) in enumerate(far_imgs):
        x, y = (i % cols) * ATLAS_CELL, (i // cols) * ATLAS_CELL
        atlas.paste(im, (x + (ATLAS_CELL - im.width) // 2, y + (ATLAS_CELL - im.height) // 2))
        frames[aid] = [x, y, ATLAS_CELL, ATLAS_CELL]
    adata = webp_bytes(atlas)
    aname = f'atlas-far.{h8(adata)}.webp'
    open(os.path.join(OUT_DIR, aname), 'wb').write(adata)

    catalog = {'version': 1, 'atlas': {'far': {'url': f'/assetlib/lib/{aname}', 'bytes': len(adata),
                                                'w': atlas.width, 'h': atlas.height, 'frames': frames}},
               'aliases': aliases, 'assets': assets}
    with open(CATALOG, 'w', encoding='utf-8') as f:
        json.dump(catalog, f, ensure_ascii=False, separators=(',', ':'))
    size = os.path.getsize(CATALOG)
    print(f'资产 {len(assets)} 项，目录 {size}B，图集 {len(adata)}B')
    for aid, e in assets.items():
        print(f"  {aid}: " + ' '.join(f"{t}={v['bytes']}" for t, v in e['tiers'].items())
              + ' | ktx2 ' + ' '.join(f"{t}={v['bytes']}" for t, v in e['ktx2'].items()))
    build_book_shards_and_scene_index(catalog)
    if errors:
        print('超标：\n  ' + '\n  '.join(errors), file=sys.stderr)
        sys.exit(1)


def build_book_shards_and_scene_index(catalog: dict):
    """按书卷拆分最小资产目录（public/assetlib/books/<book>.json）与章节场景索引（public/data/scenes/index.json）。"""
    if not os.path.isdir(SCENES_DIR):
        return
    if os.path.isdir(BOOKS_CAT_DIR):
        shutil.rmtree(BOOKS_CAT_DIR)
    os.makedirs(BOOKS_CAT_DIR, exist_ok=True)

    all_assets = catalog.get('assets', {})
    all_aliases = catalog.get('aliases', {})
    far_atlas = catalog.get('atlas', {}).get('far', {})
    all_frames = far_atlas.get('frames', {})

    scenes_books = {}
    catalog_books = {}
    for book in sorted(os.listdir(SCENES_DIR)):
        bdir = os.path.join(SCENES_DIR, book)
        if not os.path.isdir(bdir) or book.startswith('_'):
            continue
        chapters = []
        used_raw_ids = set()
        for fname in os.listdir(bdir):
            if not fname.endswith('.json') or not fname[:-5].isdigit():
                continue
            chapters.append(int(fname[:-5]))
            try:
                spec = json.load(open(os.path.join(bdir, fname), encoding='utf-8'))
                for el in spec.get('elements', []):
                    aid = el.get('asset')
                    if aid:
                        used_raw_ids.add(aid)
            except Exception:
                pass
        if not chapters:
            continue
        chapters.sort()
        scenes_books[book] = chapters

        shard_assets = {}
        shard_aliases = {}
        shard_frames = {}
        for raw_id in sorted(used_raw_ids):
            resolved = raw_id if raw_id in all_assets else all_aliases.get(raw_id)
            if not resolved or resolved not in all_assets:
                continue
            if raw_id != resolved:
                shard_aliases[raw_id] = resolved
            if resolved not in shard_assets:
                shard_assets[resolved] = all_assets[resolved]
            if resolved in all_frames:
                shard_frames[resolved] = all_frames[resolved]

        shard = {
            'version': catalog.get('version', 1),
            'atlas': {
                'far': {
                    'url': far_atlas.get('url', ''),
                    'bytes': far_atlas.get('bytes', 0),
                    'w': far_atlas.get('w', 0),
                    'h': far_atlas.get('h', 0),
                    'frames': shard_frames,
                }
            },
            'aliases': shard_aliases,
            'assets': shard_assets,
        }
        shard_path = os.path.join(BOOKS_CAT_DIR, f'{book}.json')
        with open(shard_path, 'w', encoding='utf-8') as f:
            json.dump(shard, f, ensure_ascii=False, separators=(',', ':'))
        catalog_books[book] = {
            'url': f'/assetlib/books/{book}.json',
            'bytes': os.path.getsize(shard_path),
            'assetCount': len(shard_assets),
        }

    with open(SCENES_INDEX, 'w', encoding='utf-8') as f:
        json.dump({'version': 1, 'books': scenes_books}, f, ensure_ascii=False, separators=(',', ':'))
    with open(CATALOG_INDEX, 'w', encoding='utf-8') as f:
        json.dump(
            {'version': 1, 'fallbackUrl': '/assetlib/catalog.json', 'books': catalog_books},
            f,
            ensure_ascii=False,
            separators=(',', ':'),
        )
    print(f'分卷目录 {len(catalog_books)} 卷，场景索引 {sum(len(v) for v in scenes_books.values())} 章')


if __name__ == '__main__':
    if '--shards-only' in sys.argv[1:]:
        build_book_shards_and_scene_index(json.load(open(CATALOG, encoding='utf-8')))
    else:
        main()

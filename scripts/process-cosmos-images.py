#!/usr/bin/env python3
"""宇宙天文馆照片三级处理（事项 243 · T4）。

只缩放、转 WebP、切块；不调色、不加锐、不裁剪、不用 AI。
用法：python3 -I scripts/process-cosmos-images.py <原图> <官方编号> <输出根目录> [--cap 8192]
输出：<输出根目录>/<官方编号>/{thumb.<h8>.webp, screen.<h8>.webp, tiles-<s8>/info.json, tiles-<s8>/<层>/<列>_<行>.webp, files.json}
  h8 = 该文件内容 sha256 前 8 位；s8 = 原图 sha256 前 8 位（改图就换名字，不覆盖）。
一次只处理一张；开始前先过 ~/bin/mem-gate --heavy。
"""
import hashlib, json, math, os, subprocess, sys
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
THUMB_W, SCREEN_LONG, TILE, CAP = 320, 2048, 512, 8192
Q_THUMB, Q_SCREEN, Q_TILE = 80, 78, 78


def sha256_file(path):
    h = hashlib.sha256()
    with open(path, 'rb') as f:
        for chunk in iter(lambda: f.read(1 << 20), b''):
            h.update(chunk)
    return h.hexdigest()


def resized(im, w, h):
    return im if im.size == (w, h) else im.resize((w, h), Image.LANCZOS)


def main():
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    cap = CAP
    if '--cap' in sys.argv:
        cap = int(sys.argv[sys.argv.index('--cap') + 1])
        args = [a for a in args if a != str(cap)]
    src, eid, out_root = args[:3]
    gate = subprocess.run([os.path.expanduser('~/bin/mem-gate'), '--heavy'], capture_output=True, text=True)
    if gate.returncode != 0:
        sys.exit('mem-gate 未放行：\n' + gate.stdout)
    src_sha = sha256_file(src)
    s8 = src_sha[:8]
    out = os.path.join(out_root, eid)
    os.makedirs(out, exist_ok=True)
    im = Image.open(src)
    icc = im.info.get('icc_profile')
    im.load()
    if im.mode not in ('RGB', 'L'):
        im = im.convert('RGB')
    W, H = im.size
    files = {}
    kw = {'icc_profile': icc} if icc else {}

    def save(img, rel_tmp, quality, final_name_fn):
        tmp = os.path.join(out, rel_tmp)
        os.makedirs(os.path.dirname(tmp), exist_ok=True)
        img.save(tmp, 'WEBP', quality=quality, method=6, **kw)
        return tmp

    # 缩略图：约 320 宽
    tw = min(THUMB_W, W)
    th = max(1, round(H * tw / W))
    t = save(resized(im, tw, th), 'thumb.tmp.webp', Q_THUMB, None)
    n = f"thumb.{sha256_file(t)[:8]}.webp"
    os.replace(t, os.path.join(out, n))
    files[n] = {'bytes': os.path.getsize(os.path.join(out, n)), 'width': tw, 'height': th}

    # 屏幕图：长边约 2048（原图更小就用原尺寸）
    long_edge = max(W, H)
    k = min(1.0, SCREEN_LONG / long_edge)
    sw, sh = max(1, round(W * k)), max(1, round(H * k))
    t = save(resized(im, sw, sh), 'screen.tmp.webp', Q_SCREEN, None)
    n = f"screen.{sha256_file(t)[:8]}.webp"
    os.replace(t, os.path.join(out, n))
    files[n] = {'bytes': os.path.getsize(os.path.join(out, n)), 'width': sw, 'height': sh}

    # 分块：长边封顶 cap，512 一块，层 0 最小（一块装得下），最高层是全尺寸
    k = min(1.0, cap / long_edge)
    fw, fh = max(1, round(W * k)), max(1, round(H * k))
    full = resized(im, fw, fh)
    levels = max(1, math.ceil(math.log2(max(fw, fh) / TILE)) + 1)
    tdir = f"tiles-{s8}"
    sizes = []
    for lv in range(levels):
        scale = 2 ** (levels - 1 - lv)
        lw, lh = max(1, math.ceil(fw / scale)), max(1, math.ceil(fh / scale))
        limg = full if (lw, lh) == (fw, fh) else full.resize((lw, lh), Image.LANCZOS)
        cols, rows = math.ceil(lw / TILE), math.ceil(lh / TILE)
        sizes.append({'level': lv, 'width': lw, 'height': lh, 'cols': cols, 'rows': rows})
        ldir = os.path.join(out, tdir, str(lv))
        os.makedirs(ldir, exist_ok=True)
        for r in range(rows):
            for c in range(cols):
                box = (c * TILE, r * TILE, min(lw, (c + 1) * TILE), min(lh, (r + 1) * TILE))
                p = os.path.join(ldir, f"{c}_{r}.webp")
                limg.crop(box).save(p, 'WEBP', quality=Q_TILE, method=4, **kw)
                files[f"{tdir}/{lv}/{c}_{r}.webp"] = {'bytes': os.path.getsize(p)}
        if limg is not full:
            limg.close()
    info = {'width': fw, 'height': fh, 'tileSize': TILE, 'levels': levels, 'format': 'webp', 'origWidth': W, 'origHeight': H,
            'tilePath': '{level}/{col}_{row}.webp', 'levelSizes': sizes}
    ip = os.path.join(out, tdir, 'info.json')
    with open(ip, 'w') as f:
        json.dump(info, f, ensure_ascii=False, separators=(',', ':'))
    files[f"{tdir}/info.json"] = {'bytes': os.path.getsize(ip)}
    for rel, meta in files.items():
        meta['sha256'] = sha256_file(os.path.join(out, rel))
    manifest = {'id': eid, 'source': os.path.basename(src), 'sourceSha256': src_sha, 'sourceBytes': os.path.getsize(src),
                'origWidth': W, 'origHeight': H, 'processing': '只做了缩放、转 WebP、切块；未调色、未加锐、未裁剪、未用 AI。',
                'files': files}
    with open(os.path.join(out, 'files.json'), 'w') as f:
        json.dump(manifest, f, ensure_ascii=False, indent=1)
    tot = sum(v['bytes'] for v in files.values())
    tile_n = sum(1 for k2 in files if '/' in k2 and k2.endswith('.webp'))
    print(f"{eid}: {W}x{H} -> thumb {tw}x{th}, screen {sw}x{sh}, tiles {fw}x{fh} L{levels} n={tile_n} total={tot}")


main()

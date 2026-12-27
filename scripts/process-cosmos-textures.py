#!/usr/bin/env python3
"""太空段贴图与全天星图转 WebP（事项 243 · T23a）。

只缩放、转格式（星图另加一步最朴素的色调映射）；不调色、不加锐、不用 AI。
用法（一次一张，每张开始前过 ~/bin/mem-gate --heavy）：
  python3 -I scripts/process-cosmos-textures.py <种类> <名字> <原图> <输出根目录> --tiers 1k,2k[,4k] [--q 88] [--lossless]
种类：
  rgb8   8 位彩色图（Solar System Scope 的 JPG/PNG；1k 由 2k 用 Lanczos 缩小，2k 原尺寸、4k 原尺寸）
  tif16  16 位 TIFF（NASA 月面 4K）：先 /257 取整变 8 位，再缩小
  exr    OpenEXR 半精度线性星图：线性光下面积平均缩小，再按 sRGB 传递函数编码成 8 位
输出：<输出根目录>/<tex|sky>/<名字>-<档>.<内容哈希前8位>.webp，并把每个文件的宽高、字节、sha256、q 追加进 <输出根目录>/files.json。
星图的 sRGB 传递函数：v = 12.92*x (x<=0.0031308)，否则 1.055*x^(1/2.4)-0.055；x 为线性值，截到 [0,1]（本图最大值就是 1.0，没有被截掉的高光）。
"""
import hashlib, json, os, subprocess, sys
import numpy as np
from PIL import Image

Image.MAX_IMAGE_PIXELS = None
W = {'1k': 1024, '2k': 2048, '4k': 4096}


def gate():
    r = subprocess.run([os.path.expanduser('~/bin/mem-gate'), '--heavy'], capture_output=True, text=True)
    if r.returncode != 0:
        sys.exit('mem-gate 未放行：\n' + r.stdout)


def sha256_bytes(b):
    return hashlib.sha256(b).hexdigest()


def srgb_oetf(x):
    x = np.clip(x, 0.0, 1.0)
    return np.where(x <= 0.0031308, 12.92 * x, 1.055 * np.power(x, 1 / 2.4) - 0.055)


def tiers_from(kind, src):
    """返回 {档: PIL.Image(8 位)}，以及原图描述。"""
    if kind == 'rgb8':
        im = Image.open(src)
        im.load()
        return {'native': im}
    if kind == 'tif16':
        import tifffile
        a = tifffile.imread(src)
        assert a.dtype == np.uint16 and a.ndim == 3 and a.shape[2] == 3, (a.dtype, a.shape)
        # 16 位 -> 8 位：x/257 四舍五入（65535 -> 255）
        return {'native': Image.fromarray(np.rint(a / 257.0).astype(np.uint8))}
    if kind == 'exr':
        import OpenEXR
        a = OpenEXR.File(src).channels()['RGB'].pixels.astype(np.float32)
        return {'native': a}
    raise SystemExit('未知种类 ' + kind)


def main():
    args = sys.argv[1:]
    if len(args) < 4:
        sys.exit(__doc__)
    kind, name, src, outroot = args[:4]
    opt = args[4:]
    tiers = (opt[opt.index('--tiers') + 1] if '--tiers' in opt else '1k,2k').split(',')
    q = int(opt[opt.index('--q') + 1]) if '--q' in opt else 88
    lossless = '--lossless' in opt
    gate()
    sub = 'sky' if kind == 'exr' else 'tex'
    os.makedirs(os.path.join(outroot, sub), exist_ok=True)
    nat = tiers_from(kind, src)['native']
    rec = []
    for t in tiers:
        tw = W[t]
        if kind == 'exr':
            h, w = nat.shape[:2]
            assert w % tw == 0 and w >= tw, (w, tw)
            f = w // tw
            lin = nat if f == 1 else nat.reshape(h // f, f, w // f, f, 3).mean(axis=(1, 3), dtype=np.float32)
            img = Image.fromarray(np.rint(srgb_oetf(lin) * 255.0).astype(np.uint8))
        else:
            w, h = nat.size
            th = round(h * tw / w)
            img = nat if (w, h) == (tw, th) else nat.resize((tw, th), Image.LANCZOS)
            if img.mode == 'P':
                img = img.convert('RGBA')
        tmp = os.path.join(outroot, sub, f'.{name}-{t}.tmp.webp')
        if lossless:
            img.save(tmp, 'WEBP', lossless=True, method=6)
        else:
            img.save(tmp, 'WEBP', quality=q, method=6)
        data = open(tmp, 'rb').read()
        h8 = sha256_bytes(data)[:8]
        final = os.path.join(outroot, sub, f'{name}-{t}.{h8}.webp')
        os.replace(tmp, final)
        rec.append({'name': name, 'tier': t, 'file': f'{sub}/{os.path.basename(final)}', 'width': img.size[0], 'height': img.size[1],
                    'bytes': len(data), 'sha256': sha256_bytes(data), 'q': 'lossless' if lossless else q,
                    'source': os.path.basename(src), 'sourceSha256': sha256_bytes(open(src, 'rb').read())})
        print(f'{name}-{t}: {img.size[0]}x{img.size[1]} {len(data)} B q={rec[-1]["q"]} -> {os.path.basename(final)}')
    idx = os.path.join(outroot, 'files.json')
    cur = json.load(open(idx)) if os.path.exists(idx) else []
    cur = [c for c in cur if not (c['name'] == name and c['tier'] in tiers)] + rec
    json.dump(cur, open(idx, 'w'), ensure_ascii=False, indent=1)


if __name__ == '__main__':
    main()

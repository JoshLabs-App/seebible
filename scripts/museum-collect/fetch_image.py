#!/usr/bin/env python3
"""下载 Commons 图并压成博物馆参考照片（WebP，宽 ≤720、高 ≤960、≤100KB，与现有 museum-refs 一致）。
用法：fetch_image.py "File:xxx.jpg" 输出文件.webp
先写到 --tmp 目录（下载物视为不可信，只用 Pillow 解码，不执行）。需要 Pillow（/opt/homebrew/opt/python@3.14/bin/python3.14）。"""
import sys, os, io, time, urllib.parse, urllib.request
from PIL import Image
UA = 'SeeBibleMuseumCollector/1.0 (non-commercial educational Bible museum)'
_last = [0.0]
Image.MAX_IMAGE_PIXELS = 400_000_000

def curl_get(url):
    import subprocess
    r = subprocess.run(['curl', '-sL', '--max-time', '90', '-A', UA] + (['-H', 'AIC-User-Agent: SeeBibleMuseumCollector (non-commercial educational)'] if 'artic.edu' in url else []) + [url], capture_output=True)
    if r.returncode != 0 or not r.stdout: raise RuntimeError('curl failed ' + url)
    return r.stdout

def get(url):
    if 'wikimedia.org' not in url:  # python3.14 缺 CA 包，非 Commons 站点一律走 curl
        for a in range(4):
            w = 3.0 - (time.time() - _last[0])
            if w > 0: time.sleep(w)
            try:
                d = curl_get(url); _last[0] = time.time(); return d
            except Exception:
                _last[0] = time.time(); time.sleep(6 * (a + 1))
        raise RuntimeError('download failed ' + url)
    for a in range(6):
        w = 3.0 - (time.time() - _last[0])
        if w > 0: time.sleep(w)
        try:
            with urllib.request.urlopen(urllib.request.Request(url, headers={'User-Agent': UA}), timeout=90) as r:
                _last[0] = time.time(); return r.read()
        except Exception as e:
            _last[0] = time.time(); time.sleep(8 * (a + 1))
    raise RuntimeError('download failed ' + url)

def _rawpath(url):
    import hashlib
    d = os.path.expanduser('~/Desktop/APP/TEMP/museum-collect/work/raw'); os.makedirs(d, exist_ok=True)
    return os.path.join(d, hashlib.sha1(url.encode()).hexdigest())

def raw_bytes(url):
    p = _rawpath(url)
    if not os.path.exists(p): open(p, 'wb').write(get(url))
    return open(p, 'rb').read()

def raw_size(url):
    im = Image.open(io.BytesIO(raw_bytes(url))); return im.width, im.height

def fetch_url(url, out, maxw=720, maxh=960, crop=None):
    return _save(Image.open(io.BytesIO(raw_bytes(url))), out, maxw, maxh, crop)

def fetch(title, out, maxw=720, maxh=960, crop=None):
    name = title.split(':', 1)[1]
    # 让 Commons 先缩到 1280 宽再下，省流量
    url = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + urllib.parse.quote(name.replace(' ', '_')) + '?width=1280'
    data = get(url)
    return _save(Image.open(io.BytesIO(data)), out, maxw, maxh, crop)

def _save(im, out, maxw=720, maxh=960, crop=None):
    im.load()
    if crop:  # 小数比例 [左,上,右,下]，用来裁掉黑边、水印、编号
        w, h = im.size; im = im.crop((round(crop[0]*w), round(crop[1]*h), round(crop[2]*w), round(crop[3]*h)))
    if im.mode in ('P', 'LA', 'RGBA'):
        bg = Image.new('RGB', im.size, (255, 255, 255)); im = im.convert('RGBA'); bg.paste(im, mask=im.split()[3]); im = bg
    else:
        im = im.convert('RGB')
    r = min(maxw / im.width, maxh / im.height, 1.0)
    if r < 1: im = im.resize((round(im.width * r), round(im.height * r)), Image.LANCZOS)
    while True:
        for q in (82, 76, 70, 64, 58, 52, 46):
            buf = io.BytesIO(); im.save(buf, 'WEBP', quality=q, method=6)
            if buf.tell() <= 98 * 1024: break
        if buf.tell() <= 98 * 1024: break
        im = im.resize((round(im.width * 0.88), round(im.height * 0.88)), Image.LANCZOS)
    os.makedirs(os.path.dirname(out) or '.', exist_ok=True)
    open(out, 'wb').write(buf.getvalue())
    return im.size, buf.tell()

if __name__ == '__main__':
    print(fetch(sys.argv[1], sys.argv[2]))

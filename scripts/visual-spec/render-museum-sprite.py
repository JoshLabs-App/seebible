#!/usr/bin/env python3
"""博物馆圣殿配图渲染（O-39「一份数据、一个模型、两种用法」，D-386）。

从地图里同一个 3D 圣殿模型，按标准里 museumSprite 写的固定机位渲染，透明背景，输出 WebP。
地图所有底图图层（地形着色、水、道路、文字）全部隐藏，只留 three.js 自定义层；
页面加载前设 window.__jlmTempleOnly = true，耶路撒冷只画圣所、内院、祭坛与金饰（不画圣殿山平台、城墙、民居、人群）；
地形高程仍然加载，所以平台落脚高度与地图里一致。

用法（本机，需要 Python Playwright 与联网读取地形瓦片）：
  npm run visual:museum-sprite -- --spec herod_temple [--out TEMP 路径] [--base http://127.0.0.1:5199] [--gl metal|swiftshader] [--seconds 25]
默认输出到 TEMP/museum-sprite/<spec>.webp，不会覆盖仓库里的图；确认对比满意后加 --replace 才写进标准里的 output。
"""
import argparse, json, os, socket, subprocess, sys, time
from pathlib import Path

from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TEMP = Path.home() / 'Desktop/APP/TEMP'
DIST = TEMP / '圣经世界-TEMP/visual-dist'

ap = argparse.ArgumentParser()
ap.add_argument('--spec', required=True)
ap.add_argument('--out')
ap.add_argument('--base')
ap.add_argument('--gl', default='metal', choices=['metal', 'swiftshader'])
ap.add_argument('--chromium', help='指定 Chromium 可执行文件（云端环境用 /opt/pw-browsers/chromium）')
ap.add_argument('--seconds', type=float, default=25, help='跳到机位后等地形与模型就绪的秒数')
ap.add_argument('--replace', action='store_true', help='直接写进标准里的 output（仓库里的图）')
a = ap.parse_args()

spec = json.loads((ROOT / f'src/data/archaeology/visualSpecs/{a.spec}.json').read_text(encoding='utf8'))
ms = spec['museumSprite']
cam = ms['camera']
vw, vh = ms['viewportPx']
ow, oh = ms['sizePx']
out = ROOT / ms['output'] if a.replace else Path(a.out) if a.out else TEMP / 'museum-sprite' / f'{a.spec}.webp'
out.parent.mkdir(parents=True, exist_ok=True)

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

def ensure_dist():
    idx = DIST / 'index.html'
    head = int(subprocess.check_output(['git', 'log', '-1', '--format=%ct'], cwd=ROOT).decode().strip())
    dirty = subprocess.check_output(['git', 'status', '--porcelain', '--', 'src', 'public', 'index.html'], cwd=ROOT).decode().strip()
    if idx.exists() and idx.stat().st_mtime > head and not dirty:
        return
    subprocess.run(['npx', 'vite', 'build', '--outDir', str(DIST), '--emptyOutDir'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

server = None
base = a.base
if not base:
    ensure_dist()
    port = free_port()
    server = subprocess.Popen(['npx', 'vite', 'preview', '--outDir', str(DIST), '--port', str(port), '--strictPort'], cwd=ROOT, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f'http://127.0.0.1:{port}'
    for _ in range(60):
        try:
            socket.create_connection(('127.0.0.1', port), timeout=0.5).close(); break
        except OSError:
            time.sleep(0.5)

# 只留自定义层：其余底图层全部隐藏，天空与雾清空，页面与画布背景透明
HIDE_JS = """() => {
  const m = window.__seebibleMap;
  for (const l of m.getStyle().layers) if (l.type !== 'custom') m.setLayoutProperty(l.id, 'visibility', 'none');
  try { m.setSky({ 'sky-color': 'rgba(0,0,0,0)', 'horizon-color': 'rgba(0,0,0,0)', 'fog-color': 'rgba(0,0,0,0)', 'atmosphere-blend': 0, 'sky-horizon-blend': 0, 'horizon-fog-blend': 0, 'fog-ground-blend': 0 }); } catch (e) {}
}"""

try:
    from playwright.sync_api import sync_playwright
    gl = ['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'] if a.gl == 'metal' else ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']
    with sync_playwright() as p:
        b = p.chromium.launch(args=gl, executable_path=a.chromium) if a.chromium else p.chromium.launch(args=gl)
        try:
            pg = b.new_page(viewport={'width': vw, 'height': vh})
            pg.add_init_script('window.__jlmTempleOnly = true')
            pg.goto(f"{base}/web/?book={cam['book']}&ch={cam['chapter']}&tab=read&debug=1&device=ipad", wait_until='domcontentloaded', timeout=90000)
            pg.wait_for_function('() => window.__seebibleMap', timeout=90000)
            time.sleep(12)  # 等章节自动飞行结束，否则镜头被抢
            pg.add_style_tag(content='html,body,#root{background:transparent!important} body *{visibility:hidden!important} canvas{visibility:visible!important;background:transparent!important}')
            pg.evaluate("c => window.__seebibleMap.jumpTo({center:[c.lon,c.lat],zoom:c.zoom,pitch:c.pitch,bearing:c.bearing})", cam)
            time.sleep(a.seconds)
            pg.evaluate(HIDE_JS)
            time.sleep(3)
            raw = out.with_suffix('.raw.png')
            pg.screenshot(path=str(raw), omit_background=True)
        finally:
            b.close()
finally:
    if server:
        server.terminate()

# 裁到不透明像素的外框，四周留白，等比缩放进输出尺寸（居中，透明底）
im = Image.open(raw).convert('RGBA')
bbox = im.getchannel('A').point(lambda v: 255 if v > 16 else 0).getbbox()
if not bbox:
    sys.exit('渲染结果全透明：自定义层没画出来（地图没就绪或机位不对），检查 --seconds 与网络')
im = im.crop(bbox)
pad = ms.get('paddingRatio', 0.04)
scale = min(ow * (1 - 2 * pad) / im.width, oh * (1 - 2 * pad) / im.height)
im = im.resize((max(1, round(im.width * scale)), max(1, round(im.height * scale))), Image.LANCZOS)
canvas = Image.new('RGBA', (ow, oh), (0, 0, 0, 0))
canvas.paste(im, ((ow - im.width) // 2, (oh - im.height) // 2), im)
canvas.save(out, 'WEBP', quality=88, method=6)
raw.unlink()
print(json.dumps({'spec': a.spec, 'out': str(out), 'size': [ow, oh], 'bytes': out.stat().st_size, 'replaced': a.replace}, ensure_ascii=False))

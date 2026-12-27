#!/usr/bin/env python3
"""网址落地门禁（D-382）：对生产构建实测带参网址打开后的章节与相机位置，防回退。

查四件事：
1. ?book=john&ch=2 同一浏览器连开两次，第二次（本机存档已是约 2）不能被「今日一幕」盖住，落在约 2 的按章运镜上、迦拿在画面里；
2. ?book=john&ch=2&v=13 落地飞到该节地点耶路撒冷；
3. ?site=herod_temple_platform_and_stoa 落地飞到博物馆同一现场机位，并切到约 2 / 福音时代；
4. ?site=<未知 id> 不报错、不卡死。

用法：
  python3.14 scripts/check-deeplink-landing.py            # 用 dist/（没有就先 vite build）起本地预览
  python3.14 scripts/check-deeplink-landing.py --base https://kd.askbible.me   # 探活线上
Playwright 只装在 /opt/homebrew/opt/python@3.14/bin/python3.14。
"""
import argparse, json, re, socket, subprocess, sys, time
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DIST = ROOT / 'dist'

ap = argparse.ArgumentParser()
ap.add_argument('--base', default='')
a = ap.parse_args()

# 期望值直接读机位真源，不在门禁里抄第二份
cam_src = (ROOT / 'src/data/archaeology/museumSiteCameras.ts').read_text(encoding='utf-8')
m = re.search(r"herod_temple_platform_and_stoa: \{ lat: ([\d.]+), lon: ([\d.]+), zoom: ([\d.]+), pitch: (\d+), bearing: (-?\d+), eraId: '(\w+)', bookId: '(\w+)', chapter: (\d+)", cam_src)
if not m:
    sys.exit('门禁失败：museumSiteCameras.ts 里找不到 herod_temple_platform_and_stoa 机位')
# 现场改立图片后推近有上限（D-518），期望值跟着代码里的常量走
ZOOM_MAX = float(re.search(r'PICTURE_ZOOM_MAX = ([\d.]+)', (ROOT / 'src/features/seamless/museumFocusHandler.ts').read_text(encoding='utf-8'))[1])
SITE = dict(lat=float(m[1]), lon=float(m[2]), zoom=min(float(m[3]), ZOOM_MAX), bearing=int(m[5]), era=m[6], book=m[7], chapter=int(m[8]))
CANA = (32.747, 35.339)
JERUSALEM = (31.778, 35.235)

server = None
base = a.base.rstrip('/')
if not base:
    if not (DIST / 'index.html').exists():
        subprocess.run(['npx', 'vite', 'build'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL)
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0)); port = s.getsockname()[1]
    server = subprocess.Popen(['npx', 'vite', 'preview', '--port', str(port), '--strictPort'], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    base = f'http://127.0.0.1:{port}'
    for _ in range(60):
        try:
            socket.create_connection(('127.0.0.1', port), timeout=0.5).close(); break
        except OSError:
            time.sleep(0.5)

STATE_JS = """() => { const m = window.__seebibleMap; const c = m.getCenter();
  let snap = null; try { snap = JSON.parse(localStorage.getItem('seebible_view_snapshot_v1') || 'null'); } catch (e) {}
  const txt = document.body.innerText.replace(/\\s+/g, ' ');
  const b = m.getBounds(); const shot = window.__chapterShot ? window.__chapterShot() : null;
  return { lat: c.lat, lon: c.lng, zoom: m.getZoom(), bearing: m.getBearing(),
    west: b.getWest(), east: b.getEast(), south: b.getSouth(), north: b.getNorth(), shot: shot && shot.key, shotDone: !shot || (shot.drawT === 1 && (shot.phase === 'dwell' || shot.phase === 'idle')),
    showcase: txt.includes('今日一幕'), book: snap && snap.bookId, chapter: snap && snap.chapter, era: snap && snap.era,
    text: txt.slice(0, 200) }; }"""

fails, rows = [], []

def in_view(st, ll):
    return st['south'] <= ll[0] <= st['north'] and st['west'] <= ll[1] <= st['east']

def near(st, ll, tol):
    return abs(st['lat'] - ll[0]) <= tol and abs(st['lon'] - ll[1]) <= tol

def land(ctx, q, wait=16, until=None, max_wait=45):
    pg = ctx.new_page()
    errs = []
    pg.on('pageerror', lambda e: errs.append(str(e)))
    pg.goto(f'{base}/web/{q}', wait_until='domcontentloaded', timeout=90000)
    pg.wait_for_function('() => window.__seebibleMap && window.__seebibleMap.loaded()', timeout=90000)
    time.sleep(wait)  # 等章节自动飞行 / 现场飞行结束（约 12 秒）
    st = pg.evaluate(STATE_JS)
    # 现场飞行要等首帧后懒加载博物馆包，本机高负载 + 软件渲染时约 26 秒才落地（D-390 实测）：
    # 给了 until 就最多再等 max_wait 秒直到落地，判定标准不变
    t_end = time.time() + max_wait
    while until and not until(st) and time.time() < t_end:
        time.sleep(1.5)
        st = pg.evaluate(STATE_JS)
    st['errors'] = errs[:3]
    rows.append({'q': q, **{k: (round(v, 4) if isinstance(v, float) else v) for k, v in st.items() if k != 'text'}})
    pg.close()
    return st

from playwright.sync_api import sync_playwright
try:
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'])
        vp = {'width': 1280, 'height': 800}

        ctx = b.new_context(viewport=vp)
        land(ctx, '?book=john&ch=2')
        st = land(ctx, '?book=john&ch=2', until=lambda s: s['shotDone'], max_wait=60)  # 路线画得慢（最长约 24 秒），等画完落定再判
        if st['showcase']: fails.append('约 2 第二次打开被「今日一幕」盖住')
        # 约翰福音走按章运镜（D-544）：镜头把本章这一段（约旦河外伯大尼 → 迦拿 → 迦百农 → 耶路撒冷）整段框进来，
        # 不再只对准迦拿；判定改成「落在本章的运镜上，迦拿和耶路撒冷都在画面里」
        if st['shot'] != 'john:2': fails.append(f"约 2 没落在本章的按章运镜上：{st['shot']}")
        if not (in_view(st, CANA) and in_view(st, JERUSALEM)): fails.append(f"约 2 画面里看不全本章行程（迦拿、耶路撒冷）：{st['lat']:.4f},{st['lon']:.4f} z{st['zoom']:.1f}")
        if (st['book'], st['chapter']) != ('john', 2): fails.append(f"约 2 落地章节不对：{st['book']} {st['chapter']}")
        ctx.close()

        ctx = b.new_context(viewport=vp)
        st = land(ctx, '?book=john&ch=2&v=13', until=lambda s: s['shotDone'], max_wait=60)
        if st['showcase']: fails.append('约 2:13 被「今日一幕」盖住')
        # 带节号的网址：镜头对准那一节所在的那一站（约 2:13 是耶路撒冷），判定和按章运镜之前一样
        if not near(st, JERUSALEM, 0.05): fails.append(f"约 2:13 相机没落在耶路撒冷：{st['lat']:.4f},{st['lon']:.4f}")
        ctx.close()

        ctx = b.new_context(viewport=vp)
        st = land(ctx, '?site=herod_temple_platform_and_stoa', until=lambda x: near(x, (SITE['lat'], SITE['lon']), 0.002) and abs(x['zoom'] - SITE['zoom']) <= 0.4 and (x['book'], x['chapter'], x['era']) == (SITE['book'], SITE['chapter'], SITE['era']))
        if not near(st, (SITE['lat'], SITE['lon']), 0.002): fails.append(f"site 相机没落在圣殿正面机位：{st['lat']:.5f},{st['lon']:.5f}")
        if abs(st['zoom'] - SITE['zoom']) > 0.4: fails.append(f"site 缩放不对：{st['zoom']:.2f}，应 {SITE['zoom']}")
        if abs(((st['bearing'] - SITE['bearing'] + 180) % 360) - 180) > 5: fails.append(f"site 朝向不对：{st['bearing']:.0f}，应 {SITE['bearing']}")
        if (st['book'], st['chapter']) != (SITE['book'], SITE['chapter']): fails.append(f"site 没切到 {SITE['book']} {SITE['chapter']}：{st['book']} {st['chapter']}")
        if st['era'] != SITE['era']: fails.append(f"site 没切到时代 {SITE['era']}：{st['era']}")
        ctx.close()

        ctx = b.new_context(viewport=vp)
        st = land(ctx, '?site=no_such_site_xyz', wait=6)
        if st['errors']: fails.append(f"未知 site 报错：{st['errors']}")
        ctx.close()
        b.close()
finally:
    if server: server.terminate()

print(json.dumps({'base': base, 'rows': rows}, ensure_ascii=False))
if fails:
    print('网址落地门禁失败：\n- ' + '\n- '.join(fails))
    sys.exit(1)
print('网址落地门禁通过（4 项）')

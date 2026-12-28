#!/usr/bin/env python3
"""四步法第四步（D-370）：3D 与参考照片「同角度对拍」，再交两轮看图 AI 比对，只留两轮都认定的差异。
用法：
  npm run visual:compare -- --spec herod_temple [--camera front_east] [--base http://127.0.0.1:5199]
  不给 --base 时自己构建到 TEMP 并起本机预览（夜班就这样调用）。
输出：~/Desktop/APP/TEMP/nightly/visual-spec/<日期>/<spec>-<camera>.{jpg,json}，最后一行打印汇总 JSON。
只出报告，不改代码。看图 AI 用 Antigravity 订阅（~/bin/agy-ask），不新增费用。"""
import argparse, datetime, json, os, shutil, socket, subprocess, sys, time
from pathlib import Path
sys.path.insert(0, str(Path(__file__).parent))
from colorlab import stone_lab
from PIL import Image

ROOT = Path(__file__).resolve().parents[2]
TEMP = Path.home() / 'Desktop/APP/TEMP'
DIST = TEMP / '圣经世界-TEMP/visual-dist'
AGY = str(Path.home() / 'bin/agy-ask')

ap = argparse.ArgumentParser()
ap.add_argument('--spec', required=True)
ap.add_argument('--camera')
ap.add_argument('--base')
ap.add_argument('--no-ai', action='store_true')
ap.add_argument('--full-scene', action='store_true', help='不开「只显示这一件」，整城对拍（对照用）')
a = ap.parse_args()
spec = json.loads((ROOT / f'src/data/archaeology/visualSpecs/{a.spec}.json').read_text())
if 'colors' not in spec and spec.get('colorRef'):  # 颜色只在一份标准里记（如城墙引用 herod_temple）
    ref = json.loads((ROOT / f"src/data/archaeology/visualSpecs/{spec['colorRef']['spec']}.json").read_text())
    spec['colors'] = {'limestone': ref['colors'][spec['colorRef']['key']]}
# 「只显示这一件」（D-390，O-43）：取色框里不混周围城墙、民居。按标准找规划地标 id：
# monumentVariants 的键（西罗亚池、大卫城）> monumentId（安东尼亚堡）> monumentIds（希律王宫与三塔）> 希律圣殿用 '@temple'（圣所、内院、祭坛与金饰）；
# 城墙、民居这类整城标准找不到 id，照旧整城拍
def only_ids(sp):
    if sp.get('monumentVariants'):
        return sorted(sp['monumentVariants'])
    if sp.get('monumentId'):
        return [sp['monumentId']]
    if sp.get('monumentIds'):  # 希律王宫：王宫 + 三塔（D-395）
        m = sp['monumentIds']
        return sorted([m['palace'], *m['towers']])
    return ['@temple'] if sp['id'] == 'herod_temple' else []
ONLY = [] if a.full_scene else only_ids(spec)
cams = [c for c in spec['cameras'] if not a.camera or c['id'] == a.camera]
out = TEMP / 'nightly/visual-spec' / datetime.date.today().isoformat()
out.mkdir(parents=True, exist_ok=True)

def head_time():
    return int(subprocess.check_output(['git', 'log', '-1', '--format=%ct'], cwd=ROOT).decode().strip())

def ensure_dist():
    idx = DIST / 'index.html'
    dirty = subprocess.check_output(['git', 'status', '--porcelain', '--', 'src', 'public', 'index.html'], cwd=ROOT).decode().strip()
    if idx.exists() and idx.stat().st_mtime > head_time() and not dirty:
        return  # 构建比最后提交新、且没有未提交改动，直接复用
    subprocess.run(['npx', 'vite', 'build', '--outDir', str(DIST), '--emptyOutDir'], cwd=ROOT, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)

def free_port():
    with socket.socket() as s:
        s.bind(('127.0.0.1', 0))
        return s.getsockname()[1]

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

def agy(prompt, workdir):
    env = dict(os.environ, AGY_DIR=str(workdir), AGY_TIMEOUT='280s')
    try:
        r = subprocess.run([AGY, prompt], capture_output=True, text=True, env=env, timeout=330)
        txt = r.stdout.strip()
        i, j = txt.find('{'), txt.rfind('}')
        return json.loads(txt[i:j + 1]) if i >= 0 else None
    except Exception:
        return None

# 在页面里把建筑群中心（机位中心，或机位里写的 cropAt）与东、北各 140 米换算成屏幕像素，得到取色用的裁剪框（左 上 右 下）
CROP_JS = """c => {
  const m = window.__seebibleMap, cv = m.getCanvas(), r = cv.getBoundingClientRect();
  const [lon, lat] = c.cropAt || [c.lon, c.lat];  // 机位中心不在建筑上时（如从圣殿东南看安东尼亚堡），用 cropAt 指到建筑
  const k = cv.width / r.width, kLat = 111320, kLon = 111320 * Math.cos(lat * Math.PI / 180), R = c.cropRadiusM || 140;
  const pts = [[lon, lat], [lon + R / kLon, lat], [lon - R / kLon, lat], [lon, lat + R / kLat], [lon, lat - R / kLat]].map(p => m.project(p));
  const xs = pts.map(p => p.x * k), ys = pts.map(p => p.y * k);
  const clamp = (v, hi) => Math.max(0, Math.min(hi, Math.round(v)));
  return [clamp(Math.min(...xs), cv.width - 2), clamp(Math.min(...ys), cv.height - 2), clamp(Math.max(...xs), cv.width), clamp(Math.max(...ys), cv.height)];
}"""

comps = '\n'.join(f"- {c['id']}：{c['zh']}（{c['source']}）" for c in spec['components'])
results = []
try:
    from playwright.sync_api import sync_playwright
    with sync_playwright() as p:
        b = p.chromium.launch(args=['--use-angle=metal', '--enable-gpu', '--ignore-gpu-blocklist'])
        try:
            pg = b.new_page(viewport={'width': 1100, 'height': 760})
            if ONLY:
                pg.add_init_script(f'window.__jlmOnlyMonuments = {json.dumps(ONLY)}')
            for cam in cams:
                pg.goto(f"{base}/web/?book={cam['book']}&ch={cam['chapter']}&tab=read&debug=1&device=ipad", wait_until='domcontentloaded', timeout=90000)
                pg.wait_for_function('() => window.__seebibleMap', timeout=90000)
                time.sleep(12)  # 等章节自动飞行结束，否则镜头被抢
                pg.add_style_tag(content='body *{visibility:hidden!important} canvas{visibility:visible!important}')
                # 章节路线动画（如徒 21 保罗从推罗一路走来）会持续抢镜头，曾把安东尼亚堡机位拖到 7.7 级的黎巴嫩上空（D-390）：
                # 先停动画再跳，之后每秒核对中心，偏了就再停再跳；最后一次核对写进报告 cameraOk
                HOLD = "c => { const m = window.__seebibleMap; const k = m.getCenter(); const off = Math.hypot((k.lng - c.lon) * 94600, (k.lat - c.lat) * 111320); if (off > 30 || Math.abs(m.getZoom() - c.zoom) > 0.2) { m.stop(); m.jumpTo({center:[c.lon,c.lat],zoom:c.zoom,pitch:c.pitch,bearing:c.bearing}); return false; } return true; }"
                pg.evaluate("() => window.__seebibleMap.stop()")
                pg.evaluate(HOLD, {**cam, 'lon': cam['lon'] + 1})  # 必然偏，强制首次跳到机位
                for _ in range(18):
                    time.sleep(1)
                    pg.evaluate(HOLD, cam)
                time.sleep(3)
                camera_ok = pg.evaluate(HOLD, cam)
                if not camera_ok:
                    time.sleep(8)
                shot = out / f"{a.spec}-{cam['id']}.jpg"
                pg.screenshot(path=str(shot), type='jpeg', quality=80)
                target = spec['colors']['limestone']['lab']
                dab_of = lambda l: None if l is None else round(float(((l[1] - target[1]) ** 2 + (l[2] - target[2]) ** 2) ** 0.5), 1)
                # 整帧取色会把地面（沙色岩石）、远处城区也聚进「石色」簇，镜头越远越偏（D-386，远景 14.7 对近景 3.5）：
                # 只在建筑所在的那一块取色，整帧结果留作对照
                box = pg.evaluate(CROP_JS, cam)
                if box[2] - box[0] < 24 or box[3] - box[1] < 24:  # 取色点投到画面外（近景高俯角时会退化成一条线），退回整帧
                    w, h = Image.open(shot).size
                    box = [0, 0, w, h]
                crop = out / f"{a.spec}-{cam['id']}-crop.png"
                Image.open(shot).crop(tuple(box)).save(crop)
                lab_full = stone_lab(shot)
                lab = stone_lab(crop)
                if lab is None:  # numpy 数组不能用 or 兜底
                    lab = lab_full
                results.append({'camera': cam['id'], 'shot': str(shot), 'renderStoneLab': None if lab is None else [round(float(x), 1) for x in lab], 'colorDab': dab_of(lab),
                                'fullFrameStoneLab': None if lab_full is None else [round(float(x), 1) for x in lab_full], 'colorDabFullFrame': dab_of(lab_full), 'cropBox': box, 'onlyMonuments': ONLY, 'cameraOk': camera_ok, 'issues': []})
        finally:
            b.close()
finally:
    if server:
        server.terminate()

if not a.no_ai:
    work = out / f'{a.spec}-ai'
    work.mkdir(exist_ok=True)
    refs = []
    for c in (spec.get('referencePhotos') or spec['colors']['limestone']['photos']) + [spec.get('heroPhoto', '')]:
        if c:
            src = ROOT / 'public' / c.lstrip('/')
            if src.exists():
                shutil.copy(src, work / src.name); refs.append(src.name)
    for r in results:
        shutil.copy(r['shot'], work / Path(r['shot']).name)
        render = Path(r['shot']).name
        p1 = (f"你是古建筑复原审图员。目录 {work} 里：3D 截图 {render}；参考照片 {', '.join(refs)}（以色列博物馆 1:50 第二圣殿模型与遗址实拍）。"
              f"标准构件清单（尺寸与数量以古籍为准）：\n{comps}\n"
              "请打开这些图片，找出 3D 截图里『看得见的、与参考照片或构件清单明确不符』的地方：构件缺失、形状不对、比例明显失调、颜色材质不对。"
              "不算问题：镜头角度不同、光照阴影、远处雾气、画面里看不到的构件、风格是简化体块。拿不准就不报。"
              '只回 JSON：{"issues":[{"component":"构件 id 或 other","problem":"具体哪里不一样","fix":"怎么改"}]}，最多 6 条。')
        r1 = agy(p1, work) or {}
        issues = r1.get('issues') or []
        if issues:
            listing = '\n'.join(f"{i}. [{x.get('component')}] {x.get('problem')}" for i, x in enumerate(issues))
            p2 = (f"你是第二位独立审图员，对别人的意见非常怀疑。目录 {work} 里有 3D 截图 {render} 和参考照片 {', '.join(refs)}。"
                  f"另一位审图员说 3D 有这些问题：\n{listing}\n请亲自打开图片逐条复核。只有在截图里确实看得见、且和参考照片明确不符时才算成立；"
                  '镜头、光照、雾气、看不到的部分一律不成立。只回 JSON：{"verdicts":[{"i":编号,"ok":true|false}]}')
            r2 = agy(p2, work) or {}
            ok = {int(v['i']) for v in r2.get('verdicts', []) if v.get('ok') is True}
            for i, x in enumerate(issues):
                x['confirmed'] = i in ok
        r['issues'] = issues

for r in results:
    (out / f"{a.spec}-{r['camera']}.json").write_text(json.dumps(r, ensure_ascii=False, indent=1))
print(json.dumps({'spec': a.spec, 'onlyMonuments': ONLY, 'results': [{k: r[k] for k in ('camera', 'colorDab', 'cameraOk', 'issues')} for r in results]}, ensure_ascii=False))

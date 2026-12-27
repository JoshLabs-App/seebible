#!/usr/bin/env python3
"""
圣经世界端到端运行时自审与自优化验收引擎（audit:world）：
单一无头 Chromium WebGL 实例串联真实运行时探针（不过审直接返回非零退出码）：
  1. [Probe B · 顶部无框天际柔雾经文与 390px 手机零溢出实测]：
     - getComputedStyle 实测 .stage-map-caption 零实色背景、零边框、零阴影，手机视口 scrollWidth <= innerWidth。
  2. [Probe C · 无缝三维地球 ⇄ 太空系往返防劫持实测]：
     - 真实拖拽右侧远近拉杆进入太空并等待 1.9s 越过异步 DEM 加载窗口，断言零闪现「创世记 Ch. 33 / 河东开阔平原」，再滚轮推进直回无缝三维地球。
  3. [Probe A · 手绘地名图实测]（D-518 起近景不再画三维城，地名处立手绘图；O-68 由原「耶路撒冷三维城」探针改来）：
     - 登记表 src/data/landmarkPictures.ts 里每张图在 public/sprites/map/ 都有文件；
     - 6 个机位逐个飞到地名跟前：地名带着登记的那张图、图片层没被收起、图片已下载进地图、地名图确实画在屏幕上
       （把图片层关掉再截一张，地名上方那一块画面必须明显变化）。
  4. [Probe D · 6 机位审片总表合成]：
     - 输出 3x2 审片大表，供每次上线前视觉自检闭环。
自检：--break missing（拦掉地名图下载）或 --break hidden（把图片层收起）时本脚本必须报错，用来确认探针拦得住问题。
"""

import argparse
import json
import re
from pathlib import Path
import socket
import subprocess
import sys
import tempfile
import time

from PIL import Image, ImageChops, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = ROOT / "assets-source" / "sprint-raw" / "_qa" / "world_self_audit.jpg"
LANDMARK_TABLE = ROOT / "src" / "data" / "landmarkPictures.ts"
MAP_SPRITE_DIR = ROOT / "public" / "sprites" / "map"
PICTURE_LAYER = "bible-landmarks-pictures"

# (机位名, 审片表标题, 读经页, 地名 id)：坐标与图片名都从页面和登记表现取，不在这里写死
PICTURE_VIEWS = [
    ("1_ot_jerusalem", "1. 王上 8 · 耶路撒冷圣殿", "book=1kgs&ch=8&tab=read", "ke_jerusalem_temple"),
    ("2_ot_samaria", "2. 王上 8 · 撒马利亚", "book=1kgs&ch=8&tab=read", "ke_samaria"),
    ("3_ot_babylon", "3. 王上 8 · 巴比伦", "book=1kgs&ch=8&tab=read", "ke_babylon"),
    ("4_nt_jerusalem", "4. 太 21 · 耶路撒冷圣殿", "book=matt&ch=21&tab=read", "gp_jerusalem"),
    ("5_nt_bethlehem", "5. 太 21 · 伯利恒", "book=matt&ch=21&tab=read", "gp_bethlehem"),
    ("6_nt_capernaum", "6. 太 21 · 迦百农", "book=matt&ch=21&tab=read", "gp_capernaum"),
]
PICTURE_ZOOM, PICTURE_PITCH, PICTURE_BEARING = 12.6, 54, -18
# 地名上方那一块（手绘图在 12.6 级约 152 像素见方，底边落在地名点上）
PICTURE_BOX = (-92, -168, 92, 8)


def read_landmark_table() -> dict[str, str]:
    """登记表里「地名 id -> 图片名」，只取 LANDMARK_PICTURES 那一段"""
    text = LANDMARK_TABLE.read_text(encoding="utf-8")
    start = text.index("export const LANDMARK_PICTURES:")
    body = text[start : text.index("\n};", start)]
    return dict(re.findall(r"^\s*([A-Za-z0-9_]+):\s*'([^']+)'", body, flags=re.M))


def changed_ratio(a: Path, b: Path, box: tuple[int, int, int, int]) -> float:
    """两张截图在 box 里明显不同的像素占比"""
    ia = Image.open(a).convert("RGB").crop(box)
    ib = Image.open(b).convert("RGB").crop(box)
    diff = ImageChops.difference(ia, ib).convert("L")
    hist = diff.histogram()
    total = max(1, ia.size[0] * ia.size[1])
    return sum(hist[25:]) / total


def load_font(size: int) -> ImageFont.FreeTypeFont | ImageFont.ImageFont:
    for cand in (
        "/System/Library/Fonts/STHeiti Medium.ttc",
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
    ):
        if Path(cand).exists():
            try:
                return ImageFont.truetype(cand, size=size)
            except OSError:
                pass
    return ImageFont.load_default()


def find_free_port() -> int:
    with socket.socket() as s:
        s.bind(("127.0.0.1", 0))
        return int(s.getsockname()[1])


def wait_port(host: str, port: int, timeout: float = 20.0) -> None:
    deadline = time.time() + timeout
    while time.time() < deadline:
        try:
            with socket.create_connection((host, port), timeout=0.5):
                return
        except OSError:
            time.sleep(0.25)
    raise TimeoutError(f"端口 {host}:{port} 启动超时")


def build_grid(shots: list[tuple[str, Path, dict]], summary_banner: str, out_path: Path) -> None:
    cols, rows = 3, 2
    cell_w, cell_h, head_h, top_bar_h = 640, 400, 46, 44
    f_banner = load_font(17)
    f_title = load_font(15)
    f_meta = load_font(12)
    canvas = Image.new("RGB", (cols * cell_w, top_bar_h + rows * (cell_h + head_h)), (22, 20, 18))
    draw = ImageDraw.Draw(canvas)
    draw.rectangle([0, 0, cols * cell_w, top_bar_h], fill=(28, 42, 32))
    draw.text((14, 11), summary_banner, fill=(232, 246, 224), font=f_banner)

    for i, (title, p, snap) in enumerate(shots):
        c, r = i % cols, i // cols
        x0, y0 = c * cell_w, top_bar_h + r * (cell_h + head_h)
        draw.rectangle([x0, y0, x0 + cell_w, y0 + head_h], fill=(32, 30, 28))
        draw.text((x0 + 10, y0 + 5), title, fill=(246, 232, 198), font=f_title)
        draw.text(
            (x0 + 10, y0 + 26),
            f"图={snap.get('pic')} | 已下载={snap.get('hasImage')} | 上屏={snap.get('rendered')} | 开关画面变化={snap.get('shownDiff')}",
            fill=(178, 196, 174),
            font=f_meta,
        )
        img = Image.open(p).convert("RGB").resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        canvas.paste(img, (x0, y0 + head_h))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="JPEG", quality=92)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:5193")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    parser.add_argument("--pictures-only", action="store_true", help="只跑手绘地名图那一段（自检时省时间）")
    parser.add_argument("--break", dest="sabotage", choices=["missing", "hidden"], help="自检用：故意弄坏地名图，脚本应当报错")
    args = parser.parse_args()

    proc = None
    base_url = args.url.rstrip("/")
    failures: list[str] = []
    console_errors: list[str] = []

    try:
        try:
            host_port = base_url.split("://", 1)[1].split("/", 1)[0]
            h, pt = host_port.split(":")
            with socket.create_connection((h, int(pt)), timeout=1.0):
                pass
        except Exception:
            port = find_free_port()
            base_url = f"http://127.0.0.1:{port}"
            proc = subprocess.Popen(
                ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(port), "--strictPort"],
                cwd=str(ROOT),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            wait_port("127.0.0.1", port, timeout=20.0)

        with tempfile.TemporaryDirectory() as tmp:
            tmp_dir = Path(tmp)
            with sync_playwright() as pw:
                browser = pw.chromium.launch(
                    headless=True,
                    args=[
                        "--use-gl=angle",
                        "--use-angle=swiftshader",
                        "--enable-webgl",
                        "--ignore-gpu-blocklist",
                    ],
                )
                try:
                    # ---------------------------------------------------------
                    # Probe B & C: 390px 手机视口 UI 无框通透度 + 零溢出 + 太空往返防劫持
                    # ---------------------------------------------------------
                    if not args.pictures_only:
                        m_ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=2)
                        m_page = m_ctx.new_page()
                        m_page.on("pageerror", lambda err: console_errors.append(str(err)))
                        m_page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

                        m_page.goto(f"{base_url}/?book=1kgs&ch=8&tab=read&device=phone&debug=1", wait_until="domcontentloaded", timeout=30000)
                        m_page.wait_for_selector(".seamless-atlas-shell", timeout=60000)
                        m_page.wait_for_selector(".scale-ruler-rail", timeout=60000)
                        m_page.wait_for_timeout(3200)
                        # 入场镜头还在飞时读数会停在半路（软件渲染下实测要 40–70s 才落定，随本机负载变）：等它落定（最多 120s）再读，断言不变
                        try:
                            m_page.wait_for_function(
                                "() => /(4\\.9|5\\.0|5\\.1) km/.test(document.querySelector('.scale-ruler[data-side=\"right\"]')?.getAttribute('data-readout') || '')",
                                timeout=120000,
                            )
                        except Exception:
                            pass

                        ui_probe = m_page.evaluate(
                            """() => {
                              const cap = document.querySelector('.stage-map-caption');
                              const cs = cap ? getComputedStyle(cap) : null;
                              const ruler = document.querySelector('.scale-ruler[data-side="right"]');
                              const snd = typeof window.__seebibleSoundDebug === 'function' ? window.__seebibleSoundDebug() : null;
                              return {
                                overflowX: document.documentElement.scrollWidth - window.innerWidth,
                                hasMist: Boolean(document.querySelector('.stage-caption-top-mist')),
                                captionBg: cs ? cs.backgroundColor : 'missing',
                                captionBorder: cs ? cs.borderTopWidth : 'missing',
                                captionShadow: cs ? cs.boxShadow : 'missing',
                                readoutText: ruler ? (ruler.getAttribute('data-readout') || '').trim() : '',
                                sound: snd,
                              };
                            }"""
                        )
                        if ui_probe["overflowX"] > 0:
                            failures.append(f"390px 手机视口存在横向溢出: +{ui_probe['overflowX']}px")
                        if ui_probe["captionBg"] not in ("rgba(0, 0, 0, 0)", "transparent", "missing"):
                            failures.append(f"顶部经文字幕出现实色背景框: {ui_probe['captionBg']}")
                        if ui_probe["captionBorder"] not in ("0px", "missing") or ui_probe["captionShadow"] not in ("none", "missing"):
                            failures.append(f"顶部经文字幕残留边框或盒阴影: border={ui_probe['captionBorder']} shadow={ui_probe['captionShadow']}")
                        if "5.0 km" not in ui_probe["readoutText"] and "4.9 km" not in ui_probe["readoutText"] and "5.1 km" not in ui_probe["readoutText"]:
                            failures.append(f"默认入场视距未落在约 5.0 km: 实测标尺读数为 '{ui_probe['readoutText']}'")
                        snd = ui_probe.get("sound")
                        if snd:
                            if len(snd.get("ambIds", [])) > 1:
                                failures.append(f"声景违规: 同时叠播了多条环境循环声 {snd.get('ambIds')}")
                            if snd.get("bgmTargetGain", 0) > 0 and snd.get("ambTargetGain", 0) > snd.get("bgmTargetGain", 0) * 0.62:
                                failures.append(f"声景违规: 环境声增益({snd.get('ambTargetGain')})未压在配乐({snd.get('bgmTargetGain')})之下")
                            if snd.get("creatures") or snd.get("cue"):
                                failures.append("声景违规: 仍残留自动触发的 10s 假动物/切幕号角短曲")

                        # 真实拖拽右侧远近拉杆上拉越过「地球」进太空（一根杆到顶是「无限」，D-538；这里停在地球与太阳系之间）
                        # -> 等待 1.9s 越过异步 DEM 加载 -> 再滚轮推进回三维地球
                        ruler_box = m_page.locator('.scale-ruler[data-side="right"] .scale-ruler-track').first.bounding_box()
                        if not ruler_box:
                            failures.append("未找到右侧时空尺度标尺 (.scale-ruler-track)！")
                        else:
                            rx = ruler_box["x"] + ruler_box["width"] * 0.5
                            m_page.mouse.move(rx, ruler_box["y"] + ruler_box["height"] * 0.72)
                            m_page.mouse.down()
                            for step in range(12):
                                ry = ruler_box["y"] + ruler_box["height"] * (0.72 - 0.026 * (step + 1))
                                m_page.mouse.move(rx, ry)
                                m_page.wait_for_timeout(35)
                            m_page.mouse.up()

                        # 开发服务首次进太空要现拉宇宙分包：先等太空段拉杆出现（最多 15s），再照旧多等 1.9s 越过异步 DEM。
                        # 太空段默认只有画面、拉杆、一节经文（事项 216 第二轮），遥测数字收在「资料」里，所以认拉杆不认数字。
                        try:
                            m_page.wait_for_selector('.scale-ruler[data-mode="cosmos"]', timeout=15000)
                        except Exception:
                            pass
                        m_page.wait_for_timeout(1900)
                        space_txt = m_page.locator("body").inner_text()
                        if "创世记 Ch. 33" in space_txt or "河东开阔平原" in space_txt:
                            failures.append("上拉至太空时误跳回旧版『创世记 Ch. 33 · 河东开阔平原』！")
                        if m_page.locator('.scale-ruler[data-mode="cosmos"]').count() != 1:
                            failures.append("上拉至太空后未挂载太空段拉杆 (.scale-ruler[data-mode=cosmos])！")
                        if m_page.locator(".cosmic-awe-bar, .starfield-scripture-layer").count() != 0:
                            failures.append("太空段默认应只有画面、拉杆、一节经文：遥测数字或四角经文没有收进「资料」！")

                        m_page.mouse.move(195, 420)
                        for _ in range(40):
                            m_page.mouse.wheel(0, -240)
                            m_page.wait_for_timeout(45)
                            if m_page.locator(".seamless-atlas-shell").count() == 1:
                                break
                        m_page.wait_for_timeout(850)
                        if m_page.locator(".seamless-atlas-shell").count() != 1:
                            failures.append("从太空滚轮放大未能无缝回到三维地球 (.seamless-atlas-shell)！")
                        m_ctx.close()

                    # ---------------------------------------------------------
                    # Probe A & D: 手绘地名图（登记、下载、上屏）实测 + 6 机位审片表
                    # ---------------------------------------------------------
                    table = read_landmark_table()
                    if len(table) < 40:
                        failures.append(f"地名图登记表读出来只有 {len(table)} 条（应有上百条），登记表格式变了或被清空")
                    for lm_id, pic in sorted(table.items()):
                        f = MAP_SPRITE_DIR / f"{pic}.webp"
                        if not f.exists() or f.stat().st_size < 1500:
                            failures.append(f"地名图文件缺失或是空图: {lm_id} -> public/sprites/map/{pic}.webp")

                    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
                    if args.sabotage == "missing":
                        ctx.route("**/sprites/map/*.webp", lambda route: route.abort())
                    page = ctx.new_page()
                    page.on("pageerror", lambda err: console_errors.append(str(err)))
                    if args.sabotage != "missing":
                        page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

                    def collapse_cast_strip() -> None:
                        page.evaluate(
                            "() => { const b = document.querySelector('.stage-cast-toggle'); if (b && b.textContent && b.textContent.includes('收起')) b.click(); }"
                        )

                    def picture_state(lm_id: str) -> dict:
                        return page.evaluate(
                            """async ([layer, id, zoom, pitch, bearing]) => {
                              const m = window.__seebibleMap;
                              const out = { hasLayer: Boolean(m && m.getLayer(layer)), inSource: false, pic: null, hasImage: false, rendered: false };
                              if (!out.hasLayer) return out;
                              const data = await m.getSource('bible-landmarks').getData();
                              const f = (data.features || []).find((x) => x.properties && x.properties.id === id);
                              if (!f) return out;
                              out.inSource = true;
                              out.pic = f.properties.pic || null;
                              const [lon, lat] = f.geometry.coordinates;
                              const c = m.getCenter();
                              // 章节运镜会把镜头带走：没停在地名跟前就再钉一次
                              if (Math.abs(m.getZoom() - zoom) > 0.12 || Math.abs(c.lng - lon) > 0.004 || Math.abs(c.lat - lat) > 0.004) {
                                m.stop();
                                m.jumpTo({ center: [lon, lat], zoom, pitch, bearing });
                                m.triggerRepaint();
                                out.moved = true;
                              }
                              out.filter = JSON.stringify(m.getFilter(layer));
                              out.visibility = m.getLayoutProperty(layer, 'visibility') || 'visible';
                              out.hasImage = Boolean(out.pic) && m.hasImage('lmpic:' + out.pic);
                              out.rendered = m.queryRenderedFeatures(undefined, { layers: [layer] }).some((x) => x.properties.id === id);
                              out.settled = !out.moved && m.loaded() && m.areTilesLoaded();
                              const p = m.project([lon, lat]);
                              const r = m.getCanvas().getBoundingClientRect();
                              out.x = Math.round(r.left + p.x);
                              out.y = Math.round(r.top + p.y);
                              return out;
                            }""",
                            [PICTURE_LAYER, lm_id, PICTURE_ZOOM, PICTURE_PITCH, PICTURE_BEARING],
                        )

                    def set_pictures_visible(on: bool) -> None:
                        page.evaluate(
                            "([layer, v]) => { const m = window.__seebibleMap; m.setLayoutProperty(layer, 'visibility', v); m.triggerRepaint(); }",
                            [PICTURE_LAYER, "visible" if on else "none"],
                        )
                        page.wait_for_timeout(900)

                    shots: list[tuple[str, Path, dict]] = []
                    current_query = None
                    for key, title, query, lm_id in PICTURE_VIEWS:
                        expected = table.get(lm_id)
                        if query != current_query:
                            page.goto(f"{base_url}/?{query}&device=phone&debug=1", wait_until="domcontentloaded", timeout=30000)
                            current_query = query
                            try:
                                page.wait_for_function(
                                    "(layer) => Boolean(window.__seebibleMap && window.__seebibleMap.getLayer(layer))", arg=PICTURE_LAYER, timeout=60000
                                )
                            except Exception:
                                failures.append(f"[{key}] 地图上没有地名图片层（{PICTURE_LAYER}），手绘地名图整层没挂上")
                                break
                            page.wait_for_timeout(2400)
                            if args.sabotage == "hidden":
                                page.evaluate("(layer) => window.__seebibleMap.setFilter(layer, ['==', ['get', 'pic'], ''])", PICTURE_LAYER)

                        st: dict = {}
                        deadline = time.time() + 45
                        while time.time() < deadline:
                            st = picture_state(lm_id)
                            collapse_cast_strip()
                            if not st.get("inSource") or (st.get("settled") and st.get("hasImage") and st.get("rendered")):
                                break
                            page.wait_for_timeout(700)

                        p_on = tmp_dir / f"{key}.png"
                        page.screenshot(path=str(p_on), timeout=60000, animations="disabled")
                        st["shownDiff"] = None
                        if not st.get("inSource"):
                            failures.append(f"[{key}] 地图地名数据里没有 {lm_id}，这一处地名没上图")
                        elif not expected:
                            failures.append(f"[{key}] 登记表里 {lm_id} 没有配图")
                        elif st.get("pic") != expected:
                            failures.append(f"[{key}] {lm_id} 应立「{expected}」这张图，地图上带的是「{st.get('pic')}」")
                        elif st.get("visibility") != "visible" or st.get("filter") != '["has","pic"]':
                            failures.append(f"[{key}] 地名图片层被收起了: visibility={st.get('visibility')} filter={st.get('filter')}")
                        elif not st.get("hasImage"):
                            failures.append(f"[{key}] 地名图「{expected}」没下载进地图（文件取不到或解码失败）")
                        elif not st.get("rendered"):
                            failures.append(f"[{key}] 飞到 {lm_id} 跟前，地名图「{expected}」没画出来")
                        else:
                            # 真上屏了没有：先连截两张量出画面自己的抖动，再关掉图片层截一张，地名上方那一块必须明显变化
                            box = (
                                max(0, st["x"] + PICTURE_BOX[0]),
                                max(0, st["y"] + PICTURE_BOX[1]),
                                min(1280, st["x"] + PICTURE_BOX[2]),
                                min(800, st["y"] + PICTURE_BOX[3]),
                            )
                            p_on2 = tmp_dir / f"{key}_again.png"
                            p_off = tmp_dir / f"{key}_off.png"
                            # 刚飞到时地形瓦片还在补、镜头余动未停：等连续两张基本一样再比（最多 10 轮）
                            noise = 1.0
                            for _ in range(10):
                                page.wait_for_timeout(600)
                                page.screenshot(path=str(p_on2), timeout=60000, animations="disabled")
                                noise = changed_ratio(p_on, p_on2, box)
                                if noise < 0.02:
                                    break
                                page.screenshot(path=str(p_on), timeout=60000, animations="disabled")
                            set_pictures_visible(False)
                            page.screenshot(path=str(p_off), timeout=60000, animations="disabled")
                            set_pictures_visible(True)
                            shown = changed_ratio(p_on2, p_off, box)
                            st["shownDiff"] = f"{shown:.0%}"
                            if shown < 0.08 or shown < noise * 2 + 0.04:
                                failures.append(
                                    f"[{key}] 地名图「{expected}」在屏幕上看不出来：关掉图片层前后那一块只变了 {shown:.1%}（画面自身抖动 {noise:.1%}）"
                                )
                        shots.append((title, p_on, st))

                    ctx.close()
                finally:
                    browser.close()

            status_str = "PASS" if (not failures and not console_errors) else f"FAIL ({len(failures)} issues, {len(console_errors)} consoleErrs)"
            banner = f"[audit:world {status_str}] 手绘地名图 登记/下载/上屏 | 太空往返防跳创33 | 390px无框字幕通透"
            if len(shots) == len(PICTURE_VIEWS):
                build_grid(shots, banner, args.out)

            report = {
                "ok": len(failures) == 0 and len(console_errors) == 0,
                "auditSheet": str(args.out) if len(shots) == len(PICTURE_VIEWS) else None,
                "landmarkPictures": [
                    {"view": t, "pic": st.get("pic"), "hasImage": st.get("hasImage"), "rendered": st.get("rendered"), "shownDiff": st.get("shownDiff")}
                    for t, _p, st in shots
                ],
                "failures": failures,
                "consoleErrors": console_errors[:10],
            }
            print(json.dumps(report, ensure_ascii=False, indent=2))
            return 0 if report["ok"] else 1
    finally:
        if proc is not None:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    sys.exit(main())

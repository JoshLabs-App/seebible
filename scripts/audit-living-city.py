#!/usr/bin/env python3
"""
活主城第四道自动反审门禁（audit:cities）：
- 使用单一 Playwright Chromium 实例顺序采集耶路撒冷 6 个标准化验收机位（含跨时代对照 & 180° 防倒跑反转）；
- 统计 consoleErrors 与 window.__livingCityAudit 内存实况（时代切换、群像计数、近景压字）；
- 合成 3x2 带题注验收大表（<artifactDir>/qa-sheets/jerusalem_living_audit.jpg）供独立双红队盲审。
"""

import argparse
import os
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
DEFAULT_OUT = Path("/Users/joshua/.gemini/antigravity/brain/cfa74327-a981-405b-8445-b667e93046dd/qa-sheets/jerusalem_living_audit.jpg")

VIEWS = [
    ("1_macro", "1. 宏观全城 · 护坡接地/无现代路网", "book=1kgs&ch=8&tab=read", 31.7780, 35.2354, 13.4, 54, -22),
    ("2_east", "2. 东南近景 · 圣殿朝东/铜海/青烟", "book=1kgs&ch=8&tab=read", 31.7780, 35.2354, 14.2, 56, -42),
    ("3_west", "3. 西南近景 · 大卫城/王宫合院/阴影", "book=1kgs&ch=8&tab=read", 31.7780, 35.2354, 14.2, 54, 34),
    ("4_detail", "4. 超近特写 · 约柜/铜海/东广场", "book=1kgs&ch=8&tab=read", 31.78140, 35.23645, 15.45, 56, -28),
    ("5_north180", "5. 180°北向同距 · 旋转8向防倒跑", "book=1kgs&ch=8&tab=read", 31.7780, 35.2354, 14.4, 54, 162),
    ("6_nt_herod", "6. 新约近景 · 太21希律殿(无约柜)", "book=matt&ch=21&tab=read", 31.7780, 35.2354, 14.5, 54, -36),
]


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


def build_grid(shots: list[tuple[str, Path, dict]], out_path: Path) -> None:
    cols, rows = 3, 2
    cell_w, cell_h, head_h = 640, 400, 48
    f_title = load_font(16)
    f_meta = load_font(12)
    canvas = Image.new("RGB", (cols * cell_w, rows * (cell_h + head_h)), (24, 22, 20))
    draw = ImageDraw.Draw(canvas)
    for i, (title, p, snap) in enumerate(shots):
        c, r = i % cols, i // cols
        x0, y0 = c * cell_w, r * (cell_h + head_h)
        draw.rectangle([x0, y0, x0 + cell_w, y0 + head_h], fill=(32, 30, 28))
        era_tag = snap.get("era", "?")
        t_vis = f"1st:{snap.get('firstTempleVisible')} 2nd:{snap.get('secondTempleVisible')}"
        draw.text((x0 + 10, y0 + 5), f"{title}", fill=(246, 232, 198), font=f_title)
        draw.text((x0 + 10, y0 + 27), f"era={era_tag} | {t_vis} | crowds={snap.get('crowdCount')} | zoom={snap.get('zoom')}", fill=(178, 196, 174), font=f_meta)
        img = Image.open(p).convert("RGB").resize((cell_w, cell_h), Image.Resampling.LANCZOS)
        canvas.paste(img, (x0, y0 + head_h))
    out_path.parent.mkdir(parents=True, exist_ok=True)
    canvas.save(out_path, format="JPEG", quality=92)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="http://localhost:5193")
    parser.add_argument("--out", type=Path, default=DEFAULT_OUT)
    args = parser.parse_args()

    proc = None
    base_url = args.url.rstrip("/")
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

        console_errors: list[str] = []
        shots: list[tuple[str, Path, dict]] = []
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
                    ctx = browser.new_context(viewport={"width": 1280, "height": 800}, device_scale_factor=1)
                    page = ctx.new_page()
                    page.on("pageerror", lambda err: console_errors.append(str(err)))
                    page.on("console", lambda m: console_errors.append(m.text) if m.type == "error" else None)

                    def collapse_cast_strip() -> None:
                        page.evaluate(
                            "() => { const b = document.querySelector('.stage-cast-toggle'); if (b && b.textContent && b.textContent.includes('收起')) b.click(); }"
                        )

                    def lock_camera(lat: float, lon: float, zoom: float, pitch: float, bearing: float) -> dict:
                        for _ in range(8):
                            page.evaluate(f"window.__livingCityAudit.jumpTo({lat}, {lon}, {zoom}, {pitch}, {bearing})")
                            collapse_cast_strip()
                            page.wait_for_timeout(550)
                            s = page.evaluate("window.__livingCityAudit.getSnapshot('jerusalem')")
                            if s.get("loaded") and abs(float(s.get("zoom", 0)) - zoom) <= 0.12:
                                return s
                        return page.evaluate("window.__livingCityAudit.getSnapshot('jerusalem')")

                    # 按先近景预热 DEM 父级瓦片再回拍宏观顺序，避免首帧远景缺块，最后再按 VIEWS 原始顺序合成 3x2
                    order = [1, 2, 3, 4, 0, 5]
                    shot_map: dict[int, tuple[str, Path, dict]] = {}
                    current_query = None
                    for idx in order:
                        key, title, query, lat, lon, zoom, pitch, bearing = VIEWS[idx]
                        if query != current_query:
                            page.goto(f"{base_url}/?{query}&device=phone&debug=1", wait_until="domcontentloaded", timeout=30000)
                            page.wait_for_function("() => Boolean(window.__livingCityAudit)", timeout=25000)
                            current_query = query
                            page.wait_for_timeout(2800)

                        snap = lock_camera(lat, lon, zoom, pitch, bearing)
                        try:
                            page.wait_for_function("() => window.__livingCityAudit.isIdle()", timeout=18000)
                        except Exception:
                            pass
                        snap = lock_camera(lat, lon, zoom, pitch, bearing)
                        page.wait_for_timeout(1600)
                        p = tmp_dir / f"{key}.png"
                        page.screenshot(path=str(p), timeout=60000, animations="disabled")
                        shot_map[idx] = (title, p, snap)
                        print(f"[audit:cities] {key}: {snap}")
                    shots = [shot_map[i] for i in range(len(VIEWS))]
                    ctx.close()
                finally:
                    browser.close()

            build_grid(shots, args.out)
            print(f"[audit:cities] 合成 6 视角验收大表 -> {args.out}")
            print(f"[audit:cities] consoleErrors = {len(console_errors)}")
            if console_errors:
                for ce in console_errors[:10]:
                    print("  ERROR:", ce)
                return 1
            return 0
    finally:
        if proc is not None:
            proc.terminate()
            proc.wait(timeout=5)


if __name__ == "__main__":
    sys.exit(main())

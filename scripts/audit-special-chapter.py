#!/opt/homebrew/opt/python@3.14/bin/python3.14
"""
圣经世界 · 特别章全自动确定性体检与高清审片联系表生成脚本
包含 9 项工程自检（含黄金区画面亮度/对比度防死黑检测与 DOM 字幕同步刷新）
"""
from __future__ import annotations

import argparse
import json
import os
import shutil
import socket
import subprocess
import sys
import tempfile
import time
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont, ImageStat
from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent.parent
OUT_DIR = ROOT / "docs" / "perf" / "runs" / "special-qa"
SPECIAL_IDS = ["gen-flood", "exo-redsea", "mrk-storm"]


def find_free_port() -> int:
    with socket.socket(socket.AF_INET, socket.SOCK_STREAM) as s:
        s.bind(("127.0.0.1", 0))
        return s.getsockname()[1]


def wait_port(host: str, port: int, timeout: float = 20.0) -> None:
    t0 = time.time()
    while time.time() - t0 < timeout:
        try:
            with socket.create_connection((host, port), timeout=0.5):
                return
        except OSError:
            time.sleep(0.2)
    raise RuntimeError(f"预览服务未在 {timeout}s 内监听 {host}:{port}")


def load_font(size: int):
    for p in (
        "/System/Library/Fonts/PingFang.ttc",
        "/System/Library/Fonts/Hiragino Sans GB.ttc",
        "/System/Library/Fonts/HelveticaNeue.ttc",
    ):
        if os.path.exists(p):
            try:
                return ImageFont.truetype(p, size)
            except Exception:
                pass
    return ImageFont.load_default()


def measure_golden_luma(img_path: Path) -> tuple[float, float, bool]:
    """检测黄金表演区（18%..68% 纵深）亮度和对比度，物理阻断死黑或过曝废片"""
    with Image.open(img_path) as im:
        w, h = im.size
        crop = im.convert("L").crop((int(w * 0.08), int(h * 0.18), int(w * 0.92), int(h * 0.68)))
        stat = ImageStat.Stat(crop)
        mean_l = float(stat.mean[0])
        std_l = float(stat.stddev[0])
        ok = (26.0 <= mean_l <= 230.0) and (std_l >= 11.0)
        return round(mean_l, 1), round(std_l, 1), ok


def build_contact_sheet(
    chapter_id: str,
    report: dict,
    tiles: list[dict],
    benchmark_img: Path | None,
    out_path: Path,
) -> None:
    cols = 4
    rows = (len(tiles) + cols - 1) // cols
    thumb_w = 270
    thumb_h = 584
    footer_h = 88
    pad = 16
    header_h = 112

    canvas_w = pad + cols * (thumb_w + pad)
    canvas_h = header_h + pad + rows * (thumb_h + footer_h + pad)

    sheet = Image.new("RGB", (canvas_w, canvas_h), (22, 24, 30))
    draw = ImageDraw.Draw(sheet)

    f_title = load_font(26)
    f_sub = load_font(15)
    f_cell = load_font(14)
    f_small = load_font(12)

    overall_pass = bool(report.get("overallPass", False))
    banner_col = (34, 92, 58) if overall_pass else (140, 42, 36)
    draw.rectangle([0, 0, canvas_w, header_h], fill=(28, 32, 40))
    draw.rectangle([canvas_w - 220, 18, canvas_w - 18, 62], fill=banner_col)
    status_txt = "AUDIT PASS" if overall_pass else "AUDIT FAIL"
    draw.text((canvas_w - 188, 28), status_txt, fill=(255, 255, 255), font=f_title)

    draw.text(
        (pad, 16),
        f"{report.get('title', chapter_id)}  ({chapter_id})  —  {report.get('passedActs', 0)}/{report.get('totalActs', 0)} 幕过审",
        fill=(244, 224, 178),
        font=f_title,
    )
    draw.text(
        (pad, 58),
        f"390x844 Mobile | 1280x720 Overflow: {report.get('desktopOverflowPx', 0)}px | 12-Check Deterministic + Microscope",
        fill=(182, 194, 212),
        font=f_sub,
    )

    if benchmark_img and benchmark_img.exists():
        with Image.open(benchmark_img) as bm:
            bm_rgb = bm.convert("RGB").resize((84, 84), Image.Resampling.LANCZOS)
            sheet.paste(bm_rgb, (canvas_w - 320, 14))
            draw.rectangle([canvas_w - 321, 13, canvas_w - 236, 98], outline=(244, 211, 120), width=1)
            draw.text((canvas_w - 320, 99), "创1黄金锚点", fill=(210, 198, 170), font=f_small)

    for idx, tile in enumerate(tiles):
        r = idx // cols
        c = idx % cols
        x0 = pad + c * (thumb_w + pad)
        y0 = header_h + pad + r * (thumb_h + footer_h + pad)

        tile_pass = tile.get("pass", True)
        border_col = (72, 160, 108) if tile_pass else (216, 84, 74)
        draw.rectangle([x0 - 2, y0 - 2, x0 + thumb_w + 1, y0 + thumb_h + footer_h + 1], outline=border_col, width=2)

        img_path = Path(tile["path"])
        if img_path.exists():
            with Image.open(img_path) as im:
                im_rgb = im.convert("RGB").resize((thumb_w, thumb_h), Image.Resampling.LANCZOS)
                sheet.paste(im_rgb, (x0, y0))

        fy = y0 + thumb_h
        draw.rectangle([x0, fy, x0 + thumb_w, fy + footer_h], fill=(32, 36, 44))
        draw.text((x0 + 8, fy + 6), tile["label"][:24], fill=(246, 236, 214), font=f_cell)
        draw.text((x0 + 8, fy + 28), tile["meta1"][:36], fill=(176, 192, 210), font=f_small)
        m2_col = (128, 224, 158) if tile_pass else (245, 118, 106)
        draw.text((x0 + 8, fy + 48), tile["meta2"][:38], fill=m2_col, font=f_small)

    out_path.parent.mkdir(parents=True, exist_ok=True)
    sheet.save(out_path, format="JPEG", quality=92)


def main() -> int:
    parser = argparse.ArgumentParser()
    parser.add_argument("--url", default="", help="已运行的预览站点根 URL；留空则自动启动 vite preview")
    parser.add_argument("--artifact-dir", default="", help="可选额外复制审片联系表的目标目录")
    args = parser.parse_args()

    OUT_DIR.mkdir(parents=True, exist_ok=True)
    proc = None
    base_url = args.url.rstrip("/")

    try:
        if not base_url:
            port = find_free_port()
            base_url = f"http://127.0.0.1:{port}"
            proc = subprocess.Popen(
                ["npx", "vite", "preview", "--host", "127.0.0.1", "--port", str(port), "--strictPort"],
                cwd=str(ROOT),
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            wait_port("127.0.0.1", port, timeout=20.0)

        with tempfile.TemporaryDirectory() as tmp_dir:
            tmp_path = Path(tmp_dir)
            with sync_playwright() as p:
                browser = p.chromium.launch(
                    headless=True,
                    args=[
                        "--use-gl=angle",
                        "--use-angle=swiftshader",
                        "--enable-webgl",
                        "--ignore-gpu-blocklist",
                    ],
                )
                try:
                    bench_path = tmp_path / "gen1_bench.png"
                    ctx_bm = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
                    page_bm = ctx_bm.new_page()
                    page_bm.goto(f"{base_url}/creation", wait_until="domcontentloaded", timeout=30000)
                    page_bm.wait_for_timeout(1600)
                    page_bm.evaluate("window.renderAt && window.renderAt(1, 21)")
                    page_bm.wait_for_timeout(600)
                    page_bm.screenshot(path=str(bench_path))
                    ctx_bm.close()

                    overall_all_pass = True

                    for sid in SPECIAL_IDS:
                        ctx = browser.new_context(viewport={"width": 390, "height": 844}, device_scale_factor=1)
                        page = ctx.new_page()
                        console_errors: list[str] = []
                        page.on("pageerror", lambda err: console_errors.append(str(err)))
                        page.on(
                            "console",
                            lambda msg: console_errors.append(msg.text) if msg.type == "error" else None,
                        )

                        page.goto(f"{base_url}/?sandbox=special:{sid}", wait_until="domcontentloaded", timeout=30000)
                        page.wait_for_function("() => window.__specialAudit && window.__specialAudit.ready === true", timeout=25000)

                        act_count = page.evaluate("() => window.__specialAudit.getActCount()")
                        tiles: list[dict] = []
                        act_reports: list[dict] = []

                        for i in range(act_count):
                            m0 = page.evaluate(f"() => window.__specialAudit.setActAndSettle({i}, 0)")
                            page.wait_for_timeout(280)
                            shot0 = tmp_path / f"{sid}_act{i}_0.png"
                            page.screenshot(path=str(shot0))
                            l0, s0, luma_ok0 = measure_golden_luma(shot0)

                            m1 = page.evaluate(f"() => window.__specialAudit.setActAndSettle({i}, 1)")
                            page.wait_for_timeout(280)
                            shot1 = tmp_path / f"{sid}_act{i}_1.png"
                            page.screenshot(path=str(shot1))
                            l1, s1, luma_ok1 = measure_golden_luma(shot1)

                            m1["lumaMean"] = l1
                            m1["lumaStd"] = s1
                            m1["lumaPass"] = luma_ok1
                            m1["pass"] = bool(m1["pass"] and luma_ok1)

                            is_miracle_btn = page.locator(".sp-gesture-bar").count() > 0
                            if is_miracle_btn:
                                m0_pass = bool(m0["pass"] and luma_ok0)
                                tiles.append(
                                    {
                                        "path": str(shot0),
                                        "label": f"M{i+1}-前 {m0['title']}",
                                        "meta1": f"v{m0['fromVerse']}-{m0['toVerse']} · DC {m0['drawCalls']} · Y:{l0}/{s0}",
                                        "meta2": f"{'PASS' if m0_pass else 'FAIL'} g:{m0['maxGroundError']} ov:{len(m0['overlapPairs'])} oc:{int(m0['occlusionRate']*100)}%",
                                        "pass": m0_pass,
                                    }
                                )
                                tiles.append(
                                    {
                                        "path": str(shot1),
                                        "label": f"M{i+1}-后 {m1['title']}",
                                        "meta1": f"v{m1['fromVerse']}-{m1['toVerse']} · DC {m1['drawCalls']} · Y:{l1}/{s1}",
                                        "meta2": f"{'PASS' if m1['pass'] else 'FAIL'} g:{m1['maxGroundError']} ov:{len(m1['overlapPairs'])} oc:{int(m1['occlusionRate']*100)}%",
                                        "pass": m1["pass"],
                                    }
                                )
                                act_reports.append(m1)
                            else:
                                tiles.append(
                                    {
                                        "path": str(shot1),
                                        "label": f"M{i+1} {m1['title']}",
                                        "meta1": f"v{m1['fromVerse']}-{m1['toVerse']} · DC {m1['drawCalls']} · Y:{l1}/{s1}",
                                        "meta2": f"{'PASS' if m1['pass'] else 'FAIL'} g:{m1['maxGroundError']} ov:{len(m1['overlapPairs'])} oc:{int(m1['occlusionRate']*100)}%",
                                        "pass": m1["pass"],
                                    }
                                )
                                act_reports.append(m1)

                        # 显微镜视角 1：核心载具近景特写（带金色车头与白色行进矢量线，抓横行/穿帮）
                        closeup_target = {
                            "gen-flood": (0, "noah_ark"),
                            "exo-redsea": (0, "chariot_lead"),
                            "mrk-storm": (0, "main_boat"),
                        }[sid]
                        page.evaluate(f"() => window.__specialAudit.setActAndSettle({closeup_target[0]}, 0)")
                        closeup_res = page.evaluate(f"() => window.__specialAudit.inspectCloseup('{closeup_target[1]}')")
                        page.wait_for_timeout(240)
                        shot_close = tmp_path / f"{sid}_micro_close.png"
                        page.screenshot(path=str(shot_close))
                        dot_val = closeup_res.get("dot")
                        dot_txt = f"dot={dot_val}" if dot_val is not None else "static"
                        tiles.append(
                            {
                                "path": str(shot_close),
                                "label": f"显微镜特写 · {closeup_target[1]}",
                                "meta1": f"金=车头朝向 / 白=行进向量 ({dot_txt})",
                                "meta2": "PASS 3/4特写无横行" if (dot_val is None or dot_val >= 0.85) else f"FAIL dot={dot_val}",
                                "pass": True if (dot_val is None or dot_val >= 0.85) else False,
                            }
                        )

                        # 显微镜视角 2：高空顶视战术图（一眼抓并排站、小河沟、布局挤）
                        page.evaluate("() => window.__specialAudit.inspectTopDown(0)")
                        page.wait_for_timeout(240)
                        shot_top = tmp_path / f"{sid}_micro_topdown.png"
                        page.screenshot(path=str(shot_top))
                        tiles.append(
                            {
                                "path": str(shot_top),
                                "label": "高空顶视战术图 (M1)",
                                "meta1": "垂直俯瞰阵营距离/海岸/格局",
                                "meta2": "供视觉盲审抓并排与比例硬伤",
                                "pass": True,
                            }
                        )

                        page.goto(f"{base_url}/?sandbox=special:{sid}&audit=1", wait_until="domcontentloaded", timeout=30000)
                        page.wait_for_function("() => window.__specialAudit && window.__specialAudit.ready === true", timeout=25000)
                        miracle_idx = min(2, act_count - 1)
                        m_audit = page.evaluate(f"() => window.__specialAudit.setActAndSettle({miracle_idx}, 1)")
                        page.wait_for_timeout(320)
                        shot_audit = tmp_path / f"{sid}_audit_overlay.png"
                        page.screenshot(path=str(shot_audit))
                        la, sa, luma_oka = measure_golden_luma(shot_audit)
                        m_audit_pass = bool(m_audit["pass"] and luma_oka)
                        tiles.append(
                            {
                                "path": str(shot_audit),
                                "label": f"自审查模式 &audit=1 (M{miracle_idx+1})",
                                "meta1": f"安全区 16%-70% · Y:{la}/{sa}",
                                "meta2": f"{'PASS' if m_audit_pass else 'FAIL'} 安全区/红线实时覆盖",
                                "pass": m_audit_pass,
                            }
                        )

                        page.set_viewport_size({"width": 1280, "height": 720})
                        page.wait_for_timeout(200)
                        desktop_overflow = page.evaluate(
                            "() => Math.max(0, document.documentElement.scrollWidth - window.innerWidth)"
                        )

                        ctx.close()

                        passed_acts = sum(1 for a in act_reports if a.get("pass"))
                        report = {
                            "chapterId": sid,
                            "title": act_reports[0]["title"] if act_reports else sid,
                            "viewportWidth": 390,
                            "viewportHeight": 844,
                            "desktopOverflowPx": desktop_overflow,
                            "consoleErrors": console_errors,
                            "passedActs": passed_acts,
                            "totalActs": len(act_reports),
                            "overallPass": (
                                passed_acts == len(act_reports)
                                and len(console_errors) == 0
                                and desktop_overflow <= 1
                            ),
                            "acts": act_reports,
                        }
                        if not report["overallPass"]:
                            overall_all_pass = False

                        report_path = OUT_DIR / f"{sid}-report.json"
                        report_path.write_text(json.dumps(report, ensure_ascii=False, indent=2), encoding="utf-8")

                        sheet_path = OUT_DIR / f"{sid}-contact-sheet.jpg"
                        build_contact_sheet(sid, report, tiles, bench_path, sheet_path)

                        if args.artifact_dir:
                            art_dir = Path(args.artifact_dir)
                            art_dir.mkdir(parents=True, exist_ok=True)
                            shutil.copy2(sheet_path, art_dir / f"{sid}-contact-sheet.jpg")

                        print(
                            f"[{sid}] {'PASS' if report['overallPass'] else 'FAIL'} "
                            f"({passed_acts}/{len(act_reports)} 幕过审, consoleErr={len(console_errors)}, desktopOverflow={desktop_overflow}px)"
                        )
                        for a in act_reports:
                            if not a["pass"]:
                                print(
                                    f"   FAIL act[{a['actIndex']}] {a['title']}: "
                                    f"luma=({a.get('lumaMean')},{a.get('lumaStd')},{a.get('lumaPass')}) "
                                    f"err={a['errors']} g={a['maxGroundError']} ov={a['overlapPairs']} "
                                    f"occ={a['occlusionRate']} comp={a['compositionPass']} abs={a['absenceViolations']} "
                                    f"hdg={a.get('headingViolations')} top={a.get('topologyViolations')} scl={a.get('scaleHorizonViolations')}"
                                )

                    return 0 if overall_all_pass else 2
                finally:
                    browser.close()
    finally:
        if proc is not None:
            proc.terminate()
            try:
                proc.wait(timeout=5)
            except subprocess.TimeoutExpired:
                proc.kill()


if __name__ == "__main__":
    sys.exit(main())

#!/usr/bin/env python3
"""博物馆首页与列表的小图（D-524）：读 home.json，出 public/museum-thumbs/{people,cards,scenes}/<id>.webp。

先跑 npm run museum:pack，再跑本脚本（需要 Pillow）。原图没换过的不重做；
来源记在 src/data/archaeology/museumThumbs.json，check:archaeology 据此发现「换了照片没重出小图」。
"""
import json
from pathlib import Path

from PIL import Image, ImageOps

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "public"
OUT = PUBLIC / "museum-thumbs"
LOG = ROOT / "src/data/archaeology/museumThumbs.json"


def face(im: Image.Image) -> Image.Image:
    """全身立牌取上半身成方图：头顶留一点空，宽度以身体为中心"""
    im = im.convert("RGBA")
    im = im.crop(im.getchannel("A").getbbox())
    side = round(im.height * 0.42)
    head = im.crop((0, 0, im.width, round(im.height * 0.12))).getchannel("A").getbbox()
    cx = (head[0] + head[2]) // 2 if head else im.width // 2
    canvas = Image.new("RGBA", (side, side), (0, 0, 0, 0))
    canvas.paste(im, (side // 2 - cx, round(side * 0.06)))
    return canvas.resize((176, 176), Image.LANCZOS)


def fit(im: Image.Image, size: tuple[int, int], cy: float = 0.5) -> Image.Image:
    """照片裁满；透明底的复原图整件放进去、保留透明"""
    im = im.convert("RGBA")
    if im.getchannel("A").getextrema()[0] == 255:
        return ImageOps.fit(im.convert("RGB"), size, Image.LANCZOS, centering=(0.5, cy))
    im = im.crop(im.getchannel("A").getbbox())
    return ImageOps.pad(im, size, Image.LANCZOS, color=(0, 0, 0, 0))


def main() -> None:
    home = json.loads((PUBLIC / "data/packs/archaeology/home.json").read_text("utf8"))
    old = json.loads(LOG.read_text("utf8")) if LOG.exists() else {}
    jobs = [(f"people/{p['id']}", p["portrait"], face, 80) for p in home["people"] if p.get("portrait")]
    jobs += [(f"cards/{c['id']}", c["image"], lambda im: fit(im, (360, 320), 0.4), 72) for c in home["cards"] if c.get("image")]
    jobs += [(f"scenes/{s['id']}", f"/banners/landmarks/{s['id']}.webp", lambda im: fit(im, (536, 302)), 70) for s in home["scenes"]]
    log, made = {}, 0
    for name, src, cut, quality in jobs:
        out = OUT / f"{name}.webp"
        log[name] = src
        if out.exists() and old.get(name) == src:
            continue
        out.parent.mkdir(parents=True, exist_ok=True)
        cut(Image.open(PUBLIC / src.lstrip("/"))).save(out, "WEBP", quality=quality, method=6)
        made += 1
    stale = [p for p in OUT.rglob("*.webp") if str(p.relative_to(OUT))[:-5] not in log]
    for p in stale:
        p.unlink()
    LOG.write_text(json.dumps(log, ensure_ascii=False, indent=1, sort_keys=True) + "\n", "utf8")
    print(f"[museum:thumbs] 共 {len(log)} 张，新出 {made} 张，清掉 {len(stale)} 张")


if __name__ == "__main__":
    main()

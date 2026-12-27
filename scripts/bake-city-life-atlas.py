"""烘焙城中生活场景立牌图集（D-357）：把现有单张人物立牌裁到人物包围盒，拼成两张按时代分的小图集。
用法：python3 -I scripts/bake-city-life-atlas.py （在项目根目录运行）
输出 public/sprites/crowd/city_life_ot.webp / city_life_nt.webp，单元 160x372，顺序 = jerusalemCityLifeSpec.ts 的 CITY_LIFE_ATLAS。
"""
import sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent
CROWD = ROOT / 'public/sprites/crowd'
CELL_W, CELL_H, COLS = 160, 372, 5
ATLASES = {
    'city_life_ot': ['ot_man_1', 'ot_man_2', 'ot_woman_1', 'ot_woman_2', 'ot_child',
                     'wilderness_man', 'wilderness_woman', 'wilderness_elder', 'wilderness_child'],
    'city_life_nt': ['nt_man_1', 'nt_man_2', 'nt_man_3', 'nt_man_4', 'nt_man_5',
                     'nt_woman_1', 'nt_woman_2', 'nt_woman_3', 'nt_woman_4', 'nt_woman_5',
                     'nt_child_boy', 'nt_child_girl', 'nt_elder_man', 'nt_youth'],
}

def crop(im: Image.Image) -> Image.Image:
    w, h = im.size
    s = w / 768.0 if w == 768 else 512 / 768.0
    if w == 768:
        box = (224, 24, 544, 768)
    else:  # 512 儿童立牌：同比例裁 214x496
        box = (149, 16, 363, 512)
    return im.crop(box).resize((CELL_W, CELL_H), Image.LANCZOS)

for name, ids in ATLASES.items():
    rows = (len(ids) + COLS - 1) // COLS
    atlas = Image.new('RGBA', (CELL_W * COLS, CELL_H * rows), (0, 0, 0, 0))
    for i, sid in enumerate(ids):
        im = Image.open(CROWD / f'{sid}.webp').convert('RGBA')
        atlas.paste(crop(im), ((i % COLS) * CELL_W, (i // COLS) * CELL_H))
    out = CROWD / f'{name}.webp'
    atlas.save(out, 'WEBP', quality=84, method=6)
    print(out.name, atlas.size, out.stat().st_size // 1024, 'KB')

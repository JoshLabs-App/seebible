#!/usr/bin/env python3
"""为耶路撒冷活主城高频砖石纹理与 8 向生灵图集生成 GPU 压缩 .ktx2 伴生资产（保留 .webp 回退）。"""

import os
import subprocess
import tempfile
from PIL import Image

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

TARGETS = [
    'public/textures/city/jerusalem_ashlar_wall.webp',
    'public/textures/city/jerusalem_paving_stone.webp',
    'public/sprites/crowd/camel_8dir.webp',
    'public/sprites/crowd/egypt_guard_8dir.webp',
    'public/sprites/crowd/israel_warrior_8dir.webp',
    'public/sprites/crowd/ot_man_1_8dir.webp',
]


def build_ktx2(rel_path: str) -> None:
    src_path = os.path.join(ROOT, rel_path)
    out_path = os.path.splitext(src_path)[0] + '.ktx2'
    im = Image.open(src_path).convert('RGBA')
    w, h = im.size
    # 确保尺寸对齐 4 的倍数以兼容所有 GPU 压缩块格式
    nw = max(4, round(w / 4) * 4)
    nh = max(4, round(h / 4) * 4)
    if (nw, nh) != (w, h):
        im = im.resize((nw, nh), Image.LANCZOS)

    is_crowd = '/sprites/crowd/' in rel_path
    with tempfile.TemporaryDirectory() as td:
        png_path = os.path.join(td, 'in.png')
        tmp_ktx2 = os.path.join(td, 'out.ktx2')
        im.save(png_path)
        cmd = [
            'basisu',
            '-ktx2',
            '-y_flip',
            # 8 向人物图集关闭 mipmap 并提高质量以防止边缘串色；砖石纹理开启 mipmap
            *([] if is_crowd else ['-mipmap']),
            '-q',
            '192' if is_crowd else '160',
            '-file',
            png_path,
            '-output_file',
            tmp_ktx2,
        ]
        subprocess.run(cmd, check=True, capture_output=True, cwd=td)
        with open(tmp_ktx2, 'rb') as rf, open(out_path, 'wb') as wf:
            wf.write(rf.read())
    src_kb = os.path.getsize(src_path) / 1024
    out_kb = os.path.getsize(out_path) / 1024
    print(f'[ktx2] {rel_path}: {w}x{h} -> {nw}x{nh} | webp={src_kb:.1f}KB -> ktx2={out_kb:.1f}KB')


def main() -> None:
    for rel in TARGETS:
        build_ktx2(rel)


if __name__ == '__main__':
    main()

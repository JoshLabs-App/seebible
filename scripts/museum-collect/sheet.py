#!/usr/bin/env python3
"""把某馆的参考照片拼成一张带编号的总览图，肉眼查清晰度、残边、水印、图文是否相符。用法：sheet.py <hall> <输出.jpg>"""
import sys, glob, os
from PIL import Image, ImageDraw
hall, out = sys.argv[1], sys.argv[2]
fs = sorted(glob.glob(f'public/museum-refs/{hall}/*.webp'))
W, H, cols = 300, 300, 6
rows = (len(fs) + cols - 1) // cols
sheet = Image.new('RGB', (W * cols, (H + 18) * rows), 'white'); d = ImageDraw.Draw(sheet)
for i, f in enumerate(fs):
    im = Image.open(f).convert('RGB'); im.thumbnail((W - 6, H - 6))
    x, y = (i % cols) * W, (i // cols) * (H + 18)
    sheet.paste(im, (x + 3, y + 3)); d.text((x + 4, y + H), os.path.basename(f)[:46], fill='black')
sheet.save(out, quality=82)

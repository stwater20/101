"""把 PNG 壓小：python3 tools/shrink.py"""
from PIL import Image
import os
for n, c in (('og', 256), ('icon-512', 256), ('icon-192', 256), ('icon-180', 256)):
    p = f'assets/{n}.png'; Image.open(p).convert('RGB').quantize(c, method=Image.Quantize.MEDIANCUT, dither=Image.Dither.FLOYDSTEINBERG).save(p, optimize=True); print(n, os.path.getsize(p) // 1024, 'KB')

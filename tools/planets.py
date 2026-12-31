"""產生月球和火星的貼圖（程式生成，不是照片）。python3 tools/planets.py"""
import numpy as np
from PIL import Image, ImageFilter
W, H = 1024, 512
rng = np.random.default_rng(101)
lon, lat = np.meshgrid((np.arange(W) + .5) / W * 2 * np.pi - np.pi, np.pi / 2 - (np.arange(H) + .5) / H * np.pi)
P = np.stack([np.cos(lat) * np.cos(lon), np.sin(lat), -np.cos(lat) * np.sin(lon)], -1).astype(np.float32)

def fbm(scale, octaves, seed):
    """球面上的平滑雜訊：一堆隨機方向的正弦波疊起來，沒有接縫。"""
    r = np.random.default_rng(seed); out = np.zeros((H, W), np.float32); amp = 1.
    for _ in range(octaves):
        for _ in range(14):
            d = r.normal(size=3); d /= np.linalg.norm(d); out += amp / 14 * np.sin(P @ d.astype(np.float32) * scale * r.uniform(.7, 1.3) + r.uniform(0, 7))
        scale *= 2.05; amp *= .55
    return out / out.std()

def craters(height, bright, n, rmin, rmax, depth):
    r = rmin * (rmax / rmin) ** (rng.random(n) ** 3.2); c = rng.normal(size=(n, 3)); c /= np.linalg.norm(c, axis=1)[:, None]
    for (cx, cy, cz), rad in sorted(zip(c, r), key=lambda t: -t[1]):
        la = np.arcsin(cy); y0, y1 = [int(np.clip((np.pi / 2 - la + s * rad * 2.6) / np.pi * H, 0, H)) for s in (-1, 1)]
        if y1 <= y0: continue
        d = np.arccos(np.clip(P[y0:y1] @ np.array([cx, cy, cz], np.float32), -1, 1)) / rad
        bowl = np.where(d < 1, (d ** 2 - 1) * .9, 0) + np.exp(-((d - 1) / .16) ** 2) * .55 + np.where(d > 1, np.exp(-(d - 1) * 2.6) * .22, 0)
        fresh = rng.random() < .1; k = depth * rad ** .8
        height[y0:y1] = np.where(d < .92, height[y0:y1] * .45, height[y0:y1]) + bowl * k
        if fresh: bright[y0:y1] += np.exp(-np.maximum(d - .6, 0) * 1.5) * .3

def normals(h, k):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) / np.maximum(np.cos(lat), .15); dy = np.roll(h, -1, 0) - np.roll(h, 1, 0)
    n = np.stack([-dx * k, dy * k, np.ones_like(h)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True); return ((n * .5 + .5) * 255).astype(np.uint8)
save = lambda a, p, q: Image.fromarray(a).save(p, quality=q, method=6)

# 月球：月海畫成玉兔的樣子
h, b = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); craters(h, b, 2600, .012, .21, 1.)
rabbit = Image.new('L', (W, H), 0)
from PIL import ImageDraw
g = ImageDraw.Draw(rabbit); X, Y = 512, 262
def blob(dx, dy, rx, ry, a=0):
    m = Image.new('L', (W, H), 0); ImageDraw.Draw(m).ellipse((X + dx - rx, Y + dy - ry, X + dx + rx, Y + dy + ry), fill=255); m = m.rotate(a, center=(X + dx, Y + dy)); rabbit.paste(255, (0, 0), m)
for e in [(-6, 26, 48, 38, 0), (-34, 54, 22, 14, 0), (34, -20, 25, 22, 0), (22, -70, 9, 36, 14), (48, -68, 9, 34, -10), (-58, 30, 12, 12, 0), (32, 56, 26, 9, -12), (56, 8, 20, 8, 30), (88, 30, 14, 22, 0)]: blob(*e)
maria = np.asarray(rabbit.filter(ImageFilter.GaussianBlur(7)), np.float32) / 255; n1 = fbm(5, 5, 3); maria = np.clip((maria * 1.6 + n1 * .12 - .35) * 1.5, 0, 1)
h = h * (1 - maria * .75) + fbm(26, 3, 4) * .006
alb = np.clip(.62 + n1 * .035 + b * .5 - maria * .34 + fbm(40, 2, 9) * .018, .12, 1)
save((np.stack([alb, alb * .975, alb * .93], -1) * 255).astype(np.uint8), 'assets/tex/moon.webp', 78); save(normals(h, 26), 'assets/tex/moon-n.webp', 55)

# 火星
h, b = np.zeros((H, W), np.float32), np.zeros((H, W), np.float32); craters(h, b, 700, .01, .12, .7)
a, c = fbm(2.6, 6, 21), fbm(7, 5, 22); h = h + fbm(9, 5, 23) * .02
canyon = np.exp(-((lat + .12 + np.sin(lon * 5) * .03 + c * .012) / .03) ** 2) * np.exp(-((lon - .1) / .75) ** 4); h -= canyon * .22
dark = np.clip(a * .5 + c * .16, 0, 1)[..., None]; col = np.array([.80, .38, .19]) * (1 - dark) + np.array([.33, .15, .10]) * dark; col = col + c[..., None] * .025 - canyon[..., None] * .2
ice = np.clip((np.abs(lat) - 1.27 + c * .035) * 9, 0, 1)[..., None]; col = col * (1 - ice) + np.array([.95, .93, .9]) * ice
save((np.clip(col, 0, 1) * 255).astype(np.uint8), 'assets/tex/mars.webp', 78); save(normals(h, 22), 'assets/tex/mars-n.webp', 60)

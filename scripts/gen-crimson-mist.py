"""Render public/images/crimson-mist.webp: a high-resolution billowing cloud
field in the site's crimson, made from domain-warped fractal noise with a
directional light so the billows read as volumes. Deterministic (fixed seed).

    pip install numpy scipy pillow && python3 scripts/gen-crimson-mist.py
"""
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates, zoom

W, H = 2560, 1600
rng = np.random.default_rng(1412)


def layer(cells_y, cells_x):
    # Blurred white noise sampled 4x per feature, then smoothly upscaled:
    # isotropic, so no lattice shows (plain value noise left a 16px grid).
    sy, sx = cells_y * 4, cells_x * 4
    g = gaussian_filter(rng.standard_normal((sy + 16, sx + 16)), 1.6, mode="wrap")
    z = zoom(g, (H / sy, W / sx), order=3, mode="reflect")
    oy = (z.shape[0] - H) // 2
    ox = (z.shape[1] - W) // 2
    return z[oy : oy + H, ox : ox + W]


def fbm(base, octaves, gain=0.52, billow=False, stretch=1.6):
    out = np.zeros((H, W))
    amp, norm = 1.0, 0.0
    for o in range(octaves):
        cy = max(2, int(base * 2**o))
        n = layer(cy, max(2, int(cy * W / H / stretch)))
        n /= n.std() + 1e-9
        out += amp * (np.abs(n) if billow else n)
        norm += amp
        amp *= gain
    return out / norm


def warp(field, dx, dy):
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    return map_coordinates(field, [yy + dy, xx + dx], order=1, mode="reflect")


# large slow flow that drags the cloud bank sideways, like the old photo
qx = fbm(2, 4) * 220
qy = fbm(2, 4) * 90
f = warp(fbm(5, 7, gain=0.56), qx, qy)
f = (f - f.mean()) / f.std()
# soft threshold: rounded puffs with gaps of dark sky between them
dens = 1 / (1 + np.exp(-(f + 0.15) * 2.2))

# light from above right: a puff is lit where it has less cloud between it
# and the light, which gives billows a bright rim and a shaded underside
def shifted(a, dy, dx):
    return np.roll(np.roll(a, dy, 0), dx, 1)

occl = sum(shifted(dens, k * 4, -k * 6) for k in range(1, 7)) / 6
light = np.clip(0.55 + (dens - occl) * 3.2, 0, 1)

# broad shading so the field has big dark pockets, not an even texture
mass = fbm(1.5, 3)
mass = (mass - mass.min()) / (mass.max() - mass.min())

v = dens**1.3 * (0.3 + 0.7 * light) * (0.3 + 0.95 * mass)
v = np.clip(v / np.percentile(v, 99.6), 0, 1)

# palette: near-black ink to the site crimson (matches the old photo's range)
stops = np.array([0.0, 0.35, 0.7, 1.0])
cols = np.array(
    [[5, 2, 3], [34, 3, 10], [78, 6, 20], [118, 14, 32]], dtype=np.float64
)
rgb = np.stack([np.interp(v, stops, cols[:, c]) for c in range(3)], -1)
# fine film grain keeps large flat areas from banding once compressed
rgb += rng.normal(0, 0.8, rgb.shape)
img = Image.fromarray(np.clip(rgb, 0, 255).astype(np.uint8))
img.save("public/images/crimson-mist.webp", quality=90, method=6)  # q82 showed 16px macroblocks in the dark gradients
print(img.size, np.asarray(img).reshape(-1, 3).mean(0))

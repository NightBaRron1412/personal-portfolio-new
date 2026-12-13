"""
X-ray plate for the About portrait (public/images/portrait-xray.webp).

Draws an anatomical skull, cervical spine and upper chest in the pose of the
portrait (fitted to the photo's pupils, chin and ears), with a GPU package and
copper traces laid over the bone. The scan shader reveals it under the X-ray
lens. Channels:
  R  bone density (soft, overlapping bones add up, cavities are dark)
  G  line art (outlines, sutures, foramina, teeth)
  B  circuit (package, traces, vias, decoupling caps)

Run: python3 scripts/gen-xray.py  (needs numpy, Pillow and cairocffi)
Coordinates are millimetres in the head frame: origin between the pupils,
x to the viewer's right, y down; the face is mirrored about x = 0.
"""

import math
import random
import sys

import cairocffi as cairo
import numpy as np
from PIL import Image, ImageFilter

OUT = sys.argv[1] if len(sys.argv) > 1 else "public/images/portrait-xray.webp"
SS = 2  # supersampling over the 900 x 1200 photo
W, H = 900 * SS, 1200 * SS
SCALE = 2.35 * SS  # px per mm: the photo's pupils are 145.8 px apart, 63 mm in life

# ---------------------------------------------------------------- projection
YAW = math.radians(-10.0)  # head turned a little to the viewer's left
ROLL = math.radians(-5.9)  # and tilted: the viewer's right eye sits higher
ANCHOR = (402.25 * SS, 549.4 * SS)  # pupil midpoint in the photo

# head half-width and forward depth (mm) by height, for the yaw
W_TAB = [(-125, 30), (-110, 55), (-90, 67), (-60, 73), (-30, 72), (0, 69), (20, 68), (45, 60), (80, 52), (110, 30), (130, 22)]
Z_TAB = [(-125, 10), (-110, 45), (-90, 68), (-60, 84), (-30, 90), (0, 86), (30, 92), (60, 90), (95, 86), (118, 84), (130, 40)]


def lerp_tab(tab, y):
    if y <= tab[0][0]:
        return tab[0][1]
    for (y0, v0), (y1, v1) in zip(tab, tab[1:]):
        if y <= y1:
            t = (y - y0) / (y1 - y0)
            return v0 + (v1 - v0) * t
    return tab[-1][1]


Z_EYE = 86 * math.sqrt(1 - (31.5 / 69) ** 2)
X_MID = Z_EYE * math.sin(YAW)


def head(x, y, z=None, dz=0.0):
    if z is None:
        w = lerp_tab(W_TAB, y)
        zf = lerp_tab(Z_TAB, y)
        z = zf * math.sqrt(max(0.0, 1 - (min(abs(x), w) / w) ** 2)) + dz
    xr = x * math.cos(YAW) + z * math.sin(YAW) - X_MID
    x2 = xr * math.cos(ROLL) - y * math.sin(ROLL)
    y2 = xr * math.sin(ROLL) + y * math.cos(ROLL)
    return ANCHOR[0] + x2 * SCALE, ANCHOR[1] + y2 * SCALE


# the chest does not turn with the head: square on, the suprasternal notch
# (head frame y = 210) under the middle of the neck
TORSO = (452 * SS, 1004 * SS)


def torso(x, y):
    return TORSO[0] + x * SCALE, TORSO[1] + (y - 210) * SCALE


def smooth(t):
    t = max(0.0, min(1.0, t))
    return t * t * (3 - 2 * t)


def neck(x, y, z=-18.0):
    """The spine: head frame up top, chest frame at the bottom, blended down the neck."""
    a = head(x, y, z=z)
    b = torso(x, y)
    t = smooth((y - 95) / 100)
    return a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t


# ---------------------------------------------------------------- geometry helpers
def mirror(pts):
    return [(-x, y) for x, y in pts]


def catmull(pts, closed=False, n=8):
    """Smooth a polyline through its points (centripetal enough for our shapes)."""
    if len(pts) < 3:
        return list(pts)
    P = list(pts)
    if closed:
        P = [P[-1]] + P + [P[0], P[1]]
    else:
        P = [P[0]] + P + [P[-1]]
    out = []
    for i in range(1, len(P) - 2):
        p0, p1, p2, p3 = P[i - 1], P[i], P[i + 1], P[i + 2]
        for k in range(n):
            t = k / n
            t2, t3 = t * t, t * t * t
            out.append(
                tuple(
                    0.5
                    * (
                        2 * p1[j]
                        + (-p0[j] + p2[j]) * t
                        + (2 * p0[j] - 5 * p1[j] + 4 * p2[j] - p3[j]) * t2
                        + (-p0[j] + 3 * p1[j] - 3 * p2[j] + p3[j]) * t3
                    )
                    for j in range(2)
                )
            )
    if not closed:
        out.append(P[-2])
    return out


def ellipse(cx, cy, rx, ry, rot=0.0, n=48):
    c, s = math.cos(rot), math.sin(rot)
    return [(cx + rx * math.cos(a) * c - ry * math.sin(a) * s, cy + rx * math.cos(a) * s + ry * math.sin(a) * c) for a in (2 * math.pi * k / n for k in range(n))]


def resample(pts, step):
    out = [pts[0]]
    acc = 0.0
    for a, b in zip(pts, pts[1:]):
        seg = math.dist(a, b)
        while acc + seg >= step:
            t = (step - acc) / seg
            a = (a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)
            seg = math.dist(a, b)
            out.append(a)
            acc = 0.0
        acc += seg
    out.append(pts[-1])
    return out


def serrate(pts, amp=0.9, step=0.7, seed=1):
    """A cranial suture: a smooth course with a tight, irregular zigzag."""
    rnd = random.Random(seed)
    pts = resample(catmull(pts), step)
    out = []
    for i, p in enumerate(pts):
        a = pts[max(0, i - 1)]
        b = pts[min(len(pts) - 1, i + 1)]
        dx, dy = b[0] - a[0], b[1] - a[1]
        ln = math.hypot(dx, dy) or 1
        nx, ny = -dy / ln, dx / ln
        k = (1 if i % 2 else -1) * amp * (0.35 + 0.65 * rnd.random())
        if rnd.random() < 0.18:
            k *= 1.9  # the odd deep interdigitation
        out.append((p[0] + nx * k, p[1] + ny * k))
    return out


# ---------------------------------------------------------------- layers
class Layer:
    def __init__(self):
        self.surf = cairo.ImageSurface(cairo.FORMAT_A8, W, H)
        self.ctx = cairo.Context(self.surf)
        self.ctx.set_line_join(cairo.LINE_JOIN_ROUND)
        self.ctx.set_line_cap(cairo.LINE_CAP_ROUND)

    def path(self, pts, proj=head, closed=True):
        c = self.ctx
        c.new_path()
        for i, p in enumerate(pts):
            q = proj(*p)
            (c.move_to if i == 0 else c.line_to)(*q)
        if closed:
            c.close_path()

    def fill(self, pts, a=1.0, proj=head):
        self.path(pts, proj)
        self.ctx.set_source_rgba(0, 0, 0, a)
        self.ctx.fill()

    def stroke(self, pts, w_mm=0.3, a=1.0, proj=head, closed=False):
        self.path(pts, proj, closed)
        self.ctx.set_source_rgba(0, 0, 0, a)
        self.ctx.set_line_width(w_mm * SCALE)
        self.ctx.stroke()

    def dot(self, x, y, r_mm, a=1.0, proj=head):
        q = proj(x, y)
        self.ctx.new_path()
        self.ctx.arc(q[0], q[1], r_mm * SCALE, 0, 2 * math.pi)
        self.ctx.set_source_rgba(0, 0, 0, a)
        self.ctx.fill()

    def ring(self, x, y, r_mm, w_mm, a=1.0, proj=head):
        q = proj(x, y)
        self.ctx.new_path()
        self.ctx.arc(q[0], q[1], r_mm * SCALE, 0, 2 * math.pi)
        self.ctx.set_source_rgba(0, 0, 0, a)
        self.ctx.set_line_width(w_mm * SCALE)
        self.ctx.stroke()

    def arr(self):
        self.surf.flush()
        stride = self.surf.get_stride()
        buf = np.frombuffer(self.surf.get_data(), np.uint8).reshape(H, stride)[:, :W]
        return buf.astype(np.float32) / 255.0


def blur(a, r):
    im = Image.fromarray(np.clip(a * 255, 0, 255).astype(np.uint8))
    return np.asarray(im.filter(ImageFilter.GaussianBlur(r * SS)), np.float32) / 255.0


def both(pts):
    return [pts, mirror(pts)]


# Every bone is drawn into its own mask so the density can be built by adding
# them: a fill for the body, a stroke for the cortex (edges read brighter on an
# X-ray, the beam crosses more bone there), holes subtracted.
density_parts = []  # (array, weight, blur_px)
lines = Layer()
circ = Layer()


def bone(polys, fill=0.5, edge=0.35, edge_w=2.2, blur_r=1.2, proj=head, line=1.0, line_w=0.28, outline=None):
    f = Layer()
    e = Layer()
    for p in polys:
        f.fill(p, proj=proj)
    for p in outline or polys:
        e.stroke(p, edge_w, proj=proj, closed=outline is None)
        if line:
            lines.stroke(p, line_w, line, proj=proj, closed=outline is None)
    fa = f.arr()
    density_parts.append((fa, fill, blur_r))
    density_parts.append((e.arr() * fa, edge, blur_r * 1.6))


def hole(polys, depth=0.5, blur_r=2.0, proj=head, line=0.0, line_w=0.25):
    f = Layer()
    for p in polys:
        f.fill(p, proj=proj)
        if line:
            lines.stroke(p, line_w, line, proj=proj, closed=True)
    density_parts.append((f.arr(), -depth, blur_r))


def glow(polys, amount=0.15, blur_r=4.0, proj=head):
    f = Layer()
    for p in polys:
        f.fill(p, proj=proj)
    density_parts.append((f.arr(), amount, blur_r))


def line(pts, w=0.22, a=0.8, proj=head, closed=False, smooth_it=True):
    lines.stroke(catmull(pts, closed) if smooth_it else pts, w, a, proj=proj, closed=closed)


def suture(pts, seed, amp=0.85, w=0.2, a=0.9, proj=head):
    lines.stroke(serrate(pts, amp=amp, seed=seed), w, a, proj=proj)
    # a faint dark seam under the line
    f = Layer()
    f.stroke(catmull(pts), 0.9, proj=proj)
    density_parts.append((f.arr(), -0.08, 0.8))


# ================================================================ CRANIUM
vault_r = [
    (0, -122), (14, -121.2), (28, -117.8), (41, -111.5), (52, -102.5), (61, -91), (67.5, -78), (71.5, -63),
    (73, -48), (72.6, -34), (71, -22), (69.3, -12), (68.4, -3),
]
# the arch, mastoid and the base behind the face close the outline
vault_r_low = [(69.5, 4), (70.6, 11), (70, 18), (66.5, 23), (62.5, 28), (61, 36), (59, 45), (55.5, 49), (50, 44), (42, 40), (20, 36), (0, 35)]
vault_out = catmull(vault_r_low[:4][::-1] + vault_r[::-1] + mirror(vault_r)[1:] + mirror(vault_r_low[:4]))
vault = catmull(vault_r + vault_r_low + mirror(vault_r_low)[::-1] + mirror(vault_r)[::-1][:-1], closed=True)
# the vault fades out behind the face instead of ending on a hard line
f = Layer()
f.fill(vault)
fa = blur(f.arr(), 1.5)
fade = np.clip((np.arange(H, dtype=np.float32)[:, None] - head(0, 22)[1]) / (head(0, 46)[1] - head(0, 22)[1]), 0, 1)
density_parts.append((fa * (1 - fade * 0.85), 0.34, 0))
e = Layer()
e.stroke(vault_out, 3.2)
density_parts.append((e.arr() * f.arr(), 0.55, 2.4))
lines.stroke(vault_out, 0.3, 1.0)
# the inner table: the vault is a shell about 6 mm thick, the diploe between
inner = catmull([(x * 0.9, y * 0.93 + 2) for x, y in vault_r[:10]][::-1] + mirror([(x * 0.9, y * 0.93 + 2) for x, y in vault_r[:10]])[1:])
lines.stroke(inner, 0.16, 0.42)
e = Layer()
e.stroke(inner, 2.0)
density_parts.append((e.arr(), 0.12, 2.0))
# grooves of the middle meningeal artery on the inside of the vault
for s_, sd in ((1, 7), (-1, 8)):
    r = random.Random(sd)
    for br in range(3):
        y0 = -20 - br * 6
        pts = [(s_ * 64, y0)]
        for k in range(5):
            pts.append((pts[-1][0] - s_ * (2 + r.random() * 3), pts[-1][1] - 7 - r.random() * 4))
        line(pts, w=0.1, a=0.22)
# frontal eminences, glabella and the brow ridges
for s in (1, -1):
    glow([ellipse(27 * s, -62, 13, 11)], 0.07, 8)
    glow([ellipse(21 * s, -27, 14, 4.5, rot=-0.12 * s)], 0.12, 3)
glow([ellipse(0, -25, 9, 6)], 0.1, 3)
# frontal sinus: a lobed air cell behind the brow, a little lopsided as most are
fs = [(0, -20), (3, -22.5), (6.5, -21), (9.5, -24.5), (14, -26), (16.5, -31), (13, -35.5), (8.5, -33.4), (5.5, -38.6), (1.4, -36), (-2, -39.4), (-6.4, -35),
      (-10.4, -36.6), (-14.6, -32.4), (-12.6, -27.4), (-8, -25.2), (-5, -21.4)]
hole([catmull(fs, closed=True)], 0.17, 1.4)
line(fs, w=0.14, a=0.55, closed=True)
line([(0.6, -21), (1.2, -28), (0.4, -35.4)], w=0.1, a=0.35)  # its septum
# ethmoid air cells between the orbits
for i, (cx, cy) in enumerate([(-8.5, -5), (8.5, -5), (-9, 0.5), (9, 0.5), (-8.8, 6), (8.8, 6), (-10.4, -9.6), (10.4, -9.6)]):
    hole([ellipse(cx, cy, 1.9, 2.3)], 0.06, 0.6)
    line(ellipse(cx, cy, 1.9, 2.3, n=14), w=0.09, a=0.28, closed=True)

# coronal suture across the top of the vault, meeting the outline at the pterion
for s, seed in ((1, 3), (-1, 4)):
    suture([(0, -113.5), (17 * s, -111.8), (34 * s, -105.5), (48 * s, -95), (59 * s, -81), (66.5 * s, -66), (70.5 * s, -50)], seed, amp=1.0)
# a short stretch of the sagittal suture over the vertex
suture([(0, -113.5), (0.6, -117.5), (0, -121.5)], 5, amp=0.8)
# temporal lines
for s in (1, -1):
    line([(52 * s, -21), (57 * s, -33), (62 * s, -50), (66 * s, -68), (66.5 * s, -82)], w=0.18, a=0.45)
    line([(54 * s, -19), (60.5 * s, -32), (65.5 * s, -48), (69 * s, -64)], w=0.14, a=0.3)

# temporal fossa (thin, concave bone behind the orbit) and the greater wing of the sphenoid
for s, seed in ((1, 11), (-1, 12)):
    hole([catmull([(56 * s, -26), (64 * s, -27), (69.5 * s, -18), (69.5 * s, -4), (66 * s, 5), (58.5 * s, 4), (57 * s, -10)], closed=True)], 0.12, 5)
    suture([(57.5 * s, -21.5), (61.5 * s, -23.5), (65 * s, -22.5)], seed, amp=0.6, w=0.16, a=0.7)  # sphenofrontal
    suture([(65 * s, -22.5), (68.5 * s, -19.5)], seed + 20, amp=0.5, w=0.16, a=0.7)  # sphenoparietal
    suture([(68.5 * s, -19.5), (68 * s, -11), (66 * s, -2), (63.5 * s, 4.5)], seed + 40, amp=0.55, w=0.16, a=0.65)  # sphenosquamosal
    suture([(58.5 * s, -15), (59.5 * s, -6), (60 * s, 2)], seed + 60, amp=0.5, w=0.16, a=0.6)  # sphenozygomatic
    line([(64 * s, 4.5), (67.5 * s, -8), (70 * s, -24)], w=0.14, a=0.35)  # squamous edge

# ================================================================ ORBITS
orbit_r = [(14, -13.5), (19.5, -16.5), (27, -18), (35.5, -17.6), (43.5, -15.2), (49.6, -10.6), (53, -4), (54, 3), (53, 9.6), (50, 14.4), (44.2, 17.6), (36.2, 18.8), (28.2, 18.6), (20.4, 16.6), (15.2, 12.6), (13, 6.6), (12.6, -0.4), (13, -7.4)]
orbit_inner = [(x * 0.6 + 32 * 0.4, y * 0.6 + 0.5 * 0.4) for x, y in orbit_r]
for s in (1, -1):
    o = catmull([(x * s, y) for x, y in orbit_r], closed=True)
    # the rim is thick cortical bone, the cavity behind it is mostly air and fat
    hole([o], 0.46, 2.6, line=1.0, line_w=0.32)
    glow([catmull([(x * s, y) for x, y in orbit_inner], closed=True)], -0.12, 4)
    f = Layer()
    f.stroke(o, 2.6, a=1.0)
    density_parts.append((f.arr(), 0.42, 1.4))
    line([(x * s, y) for x, y in orbit_inner], w=0.14, a=0.32, closed=True)
    # superior and inferior orbital fissures, optic canal, the nasolacrimal canal
    hole([catmull([(35 * s, -3.5), (39 * s, -7.2), (44 * s, -10.6), (45.5 * s, -9.4), (41 * s, -4.2), (37 * s, -0.6)], closed=True)], 0.22, 0.8, line=0.7, line_w=0.16)
    hole([catmull([(31 * s, 10.5), (38 * s, 8.6), (46 * s, 6.2), (47 * s, 7.6), (39 * s, 10.6), (32 * s, 12)], closed=True)], 0.2, 0.8, line=0.6, line_w=0.15)
    hole([ellipse(26 * s, -3.5, 2.3, 2.7)], 0.25, 0.6, line=0.75, line_w=0.16)
    hole([ellipse(16.5 * s, 9.2, 1.7, 2.3)], 0.2, 0.6, line=0.6, line_w=0.15)
    # lamina papyracea and the ethmoid cells on the medial wall
    for i, (cx, cy) in enumerate([(16.2, -6), (16.8, -1.5), (17.2, 3), (19, -8), (19.5, -3.2)]):
        line(ellipse(cx * s, cy, 1.4, 1.6, n=14), w=0.1, a=0.28, closed=True)
    # supraorbital notch with its foramen just above the rim
    line([(20.5 * s, -16.4), (22 * s, -14.8), (23.6 * s, -16.6)], w=0.2, a=0.85)
    hole([ellipse(22 * s, -20.5, 0.9, 0.7)], 0.25, 0.3, line=0.7, line_w=0.12)
    # frontozygomatic suture across the lateral rim
    suture([(51 * s, -11.5), (54 * s, -12.2), (57.4 * s, -13.2)], 30 + s, amp=0.55, w=0.18)

# ================================================================ NASAL
nasal_r = [(0, -10.5), (4.6, -9.6), (5.4, -3), (6.6, 4), (8.4, 12), (9.8, 19.5), (9.2, 23.2), (4.4, 24.6), (0, 24.6)]
nb = catmull(nasal_r + mirror(nasal_r)[::-1][1:-1], closed=True)
bone([nb], fill=0.42, edge=0.25, edge_w=1.4, blur_r=0.9, line=0.9, line_w=0.22)
line([(0, -10.5), (0.15, 6), (0, 24.6)], w=0.16, a=0.75)  # internasal suture
for s, seed in ((1, 51), (-1, 52)):
    suture([(4.6 * s, -9.6), (5.4 * s, -3), (6.6 * s, 4), (8.4 * s, 12), (9.8 * s, 19.5)], seed, amp=0.35, w=0.15, a=0.75)  # nasomaxillary
suture([(-6.2, -10.8), (-3, -11.2), (0, -11.4), (3, -11.2), (6.2, -10.8)], 53, amp=0.5, w=0.18)  # frontonasal
for s, seed in ((1, 54), (-1, 55)):
    suture([(6.2 * s, -10.8), (9.6 * s, -11.6), (13.2 * s, -12.2)], seed, amp=0.45, w=0.16, a=0.75)  # frontomaxillary

# piriform aperture: air, with a bright cortical edge
pir_r = [(0, 24.8), (5.5, 25.6), (9.6, 29.4), (12.2, 34.6), (13, 39.6), (12.2, 44), (9.4, 47.4), (4.6, 49), (1.4, 49.6)]
pir = catmull(pir_r + [(0, 51.2)] + mirror(pir_r)[::-1][:-1], closed=True)
hole([pir], 0.55, 1.2, line=1.0, line_w=0.3)
f = Layer()
f.stroke(pir, 1.6)
density_parts.append((f.arr(), 0.32, 0.9))
# septum (a slight deviation is normal), conchae on the lateral walls
septum = [(0, 24.8), (-0.9, 31), (0.7, 38), (-0.3, 44.5), (0, 49.8)]
bone([catmull([(x + 1.0, y) for x, y in septum] + [(x - 1.0, y) for x, y in septum[::-1]], closed=True)], fill=0.28, edge=0.1, edge_w=0.8, blur_r=0.7, line=0.55, line_w=0.13)
for s in (1, -1):
    bone([catmull([(12.4 * s, 36), (8.6 * s, 37.8), (6 * s, 41.2), (7.2 * s, 44.8), (11 * s, 45), (12.8 * s, 41.5)], closed=True)], fill=0.22, edge=0.12, edge_w=0.9, blur_r=0.8, line=0.6, line_w=0.14)
    bone([catmull([(10.6 * s, 28.6), (7.2 * s, 29.6), (5.6 * s, 32.4), (7.4 * s, 34.6), (10.8 * s, 34), (11.8 * s, 31.2)], closed=True)], fill=0.16, edge=0.1, edge_w=0.8, blur_r=0.8, line=0.45, line_w=0.12)
# anterior nasal spine
bone([catmull([(-2.2, 49.2), (0, 47.6), (2.2, 49.2), (0.6, 52.4), (-0.6, 52.4)], closed=True)], fill=0.4, edge=0.2, edge_w=0.8, blur_r=0.5, line=0.8, line_w=0.16)

# ================================================================ MAXILLA
maxilla_r = [
    (5, -9.8), (12.2, -11.6), (13, -7.4), (12.6, -0.4), (13, 6.6), (15.2, 12.6), (20.4, 16.6), (28.2, 18.6), (31.2, 19.6),
    (34, 24.6), (37.2, 30.6), (40.2, 36.6), (42.6, 41.6), (41.4, 47.6), (38.6, 52.6), (37.4, 56.6), (30, 58.4), (20, 58), (10, 57.6), (0, 57.4),
    (0, 51.2), (1.4, 49.6), (4.6, 49), (9.4, 47.4), (12.2, 44), (13, 39.6), (12.2, 34.6), (9.6, 29.4), (9.8, 19.5), (8.4, 12), (6.6, 4), (5.4, -3),
]
for s in (1, -1):
    bone([catmull([(x * s, y) for x, y in maxilla_r], closed=True)], fill=0.3, edge=0.18, edge_w=1.6, blur_r=1.2, line=0.0)
    # maxillary sinus: a big air cell inside the body, darker
    hole([catmull([(16 * s, 21), (27 * s, 21.5), (36 * s, 28), (38.5 * s, 37), (34 * s, 45), (24 * s, 47.5), (15.5 * s, 43), (14 * s, 31)], closed=True)], 0.12, 5)
    line([(16 * s, 21), (27 * s, 21.5), (36 * s, 28), (38.5 * s, 37), (34 * s, 45), (24 * s, 47.5), (15.5 * s, 43), (14 * s, 31)], w=0.1, a=0.22, closed=True)
    # infraorbital foramen and its groove from the orbit floor
    hole([ellipse(26.5 * s, 27.4, 2.0, 1.6, rot=0.2 * s)], 0.3, 0.4, line=0.85, line_w=0.16)
    line([(26.2 * s, 19), (26.4 * s, 22.4), (26.5 * s, 25.6)], w=0.11, a=0.4)
    # canine eminence and the jugum over each root
    glow([ellipse(17.4 * s, 47.5, 2.4, 8.5)], 0.1, 1.6)
    for xr in (4.2, 11.2, 21.8, 26.2, 30.8):
        glow([ellipse(xr * s, 51, 1.6, 5.5)], 0.05, 1.4)
    # zygomaticomaxillary suture
    suture([(31.2 * s, 19.6), (34 * s, 24.6), (37.2 * s, 30.6), (40.2 * s, 36.6), (42.6 * s, 41.6)], 70 + s, amp=0.5, w=0.17)
    line([(12.6 * s, -11.6), (13 * s, -7.4), (12.6 * s, -0.4), (13 * s, 6.6)], w=0.18, a=0.6)  # anterior lacrimal crest
    line([(42.6 * s, 41.6), (41.4 * s, 47.6), (38.6 * s, 52.6), (37.4 * s, 56.6)], w=0.2, a=0.6)
line([(0, 51.6), (0, 57.4)], w=0.15, a=0.7)  # intermaxillary suture

# ================================================================ ZYGOMA
zyg_r = [
    (50.4, -11.2), (53.6, -13), (57.4, -13.2), (58.6, -4), (59.4, 3.6), (63.4, 5.6), (67.2, 6.6), (70.2, 8.8), (70.8, 14), (69.4, 18.8), (64.6, 19.4),
    (60.4, 22.2), (55.4, 30), (49.4, 37.6), (42.6, 41.6), (40.2, 36.6), (37.2, 30.6), (34, 24.6), (31.2, 19.6), (36.2, 18.8), (44.2, 17.6), (50, 14.4), (53, 9.6), (54, 3), (53, -4), (49.6, -10.6),
]
for s in (1, -1):
    bone([catmull([(x * s, y) for x, y in zyg_r], closed=True)], fill=0.36, edge=0.3, edge_w=1.8, blur_r=1.0, line=1.0, line_w=0.28)
    hole([ellipse(47.6 * s, 22.4, 0.8, 0.8)], 0.25, 0.3, line=0.7, line_w=0.12)  # zygomaticofacial foramen
    suture([(66 * s, 6.4), (66.6 * s, 12), (66.2 * s, 19)], 80 + s, amp=0.45, w=0.16, a=0.8)  # zygomaticotemporal
    glow([ellipse(50 * s, 26, 6.5, 5)], 0.1, 2.5)  # malar eminence

# ================================================================ MANDIBLE
mand_r = [
    (0, 79.4), (10, 79.6), (20, 79.4), (30, 79), (37.6, 77.6), (44, 73.6), (47.4, 66), (48.6, 54), (49.6, 40), (50.6, 27.4), (52.2, 25.2),  # alveolus, anterior ramus to the coronoid
    (53.2, 31.4), (54.4, 31.6), (55.4, 26), (56.2, 21), (57.2, 19.4), (56.6, 26), (56.2, 36), (55.8, 48), (55.2, 62), (54.2, 75),  # notch, condyle, posterior ramus
    (52.6, 84), (48.4, 91), (41, 98.6), (31, 105.6), (20, 110.8), (10, 113.8), (0, 114.8),  # angle and the inferior border
]
mand = catmull(mand_r + mirror(mand_r)[::-1][1:-1], closed=True)
bone([mand], fill=0.4, edge=0.42, edge_w=2.8, blur_r=1.3, line=1.0, line_w=0.3)
for s in (1, -1):
    # the ramus is seen edge on: a bright strip
    glow([catmull([(48.8 * s, 56), (49.8 * s, 42), (50.8 * s, 30), (55.4 * s, 28), (55.8 * s, 44), (55 * s, 60), (53.6 * s, 74), (48.2 * s, 72)], closed=True)], 0.06, 2.2)
    hole([ellipse(23 * s, 97.6, 2.2, 1.7, rot=0.25 * s)], 0.3, 0.4, line=0.85, line_w=0.16)  # mental foramen
    line([(12 * s, 108.6), (24 * s, 103), (36 * s, 94), (44 * s, 82), (47.6 * s, 68)], w=0.14, a=0.4)  # oblique line
    line([(53.2 * s, 31.4), (54.4 * s, 31.6), (55.4 * s, 26)], w=0.16, a=0.5)  # mandibular notch
    glow([ellipse(11.5 * s, 108.6, 3.2, 2.6)], 0.12, 1.4)  # mental tubercles
# mental protuberance and the symphysis
glow([catmull([(0, 96), (11.5, 109.5), (0, 113.5), (-11.5, 109.5)], closed=True)], 0.14, 1.6)
line([(0, 82), (0.3, 89), (0, 96)], w=0.13, a=0.4)
line([(-11.5, 109.5), (0, 96), (11.5, 109.5)], w=0.13, a=0.35)

# mastoid processes behind the ramus
for s in (1, -1):
    bone([catmull([(52 * s, 30), (57.6 * s, 32), (58.2 * s, 42), (55.4 * s, 50), (52.6 * s, 44)], closed=True)], fill=0.12, edge=0.12, edge_w=1.2, blur_r=1.2, line=0.35, line_w=0.14)
    for k in range(5):
        line(ellipse((54.6 + (k % 2) * 1.4) * s, 35 + k * 2.6, 1.0, 0.9, n=10), w=0.08, a=0.2, closed=True)  # mastoid air cells

# ================================================================ TEETH
def occl(x, upper=True):
    # occlusal line: the curve of Spee lifts the back teeth a little
    return 68.2 - 0.0026 * x * x if upper else 68.2 - 0.0026 * x * x


def tooth(x0, x1, top, bot, kind, root_len, upper=True, seed=0, roots=1):
    """A tooth seen from the front: enamel crown, root in the alveolus, pulp canal."""
    rnd = random.Random(seed)
    w = x1 - x0
    xm = (x0 + x1) / 2
    if upper:
        cej, edge = top, bot  # crown hangs down from the gum line
        sgn = 1
    else:
        cej, edge = bot, top
        sgn = -1
    h = abs(edge - cej)
    pts = []
    if kind == "incisor":
        pts = [(x0 + w * 0.16, cej), (x0 + w * 0.04, cej + sgn * h * 0.45), (x0 + w * 0.02, edge - sgn * h * 0.12), (x0 + w * 0.12, edge),
               (xm, edge + sgn * 0.15), (x1 - w * 0.14, edge), (x1 - w * 0.02, edge - sgn * h * 0.2), (x1 - w * 0.05, cej + sgn * h * 0.4), (x1 - w * 0.17, cej)]
    elif kind == "canine":
        pts = [(x0 + w * 0.18, cej), (x0 + w * 0.02, cej + sgn * h * 0.5), (x0 + w * 0.1, edge - sgn * h * 0.22), (xm, edge + sgn * 0.6),
               (x1 - w * 0.1, edge - sgn * h * 0.25), (x1 - w * 0.02, cej + sgn * h * 0.5), (x1 - w * 0.18, cej)]
    elif kind == "premolar":
        pts = [(x0 + w * 0.15, cej), (x0 + w * 0.02, cej + sgn * h * 0.55), (x0 + w * 0.14, edge - sgn * h * 0.18), (xm, edge + sgn * 0.35),
               (x1 - w * 0.14, edge - sgn * h * 0.18), (x1 - w * 0.02, cej + sgn * h * 0.55), (x1 - w * 0.15, cej)]
    else:  # molar: two buccal cusps
        pts = [(x0 + w * 0.12, cej), (x0 + w * 0.02, cej + sgn * h * 0.6), (x0 + w * 0.12, edge - sgn * h * 0.1), (x0 + w * 0.3, edge + sgn * 0.2),
               (xm, edge - sgn * h * 0.12), (x1 - w * 0.3, edge + sgn * 0.2), (x1 - w * 0.12, edge - sgn * h * 0.1), (x1 - w * 0.02, cej + sgn * h * 0.6), (x1 - w * 0.12, cej)]
    crown = catmull(pts + [(xm, cej - sgn * 0.3)], closed=True, n=6)
    # root(s), tapering to the apex
    apex = cej - sgn * root_len
    rootp = []
    if roots == 1:
        rootp.append(catmull([(x0 + w * 0.16, cej), (x0 + w * 0.26, cej - sgn * root_len * 0.55), (xm - w * 0.05, apex + sgn * 0.6), (xm, apex),
                              (xm + w * 0.06, apex + sgn * 0.6), (x1 - w * 0.26, cej - sgn * root_len * 0.55), (x1 - w * 0.17, cej)], closed=True, n=6))
    else:
        for c in (0.3, 0.7):
            rx = x0 + w * c
            rootp.append(catmull([(rx - w * 0.2, cej), (rx - w * 0.16, cej - sgn * root_len * 0.6), (rx, apex), (rx + w * 0.14, cej - sgn * root_len * 0.6), (rx + w * 0.18, cej)], closed=True, n=6))
    return crown, rootp, (xm, cej, apex)


upper_teeth = [((0.35, 8.6), "incisor", 13.2, 1), ((8.9, 14.6), "incisor", 13, 1), ((14.9, 19.9), "canine", 17, 1), ((20.2, 24.3), "premolar", 14, 1),
               ((24.6, 28.2), "premolar", 14, 1), ((28.5, 33.2), "molar", 12.5, 2), ((33.5, 36.8), "molar", 12, 2)]
lower_teeth = [((0.3, 5.5), "incisor", 12.5, 1), ((5.8, 11.4), "incisor", 13.5, 1), ((11.7, 16.6), "canine", 16, 1), ((16.9, 21.1), "premolar", 14, 1),
               ((21.4, 25.4), "premolar", 14.5, 1), ((25.7, 31.2), "molar", 13, 2), ((31.5, 35.4), "molar", 12.5, 2)]
enamel = Layer()
dentin = Layer()
pulp = Layer()
seed = 100
for s in (1, -1):
    for upper, table in ((False, lower_teeth), (True, upper_teeth)):
        for (a, b), kind, rl, nroots in table:
            seed += 1
            xm = (a + b) / 2
            if upper:
                cej = 57.6 - 0.0022 * xm * xm
                edge = occl(xm) + (0.9 if kind == "canine" else 0.0) - (0.4 if kind == "molar" else 0)
                crown, rootp, (cx, c0, apex) = tooth(a, b, cej, edge, kind, rl, True, seed, nroots)
            else:
                cej = 78.2 - 0.0016 * xm * xm
                edge = occl(xm) - 2.2 if kind in ("incisor",) else occl(xm) - (1.0 if kind == "canine" else 0.0)
                crown, rootp, (cx, c0, apex) = tooth(a, b, edge, cej, kind, rl, False, seed, nroots)
            mir = (lambda pts: pts) if s == 1 else mirror
            crown = mir(crown)
            rootp = [mir(r) for r in rootp]
            for r in rootp:
                dentin.fill(r, a=0.55)
                lines.stroke(r, 0.14, 0.42, closed=True)
            enamel.fill(crown, a=1.0)
            lines.stroke(crown, 0.22 if upper else 0.18, 0.95 if upper else 0.7, closed=True)
            # pulp chamber and canal: a dark thread down the middle
            pc = (cx * s, (c0 + (edge - c0) * 0.35) if upper else (c0 + (edge - c0) * 0.35))
            canal = [pc, (cx * s, c0), (cx * s + 0.15 * s, (c0 + apex) / 2), (cx * s, apex + (0.8 if upper else -0.8))]
            if nroots == 1:
                pulp.stroke(canal, 0.55, a=1.0)
            else:
                for c in (0.3, 0.7):
                    rx = (a + (b - a) * c) * s
                    pulp.stroke([pc, (rx, c0), (rx, apex + (0.8 if upper else -0.8))], 0.45, a=1.0)
            pulp.dot(cx * s, (c0 + (edge - c0) * 0.25), 0.9 if kind != "molar" else 1.4, a=1.0)
            # periodontal ligament: a fine dark line round each root
            for r in rootp:
                f = Layer()
                f.stroke(r, 0.5, closed=True)
                density_parts.append((f.arr(), -0.05, 0.5))
density_parts.append((enamel.arr(), 0.62, 0.5))
density_parts.append((dentin.arr(), 0.22, 0.7))
density_parts.append((pulp.arr() * enamel.arr().clip(0, 1) * 0 + pulp.arr(), -0.22, 0.4))
# the lamina dura and alveolar crest lines along the gums
line([(-37, 56.4), (-20, 57.6), (0, 57.6), (20, 57.6), (37, 56.4)], w=0.12, a=0.35)
line([(-35, 78.4), (-20, 78.8), (0, 79), (20, 78.8), (35, 78.4)], w=0.12, a=0.35)

# ================================================================ CERVICAL SPINE
# C1 and C2 sit behind the teeth and the mandible; C3 to T3 run down the neck
spine = Layer()
spine_e = Layer()
SP = neck


def vert_body(top, h, w, uncinate=True, k=0):
    hw = w / 2
    pts = [(-hw + 0.8, top + 0.6), (-hw * 0.5, top + 1.1), (0, top + 1.3), (hw * 0.5, top + 1.1), (hw - 0.8, top + 0.6)]
    if uncinate:
        pts = [(-hw - 0.6, top - 1.8), (-hw + 0.4, top + 0.2)] + pts[1:-1] + [(hw - 0.4, top + 0.2), (hw + 0.6, top - 1.8)]
    pts += [(hw + 0.1, top + 2.6), (hw - 0.7, top + h * 0.5), (hw + 0.3, top + h - 0.8), (hw - 0.6, top + h), (hw * 0.5, top + h - 0.5), (0, top + h - 0.4),
            (-hw * 0.5, top + h - 0.5), (-hw + 0.6, top + h), (-hw - 0.3, top + h - 0.8), (-hw + 0.7, top + h * 0.5), (-hw - 0.1, top + 2.6)]
    return catmull(pts, closed=True, n=5)


def cervical(top, h, w, k, c7=False):
    hw = w / 2
    body = vert_body(top, h, w)
    bone([body], fill=0.36, edge=0.32, edge_w=1.5, blur_r=0.9, proj=SP, line=0.95, line_w=0.24)
    for s in (1, -1):
        # facet joint between this pillar and the next: a fine oblique line
        line([(s * (hw + 1.6), top + h + 1.2), (s * (hw + 5), top + h + 0.2), (s * (hw + 8.8), top + h + 1.6)], w=0.14, a=0.5, proj=SP)
        # transverse process with its foramen
        tl = 14.5 if not c7 else 19.5
        tp = catmull([(s * (hw + 6), top + 2.2), (s * (hw + tl - 1.5), top + 1.2), (s * (hw + tl), top + 3.4), (s * (hw + tl - 1.2), top + 5.6), (s * (hw + 6), top + 6.2)], closed=True, n=5)
        bone([tp], fill=0.2, edge=0.18, edge_w=0.9, blur_r=0.7, proj=SP, line=0.6, line_w=0.15)
        if not c7:
            hole([ellipse(s * (hw + 8.4), top + 3.8, 1.6, 1.3)], 0.12, 0.4, proj=SP, line=0.4, line_w=0.1)
        # pedicle seen end-on: a ring of cortex
        lines.stroke(ellipse(s * (hw - 2.8), top + 4.2, 2.0, 3.0, n=24), 0.16, 0.55, proj=SP, closed=True)
        glow([ellipse(s * (hw - 2.8), top + 4.2, 2.2, 3.2)], 0.06, 0.6, proj=SP)
    # spinous process: bifid from C3 to C6, a single tip at C7
    if c7:
        sp = catmull([(0, top + 6.5), (3.2, top + 9.5), (2.6, top + 14), (0, top + 15.4), (-2.6, top + 14), (-3.2, top + 9.5)], closed=True, n=5)
        bone([sp], fill=0.18, edge=0.16, edge_w=0.8, blur_r=0.7, proj=SP, line=0.7, line_w=0.16)
    else:
        for s in (1, -1):
            sp = ellipse(s * 2.1, top + h * 0.78, 1.9, 2.4)
            bone([sp], fill=0.14, edge=0.14, edge_w=0.7, blur_r=0.6, proj=SP, line=0.55, line_w=0.14)


# C1 and C2 are faint: they sit behind the densest part of the face
# C1: lateral masses and the long transverse processes, the anterior arch in front of the dens
for s in (1, -1):
    bone([catmull([(s * 13, 56), (s * 24, 55.4), (s * 25.6, 62), (s * 24, 68.6), (s * 13.4, 68), (s * 12, 62)], closed=True)], fill=0.12, edge=0.12, edge_w=1.2, blur_r=1.0, proj=SP, line=0.35, line_w=0.16)
    bone([catmull([(s * 24, 57.4), (s * 34, 55.6), (s * 39.6, 58.4), (s * 38.6, 62.4), (s * 33, 62.6), (s * 25, 64)], closed=True)], fill=0.09, edge=0.09, edge_w=1.0, blur_r=0.8, proj=SP, line=0.3, line_w=0.13)
    hole([ellipse(s * 29, 60, 1.8, 1.4)], 0.1, 0.4, proj=SP, line=0.4, line_w=0.1)
bone([ellipse(0, 57.5, 4.4, 2.6, n=24)], fill=0.1, edge=0.1, edge_w=0.9, blur_r=0.7, proj=SP, line=0.35, line_w=0.13)
# C2: the dens rising into the atlas, the body, its lateral masses
dens = catmull([(-4.6, 75), (-4.8, 64), (-3.6, 58), (0, 55.6), (3.6, 58), (4.8, 64), (4.6, 75)], closed=True)
bone([dens], fill=0.12, edge=0.14, edge_w=1.0, blur_r=0.8, proj=SP, line=0.45, line_w=0.16)
c2 = catmull([(-10.6, 73), (-5, 72.2), (0, 72.4), (5, 72.2), (10.6, 73), (11, 82), (10.4, 91.6), (5, 92.6), (0, 92.8), (-5, 92.6), (-10.4, 91.6), (-11, 82)], closed=True)
bone([c2], fill=0.2, edge=0.2, edge_w=1.4, blur_r=0.9, proj=SP, line=0.6, line_w=0.2)
for s in (1, -1):
    bone([catmull([(s * 11, 69.6), (s * 21, 69), (s * 22.4, 74.6), (s * 20.6, 79.6), (s * 11.4, 79)], closed=True)], fill=0.2, edge=0.2, edge_w=1.0, blur_r=0.8, proj=SP, line=0.6, line_w=0.16)
    sp = ellipse(s * 2.3, 88, 2.1, 2.8)
    bone([sp], fill=0.14, edge=0.14, edge_w=0.7, blur_r=0.6, proj=SP, line=0.55, line_w=0.14)
tops = [96.6, 114.2, 131.8, 149.6, 167.6]
widths = [20.6, 21.4, 22.6, 23.8, 25.4]
# the articular pillars stack into one wavy column each side, a waist at every level
for s in (1, -1):
    outer, inner_ = [], []
    for t, w in zip(tops, widths):
        hw = w / 2
        outer += [(s * (hw + 8.2), t - 1.2), (s * (hw + 9.6), t + 4.5), (s * (hw + 8.4), t + 10.5)]
        inner_ += [(s * (hw + 1.4), t - 1.0), (s * (hw + 2.6), t + 5), (s * (hw + 1.8), t + 11)]
    col = catmull(outer + inner_[::-1], closed=True, n=6)
    bone([col], fill=0.18, edge=0.22, edge_w=1.2, blur_r=0.9, proj=SP, line=0.6, line_w=0.16)
for i, (t, w) in enumerate(zip(tops, widths)):
    cervical(t, 13.2 + i * 0.3, w, i, c7=(i == 4))
# T1 to T3 with the heads of the first ribs
for i, t in enumerate([186.2, 204.6, 223.4]):
    w = 27 + i * 1.2
    body = vert_body(t, 15.2 + i * 0.4, w, uncinate=False)
    bone([body], fill=0.36, edge=0.32, edge_w=1.5, blur_r=0.9, proj=SP, line=0.9, line_w=0.24)
    for s in (1, -1):
        tp = catmull([(s * (w / 2 + 2), t + 1.2), (s * (w / 2 + 15), t - 0.6), (s * (w / 2 + 17.4), t + 3.2), (s * (w / 2 + 15.6), t + 7), (s * (w / 2 + 2), t + 8)], closed=True, n=5)
        bone([tp], fill=0.2, edge=0.18, edge_w=0.9, blur_r=0.7, proj=SP, line=0.6, line_w=0.15)
        lines.stroke(ellipse(s * (w / 2 - 3.4), t + 5, 2.4, 3.6, n=24), 0.16, 0.55, proj=SP, closed=True)
    sp = catmull([(0, t + 7.5), (3.6, t + 11), (2.8, t + 16.4), (0, t + 18), (-2.8, t + 16.4), (-3.6, t + 11)], closed=True, n=5)
    bone([sp], fill=0.16, edge=0.15, edge_w=0.8, blur_r=0.7, proj=SP, line=0.6, line_w=0.15)

# the airway: a dark column in front of the spine
hole([catmull([(-7.4, 104), (7.4, 104), (8.2, 160), (8.6, 260), (-8.6, 260), (-8.2, 160)], closed=True)], 0.1, 3.5, proj=SP)

# ================================================================ CHEST
TP = torso
# clavicles: an S, thick at the sternum, flat at the shoulder
clav_top = [(25, 205.2), (40, 199.6), (58, 196.4), (78, 194.8), (98, 192.6), (118, 188.4), (136, 184.2), (150, 183.6), (157, 186.4)]
clav_bot = [(158, 191.8), (150, 194.8), (136, 194.4), (118, 198.2), (98, 202.8), (78, 205.2), (58, 207.8), (42, 211.8), (28, 215.2), (23, 211.4)]
for s in (1, -1):
    cl = catmull([(x * s, y) for x, y in clav_top + clav_bot], closed=True)
    bone([cl], fill=0.34, edge=0.36, edge_w=1.8, blur_r=1.1, proj=TP, line=1.0, line_w=0.28)
    line([(x * s, y + 0.5 * (i % 2)) for i, (x, y) in enumerate([(60, 202), (90, 199.4), (120, 194)])], w=0.12, a=0.3, proj=TP)  # trabecular grain
    # acromion and the coracoid process of the scapula
    bone([catmull([(s * 155, 182), (s * 172, 178.6), (s * 186, 182), (s * 184, 190), (s * 166, 192), (s * 156, 191)], closed=True)], fill=0.26, edge=0.26, edge_w=1.2, blur_r=1.0, proj=TP, line=0.8, line_w=0.2)
    suture([(s * 156.4, 184.4), (s * 157, 188.6), (s * 156.6, 191.6)], 90 + s, amp=0.3, w=0.14, a=0.6, proj=TP)  # acromioclavicular joint
    bone([catmull([(s * 128, 200), (s * 138, 198.8), (s * 143, 203.6), (s * 139, 209.2), (s * 131, 208)], closed=True)], fill=0.22, edge=0.2, edge_w=1.0, blur_r=0.9, proj=TP, line=0.65, line_w=0.17)
    # scapular spine and the top of the humerus at the frame edge
    line([(s * 168, 193), (s * 156, 200), (s * 142, 212)], w=0.14, a=0.3, proj=TP)
    bone([ellipse(s * 196, 206, 22, 24)], fill=0.28, edge=0.3, edge_w=1.6, blur_r=1.2, proj=TP, line=0.8, line_w=0.22)
    line(ellipse(s * 196, 206, 17, 19, n=40)[8:28] if s == 1 else ellipse(s * 196, 206, 17, 19, n=40)[28:] + ellipse(s * 196, 206, 17, 19, n=40)[:8], w=0.12, a=0.3, proj=TP)

# manubrium with the jugular notch, and the top of the sternal body
man = catmull([(-26, 213), (-17, 210.4), (-8, 209.6), (-4, 212), (0, 213.6), (4, 212), (8, 209.6), (17, 210.4), (26, 213), (24, 222), (17, 240), (15.6, 258), (13.8, 262),
               (-13.8, 262), (-15.6, 258), (-17, 240), (-24, 222)], closed=True)
bone([man], fill=0.3, edge=0.3, edge_w=1.6, blur_r=1.1, proj=TP, line=1.0, line_w=0.26)
bone([catmull([(-14, 264.6), (14, 264.6), (15, 290), (-15, 290)], closed=True)], fill=0.28, edge=0.26, edge_w=1.4, blur_r=1.1, proj=TP, line=0.9, line_w=0.24)
line([(-14, 263.3), (0, 263.6), (14, 263.3)], w=0.16, a=0.6, proj=TP)  # sternal angle

# ribs 1 to 4: the posterior arcs climb from the spine, the anterior arcs fall to the sternum
RIBS = [
    ([(16, 187.4), (30, 182), (46, 181.4), (60, 186.4), (68, 196), (68, 208), (60, 218), (46, 224), (30, 226)], 6.0),
    ([(18, 205.6), (36, 196), (56, 193.6), (76, 198), (90, 210), (95, 226), (90, 240), (74, 250), (52, 254)], 6.4),
    ([(19, 224.4), (40, 213), (64, 209.4), (88, 214), (106, 228), (114, 246), (110, 264), (94, 278), (70, 286)], 6.8),
    ([(20, 243.6), (44, 231.6), (72, 227), (100, 232.6), (120, 248), (130, 268), (128, 290)], 7.0),
]
for s in (1, -1):
    for i, (c, w) in enumerate(RIBS):
        c = catmull([(x * s, y) for x, y in c])
        # a rib is a tube: draw two cortical lines, a faint core between them
        off = []
        for j, p in enumerate(c):
            a, b = c[max(0, j - 1)], c[min(len(c) - 1, j + 1)]
            dx, dy = b[0] - a[0], b[1] - a[1]
            ln = math.hypot(dx, dy) or 1
            off.append((-dy / ln, dx / ln))
        hw = w / 2
        top = [(p[0] + n[0] * hw, p[1] + n[1] * hw) for p, n in zip(c, off)]
        bot = [(p[0] - n[0] * hw, p[1] - n[1] * hw) for p, n in zip(c, off)]
        bone([top + bot[::-1]], fill=0.12, edge=0.3, edge_w=1.1, blur_r=0.9, proj=TP, line=0.0)
        lines.stroke(top, 0.2, 0.75, proj=TP)
        lines.stroke(bot, 0.2, 0.75, proj=TP)

# ================================================================ CIRCUIT
# A GPU package on the forehead (eight compute dies on four I/O dies, HBM
# stacks either side) with copper running out over the bone: across the vault,
# round the orbits, down the arches and the jaw, and down the spine as a bus
# that splits along the clavicles to edge connectors at the shoulders.
def rect(cx, cy, w, h):
    return [(cx - w / 2, cy - h / 2), (cx + w / 2, cy - h / 2), (cx + w / 2, cy + h / 2), (cx - w / 2, cy + h / 2)]


def trace(pts, w=0.5, a=1.0, proj=head, via_end=True, via_start=False):
    circ.stroke(pts, w, a, proj=proj)
    if via_end:
        circ.ring(*pts[-1], 0.75, 0.38, a, proj=proj)
    if via_start:
        circ.ring(*pts[0], 0.75, 0.38, a, proj=proj)


PK = (0, -63)  # package centre
for p in [rect(PK[0], PK[1], 56, 32)]:
    circ.stroke(p, 0.45, 0.9, closed=True)
# silkscreen corner mark and the label
circ.stroke([(-26, -77), (-26, -79), (-24, -79)], 0.4, 0.8, closed=False)
for ix in range(2):
    for iy in range(2):
        cx, cy = -7.6 + ix * 15.2, -70 + iy * 14
        circ.stroke(rect(cx, cy, 14.4, 12.8), 0.3, 0.75, closed=True)  # I/O die
        for k in range(2):
            circ.fill(rect(cx - 3.6 + k * 7.2, cy - 0.2, 6.0, 9.6), a=0.3)  # compute die
            circ.stroke(rect(cx - 3.6 + k * 7.2, cy - 0.2, 6.0, 9.6), 0.22, 1.0, closed=True)
            for g in range(4):  # compute units as a fine grid
                circ.stroke([(cx - 6.2 + k * 7.2, cy - 3.8 + g * 2.4), (cx - 1.0 + k * 7.2, cy - 3.8 + g * 2.4)], 0.1, 0.9)
for s in (1, -1):
    for k in range(4):
        cy = -75 + k * 8
        circ.fill(rect(s * 21.4, cy + 0.6, 6.6, 6.4), a=0.25)  # HBM stack
        circ.stroke(rect(s * 21.4, cy + 0.6, 6.6, 6.4), 0.22, 1.0, closed=True)
        for g in range(3):
            circ.stroke([(s * 18.6, cy - 1.6 + g * 2.2), (s * 24.2, cy - 1.6 + g * 2.2)], 0.1, 0.8)
# decoupling caps round the package
for i in range(9):
    x = -22 + i * 5.5
    for y in (-49.2, -82.4):
        circ.fill(rect(x, y, 2.2, 1.2), a=0.9)
        circ.fill(rect(x - 0.95, y, 0.5, 1.4), a=1.0)
        circ.fill(rect(x + 0.95, y, 0.5, 1.4), a=1.0)


def text(s, x, y, size_mm, a=1.0):
    q = head(x, y)
    c = circ.ctx
    c.save()
    c.translate(*q)
    c.rotate(ROLL)
    c.select_font_face("monospace", cairo.FONT_SLANT_NORMAL, cairo.FONT_WEIGHT_BOLD)
    c.set_font_size(size_mm * SCALE)
    ext = c.text_extents(s)
    c.move_to(-ext[2] / 2, ext[3] / 2)
    c.set_source_rgba(0, 0, 0, a)
    c.show_text(s)
    c.restore()


text("gfx942", 0, -51.6, 2.1, 0.95)

# up over the vault: a fan that follows the coronal suture outwards
for i in range(6):
    x0 = -12.5 + i * 5
    side = 1 if x0 > 0 else -1
    ang = abs(x0) / 12.5
    pts = [(x0, -79), (x0, -86 - i % 2 * 2), (x0 + side * (10 + 6 * ang), -98 - ang * 3), (x0 + side * (24 + 12 * ang), -104 + ang * 6)]
    trace(pts, 0.45)
# sideways from the HBM, then down the temples, round the orbit rims
for s in (1, -1):
    for k in range(4):
        y = -73 + k * 7
        x0 = 24.8
        e = 31 + k * 3.2
        pts = [(s * x0, y), (s * (x0 + 6 + k * 1.6), y), (s * (e + 10), y + 10), (s * (e + 12), y + 20), (s * (e + 12), y + 40 - k * 3)]
        trace(pts, 0.45)
    # round the top of each orbit, a ring of vias on the rim
    rim = catmull([(x * s, y - 4.2) for x, y in orbit_r[:7]])
    trace([(s * 9, -47.4), (s * 9, -30)] + [(s * 13.6, -22)] + rim[::2], 0.42)
    for j, (x, y) in enumerate(orbit_r[8:16]):
        circ.ring(x * s * 1.08 - 2.6 * s * (1 - 1.08), y * 1.12 + 1.2, 0.6, 0.3, 0.85)
    # down the arch, the ramus and along the jaw to the chin
    trace([(s * 60, 1), (s * 62, 12), (s * 60, 21), (s * 54.6, 32), (s * 53.6, 52), (s * 52, 72), (s * 46, 88), (s * 34, 99), (s * 20, 106)], 0.5)
    trace([(s * 57, 6), (s * 58.6, 14), (s * 57.6, 22), (s * 51.6, 34), (s * 50.6, 52), (s * 49, 70), (s * 43, 85), (s * 31, 96), (s * 17, 102)], 0.4)

# the spine bus: six lanes from C2 down to T3, a via at every disc
for i in range(6):
    x = -5.5 + i * 2.2
    pts = [(x, 84), (x, 120), (x, 160), (x, 196)]
    circ.stroke(pts, 0.42, 0.95, proj=SP)
    for t in tops + [186.2]:
        if i % 2 == (int(t) % 2):
            circ.ring(x, t - 2.2, 0.55, 0.28, 0.85, proj=SP)
# the bus splits along the clavicles to an edge connector at each shoulder
for s in (1, -1):
    for i in range(4):
        x0 = s * (1.1 + i * 2.2) if i < 3 else s * 5.5
        y0 = 196 + i * 0.0
        lane = [(x0, y0), (s * (14 + i * 2.4), 202 - i * 0.8), (s * 40, 202.2 - i * 2.1), (s * 78, 199 - i * 2.0), (s * 118, 192.4 - i * 1.9), (s * 140, 188.4 - i * 1.8)]
        # the first stretch is still on the neck, so blend from the neck frame
        pts_px = [neck(*lane[0]), torso(*lane[1])] + [torso(*p) for p in lane[2:]]
        c = circ.ctx
        c.new_path()
        for j, q in enumerate(pts_px):
            (c.move_to if j == 0 else c.line_to)(*q)
        c.set_line_width(0.42 * SCALE)
        c.set_source_rgba(0, 0, 0, 0.95)
        c.stroke()
    # gold fingers
    for k in range(7):
        circ.fill(rect(s * (144 + k * 2.2), 184.8, 1.3, 6.4), a=0.9, proj=TP)

# ================================================================ compose
dens = np.zeros((H, W), np.float32)
for arr, wgt, br in density_parts:
    dens += blur(arr, br) * wgt if br > 0 else arr * wgt
# (the trabecular grain is added in the shader: noise compresses badly)
dens = np.clip(dens, 0, 1)
# a gentle curve so mid density stays visible on the dark plate
dens = dens ** 0.85

lin = lines.arr()
cir = circ.arr()

out = np.stack([dens, lin, cir], axis=-1)
img = Image.fromarray((np.clip(out, 0, 1) * 255).astype(np.uint8), "RGB")
# drawn at 2x for clean edges, stored at 1.5x the photo: plenty for a 2x screen
img = img.resize((1350, 1800), Image.LANCZOS)
if OUT.endswith(".webp"):
    img.save(OUT, lossless=True, quality=100, method=6)
else:
    img.save(OUT, optimize=True)
print("wrote", OUT, img.size)

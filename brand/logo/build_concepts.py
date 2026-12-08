"""Steep logo konseptleri: siyah, 256 birim tuval. Yazı IBM Plex Serif'ten path olarak alınır."""
import math, os
from fontTools.ttLib import TTFont
from fontTools.pens.svgPathPen import SVGPathPen
from fontTools.pens.transformPen import TransformPen

FONT = '/Users/kaanklcrsln/Desktop/Jager/prj/lofi-room/app/node_modules/@expo-google-fonts/ibm-plex-serif/600SemiBold/IBMPlexSerif_600SemiBold.ttf'
OUT = os.path.join(os.path.dirname(__file__), 'concepts')
font = TTFont(FONT)
gs, cmap, hmtx = font.getGlyphSet(), font.getBestCmap(), font['hmtx']
UPM = font['head'].unitsPerEm
XH = font['OS/2'].sxHeight

def word(text, x, baseline, size, track=0, rise=0.0):
    """Yazıyı path'e çevirir. size = em boyu (birim). rise: her harfte yukarı kayma (birim)."""
    s = size / UPM
    d, pen_x = [], x
    for i, ch in enumerate(text):
        g = cmap[ord(ch)]
        pen = SVGPathPen(gs)
        gs[g].draw(TransformPen(pen, (s, 0, 0, -s, pen_x, baseline - i * rise)))
        d.append(pen.getCommands())
        pen_x += hmtx[g][0] * s + track
    return ' '.join(d), pen_x

def capsule(p1, p2, r):
    (x1, y1), (x2, y2) = p1, p2
    L = math.hypot(x2 - x1, y2 - y1); nx, ny = -(y2 - y1) / L * r, (x2 - x1) / L * r
    f = lambda v: f'{v:.2f}'
    return (f'M{f(x1+nx)} {f(y1+ny)} L{f(x2+nx)} {f(y2+ny)} A{r} {r} 0 0 0 {f(x2-nx)} {f(y2-ny)} '
            f'L{f(x1-nx)} {f(y1-ny)} A{r} {r} 0 0 0 {f(x1+nx)} {f(y1+ny)} Z')

def circle(cx, cy, r):
    return f'M{cx-r} {cy} A{r} {r} 0 1 0 {cx+r} {cy} A{r} {r} 0 1 0 {cx-r} {cy} Z'

def svg(name, body, w=256, h=256):
    open(os.path.join(OUT, name), 'w').write(
        f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">\n{body}\n</svg>\n')

# --- A · Yükselen ip: üstel eğri (büyüme) ipin kendisi, ucunda delikli etiket ---
tag = 'M156 28 H212 A12 12 0 0 1 224 40 V96 A12 12 0 0 1 212 108 H156 A12 12 0 0 1 144 96 V40 A12 12 0 0 1 156 28 Z ' + circle(184, 50, 10)
A = (f'<path fill="#000" fill-rule="evenodd" d="{tag} {circle(46, 212, 16)}"/>\n'
     '<path d="M46 212 C140 212 184 186 184 108" fill="none" stroke="#000" stroke-width="22" stroke-linecap="round"/>')
svg('a-symbol.svg', A)

# --- B · Buhar grafiği: fincan + soldan sağa uzayan üç buhar çubuğu ---
cup = 'M48 142 H208 A80 80 0 0 1 48 142 Z'
bars = ' '.join(capsule((x, top), (x, 114), 11) for x, top in [(84, 88), (128, 62), (172, 30)])
svg('b-symbol.svg', f'<path fill="#000" d="{cup} {bars}"/>')

# --- C · Yaprak saat: çay yaprağı, damarları akrep ve yelkovan ---
R = 113.33
leaf = f'M128 28 A{R} {R} 0 0 1 128 228 A{R} {R} 0 0 1 128 28 Z'
hands = 'M120 72 A8 8 0 0 1 136 72 L136 142 L168 142 A8 8 0 0 1 168 158 L128 158 A8 8 0 0 1 120 150 Z'
svg('c-symbol.svg', f'<path fill="#000" fill-rule="evenodd" d="{leaf} {hands}"/>')

# --- D · Demlenme halkası: fincan üstten; kenar = kalan süre, iç disk = çay ---
a0, a1 = -90, -90 + 290
def pt(a, r): return 128 + r * math.cos(math.radians(a)), 128 + r * math.sin(math.radians(a))
(x0, y0), (x1, y1) = pt(a0, 90), pt(a1, 90)
ring = f'<path d="M{x0:.2f} {y0:.2f} A90 90 0 1 1 {x1:.2f} {y1:.2f}" fill="none" stroke="#000" stroke-width="24" stroke-linecap="round"/>'
handle = capsule((214, 128), (246, 128), 12)
svg('d-symbol.svg', f'<g transform="translate(-12 0)">{ring}\n<path fill="#000" d="{circle(128, 128, 54)} {handle}"/></g>')

# --- E · Tırmanan yazı: harfler adım adım yükselir ---
RISE = 11
d, end = word('steep', 8, 186, 150, track=-2, rise=RISE)
slope = RISE / 80.0
_, ee = word('stee', 8, 186, 150, track=-2)  # çizgi p'nin kuyruğuna değmesin
rule = capsule((14, 214), (ee - 4, 214 - slope * (ee - 18)), 5)
svg('e-wordmark.svg', f'<path fill="#000" d="{d} {rule}"/>', w=int(end + 12), h=256)
svg('e-symbol.svg', f'<path fill="#000" d="{word("s", 70, 176, 200)[0]} {capsule((52, 222), (204, 198), 9)}"/>')

# --- Yatay kilitler: sembol + "steep" (A–D) ---
for k in 'abcd':
    sym = open(os.path.join(OUT, f'{k}-symbol.svg')).read().split('\n', 1)[1].rsplit('</svg>', 1)[0]
    wd, end = word('steep', 280, 176, 150, track=-2)
    svg(f'{k}-lockup.svg', f'<g transform="translate(0 0)">{sym}</g>\n<path fill="#000" d="{wd}"/>', w=int(end + 16), h=256)
print('ok', XH, UPM)

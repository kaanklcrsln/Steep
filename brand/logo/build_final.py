"""Seçilen yön: E · Climbing word. Son SVG'ler, ikon kaynakları ve uygulama içi path modülü."""
import os, sys
sys.path.insert(0, os.path.dirname(__file__))
from fontTools.pens.boundsPen import BoundsPen
from fontTools.pens.transformPen import TransformPen
import build_concepts as bc  # yazı ve kapsül yardımcıları (konseptleri de yeniden üretir)

HERE = os.path.dirname(__file__)
APP_TS = os.path.join(HERE, '../../app/src/ui/components/logoPaths.ts')
CREAM, NIGHT = '#EDE0CC', '#1A1620'

def word_bounds(text, x, baseline, size, track, rise):
    s = size / bc.UPM; px = x; b = [1e9, 1e9, -1e9, -1e9]
    for i, ch in enumerate(text):
        g = bc.cmap[ord(ch)]; pen = BoundsPen(bc.gs)
        bc.gs[g].draw(TransformPen(pen, (s, 0, 0, -s, px, baseline - i * rise)))
        if pen.bounds:
            x0, y0, x1, y1 = pen.bounds; b = [min(b[0], x0), min(b[1], y0), max(b[2], x1), max(b[3], y1)]
        px += bc.hmtx[g][0] * s + track
    return b

# Kelime işareti: concepts/e-wordmark ile aynı geometri, sıkı kırpılmış
RISE, SIZE, TRACK, BASE, X = 11, 150, -2, 186, 8
d, end = bc.word('steep', X, BASE, SIZE, track=TRACK, rise=RISE)
_, ee = bc.word('stee', X, BASE, SIZE, track=TRACK)
slope = RISE / 80.0
r0, r1 = (14, 214), (ee - 4, 214 - slope * (ee - 18))
rule = bc.capsule(r0, r1, 5)
x0, y0, x1, y1 = word_bounds('steep', X, BASE, SIZE, TRACK, RISE)
x0, x1 = min(x0, r0[0] - 5), max(x1, r1[0] + 5); y1 = max(y1, r0[1] + 5)
pad = 4; vb = (round(x0 - pad), round(y0 - pad), round(x1 - x0 + 2 * pad), round(y1 - y0 + 2 * pad))
WORD = f'{d} {rule}'
def write(name, body, viewbox):
    open(os.path.join(HERE, name), 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="{viewbox}">\n{body}\n</svg>\n')
write('final/steep-wordmark.svg', f'<path fill="#000" d="{WORD}"/>', ' '.join(map(str, vb)))
write('final/steep-wordmark-cream.svg', f'<path fill="{CREAM}" d="{WORD}"/>', ' '.join(map(str, vb)))

# Sembol: "s" ve aynı eğimde yükselen çizgi
SB, SS = 170, 240  # taban çizgisi, yazı boyu
bx0, by0, bx1, by1 = word_bounds('s', 0, SB, SS, 0, 0)
sx = 128 - (bx0 + bx1) / 2  # "s" yatayda ortalı
SYM = f'{bc.word("s", sx, SB, SS)[0]} {bc.capsule((50, 214), (206, 190), 10)}'
write('final/steep-symbol.svg', f'<path fill="#000" d="{SYM}"/>', '0 0 256 256')

# İkon kaynakları (renk seçilene kadar: koyu zemin + krem işaret)
def scaled(k, color):
    o = 128 * (1 - k)
    return f'<g transform="translate({o:.1f} {o - 6:.1f}) scale({k})"><path fill="{color}" d="{SYM}"/></g>'
write('icons/icon.svg', f'<rect width="256" height="256" fill="{NIGHT}"/>{scaled(0.72, CREAM)}', '0 0 256 256')
write('icons/android-foreground.svg', scaled(0.5, CREAM), '0 0 256 256')
write('icons/android-background.svg', f'<rect width="256" height="256" fill="{NIGHT}"/>', '0 0 256 256')
write('icons/android-monochrome.svg', scaled(0.5, '#FFFFFF'), '0 0 256 256')
write('icons/splash.svg', scaled(0.8, CREAM), '0 0 256 256')
write('icons/favicon.svg', f'<rect width="256" height="256" rx="56" fill="{NIGHT}"/>{scaled(0.86, CREAM)}', '0 0 256 256')

# Uygulama içi bileşen için path modülü
open(APP_TS, 'w').write(
    '// brand/logo/build_final.py üretir; elle düzenlemeyin, bu scripti çalıştırın.\n'
    f'export const WORDMARK = {{ viewBox: {" ".join(map(str, vb))!r}, d: {WORD!r} }};\n'
    f'export const SYMBOL = {{ viewBox: \'0 0 256 256\', d: {SYM!r} }};\n'.replace("'", "'"))
print('wordmark viewBox', vb)

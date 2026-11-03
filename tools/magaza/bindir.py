# Mağaza ekran görüntüleri — ham çekimin üstüne başlık + marka çerçevesi. python3 tools/magaza/bindir.py
# Girdi: magaza/ham/<dil>/<cihaz>/<n>.png · Çıktı: magaza/ekran/<dil>/<cihaz>/<n>.png (boyut = ham boyut = mağaza boyutu)
import os
import numpy as np
from PIL import Image, ImageDraw, ImageFont
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
PIKSEL = os.path.join(KOK, 'tools/marka/PressStart2P.ttf')
YAZI = os.path.join(KOK, 'tools/marka/Oswald-600.ttf')
BASLIK = {
    'tr': [('HAYATTA KAL', 'Karanlıkta sürüye karşı dayan'), ('GELİŞ', '18 silah · 72 evrim'),
           ('EFSANE OL', '12 boss · 8 bölüm · 160 seviye'), ('TOPLA', '12 karakter · 72 ekipman · 6 set')],
    'en': [('SURVIVE', 'Hold the line in the dark'), ('EVOLVE', '18 weapons · 72 evolutions'),
           ('BE A LEGEND', '12 bosses · 8 chapters · 160 levels'), ('COLLECT', '12 heroes · 72 gear · 6 sets')],
}
KARA, KREM, ALTIN, KENAR, ALT = (3, 7, 13), (241, 229, 198), (210, 178, 114), (9, 16, 24), (190, 205, 214)
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16

def zemin(W, H, px):
    """Koyu deniz zemini: üstten hafif mavi ışık, piksel taramalı geçiş (px = piksel boyu)"""
    w, h = W // px + 1, H // px + 1
    yy, xx = np.mgrid[0:h, 0:w]
    taban = np.array([11, 37, 69], float)
    t = np.clip(1 - yy / (h * .55), 0, 1) * .9
    m = BAYER[yy % 4, xx % 4] < t
    a = np.where(m[..., None], taban, np.array(KARA, float))
    return Image.fromarray(a.astype(np.uint8)).resize((w * px, h * px), Image.NEAREST).crop((0, 0, W, H))

def piksel_baslik(metin, boyut_px, hedef_gen, k=None):
    """Press Start 2P ile 1× çiz, iki ton + kontur + gölge, sonra tam sayı katına büyüt"""
    f = ImageFont.truetype(PIKSEL, 8)
    gen = int(sum(f.getlength(c) for c in metin)) + len(metin) - 1
    m = Image.new('L', (gen + 8, 16)); d = ImageDraw.Draw(m); d.fontmode = '1'
    x = 4
    for c in metin: d.text((x, 4), c, font=f, fill=255); x += int(f.getlength(c)) + 1
    M = np.array(m) > 0
    kont = M.copy()
    for dx, dy in [(-1, 0), (1, 0), (0, -1), (0, 1), (-1, -1), (1, 1), (-1, 1), (1, -1)]: kont |= np.roll(np.roll(M, dy, 0), dx, 1)
    golge = np.roll(kont, 1, 0) & ~kont
    a = np.zeros((*M.shape, 4), np.uint8)
    a[golge] = (*KARA, 255); a[kont] = (*KENAR, 255)
    ys = np.where(M.any(1))[0]
    for y in ys: a[y, M[y]] = (*(KREM if y < ys[0] + 4 else ALTIN), 255)
    a[ys[0], M[ys[0]]] = (255, 250, 232, 255)
    im = Image.fromarray(a)
    k = k or max(2, min(boyut_px // 8, hedef_gen // im.width))
    return im.resize((im.width * k, im.height * k), Image.NEAREST)

def yuvarlat(im, r):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).rounded_rectangle((0, 0, im.width - 1, im.height - 1), r, fill=255)
    o = im.convert('RGBA'); o.putalpha(m); return o

def bindir(ham, baslik, alt, en_uzun):
    W, H = ham.size
    px = max(3, W // 240)
    tuval = zemin(W, H, px).convert('RGBA')
    ust = int(H * .2)
    k = max(2, min(int(W * .1) // 8, int(W * .9) // (len(en_uzun) * 9 + 8)))  # tüm set aynı boy
    b = piksel_baslik(baslik, int(W * .1), int(W * .9), k)
    tuval.alpha_composite(b, ((W - b.width) // 2, int(ust * .2)))
    f = ImageFont.truetype(YAZI, int(W * .05))
    d = ImageDraw.Draw(tuval)
    tw = d.textlength(alt, font=f)
    d.text(((W - tw) / 2, int(ust * .2) + b.height + int(W * .025)), alt, font=f, fill=ALT)
    # oyun görüntüsü: ölçekli, yuvarlak köşe, ince altın çerçeve
    olcek = min((W * .84) / W, (H - ust - H * .03) / H)
    g = ham.resize((int(W * olcek), int(H * olcek)), Image.LANCZOS)
    r = int(W * .045)
    x, y = (W - g.width) // 2, ust + int(H * .01)
    cerceve = Image.new('RGBA', (g.width + 2 * px, g.height + 2 * px), (0, 0, 0, 0))
    ImageDraw.Draw(cerceve).rounded_rectangle((0, 0, cerceve.width - 1, cerceve.height - 1), r + px, fill=(*ALTIN, 255))
    tuval.alpha_composite(cerceve, (x - px, y - px))
    tuval.alpha_composite(yuvarlat(g, r), (x, y))
    return tuval.convert('RGB')

for dil, liste in BASLIK.items():
    for cihaz in sorted(os.listdir(os.path.join(KOK, 'magaza/ham', dil))):
        for n, (bas, alt) in enumerate(liste, 1):
            yol = os.path.join(KOK, 'magaza/ham', dil, cihaz, f'{n}.png')
            if not os.path.exists(yol): continue
            out = os.path.join(KOK, 'magaza/ekran', dil, cihaz, f'{n}.png'); os.makedirs(os.path.dirname(out), exist_ok=True)
            im = bindir(Image.open(yol).convert('RGB'), bas, alt, max((x[0] for x in liste), key=len))
            im.save(out)
        print(dil, cihaz, Image.open(out).size)

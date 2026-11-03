# Deep Glow: Survivor — marka görselleri (piksel kapak): ikon, logo, menü logosu, splash, mağaza görselleri.
# Oyunun kendi sprite'ları (Kenney Tiny Dungeon, CC0) + Press Start 2P (OFL). Çalıştır: python3 tools/marka/kapak.py
# Gerekli: pip install pillow numpy. Çıktılar: assets/logos/deepglow/ · templates/survivor-lite/marka/ · ios/ · android/ · assets/store/
import os, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont
KOK = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
SP = os.path.join(KOK, 'templates/survivor-lite/theme-pack/sprites/')
OUT = os.path.join(KOK, 'assets/logos/deepglow/')
os.makedirs(OUT, exist_ok=True)
S = os.path.dirname(os.path.abspath(__file__))
karo = lambda k, n: Image.open(f'{SP}{k}/tile_{n:04d}.png').convert('RGBA')
KAHRAMAN, KILIC = karo('player', 96), karo('weapons', 104)
# düşman: sprite + göz pikselleri (16×16 karo içinde)
D = {'balcik': (karo('enemies', 108), [(6, 7), (9, 7)]), 'yarasa': (karo('enemies', 120), [(6, 7), (9, 7)]),
     'hayalet': (karo('enemies', 121), [(6, 6), (9, 6)]), 'dev': (karo('enemies', 109), [(8, 6)])}
BOSS, BOSS_GOZ = karo('enemies', 110), [(6, 8), (9, 8)]
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16
hx = lambda h: np.array([int(h[i:i + 2], 16) for i in (1, 3, 5)])
Z1, Z2 = hx('#0b2545'), hx('#13315c')
KARA, SILUET, ISIK, GOZ, BOSS_GOZ_R = hx('#03070d'), hx('#060c15'), hx('#d7b878'), hx('#f2c14e'), hx('#ff5a4f')
FONT = os.path.join(S, 'PressStart2P.ttf')

def buyut(im, k): return im.resize((im.width * k, im.height * k), Image.NEAREST)
def renkle(im, fn):
    a = np.array(im).astype(float); m = a[..., 3] > 0
    a[m, :3] = fn(a[m, :3]); return Image.fromarray(a.clip(0, 255).astype(np.uint8)).copy()
def siluet(im, gozler, k, renk=SILUET, goz=GOZ):
    """Karanlıktaki düşman: tek renk siluet + parlayan gözler"""
    s = renkle(im, lambda c: np.broadcast_to(renk, c.shape))
    p = s.load()
    for x, y in gozler: p[x, y] = (*goz, 255)
    return buyut(s, k)

class Sahne:
    def __init__(self, W, H, kahraman, isikR):
        self.W, self.H, (self.cx, self.cy), self.R = W, H, kahraman, isikR
        yy, xx = np.mgrid[0:H, 0:W]
        dama = ((xx // 16 + yy // 16) % 2)[..., None]
        zemin = np.where(dama, Z2, Z1).astype(float)
        d = np.hypot(xx - self.cx, (yy - self.cy) * 1.15) / isikR
        esik = BAYER[yy % 4, xx % 4]
        sicak = np.clip(1 - d, 0, 1) * .55                              # kahramanın sıcak ışığı
        zemin = np.where((esik < sicak)[..., None], zemin + (ISIK - zemin) * .2, zemin)
        karanlik = np.clip((d - .8) * 1.4, 0, 1)                         # ışık dışı karanlık (dither)
        zemin = np.where((esik < karanlik)[..., None], KARA, zemin)
        self.img = Image.fromarray(np.dstack([zemin, np.full((H, W), 255)]).astype(np.uint8)).copy()
        self.dr = ImageDraw.Draw(self.img)
    def isik(self, x, y): return math.hypot(x - self.cx, (y - self.cy) * 1.15) / self.R
    def koy(self, im, x, y): self.img.alpha_composite(im, (int(x - im.width / 2), int(y - im.height / 2)))

    def dusman(self, tur, x, y, k=2, flip=None, beyaz=False):
        im, gozler = D[tur]
        if flip is None: flip = x > self.cx
        if flip: im = im.transpose(Image.FLIP_LEFT_RIGHT); gozler = [(15 - gx, gy) for gx, gy in gozler]
        d = self.isik(x, y)
        if beyaz: s = buyut(renkle(im, lambda c: np.where((c.mean(1) > 70)[:, None], 245.0, c)), k)       # vurulma parlaması (oyundaki gibi)
        elif d < .62: s = buyut(renkle(im, lambda c: c * (1 - d * .45)), k)          # ışıkta: renkli
        elif d < .82:                                                                # alacakaranlık: koyu + gözler
            s = renkle(im, lambda c: c * .28 + SILUET * .72); p = s.load()
            for gx, gy in gozler: p[gx, gy] = (*GOZ, 255)
            s = buyut(s, k)
        else: s = siluet(im, gozler, k)                                              # karanlıkta: siluet + göz
        self.koy(s, x, y)

    def boss(self, x, y, k):
        # kızıl aura (dither) + siluet; alt kısmı ışıkla hafif aydınlanır
        r = 16 * k * .75
        for yy in range(int(y - r * 1.3), int(y + r * 1.3)):
            for xx in range(int(x - r * 1.5), int(x + r * 1.5)):
                if 0 <= xx < self.W and 0 <= yy < self.H:
                    dd = math.hypot(xx - x, (yy - y) * 1.1) / (r * 1.45)
                    if dd < 1 and BAYER[yy % 4, xx % 4] < (1 - dd) * .55: self.img.putpixel((xx, yy), (92, 20, 28, 255))
        b = renkle(BOSS, lambda c: c * .22 + hx('#1a0a10') * .78); p = b.load()
        for gx, gy in BOSS_GOZ: p[gx, gy] = (*BOSS_GOZ_R, 255)
        b = buyut(b, k)
        alt = buyut(renkle(BOSS, lambda c: c * .55 + hx('#1a0a10') * .45), k)        # alttan sıcak ışık vurmuş şerit
        a = np.array(b); ab = np.array(alt); h = a.shape[0]
        a[int(h * .78):] = ab[int(h * .78):]
        self.koy(Image.fromarray(a).copy(), x, y)
        g = self.img.load()
        for gx, gy in BOSS_GOZ:                                                     # göz parıltısı
            ex, ey = int(x - 8 * k + gx * k + k / 2), int(y - 8 * k + gy * k + k / 2)
            for ox, oy in [(-k, 0), (k, 0), (0, -k), (0, k)]:
                if 0 <= ex + ox < self.W and 0 <= ey + oy < self.H and g[ex + ox, ey + oy][0] < 60: g[ex + ox, ey + oy] = (130, 30, 34, 255)

    def kahraman(self, k):
        self.koy(buyut(KAHRAMAN, k), self.cx, self.cy)
        w = 8 * k + 4; y = self.cy + 8 * k + 3
        self.dr.rectangle((self.cx - w // 2, y, self.cx + w // 2, y + 3), fill=(0, 0, 0, 230))
        self.dr.rectangle((self.cx - w // 2 + 1, y + 1, self.cx + int(w * .25), y + 2), fill=(59, 209, 111, 255))

    def kiliclar(self, rx, ry, k=2, kesik=0):
        for i in range(3):
            a = math.radians(i * 120 - 60 + kesik)
            # savurma izi: yay boyunca kalınlaşan piksel şerit
            for t in range(1, 22):
                at = a - t * .045
                x, y = self.cx + math.cos(at) * rx, self.cy + math.sin(at) * ry
                renk = (236, 228, 205, 255) if t < 7 else (150, 196, 200, 220) if t < 14 else (90, 140, 150, 160)
                if t % (1 if t < 14 else 2) == 0: self.dr.point((int(x), int(y)), fill=renk)
                if t < 9: self.dr.point((int(x), int(y) + 1), fill=renk)
            kl = buyut(KILIC, k).rotate(-math.degrees(a) - 45, expand=True, resample=Image.NEAREST)
            self.koy(kl, self.cx + math.cos(a) * rx, self.cy + math.sin(a) * ry)

    def ganimet(self, noktalar):
        for x, y, tur in noktalar:
            if tur == 'xp':
                self.dr.polygon([(x, y - 3), (x + 2, y), (x, y + 3), (x - 2, y)], fill=(116, 198, 157, 255)); self.dr.point((x, y - 1), fill=(216, 243, 220, 255))
            else:
                self.dr.rectangle((x - 2, y - 2, x + 2, y + 2), fill=(232, 182, 60, 255)); self.dr.rectangle((x - 1, y - 2, x - 1, y + 1), fill=(255, 238, 180, 255))

    def rakam(self, x, y, s, renk=(255, 233, 168)):
        f = ImageFont.truetype(FONT, 8); d = ImageDraw.Draw(self.img); d.fontmode = '1'
        for ox, oy in [(-1, 0), (1, 0), (0, -1), (0, 1), (1, 1)]: d.text((x + ox, y + oy), s, font=f, fill=(12, 10, 20, 255))
        d.text((x, y), s, font=f, fill=(*renk, 255))

    def kabarcik_kar(self, tohum, adet_kar=70, kabarcik=((20, 60), (236, 90))):
        r = random.Random(tohum)
        for _ in range(adet_kar):                                                    # su içinde süzülen parçacıklar
            x, y = r.randrange(self.W), r.randrange(self.H)
            self.dr.point((x, y), fill=(160, 196, 204, r.choice((90, 130, 170))))
        for bx, by in kabarcik:                                                      # yükselen kabarcıklar
            for j, s in enumerate((3, 2, 2, 1)):
                x, y = bx + r.randint(-2, 2), by - j * 11
                if s == 1: self.dr.point((x, y), fill=(160, 205, 212, 200))
                else: self.dr.ellipse((x - s, y - s, x + s, y + s), outline=(160, 205, 212, 210))

def baslik(img, metin, y, boyut, renkler, aralik=0, kontur=(9, 16, 24)):
    """İşlenmiş piksel başlık: üstte parlak satır, iki ton gövde, altta koyu kenar; 2 px kontur + 3 px gölge"""
    f = ImageFont.truetype(FONT, boyut)
    m = Image.new('L', img.size); d = ImageDraw.Draw(m); d.fontmode = '1'
    gen = sum(f.getlength(c) for c in metin) + aralik * (len(metin) - 1); x = round((img.width - gen) / 2)
    for c in metin: d.text((x, y), c, font=f, fill=255); x += round(f.getlength(c)) + aralik
    M = np.array(m) > 0
    kont = np.zeros_like(M)
    for dx in range(-2, 3):
        for dy in range(-2, 3):
            if abs(dx) + abs(dy) <= 3: kont |= np.roll(np.roll(M, dy, 0), dx, 1)
    golge = np.roll(kont, 3, 0)
    a = np.array(img)
    a[golge & ~kont] = (*(np.array(kontur) // 2), 255)
    a[kont] = (*kontur, 255)
    ys = np.where(M.any(1))[0]; y0, y1 = ys[0], ys[-1]
    parlak, ust, alt, kenar = renkler
    for yy in range(y0, y1 + 1):
        t = (yy - y0) / max(1, y1 - y0)
        r = parlak if yy == y0 or (yy == y0 + 1 and boyut >= 24) else kenar if t > .9 else ust if t < .5 else alt
        satir = M[yy]; a[yy, satir] = (*r, 255)
    # sol üst köşelerde tek piksel parıltı
    img.paste(Image.fromarray(a))
    xs = np.where(M.any(0))[0]
    return xs[0], xs[-1], y0, y1

def sicak_hale(img, x0, x1, y0, y1, guc=.5, renk=(201, 150, 70)):
    a = np.array(img).astype(float); H, W = a.shape[:2]
    yy, xx = np.mgrid[0:H, 0:W]
    cx, cy, rx, ry = (x0 + x1) / 2, (y0 + y1) / 2, (x1 - x0) / 2 + 10, (y1 - y0) / 2 + 9
    d = np.hypot((xx - cx) / rx, (yy - cy) / ry)
    m = (BAYER[yy % 4, xx % 4] < np.clip(1 - d, 0, 1) * guc) & (a[..., 0] + a[..., 1] + a[..., 2] < 120)
    a[m, :3] = a[m, :3] * .5 + np.array(renk) * .5
    img.paste(Image.fromarray(a.astype(np.uint8)))

# ================================================================ İKON 256 → 1024
s = Sahne(256, 256, (128, 150), isikR=118)
s.kabarcik_kar(2, kabarcik=((22, 120), (238, 100)))
s.boss(128, 44, 4)
for tur, x, y in [('hayalet', 34, 96), ('yarasa', 218, 76), ('dev', 222, 140), ('balcik', 30, 168), ('yarasa', 48, 230), ('hayalet', 210, 226), ('balcik', 128, 244), ('dev', 76, 70)]:
    s.dusman(tur, x, y)
s.dusman('balcik', 190, 160, beyaz=True)   # kılıç isabeti
s.dusman('yarasa', 72, 118)
s.ganimet([(96, 122, 'xp'), (162, 118, 'xp'), (104, 192, 'coin'), (150, 196, 'xp'), (176, 186, 'coin'), (84, 160, 'xp')])
s.kiliclar(44, 36, 2)
s.kahraman(4)
s.rakam(186, 138, '31'); s.rakam(56, 142, '12')
ikon = s.img
buyut(ikon, 4).save(OUT + 'deepglow-ikon-1024.png')
ikon.resize((64, 64), Image.LANCZOS).save(OUT + 'deepglow-ikon-64.png')

# ================================================================ LOGO 400×340 → 1600×1360
s = Sahne(400, 340, (200, 150), isikR=128)
s.kabarcik_kar(5, adet_kar=110, kabarcik=((40, 140), (362, 120), (300, 60)))
s.boss(200, 46, 4)
for tur, x, y in [('hayalet', 92, 92), ('yarasa', 310, 84), ('dev', 330, 150), ('balcik', 70, 158), ('yarasa', 128, 66), ('dev', 40, 112), ('hayalet', 362, 196), ('balcik', 24, 196)]:
    s.dusman(tur, x, y)
s.dusman('balcik', 258, 162, beyaz=True)
s.dusman('yarasa', 140, 114); s.dusman('dev', 150, 198, flip=False)
s.ganimet([(170, 124, 'xp'), (236, 120, 'xp'), (176, 190, 'coin'), (224, 194, 'xp'), (150, 160, 'xp')])
s.kiliclar(44, 34, 2)
s.kahraman(3)
s.rakam(254, 136, '31'); s.rakam(118, 146, '12')
lg = s.img
a = np.array(lg); H = a.shape[0]                                                    # başlık için alttan karanlık (dither)
for y in range(206, H):
    t = (y - 206) / 34
    for x in range(400):
        if BAYER[y % 4, x % 4] < t: a[y, x] = (*KARA, 255)
lg = Image.fromarray(a).copy()
x0, x1, y0, y1 = baslik(lg, 'DEEP GLOW', 238, 32, ((255, 250, 232), (241, 229, 198), (210, 178, 114), (150, 112, 62)), aralik=2)
gx0 = x0 + (x1 - x0) * .55
sicak_hale(lg, gx0, x1, y0, y1, guc=.32, renk=(120, 92, 46))
baslik(lg, 'DEEP GLOW', 238, 32, ((255, 250, 232), (241, 229, 198), (210, 178, 114), (150, 112, 62)), aralik=2)
sx0, sx1, sy0, sy1 = baslik(lg, 'SURVIVOR', 290, 16, ((240, 160, 132), (217, 96, 76), (178, 70, 52), (120, 44, 34)), aralik=6)
kl = KILIC.rotate(-90, expand=True)                                                 # SURVIVOR'un iki yanında yatay kılıç
lg.alpha_composite(kl, (int(sx0 - 26), int((sy0 + sy1) / 2 - 8)))
lg.alpha_composite(kl.transpose(Image.FLIP_LEFT_RIGHT), (int(sx1 + 10), int((sy0 + sy1) / 2 - 8)))
buyut(lg, 4).save(OUT + 'deepglow-logo-1600.png')
import shutil; shutil.copy(os.path.join(S, 'OFL-pressstart.txt'), OUT + 'FONT-LISANS-PressStart2P-OFL.txt')

# ================================================================ DIŞA AKTARMA
def kaydet(im, yol):
    yol = os.path.join(KOK, yol); os.makedirs(os.path.dirname(yol), exist_ok=True); im.save(yol); return yol
def kare_olcek(im, boyut):  # piksel art: tam sayı katına NEAREST, sonra hedefe LANCZOS (küçük boyutlar için)
    k = max(1, boyut // im.width)
    b = buyut(im, k)
    return b if b.width == boyut else b.resize((boyut, boyut), Image.LANCZOS)
def yuvarlak(im):
    m = Image.new('L', im.size, 0); ImageDraw.Draw(m).ellipse((0, 0, im.width - 1, im.height - 1), fill=255)
    o = im.copy(); o.putalpha(m); return o

# --- iOS app ikonu (tek 1024, şeffaflık yok)
kaydet(buyut(ikon, 4).convert('RGB'), 'ios/App/App/Assets.xcassets/AppIcon.appiconset/AppIcon-512@2x.png')

# --- Android: klasik + yuvarlak + adaptive (ön plan 108dp; önemli kısım ortadaki 72dp'de kalsın diye ayrı kadraj)
s = Sahne(256, 256, (128, 140), isikR=104)
s.kabarcik_kar(9, adet_kar=50, kabarcik=((60, 150), (196, 130)))
s.boss(128, 72, 3)
for tur, x, y in [('hayalet', 60, 110), ('yarasa', 196, 104), ('balcik', 58, 182), ('dev', 200, 180), ('hayalet', 128, 214)]:
    s.dusman(tur, x, y)
s.dusman('balcik', 176, 150, beyaz=True)
s.ganimet([(104, 116, 'xp'), (152, 112, 'xp'), (110, 178, 'coin'), (146, 182, 'xp')])
s.kiliclar(38, 30, 2)
s.kahraman(3)
on_plan = s.img
for klasor, px, fg in [('mdpi', 48, 108), ('hdpi', 72, 162), ('xhdpi', 96, 216), ('xxhdpi', 144, 324), ('xxxhdpi', 192, 432)]:
    kare = kare_olcek(ikon, px)
    kaydet(kare, f'android/app/src/main/res/mipmap-{klasor}/ic_launcher.png')
    kaydet(yuvarlak(kare), f'android/app/src/main/res/mipmap-{klasor}/ic_launcher_round.png')
    kaydet(kare_olcek(on_plan, fg), f'android/app/src/main/res/mipmap-{klasor}/ic_launcher_foreground.png')

# --- menü logosu: logo karesinin karanlık dış kısmı şeffaf (menü zemini görünsün)
a = np.array(lg).copy()
kara_m = (a[..., 0] == KARA[0]) & (a[..., 1] == KARA[1]) & (a[..., 2] == KARA[2])
a[kara_m, 3] = 0
menu = Image.fromarray(a).copy()
menu = menu.crop(menu.getbbox())
kaydet(buyut(menu, 3), 'templates/survivor-lite/marka/logo-menu.png')  # 3× önceden büyütülmüş: oyunda yumuşak küçültülür, pikseller eşit kalır

# --- splash: koyu zemin + logo ortada (iOS 2732², Android dikey/yatay)
def splash(W, H):
    zemin = Image.new('RGBA', (W, H), (*KARA, 255))
    k = max(1, int(min(W * .78 / lg.width, H * .62 / lg.height)))
    b = buyut(lg, k)
    zemin.alpha_composite(b, ((W - b.width) // 2, (H - b.height) // 2))
    return zemin.convert('RGB')
for ad in ('splash-2732x2732.png', 'splash-2732x2732-1.png', 'splash-2732x2732-2.png'):
    kaydet(splash(2732, 2732), f'ios/App/App/Assets.xcassets/Splash.imageset/{ad}')
for yon, boyutlar in [('port', {'mdpi': (320, 480), 'hdpi': (480, 800), 'xhdpi': (720, 1280), 'xxhdpi': (960, 1600), 'xxxhdpi': (1280, 1920)}),
                      ('land', {'mdpi': (480, 320), 'hdpi': (800, 480), 'xhdpi': (1280, 720), 'xxhdpi': (1600, 960), 'xxxhdpi': (1920, 1280)})]:
    for d, (W, H) in boyutlar.items(): kaydet(splash(W, H), f'android/app/src/main/res/drawable-{yon}-{d}/splash.png')
kaydet(splash(480, 320), 'android/app/src/main/res/drawable/splash.png')

# --- web: favicon + apple-touch-icon
kaydet(kare_olcek(ikon, 32), 'templates/survivor-lite/marka/favicon-32.png')
kaydet(kare_olcek(ikon, 180).convert('RGB'), 'templates/survivor-lite/marka/apple-touch-icon.png')

# --- mağaza: Play yüksek çözünürlüklü ikon (512) + tanıtım görseli (1024×500) + App Store ikonu (1024)
kaydet(kare_olcek(ikon, 512).convert('RGB'), 'assets/store/play-icon-512.png')
kaydet(buyut(ikon, 4).convert('RGB'), 'assets/store/appstore-icon-1024.png')
s = Sahne(256, 125, (78, 66), isikR=70)
s.kabarcik_kar(13, adet_kar=40, kabarcik=((12, 70), (244, 60)))
s.boss(78, 14, 2)
for tur, x, y in [('hayalet', 22, 44), ('yarasa', 136, 40), ('balcik', 24, 100), ('dev', 132, 102), ('yarasa', 40, 18)]:
    s.dusman(tur, x, y, k=1)
s.dusman('balcik', 108, 74, k=1, beyaz=True)
s.kiliclar(24, 19, 1)
s.kahraman(2)
gorsel = s.img
a = np.array(gorsel).copy()                                                         # sağ yarı: başlık için karanlık (dither)
for x in range(118, 256):
    t = (x - 118) / 30
    for y in range(125):
        if BAYER[y % 4, x % 4] < t: a[y, x] = (*KARA, 255)
gorsel = Image.fromarray(a).copy()
def baslik_x(img, metin, cx, y, boyut, renkler, aralik):
    tmp = Image.new('RGBA', (img.width * 2, img.height), (0, 0, 0, 0))
    bb = baslik(tmp, metin, y, boyut, renkler, aralik=aralik)
    parca = tmp.crop((bb[0] - 3, 0, bb[1] + 4, img.height))
    img.alpha_composite(parca, (int(cx - parca.width / 2), 0))
BASLIK_RENK = ((255, 250, 232), (241, 229, 198), (210, 178, 114), (150, 112, 62))
baslik_x(gorsel, 'DEEP', 192, 22, 24, BASLIK_RENK, 2)
baslik_x(gorsel, 'GLOW', 192, 54, 24, BASLIK_RENK, 2)
baslik_x(gorsel, 'SURVIVOR', 192, 92, 8, ((240, 160, 132), (217, 96, 76), (178, 70, 52), (120, 44, 34)), 3)
kaydet(buyut(gorsel, 4).convert('RGB'), 'assets/store/play-feature-1024x500.png')
print('ok: ikon, android, splash, menü logosu, favicon, mağaza görselleri')

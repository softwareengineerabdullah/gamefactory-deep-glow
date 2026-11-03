# Deep Glow: Survivor — App Store ürün sayfası başlık görseli (Header Asset, 3840×1646).
# kapak.py'nin sahne araçlarını kullanır (yalnızca tanımlar; kapak.py'nin çıktıları yeniden üretilmez).
# Çalıştır: python3 tools/marka/header.py → assets/store/appstore-header-3840x1646.png
# Alt kısımda App Store ikon/ad kaplaması olur → önemli öğeler üst ve orta bantta.
import os
S = os.path.dirname(os.path.abspath(__file__))
kod = open(os.path.join(S, 'kapak.py'), encoding='utf-8').read()
exec(kod[:kod.index('# ================================================================ İKON')])

W, H, K = 480, 206, 8                                   # 480×206 ×8 = 3840×1648 → 1646'ya kırp
s = Sahne(W, H, (240, 92), isikR=120)
s.kabarcik_kar(21, adet_kar=110, kabarcik=((40, 150), (96, 70), (384, 120), (448, 60)))
s.boss(240, 22, 3)
for tur, x, y, k in [('hayalet', 150, 60, 2), ('yarasa', 330, 54, 2), ('balcik', 170, 132, 2), ('dev', 318, 130, 2),
                     ('yarasa', 190, 26, 1), ('hayalet', 300, 22, 1), ('balcik', 96, 104, 2), ('yarasa', 70, 40, 2),
                     ('dev', 392, 88, 2), ('hayalet', 430, 150, 2), ('balcik', 40, 170, 1), ('yarasa', 452, 30, 1),
                     ('hayalet', 22, 96, 1), ('balcik', 130, 186, 1), ('dev', 352, 186, 1)]:
    s.dusman(tur, x, y, k=k)
s.dusman('balcik', 268, 116, k=2, beyaz=True)
s.dusman('yarasa', 208, 78, k=2, beyaz=True)
s.ganimet([(222, 120, 'xp'), (256, 132, 'xp'), (282, 98, 'altin'), (200, 104, 'xp'), (262, 64, 'altin'), (300, 112, 'xp')])
s.kiliclar(44, 36, 2, kesik=18)
s.kahraman(3)
s.rakam(258, 104, '31'); s.rakam(196, 64, '12')
gorsel = buyut(s.img, K).crop((0, 0, 3840, 1646)).convert('RGB')
yol = os.path.join(KOK, 'assets/store/appstore-header-3840x1646.png')
gorsel.save(yol)
print('ok:', yol, gorsel.size)

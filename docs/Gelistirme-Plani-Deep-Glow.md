# Deep Glow: Survivor — Geliştirme Planı ve Durum

> Bu dosya "devam" işleri için kaynaktır. Abdullah "bu .md'yi oku" dediğinde: önce **Durum** ve **Sıradaki işler** bölümlerini oku, bitenleri tekrar yapma, yeni işi buradan seç, iş bitince bu dosyayı güncelle.
> Genel stüdyo sistemi: `docs/OyunStudioSistemi.md` (tetik kelime: oyunstudiosistemi).
> Son güncelleme: 2026-10-30

## Durum (bitenler, TestFlight build 3 içinde)
- [x] A1 Bildirim çakışması: `core/meta/MetaUI.js` → `bildirim()` tek aktif bildirim tutar. Simülatörde doğrulandı.
- [x] A2 iOS reklam: sebep = AdMob'da uygulama mağazaya bağlı değil ("İnceleme gerekli, sınırlı reklam sunumu"). Beta derlemesi test reklamıyla (`test: import.meta.env.VITE_ADS_LIVE !== '1'`, `core/AdManager.js` test modunda Google test birimleri). SKAdNetwork 50 kimlik, hata kodu analytics'e, üstel geri çekilme. **Mağazada yayınlanınca:** AdMob'a mağaza ekle, `VITE_ADS_LIVE=1 npm run cap:ios` ile derle.
- [x] A3 Zorluk: `senaryo.js` run 3-6 yumuşatıldı, `yumusakCarpan` (run 7→12 arası %80→%100).
- [x] B1 Sonsuz harita: `DUNYA = 1_000_000`, `drops/HaritaDekor.js` (hücre bazlı dekor).
- [x] B2 Boss arenası: `SurvivorScene.js` `#arenaKur/#arenaIsle`, halka boss canıyla daralır, kenar hafif hasar.
- [x] B3 Drop/sandık: `drops/DropYoneticisi.js` + sahnede `dropOdulVer`. 5 tür (coin, can, mıknatıs, bomba, xp), boss ölünce altın sandık.
- [x] Danışıklı çalışma: `scripts/danis.mjs` (Gemini hazır: `gemini-3.8-flash`, görsel `gemini-3.1-flash-image`; DeepSeek vb. anahtar bekliyor). Google projesi "DeepGlow", **aylık harcama sınırı 500 TL** (AI Studio > Spend). Kural `CLAUDE.md` içinde.
- [x] Testler: `tests/e2e/yeni-ozellikler.e2e.mjs` (14/14), `tests/e2e/survivor.e2e.mjs` (T13 "Sezon bitiyor!" aralıklı hata verir, tek başına geçer).
- [x] Reels (yayınlanmadı): `~/Desktop/DeepGlow-Icerik/YENI-OZELLIK-REELS/` sandik, arena, harita + `ACIKLAMALAR.md`.

## Sıradaki işler
1. [x] B4a Bölüm olayları: akıntı, meteor yağmuru, karanlık (bölge 2'den itibaren, run 7+). `drops/OlayYoneticisi.js`. Testli (build 4'e girecek, henüz yüklenmedi).
2. [x] B4b Riskli "Riskli Anlaşma" kartı (60 sn: %40 daha çok düşman, %60 XP/coin). `icerik.js` KARTLAR.bahis, locales tr/en. Testli, build 4'e girecek.
3. [x] B4c Günlük "Derin Dalış" modu: ana menüde buton (6. run'dan sonra), bölge güne göre döner, 40 boss'luk sonsuz dizi (ilk 2 dk, sonra her 2,5 dk; boss canı +%30/boss), skor = süre*10 + öldürme*5 + boss*500 + seviye*20, günün/tüm zamanların en iyisi (localStorage `dg-derin`), 'Skoru Paylaş' (canvas kartı → Web Share). Ödül coin x0.6, gem yok, harita ilerlemesine dokunmaz. Testli.
4. [ ] Her yeni özellik için kısa reels (12-15 sn, ilk saniyede aksiyon, "çok yakında" dili, tarih yok).
5. [ ] Reels'leri Buffer'a ekle: **haftaya pazar** (Buffer kuyruğu kanal başına 10 ile sınırlı).
6. [x] Build 4 TestFlight'a yüklendi (olaylar, riskli anlaşma, Derin Dalış, test reklamı). Sonraki build numarası: 5. Dahili grup "Yöneticiler" yeterli.
7. [ ] iOS deployment target 14 → 15 (Nisan 2027'den önce).
8. [ ] Kendi telefonunda boss + sandık + arena elle denemesi (simülatörde yalnızca ilk iki tur ve drop oynandı).

## Kurallar (bu proje için)
- Çıkış tarihi belli değil: içeriklerde tarih ve "indir" yok, "çok yakında".
- Sosyal hesaplarda paylaşımı yalnızca Abdullah isteyince yap.
- Yükleme: `xcodebuild archive` + `-exportArchive` (upload). App Store Connect girişi Abdullah'ta, şifre girme.
- Web testi: `VITE_TEMPLATE=survivor-lite npx vite` (5180), `node tests/e2e/survivor.e2e.mjs [N]`.
- iOS derleme: `VITE_TEMPLATE=survivor-lite npx vite build && npx cap sync ios`, sonra xcodebuild (şema App, workspace App.xcworkspace).

## Fikirler (henüz plan dışı)
- Run içi "kutsal ışık" nadir drop, aynı anda iki boss, bölüm temalı drop türleri.
- Reddit/Discord topluluk paylaşımı için dürüst "geri bildirim ister" gönderisi.

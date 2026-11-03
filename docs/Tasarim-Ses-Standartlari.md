# Tasarım, Ses ve Özgünlük Standartları (Tolak Studio)

> Bu belge `docs/OyunStudioSistemi.md` ile birlikte okunur. Amaç: her oyunda tasarım/ses/logo kalitesini **yeniden araştırmadan** (token harcamadan) yüksek tutmak. Burada yazanlar öğrenilmiş bilgidir: önce uygula, ancak belgede olmayan bir şey çıkarsa araştır ve **buraya ekle**.
> Son güncelleme: 2026-10-30

## 0. İlke ve dürüst çerçeve
- Abdullah'ın isteği: oyunlar özgün, taklit/telif sorunu olmayan, "yapay zekâ yapmış" dedirtmeyen, özenli logo/ses/tasarımla çıkacak.
- **Dürüst not:** "kimse asla anlamaz" garantisi veremem. Hedef, yapay zekâ çıktısının tipik ipuçlarını (aşağıda §2) ortadan kaldıran, insan kararıyla yönlendirilmiş, **kodla/vektörle/3B'den üretilmiş tutarlı** bir görsel kimlik kurmaktır. Bu hem daha iyi görünür hem de hukuken daha güvenlidir.
- **Hukuki gerçekler (2026 araştırması):** ABD Telif Ofisi'ne göre tamamen yapay zekâyla üretilmiş çıktı telif korumasına girmez; yalnızca insan katkısı korunur. Apple App Store'da yapay zekâ kullanım beyanı zorunluluğu yok (resmi kural metnini yayın öncesi bir kez daha kontrol et). Google Play: yalnızca uygulamanın kendisi üretken yapay zekâ içeriği sunuyorsa kısıtlı içerik ve bildirme düzeni şart; mağaza metni gerçek işlevi yansıtmalı. Steam'e çıkılırsa ayrıca beyan kuralı var. AB yapay zekâ yasası etiketleme getiriyor. **Sonuç:** nihai sanat varlıkları bize ait, insan-yazarlı (kod, vektör, 3B, elle ayarlı) olmalı; ham yapay zekâ görseli son üründe kullanılmaz. Kaynaklar: promise.legal 2026 "AI Game Assets" yazısı, revera.legal Google Play AI gereksinimleri.
- Yapay zekâ (Gemini görsel dahil) yalnızca **fikir/mood board/referans ve dahili araç** için; çıktı doğrudan teslim edilmez. Üretim hattı §3.

## 1. Özgünlük kapısı (konsept onayından ÖNCE)
1. Mekanik farkı: en yakın 3 rakip oyunu (App Store/Play'de) bul; ondan farkımız en az 3 maddeyle yazılı olsun. Birebir klon yok.
2. Ad: App Store + Play + Google'da çakışma ara; ticari marka sorgusu (TÜRKPATENT, EUIPO TMview, USPTO). Başkasının markasına benzeyen ad yok.
3. Karakter/isim/slogan/ses/müzik: tanınmış hiçbir esere benzemeyecek. "X gibi" referansı yalnızca his için, kopya için değil.
4. Kullanılan her dış varlık için `docs/lisans-defteri.md` satırı: kaynak, lisans, URL, tarih. **Sadece CC0** (Kenney, Quaternius, OpenGameArt CC0, Poly Haven) ve **OFL fontlar** (Google Fonts). CC-BY (ör. Kevin MacLeod müziği) atıf gerektirir: kullanma ya da atıf ekranı koy. Lisansı belirsiz varlık yok.
5. Yapım günlüğü: önemli tasarım kararlarını `docs/<oyun>/yapim-gunlugu.md` içine kısa yaz (insan yönlendirmesi kanıtı).

## 2. "Yapay zekâ gibi görünen" işaretler ve çözümleri
| İşaret | Çözüm |
|---|---|
| Piksel ızgarası tutarsız, karışık boyutlu pikseller | Tek ızgara (ör. 32x32 sprite, 4x ölçek), `Image.NEAREST`, yarım piksel yok |
| Palet kayması, çok fazla ton, yumuşak karışık degradeler | Oyun başına **16-32 renkli sabit palet**; tüm sprite'lar bu palete kuantize edilir |
| Aşırı parlak/yağlı, her şeyde aynı "glow" | Tek ışık yönü, 3 kademeli gölge (toon), glow yalnızca vurgu nesnelerinde |
| Anlamsız detay yığını, simetrik "çamur" | Az ve okunur şekil: siluet 40 px'te okunmalı |
| Bozuk yazı/harf | Yazı **asla** görselle üretilmez; font + kod/Inkscape ile yazılır |
| Her varlığın stili farklı | **Sanat Anayasası** (§3.1): tek şekil dili, tek çizgi kalınlığı, tek palet |
| Hareketsiz/ruhsuz | Juice (§5): tween, squash, parçacık, ekran sarsıntısı, ses eşleşmesi |

## 3. Üretim hattı (oyun başına)
### 3.1 Sanat Anayasası (1 sayfa, kodlamadan önce)
Dosya: `docs/<oyun>/sanat-anayasasi.md`. İçerik: 3 görsel direk (ör. "sıcak neon, yumuşak köşe, kalın koyu kenar"), **palet (hex listesi)**, şekil dili (yuvarlak/keskin), çizgi kuralı (örn. 3 px koyu kenar), ışık (sol-üst), font çifti (OFL), ikon/UI kit kuralları, ses rengi (tema + tohum, §4), referans his (yalnızca his).
### 3.2 Sprite/karakter/eşya
- **Yöntem A, 3B → sprite (en yüksek kalite):** `scripts/blender-sprite.py` (Blender CLI, toon gölge + kenar çizgisi, şeffaf PNG, ortografik kamera). Çok açılı sprite sheet için kamerayı döndür. Test edildi (Blender 5.x; EEVEE). Komut: `/Applications/Blender.app/Contents/MacOS/Blender -b -P scripts/blender-sprite.py -- cikti.png 512 "#ff4d6d"` (`--model x.glb` ile kendi modelin).
- **Yöntem B, kodla piksel sanat:** Python/Pillow ile şekil + palet kuantize + kenar çizgisi (mevcut `templates/survivor-lite/dokular.js` canvas çizimleri örnek).
- **Yöntem C, vektör:** Inkscape (kurulu ise) / SVG elle → ImageMagick (`magick -background none x.svg -resize 512 x.png`) ile rasterize.
- **Unity:** yalnızca gerçek 3B oyun ya da Unity'de render gereken durumlarda (Unity Hub + 6000.4.0f1 kurulu). Hafif hat HTML/JS+Capacitor kalır.
- Her varlık sonrası: palet kuantize, 40 px siluet okunurluk testi, koyu/açık zemin testi.
### 3.3 Logo ve ikon
- İkon: tek odak şekil, 2-3 renk, yazı YOK, yüksek karşıtlık, 1024x1024 kenarsız kare (Apple köşeyi kendisi keser), 40 px'te okunur, rakiplerden farklı renk/şekil (mağazada yan yana bak).
- Logo: vektör (Inkscape/SVG) elle kurulur; yazı için OFL font + gerekirse özelleştirilmiş harf (potrace ile bitmap→vektör kullanılabilir). Marka kiti: ana logo, ikon, tek renkli sürüm, boşluk kuralı.
- Mağaza görselleri: ekran görüntüsü + başlık (font+kod), tutarlı çerçeve; ilk 2 görsel oyunun kancasını gösterir.
### 3.4 Kontrol kapısı (yayın öncesi)
Palet uyumu ✓ · çizgi kuralı ✓ · font OFL ✓ · lisans defteri ✓ · ad/ticari marka ✓ · ses imzası ✓ · 40 px ikon testi ✓ · Abdullah onayı ✓.

## 4. Ses (kendi imzamız)
- Araç: `python3 scripts/ses-uret.py <hedef> --tema parlak|derin|retro --tohum N` (numpy/scipy sentez; coin, vuruş, seviye atla, patlama, boss geliş, UI tık, pickup, hasar, swoosh, zafer, yenilgi; WAV+OGG). **Her oyun farklı tema+tohum** → farklı ses kimliği, telif yok. Test edildi (11 ses, -1,4 dB tepe).
- Kurallar: UI sesleri <300 ms, tepe -1 dB, tekrar eden sese ±%5 perde farkı (oyunda `rate` rastgelele), aynı anda çok ses → öncelik/ducking, patlama/boss için alt frekans katmanı, ödül sesleri yükselen perde, kayıp sesleri alçalan. Müzik: pentatonik tabanlı üretken döngü ya da CC0; müzik efektten ~12 dB kısık. Haptik: kritik anlarda (boss, ödül) kısa titreşim, kapatma ayarı.
- Düzenleme: Audacity (kurulu ise) + `pedalboard`/`sox` ile son rötuş.
- Portlight (Unity): `portlight/Tools/Ses/portlight_ses.py` kendi sentez hattı: marimba/Rhodes/pad/zil/Karplus-Strong tel, oda yankısı, kesintisiz döngü; 14 efekt + 3 ortam + 6 şehir müziği (pentatonik üretken döngü, şehir başına perde/tempo/çalgı). Oyunda `SesServisi` (perde ±%5, aralık sınırı, 2 sn müzik geçişi, ses ayarı 3 durum).
- Mevcut Deep Glow sesleri Kenney (CC0) tabanlı: yayına yakın yeni sürümde kendi sentezimizle değiştirme planı.

## 5. Juice kontrol listesi (her oyunda)
Vuruş durması (hit stop 40-80 ms) · ekran sarsıntısı (azaltma ayarlı) · squash/stretch · parçacık patlaması · sayı pop-up · kolay eğriler (ease-out) · iz efekti · ödül anında yavaşlatma · ses+görsel aynı karede · ilk 5 sn "wow" anı.

## 6. Araçlar (kurulu / durum)
- Kurulu (30 Ekim 2026): Inkscape, Audacity 4, Krita, Blender (CLI sprite hattı test edildi), Unity Hub + 6000.4.0f1 (lisans aktif değil, iOS/Android modülü yok: docs/Unity-El-Kitabi.md), Xcode, Android Studio, CapCut, ffmpeg, ImageMagick (`magick`), sox, potrace, Pillow/numpy/scipy, soundfile, pedalboard.
- `cairosvg` bu makinede çalışmıyor, kullanma (ImageMagick/Inkscape kullan).
- Chrome eklentisi: yeni teknik gerekirse araştır, sonuçları bu belgeye yaz (tekrar araştırma).

## 7. Referanslar (okundu, tekrar okuma)
- GDQuest "juicing" sözlüğü: animasyon, parçacık, shader, ekran sarsıntısı, ses → his.
- Wayline: görsel direkler + mood board, az ama etkili juice, tekrar kullanılabilir efekt bileşenleri.
- Rocketbrush: piksel ızgarasını yaratıcı kısıt olarak kullan; detay ile sadelik dengesi.

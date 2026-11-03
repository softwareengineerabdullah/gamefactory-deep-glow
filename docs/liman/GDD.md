# LİMAN — Oyun Tasarım Belgesi (GDD) v1.0

> Ad: **Portlight** (mağaza başlığı: *Portlight: Harbor Tycoon*). Tolak Studio Oyun #2. Unity projesi `~/Desktop/Oyunlar/unity/portlight`.
> Motor: Unity 6.4 + URP (mobil), modeller Blender. Görsel stil: **premium minimal** (`docs/Unity-El-Kitabi.md` §2.5).
> Hazırlayan: Claude, 30 Ekim 2026. İkinci görüş: Gemini (`assets/danis/gunluk.md`). Durum: **onaylandı (30 Ekim 2026), M0 başladı.**
> Konsept görseli: `docs/konseptler/unity-2026-10-30/konsept_Liman.png`.

---

## 1. Tek cümle
Sakin bir limanı dünyanın en işlek limanına çevir: gemileri yanaştır, vinçlerle konteynerleri indir, istifle, kamyon ve trenle şehre yolla; her limanı tamamlayıp dünyanın sekiz farklı kıyısına yayıl.

**His:** "Zen tycoon". Monument Valley'nin dinginliği ile lojistik makinesinin tatmini. Oyuncu bir şeyin akıp gittiğini izlerken her birkaç saniyede küçük ve anlamlı bir karar verir.

## 2. Hedefler ve başarı ölçütleri
| Ölçüt | Hedef (yumuşak lansman) | Not |
|---|---|---|
| D1 tutma | ≥ %40 | Türün iyi örnekleri %35-45 |
| D7 tutma | ≥ %15 | |
| D30 tutma | ≥ %5 | Sezon + şehir genişlemesiyle |
| Oturum | 4-6 oturum/gün, 5-8 dk | idle türü |
| Ödüllü reklam | 4-7 izleme/DAU | zorla reklam YOK |
| IAP dönüşüm | %1,5-3 | |
| ARPDAU | 0,05-0,10 $ | AdMob + IAP |
| İçerik ömrü | ana kampanya ~9-12 ay (günde 3-4 oturum) | §8 tempo tablosu |
| Teknik | 60 fps orta segment Android, < 150 MB indirme, soğuk açılış < 4 sn | |

## 3. Hedef kitle ve platform
- 25-45 yaş, hem kadın hem erkek; iş yerinde/akşam kısa oturum oynayan, "tatmin edici sistemler" ve sakin görsellerden hoşlanan oyuncu. Çizgi film/çocuksu görünümden uzak durduğu için yetişkin kitleye hitap eder.
- iOS + Android, dikey (portre), tek elle oynanır. Dil: tr + en (sonra es, de, fr, pt-BR, ja).
- Global; ilk test pazarı: Türkiye + bir İngilizce pazar (Filipinler/Kanada gibi düşük maliyetli test ülkesi, karar M3'te).

## 4. Rakipler ve farkımız
| Rakip | Ne yapıyor | Zayıf yanı (yorumlardan) |
|---|---|---|
| Idle Port – Sea game (Gismart) | 4,6★, ~4,8 bin değerlendirme, eski ama bilinen | Çökmeler, yoğun video reklam, eski görsel ([App Store](https://apps.apple.com/us/app/idle-port-tycoon/id1487782609)) |
| Idle Port Tycoon – Shipbuilder (Funcell) | gemi inşası + filo | 3,5★, düşük indirme ([Google Play](https://play.google.com/store/apps/details?id=com.StreetDogs.ShipbuilderTycoonPortEmpire&hl=en)) |
| Genel idle-tycoon (Kolibri tarzı) | yöneticiler, prestij | "Kendini oynuyor", zorla reklam, duvar hissi |

**Farkımız (en az 3, özgünlük kapısı):**
1. **Premium minimal görsel kimlik:** türdeki tüm rakipler kalabalık ve çizgi film; biz sakin, olgun, "sanat eseri" gibi bir liman.
2. **Karar anları:** gemi sırası, soğutmalı/tehlikeli kargo, hava durumu, gümrük. Oyuncu sadece "yükselt"e basmaz.
3. **Sıfır zorla reklam:** yalnızca oyuncunun seçtiği ödüllü reklam. Yorumlarda en çok şikâyet edilen şeyi baştan yok ediyoruz.
4. **Kısa dokunma etkileşimleri** (§6.4) ile izleme ↔ oynama dengesi.
5. **Gerçek dünya kıyılarından esinli 8 özgün liman** (her biri kendi palet ve mimarisiyle; gerçek marka/şehir adı kullanmadan).

## 5. Tasarım direkleri
1. **Sakin ama hiç durmayan akış:** ekranda her an bir şey hareket eder; ama ses, renk ve tempo yorucu değildir.
2. **Her dokunuş anlamlıdır:** amaçsız tıklama yok; her etkileşim kısa, tatmin edici ve haptikli.
3. **Darboğaz yer değiştirir:** gemi, vinç, saha, taşıma ve gümrük arasında sırayla darboğaz çıkar; oyuncu sürekli farklı yere yatırım yapar.
4. **Saygılı monetizasyon:** reklam bir hediye gibi sunulur; satın alma kısayoldur, zorunluluk değil.
5. **Görsel olgunluk:** hiçbir ekran "çocuk oyunu" ya da "yapay zekâ görseli" gibi durmaz.

## 6. Çekirdek oynanış

### 6.1 Liman zinciri (her limanda aynı iskelet)
```
[Açık deniz] → GEMİ geliş kuyruğu → RIHTIM (yanaşma yeri) → VİNÇ (boşaltma) → SAHA (istif, tampon)
            → GÜMRÜK (bazı kargolar) → TAŞIMA (kamyon, sonra tren) → ŞEHİR (satış) → KASA (para birikir)
```
| Birim | Ne yapar | Yükseltme ekseni | Görsel |
|---|---|---|---|
| Rıhtım | Aynı anda yanaşabilen gemi sayısı ve yanaşma süresi | rıhtım sayısı (1→4), römorkör hızı | uzayan beton iskele, römorkörler |
| Gemi sınıfı | Gemi başına konteyner | Feeder 12 → Panamax 40 → Post-Panamax 90 → Mega 200 | gemi boyu ve rengi değişir |
| Vinç | Konteyner/sn boşaltma | seviye (hız), vinç sayısı (rıhtım başına 1→3) | rıhtım vinci, kanca hareketi |
| Saha | Tampon kapasitesi | istif yüksekliği (2→6 kat), saha genişliği | renkli konteyner blokları büyür |
| Gümrük | Denetim süresi | gişe sayısı, X-ray | küçük beyaz bina, kaşe |
| Taşıma | Konteyner/sn çıkış | kamyon sayısı ve hızı → tren hattı (açılış) | kamyon konvoyu, tren |
| Kasa | Para birikir; dokun: topla | kapasite, Liman Müdürü (otomatik toplama) | ofis binası, altın ışık |

**Akış kuralı:** limanın gerçek verimi = en yavaş halka (darboğaz). Saha bir tampondur: vinç hızlı ama taşıma yavaşsa saha dolar, dolunca vinç durur (görsel: kırmızı ışık + konteyner istifi tepeye çıkar). Oyuncu darboğazı tek bakışta görür: o birimin üstünde yumuşak turuncu nabız ve "⚠" ikonu.

### 6.2 An an oynanış (moment-to-moment)
- Gemi ufukta belirir → rıhtıma yanaşır (römorkör izi) → vinç kancası iner, konteyneri kaldırır, sahaya koyar → saha dolar → kamyon gelir, konteyneri alıp yoldan çıkar → şehir silüetinde küçük bir ışık yanar → kasada "+$" süzülür.
- Oyuncu: kasaya dokunur (para toplar), yükseltme kartlarına dokunur, karar anlarında seçim yapar, isterse mini etkileşimleri kullanır.
- Ekran hiç boş değildir: martılar, dalga parıltısı, fener dönüşü, bulut gölgeleri.

### 6.3 Karar anları (pasif izlemeyi kıran katman)
| Olay | Sıklık | Seçim | Sonuç |
|---|---|---|---|
| **VIP gemi** | 4-6 dk'da bir | sıraya al / öne geçir / reklamla anında yanaştır | x3 değer, 3 dk süre |
| **Soğutmalı kargo** (meyve, ilaç) | şehir 2'den itibaren | priz alanına koy, süre bitmeden gönder | zamanında: x2; geç: x0,5 |
| **Tehlikeli kargo** | şehir 3+ | ayrı sahaya koy (yer kaplar) | yüksek değer, hata cezası yok, sadece yer |
| **Fırtına** | günde 1-2 | vinçleri sabitle (dokun) / riske gir | sabitlenirse hız %50 düşer ama hasar yok; risk: kısa duruş |
| **Sis** | şehir 4+ | feneri yak (dokun) | gemi geliş hızı korunur |
| **Gümrük şüphesi** | rastgele konteyner | X-ray ile tara (basılı tut) | kaçak bulunursa prim |
| **Günün Gemisi** | günde 1 | büyük, özel animasyonlu mega gemi | günlük büyük ödül, meraklı geri dönüş |

### 6.4 Mini etkileşimler (hepsi isteğe bağlı, 2-5 sn)
1. **Römorkörle yanaştırma** (sürükle): gemiyi rıhtıma doğru çek; mükemmel hizalama +%20 hız (haptik).
2. **Mükemmel kaldırma** (zamanlamalı dokunuş): vinç kancası tam üstteyken dokun → o gemi %20 hızlı boşalır.
3. **Soğutma** (çift dokun): ısınan soğutmalı konteynerin jeneratörünü çalıştır.
4. **X-ray** (basılı tut): şüpheli konteyneri tara.
5. **Kasa toplama** (dokun ya da sürükle-süpür): para bulutunu kasaya süpür.
Kural: hiçbiri zorunlu değil; otomasyon (yöneticiler) bunları %70 etkinlikte kendisi yapar, oyuncu yaparsa %100.

### 6.5 Çevrimdışı
- Varsayılan 4 saat, araştırmayla 12 saate kadar. Dönüşte **"Sen yokken"** ekranı: gelen gemi sayısı, taşınan konteyner, kazanç; ödüllü reklamla x2.
- Sınır dolsa bile saha görsel olarak dolu kalır; dönüşte büyük bir "boşaltma anı" yaşanır (Gemini önerisi).

## 7. Meta ve ilerleme

### 7.1 Liman şehirleri (8)
Her şehir: kendi paleti, mimarisi, kargo türleri, bir özel mekanik. Gerçek şehir adı kullanılmaz (özgün adlar), sadece esin.
| # | Esin | Palet | Yeni mekanik / kargo |
|---|---|---|---|
| 1 | Ege koyu (başlangıç) | kum, terrakota, petrol | temel zincir |
| 2 | Kuzey fiyordu | buz mavisi, koyu yeşil, kırmızı ahşap | soğutmalı kargo, sis |
| 3 | Tropik ada | turkuaz, mercan, palmiye yeşili | tehlikeli kargo, fırtına |
| 4 | Çöl limanı | altın kum, lacivert gece | tren hattı, gece vardiyası |
| 5 | Sisli liman şehri (Kuzey Avrupa esinli) | gri-mavi, tuğla | gümrük derinleşir, kanal |
| 6 | Pirinç teraslı Doğu kıyısı | yeşim, beyaz, kırmızı lake | çok katlı saha |
| 7 | Kutup araştırma limanı | beyaz, gece mavisi, aurora | buz kırıcı, kısa gün |
| 8 | Gelecek limanı | inci, krom, yumuşak neon | otonom vinç, drone taşıma |

### 7.2 Franchise (prestij)
- Bir şehirde **Liman Seviyesi 30**'a ulaşınca franchise açılır: limanı sat, **Liman Yıldızı (★)** kazan, bir sonraki şehre taşın ya da aynı şehri tekrar oyna.
- ★ kalıcı çarpan: gelir × (1 + 0,08 · ★^0,85) (Rustline simülasyonundaki dengeyle aynı mantık; M1'de yeniden simüle edilir).
- **Prestij sonrası ilk 3 dakika çok hızlı geçer** (başlangıç sermayesi + ★ çarpanı) ki oyuncu kazandığı gücü hissetsin.
- ★ ayrıca **Kalıcı Ağaç**'ta harcanır (§7.4), böylece prestij para birimi asla değersizleşmez.

### 7.3 Kaptanlar (yöneticiler) koleksiyonu
- 32 kaptan/uzman, 4 nadirlik (Ortak, Nadir, Epik, Efsane). Her biri bir birime atanır: vinç operatörü, saha şefi, gümrük memuru, filo kaptanı, liman müdürü.
- Atanan birimi otomatikleştirir (mini etkileşimleri %70 etkinlikle yapar) + pasif bonus (ör. "soğutmalı kargo +%30").
- **Sinerjiler:** belirli ikililer bonus açar (ör. Vinç ustası + Saha şefi = boşaltma ↔ istif arası bekleme yok).
- Kaynak: görev ve başarım ödülü, Günün Gemisi, sezon geçidi, Kaptan Sandığı (oyun içi elmasla; para ile doğrudan rastgele kutu satılmaz, şeffaf olasılıklar).
- Görsel: kart değil, minimal portre + rozet. Kaptan seviyesi kopya kartla artar.

### 7.4 Kalıcı Ağaç (★ ile)
Dallar: Gelir, Hız, Çevrimdışı, Kasa, Gemi şansı (VIP sıklığı), Başlangıç sermayesi, Kaptan şansı. Her dal 10-20 kademe, maliyet artan; tamamı ~9 ayda dolar.

### 7.5 Filo ve keşif seferleri
- Açılan her gemi sınıfı koleksiyona girer (**Kaptan Seyir Defteri**: illüstrasyonlu albüm).
- Şehir 3'ten sonra boştaki gemiler 4/8/12 saatlik **keşif seferine** gönderilir; dönüşte nadir parça, kozmetik ya da kaptan kopyası getirir (geri dönüş sebebi).

### 7.6 Liman Seviyesi ve şehir dönüşümü
- Her yükseltme Liman XP'si verir; Liman Seviyesi arttıkça arka plandaki kasaba görsel olarak büyür (köy → kasaba → şehir silüeti, gece ışıkları). Uzun vadede görsel prestij hissi.

### 7.7 Görevler, başarımlar, sezon
- Günlük 3 görev + bonus, haftalık 3 sözleşme ("bu hafta 5.000 konteyner kahve"), 30+ başarım zinciri.
- **Sezon (28 gün):** ücretsiz + premium şerit, 30 kademe; ödüller: kozmetik gemi boyaları, liman süsleri (fener stilleri, bayraklar), kaptanlar, elmas.
- **Haftalık etkinlik** (dönen 8 etkinlik): Hasat Haftası (meyve x2), Fırtına Haftası, Festival Kargosu, Mega Gemi Haftası...
- **Giriş serisi:** 28 günlük döngü; seri koruma (bir gün kaçırınca reklamla kurtar).

## 8. Ekonomi

### 8.1 Para birimleri
| Birim | Kazanım | Harcama |
|---|---|---|
| **Para ($)** (yumuşak) | konteyner satışı | birim yükseltmeleri, gemi sınıfı, rıhtım |
| **Elmas (💎)** (sert) | görev, başarım, giriş, sezon, IAP | zaman atlama, Kaptan Sandığı, kozmetik |
| **Liman Yıldızı (★)** (prestij) | franchise | Kalıcı Ağaç |
| **Kaptan kopyası** | sandık, sefer, sezon | kaptan seviyesi |

Elmas cömert ama dengeli: ücretsiz oyuncu ayda ~1 Kaptan Sandığı ve tüm sezon ücretsiz şeridi alabilmeli.

### 8.2 Formüller (başlangıç değerleri; M1 simülasyonuyla ayarlanır)
- Birim hızı: `hız(L) = h0 · (1 + 0,2·(L−1)) · 2^⌊L/25⌋` (25, 50, 75, 100'de iki kat sıçrama = kilometre taşı anı)
- Yükseltme maliyeti: `c(L) = c0 · 1,13^(L−1) · (1 + ⌊L/25⌋·1,5)`
- Liman verimi: `verim = min(gemiGeliş·gemiKapasite, Σvinç, taşıma, gümrük)`; saha tampon (doluysa vinç durur).
- Konteyner değeri: `değer = taban[kargo] · şehirÇarpanı[k] · (1 + 0,08·★^0,85) · etkinlik · VIP`
- Şehir çarpanı: ×60 / şehir (sayılar büyür ama tempo sabit kalır); şehir hedef süresi çarpanı: 1 / 2 / 3,5 / 5 / 7 / 9 / 12 / 15.
- Çevrimdışı: `kazanç = verim · değer · min(süre, sınır) · 0,6` (çevrimdışı aktif oyundan %40 düşük: geri dönmeye teşvik).

### 8.3 Tempo hedefi (günde 3-4 oturum, ödüllü reklam ortalama)
| Dönem | Hedef |
|---|---|
| İlk oturum (10 dk) | 3 birim yükseltilmiş, 2. kamyon, ilk VIP, ilk kaptan |
| 1. gün | Gemi sınıfı Panamax, 2. rıhtım |
| 1. hafta | Şehir 1 franchise (ilk ★), şehir 2 açık |
| 1. ay | Şehir 3 |
| 3. ay | Şehir 5 |
| 6. ay | Şehir 7 |
| 9-12. ay | Şehir 8 tamam; sonrası: sezon, kaptan koleksiyonu, Kalıcı Ağaç, yeni şehir güncellemeleri |
Kural: hiçbir noktada "sonraki hedef" 1 oturumdan (~8 dk) fazla uzakta görünmesin; büyük hedef uzaksa ara hedef (mini görev) gösterilir (Gemini: duvar hissini önle).

### 8.4 Sık yapılan hatalara karşı kurallar
1. Gelir ve maliyet aynı üstel hızda büyür (kilometre taşı sıçramaları kontrollü).
2. ★ asla değersizleşmez (Kalıcı Ağaç tükenmez).
3. Darboğaz sırayla yer değiştirir (birimlerin taban hızları ve maliyet eğrileri farklı ayarlanır).
4. Elmas ne çok bol ne çok kıt (aylık ücretsiz kazanç hedefi tabloda).

## 9. Monetizasyon

### 9.1 Ödüllü reklam yerleşimleri (hepsi isteğe bağlı)
| Yer | Ödül | Sınır |
|---|---|---|
| Liman Yatırımcısı (yatla gelir) | 15 dk x2 gelir | günde 6 |
| "Sen yokken" ekranı | çevrimdışı kazanç x2 | her dönüşte 1 |
| VIP gemiyi anında yanaştır | VIP hemen yanaşır | VIP başına 1 |
| Hava raporu | fırtına/sis 20 dk kalkar | günde 3 |
| Seri koruma | kaçan gün kurtarılır | haftada 1 |
| Kaptan Sandığı | günlük 1 ücretsiz sandık | günde 1 |
**Zorla geçiş reklamı YOK.** (Deep Glow'daki AdMob hesabı kullanılır; LevelPlay'e geçiş ayrı karar.)

### 9.2 Satın almalar (fiyatlar TRY taban, mağaza yerel fiyatı gösterir)
| Ürün | İçerik | Fiyat (TRY, taslak) |
|---|---|---|
| Hoş Geldin Paketi (ilk 48 saat) | Epik kaptan + 3 gün x2 gelir + 300 💎 | 79,99 |
| **Liman İzni** (kalıcı) | tüm ödüllü reklam bonuslarını izlemeden al + kalıcı x1,5 gelir + VIP rıhtım | 249,99 |
| Sezon Geçidi (premium şerit) | sezon premium ödülleri | 149,99 |
| Elmas paketleri | 100 / 350 / 850 / 1.900 / 4.500 💎 | 34,99 → 699,99 |
| Şehir Başlangıç Paketi (şehir açılışında, 24 saat) | o şehre özel gemi boyası + kaptan + elmas | 129,99 |
| Destek Paketi | limana estetik martı sürüsü + teşekkür | 19,99 |
Rastgele kutu doğrudan parayla satılmaz; olasılıklar oyunda yazılı (mağaza politikalarıyla uyum).

## 10. İlk 10 dakika (FTUE)
| Zaman | Olay | Öğretilen |
|---|---|---|
| 0:00 | Dalga sesi, sabah ışığı; küçük bir feeder gemi yanaşır. "Kasaya dokun" | dokunma, para |
| 0:40 | Tek vinç ilk konteyneri indirir; tek kamyon götürür | zincir |
| 1:30 | İlk yükseltme: vinç Sv 2 (parmak ipucu) | yükseltme |
| 2:30 | Kamyon yetişemez, saha dolar → "darboğaz" vurgusu → 2. kamyon | darboğaz kavramı |
| 4:00 | **İlk karar:** VIP meyve gemisi (soğutmalı) → öne al | karar anı |
| 5:30 | Mini etkileşim: "mükemmel kaldırma" denemesi | aktif oynama |
| 6:30 | İlk kaptan (Ortak vinç operatörü) → vince ata → otomasyon | yöneticiler |
| 8:00 | Gemi sınıfı hedefi görünür (Panamax) + günlük görevler açılır | hedef |
| 9:30 | Harita bir anlığına açılır: Kuzey fiyordu silüeti (kilitli) | uzun vade |
Kural: ilk 10 dakikada reklam teklifi yok, satın alma teklifi yok (Hoş Geldin Paketi ancak 2. oturumda).

## 11. Canlı içerik (ilk 12 ay takvimi)
| Ay | İçerik |
|---|---|
| 0 (lansman) | Şehir 1-4, 16 kaptan, sezon 1 |
| 1 | Haftalık etkinlik döngüsü, Günün Gemisi çeşitleri |
| 2 | Şehir 5 + 4 kaptan |
| 3 | Keşif seferleri genişleme, sezon 3 temalı (Hasat) |
| 4 | Şehir 6 |
| 5 | Kozmetik liman temaları (gece, kar) |
| 6 | Şehir 7 (Kutup), kış etkinliği |
| 8 | Şehir 8 (Gelecek) |
| 9-12 | Liderlik tabloları (haftalık sözleşme), loncalar/ortak sözleşme (çevrimiçi, Unity Gaming Services), yeni şehir |
Haftalık güncelleme akışı mevcut `CLAUDE.md` "Güncellemeyi Yayınla" kuralına bağlanır (LiveOps planı + video).

## 12. Görsel yön (premium minimal)
- **Kamera:** ortografik, 32°/45°; parmakla kaydırma + iki parmak yakınlaştırma (sınırlı). Dikey kadraj: liman ekranın orta %60'ı, üst ve alt arayüz.
- **Palet (Şehir 1):** kum #E6D8C3, beton #DCD6CD, kırık beyaz #F2EEE7, terrakota #C47A62, gül kurusu #D8A49C, adaçayı #9BB3A0, okra #D6B06C, petrol #3F6B6E, kömür #3B3E4A, deniz #7FA7A6. Her şehir kendi 10 renkli paletini alır.
- **Işık:** tek alçak sıcak güneş, renkli gölge (siyah değil), sis ile derinlik, gün içi döngü (sabah-öğle-gün batımı, 20 dk'lık gerçek zaman). Gece: pencere ve fener ışıkları (bloom, HDR açık).
- **Modeller (Blender):** sade, keskin ama hafif pahlı kenarlar, düz renk, ayrıntı biçimde değil siluette. Konteyner = renk blokları; gemiler uzun yatay formlar; vinçler ince dikey çizgiler (kompozisyonda ritim).
- **Animasyon:** vinç kancası salınımı, römorkör izleri, dalga parıltısı, martı sürüleri, bayrak dalgalanması, konteyner yerleşirken hafif yay (squash), para bulutu süzülmesi.
- **Arayüz:** ince çizgi ikonlar, bol boşluk, yarı saydam buzlu cam paneller, tek vurgu rengi (terrakota). Yazı tipi: OFL (aday: *Manrope* ya da *DM Sans*, rakamlar için *DM Mono*). Sayılar kısaltılmış (1,2 B).
- **Yasaklar:** kalın kenar çizgisi, şeker renkler, çizgi film oranları, yapay zekâ görseli, Kenney.

## 13. Ses ve müzik
- Müzik: sakin, akustik + hafif elektronik (marimba, Rhodes, yumuşak pad), her şehir kendi teması; kodla/elle üretilir ya da lisansı temiz (CC0 değilse kullanılmaz).
- Efektler: dalga, martı, vinç motoru (kısık), konteyner yerleşme "tok" sesi, kasa (yumuşak zil), kilometre taşı (yükselen akor). Hepsi `scripts/ses-uret.py` tabanlı ya da elle kaydedilmiş, tepe −1 dB, UI < 300 ms.
- Haptik: kasa toplama, mükemmel kaldırma, kilometre taşı (iOS Core Haptics / Android titreşim, kapatılabilir).

## 14. Teknik mimari (Unity)
- **Proje:** `~/Desktop/Oyunlar/unity/liman/` (URP mobil şablonu, Pipeline paketi kurulu). Kaynak denetimi: git + LFS (yerel; uzak depo Abdullah kararı).
- **Klasörler:** `Assets/_Liman/{Scripts,Data,Art,Audio,Scenes,UI,Shaders}`. Shader'lar: `Tolak/Minimal`, `Tolak/Gokyuzu` (test projesinden taşınır), deniz için basit dalga shader'ı.
- **Veri odaklı:** ScriptableObject'ler: `BirimTanim` (h0, c0, eğri), `GemiSinifi`, `KargoTuru`, `SehirTanim` (palet, çarpan, mekanik bayrakları), `KaptanTanim`, `EtkinlikTanim`, `GorevHavuzu`, `SezonTanim`. Denge değişikliği kod değil veri.
- **Sistemler (C#):** `EkonomiServisi` (saf C#, Unity'den bağımsız, test edilebilir), `LimanSimulasyonu` (akış/darboğaz; sabit adımlı tick), `GorselSenkron` (simülasyonu sahnedeki nesnelere yansıtır, havuzlama), `OlayYoneticisi` (karar anları), `MetaServisi` (★, kaptan, görev, sezon), `KayitServisi` (JSON + sürüm göçü, yerel; sonra UGS Cloud Save), `ReklamServisi` (AdMob), `MagazaServisi` (Unity IAP), `AnalitikServisi`, `BildirimServisi` (yerel bildirim).
- **Simülasyon ↔ görsel ayrımı:** ekonomi hızları yüksek seviyede görsel animasyondan hızlıdır; her görsel konteyner bir "parti"yi temsil eder (Rustline'da çözülen sorunun aynısı).
- **Performans bütçesi:** < 150 draw call, < 120k üçgen ekranda, tek gerçek zamanlı ışık (güneş) + baked AO, GPU instancing (konteynerler), nesne havuzlama (gemi, konteyner, kamyon), UI Toolkit ya da uGUI (eklentinin `/unity:ui` becerisi seçer).
- **Analitik olayları:** oturum, ftue_adim, yukseltme, darbogaz_degisti, karar_ani (seçim), mini_etkilesim, reklam_teklif/izledi, satin_alma, franchise, sehir_acildi, kaptan_alindi, sezon_kademe.
- **Test:** EditMode birim testleri (ekonomi formülleri, simülasyon, kayıt göçü), PlayMode duman testi (FTUE akışı), denge simülasyonu (Editor aracı: 365 günlük oyuncu profilleri). `unity test` ile CI.
- **Derleme:** iOS (Xcode projesi → TestFlight, takım 8HU65S4CXN, bundle `com.tolakstudio.liman` taslak), Android AAB → Play iç test.

## 15. İçerik ve varlık listesi (lansman: şehir 1-4)
- **Liman parçaları (Blender):** rıhtım modülleri (düz, köşe, uç), rıhtım vinci (3 seviye görünümü), saha zemini + konteyner (6 renk × 3 tip: kuru, soğutmalı, tehlikeli), gümrük binası, ofis/kasa, kamyon (2), tren + ray + istasyon, römorkör, fener, depo, liman müdürlüğü.
- **Gemiler:** feeder, panamax, post-panamax, mega; VIP yat; Günün Gemisi (özel); her şehirde 1 yerel tekne.
- **Çevre (her şehir):** kıyı şeridi, kasaba silüeti 3 kademe, ağaç/kaya seti, hava efektleri.
- **Kaptanlar:** 16 portre (minimal, düz renk, tek çizgi stil).
- **UI:** ikon seti (~60), panel şablonları, yazı tipleri.
- **Ses:** 4 müzik teması, ~40 efekt.

## 16. Üretim yol haritası
| Kilometre taşı | Süre | Çıktı | Kabul ölçütü |
|---|---|---|---|
| **M0 Hazırlık** | 2-3 gün | ad + marka taraması, Unity projesi, git, klasör yapısı, shader'lar, görsel hedef ekranı (Blender ile tek kare, son kalite) | Abdullah görsel hedef ekranını onaylar |
| **M1 Çekirdek dilim** | 1 hafta | Şehir 1: gemi→vinç→saha→kamyon→kasa, darboğaz, yükseltme, kayıt, çevrimdışı; ekonomi simülasyonu | 15 dk oynanabilir; EditMode testleri geçer; telefonda 60 fps |
| **M2 Karar + etkileşim** | 1 hafta | VIP, soğutmalı, fırtına, mini etkileşimler, FTUE | FTUE baştan sona hatasız; ilk 10 dk akıcı |
| **M3 Meta** | 1,5 hafta | kaptanlar, franchise + ★ + Kalıcı Ağaç, görevler, başarımlar, giriş serisi, şehir 2 | 7 günlük simülasyon tempo tablosuna uyar |
| **M4 Monetizasyon + cila** | 1 hafta | AdMob ödüllü, IAP, sezon, ses/müzik, haptik, gün döngüsü, şehir 3-4 | IAP test alımları, reklam akışı, bellek/ısı testi |
| **M5 Yumuşak lansman** | 2 hafta | TestFlight + Play iç test → test ülkesi, analitik panosu, ASO, mağaza görselleri | D1/D7 ölçülür, kararlar verilir |
| **M6 Global lansman** | — | metrik hedefleri tutarsa | §2 hedefleri |
Toplam lansmana kadar ~7-8 hafta (tek oyun odaklı). Her kilometre taşının sonunda Abdullah'a telefonda oynanabilir sürüm + kısa rapor.

## 17. Riskler ve önlemler
| Risk | Önlem |
|---|---|
| Görsel beklenti tutmaz | M0'da tek ekranı son kalitede yap, onay almadan üretime geçme |
| Tür kalabalık | görsel kimlik + karar anları + sıfır zorla reklam; ilk 2 mağaza görselinde bunlar görünür |
| Ekonomi duvarı | Editor içi simülasyon, her şehir için tempo testi; ara hedefler |
| Performans (çok konteyner) | instancing, havuzlama, LOD, parti temsili |
| Tek kişilik içerik yükü | veri odaklı mimari; şehirler aynı iskelet + farklı palet/mekanik |
| Ad/marka çakışması | M0'da TÜRKPATENT, EUIPO, USPTO, mağaza araması |
| Mağaza politikası (rastgele kutu) | parayla doğrudan kutu yok, olasılıklar açık |

## 18. Kararlar (30 Ekim 2026)
1. **Ad: Portlight** (Claude kararı, Abdullah yetki verdi). Liman feneri + liman ışıkları: tema ile bağlantılı, kısa, akılda kalır, sakin/premium his. Mağaza başlığı *Portlight: Harbor Tycoon* (ASO anahtar kelimesi başlıkta). Web/mağaza taramasında oyun çakışması yok; "Harbor Line" (benzer adlı küçük uygulamalar) ve "Tidewell" (aynı adlı oyun ve uygulama var) elendi. **Resmi marka sorgusu (TÜRKPATENT, EUIPO TMview, USPTO) yayından önce yapılacak.** Bundle: `com.tolakstudio.portlight`.
2. **Reklam: AdMob** (mevcut hesap, Deep Glow ile aynı). Gelir farkını asıl yaratan şey ağ değil mediasyon (birden fazla ağın teklif vermesi); M5 yumuşak lansmanda AdMob mediasyonu (Unity Ads, AppLovin, Meta) ya da LevelPlay ile A/B karşılaştırması yapılır, kazandıran kalır. LevelPlay için ayrı hesap gerekir (Abdullah açar).
3. **Kod deposu:** Abdullah'ın kendi GitHub hesabında **özel (private)** depo; ileride iş başvurusunda portföy olarak gösterilecek: İngilizce README, temiz commit geçmişi, sır/anahtar yok, Git LFS.
4. **Test pazarı: Türkiye**, sonra **global** lansman (tüm dünya). Dil: tr + en ilk sürümde.
5. **Fiyat tablosu (§9.2) onaylandı.**

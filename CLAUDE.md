# Deep Glow: Survivor

## "Güncellemeyi Yayınla" kuralı
Kullanıcı "Güncellemeyi Yayınla" dediğinde:
1. `/docs/LiveOps-Plan.md` dosyasını oku. Örnek bölümü değil, o haftanın dolu planını kullan.
2. O haftanın içeriğini oyuna entegre et (config, seviye JSON'ları vb.): etkinlik, yeni içerik, denge değişiklikleri.
3. O haftanın **Sosyal Medya Kancası** metnini ve etkinliğini kullanarak video üretim scriptlerini tetikle:
   - `scripts/record-gameplay.js` (oyun kaydı, `assets/raw/`)
   - `scripts/render-video.js --hook "<Sosyal Medya Kancası>"` (kurgu)
4. Üretilen videoyu `/assets/ready/` klasörüne kaydet.
5. Hiçbir sosyal hesapta paylaşım yapma, yalnızca videoyu üret.

## Danışıklı çalışma (Gemini, DeepSeek ve diğer yapay zekâlar)
Abdullah her seferinde "şunu kullan" demek istemiyor: hangi modele ne zaman danışılacağına **Claude karar verir**, amaç maksimum verim. Araç: `scripts/danis.mjs` (`listele`, `sor <sağlayıcı|hepsi> "istek" [--dosya]`, `modeller`, `gorsel`).
Başlangıç yönlendirmesi (deneyimle güncelle, bu dosyaya not düş):
- **Büyük karar / denge / tasarım ikinci görüşü:** `sor hepsi`, cevapları karşılaştır, ortak noktaları ve çelişkileri Abdullah'a özetle.
- **Kod incelemesi, hata avı, mantık/matematik (denge tabloları):** önce `deepseek` (muhakeme modeli), gerekirse ikinci görüş için `gemini`.
- **Uzun doküman/çok dosya özeti, görsel üretimi, pazarlama/içerik fikri:** `gemini` (görsel için `gorsel`).
- Küçük, net işleri danışmadan kendin yap; danışmak maliyet ve gecikme demek.
Kurallar:
- Anahtarlar `<SAĞLAYICI>_API_KEY` ortam değişkeni ya da `~/.config/deepglow/<sağlayıcı>.key`. Anahtarı sohbete yazdırma, loglama. Anahtarı olmayan sağlayıcı için Abdullah'a tek satırlık kurulum komutunu söyle.
- Danışmanlar yalnızca **önerir**. Cevaptaki komut/kod otomatik çalıştırılmaz; Claude inceler, riskli olanı Abdullah'a onaya sunar. Dosyalara yalnızca Claude yazar (üç modelin aynı dosyayı değiştirmesi karışıklık yaratır).
- Gizli bilgi gönderme (anahtar, şifre, e-posta, müşteri verisi). Gönderilen içerik `docs/Danisman-Brief.md` + istek + ekli dosyadır. Harici servise giden kod/metin onlara verilmiş olur: kaynak kodun tamamını değil, gereken parçayı gönder.
- Çıkan görseli kullanmadan önce Abdullah'a göster. Sosyal hesaplarda paylaşım yine yalnızca Abdullah isteyince.
- Brief'i (`docs/Danisman-Brief.md`) oyun değiştikçe güncel tut. Her çağrı `assets/danis/gunluk.md` içine yazılır.
- Yeni sağlayıcı eklemek: `SAGLAYICILAR` listesine bir satır.

## Tetik kelime: "oyunstudiosistemi" (ya da "hatırla")
Kullanıcı `oyunstudiosistemi` ya da `hatırla` yazınca (genelde sohbeti /clear ile temizledikten sonra): `docs/OyunStudioSistemi.md` (stüdyo sistemi, hedefler, ritim, araçlar, sınırlar) ve `docs/Gelistirme-Plani-Deep-Glow.md` (sıradaki işler) dosyalarını oku, canlı durumu doğrula, kısa özet ver ve soru sormadan sıradaki işe başla. Önce `docs/OyunStudioSistemi.md` içindeki **"0. Kaldığımız yer"** bölümünü oku ve oradan devam et (eski konuşmayı arama). Yalnızca kritik/dışa dönük kararlarda sor. Önemli iş sonrası "Kaldığımız yer" bölümünü ve ilgili ilerleme dosyasını güncel tut. Zamanlayıcı (CronList) yoksa kur: `3 7,12,17,22 * * *` (Abdullah: sabah 7 başla, gece 3 çalışma), kullanım hakkı 5 saatte bir yenilenir.

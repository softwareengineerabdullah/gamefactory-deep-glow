# GameFactory

Tek çekirdek, değişen template'ler: her yeni oyun `templates/<oyun-adi>/` altında bir template'tir.
**`core/` hiçbir oyuna özel kod içermez ve oyun yaparken değiştirilmez.**

Yığın: Phaser 3 · Vite · Capacitor (iOS / Android)

## Komutlar
| Ne | Komut |
|---|---|
| Kurulum (ilk sefer) | `npm install` |
| Aktif oyunu çalıştır | `npm run dev` → http://localhost:5180 (aktif: `core/templates.js`) |
| Yeni oyun aç | `npm run yeni -- balon-patlat "Balon Patlat"` |
| Başka bir oyunu çalıştır | `VITE_TEMPLATE=balon-patlat npm run dev` |
| Web derlemesi | `VITE_TEMPLATE=balon-patlat npm run build` → `dist/` |
| iOS / Android projesi (ilk sefer) | `npx cap add ios` · `npx cap add android` |
| Telefona aktar | `VITE_TEMPLATE=balon-patlat npm run cap:ios` (veya `cap:android`) |

Mağazaya her oyun ayrı uygulama olarak çıkacağı için, bir oyunu paketlemeden önce `capacitor.config.json`
içindeki `appId` ve `appName` o oyuna göre değiştirilir (ör. `com.tolakstudio.balonpatlat`).

## Aktif oyun (template kaydı)
`core/templates.js` yalnızca hangi template'in aktif olduğunu tutar (`VARSAYILAN_TEMPLATE`) ve onu yükler;
template'lerin içini bilmez. Kalıcı değiştirmek için oradaki değeri, tek seferlik için `VITE_TEMPLATE` değişkenini kullan.

## Klasörler
```
core/          templates (aktif template kaydı) · GameLoop · UIManager · SaveManager · LevelLoader · AudioManager · AdManager · IAPManager · Analytics
templates/     her oyun bir klasör; template-empty referans şablondur
  <oyun>/
    index.js     template tanımı (sözleşme: core/GameLoop.js başındaki yorum)
    scenes/      oyunun Phaser sahneleri
    levels/      001.json, 002.json ... (LevelLoader dosya adına göre sıralar)
    assets/      oyuna özel görsel ve sesler
assets/shared/ tüm oyunların ortak UI sesleri, yazı tipleri
scripts/       yeni-template.mjs
```

## Template nasıl çalışır
- `index.js` şunları verir: `id`, `title`, `subtitle`, `gameScene`, `scenes`, `preload(scene)`, isteğe bağlı `ads`.
- Ana menü, seviye seçimi, ayarlar, duraklatma ve seviye sonu ekranları **core'dan gelir**, tüm oyunlarda aynıdır.
- Oyun sahnesi seviyeyi `init({ seviye, index, devam })` ile alır; bitince
  `this.game.services.loop.kazan({ yildiz, skor })` ya da `loop.kaybet({ sebep })` çağırır.
- Sahnede tüm servisler `this.game.services` altındadır: `save`, `audio`, `ads`, `iap`, `analytics`, `levels`, `ui`, `loop`.
- Duraklat butonu: `this.game.services.ui.duraklatButonuEkle(this)`.
- Geliştirirken tarayıcı konsolunda `gf` nesnesiyle servislere erişilir (ör. `gf.save.sifirla()`).

## Meta katmanı (`core/meta/`)
Kalıcı ilerleme isteyen oyunlar için: `CurrencyManager` (coin/gem/enerji), `UpgradeManager`, `CollectionManager`,
`EnergyManager` (30 dk'da 1, maks 5), `DailyRewardManager` (7 günlük seri), `BattlePassManager` (30 seviye, premium stub),
`RewardManager` (2x coin, diriliş, günlük sandık, çarkıfelek — hepsi ödüllü reklam). Ekranlar `MetaUI.js`'de.
Template'te: `scenes: [...metaSahneleri(), Oyun]`, `menuEk: metaMenuEkle`, sahnede `meta(this.game.services)`.
Geliştirirken: `gf.meta.saat.ileriSar(30)` (dakika) ile enerji/günlük test edilir. İçerik ezmeleri: `index.js → meta: {...}`.

## Reklam ve satın alma
| | Tarayıcı (`npm run dev`) | Telefon (Capacitor) |
|---|---|---|
| Reklam | mock: ekranda "TEST REKLAMI" katmanı; ödüllü 3 sn sonra ödül verir | `@capacitor-community/admob` 7.x |
| Satın alma | mock: anında başarılı | `cordova-plugin-purchase` 13.x (App Store / Google Play) |

- API: `ads.showRewarded(cb)`, `ads.showInterstitial()`, `ads.isAdReady('rewarded'|'interstitial')`,
  `iap.purchase(id)`, `iap.restore()`, `iap.fiyat(id)`. Geçiş reklamı her 3 seviyede bir otomatik çıkar.
- Ürünler: `remove_ads` (kalıcı → `satinAlimlar.remove_ads = true`), `starter_pack` (tüketilir → 500 coin + 3 ipucu).
- Gerçek reklam kimlikleri ve mağaza kimlikleri template'in `index.js`'ine yazılır — nereye ne gireceği
  `core/AdManager.js` ve `core/IAPManager.js` dosyalarının başında anlatılıyor. Varsayılan: Google test reklamları.
- Telefona ilk kurulum: `npx cap add ios` / `npx cap add android` → App ID'leri Info.plist / AndroidManifest.xml'e yaz
  → `npx cap sync`. iOS'ta Xcode'da "In-App Purchase" yeteneğini aç.

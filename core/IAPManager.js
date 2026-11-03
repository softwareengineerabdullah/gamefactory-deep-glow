import { Capacitor } from '@capacitor/core';
import { EventBus } from './EventBus.js';
import { i18n } from './i18n/I18nManager.js';

// Uygulama içi satın alma: telefonda cordova-plugin-purchase (App Store / Google Play), tarayıcıda mock.
//   iap.purchase(urunId) → Promise<boolean>   satın alındıysa true; iptal/hata false
//   iap.satinAl(urunId)  → Promise<{ basarili, sebep }>  sebep: iptal | hata | magaza_yok | urun_yok | beklemede
//   iap.teslimatKaydet(urunId, f) → ürün teslim edilince varsayılan teslim yerine f(urunId) çalışır
//       (meta yöneticilerinin onPurchaseSuccess'i: Battle Pass, Starter Pack, Gem paketleri, No Ads)
//   Web mock: 2 sn bekler, "[IAP Mock] purchase: <id>" yazar. Hata denemek için: iap.mockHata = 'iptal' | 'hata'
//   iap.kapali          → true ise mağaza hiç başlatılmaz, satın alma arayüzleri gizlenir (telefonda template iap.kapali; her yerde VITE_IAP_OFF=1)
//   iap.restore()        → Promise<string[]>  sahip olunan kalıcı ürünler (ör. ['remove_ads'])
//   iap.fiyat(urunId)    → mağazadaki yerel fiyat metni (ör. "₺49,99") ya da null (eşzamanlı, mağaza yüklüyse)
//   iap.getLocalizedPrice(urunId) → Promise<string>  EKRANDA GÖSTERİLECEK FİYAT HER ZAMAN BURADAN (1 saat önbellek)
//       telefonda: mağazanın kendi yerelleştirdiği fiyat (TR hesabında "₺349,99", ABD'de "$9.99", DE'de "9,99 €")
//       tarayıcıda (mock): taban TL fiyatı; TR dışı dillerde sabit kurla çevrilmiş tahmini fiyat (USD/EUR)
//   Arayüzde fiyat ASLA elle yazılmaz.
// Satın alma sonrası SaveManager'a yazılır: remove_ads → satinAlimlar.remove_ads = true; starter_pack → cüzdana coin/ipucu.
//
// ── MAĞAZA KİMLİKLERİ ───────────────────────────────────────────────────────────────────────
// App Store Connect ve Google Play Console'da ürünler aynı kimlikle açılırsa ek ayar gerekmez.
// Mağazadaki kimlik farklıysa template'in index.js dosyasında eşlenir:
//   iap: { magazaId: { remove_ads: 'com.tolakstudio.marblescrew.removeads', starter_pack: 'com.tolakstudio.marblescrew.starter' } }
// iOS: Xcode'da "In-App Purchase" yeteneği (Signing & Capabilities) açılmalı.
// Android: ürünlerin görünmesi için uygulama en az bir kez Play Console'a (dahili test) yüklenmiş olmalı.
// ─────────────────────────────────────────────────────────────────────────────────────────
// ── FİYAT: TABAN PARA BİRİMİ TRY ────────────────────────────────────────────────────────────
// Ana pazar Türkiye. Kodda tutulan fiyatlar TL'dir (TABAN_FIYAT_TRY). Mağazaya yüklerken:
//   App Store Connect → her ürün → Price Schedule → "Base Country or Region": Türkiye (TRY), fiyat aşağıdaki
//     tablodan (Apple'ın TRY fiyat noktalarından en yakını). Diğer ülkeler Apple'ın kuruyla otomatik çevrilir.
//   Google Play Console → her ürün → Fiyat: varsayılan fiyat TRY olarak girilir → "Fiyatları dönüştür" ile
//     diğer ülkeler otomatik doldurulur.
// Oyun içinde gösterilen fiyat her zaman mağazadan gelir (getLocalizedPrice); bu tablo yalnızca web mock'u
// ve mağaza yanıt vermeden önceki yedek gösterim içindir.
// ─────────────────────────────────────────────────────────────────────────────────────────
export const TABAN_FIYAT_TRY = {
  battle_pass_premium: 149.99,
  starter_pack: 79.99,
  no_ads: 99.99,
  gems_100: 34.99,
  gems_300: 89.99,
  gems_700: 179.99,
  gems_1500: 349.99,
  gems_3500: 699.99,
};
// Web mock'ta TR dışı dil için sabit çevrim (1 USD ≈ 34 TRY, 1 EUR ≈ 37 TRY). Gerçek fiyatı mağaza belirler.
export const MOCK_KUR_TRY = { TRY: 1, USD: 34, EUR: 37 };
const MOCK_PARA_BIRIMI = { tr: 'TRY', en: 'USD', 'pt-BR': 'USD', es: 'EUR', de: 'EUR', fr: 'EUR' };
const FIYAT_ONBELLEK_MS = 60 * 60 * 1000;
// Eski kimlik: oyun içinde "remove_ads", fiyat tablosunda "no_ads" (mağazada no_ads açılırsa magazaId ile eşlenir)
const FIYAT_KIMLIGI = { remove_ads: 'no_ads' };

// remove_ads: eski kimlik (Marble Screw); no_ads: yeni ürün. İkisi de "reklamsız" sayılır (reklamsizMi).
// battle_pass_premium sezonluktur → mağazada tüketilir ürün; o sezonun premium'unu BattlePassManager tutar.
// odul: teslimat kancası kayıtlı değilse (ör. meta katmanı olmayan template) cüzdana yazılan varsayılan içerik.
export const URUNLER = {
  remove_ads: { tur: 'kalici', ad: 'Reklamları Kaldır' },
  no_ads: { tur: 'kalici', ad: 'Reklamları Kaldır' },
  starter_pack: { tur: 'tuketilir', ad: 'Başlangıç Paketi', odul: { coin: 500, ipucu: 3 } },
  battle_pass_premium: { tur: 'tuketilir', ad: "Premium'u Aç" },
  gems_100: { tur: 'tuketilir', ad: '100 Gem', odul: { gem: 100 } },
  gems_300: { tur: 'tuketilir', ad: '350 Gem', odul: { gem: 350 } },
  gems_700: { tur: 'tuketilir', ad: '850 Gem', odul: { gem: 850 } },
  gems_1500: { tur: 'tuketilir', ad: '1900 Gem', odul: { gem: 1900 } },
  gems_3500: { tur: 'tuketilir', ad: '4500 Gem', odul: { gem: 4500 } },
};
const MOCK_SURE_MS = 2000;

const BP_KADEME_XP = 100; // Battle Pass iskeleti: her kademe için gereken XP
const BP_KADEME_SAYISI = 30;
const ONAY_ZAMAN_ASIMI = 120_000;
const ISLEM_KAYDI_SINIRI = 200;

export class IAPManager {
  constructor(save, analytics, ayar = {}) {
    this.save = save;
    this.analytics = analytics;
    this.magazaId = ayar.magazaId ?? {};
    this.native = Capacitor.isNativePlatform();
    // Kapatma yalnız telefondaki gerçek mağaza için (tarayıcı mock'u ve testler etkilenmez); VITE_IAP_OFF=1 her yerde kapatır
    this.kapali = (Boolean(ayar.kapali) && this.native) || import.meta.env.VITE_IAP_OFF === '1';
    this.dinleyiciler = new Set();
    this.bekleyen = new Map(); // urunId → satın alma onayını bekleyen Promise çözücüsü
    this.store = null;
    this.fiyatOnbellek = new Map(); // "urunId:dil" (telefonda "urunId:magaza") → { metin, zaman }
    this.magazaHazir = Promise.resolve(); // telefonda mağaza başlayınca çözülür
    this.teslimatlar = new Map(); // urunId → f(urunId)
    this.mockHata = null; // web: 'iptal' | 'hata' → sonraki satın almalar başarısız (test için)
  }

  teslimatKaydet(urunId, f) { this.teslimatlar.set(urunId, f); return () => this.teslimatlar.delete(urunId); }

  async baslat() {
    if (this.kapali) { console.log('[IAP] kapalı: mağaza başlatılmadı'); return; }
    if (!this.native) { console.log('[IAP] web: mock satın alma etkin (anında başarılı)'); return; }
    try {
      this.magazaHazir = this.#magazaBaslat();
      await this.magazaHazir;
    } catch (e) {
      console.warn('[IAP] mağaza başlatılamadı:', e);
    }
  }

  sahipMi(urunId) { return this.save.sahipMi(urunId); }
  reklamsizMi() { return this.sahipMi('remove_ads') || this.sahipMi('no_ads'); }

  fiyat(urunId) {
    if (!this.store) return null;
    return this.store.get(this.#mid(urunId), this.platform)?.pricing?.price ?? null;
  }

  // ------------------------------------------------------------ yerel fiyat
  // Ekranda gösterilecek fiyat metni. Telefonda mağaza fiyatı (mağaza hesabının ülkesine göre yerelleşir);
  // mağaza yanıt vermezse ya da tarayıcıdaysa taban TL fiyatından hesaplanan mock fiyat.
  async getLocalizedPrice(urunId) {
    const tabanId = FIYAT_KIMLIGI[urunId] ?? urunId;
    if (!(tabanId in TABAN_FIYAT_TRY) && !URUNLER[urunId]) throw new Error(`Bilinmeyen ürün: ${urunId}`);
    // Mock fiyat dile göre biçimlenir (en: "$6.99", pt-BR: "US$ 6,99") → önbellek dil başına
    const anahtar = this.native ? `${urunId}:magaza` : `${urunId}:${i18n.getCurrentLanguage()}`;
    const o = this.fiyatOnbellek.get(anahtar);
    if (o && Date.now() - o.zaman < FIYAT_ONBELLEK_MS) return o.metin;

    let metin = null;
    if (this.native) {
      await Promise.race([this.magazaHazir.catch(() => {}), new Promise((coz) => setTimeout(coz, 5000))]);
      metin = this.fiyat(urunId);
    }
    if (!metin) metin = this.#mockFiyat(tabanId);
    if (metin) this.fiyatOnbellek.set(anahtar, { metin, zaman: Date.now() });
    return metin;
  }

  // Sayısal fiyat bilgisi (değer karşılaştırmaları için): { metin, tutar, paraBirimi, yerel }
  // Telefonda mağazanın priceMicros/currency alanları; tarayıcıda mock hesap. Metin her zaman getLocalizedPrice ile aynıdır.
  async getPriceInfo(urunId) {
    const metin = await this.getLocalizedPrice(urunId);
    if (this.native && this.store) {
      const p = this.store.get(this.#mid(urunId), this.platform)?.pricing;
      if (p?.priceMicros && p.currency) return { metin, tutar: p.priceMicros / 1e6, paraBirimi: p.currency, yerel: i18n.dilBilgisi().yerel };
    }
    const tabanId = FIYAT_KIMLIGI[urunId] ?? urunId;
    const birim = this.native ? 'TRY' : this.#mockParaBirimi();
    return { metin, tutar: this.#mockTutar(tabanId, birim), paraBirimi: birim, yerel: birim === 'TRY' ? 'tr-TR' : i18n.dilBilgisi().yerel };
  }

  // Tutarı ürünün para birimiyle biçimler (ör. "değeri ₺178,45")
  static bicimle(tutar, { paraBirimi, yerel }) {
    return new Intl.NumberFormat(yerel, { style: 'currency', currency: paraBirimi }).format(tutar);
  }

  #mockTutar(tabanId, birim) {
    const tl = TABAN_FIYAT_TRY[tabanId];
    if (tl === undefined) return null;
    return birim === 'TRY' ? tl : Math.max(0.99, Math.round(tl / MOCK_KUR_TRY[birim]) - 0.01);
  }

  #mockParaBirimi() { return MOCK_PARA_BIRIMI[i18n.getCurrentLanguage()] ?? 'TRY'; }

  // TL → (dile göre) USD/EUR; çevrilen fiyat mağazalardaki gibi .99 ile biter
  #mockFiyat(tabanId) {
    const tl = TABAN_FIYAT_TRY[tabanId];
    if (tl === undefined) return null;
    const birim = this.native ? 'TRY' : this.#mockParaBirimi();
    const tutar = this.#mockTutar(tabanId, birim);
    return new Intl.NumberFormat(birim === 'TRY' ? 'tr-TR' : i18n.dilBilgisi().yerel, { style: 'currency', currency: birim }).format(tutar);
  }

  async purchase(urunId) { return (await this.satinAl(urunId)).basarili; }

  async satinAl(urunId) {
    const urun = URUNLER[urunId];
    if (!urun) throw new Error(`Bilinmeyen ürün: ${urunId}`);
    if (urun.tur === 'kalici' && this.sahipMi(urunId)) return { basarili: true };
    if (this.kapali) return { basarili: false, sebep: 'magaza_yok' };
    this.analytics.olay('iap_purchase_started', { product_id: urunId });
    const sonuc = await this.#satinAl(urunId, urun);
    if (sonuc.basarili) this.analytics.olay('iap_purchase_completed', { product_id: urunId });
    else this.analytics.olay('iap_purchase_failed', { product_id: urunId, reason: sonuc.sebep });
    this.analytics.satinAlma(urunId, sonuc.basarili ? 'basarili' : sonuc.sebep);
    return sonuc;
  }

  async #satinAl(urunId, urun) {
    if (!this.native) {
      console.log('[IAP Mock] purchase:', urunId);
      await new Promise((coz) => setTimeout(coz, MOCK_SURE_MS));
      if (this.mockHata) return { basarili: false, sebep: this.mockHata };
      if (urun.tur === 'kalici') this.#mockHesap(urunId);
      this.#teslimEt(urunId, `mock-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`);
      return { basarili: true };
    }
    if (!this.store) return { basarili: false, sebep: 'magaza_yok' };

    const urunMagaza = this.store.get(this.#mid(urunId), this.platform);
    const teklif = urunMagaza?.getOffer();
    if (!teklif || !urunMagaza.canPurchase) {
      console.warn('[IAP] ürün mağazada yok ya da satın alınamaz:', urunId);
      return { basarili: false, sebep: 'urun_yok' };
    }

    const onay = new Promise((coz) => this.bekleyen.set(urunId, coz));
    const hata = await teklif.order();
    if (hata) {
      this.bekleyen.delete(urunId);
      const iptal = hata.code === window.CdvPurchase.ErrorCode.PAYMENT_CANCELLED;
      if (!iptal) console.warn('[IAP] satın alma hatası:', hata.message);
      return { basarili: false, sebep: iptal ? 'iptal' : 'hata' };
    }
    // Ödeme ekranı kapandı; onay (approved) olayı gelince Promise çözülür. "Ebeveyn onayı" gibi bekleyen
    // ödemelerde zaman aşımına düşer ama onay sonradan gelirse ürün yine teslim edilir.
    const tamam = await Promise.race([onay, new Promise((coz) => setTimeout(() => coz(false), ONAY_ZAMAN_ASIMI))]);
    this.bekleyen.delete(urunId);
    return tamam ? { basarili: true } : { basarili: false, sebep: 'beklemede' };
  }

  // Web mock "mağaza hesabı": kalıcı ürünler kayıt silinse de (yeniden kurulum gibi) burada kalır → restore() geri getirir
  #mockAnahtar() { return `gf:mockMagaza:${this.save.anahtar ?? 'oyun'}`; }
  #mockHesap(ekle = null) {
    let liste = [];
    try { liste = JSON.parse(localStorage.getItem(this.#mockAnahtar()) ?? '[]'); } catch { liste = []; }
    if (ekle && !liste.includes(ekle)) { liste.push(ekle); try { localStorage.setItem(this.#mockAnahtar(), JSON.stringify(liste)); } catch { /* özel mod */ } }
    return liste;
  }

  async restore() {
    if (this.native && this.store) {
      const hata = await this.store.restorePurchases();
      if (hata) console.warn('[IAP] geri yükleme hatası:', hata.message);
      this.#sahiplikEsitle();
    } else {
      const hesap = this.#mockHesap();
      console.log('[IAP Mock] geri yükleme:', hesap);
      for (const id of hesap) if (URUNLER[id]?.tur === 'kalici' && !this.sahipMi(id)) { this.save.satinAlimEkle(id); this.dinleyiciler.forEach((f) => f(id)); }
    }
    const sahip = Object.keys(URUNLER).filter((id) => URUNLER[id].tur === 'kalici' && this.sahipMi(id));
    this.analytics.olay('satin_alim_geri_yukle', { sahip });
    return sahip;
  }

  degisinceDinle(f) { this.dinleyiciler.add(f); return () => this.dinleyiciler.delete(f); }

  // ------------------------------------------------------------ teslim
  // Aynı işlem iki kez gelse de (uygulama yeniden açılınca, geri yüklemede) ödül bir kez verilir.
  #teslimEt(urunId, islemId) {
    const urun = URUNLER[urunId];
    if (!urun) return;
    const islenen = this.save.oku('iapIslemler', []);
    const anahtar = `${urunId}:${islemId}`;
    if (urun.tur === 'tuketilir' && islenen.includes(anahtar)) return;

    const kanca = this.teslimatlar.get(urunId);
    if (urun.tur === 'kalici') this.save.satinAlimEkle(urunId);
    else if (!kanca) this.save.cuzdanEkle(urun.odul ?? {});
    this.save.yaz('iapIslemler', [...islenen, anahtar].slice(-ISLEM_KAYDI_SINIRI));

    try { kanca?.(urunId); } catch (e) { console.error('[IAP] teslim kancası hata verdi:', urunId, e); }
    console.log('[IAP] teslim edildi:', urunId, kanca ? '(yönetici)' : urun.odul ?? '');
    EventBus.emit('purchase_made', { urunId });
    this.bekleyen.get(urunId)?.(true);
    this.dinleyiciler.forEach((f) => f(urunId));
  }

  // ------------------------------------------------------------ mağaza (yalnızca telefonda)
  #mid(urunId) { return this.magazaId[urunId] ?? urunId; }
  #urunId(magazaId) { return Object.keys(URUNLER).find((id) => this.#mid(id) === magazaId); }

  async #magazaBaslat() {
    const C = await cdvPurchaseBekle();
    const { store, ProductType, Platform, LogLevel } = C;
    this.store = store;
    this.platform = Capacitor.getPlatform() === 'ios' ? Platform.APPLE_APPSTORE : Platform.GOOGLE_PLAY;
    store.verbosity = import.meta.env.DEV ? LogLevel.DEBUG : LogLevel.WARNING;

    // Oyun mağaza kimliklerini verdiyse yalnızca onlar istenir (eski "remove_ads" gibi o oyunda olmayan ürün
    // mağazaya "geçersiz kimlik" olarak gitmesin).
    const kayitli = Object.entries(URUNLER).filter(([id]) => !Object.keys(this.magazaId).length || id in this.magazaId);
    store.register(kayitli.map(([id, u]) => ({
      id: this.#mid(id),
      type: u.tur === 'kalici' ? ProductType.NON_CONSUMABLE : ProductType.CONSUMABLE,
      platform: this.platform,
    })));

    // Sunucu tarafı makbuz doğrulaması yok: onaylanan işlem burada teslim edilip kapatılır (finish).
    // Tüketilir ürün finish ile tüketilir ve tekrar satın alınabilir hale gelir.
    store.when()
      .productUpdated(() => this.fiyatOnbellek.clear()) // mağazadan yeni fiyat geldi
      .approved((islem) => {
        for (const p of islem.products) {
          const id = this.#urunId(p.id);
          if (id) this.#teslimEt(id, islem.transactionId);
        }
        islem.finish();
      })
      .receiptUpdated(() => this.#sahiplikEsitle())
      .productUpdated(() => this.dinleyiciler.forEach((f) => f(null)));
    store.error((h) => console.warn('[IAP] mağaza hatası:', h.code, h.message));

    const hatalar = await store.initialize([this.platform]);
    if (hatalar?.length) console.warn('[IAP] başlatma uyarıları:', hatalar.map((h) => h.message));
    this.#sahiplikEsitle();
    console.log('[IAP] mağaza hazır:', this.platform);
  }

  // Mağazanın "sahip" dediği kalıcı ürünleri kayda yazar (başka cihazda alınmış ya da geri yüklenmiş olabilir).
  #sahiplikEsitle() {
    for (const [id, u] of Object.entries(URUNLER)) {
      if (u.tur === 'kalici' && !this.sahipMi(id) && this.store.owned(this.#mid(id))) {
        this.save.satinAlimEkle(id);
        this.dinleyiciler.forEach((f) => f(id));
      }
    }
  }

  // ------------------------------------------------------------ Battle Pass iskeleti (henüz mağaza ürünü değil)
  // Premium şerit için mağazaya bir "battle_pass" ürünü eklendiğinde URUNLER'e de eklenir.
  battlePass() {
    const bp = this.save.oku('battlePass', { xp: 0, alinanlar: [] });
    const kademe = Math.min(Math.floor(bp.xp / BP_KADEME_XP), BP_KADEME_SAYISI);
    return { ...bp, kademe, kademeSayisi: BP_KADEME_SAYISI, premium: this.sahipMi('battle_pass') };
  }

  xpEkle(miktar) {
    const bp = this.save.oku('battlePass', { xp: 0, alinanlar: [] });
    bp.xp += miktar;
    this.save.yaz('battlePass', bp);
    return this.battlePass();
  }

  odulAl(kademe, serit = 'ucretsiz') {
    const durum = this.battlePass();
    if (kademe > durum.kademe) return false;
    if (serit === 'premium' && !durum.premium) return false;
    const anahtar = `${serit}:${kademe}`;
    if (durum.alinanlar.includes(anahtar)) return false;
    this.save.yaz('battlePass', { xp: durum.xp, alinanlar: [...durum.alinanlar, anahtar] });
    return true;
  }
}

// cordova-plugin-purchase, Capacitor'da cordova eklentisi olarak yüklenir ve window.CdvPurchase'ı tanımlar.
function cdvPurchaseBekle(sureMs = 8000) {
  if (window.CdvPurchase) return Promise.resolve(window.CdvPurchase);
  return new Promise((coz, reddet) => {
    const bitir = () => (window.CdvPurchase ? coz(window.CdvPurchase) : reddet(new Error('CdvPurchase bulunamadı — npx cap sync yapıldı mı?')));
    document.addEventListener('deviceready', bitir, { once: true });
    setTimeout(bitir, sureMs);
  });
}

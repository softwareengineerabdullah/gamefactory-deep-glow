import { Capacitor, registerPlugin } from '@capacitor/core';
import { EventBus } from './EventBus.js';

// Reklam katmanı: telefonda (Capacitor) gerçek AdMob, tarayıcıda (npm run dev) sahte "mock" reklam.
// Oyunların kullandığı API her iki durumda da aynıdır:
//   ads.showRewarded(callback) → ödül hak edilirse callback çalışır; Promise<boolean> döner
//   ads.showInterstitial()     → geçiş reklamı; seviye sonlarında her N seviyede bir otomatik çağrılır
//   ads.isAdReady(tur)         → 'rewarded' | 'interstitial' hazır mı
// "Reklamları Kaldır" satın alındıysa geçiş reklamı gösterilmez; ödüllü reklam (oyuncu kendisi istediği için) çalışır.
//
// ── GERÇEK REKLAM KİMLİKLERİ ────────────────────────────────────────────────────────────────
// Reklam birimleri oyuna özeldir, core'a değil template'in index.js dosyasına yazılır:
//   ads: {
//     test: false,                                   // yayında false; true iken AdMob test reklamı gösterir
//     admob: {
//       ios:     { interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/1111111111', rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/2222222222' },
//       android: { interstitial: 'ca-app-pub-XXXXXXXXXXXXXXXX/3333333333', rewarded: 'ca-app-pub-XXXXXXXXXXXXXXXX/4444444444' },
//     },
//   },
// Uygulama kimliği ("~" içeren App ID) native projelere yazılır (npx cap add ios/android sonrası):
//   iOS     → ios/App/App/Info.plist:  <key>GADApplicationIdentifier</key><string>ca-app-pub-…~…</string>
//             + <key>NSUserTrackingUsageDescription</key><string>Size daha uygun reklamlar göstermek için…</string>
//   Android → android/app/src/main/AndroidManifest.xml, <application> içine:
//             <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="ca-app-pub-…~…"/>
// Google test App ID'leri: iOS ca-app-pub-3940256099942544~1458002511 · Android ca-app-pub-3940256099942544~3347511713
// ─────────────────────────────────────────────────────────────────────────────────────────

// Google'ın resmi test reklam birimleri — gerçek ID girilmediyse bunlar kullanılır.
const TEST_BIRIMLERI = {
  ios: { interstitial: 'ca-app-pub-3940256099942544/4411468910', rewarded: 'ca-app-pub-3940256099942544/1712485313' },
  android: { interstitial: 'ca-app-pub-3940256099942544/1033173712', rewarded: 'ca-app-pub-3940256099942544/5224354917' },
};

const VARSAYILAN_AYAR = {
  gecisArasiSeviye: 3, // kaç seviyede bir geçiş reklamı
  gecisArasiMinSn: 60, // iki geçiş reklamı arasında en az kaç saniye (yalnızca telefonda; mock'ta test kolaylığı için yok)
  test: true,
  admob: null,
};
const YENIDEN_DENE_MS = 30_000;   // yüklenemeyen reklamı tekrar deneme aralığı
const KAPANMA_ZAMAN_ASIMI = 120_000;

export class AdManager {
  constructor(iap, analytics, ayar = {}) {
    this.iap = iap;
    this.analytics = analytics;
    this.ayar = { ...VARSAYILAN_AYAR, ...ayar };
    this.native = Capacitor.isNativePlatform();
    this.platform = Capacitor.getPlatform(); // 'ios' | 'android' | 'web'
    this.hazir = { rewarded: false, interstitial: false };
    this.gosteriliyor = false;
    this.sayac = 0;
    this.sonGecis = 0;
    this.game = null;
  }

  bagla(game) { this.game = game; }

  async baslat() {
    if (!this.native) {
      this.hazir = { rewarded: true, interstitial: true };
      console.log('[Ads] web: mock reklamlar etkin (ödüllü 3 sn bekleyip ödül verir)');
      return;
    }
    try {
      await this.#nativeBaslat();
    } catch (e) {
      console.warn('[Ads] AdMob başlatılamadı:', e);
    }
  }

  isAdReady(tur) {
    if (this.gosteriliyor) return false;
    if (tur === 'interstitial' && this.iap.reklamsizMi()) return false;
    return Boolean(this.hazir[tur]);
  }

  // Seviye sonunda core çağırır; sıklık sınırına göre geçiş reklamını gösterir ya da atlar.
  // İsteğe bağlı: true döndürürse seviye sonu geçiş reklamı gösterilmez (ör. ilk oturumda — FTUE).
  gecisEngeli = null;

  async seviyeSonu() {
    if (this.gecisEngeli?.()) return;
    this.sayac += 1;
    if (this.sayac % this.ayar.gecisArasiSeviye !== 0) return;
    const gecenSn = (Date.now() - this.sonGecis) / 1000;
    if (this.native && this.sonGecis && gecenSn < this.ayar.gecisArasiMinSn) {
      console.log(`[Ads] geçiş reklamı atlandı: son reklamdan beri ${Math.round(gecenSn)} sn`);
      return;
    }
    await this.showInterstitial();
  }

  async showInterstitial() {
    if (!this.isAdReady('interstitial')) {
      console.log('[Ads] geçiş reklamı hazır değil ya da reklamsız mod');
      return false;
    }
    this.#basla('interstitial');
    try {
      if (this.native) await this.#nativeGoster('interstitial');
      else await mockGoster('interstitial');
      this.sonGecis = Date.now();
      this.analytics.reklam('gecis', 'gosterildi');
      return true;
    } catch (e) {
      this.analytics.reklam('gecis', 'hata');
      console.warn('[Ads] geçiş reklamı gösterilemedi:', e);
      return false;
    } finally {
      this.#bitti('interstitial');
    }
  }

  async showRewarded(callback) {
    if (!this.isAdReady('rewarded')) {
      console.log('[Ads] ödüllü reklam hazır değil');
      return false;
    }
    this.#basla('rewarded');
    let odul = false;
    try {
      odul = this.native ? await this.#nativeGoster('rewarded') : await mockGoster('rewarded');
    } catch (e) {
      console.warn('[Ads] ödüllü reklam gösterilemedi:', e);
    } finally {
      this.#bitti('rewarded');
    }
    this.analytics.reklam('odullu', odul ? 'odul_verildi' : 'odulsuz_kapandi');
    if (odul) EventBus.emit('ad_watched', { tur: 'odullu' });
    if (odul) callback?.();
    return odul;
  }

  // Banner şimdilik kullanılmıyor; çağrılar sessizce yok sayılır.
  bannerGoster() {}
  bannerGizle() {}

  // ------------------------------------------------------------ ortak: oyunu durdur / sürdür
  #basla(tur) {
    this.gosteriliyor = true;
    this.hazir[tur] = false;
    if (this.game) { this.game.sound.mute = true; this.game.pause(); }
  }

  #bitti(tur) {
    this.gosteriliyor = false;
    if (this.game) { this.game.resume(); this.game.sound.mute = false; }
    this.#yukle(tur);
  }

  #yukle(tur) {
    if (this.native) { this.#nativeYukle(tur); return; }
    setTimeout(() => { this.hazir[tur] = true; }, 1000); // mock: 1 sn "yükleniyor"
  }

  // ------------------------------------------------------------ AdMob (yalnızca telefonda)
  async #nativeBaslat() {
    const m = await import('@capacitor-community/admob');
    this.AdMob = m.AdMob;
    this.E = { I: m.InterstitialAdPluginEvents, R: m.RewardAdPluginEvents };
    const { AdMob } = this;

    // TestFlight / App Review / geliştirme kurulumu: AdMob uygulaması mağazaya bağlanana kadar gerçek birimler
    // reklam doldurmaz ("sınırlı reklam sunumu"). Bu kurulumlarda Google'ın test reklamları gösterilir.
    if (this.platform === 'ios' && !this.ayar.test) {
      try {
        const b = await registerPlugin('Ortam').bilgi();
        if (b.testflight || b.gelistirme) { this.ayar.test = true; this.ortam = b.testflight ? 'testflight' : 'gelistirme'; }
      } catch (e) {
        console.warn('[Ads] ortam bilgisi alınamadı:', e);
      }
    }

    await AdMob.initialize({ initializeForTesting: this.ayar.test });

    // iOS: uygulama izleme izni (ATT). Reddedilse de reklam gelir, yalnızca kişiselleştirilmez.
    if (this.platform === 'ios') {
      const { status } = await AdMob.trackingAuthorizationStatus();
      if (status === 'notDetermined') await AdMob.requestTrackingAuthorization();
    }
    // AB/İngiltere kullanıcıları için GDPR onay formu (Google UMP).
    try {
      const bilgi = await AdMob.requestConsentInfo();
      if (bilgi.isConsentFormAvailable && bilgi.status === m.AdmobConsentStatus.REQUIRED) await AdMob.showConsentForm();
    } catch (e) {
      console.warn('[Ads] onay bilgisi alınamadı:', e);
    }

    const { I, R } = this.E;
    AdMob.addListener(I.Loaded, () => { this.hazir.interstitial = true; this.hataSayisi = { ...this.hataSayisi, interstitial: 0 }; });
    AdMob.addListener(I.FailedToLoad, (h) => this.#yuklenemedi('interstitial', h));
    AdMob.addListener(I.Dismissed, () => this.kapandi?.(false));
    AdMob.addListener(I.FailedToShow, () => this.kapandi?.(false));
    AdMob.addListener(R.Loaded, () => { this.hazir.rewarded = true; this.hataSayisi = { ...this.hataSayisi, rewarded: 0 }; });
    AdMob.addListener(R.FailedToLoad, (h) => this.#yuklenemedi('rewarded', h));
    AdMob.addListener(R.Rewarded, () => { this.odulAlindi = true; });
    AdMob.addListener(R.Dismissed, () => this.kapandi?.(this.odulAlindi));
    AdMob.addListener(R.FailedToShow, () => this.kapandi?.(false));

    this.#nativeYukle('interstitial');
    this.#nativeYukle('rewarded');
    console.log('[Ads] AdMob hazır', { platform: this.platform, test: this.ayar.test, ortam: this.ortam ?? 'magaza' });
  }

  #birim(tur) {
    if (this.ayar.test) return TEST_BIRIMLERI[this.platform][tur]; // test modunda her zaman Google'ın test birimleri
    const kaynak = this.ayar.admob?.[this.platform]?.[tur];
    return kaynak || TEST_BIRIMLERI[this.platform][tur];
  }

  #nativeYukle(tur) {
    if (!this.AdMob) return;
    const secenek = { adId: this.#birim(tur), isTesting: this.ayar.test };
    const istek = tur === 'rewarded' ? this.AdMob.prepareRewardVideoAd(secenek) : this.AdMob.prepareInterstitial(secenek);
    istek.catch((h) => this.#yuklenemedi(tur, h));
  }

  #yuklenemedi(tur, hata) {
    this.hazir[tur] = false;
    this.hataSayisi = { ...this.hataSayisi, [tur]: (this.hataSayisi?.[tur] ?? 0) + 1 };
    // Hata kodu analytics'e ve son hata alanına yazılır (telefonda konsol olmadan teşhis için)
    this.sonHata = { tur, kod: hata?.code ?? hata?.errorCode ?? null, mesaj: String(hata?.message ?? hata ?? '').slice(0, 120), platform: this.platform };
    this.analytics.reklam(tur === 'rewarded' ? 'odullu' : 'gecis', `yuklenemedi_${this.sonHata.kod ?? 'x'}`);
    // Geri çekilme: 30 sn, 60 sn, 120 sn ... en çok 5 dk
    const bekle = Math.min(YENIDEN_DENE_MS * 2 ** (this.hataSayisi[tur] - 1), 300_000);
    console.warn(`[Ads] ${tur} yüklenemedi, ${bekle / 1000} sn sonra tekrar denenecek`, this.sonHata);
    clearTimeout(this.tekrar?.[tur]);
    this.tekrar = { ...this.tekrar, [tur]: setTimeout(() => this.#nativeYukle(tur), bekle) };
  }

  // Reklamı gösterir ve kapanana kadar bekler. Ödüllü için ödül alınıp alınmadığını döndürür.
  #nativeGoster(tur) {
    this.odulAlindi = false;
    return new Promise((coz, reddet) => {
      const zamanAsimi = setTimeout(() => this.kapandi?.(this.odulAlindi), KAPANMA_ZAMAN_ASIMI);
      this.kapandi = (sonuc) => { clearTimeout(zamanAsimi); this.kapandi = null; coz(sonuc); };
      const goster = tur === 'rewarded' ? this.AdMob.showRewardVideoAd() : this.AdMob.showInterstitial();
      goster.catch((h) => { clearTimeout(zamanAsimi); this.kapandi = null; reddet(h); });
    });
  }
}

// ------------------------------------------------------------ web mock: ekranda sahte reklam katmanı
function mockGoster(tur) {
  return new Promise((coz) => {
    const odullu = tur === 'rewarded';
    const kat = document.createElement('div');
    kat.style.cssText = 'position:fixed;inset:0;z-index:99999;background:rgba(10,10,20,.94);display:flex;flex-direction:column;' +
      'align-items:center;justify-content:center;gap:18px;color:#fff;font:600 20px system-ui,sans-serif;text-align:center';
    kat.innerHTML = `<div style="font-size:13px;letter-spacing:.2em;color:#ffc83d">TEST REKLAMI · ${odullu ? 'ÖDÜLLÜ' : 'GEÇİŞ'}</div>
      <div data-sayac style="font-size:64px;font-weight:800"></div>
      <div data-yazi style="color:#9aa0c8;font-size:16px"></div>
      <button data-buton style="font:600 16px system-ui;padding:12px 22px;border-radius:12px;border:1px solid #444a7a;background:#1b1d3a;color:#fff"></button>`;
    document.body.appendChild(kat);
    const $ = (a) => kat.querySelector(`[data-${a}]`);
    const kapat = (sonuc) => { clearInterval(zaman); kat.remove(); coz(sonuc); };

    let kalan = odullu ? 3 : 2;
    $('sayac').textContent = kalan;
    $('yazi').textContent = odullu ? 'Sonuna kadar izlersen ödül kazanırsın' : 'Reklam kendiliğinden kapanacak';
    $('buton').textContent = odullu ? 'Atla (ödül yok)' : 'Kapat';
    $('buton').onclick = () => kapat(false);
    const zaman = setInterval(() => {
      kalan -= 1;
      $('sayac').textContent = Math.max(kalan, 0);
      if (kalan <= 0) kapat(odullu);
    }, 1000);
  });
}

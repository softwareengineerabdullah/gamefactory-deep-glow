// İlk kullanıcı deneyimi (FTUE) — "aşamalı açılım": oyun ilk run'larda basit görünür, sistemler oyuncu
// bağlandıkça açılır. TÜM açılma mantığı burada; template'ler yalnızca isFeatureUnlocked() ile sorar.
//
// İki takvim var:
//   run : run_count — her run BAŞINDA 1 artar (kayıtlı). Menüdeyken run_count = oynanmış run sayısı.
//   gun : kurulumdan beri geçen gün (ilk açılış = 1. gün)
// Bir özellik açıldığı anda: analytics "feature_unlocked", hediye verilir, menüde kutlama + "YENİ" rozeti.
//
// Kullanım: const f = ftue(this.game.services); f.isFeatureUnlocked('yukselt')
// Template bu sistemi index.js → ftue: { ozellikler: {...ezmeler}, hediyeVer(hediye) } ile açar.
//
// Geliştirici komutları (tarayıcı konsolu, yalnızca npm run dev):
//   gf.ftue.durum()          → tablo: run_count, gün, hangi özellik açık
//   gf.ftue.runAyarla(4)     → run_count = 4 (sonraki run 5. run olur)
//   gf.ftue.gunAyarla(7)     → kurulumun 7. günündeymiş gibi
//   gf.ftue.sifirla()        → FTUE'yi baştan başlat (ilerleme/para silinmez)
// Adres çubuğundan da: http://localhost:5180/?run=4&gun=2

import { t } from './i18n/I18nManager.js';

const GUN_MS = 24 * 60 * 60 * 1000;

// tur alanları: run (run_count ≥ N) | gun (kurulum günü ≥ N) | yakinda (kilitli tanıtım, açılmaz)
// gizli: menüde sekme/kutlama yok (mekanik ya da arka plan anahtarı)
export const VARSAYILAN_OZELLIKLER = {
  // run 1: yalnızca run (tutorial)
  ayarlar: { ad: 'Ayarlar', run: 1, gizli: true },
  kartlar: { ad: 'Seviye kartları', run: 2, gizli: true },
  yukselt: { ad: 'Yükselt', run: 2, aciklama: 'Coin harca, kalıcı olarak güçlen.', hediye: { coin: 50 } },
  dirilis: { ad: 'Diriliş', run: 3, gizli: true },
  yukseltme_max_hp: { ad: 'Sağlık Yükseltmesi', run: 3, gizli: true },
  // Açılış sırası (her run sonrası en çok 1 kutlama penceresi — MetaUI menuAkisi):
  //   run 2 Yükselt · run 3 Meydan Okuma · run 4 Harita · run 5 Koleksiyon · run 6 Enerji + Günlük (tek pencere)
  //   run 7 Görevler · run 8 Sandık · run 10 Battle Pass · gün 3 Karakterler (o run'ın kutlaması varsa bir sonraki run'a kalır)
  // Meydan okuma 3. run'da açılır; haftalık pencere o gün başlar (D7 için oyuncu 3. günde hedef görsün)
  haftalik: { ad: 'Haftalık Meydan Okuma', run: 3, aciklama: 'Bu hafta tamamla, özel kozmetik kazan.', hediye: { gem: 30 } },
  haftalik_tanitim: { ad: 'Haftalık (yakında)', run: 3, gizli: true },
  koleksiyon: { ad: 'Koleksiyon', run: 5, aciklama: 'Yeni silahlar aç, run\'larda kart olarak çıksın.', hediye: { gem: 50 } },
  enerji: { ad: 'Can', run: 6, aciklama: 'Her run 1 can harcar, 30 dakikada 1 dolar.', hediye: { coin: 100 } },
  gunluk: { ad: 'Günlük Ödül', run: 6, aciklama: 'Her gün gir, 7. gün büyük ödül.', hediye: null },
  gorevler: { ad: 'Görevler', run: 7, aciklama: 'Günlük görevleri bitir, gem kazan.', hediye: { gem: 20 } },
  seviyeler: { ad: 'Bölge Seçimi', run: 6, gizli: true },
  // Harita (bölümler + yıldızlar): OYNA zaten sıradaki seviyeyi açar; harita 4. run'dan sonra seçim ve ilerleme gösterir
  harita: { ad: 'Harita', run: 4, aciklama: 'Bölümleri keşfet, her seviyede 3 yıldız topla.', hediye: null },
  battlepass: { ad: 'Battle Pass', run: 10, aciklama: 'Sezonluk ödül yolu: her run XP kazandırır.', hediye: { gem: 30 } },
  gecis_reklami: { ad: 'Geçiş reklamı', run: 7, gizli: true }, // ilk oturumda geçiş reklamı yok
  gacha: { ad: 'Sandık', run: 8, aciklama: 'Sandık aç: coin, gem, karakter parçası. İlki bedava!', hediye: null },
  // gün bazlı
  karakter: { ad: 'Karakterler', gun: 3, aciklama: 'Yeni karakterler aç, her biri farklı oynar.', hediye: { gem: 50 } },
  yukseltme_start_bonus: { ad: 'Başlangıç Kartı', gun: 3, gizli: true },
  // Başlangıç paketi (72 saat) ve Battle Pass sezonu artık core/meta'da: StarterPackManager, BattlePassManager
};

export class FirstTimeUserExperience {
  constructor({ save, analytics, simdi = () => Date.now(), ozellikler = {}, hediyeVer = null }) {
    this.save = save;
    this.analytics = analytics;
    this.simdi = simdi;
    this.ozellikler = { ...VARSAYILAN_OZELLIKLER, ...ozellikler };
    this.hediyeVer = hediyeVer;
    if (!this.#v().ilkAcilis) this.#yaz({ ...this.#v(), ilkAcilis: this.simdi() });
    this.#kontrol(); // gün geçmişse (ör. yarın açıldı) yeni özellikleri işle
  }

  #v() { return this.save.oku('ftue', { runCount: 0, ilkAcilis: 0, acilan: [], kutlanan: [], gorulen: [], anlar: [] }); }
  #yaz(v) { this.save.yaz('ftue', v); }

  // ------------------------------------------------------------ sayaçlar
  runCount() { return this.#v().runCount; }
  // Kurulumdan beri kaçıncı gün (yerel takvim günleri, ilk gün = 1)
  gun() {
    const bas = new Date(this.#v().ilkAcilis); bas.setHours(0, 0, 0, 0);
    const bugun = new Date(this.simdi()); bugun.setHours(0, 0, 0, 0);
    return Math.round((bugun - bas) / GUN_MS) + 1;
  }

  // ------------------------------------------------------------ sorgu
  // runCount verilirse "o run'da açık mı" diye sorulur (ör. başlamak üzere olan run için runCount()+1)
  isFeatureUnlocked(ad, runCount = this.runCount()) {
    const o = this.ozellikler[ad];
    if (!o) return true; // tanımsız özellik kısıtlanmaz
    if (o.run !== undefined) return runCount >= o.run;
    if (o.gun !== undefined) return this.gun() >= o.gun;
    return false;
  }

  acikOzellikler() { return Object.keys(this.ozellikler).filter((ad) => this.isFeatureUnlocked(ad)); }

  // Kilitli özellik için kısa açıklama: "2 run sonra" · "Yarın" · "5. günde" · "Yakında"
  kalanMetni(ad) {
    const o = this.ozellikler[ad];
    if (!o || this.isFeatureUnlocked(ad)) return '';
    if (o.run !== undefined) { const k = o.run - this.runCount(); return k === 1 ? t('ftue.nextRun') : t('ftue.runsLater', { n: k }); }
    if (o.gun !== undefined) { const k = o.gun - this.gun(); return k === 1 ? t('ftue.tomorrow') : t('ftue.daysLater', { n: k }); }
    return t('tab.soon');
  }

  // ------------------------------------------------------------ run akışı
  // Run başında çağrılır: run_count++ ve yeni açılanlar işlenir. Dönen dizi: bu run'da açılan özellikler.
  runBasladi() {
    const v = this.#v();
    v.runCount += 1;
    this.#yaz(v);
    const yeni = this.#kontrol();
    this.analytics.runStarted(v.runCount, this.acikOzellikler());
    return yeni;
  }

  // Run sonunda çağrılabilir (gün bazlı açılımları ve kutlama sırasını tazeler)
  runBitti() { return this.#kontrol(); }

  #kontrol() {
    const v = this.#v();
    const yeni = Object.keys(this.ozellikler).filter((ad) => !v.acilan.includes(ad) && this.isFeatureUnlocked(ad));
    if (!yeni.length) return [];
    v.acilan.push(...yeni);
    this.#yaz(v);
    for (const ad of yeni) {
      this.analytics.featureUnlocked(ad, v.runCount);
      const h = this.ozellikler[ad].hediye;
      if (h) this.hediyeVer?.(h, ad);
    }
    return yeni;
  }

  // ------------------------------------------------------------ kutlama ve "YENİ" rozeti
  bekleyenKutlamalar() {
    const v = this.#v();
    return v.acilan.filter((ad) => !this.ozellikler[ad]?.gizli && !v.kutlanan.includes(ad)).map((ad) => ({ ...this.ozellikler[ad], anahtar: ad }));
  }
  kutlandi(ad) { const v = this.#v(); if (!v.kutlanan.includes(ad)) { v.kutlanan.push(ad); this.#yaz(v); } }

  // Açıldı ama oyuncu henüz o ekrana girmedi → "YENİ" rozeti
  yeniMi(ad) { const v = this.#v(); return v.acilan.includes(ad) && !v.gorulen.includes(ad); }
  goruldu(ad) { const v = this.#v(); if (!v.gorulen.includes(ad)) { v.gorulen.push(ad); this.#yaz(v); } }

  // Tek seferlik özel anlar (ör. 'ilk_olum', 'ilk_dirilis_ekrani')
  anGoruldu(ad) { return this.#v().anlar.includes(ad); }
  anIsaretle(ad) { const v = this.#v(); if (!v.anlar.includes(ad)) { v.anlar.push(ad); this.#yaz(v); } }

  // Süreli teklif (ör. starter pack 72 saat): kalan ms; açılmadıysa ya da süresi bittiyse 0
  teklifKalanMs(ad) {
    const o = this.ozellikler[ad];
    if (!o?.sureSaat || !this.isFeatureUnlocked(ad)) return 0;
    const v = this.#v();
    v.teklifBas ??= {};
    if (!v.teklifBas[ad]) { v.teklifBas[ad] = this.simdi(); this.#yaz(v); }
    return Math.max(0, v.teklifBas[ad] + o.sureSaat * 3600 * 1000 - this.simdi());
  }

  // ------------------------------------------------------------ geliştirici komutları
  durum() {
    const tablo = Object.entries(this.ozellikler).map(([ad, o]) => ({
      ozellik: ad, kosul: o.run !== undefined ? `run ≥ ${o.run}` : o.gun !== undefined ? `gün ≥ ${o.gun}` : 'yakında',
      acik: this.isFeatureUnlocked(ad) ? '✓' : this.kalanMetni(ad),
    }));
    console.log(`[FTUE] run_count=${this.runCount()} · gün=${this.gun()} · sonraki run = ${this.runCount() + 1}. run`);
    console.table(tablo);
    return tablo;
  }

  runAyarla(n) {
    const v = this.#v();
    v.runCount = n;
    v.acilan = v.acilan.filter((ad) => this.isFeatureUnlocked(ad, n)); // geri alınırsa yeniden açılabilsin
    this.#yaz(v);
    this.#kontrol();
    console.log(`[FTUE] run_count=${n}. Menüye dönünce açılanlar kutlanır; sonraki run ${n + 1}. run.`);
  }

  gunAyarla(gun) {
    const v = this.#v();
    v.ilkAcilis = this.simdi() - (gun - 1) * GUN_MS;
    this.#yaz(v);
    this.#kontrol();
    console.log(`[FTUE] kurulumun ${this.gun()}. günü`);
  }

  sifirla() {
    this.save.yaz('ftue', { runCount: 0, ilkAcilis: this.simdi(), acilan: [], kutlanan: [], gorulen: [], anlar: [] });
    console.log('[FTUE] sıfırlandı — sayfayı yenile');
  }
}

// Template ftue ayarı verdiyse servis olarak oluşturur (services.ftue); vermediyse null → her şey açık sayılır.
export function ftue(services) {
  if (services.ftue !== undefined) return services.ftue;
  const ayar = services.template.ftue;
  if (!ayar) { services.ftue = null; return null; }
  const f = new FirstTimeUserExperience({
    save: services.save,
    analytics: services.analytics,
    simdi: ayar.simdi ? () => ayar.simdi(services) : undefined,
    ozellikler: ayar.ozellikler,
    hediyeVer: ayar.hediyeVer ? (h, ad) => ayar.hediyeVer(services, h, ad) : null,
  });
  services.ftue = f;
  // Adres çubuğundan test: ?run=4&gun=2 (yalnızca geliştirirken)
  // Aynı adres her yenilemede tekrar uygulanmasın diye bu oturumda bir kez uygulanır.
  if (import.meta.env.DEV && typeof location !== 'undefined' && location.search) {
    let uygulandi = null;
    try { uygulandi = sessionStorage.getItem('ftue:adres'); } catch { /* gizli sekme */ }
    if (uygulandi !== location.search) {
      const q = new URLSearchParams(location.search);
      if (q.has('gun')) f.gunAyarla(Number(q.get('gun')));
      if (q.has('run')) f.runAyarla(Number(q.get('run')));
      try { sessionStorage.setItem('ftue:adres', location.search); } catch { /* yok say */ }
    }
  }
  return f;
}

// Kısayol: FTUE yoksa her şey açık
export function acikMi(services, ad, runCount) {
  const f = ftue(services);
  return f ? f.isFeatureUnlocked(ad, runCount) : true;
}

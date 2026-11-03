// Meta katmanı (kalıcı ilerleme): para, yükseltme, koleksiyon, enerji, günlük ödül, battle pass, ödüllü teklifler.
// Kullanım (template içinden):
//   import { meta, metaSahneleri, metaMenuEkle } from '../../core/meta/index.js';
//   index.js → scenes: [...metaSahneleri(), OyunSahnesi], menuEk: metaMenuEkle, meta: { ...içerik ezmeleri }
//   sahnede  → const m = meta(this.game.services); m.para.addCurrency('coin', 50)
// İlk çağrıda oluşturulur ve services.meta altında saklanır (geliştirirken konsolda: gf.meta).

import { EquipmentManager } from './EquipmentManager.js';
import { metaIcerik } from './varsayilan.js';
import { Saat } from './Saat.js';
import { EnergyManager } from './EnergyManager.js';
import { CurrencyManager } from './CurrencyManager.js';
import { UpgradeManager } from './UpgradeManager.js';
import { CollectionManager } from './CollectionManager.js';
import { DailyRewardManager } from './DailyRewardManager.js';
import { BattlePassManager } from './BattlePassManager.js';
import { RewardManager } from './RewardManager.js';
import { QuestManager } from './QuestManager.js';
import { GachaManager } from './GachaManager.js';
import { LoginStreakManager } from './LoginStreakManager.js';
import { DailyQuestManager } from './DailyQuestManager.js';
import { WeeklyChallengeManager } from './WeeklyChallengeManager.js';
import { CosmeticManager } from './CosmeticManager.js';
import { NotificationManager } from './NotificationManager.js';
import { StarterPackManager } from './StarterPackManager.js';
import { CharacterManager } from './CharacterManager.js';
import { MapManager } from './MapManager.js';
import { WeaponManager } from './WeaponManager.js';
import { NoAdsManager } from './NoAdsManager.js';
import { GemShopManager } from './GemShopManager.js';
import { debugKur } from './Debug.js';
import { ftue } from '../FirstTimeUserExperience.js';

export class Meta {
  constructor(services) {
    const { save, ads, analytics, template, iap } = services;
    const icerik = metaIcerik(template.meta);
    this.icerik = icerik;
    this.saat = new Saat(save);
    this.enerji = new EnergyManager(save, ads, this.saat, icerik.enerji);
    this.para = new CurrencyManager(save, this.enerji);
    this.yukseltme = new UpgradeManager(save, this.para, icerik.yukseltmeler);
    this.koleksiyon = new CollectionManager(save, this.para, icerik);
    // Giriş serisi: DailyRewardManager'ın genişletilmiş hali (aynı API + otomatik ödül, seri koruma)
    this.gunluk = new LoginStreakManager(save, this.para, this.koleksiyon, this.saat, icerik.gunluk, analytics);
    this.kozmetik = new CosmeticManager(save, icerik.kozmetikler);
    // Ekipman: 6 slot × 72 eşya; kaynaklar EventBus'tan (run sonu · boss · bölüm sonu · günlük görev) + Battle Pass
    this.ekipman = new EquipmentManager({ save, analytics });
    // Karakter gelişimi (seviye/yıldız/yetenek) ve harita (bölüm/seviye/yıldız)
    this.karakter = new CharacterManager({ save, para: this.para, koleksiyon: this.koleksiyon, analytics, temelStat: icerik.karakterStatlari, imzalar: icerik.imzaYetenekleri });
    this.silah = new WeaponManager({ save, para: this.para, koleksiyon: this.koleksiyon, analytics, tanimlar: icerik.silahTanimlari, fuzyonlar: icerik.silahFuzyonlari, goc: icerik.silahGocu });
    this.koleksiyon.parcaYedek = (n) => this.karakter.addStarPiece(this.karakter.seciliId(), n); // kilitli karakter kalmadıysa
    this.harita = new MapManager({ save, analytics, bolumler: icerik.harita, para: this.para, koleksiyon: this.koleksiyon, karakter: this.karakter, kozmetik: this.kozmetik });
    this.battlePass = new BattlePassManager(save, this.para, this.koleksiyon, icerik.battlePass, {
      saat: this.saat, kozmetik: this.kozmetik, iap, analytics, aktifMi: () => this.acik('battlepass'),
    });
    this.battlePass.silahParcaVer = (n) => this.silah.parcaVer(n); // Battle Pass silah parçası → ana silah
    this.odul = new RewardManager({ ads, para: this.para, koleksiyon: this.koleksiyon, saat: this.saat, save, analytics, icerik,
      runCount: () => ftue(services)?.runCount() ?? 0 });
    this.enerji.reklamYoneticisi = this.odul;
    this.gorev = new QuestManager(save, this.para, this.saat, icerik.gorevler); // eski sabit görevler (API korunuyor)
    this.gacha = new GachaManager(save, this.para, this.koleksiyon, icerik.gacha);
    Object.assign(this.gacha, { analytics, karakter: this.karakter, ekipman: this.ekipman, silahParcaVer: (n) => this.silah?.parcaVer(n) });
    this.battlePass.ekipmanVer = (nadirlik) => this.ekipman.rastgeleVer(nadirlik)?.id ?? null;
    this.gacha.ekOdul = (o) => {
      if (o.silahParca) o.silahParcaId = this.silah?.parcaVer(o.silahParca);
      if (o.kozmetik === 'gacha') { const id = this.kozmetik.gachaAday(); if (id) { this.kozmetik.ver(id); o.kozmetik = id; } else { delete o.kozmetik; o.gem = (o.gem ?? 0) + 30; this.para.odulVer({ gem: 30 }); } }
    };

    // --- Geri dönüş döngüsü (D7/D14)
    this.services = services;
    const acik = (ad) => this.acik(ad);
    this.gunlukGorev = new DailyQuestManager({
      save, para: this.para, saat: this.saat, analytics, havuz: icerik.gunlukGorevHavuzu, bonus: icerik.gunlukGorevBonus,
      aktifMi: () => acik('gorevler'), uygunMu: (g) => !g.ozellik || acik(g.ozellik), runCount: () => ftue(services)?.runCount() ?? 0,
      // her görev ödülüyle seçili karaktere 1 yıldız parçası
      ekOdul: () => {
        this.karakter.addStarPiece(this.karakter.seciliId(), 1);
        const silah = this.silah.parcaVer(1);
        return { yildizParca: 1, ...(silah ? { silahParca: 1, silahParcaId: silah } : {}) };
      },
    });
    this.meydan = new WeeklyChallengeManager({
      save, para: this.para, saat: this.saat, analytics, havuz: icerik.haftalikMeydan, kozmetik: this.kozmetik, aktifMi: () => acik('haftalik'),
    });
    this.bildirim = new NotificationManager(this.saat);

    // --- Mağaza ürünleri: her ürün teslim edilince ilgili yöneticinin onPurchaseSuccess'i çalışır
    this.starter = new StarterPackManager({ save, para: this.para, koleksiyon: this.koleksiyon, saat: this.saat, iap, analytics, ayar: icerik.starterPaket });
    this.reklamsiz = new NoAdsManager({ iap, analytics });
    this.gemShop = new GemShopManager({ iap, para: this.para, analytics, paketler: icerik.gemPaketleri });
    iap.teslimatKaydet('battle_pass_premium', () => this.battlePass.onPurchaseSuccess());
    iap.teslimatKaydet('starter_pack', () => this.starter.onPurchaseSuccess());
    iap.teslimatKaydet('no_ads', () => this.reklamsiz.onPurchaseSuccess());
    for (const p of this.gemShop.paketler()) iap.teslimatKaydet(p.id, (id) => this.gemShop.onPurchaseSuccess(id));
    this.bekleyen = []; // menüde gösterilecek pencereler: geriDonus · koruma · seri · sezon
  }

  // FTUE varsa ona sorar; yoksa her şey açık
  acik(ad) { const f = ftue(this.services); return !f || f.isFeatureUnlocked(ad); }

  // "Gün değişti mi?" — oyun açılışında ve her run başında çağrılır. Hediyeleri verir, popupları sıraya koyar.
  gunKontrol() {
    const r = this.services.save.veri.retention;
    const bugun = this.saat.gun();
    const f = ftue(this.services);
    // 1) Geri dönüş: 2+ gün hiç girmediyse "Seni özledik" hediyesi
    if (r.last_login_date && r.last_login_date !== bugun) {
      const uzak = this.saat.gunFarki(r.last_login_date, bugun);
      if (uzak >= 3 && (!f || f.runCount() >= 1) && !this.bekleyen.some((p) => p.tur === 'geriDonus')) {
        this.para.odulVer(this.icerik.geriDonusHediye);
        this.bekleyen.push({ tur: 'geriDonus', gun: uzak - 1, odul: this.icerik.geriDonusHediye });
      }
    }
    r.last_login_date = bugun;
    // 2) Giriş serisi (FTUE: günlük ödül açıldıysa)
    if (this.acik('gunluk') && !this.bekleyen.some((p) => p.tur === 'seri' || p.tur === 'koruma')) {
      const s = this.gunluk.girisKontrol();
      if (s) this.bekleyen.push(s);
    }
    // 3) Günlük görevler ve haftalık meydan okuma yenilenmesi
    this.gunlukGorev.gunKontrol();
    this.meydan.haftaKontrol();
    // 4) Battle Pass sezonu: ilk açılışta başlar, 30 günde biter; biten sezon menüde özetlenir
    const sz = this.battlePass.sezonKontrol();
    if (sz?.bitti) this.bekleyen.push({ tur: 'sezonBitti', ...sz });
    this.services.save.kaydet();
    this.bildirim.guncelle(this, (ad) => this.acik(ad));
  }

  bekleyenAl() { const p = this.bekleyen; this.bekleyen = []; return p; }
}

export function meta(services) {
  if (!services.meta) {
    services.meta = new Meta(services);
    services.meta.gunKontrol(); // oyun açılışı
    debugKur(services, services.meta);
    // uygulama arka plana alınınca bildirimleri yeniden planla; öne gelince gün kontrolü
    if (typeof document !== 'undefined') {
      document.addEventListener('visibilitychange', () => {
        if (document.hidden) services.meta.bildirim.guncelle(services.meta, (ad) => services.meta.acik(ad));
        else services.meta.gunKontrol();
      });
    }
  }
  return services.meta;
}

export { PARA } from './CurrencyManager.js';
export { ODUL } from './RewardManager.js';
export { odulMetni } from './varsayilan.js';
export { metaSahneleri, metaMenuEkle, odulGoster, ikon, bildirim, ozellikKutla, kutlamaPatlat } from './MetaUI.js';
export { EventBus } from '../EventBus.js';

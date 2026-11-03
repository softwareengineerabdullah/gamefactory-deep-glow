// Yerel kayıt (localStorage). Her template kendi ad alanında saklanır: "gf:<templateId>".
// localStorage erişilemezse (gizli sekme, kısıtlı WebView) bellekte çalışmaya devam eder.

const VARSAYILAN = () => ({
  surum: 1,
  ilerleme: { acikSeviye: 0, yildizlar: {}, enIyiSkor: {} },
  ayarlar: { muzik: true, efekt: true, titresim: true },
  satinAlimlar: {},           // ör. { remove_ads: true }
  cuzdan: { coin: 0, ipucu: 0 },
  // Geri dönüş (retention) döngüsü — core/meta yöneticileri kullanır
  retention: {
    last_login_date: null,      // 'YYYY-MM-DD' (yerel saat)
    login_streak: 0,            // 0-7, giriş serisinin alınan son günü
    daily_quests: null,         // bugünkü 3 görev + ilerleme + alındı durumu
    last_quest_date: null,      // görevler en son hangi gün seçildi
    weekly_challenge: null,     // bu haftaki meydan okuma + ilerleme
    last_challenge_week: null,  // meydan okuma en son hangi hafta seçildi (pazartesi tarihi)
  },
  ozel: {}, // template'in kendi verisi (core yorumlamaz)
});

const nesne = (x) => (x && typeof x === 'object' && !Array.isArray(x) ? x : {});

export class SaveManager {
  constructor(templateId) {
    this.anahtar = `gf:${templateId}`;
    this.veri = this.#oku();
  }

  #oku() {
    try {
      const ham = localStorage.getItem(this.anahtar);
      if (!ham) return VARSAYILAN();
      const v = nesne(JSON.parse(ham));
      const d = VARSAYILAN();
      // Bozuk ya da eski sürüm kayıt: yanlış tipteki her alan varsayılanla değiştirilir (oyun çökmez)
      const ilerleme = { ...d.ilerleme, ...nesne(v.ilerleme) };
      ilerleme.yildizlar = nesne(ilerleme.yildizlar);
      ilerleme.enIyiSkor = nesne(ilerleme.enIyiSkor);
      if (!Number.isFinite(ilerleme.acikSeviye)) ilerleme.acikSeviye = 0;
      const cuzdan = { ...d.cuzdan, ...nesne(v.cuzdan) };
      for (const k of Object.keys(cuzdan)) if (!Number.isFinite(cuzdan[k])) cuzdan[k] = 0;
      return {
        ...d, ...v,
        ilerleme,
        ayarlar: { ...d.ayarlar, ...nesne(v.ayarlar) },
        cuzdan,
        retention: { ...d.retention, ...nesne(v.retention) },
        satinAlimlar: nesne(v.satinAlimlar),
        ozel: nesne(v.ozel),
      };
    } catch {
      return VARSAYILAN();
    }
  }

  kaydet() {
    try {
      localStorage.setItem(this.anahtar, JSON.stringify(this.veri));
    } catch {
      // Depolama dolu ya da kapalı — oyun bellekteki veriyle devam eder.
    }
  }

  // --- İlerleme ---
  acikSeviye() { return this.veri.ilerleme.acikSeviye; }
  seviyeAcikMi(index) { return index <= this.veri.ilerleme.acikSeviye; }
  yildiz(index) { return this.veri.ilerleme.yildizlar[index] ?? 0; }

  seviyeTamamla(index, { yildiz = 0, skor = null } = {}) {
    const p = this.veri.ilerleme;
    p.yildizlar[index] = Math.max(p.yildizlar[index] ?? 0, yildiz);
    if (skor !== null) p.enIyiSkor[index] = Math.max(p.enIyiSkor[index] ?? 0, skor);
    p.acikSeviye = Math.max(p.acikSeviye, index + 1);
    this.kaydet();
  }

  // --- Ayarlar ---
  ayar(ad) { return this.veri.ayarlar[ad]; }
  ayarla(ad, deger) { this.veri.ayarlar[ad] = deger; this.kaydet(); }

  // --- Satın alımlar ---
  sahipMi(urunId) { return Boolean(this.veri.satinAlimlar[urunId]); }
  satinAlimEkle(urunId) { this.veri.satinAlimlar[urunId] = true; this.kaydet(); }

  // --- Cüzdan (coin, ipucu) ---
  coin() { return this.veri.cuzdan.coin; }
  ipucu() { return this.veri.cuzdan.ipucu; }
  // { coin, ipucu, gem, … }: sayısal her alan cüzdana eklenir (mağaza paketleri gem de verir)
  cuzdanEkle(odul = {}) {
    for (const [tur, miktar] of Object.entries(odul)) {
      if (Number.isFinite(miktar) && miktar > 0) this.veri.cuzdan[tur] = (this.veri.cuzdan[tur] ?? 0) + miktar;
    }
    this.kaydet();
  }
  harca(tur, miktar = 1) {
    if ((this.veri.cuzdan[tur] ?? 0) < miktar) return false;
    this.veri.cuzdan[tur] -= miktar;
    this.kaydet();
    return true;
  }

  // --- Template'e özel serbest alan ---
  oku(ad, varsayilan = null) { return this.veri.ozel[ad] ?? varsayilan; }
  yaz(ad, deger) { this.veri.ozel[ad] = deger; this.kaydet(); }

  sifirla() { this.veri = VARSAYILAN(); this.kaydet(); }
}

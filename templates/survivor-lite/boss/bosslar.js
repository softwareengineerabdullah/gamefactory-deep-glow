// 12 boss: 8 bölüm sonu + 4 ekstra (bölüm 2-5'in 10. seviyesinde "elit" boss). Davranış: boss/BossManager.js
// fazlar: esik = bu faza geçilen can oranı (1 = başlangıç); desenler sırayla döner; araMs = saldırı arası; hiz = hareket çarpanı
// can / boyut: haritadaki boss çarpanları (bölüm JSON'una yazılır)

export const BOSS_TANIMLARI = {
  // ---- bölüm sonu bossları
  dev_ahtapot: { ad: 'Dev Ahtapot', bolum: 1, renk: '#ff7b54', can: 2.4, boyut: 1.35, ozel: 'Mürekkep halkası → 8 kol ışını',
    fazlar: [
      { esik: 1, ad: 'Mürekkep', desenler: ['atil', 'halka'], araMs: 2800, ayar: { halka: { adet: 8 } } },
      { esik: 0.5, ad: 'Sekiz Kol', desenler: ['kolIsini', 'atil', 'halka'], araMs: 2300, hiz: 1.15, renk: '#ff5d3a', ayar: { halka: { adet: 10 } } },
    ] },
  mercan_golemi: { ad: 'Mercan Golemi', bolum: 2, renk: '#ff4d8d', can: 2.6, boyut: 1.45, hiz: 0.8, ozel: 'Yer şoku dalgası, mercan kalkanı',
    fazlar: [
      { esik: 1, ad: 'Ağır Adım', desenler: ['atil', 'dalga'], araMs: 3000 },
      { esik: 0.5, ad: 'Mercan Kalkanı', desenler: ['kalkan', 'yelpaze', 'dalga'], araMs: 2400, renk: '#ff2e7a', ayar: { yelpaze: { adet: 6 } } },
    ] },
  magara_ejderi: { ad: 'Mağara Ejderi', bolum: 3, renk: '#7b5cff', can: 2.8, boyut: 1.5, ozel: 'Ateş yelpazesi, yanan iz, öfke halkası',
    fazlar: [
      { esik: 1, ad: 'Ateş Soluğu', desenler: ['yelpaze', 'atil'], araMs: 2700, ayar: { yelpaze: { adet: 5, yanma: true } } },
      { esik: 0.6, ad: 'Kor İzi', desenler: ['izBirak', 'yelpaze'], araMs: 2400, renk: '#9d4edd', ayar: { yelpaze: { adet: 7, yanma: true } } },
      { esik: 0.25, ad: 'Öfke', desenler: ['halka', 'izBirak', 'yelpaze'], araMs: 1900, hiz: 1.3, renk: '#ff4d6d', ayar: { halka: { adet: 14 } } },
    ] },
  leviathan: { ad: 'Leviathan', bolum: 4, renk: '#00bfa6', can: 3.0, boyut: 1.6, ozel: 'Gelgit dalgası, yavru çağırma',
    fazlar: [
      { esik: 1, ad: 'Derinlik', desenler: ['atil', 'yelpaze'], araMs: 2600 },
      { esik: 0.5, ad: 'Gelgit', desenler: ['dalga', 'atil', 'halka'], araMs: 2300, renk: '#00e5cc' },
      { esik: 0.2, ad: 'Sürü', desenler: ['cagir', 'dalga', 'ciftAtil'], araMs: 2000, hiz: 1.2, renk: '#5ef2df' },
    ] },
  antik_bekci: { ad: 'Antik Bekçi', bolum: 5, renk: '#ffb703', can: 3.4, boyut: 1.7, ozel: 'Hedefli rün alanları, taş kalkan',
    fazlar: [
      { esik: 1, ad: 'Rünler', desenler: ['alanlar', 'atil'], araMs: 2700, ayar: { alanlar: { adet: 3, renk: 0xffb703 } } },
      { esik: 0.6, ad: 'Taş Yağmuru', desenler: ['halka', 'alanlar'], araMs: 2300, renk: '#ffd166', ayar: { halka: { adet: 10 }, alanlar: { adet: 4, renk: 0xffb703 } } },
      { esik: 0.3, ad: 'Son Nöbet', desenler: ['kalkan', 'cagir', 'alanlar', 'halka'], araMs: 2000, renk: '#ff9f1c', ayar: { alanlar: { adet: 5, renk: 0xffb703 }, halka: { adet: 14 } } },
    ] },
  kozmik_balina: { ad: 'Kozmik Balina', bolum: 6, renk: '#9d8cff', can: 3.8, boyut: 2.1, hiz: 0.55, ozel: 'Dev ve yavaş: meteor alanları, kozmik halka, kara çekim',
    fazlar: [
      { esik: 1, ad: 'Meteorlar', desenler: ['alanlar', 'dalga'], araMs: 2600, ayar: { alanlar: { adet: 5, r: 110, renk: 0x9d8cff }, dalga: { renk: 0x9d8cff } } },
      { esik: 0.5, ad: 'Galaksi', desenler: ['halka', 'alanlar', 'dalga'], araMs: 2300, renk: '#c77dff', ayar: { halka: { adet: 16 }, alanlar: { adet: 6, r: 110, renk: 0xc77dff } } },
      { esik: 0.2, ad: 'Kara Çekim', desenler: ['yercekimi', 'alanlar'], araMs: 3200, renk: '#6a00f4', ayar: { alanlar: { adet: 6, r: 120, renk: 0x6a00f4 } } },
    ] },
  zaman_bekcisi: { ad: 'Zaman Bekçisi', bolum: 7, renk: '#9bf6ff', can: 4.2, boyut: 1.6, hiz: 1.2, ozel: 'Işınlanma + hızlı atılma, zamanı yavaşlatma',
    fazlar: [
      { esik: 1, ad: 'Tik Tak', desenler: ['isinlan', 'yelpaze'], araMs: 2200, ayar: { yelpaze: { adet: 4 } } },
      { esik: 0.5, ad: 'Geçmiş ve Gelecek', desenler: ['isinlan', 'halka', 'isinlan', 'yelpaze'], araMs: 1800, hiz: 1.3, renk: '#a0c4ff', ayar: { halka: { adet: 12 } } },
      { esik: 0.25, ad: 'Zaman Durur', desenler: ['zamanYavas', 'isinlan', 'halka'], araMs: 1700, hiz: 1.4, renk: '#ffffff', ayar: { halka: { adet: 16 } } },
    ] },
  atlantis_krali: { ad: 'Atlantis Kralı', bolum: 8, renk: '#ffd166', can: 4.8, boyut: 1.9, ozel: 'Final: üç dişli yelpaze → muhafız + gelgit → altın kıyamet',
    fazlar: [
      { esik: 1, ad: 'Kral', desenler: ['yelpaze', 'atil', 'yelpaze'], araMs: 2300, ayar: { yelpaze: { adet: 3, aci: 0.5 } } },
      { esik: 0.66, ad: 'Muhafızlar', desenler: ['cagir', 'dalga', 'yelpaze', 'ciftAtil'], araMs: 2100, renk: '#ff8fab', ayar: { cagir: { adet: 8 }, yelpaze: { adet: 5 } } },
      { esik: 0.33, ad: 'Altın Kıyamet', desenler: ['kalkan', 'halka', 'alanlar', 'kolIsini', 'dalga'], araMs: 1800, hiz: 1.25, renk: '#ffb703', ayar: { halka: { adet: 20 }, alanlar: { adet: 5, renk: 0xffd166 } } },
    ] },
  // ---- ekstra (elit) bosslar: bölüm 2-5, 10. seviye
  mercan_anka: { ad: 'Mercan Anka Kuşu', bolum: 2, seviye: 10, renk: '#ff9f1c', can: 1.9, boyut: 1.3, yenidenDogar: true, ozel: 'Ateş tüyleri; ölünce yarı canla yeniden doğar',
    fazlar: [
      { esik: 1, ad: 'Tüy Fırtınası', desenler: ['yelpaze', 'atil'], araMs: 2500, ayar: { yelpaze: { adet: 5, yanma: true } } },
      { esik: 0, ad: 'Küllerinden', desenler: ['halka', 'izBirak', 'yelpaze'], araMs: 2100, hiz: 1.2, renk: '#ff4d1a', ayar: { halka: { adet: 12 }, yelpaze: { adet: 7, yanma: true } } },
    ] },
  karanlik_ahtapot: { ad: 'Karanlık Ahtapot', bolum: 3, seviye: 10, renk: '#5a189a', can: 2.1, boyut: 1.35, ozel: '8 kolun her birinden ışın, dönen kollar',
    fazlar: [
      { esik: 1, ad: 'Sekiz Kol', desenler: ['kolIsini', 'atil'], araMs: 2500 },
      { esik: 0.5, ad: 'Girdap', desenler: ['donenKol', 'halka'], araMs: 2600, hiz: 1.2, renk: '#7b2cbf', ayar: { halka: { adet: 8, renk: 0x3c096c } } },
    ] },
  golge_leviathan: { ad: 'Gölge Leviathan', bolum: 4, seviye: 10, renk: '#3a506b', can: 2.3, boyut: 1.4, hiz: 1.4, ozel: 'Hızlı, çift atılma',
    fazlar: [
      { esik: 1, ad: 'Gölge', desenler: ['ciftAtil', 'yelpaze'], araMs: 2300, ayar: { yelpaze: { adet: 4 } } },
      { esik: 0.5, ad: 'Karanlık Akıntı', desenler: ['ciftAtil', 'halka', 'ciftAtil', 'dalga'], araMs: 1900, hiz: 1.3, renk: '#1c2541', ayar: { halka: { adet: 10 } } },
    ] },
  derin_deniz_ejderi: { ad: 'Derin Deniz Ejderi', bolum: 5, seviye: 10, renk: '#00b4d8', can: 2.6, boyut: 1.5, ozel: 'Ateş + su: yanan yelpaze ve ardından su dalgası',
    fazlar: [
      { esik: 1, ad: 'Ateş ve Su', desenler: ['nefes', 'atil'], araMs: 2700 },
      { esik: 0.5, ad: 'Buhar', desenler: ['izBirak', 'nefes', 'halka'], araMs: 2200, hiz: 1.2, renk: '#ff7b2e', ayar: { halka: { adet: 12 } } },
    ] },
};

export const BOLUM_SONU_BOSSLARI = Object.fromEntries(Object.entries(BOSS_TANIMLARI).filter(([, b]) => !b.seviye).map(([id, b]) => [b.bolum, id]));
export const ELIT_BOSSLAR = Object.entries(BOSS_TANIMLARI).filter(([, b]) => b.seviye).map(([id, b]) => ({ id, bolum: b.bolum, seviye: b.seviye }));

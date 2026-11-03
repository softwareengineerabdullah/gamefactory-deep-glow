import { t, tAd } from '../i18n/I18nManager.js';
import { GEM_PAKETLERI } from './GemShopManager.js';

// Meta katmanının varsayılan içeriği. Bir template kendi değerlerini index.js → meta: { ... } ile ezebilir
// (alan alan birleştirilir). Kimlikler (id) template'in oyun içi karşılıklarıyla eşleşir.

export const VARSAYILAN_META = {
  // Kalıcı yükseltmeler — maliyet: taban × carpan^seviye (coin)
  yukseltmeler: {
    damage: { ad: 'Hasar', aciklama: 'Seviye başına +5 hasar', artis: 5, taban: 100, carpan: 1.5, maks: 10 },
    max_hp: { ad: 'Sağlık', aciklama: 'Seviye başına +10 maksimum sağlık', artis: 10, taban: 80, carpan: 1.5, maks: 10 },
    start_bonus: { ad: 'Başlangıç Kartı', aciklama: 'Run başında seviye başına +1 kart', artis: 1, taban: 300, carpan: 2.2, maks: 3 },
  },

  // Koleksiyon — bedel gem; bedel 0 olan başlangıçta açıktır
  karakterler: [
    { id: 'savasci', ad: 'Savaşçı', bedel: 0, nadirlik: 'common' },
    { id: 'okcu', ad: 'Okçu', bedel: 50, nadirlik: 'common' },
    { id: 'buyucu', ad: 'Büyücü', bedel: 100, nadirlik: 'rare' },
    { id: 'ninja', ad: 'Ninja', bedel: 150, nadirlik: 'epic' },
    { id: 'robot', ad: 'Robot', bedel: 250, nadirlik: 'legendary' },
  ],
  silahlar: [
    { id: 'tabanca', ad: 'Tabanca', bedel: 0 },
    { id: 'yay', ad: 'Yay', bedel: 40 },
    { id: 'asa', ad: 'Asa', bedel: 80 },
    { id: 'shuriken', ad: 'Shuriken', bedel: 120 },
    { id: 'lazer', ad: 'Lazer', bedel: 200 },
  ],
  parcaGerekli: 10, // bu kadar karakter parçası toplanınca karakter ücretsiz açılır
  // Karakter temel statları (CharacterManager): { id: { can, hasar, hiz } } — template verir
  karakterStatlari: {},
  // Karaktere özel imza yetenekleri (CharacterManager.imza): { id: { id, etki, sure, cd: [s1, s2, s3], renk } } — template verir
  imzaYetenekleri: {},
  // Silah gelişimi (WeaponManager): tanımlar, füzyonlar, eski kimlik göçü — template verir
  silahTanimlari: {},
  silahFuzyonlari: [],
  silahGocu: {},
  // Harita bölümleri (MapManager): template verir (ör. maps/chapter_1.json …)
  harita: [],

  enerji: { maks: 5, dolumDk: 30, gunlukReklam: 5 },

  // 7 günlük giriş serisi (LoginStreakManager). 7. gün büyük ödül; silah: 'rare' → kilitli rastgele bir silah açılır
  gunluk: [
    { coin: 50 }, { coin: 75 }, { gem: 1 }, { coin: 100 }, { gem: 2 }, { coin: 150 },
    { coin: 500, gem: 5, silah: 'rare' },
  ],

  // Günlük görev havuzu (DailyQuestManager): her gün 3'ü seçilir. olay: EventBus olayı ya da türetilmiş sayaç.
  // ozellik: FTUE'de açılmadan bu görev seçilmez (oyuncunun yapamayacağı görev çıkmasın)
  gunlukGorevHavuzu: [
    { id: 'run_3', ad: '3 run tamamla', olay: 'run_completed', hedef: 3, odul: { coin: 100 }, ikon: 'oyna' },
    { id: 'kill_10', ad: '10 düşman öldür', olay: 'enemy_killed', hedef: 10, odul: { coin: 50 }, ikon: 'kilic' },
    { id: 'boss_1', ad: '1 boss öldür', olay: 'boss_killed', hedef: 1, odul: { coin: 75 }, ikon: 'tac' },
    { id: 'upgrade_2', ad: '2 yükseltme al', olay: 'upgrade_purchased', hedef: 2, odul: { gem: 1 }, ikon: 'ok', ozellik: 'yukselt' },
    { id: 'ad_1', ad: '1 reklam izle', olay: 'ad_watched', hedef: 1, odul: { coin: 30 }, ikon: 'reklam' },
    { id: 'play_5m', ad: '5 dakika oyna', olay: 'play_seconds', hedef: 300, birim: 60, birimAd: 'dk', odul: { coin: 50 }, ikon: 'saat' },
    { id: 'weapon_new', ad: 'Yeni bir silah dene', olay: 'weapon_new', hedef: 1, odul: { gem: 1 }, ikon: 'kilic', ozellik: 'koleksiyon' },
    { id: 'unlock_1', ad: 'Koleksiyondan 1 eşya aç', olay: 'item_unlocked', hedef: 1, odul: { gem: 2 }, ikon: 'sandik', ozellik: 'koleksiyon' },
    { id: 'cards_3', ad: '3 kart seç', olay: 'card_selected', hedef: 3, odul: { coin: 30 }, ikon: 'kart', ozellik: 'kartlar' },
    { id: 'char_1', ad: '1 karakter değiştir', olay: 'character_changed', hedef: 1, odul: { gem: 1 }, ikon: 'karakter', ozellik: 'karakter' },
  ],
  gunlukGorevBonus: { gem: 100 },

  // Haftalık meydan okuma havuzu (WeeklyChallengeManager): her pazartesi sıradaki seçilir (herkeste aynı)
  haftalikMeydan: [
    { id: 'boss_10', ad: 'Bu hafta 10 boss öldür', olay: 'boss_killed', hedef: 10, odul: { gem: 10 }, kozmetik: 'altin_zirh' },
    { id: 'run_20', ad: 'Bu hafta 20 run tamamla', olay: 'run_completed', hedef: 20, odul: { gem: 15 }, kozmetik: 'kizil_pelerin' },
    { id: 'weapons_5', ad: 'Bu hafta 5 farklı silah kullan', olay: 'weapon_distinct', hedef: 5, odul: { gem: 8 }, kozmetik: 'neon_aura' },
    { id: 'kill_50', ad: 'Bu hafta 50 düşman öldür', olay: 'enemy_killed', hedef: 50, odul: { gem: 12 }, kozmetik: 'golge' },
  ],
  // Kozmetikler: renk = karaktere uygulanan ton, aura = karakterin altındaki ışık (oyun nasıl uygulayacağına karar verir)
  kozmetikler: {
    // kategori: aura (varsayılan) · skin · silahIzi · ayakIzi · zafer — kosul: açılma koşulu (CosmeticManager)
    // Haftalık meydan okuma
    altin_zirh: { ad: 'Altın Zırh', renk: 0xffd166, nadirlik: 'rare', kosul: { tur: 'meydan' } },
    kizil_pelerin: { ad: 'Kızıl Pelerin', renk: 0xff7b7b, nadirlik: 'rare', kosul: { tur: 'meydan' } },
    neon_aura: { ad: 'Neon Aura', aura: 0x4cc9f0, nadirlik: 'epic', kosul: { tur: 'meydan' } },
    golge: { ad: 'Gölge', renk: 0x9d8cff, aura: 0x6a00f4, nadirlik: 'epic', kosul: { tur: 'meydan' } },
    // Battle Pass premium (sezon bitse de kalıcı)
    ates_aurasi: { ad: 'Ateş Aurası', aura: 0xff6b35, nadirlik: 'rare', kosul: { tur: 'battlepass', seviye: 5, serit: 'premium' } },
    buz_zirhi: { ad: 'Buz Zırhı', renk: 0x9be7ff, nadirlik: 'epic', kosul: { tur: 'battlepass', seviye: 15, serit: 'premium' } },
    yildiz_tozu: { ad: 'Yıldız Tozu', renk: 0xfff3b0, aura: 0xffd166, nadirlik: 'epic', kosul: { tur: 'battlepass', seviye: 25, serit: 'premium' } },
    efsane_ejder: { ad: 'Efsanevi Ejder', renk: 0xff4d6d, aura: 0xffd166, efsanevi: true, nadirlik: 'legendary', kosul: { tur: 'battlepass', seviye: 30, serit: 'premium' } },
    // Harita: her bölümde 10 yıldız ödülü
    deniz_kopugu: { ad: 'Deniz Köpüğü', renk: 0xbde0fe, aura: 0x4cc9f0, nadirlik: 'common', kosul: { tur: 'bolum', bolum: 1, yildiz: 10 } },
    mercan_zirh: { ad: 'Mercan Zırh', renk: 0xff8fab, nadirlik: 'common', kosul: { tur: 'bolum', bolum: 2, yildiz: 10 } },
    magara_isigi: { ad: 'Mağara Işığı', aura: 0x9d8cff, nadirlik: 'rare', kosul: { tur: 'bolum', bolum: 3, yildiz: 10 } },
    cukur_parlamasi: { ad: 'Çukur Parlaması', renk: 0x5ef2df, aura: 0x00e5cc, nadirlik: 'rare', kosul: { tur: 'bolum', bolum: 4, yildiz: 10 } },
    antik_altin: { ad: 'Antik Altın', renk: 0xffd166, aura: 0xffb703, nadirlik: 'epic', kosul: { tur: 'bolum', bolum: 5, yildiz: 10 } },
    kozmik_isik: { ad: 'Kozmik Işık', renk: 0xc8b6ff, aura: 0x9d8cff, nadirlik: 'epic', kosul: { tur: 'bolum', bolum: 6, yildiz: 10 } },
    zaman_tozu: { ad: 'Zaman Tozu', renk: 0xcaf0f8, aura: 0x9bf6ff, nadirlik: 'epic', kosul: { tur: 'bolum', bolum: 7, yildiz: 10 } },
    atlantis_taci: { ad: 'Atlantis Tacı', renk: 0xffd166, aura: 0xff8fab, efsanevi: true, nadirlik: 'legendary', kosul: { tur: 'bolum', bolum: 8, yildiz: 10 } },
    // Karakter skinleri
    altin_skin: { ad: 'Altın Skin', kategori: 'skin', renk: 0xffd166, parilti: true, nadirlik: 'legendary', kosul: { tur: 'battlepass', seviye: 20, serit: 'premium' } },
    gumus_skin: { ad: 'Gümüş Skin', kategori: 'skin', renk: 0xdfe7ef, nadirlik: 'rare', kosul: { tur: 'yildiz', toplam: 30 } },
    neon_skin: { ad: 'Neon Skin', kategori: 'skin', renk: 0x00f5d4, parilti: true, nadirlik: 'epic', kosul: { tur: 'gacha' } },
    karanlik_skin: { ad: 'Karanlık Skin', kategori: 'skin', renk: 0x6c5b8a, nadirlik: 'epic', kosul: { tur: 'yildiz', toplam: 90 } },
    // Silah efektleri (mermi izi)
    ates_izi: { ad: 'Ateş İzi', kategori: 'silahIzi', renk: 0xff7b2e, doku: 'fire', nadirlik: 'common', kosul: { tur: 'yildiz', toplam: 15 } },
    buz_izi: { ad: 'Buz İzi', kategori: 'silahIzi', renk: 0x9be7ff, doku: 'spark', nadirlik: 'rare', kosul: { tur: 'battlepass', seviye: 12, serit: 'ucretsiz' } },
    zehir_izi: { ad: 'Zehir İzi', kategori: 'silahIzi', renk: 0x9ef01a, doku: 'smoke', nadirlik: 'rare', kosul: { tur: 'gacha' } },
    yildiz_izi: { ad: 'Yıldız İzi', kategori: 'silahIzi', renk: 0xffd166, doku: 'star', nadirlik: 'epic', kosul: { tur: 'yildiz', toplam: 60 } },
    // Ayak izleri
    dalga_izi: { ad: 'Dalga', kategori: 'ayakIzi', renk: 0x4cc9f0, nadirlik: 'common', kosul: { tur: 'battlepass', seviye: 6, serit: 'ucretsiz' } },
    kum_izi: { ad: 'Kum', kategori: 'ayakIzi', renk: 0xe9c46a, nadirlik: 'common', kosul: { tur: 'gacha' } },
    mercan_izi: { ad: 'Mercan', kategori: 'ayakIzi', renk: 0xff8fab, nadirlik: 'rare', kosul: { tur: 'yildiz', toplam: 45 } },
    kopuk_izi: { ad: 'Köpük', kategori: 'ayakIzi', renk: 0xffffff, nadirlik: 'epic', kosul: { tur: 'battlepass', seviye: 24, serit: 'ucretsiz' } },
    // Zafer efektleri (bölge temizlenince)
    konfeti: { ad: 'Konfeti', kategori: 'zafer', renk: 0xffc83d, nadirlik: 'common', kosul: { tur: 'yildiz', toplam: 10 } },
    balon: { ad: 'Balon', kategori: 'zafer', renk: 0xff6b9d, nadirlik: 'rare', kosul: { tur: 'gacha' } },
    yildiz_yagmuru: { ad: 'Yıldız Yağmuru', kategori: 'zafer', renk: 0xffd166, nadirlik: 'epic', kosul: { tur: 'battlepass', seviye: 18, serit: 'premium' } },
    tsunami_zafer: { ad: 'Tsunami', kategori: 'zafer', renk: 0x00b4d8, nadirlik: 'legendary', kosul: { tur: 'yildiz', toplam: 120 } },
  },

  // 2+ gün gelmeyen oyuncuya "Seni özledik" hediyesi
  geriDonusHediye: { coin: 200, gem: 2 },

  // Battle Pass (BattlePassManager): 30 günlük sezon, 30 seviye. Seviye n için gereken XP: taban + artis × (n − 1)
  battlePass: {
    seviye: 30, sezonGun: 30, uyariGun: 3,
    esik: { taban: 100, artis: 50 },
    xp: { run: 50, boss: 30, gorev: 40, haftalik: 100 },
    // Ücretsiz ray: her seviye 100 coin (5'in katlarında 200), çift seviyelerde +1 gem → toplam 3500 coin + 15 gem
    // Premium ray: tek seviyeler 500 coin, çiftler 5 gem; 5/15/25 kozmetik, 10: 10 karakter parçası, 30: büyük ödül
    kozmetik: { 5: 'ates_aurasi', 15: 'buz_zirhi', 18: 'yildiz_yagmuru', 20: 'altin_skin', 25: 'yildiz_tozu' },
    ucretsizKozmetik: { 6: 'dalga_izi', 12: 'buz_izi', 24: 'kopuk_izi' },
    ekipman: { 8: 'epic', 16: 'epic', 24: 'legendary' }, // premium ray: ekipman nadirliği
    parcaSeviye: { 10: 10 },
    buyukOdul: { coin: 2000, gem: 20, kozmetik: 'efsane_ejder' },
  },

  // Başlangıç paketi (StarterPackManager): ilk açılıştan itibaren 72 saat, tek seferlik
  starterPaket: { sureSaat: 72, odul: { coin: 500, gem: 10 }, silah: 'rare', coin2xGun: 3 },

  // Gem mağazası paketleri: core/meta/GemShopManager.js (GEM_PAKETLERI). Template kendi listesini verebilir.
  gemPaketleri: GEM_PAKETLERI,
  // Mağaza ekranı renkleri (template theme.json → magaza ile ezilebilir)
  magazaRenk: { zemin: '#0A1929', kenar: '#00E5CC', bonus: '#FF6B9D', fiyat: '#E8F4F8', altin: '#FFC83D' },

  // Ödüllü reklam teklifleri — günlük sınırlar
  limitler: { daily_chest: 1, spin_wheel: 3 },
  sandik: [ // günlük sandık: ağırlıklı rastgele
    { odul: { coin: 150 }, agirlik: 40 }, { odul: { coin: 300 }, agirlik: 25 },
    { odul: { gem: 5 }, agirlik: 20 }, { odul: { gem: 15 }, agirlik: 10 }, { odul: { parca: 3 }, agirlik: 5 },
  ],
  gorevler: {
    gunluk: [
      { id: 'g_run', tur: 'run', ad: '3 run tamamla', hedef: 3, odul: { coin: 100 } },
      { id: 'g_oldur', tur: 'oldur', ad: '10 düşman öldür', hedef: 10, odul: { coin: 50 } },
      { id: 'g_boss', tur: 'boss', ad: '1 boss öldür', hedef: 1, odul: { coin: 75 } },
    ],
    gunlukBonus: { gem: 100 },
    haftalik: [
      { id: 'h_run', tur: 'run', ad: '15 run tamamla', hedef: 15, odul: { gem: 40 } },
      { id: 'h_oldur', tur: 'oldur', ad: '1000 düşman öldür', hedef: 1000, odul: { gem: 40 } },
      { id: 'h_boss', tur: 'boss', ad: '7 boss öldür', hedef: 7, odul: { gem: 60 } },
    ],
    haftalikBonus: { gem: 150 },
  },
  gacha: {
    // 4 sandık: parca = karakter parçası · karakter / silah / ekipman = olasılık (1 = garantili) · pity = garanti eşiği
    sandiklar: {
      common: { para: 'coin', bedel: 500, parca: 1, karakter: 0.10, silah: 0.20, ekipman: 0, ekipmanNadirlik: 'common', pity: 10 },
      rare: { para: 'gem', bedel: 50, parca: 5, karakter: 0.30, silah: 0.40, ekipman: 0.15, ekipmanNadirlik: 'rare', pity: 10 },
      epic: { para: 'gem', bedel: 150, parca: 15, karakter: 0.50, silah: 0.60, ekipman: 0.30, ekipmanNadirlik: 'epic', pity: 10 },
      legendary: { para: 'gem', bedel: 500, parca: 50, karakter: 1, silah: 1, ekipman: 0.50, ekipmanNadirlik: 'legendary', pity: 5 },
    },
    bedel: 100,
    havuz: [
      { odul: { coin: 300 }, agirlik: 40 }, { odul: { gem: 20 }, agirlik: 20 }, { odul: { parca: [5, 10] }, agirlik: 13 }, { odul: { silahParca: [5, 10] }, agirlik: 12 }, { odul: { kozmetik: 'gacha' }, agirlik: 6 },
      { odul: { coin: 1000 }, agirlik: 10 }, { odul: { silah: true }, agirlik: 5 },
    ],
  },
  cark: [ // çarkıfelek dilimleri (sırası çarkta görünen sıradır)
    { odul: { coin: 50 }, agirlik: 30 }, { odul: { gem: 3 }, agirlik: 12 }, { odul: { coin: 100 }, agirlik: 25 },
    { odul: { enerji: 1 }, agirlik: 10 }, { odul: { coin: 250 }, agirlik: 12 }, { odul: { gem: 10 }, agirlik: 5 },
    { odul: { coin: 500 }, agirlik: 4 }, { odul: { gem: 25 }, agirlik: 2 },
  ],
};

// Template'in meta ayarını varsayılanlarla birleştirir (dizi ve nesneler bütün olarak ezilir).
export function metaIcerik(templateMeta = {}) {
  return { ...VARSAYILAN_META, ...templateMeta };
}

// Ödül nesnesini okunur metne çevirir: { coin: 100, gem: 5 } → "100 coin · 5 gem"
export function odulMetni(o = {}) {
  const p = [];
  if (o.coin) p.push(`${o.coin} ${t('cur.coin')}`);
  if (o.gem) p.push(`${o.gem} ${t('cur.gem')}`);
  if (o.enerji) p.push(`${o.enerji} ${t('cur.energy')}`);
  if (o.parca) p.push(`${o.parca} ${t('cur.shard')}`);
  if (o.kozmetik) p.push(t('bp.cosmetic'));
  if (o.ekipman) p.push(t('eq.reward', { r: t(`rarity.${o.ekipman}`) }));
  if (o.silah) p.push(typeof o.silah === 'string' ? t('cur.unlocked', { name: tAd('weapon', o.silahId, o.silah) }) : t('cur.rareWeapon'));
  return p.join(' · ');
}

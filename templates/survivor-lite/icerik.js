// Survivor Lite oyun içeriği. Kimlikler core/meta koleksiyonuyla aynıdır (savasci, tabanca, ...).

export const KARAKTERLER = {
  savasci: { ad: 'Savaşçı', can: 120, hiz: 250, renk: 0x4cc9f0, ozellik: 'Dengeli', etki: {} },
  okcu: { ad: 'Okçu', can: 90, hiz: 290, renk: 0x3bb273, ozellik: '+%15 ateş hızı', etki: { atesHizi: 0.15 } },
  buyucu: { ad: 'Büyücü', can: 80, hiz: 240, renk: 0x9b5de5, ozellik: '+%25 hasar', etki: { hasarCarpan: 0.25 } },
  ninja: { ad: 'Ninja', can: 85, hiz: 330, renk: 0xf72585, ozellik: 'Geniş XP mıknatısı', etki: { miknatis: 0.6 } },
  robot: { ad: 'Robot', can: 170, hiz: 215, renk: 0xadb5bd, ozellik: '%20 az hasar alır', etki: { zirh: 0.2 } },
  // Deniz kadrosu. etki: coinCarpan · xpCarpan · suHasar / atesHasar (silah el'ine göre) · yavaslatSure · yakinHasar (koni silahlar)
  // anim: run içindeki kendine özgü hareket (salla · nabiz · suzul · yalpala · kiskac · dalga)
  denizci: { ad: 'Denizci', can: 115, hiz: 255, renk: 0x4cc9f0, ozellik: '+%10 coin', etki: { coinCarpan: 0.10 }, anim: 'salla' },
  balikci: { ad: 'Balıkçı', can: 110, hiz: 250, renk: 0x90be6d, ozellik: '+%15 XP', etki: { xpCarpan: 0.15 }, anim: 'salla' },
  deniz_kizi: { ad: 'Deniz Kızı', can: 95, hiz: 280, renk: 0x8be9ff, ozellik: 'Su hasarı +%20, yavaşlatma +%30', etki: { suHasar: 0.20, yavaslatSure: 0.30 }, anim: 'suzul' },
  yosun_adam: { ad: 'Yosun Adam', can: 175, hiz: 205, renk: 0x52b788, ozellik: '+%20 sağlık, yavaş ama dayanıklı', etki: { canCarpan: 0.20 }, anim: 'yalpala' },
  yengec_adam: { ad: 'Yengeç Adam', can: 150, hiz: 230, renk: 0xff7b54, ozellik: '+%30 zırh, yakın dövüş +%25', etki: { zirh: 0.30, yakinHasar: 0.25 }, anim: 'kiskac' },
  ahtapot: { ad: 'Ahtapot', can: 120, hiz: 245, renk: 0xc77dff, ozellik: '8 kollu saldırı (yakın alan)', etki: { ahtapotKol: true }, anim: 'nabiz' },
  deniz_ejderi: { ad: 'Deniz Ejderi', can: 140, hiz: 270, renk: 0x00e5cc, ozellik: 'Ateş + su hasarı +%15', etki: { atesHasar: 0.15, suHasar: 0.15 }, anim: 'dalga' },
};

// Silahlar. tur: mermi (en yakına ateş) · yorunge (karakterin etrafında döner) · zincir (yıldırım: anında, düşmandan düşmana)
//   bulut (hedefte zehir bulutu) · delik (hedefte düşmanları çeken kara delik)
// Gelişim (core/meta/WeaponManager): seviye 1-20 (+%10 hasar, +%5 ateş hızı / seviye), 5/10/15/20'de evrim (+%20 hasar / evrim).
// evrimler[i]: i+1. evrimin etkisi — gorsel (renk/ölçek), carp (çarpan), ekle (toplama), ata (yeni özellik).
// Eski kimlikler (yay, asa, lazer) kayıtta yeni silahlara taşınır: SILAH_GOCU.
export const SILAHLAR = {
  tabanca: { ad: 'Tabanca', nadirlik: 'common', tur: 'mermi', hasar: 12, beklemeMs: 480, hiz: 900, menzil: 620, doku: 'sl-mermi', renk: 0xffd166,
    evrimler: [
      { gorsel: { renk: 0xffe08a, olcek: 1.1 } },
      { gorsel: { renk: 0xffc83d, olcek: 1.2 }, ekle: { delme: 1 } },
      { gorsel: { renk: 0xff9f1c, olcek: 1.3 }, ata: { alan: 45 } },
      { gorsel: { renk: 0xff6b6b, olcek: 1.45 }, ata: { coklu: 3 } },
    ] },
  bumerang: { ad: 'Bumerang', nadirlik: 'common', tur: 'yorunge', hasar: 12, adet: 1, yaricap: 120, donus: 3.4, vurusAraMs: 380, menzil: 140, doku: 'sl-shuriken', renk: 0xe0e1dd,
    evrimler: [
      { gorsel: { renk: 0xffd166, olcek: 1.15 }, ekle: { adet: 1 } },                              // çift bumerang
      { gorsel: { renk: 0xffc83d, olcek: 1.2 }, carp: { donus: 1.5 } },                             // dönüş hızı +%50
      { gorsel: { renk: 0x4cc9f0, olcek: 1.3 }, ata: { gidipGel: true }, carp: { vurusAraMs: 0.6 } }, // gidip gelir, dönüşte de vurur
      { gorsel: { renk: 0xff4d8d, olcek: 1.45 }, ekle: { adet: 2 }, ata: { patlama: 50 } },         // 4 bumerang + patlama
    ] },
  alev_topu: { el: 'ates', ad: 'Alev Topu', nadirlik: 'common', tur: 'mermi', hasar: 30, beklemeMs: 1250, hiz: 480, menzil: 600, alan: 80, doku: 'sl-kure', renk: 0xff7b2e,
    evrimler: [
      { gorsel: { renk: 0xff9f1c, olcek: 1.15 }, ata: { iz: { dps: 8, sureMs: 1500 } } },          // alev izi
      { gorsel: { renk: 0xff6b1c, olcek: 1.25 }, carp: { alan: 1.5 } },                            // patlama alanı +%50
      { gorsel: { renk: 0xff4d2e, olcek: 1.35 }, ata: { yanma: { dps: 10, sureMs: 2500 } } },       // yanma (DoT)
      { gorsel: { renk: 0xffe08a, olcek: 1.5 }, ata: { meteor: 3 } },                              // meteor yağmuru: 3 hedefe aynı anda
    ] },
  buz_oku: { el: 'su', ad: 'Buz Oku', nadirlik: 'rare', tur: 'mermi', hasar: 16, beklemeMs: 820, hiz: 1150, menzil: 760, delme: 2, doku: 'sl-ok', renk: 0x9be7ff,
    yavaslat: { oran: 0.5, sureMs: 1500 },
    evrimler: [
      { gorsel: { renk: 0xbde0fe, olcek: 1.15 }, ata: { yavaslat: { oran: 0.5, sureMs: 2250 } } },  // yavaşlatma süresi +%50
      { gorsel: { renk: 0x8be9ff, olcek: 1.2 }, ata: { dondur: { sans: 0.2, sureMs: 1200 } } },     // %20 donma
      { gorsel: { renk: 0x4cc9f0, olcek: 1.3 }, ata: { donukPatlar: 70 } },                         // donmuş düşman ölünce patlar
      { gorsel: { renk: 0xe0fbff, olcek: 1.45 }, ata: { firtina: 4 } },                             // her 4. atışta buz fırtınası (ekran)
    ] },
  yildirim: { ad: 'Yıldırım', nadirlik: 'rare', tur: 'zincir', hasar: 22, beklemeMs: 1100, menzil: 560, zincirAdet: 2, doku: 'sl-lazer', renk: 0x8be9ff,
    evrimler: [
      { gorsel: { renk: 0xbde0fe, olcek: 1.1 }, ekle: { zincirAdet: 1 } },                          // 2 düşmana atlar
      { gorsel: { renk: 0xffe066, olcek: 1.2 }, ekle: { zincirAdet: 1 } },                          // 3 düşmana atlar
      { gorsel: { renk: 0xffd166, olcek: 1.3 }, ata: { sok: { sans: 0.2, sureMs: 1500 } } },        // %20 şok: saldıramaz
      { gorsel: { renk: 0xffffff, olcek: 1.45 }, ekle: { zincirAdet: 2 } },                         // zincirleme fırtına: 5 düşmana atlar
    ] },
  zehir_bulutu: { ad: 'Zehir Bulutu', nadirlik: 'epic', tur: 'bulut', hasar: 14, beklemeMs: 2600, menzil: 520, yaricap: 90, sureMs: 3000, bulutAdet: 1, doku: 'sl-kure', renk: 0x7bd36f,
    evrimler: [
      { gorsel: { renk: 0x9ef01a, olcek: 1.1 }, carp: { yaricap: 1.3 } },                           // alan +%30
      { gorsel: { renk: 0x70e000, olcek: 1.2 }, carp: { hasar: 1.5 } },                             // zehir hasarı +%50
      { gorsel: { renk: 0x38b000, olcek: 1.3 }, ata: { zehir: { dps: 6, sureMs: 3000 }, yayilir: true } }, // zehir düşmandan düşmana yayılır
      { gorsel: { renk: 0xc77dff, olcek: 1.4 }, ata: { ekran: true } },                            // ölümcül bulut: ekranı kaplar
    ] },
  kara_delik: { ad: 'Kara Delik', nadirlik: 'legendary', tur: 'delik', hasar: 10, beklemeMs: 4200, menzil: 560, yaricap: 150, sureMs: 2500, cekim: 140, doku: 'sl-kure', renk: 0x7b2cbf,
    evrimler: [
      { gorsel: { renk: 0x9d4edd, olcek: 1.1 }, carp: { cekim: 1.5 } },                             // çekim +%50
      { gorsel: { renk: 0x5a189a, olcek: 1.2 }, carp: { hasar: 2.2 } },                             // çekilen düşmanlar hasar alır
      { gorsel: { renk: 0x3c096c, olcek: 1.3 }, ata: { cokus: 120 } },                              // çekim bitince patlama
      { gorsel: { renk: 0xff006e, olcek: 1.45 }, ata: { ekran: true }, carp: { cekim: 1.3 } },      // süper kütleçekim: tüm ekranı çeker
    ] },
  // ---- 12 yeni silah. Yeni türler: koni (önündeki yayı vurur: yaba, ses dalgası, ejder nefesi) · aura (etrafında alan)
  //      kiyamet (uzun bekleme, ekrandaki herkese hasar). el: su / ates / yakin → karakter bonusları
  tas_atici: { ad: 'Taş Atıcı', nadirlik: 'common', tur: 'mermi', hasar: 40, beklemeMs: 1400, hiz: 700, menzil: 640, doku: 'sl-kure', renk: 0xb7a99a,
    evrimler: [
      { gorsel: { renk: 0xd6ccc2, olcek: 1.15 }, carp: { hiz: 1.3 } },                    // hızlı taş
      { gorsel: { renk: 0xa8dadc, olcek: 1.25 }, ata: { sersemlet: 400 } },               // sersemletici taş
      { gorsel: { renk: 0xffb703, olcek: 1.35 }, ata: { alan: 70 } },                     // kaya patlaması
      { gorsel: { renk: 0xff4d6d, olcek: 1.5 }, ata: { coklu: 3 } },                      // taş yağmuru
    ] },
  uc_disli_yaba: { el: 'yakin', ad: 'Üç Dişli Yaba', nadirlik: 'common', tur: 'koni', hasar: 22, beklemeMs: 900, menzil: 170, koniMenzil: 150, koniAci: 100, itme: 1, doku: 'sl-kure', renk: 0xffd166,
    evrimler: [
      { gorsel: { renk: 0xffe08a, olcek: 1.15 }, ekle: { koniAci: 30 } },                 // geniş savuruş
      { gorsel: { renk: 0xffc83d, olcek: 1.25 }, carp: { itme: 1.8 } },                   // savurma itişi
      { gorsel: { renk: 0x4cc9f0, olcek: 1.35 }, ekle: { koniMenzil: 60, menzil: 60 } },  // uzun yaba
      { gorsel: { renk: 0xff4d8d, olcek: 1.5 }, ata: { ciftVurus: true } },               // çift saplama
    ] },
  balik_kilcigi: { ad: 'Balık Kılçığı', nadirlik: 'common', tur: 'mermi', hasar: 6, beklemeMs: 320, hiz: 1300, menzil: 560, coklu: 3, delme: 1, doku: 'sl-ok', renk: 0xe0fbfc,
    evrimler: [
      { gorsel: { renk: 0xbde0fe, olcek: 1.1 }, ata: { coklu: 5 } },                      // beşli atış
      { gorsel: { renk: 0x8be9ff, olcek: 1.2 }, ekle: { delme: 1 } },                     // delici kılçık
      { gorsel: { renk: 0x9ef01a, olcek: 1.3 }, ata: { zehir: { dps: 4, sureMs: 2500 } } }, // zehirli kılçık
      { gorsel: { renk: 0xffffff, olcek: 1.4 }, carp: { beklemeMs: 0.6 } },               // kılçık fırtınası
    ] },
  asit_siringasi: { ad: 'Asit Şırıngası', nadirlik: 'rare', tur: 'mermi', hasar: 14, beklemeMs: 900, hiz: 900, menzil: 620, doku: 'sl-ok', renk: 0xb5e48c,
    zehir: { dps: 8, sureMs: 3000 }, yavaslat: { oran: 0.6, sureMs: 1500 },
    evrimler: [
      { gorsel: { renk: 0x99d98c, olcek: 1.15 }, ata: { zehir: { dps: 13, sureMs: 3000 } } }, // güçlü asit
      { gorsel: { renk: 0x76c893, olcek: 1.25 }, ata: { alan: 55 } },                         // asit sıçraması
      { gorsel: { renk: 0x52b69a, olcek: 1.35 }, ata: { yayilir: true } },                    // yayılan asit
      { gorsel: { renk: 0xd9ed92, olcek: 1.5 }, ata: { coklu: 3 } },                          // üçlü şırınga
    ] },
  cift_bumerang: { ad: 'Çift Bumerang', nadirlik: 'rare', tur: 'yorunge', hasar: 12, adet: 2, yaricap: 150, donus: 3.8, vurusAraMs: 340, menzil: 170, doku: 'sl-shuriken', renk: 0x90e0ef,
    evrimler: [
      { gorsel: { renk: 0xade8f4, olcek: 1.15 }, carp: { donus: 1.3 } },                  // hızlı dönüş
      { gorsel: { renk: 0x48cae4, olcek: 1.25 }, ata: { gidipGel: true } },               // gidip gelme
      { gorsel: { renk: 0x0096c7, olcek: 1.35 }, ekle: { adet: 2 } },                     // dörtlü
      { gorsel: { renk: 0xff9f1c, olcek: 1.5 }, ata: { patlama: 60, yanma: { dps: 8, sureMs: 2000 } } }, // alevli bumeranglar
    ] },
  su_tabancasi: { el: 'su', ad: 'Su Tabancası', nadirlik: 'rare', tur: 'mermi', hasar: 8, beklemeMs: 200, hiz: 1100, menzil: 520, itme: 2.5, doku: 'sl-mermi', renk: 0x4cc9f0,
    evrimler: [
      { gorsel: { renk: 0x90e0ef, olcek: 1.15 }, carp: { itme: 1.5 } },                   // basınçlı su
      { gorsel: { renk: 0x48cae4, olcek: 1.25 }, ata: { yavaslat: { oran: 0.6, sureMs: 1200 } } }, // ıslak düşman yavaşlar
      { gorsel: { renk: 0x00b4d8, olcek: 1.35 }, ekle: { delme: 2 } },                    // tazyik: delip geçer
      { gorsel: { renk: 0xcaf0f8, olcek: 1.5 }, ata: { coklu: 3 } },                      // hortum
    ] },
  lav_firlatici: { el: 'ates', ad: 'Lav Fırlatıcı', nadirlik: 'epic', tur: 'mermi', hasar: 34, beklemeMs: 1500, hiz: 520, menzil: 600, alan: 90, doku: 'sl-kure', renk: 0xff5400,
    yanma: { dps: 10, sureMs: 3000 },
    evrimler: [
      { gorsel: { renk: 0xff6d00, olcek: 1.15 }, carp: { alan: 1.3 } },                   // geniş patlama
      { gorsel: { renk: 0xff8500, olcek: 1.25 }, ata: { lavHavuzu: { dps: 14, sureMs: 2500 } } }, // lav havuzu
      { gorsel: { renk: 0xff9e00, olcek: 1.35 }, ata: { yanma: { dps: 18, sureMs: 3000 } } },     // eriten lav
      { gorsel: { renk: 0xffd60a, olcek: 1.5 }, ata: { meteor: 3 } },                     // volkan: 3 hedef
    ] },
  ses_dalgasi: { el: 'yakin', ad: 'Ses Dalgası', nadirlik: 'epic', tur: 'koni', hasar: 18, beklemeMs: 1600, menzil: 280, koniMenzil: 260, koniAci: 70, itme: 3, sersemlet: 600, doku: 'sl-kure', renk: 0xc77dff,
    evrimler: [
      { gorsel: { renk: 0xd0a2f7, olcek: 1.15 }, ekle: { koniAci: 30 } },                 // geniş dalga
      { gorsel: { renk: 0xb76ef0, olcek: 1.25 }, ata: { sersemlet: 1000 } },              // uzun sersemletme
      { gorsel: { renk: 0x9d4edd, olcek: 1.35 }, ekle: { koniMenzil: 100, menzil: 100 } }, // uzak yankı
      { gorsel: { renk: 0xffffff, olcek: 1.5 }, ata: { cevre: true } },                   // şok dalgası: 360°
    ] },
  mercan_mizragi: { el: 'su', ad: 'Mercan Mızrağı', nadirlik: 'epic', tur: 'mermi', hasar: 28, beklemeMs: 1100, hiz: 1000, menzil: 760, delme: 4, doku: 'sl-ok', renk: 0xff8fab,
    evrimler: [
      { gorsel: { renk: 0xffb3c6, olcek: 1.15 }, ekle: { delme: 2 } },                    // daha derin
      { gorsel: { renk: 0xff758f, olcek: 1.25 }, ata: { zehir: { dps: 8, sureMs: 2500 } } }, // mercan dikeni
      { gorsel: { renk: 0xff4d6d, olcek: 1.35 }, ata: { delPatla: 55 } },                 // her delişte patlar
      { gorsel: { renk: 0xffd6e0, olcek: 1.5 }, ata: { coklu: 3 } },                      // mızrak yağmuru
    ] },
  zaman_bukumu: { ad: 'Zaman Bükümü', nadirlik: 'legendary', tur: 'aura', hasar: 6, menzil: 220, yaricap: 220, yavaslatOran: 0.5, doku: 'sl-kure', renk: 0x9bf6ff,
    evrimler: [
      { gorsel: { renk: 0xa0c4ff, olcek: 1.1 }, carp: { yaricap: 1.3 } },                 // geniş alan
      { gorsel: { renk: 0xbdb2ff, olcek: 1.2 }, ata: { dondur: { sans: 0.08, sureMs: 1000 } } }, // zaman donması
      { gorsel: { renk: 0xcaffbf, olcek: 1.3 }, carp: { hasar: 2 } },                      // zaman aşınması
      { gorsel: { renk: 0xffffff, olcek: 1.45 }, ata: { zamanDur: 12000 } },              // zamanı durdur: 12 sn'de bir 2 sn
    ] },
  kiyamet: { el: 'ates', ad: 'Kıyamet', nadirlik: 'legendary', tur: 'kiyamet', hasar: 400, beklemeMs: 30000, menzil: 9999, doku: 'sl-kure', renk: 0xff006e,
    evrimler: [
      { gorsel: { renk: 0xff4d6d, olcek: 1.1 }, carp: { beklemeMs: 0.85 } },              // daha sık
      { gorsel: { renk: 0xff006e, olcek: 1.2 }, carp: { hasar: 1.5 } },                   // yıkım
      { gorsel: { renk: 0xff7b00, olcek: 1.3 }, ata: { yanma: { dps: 20, sureMs: 3000 } } }, // kül yağmuru
      { gorsel: { renk: 0xffffff, olcek: 1.45 }, carp: { beklemeMs: 0.7 } },              // son gün
    ] },
  deniz_ejderi_nefesi: { el: 'ates su yakin', ad: 'Deniz Ejderi Nefesi', nadirlik: 'legendary', tur: 'koni', hasar: 9, beklemeMs: 160, menzil: 260, koniMenzil: 240, koniAci: 55, nefes: true, doku: 'sl-kure', renk: 0x00e5cc,
    evrimler: [
      { gorsel: { renk: 0x5ef2df, olcek: 1.15 }, ekle: { koniAci: 15 } },                 // geniş koni
      { gorsel: { renk: 0xff9f1c, olcek: 1.25 }, ata: { yanma: { dps: 10, sureMs: 2000 } } }, // ateşli nefes
      { gorsel: { renk: 0x00bbf9, olcek: 1.35 }, ekle: { koniMenzil: 80, menzil: 80 } },  // uzun nefes
      { gorsel: { renk: 0xffffff, olcek: 1.5 }, ata: { yavaslat: { oran: 0.5, sureMs: 1500 } }, carp: { hasar: 1.3 } }, // buhar fırtınası
    ] },
  // Füzyon silahları (iki sv 15+ silah birleşince açılır)
  // Füzyon = iki silahın en iyi özellikleri: dönen + yakan · zincir + donduran · çeken + zehirleyen
  alev_bumerangi: { el: 'ates', ad: 'Alev Bumerangı', nadirlik: 'legendary', tur: 'yorunge', hasar: 22, adet: 3, yaricap: 135, donus: 4.2, vurusAraMs: 300, menzil: 150, doku: 'sl-shuriken', renk: 0xff7b2e,
    yanma: { dps: 12, sureMs: 2500 }, gidipGel: true, patlama: 40, gorsel: { renk: 0xff7b2e, olcek: 1.3 }, fuzyon: true, evrimler: [] },
  buz_firtinasi: { el: 'su', ad: 'Buz Fırtınası', nadirlik: 'legendary', tur: 'zincir', hasar: 30, beklemeMs: 950, menzil: 600, zincirAdet: 5, doku: 'sl-lazer', renk: 0x9be7ff,
    yavaslat: { oran: 0.4, sureMs: 2000 }, dondur: { sans: 0.25, sureMs: 1200 }, donukPatlar: 60, gorsel: { renk: 0x9be7ff, olcek: 1.3 }, fuzyon: true, evrimler: [] },
  kara_zehir: { ad: 'Kara Zehir', nadirlik: 'legendary', tur: 'delik', hasar: 24, beklemeMs: 3600, menzil: 560, yaricap: 175, sureMs: 3000, cekim: 180, doku: 'sl-kure', renk: 0x6a994e,
    zehir: { dps: 10, sureMs: 3500 }, yayilir: true, gorsel: { renk: 0x6a994e, olcek: 1.3 }, fuzyon: true, evrimler: [] },
};
export const SILAH_FUZYONLARI = [
  { a: 'bumerang', b: 'alev_topu', sonuc: 'alev_bumerangi' },
  { a: 'buz_oku', b: 'yildirim', sonuc: 'buz_firtinasi' },
  { a: 'zehir_bulutu', b: 'kara_delik', sonuc: 'kara_zehir' },
];
export const SILAH_GOCU = { yay: 'buz_oku', asa: 'alev_topu', lazer: 'yildirim', shuriken: 'bumerang' };

export const DUSMANLAR = {
  zombi: { can: 22, hiz: 85, hasar: 10, yaricap: 22, xp: 2, doku: 'sl-zombi' },
  yarasa: { can: 9, hiz: 150, hasar: 6, yaricap: 16, xp: 1, doku: 'sl-yarasa' },
  golem: { can: 75, hiz: 58, hasar: 18, yaricap: 32, xp: 5, doku: 'sl-golem' },
};

export const BOSS = { can: 1300, hiz: 72, hasar: 28, yaricap: 70, atilmaHiz: 430, atilmaAraMs: 4200, doku: 'sl-boss' };

// Seviye atlayınca çıkan kartlar. "yeni silah" yalnızca koleksiyonda açık ve henüz taşınmayan silahlardan gelir.
export const KARTLAR = {
  hasar: { ad: 'Hasar +', aciklama: 'Tüm silahlar %20 daha güçlü', renk: 0xe84855 },
  atesHizi: { ad: 'Ateş Hızı +', aciklama: 'Silahlar %15 daha sık ateş eder', renk: 0xffc83d },
  yeniSilah: { ad: 'Yeni Silah', aciklama: '', renk: 0x9b5de5 },
  silahYukselt: { ad: 'Silah Yükselt', aciklama: '', renk: 0xff9f1c },
  fuzyonDene: { ad: 'Fusion Dene', aciklama: '', renk: 0xc77dff },
  can: { ad: 'Sağlık +', aciklama: '+20 maksimum sağlık ve tam iyileşme', renk: 0x3bb273 },
  hiz: { ad: 'Hareket +', aciklama: '%10 daha hızlı koşarsın', renk: 0x4cc9f0 },
  miknatis: { ad: 'Mıknatıs +', aciklama: 'XP\'yi %40 daha uzaktan çekersin', renk: 0x23a6d5 },
  bahis: { ad: 'Riskli Anlaşma', aciklama: '60 sn: %40 daha çok düşman, %60 daha çok XP ve coin', renk: 0xff4d6d },
};

export const MAKS_SILAH = 2; // run içinde ana + ikincil silah

import { EventBus } from '../EventBus.js';

// Harita: bölümler × seviyeler (Survivor Lite: 5 × 20). Bölüm verisi template'ten gelir
// (template index.js → meta.harita: [chapter_1.json, …]). Her seviye: sure, carpan, düşmanlar, boss, yıldız koşulları.
//   bolumler() · seviyeler(bolum) · seviye(bolum, index) · acikMi(bolum, index) · siradaki()
//   tamamla(bolum, index, { kazandi, sureSn, alinanHasar }) → { yildiz, onceki, yeniRekor, bolumTamamlandi, oduller }
// Açılma: 1-1 açık; her seviye bir öncekini tamamlayınca, bölümün 1. seviyesi önceki bölüm bitince açılır.
// Yıldızlar: 1 = tamamla · 2 = koşuldaki süreden kısa bitir · 3 = koşuldaki hasardan az al
// Bölüm yıldız ödülleri (otomatik verilir): 10 ★ kozmetik · 30 ★ silah · 50 ★ karakter parçası · 60 ★ bölüm sonu ödülü

export const YILDIZ_ODULLERI = [
  { esik: 10, tur: 'kozmetik' },
  { esik: 30, tur: 'silah' },
  { esik: 50, tur: 'parca', miktar: 10 },
  { esik: 60, tur: 'bolumSonu', odul: { coin: 2000, gem: 50 } },
];

export class MapManager {
  constructor({ save, analytics, bolumler = [], para, koleksiyon, karakter, kozmetik }) {
    Object.assign(this, { save, analytics, para, koleksiyon, karakter, kozmetik });
    this.liste = [...bolumler].sort((a, b) => a.no - b.no);
  }

  #v() { return this.save.oku('meta:harita', { yildiz: {}, odul: {}, hepsiAcik: false }); }
  #yaz(v) { this.save.yaz('meta:harita', v); }
  #anahtar(b, i) { return `${b}-${i}`; }

  varMi() { return this.liste.length > 0; }
  bolumSayisi() { return this.liste.length; }
  bolum(no) { return this.liste.find((b) => b.no === no); }
  seviye(no, index) { return this.bolum(no)?.seviyeler.find((s) => s.index === index); }
  yildiz(no, index) { return this.#v().yildiz[this.#anahtar(no, index)] ?? 0; }
  tamamlandi(no, index) { return this.yildiz(no, index) > 0; }
  bolumTamamMi(no) { const b = this.bolum(no); return Boolean(b) && this.tamamlandi(no, b.seviyeler.length); }
  bolumYildizi(no) { return (this.bolum(no)?.seviyeler ?? []).reduce((t, s) => t + this.yildiz(no, s.index), 0); }
  toplamYildiz() { return this.liste.reduce((t, b) => t + this.bolumYildizi(b.no), 0); }

  acikMi(no, index) {
    if (!this.seviye(no, index)) return false;
    if (this.#v().hepsiAcik) return true;
    if (index > 1) return this.tamamlandi(no, index - 1);
    return no === this.liste[0]?.no || this.bolumTamamMi(no - 1);
  }
  bolumAcikMi(no) { return this.acikMi(no, 1); }

  bolumler() {
    return this.liste.map((b) => ({ no: b.no, ad: b.ad, zorluk: b.zorluk, tema: b.tema, boss: b.boss, seviyeSayisi: b.seviyeler.length,
      yildiz: this.bolumYildizi(b.no), maksYildiz: b.seviyeler.length * 3, acik: this.bolumAcikMi(b.no), tamam: this.bolumTamamMi(b.no) }));
  }

  seviyeler(no) {
    return (this.bolum(no)?.seviyeler ?? []).map((s) => ({ ...s, acik: this.acikMi(no, s.index), yildizSayisi: this.yildiz(no, s.index) }));
  }

  // Oyna butonu: sıradaki (açık ve tamamlanmamış ilk) seviye; hepsi bittiyse son seviye
  siradaki() {
    for (const b of this.liste) for (const s of b.seviyeler) if (this.acikMi(b.no, s.index) && !this.tamamlandi(b.no, s.index)) return { no: b.no, index: s.index };
    const son = this.liste.at(-1);
    return son ? { no: son.no, index: son.seviyeler.length } : null;
  }

  // Oyun sahnesine verilecek seviye: bölüm teması (zemin) ile birleşik
  seviyeVerisi(no, index) {
    const b = this.bolum(no), s = this.seviye(no, index);
    return { ...s, zemin: b.tema?.zemin, bolumAd: b.ad, bossAd: s.boss?.ad };
  }

  yildizHesapla(no, index, { kazandi, sureSn, alinanHasar }) {
    if (!kazandi) return 0;
    const k = this.seviye(no, index)?.yildiz ?? {};
    return 1 + (sureSn <= (k.sureSn ?? Infinity) ? 1 : 0) + (alinanHasar <= (k.hasar ?? Infinity) ? 1 : 0);
  }

  // Hangi koşul geçti: { tamam, sure: { ok, deger, hedef }, hasar: { ok, deger, hedef } } — run sonu özeti
  kosulDetayi(no, index, { kazandi, sureSn, alinanHasar }) {
    const k = this.seviye(no, index)?.yildiz ?? {};
    return {
      tamam: Boolean(kazandi),
      sure: { ok: Boolean(kazandi) && sureSn <= (k.sureSn ?? Infinity), deger: Math.round(sureSn), hedef: k.sureSn },
      hasar: { ok: Boolean(kazandi) && alinanHasar <= (k.hasar ?? Infinity), deger: Math.round(alinanHasar), hedef: k.hasar },
    };
  }

  tamamla(no, index, sonuc) {
    const yildiz = this.yildizHesapla(no, index, sonuc);
    const kosullar = this.kosulDetayi(no, index, sonuc);
    const onceki = this.yildiz(no, index);
    const bolumOnce = this.bolumTamamMi(no), yildizOnce = this.bolumYildizi(no);
    if (yildiz > onceki) { const v = this.#v(); v.yildiz[this.#anahtar(no, index)] = yildiz; this.#yaz(v); }
    if (yildiz > 0) {
      this.analytics.olay('map_level_completed', { chapter: no, index, stars: yildiz });
      EventBus.emit('map_level_completed', { bolum: no, index, yildiz });
    }
    const bolumTamamlandi = !bolumOnce && this.bolumTamamMi(no);
    if (bolumTamamlandi) {
      this.analytics.olay('chapter_completed', { chapter: no });
      EventBus.emit('chapter_completed', { bolum: no });
    }
    const oduller = this.#yildizOdulleri(no, yildizOnce);
    // toplam harita yıldızıyla açılan kozmetikler (CosmeticManager: kosul { tur: 'yildiz', toplam })
    const toplam = this.toplamYildiz();
    for (const id of this.kozmetik?.yildizKontrol?.(toplam) ?? []) oduller.push({ esik: this.kozmetik.tanimlar[id].kosul.toplam, toplam: true, odul: { kozmetik: id } });
    return { yildiz, kosullar, onceki, yeniRekor: yildiz > onceki, bolumTamamlandi, sonrakiBolum: bolumTamamlandi && this.bolum(no + 1) ? no + 1 : null, oduller, bolum: no, index };
  }

  // Bölüm yıldız eşikleri: geçilen ve henüz verilmemiş ödüller
  yildizOdulleriDurumu(no) {
    const v = this.#v(), y = this.bolumYildizi(no);
    return YILDIZ_ODULLERI.map((o) => ({ ...o, kozmetik: o.tur === 'kozmetik' ? this.bolum(no)?.kozmetik : undefined, ulasildi: y >= o.esik, alindi: Boolean(v.odul[`${no}:${o.esik}`]) }));
  }

  #yildizOdulleri(no) {
    const v = this.#v(), y = this.bolumYildizi(no), verilen = [];
    for (const o of YILDIZ_ODULLERI) {
      const a = `${no}:${o.esik}`;
      if (y < o.esik || v.odul[a]) continue;
      v.odul[a] = true;
      verilen.push({ esik: o.esik, odul: this.#ver(no, o) });
    }
    if (verilen.length) this.#yaz(v);
    return verilen;
  }

  #ver(no, o) {
    if (o.tur === 'kozmetik') {
      const id = this.bolum(no)?.kozmetik;
      if (id && this.kozmetik?.ver(id)) return { kozmetik: id };
      this.para.odulVer({ gem: 20 }); return { gem: 20 };
    }
    if (o.tur === 'silah') {
      const kilitli = this.koleksiyon.kilitliSilahlar();
      if (kilitli.length) { const s = kilitli[Math.floor(Math.random() * kilitli.length)]; this.koleksiyon.unlock(s.id, 0); return { silah: s.ad, silahId: s.id }; }
      this.para.odulVer({ gem: 50 }); return { gem: 50 };
    }
    if (o.tur === 'parca') { this.karakter.parcaVer(o.miktar); return { parca: o.miktar }; }
    this.para.odulVer(o.odul); return { ...o.odul };
  }

  // ------------------------------------------------------------ geliştirici
  tumunuAc() { const v = this.#v(); v.hepsiAcik = true; this.#yaz(v); }
  yildizAyarla(no, index, yildiz) {
    if (!this.seviye(no, index)) return false;
    const v = this.#v();
    if (yildiz > 0) v.yildiz[this.#anahtar(no, index)] = Math.min(3, yildiz); else delete v.yildiz[this.#anahtar(no, index)];
    this.#yaz(v);
    return true;
  }
}

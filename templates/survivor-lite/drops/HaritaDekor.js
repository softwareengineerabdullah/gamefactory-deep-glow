// Sonsuz harita: oyuncunun çevresindeki hücrelere deterministik dekor (kaya/mercan/ışık lekesi) serper,
// uzaklaşanları siler. Böylece sınırsız alanda hareket hissi ve yön duygusu kalır.
const HUCRE = 360;
const YARI = 3; // oyuncunun çevresinde (2*YARI+1)^2 hücre

const hash = (x, y, n) => {
  let h = (x * 374761393 + y * 668265263 + n * 2147483647) | 0;
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
};

export class HaritaDekor {
  constructor(sahne, renkler = [0x2f5d46, 0x3b7a5a]) {
    this.s = sahne;
    this.renkler = renkler;
    this.harita = new Map();
    this.sonHx = null; this.sonHy = null;
  }

  guncelle(px, py) {
    const hx = Math.floor(px / HUCRE), hy = Math.floor(py / HUCRE);
    if (hx === this.sonHx && hy === this.sonHy) return;
    this.sonHx = hx; this.sonHy = hy;
    const gerekli = new Set();
    for (let x = hx - YARI; x <= hx + YARI; x++) {
      for (let y = hy - YARI; y <= hy + YARI; y++) {
        const k = `${x},${y}`; gerekli.add(k);
        if (!this.harita.has(k)) this.harita.set(k, this.#uret(x, y));
      }
    }
    for (const [k, liste] of this.harita) if (!gerekli.has(k)) { liste.forEach((o) => o.destroy()); this.harita.delete(k); }
  }

  #uret(hx, hy) {
    const liste = [];
    const adet = hash(hx, hy, 1) < 0.55 ? 1 + Math.floor(hash(hx, hy, 2) * 2) : 0;
    for (let i = 0; i < adet; i++) {
      const x = hx * HUCRE + hash(hx, hy, 10 + i) * HUCRE, y = hy * HUCRE + hash(hx, hy, 20 + i) * HUCRE;
      const renk = this.renkler[Math.floor(hash(hx, hy, 30 + i) * this.renkler.length)];
      const tur = hash(hx, hy, 40 + i);
      let o;
      if (tur < 0.5) o = this.s.add.ellipse(x, y, 40 + hash(hx, hy, 50 + i) * 60, 26 + hash(hx, hy, 60 + i) * 30, renk, 0.55).setDepth(-6);   // kaya
      else if (tur < 0.8) o = this.s.add.circle(x, y, 14 + hash(hx, hy, 70 + i) * 16, renk, 0.35).setStrokeStyle(3, 0xffffff, 0.12).setDepth(-6); // mercan
      else o = this.s.add.circle(x, y, 60 + hash(hx, hy, 80 + i) * 60, 0xffffff, 0.04).setDepth(-7);                                           // ışık lekesi
      liste.push(o);
    }
    return liste;
  }

  temizle() { for (const l of this.harita.values()) l.forEach((o) => o.destroy()); this.harita.clear(); }
}

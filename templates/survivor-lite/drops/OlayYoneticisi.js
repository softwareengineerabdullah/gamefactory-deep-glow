import { t } from '../../../core/i18n/I18nManager.js';
// Bölüm olayları: akıntı (oyuncuyu iter), meteor yağmuru (işaretli alanlar), karanlık (görüş daralır).
// Bölge 2'den itibaren ve yalnızca senaryosuz (run 7+) turlarda çalışır. Boss varken olay başlamaz.
const BOLGE_OLAYLARI = {
  1: ['akinti'], 2: ['meteor'], 3: ['karanlik'], 4: ['akinti', 'meteor'],
  5: ['karanlik', 'meteor'], 6: ['akinti', 'karanlik'], 7: ['akinti', 'meteor', 'karanlik'],
};
const ARALIK = { akinti: [38, 52], meteor: [16, 24], karanlik: [55, 75] };
const rastgele = (a, b) => a + Math.random() * (b - a);

export class OlayYoneticisi {
  constructor(sahne, bolge) {
    this.s = sahne;
    this.liste = sahne.sen ? [] : (BOLGE_OLAYLARI[bolge] ?? []);
    this.sayac = Object.fromEntries(this.liste.map((o) => [o, rastgele(...ARALIK[o]) * 0.6]));
    this.akinti = null;   // { aci, kalan }
    this.karanlik = null; // { kalan, spr }
    this.isaretler = [];
  }

  guncelle(dt) {
    const s = this.s;
    if (s.bitti) return;
    if (!s.boss) {
      for (const o of this.liste) {
        this.sayac[o] -= dt;
        if (this.sayac[o] <= 0) { this.sayac[o] = rastgele(...ARALIK[o]); this.baslat(o); }
      }
    }
    if (this.akinti) {
      const a = this.akinti; a.kalan -= dt;
      s.oyuncu.x += Math.cos(a.aci) * 85 * dt; s.oyuncu.y += Math.sin(a.aci) * 85 * dt;
      if (a.kalan <= 0) this.akinti = null;
    }
    if (this.karanlik) {
      const k = this.karanlik; k.kalan -= dt;
      k.spr.setPosition(s.oyuncu.x, s.oyuncu.y);
      if (k.kalan <= 0) { const spr = k.spr; this.karanlik = null; s.tweens.add({ targets: spr, alpha: 0, duration: 600, onComplete: () => spr.destroy() }); }
    }
    this.isaretler = this.isaretler.filter((m) => {
      m.kalan -= dt;
      if (m.kalan > 0) { m.g.setAlpha(0.6 + 0.4 * Math.sin(m.kalan * 14)); return true; }
      this.#patlat(m); return false;
    });
  }

  baslat(tur) {
    const s = this.s;
    if (tur === 'akinti') {
      if (this.akinti) return;
      this.akinti = { aci: Math.random() * Math.PI * 2, kalan: 5 };
      s.ipucu(t('hint.current'), '#4cc9f0', 1800);
    } else if (tur === 'meteor') {
      s.ipucu(t('hint.meteor'), '#ff7b54', 1500);
      for (let i = 0; i < 4; i++) {
        const a = Math.random() * Math.PI * 2, r = i === 0 ? 20 : rastgele(80, 260);
        const x = s.oyuncu.x + Math.cos(a) * r, y = s.oyuncu.y + Math.sin(a) * r;
        const g = s.add.circle(x, y, 70, 0xff2d2d, 0.6).setStrokeStyle(6, 0xffd166, 1).setDepth(8);
        this.isaretler.push({ x, y, g, kalan: 1.5 });
      }
    } else if (tur === 'karanlik') {
      if (this.karanlik) return;
      if (!s.textures.exists('olay-karanlik')) {
        const c = s.textures.createCanvas('olay-karanlik', 1600, 1600), x = c.getContext();
        const g = x.createRadialGradient(800, 800, 150, 800, 800, 420);
        g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.88)');
        x.fillStyle = g; x.fillRect(0, 0, 1600, 1600);
        x.fillStyle = 'rgba(0,0,0,0.88)'; // gradient dışı köşeler
        c.refresh();
      }
      const spr = s.add.image(s.oyuncu.x, s.oyuncu.y, 'olay-karanlik').setDepth(1500).setAlpha(0);
      s.tweens.add({ targets: spr, alpha: 1, duration: 700 });
      this.karanlik = { kalan: 11, spr };
      s.ipucu(t('hint.darkness'), '#b39ddb', 1800);
    }
  }

  #patlat(m) {
    const s = this.s;
    if (Math.hypot(s.oyuncu.x - m.x, s.oyuncu.y - m.y) < 70 + 14) s.olayHasar(s.st.maksCan * 0.08);
    s.cameras.main.shake(120, 0.004);
    const g = m.g; g.setFillStyle(0xffd166, 0.8).setAlpha(1);
    s.tweens.add({ targets: g, scale: 1.4, alpha: 0, duration: 260, onComplete: () => g.destroy() });
  }

  temizle() {
    this.isaretler.forEach((m) => m.g.destroy()); this.isaretler = [];
    this.karanlik?.spr.destroy(); this.karanlik = null; this.akinti = null;
  }
}

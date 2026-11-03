import { PARA } from './CurrencyManager.js';
import { EventBus } from '../EventBus.js';

// Kalıcı yükseltmeler (run'lar arası). Maliyet coin ile, her seviyede artar.

export class UpgradeManager {
  constructor(save, para, tanimlar) {
    this.save = save;
    this.para = para;
    this.tanimlar = tanimlar;
  }

  #seviyeler() { return this.save.oku('meta:yukseltme', {}); }
  seviye(id) { return this.#seviyeler()[id] ?? 0; }

  maliyet(id) {
    const t = this.tanimlar[id];
    const s = this.seviye(id);
    return s >= t.maks ? null : Math.round(t.taban * t.carpan ** s);
  }

  // Run başında okunur: her yükseltmenin seviyesi, toplam etkisi ve sonraki maliyeti
  getUpgrades() {
    return Object.fromEntries(Object.entries(this.tanimlar).map(([id, t]) => {
      const seviye = this.seviye(id);
      return [id, { id, ...t, seviye, deger: seviye * t.artis, maliyet: this.maliyet(id), maksta: seviye >= t.maks }];
    }));
  }

  // Kısa yol: { damage: 15, max_hp: 30, start_bonus: 1 }
  bonuslar() {
    return Object.fromEntries(Object.entries(this.getUpgrades()).map(([id, u]) => [id, u.deger]));
  }

  alinabilirMi(id) {
    const m = this.maliyet(id);
    return m !== null && this.para.get(PARA.COIN) >= m;
  }

  purchaseUpgrade(id) {
    const m = this.maliyet(id);
    if (m === null || !this.para.spendCurrency(PARA.COIN, m)) return false;
    const s = this.#seviyeler();
    s[id] = (s[id] ?? 0) + 1;
    this.save.yaz('meta:yukseltme', s);
    EventBus.emit('upgrade_purchased', { id, seviye: s[id] });
    return true;
  }
}

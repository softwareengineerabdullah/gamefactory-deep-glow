// Merkezi olay yolu (pub/sub). Sistemler birbirini doğrudan çağırmak yerine buradan konuşur:
//   EventBus.emit('enemy_killed', { tur: 'zombi' })
//   const birak = EventBus.on('enemy_killed', (veri) => ...);  birak();  // dinlemeyi bırak
//
// Standart olaylar (yayan → dinleyen):
//   run_started / run_completed  (oyun → görevler, meydan okuma)   veri: run_completed { kazandi, sureSn, olduren, bossOlduren }
//   enemy_killed / boss_killed   (oyun → görevler, meydan okuma)
//   upgrade_purchased            (UpgradeManager)                  veri: { id, seviye }
//   weapon_used                  (oyun)                            veri: { silah }
//   ad_watched                   (AdManager, ödüllü reklam sonuna kadar izlenince)
//   purchase_made                (IAPManager)                      veri: { urunId }
//   item_unlocked                (CollectionManager)               veri: { id, tur }
//   card_selected                (oyun, seviye atlama kartı)        veri: { kart }
//   character_changed            (CollectionManager)               veri: { id }
//   language_changed             (I18nManager)                     veri: { dil, eski }
//   quest_completed              (DailyQuestManager)               veri: { id }
//   weekly_completed             (WeeklyChallengeManager)          veri: { id }
//   character_level_up           (CharacterManager)                veri: { id, seviye }
//   map_level_completed / chapter_completed (MapManager)           veri: { bolum, index, yildiz }

export const OLAYLAR = [
  'run_started', 'run_completed', 'enemy_killed', 'boss_killed', 'upgrade_purchased',
  'weapon_used', 'ad_watched', 'purchase_made', 'item_unlocked', 'card_selected', 'character_changed', 'language_changed', 'quest_completed', 'weekly_completed', 'character_level_up', 'map_level_completed', 'chapter_completed',
];

const dinleyiciler = new Map();

export const EventBus = {
  on(olay, f) {
    if (!dinleyiciler.has(olay)) dinleyiciler.set(olay, new Set());
    dinleyiciler.get(olay).add(f);
    return () => dinleyiciler.get(olay)?.delete(f);
  },

  once(olay, f) {
    const birak = EventBus.on(olay, (veri) => { birak(); f(veri); });
    return birak;
  },

  off(olay, f) { dinleyiciler.get(olay)?.delete(f); },

  emit(olay, veri = {}) {
    if (import.meta.env.DEV && !OLAYLAR.includes(olay)) console.warn('[EventBus] standart dışı olay:', olay);
    for (const f of [...(dinleyiciler.get(olay) ?? [])]) {
      try { f(veri); } catch (e) { console.error(`[EventBus] "${olay}" dinleyicisi hata verdi:`, e); }
    }
  },

  // Testlerde temiz başlangıç için
  temizle() { dinleyiciler.clear(); },
};

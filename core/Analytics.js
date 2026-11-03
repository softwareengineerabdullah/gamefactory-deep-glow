// Olay takibi — STUB. Şimdilik sadece konsola yazar.
// Gerçek entegrasyon (Firebase / GameAnalytics) eklenirken yalnızca #gonder değişir.

export class Analytics {
  constructor(templateId) {
    this.templateId = templateId;
    this.oturum = Math.random().toString(36).slice(2, 10);
  }

  #gonder(olay, veri) {
    console.log('[Analytics]', olay, { template: this.templateId, oturum: this.oturum, ...veri });
  }

  olay(ad, veri = {}) { this.#gonder(ad, veri); }

  oyunAcildi() { this.#gonder('oyun_acildi', {}); }
  seviyeBasladi(index) { this.#gonder('seviye_basladi', { seviye: index + 1 }); }
  seviyeBitti(index, { yildiz, skor, sureSn } = {}) { this.#gonder('seviye_bitti', { seviye: index + 1, yildiz, skor, sureSn }); }
  seviyeKaybedildi(index, sebep = '') { this.#gonder('seviye_kaybedildi', { seviye: index + 1, sebep }); }
  reklam(tur, sonuc) { this.#gonder('reklam', { tur, sonuc }); }

  // --- İlk kullanıcı deneyimi (FTUE) olayları: hangi özellik ne zaman açıldı, oyuncu nerede ne yaptı
  runStarted(runCount, featuresUnlocked) { this.#gonder('run_started', { run_count: runCount, features_unlocked: featuresUnlocked }); }
  firstDeath(runCount) { this.#gonder('first_death', { run_count: runCount }); }
  revive(kabul, runCount) { this.#gonder(kabul ? 'revive_accepted' : 'revive_declined', { run_count: runCount }); }
  featureUnlocked(featureName, runCount) { this.#gonder('feature_unlocked', { feature_name: featureName, run_count: runCount }); }
  cardSelected(cardId, runCount) { this.#gonder('card_selected', { card_id: cardId, run_count: runCount }); }

  // --- Ödüllü reklam: her sonuna kadar izlenen reklam (gelir analizi için tür + run sayısı)
  adWatched(type, runCount) { this.#gonder('ad_watched', { type, run_count: runCount }); }

  // --- Geri dönüş (D7/D14 retention) olayları
  dailyQuestCompleted(questId, runCount) { this.#gonder('daily_quest_completed', { quest_id: questId, run_count: runCount }); }
  loginStreakDay(dayNumber) { this.#gonder('login_streak_day', { day_number: dayNumber }); }
  weeklyChallengeStarted(challengeId) { this.#gonder('weekly_challenge_started', { challenge_id: challengeId }); }
  weeklyChallengeCompleted(challengeId) { this.#gonder('weekly_challenge_completed', { challenge_id: challengeId }); }
  welcomeBackShown(daysAway) { this.#gonder('welcome_back_shown', { days_away: daysAway }); }
  satinAlma(urunId, sonuc) { this.#gonder('satin_alma', { urunId, sonuc }); }
}

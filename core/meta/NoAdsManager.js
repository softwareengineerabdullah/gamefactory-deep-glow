// Reklamları kaldır (no_ads, kalıcı). YALNIZCA geçiş (interstitial) reklamlarını kaldırır;
// ödüllü reklamlar oyuncunun isteğiyle izlendiği için kalır (diril, 2x coin, sandık…).
// AdManager bunu iap.reklamsizMi() ile sorar (eski "remove_ads" sahipliği de sayılır).
export class NoAdsManager {
  constructor({ iap, analytics }) { Object.assign(this, { iap, analytics }); }

  aktifMi() { return this.iap.reklamsizMi(); }
  purchaseNoAds() { return this.aktifMi() ? Promise.resolve(true) : this.iap.purchase('no_ads'); }
  onPurchaseSuccess() { this.analytics.olay('no_ads_purchased', {}); }
}

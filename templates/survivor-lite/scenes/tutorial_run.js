import SurvivorScene from './SurvivorScene.js';
import { TutorialOverlay } from '../../../core/TutorialOverlay.js';
import { TUTORIAL_KEY } from '../senaryo.js';
import { t } from '../../../core/i18n/I18nManager.js';

// Run 1 — "Sadece Hayatta Kal". Oyun kuralları senaryo.js → SENARYOLAR[1]'den gelir:
// düşmanlar çok yavaş, boss küçük ve zayıf, ölüm imkânsız, XP/kart/coin yok, 60. sn'de boss, en geç 95. sn'de biter.
// Bu sahne üstüne öğretici katmanı ekler: joystick 3 sn kullanılınca kaybolur, ardından kısa ipuçları gelir.
export default class TutorialRunScene extends SurvivorScene {
  static KEY = TUTORIAL_KEY;

  constructor() { super(TUTORIAL_KEY); }

  create() {
    super.create();
    this.time.delayedCall(500, () => {
      this.ogretici = new TutorialOverlay(this, {
        hedef: this.joyEv,
        metin: t('tut.move'),
        ilerleme: () => (this.joySure ?? 0) / 3,
        bitince: () => {
          this.ipucu(t('tut.autoFire'), '#ffe9a8', 2600);
          this.time.delayedCall(3400, () => this.ipucu(t('tut.bossAt60'), '#ff9aa2', 2400));
        },
      });
    });
  }
}

// Playwright ile oyunu otomatik oynar ve 9:16 dikey .webm kaydeder. Claude çağrısı yok.
const { chromium } = require('playwright');
const fs = require('fs');
const path = require('path');

const ROOT = '/Users/abdullahtolak/Desktop/Oyunlar/gamefactory';
const RAW_DIR = path.join(ROOT, 'assets/raw');
const GAME_URL = 'http://localhost:5180';
const DURATION_MS = Number(process.env.GF_DURATION_MS) || 30000;
const W = 1080;
const H = 1920;

const rand = (a, b) => a + Math.random() * (b - a);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// Metne göre tıklar; bulunamazsa sessizce geçer.
async function clickText(page, regex) {
  try {
    const el = page.getByText(regex).first();
    if (await el.isVisible({ timeout: 500 })) {
      await el.click({ timeout: 1000 });
      return true;
    }
  } catch (_) {}
  return false;
}

// Rastgele ekran sürüklemesi (sanal joystick / hareket).
async function wander(page) {
  const cx = rand(W * 0.3, W * 0.7);
  const cy = rand(H * 0.55, H * 0.85);
  await page.mouse.move(cx, cy);
  await page.mouse.down();
  await page.mouse.move(cx + rand(-200, 200), cy + rand(-200, 200), { steps: 12 });
  await page.mouse.up();
  const keys = ['w', 'a', 's', 'd', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight'];
  await page.keyboard.press(keys[Math.floor(Math.random() * keys.length)], { delay: rand(80, 400) });
}

async function startRun(page) {
  await clickText(page, /play|start|oyna|başla|baslat/i);
  await sleep(800);
}

const SCENARIOS = {
  boss: async (page) => {
    await startRun(page);
    await clickText(page, /boss|challenge|meydan/i);
  },
  levelup: async (page) => {
    await startRun(page);
    await clickText(page, /level|seviye/i);
  },
  character: async (page) => {
    await clickText(page, /character|hero|karakter|kahraman/i);
    await sleep(500);
    await clickText(page, /upgrade|develop|geliştir|yükselt/i);
  },
  evolution: async (page) => {
    await startRun(page);
    await clickText(page, /weapon|silah|evolve|evrim/i);
  },
  map: async (page) => {
    await clickText(page, /map|harita|stage|bölüm/i);
    await sleep(500);
  },
  gacha: async (page) => {
    await clickText(page, /gacha|summon|shop|çağır|mağaza/i);
    await sleep(500);
    await clickText(page, /open|summon|pull|aç|çek/i);
  },
};

async function recordScenario(browser, name) {
  const stamp = new Date().toISOString().slice(0, 19).replace(/[:T]/g, '-');
  const tmpDir = path.join(RAW_DIR, `.tmp-${name}-${stamp}`);
  fs.mkdirSync(tmpDir, { recursive: true });

  // Not: Playwright recordVideo sabit ~25fps üretir; 60fps için render aşamasında 30fps'e çevrilir.
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    deviceScaleFactor: 1,
    hasTouch: true,
    recordVideo: { dir: tmpDir, size: { width: W, height: H } },
  });
  const page = await context.newPage();
  const video = page.video();

  await page.goto(GAME_URL, { waitUntil: 'load', timeout: 30000 });
  await sleep(1500);

  try {
    await SCENARIOS[name](page);
  } catch (e) {
    console.error(`[${name}] senaryo girişi hata:`, e.message);
  }

  const end = Date.now() + DURATION_MS;
  while (Date.now() < end) {
    try {
      await wander(page);
      // Olası seçim/ödül ekranlarını geç.
      await clickText(page, /continue|devam|claim|al|tap|ok|tamam|select|seç/i);
    } catch (_) {}
    await sleep(rand(150, 400));
  }

  await context.close(); // video dosyası burada tamamlanır
  const out = path.join(RAW_DIR, `${stamp}-${name}.webm`);
  await video.saveAs(out);
  fs.rmSync(tmpDir, { recursive: true, force: true });
  console.log('Kaydedildi:', out);
  return out;
}

(async () => {
  fs.mkdirSync(RAW_DIR, { recursive: true });
  const requested = process.argv.slice(2);
  const names = requested.length ? requested : Object.keys(SCENARIOS);

  const browser = await chromium.launch({ headless: true });
  let failed = 0;
  try {
    for (const name of names) {
      if (!SCENARIOS[name]) {
        console.error('Bilinmeyen senaryo:', name);
        failed++;
        continue;
      }
      try {
        await recordScenario(browser, name);
      } catch (e) {
        console.error(`[${name}] kayıt hatası:`, e.message);
        failed++;
      }
    }
  } finally {
    await browser.close();
  }
  process.exit(failed === names.length ? 1 : 0);
})();

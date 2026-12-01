import { createRequire } from 'module';
import path from 'path';
import fs from 'fs';
import { fileURLToPath } from 'url';

const require = createRequire(import.meta.url);
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const CHROME = process.env.PZS_CHROME || 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PLAYWRIGHT = process.env.PZS_PLAYWRIGHT || 'C:/Users/user/Documents/deepseek-harness/default-workspace/Kubik3D/node_modules/.pnpm/playwright-core@1.65.1/node_modules/playwright-core';
const { chromium } = require(PLAYWRIGHT);

const ROOT = path.join(__dirname, '..');
const DOCS = path.join(ROOT, 'docs');
const FILE = 'file:///' + path.join(ROOT, 'dist', 'PocketZenSort.html').replace(/\\/g, '/');

const failures = [];
function check(cond, msg) { if (!cond) failures.push(msg); }
function within(r, vw, vh, pad = 2) {
  return r && r.x >= -pad && r.y >= -pad && r.right <= vw + pad && r.bottom <= vh + pad;
}
function overlap(a, b) { return a && b && a.x < b.right && a.right > b.x && a.y < b.bottom && a.bottom > b.y; }

const browser = await chromium.launch({
  executablePath: CHROME,
  headless: true,
  args: ['--allow-file-access-from-files', '--use-gl=angle', '--use-angle=swiftshader',
    '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--disable-gpu-sandbox']
});

async function newPage(width = 360, height = 800) {
  const p = await browser.newPage({ viewport: { width, height }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  p.on('pageerror', e => failures.push('JS error: ' + e.message));
  p.on('console', m => { if (m.type() === 'error') failures.push('console error: ' + m.text()); });
  await p.goto(FILE, { waitUntil: 'load' });
  await p.waitForFunction(() => window.__PZS_READY__ === true, { timeout: 20000 });
  await p.waitForTimeout(1000);
  return p;
}

async function layout(page) {
  return await page.evaluate(() => {
    const l = window.__PZS_TEST__.layout();
    const active = document.querySelector('.screen.active');
    l.activeScroll = active ? { w: active.scrollWidth, cw: active.clientWidth, h: active.scrollHeight, ch: active.clientHeight } : null;
    return l;
  });
}

async function checkBase(page, label, opts = {}) {
  const l = await layout(page);
  check(l.scrollW <= l.vw + 1, label + ': нет горизонтального переполнения (' + l.scrollW + ' > ' + l.vw + ')');
  if (l.activeScroll) check(l.activeScroll.w <= l.activeScroll.cw + 1, label + ': экран не шире области');
  for (const b of l.buttons) {
    check(b.w >= 28 && b.h >= 34, label + ': кнопка ' + (b.id || '?') + ' слишком мала ' + b.w + 'x' + b.h);
    check(b.x >= -1 && b.right <= l.vw + 1, label + ': кнопка ' + (b.id || '?') + ' выходит по горизонтали');
    if (!opts.allowScrollY) check(b.y >= -1 && b.bottom <= l.vh + 1, label + ': кнопка ' + (b.id || '?') + ' выходит по вертикали');
  }
  return l;
}

async function shot(page, name) {
  await page.waitForTimeout(250);
  await page.screenshot({ path: path.join(DOCS, name) });
  check(fs.statSync(path.join(DOCS, name)).size > 60000, name + ': скриншот слишком маленький');
}

const page = await newPage(360, 800);

// ---------- menu ----------
let l = await checkBase(page, 'меню');
check(l.bodyMode.includes('mode-menu'), 'меню: mode-menu');
check(l.activeScreen === 'screen-menu', 'меню: активный экран');
check(l.menuTitle && l.menuTitle.w > 200, 'меню: заголовок');
check(l.stage && l.stage.h > 700, 'меню: сцена на весь экран');
const titleSize = await page.evaluate(() => getComputedStyle(document.querySelector('.menu-title')).fontSize);
check(parseFloat(titleSize) > 50, 'меню: крупный заголовок');
await shot(page, 'screenshot-menu.png');

// ---------- help ----------
await page.click('#btn-help');
await page.waitForTimeout(300);
l = await checkBase(page, 'правила');
check(l.activeOverlay === 'overlay-help', 'правила: оверлей');
check(within(l.overlay, l.vw, l.vh), 'правила: модалка внутри');
await shot(page, 'screenshot-help.png');
await page.click('[data-close="overlay-help"]');
await page.waitForTimeout(200);

// ---------- settings ----------
await page.click('#btn-settings');
await page.waitForTimeout(300);
l = await checkBase(page, 'настройки', { allowScrollY: true });
check(l.activeScreen === 'screen-settings', 'настройки: экран');
check(await page.isVisible('#set-music'), 'настройки: музыка');
check(await page.isVisible('#set-sleep'), 'настройки: режим перед сном');
await page.evaluate(() => document.querySelector('#set-music').click());
await page.evaluate(() => document.querySelector('#set-sleep').click());
await page.waitForTimeout(1000);
check(await page.evaluate(() => document.body.classList.contains('sleep-mode')), 'сон: body.sleep-mode');
check(await page.evaluate(() => getComputedStyle(document.querySelector('#app')).filter.includes('sepia')), 'сон: тёплый фильтр');
check(await page.evaluate(() => JSON.parse(localStorage.getItem('pzs_save_v2')).settings.sleepMode === true), 'сон: сохранён');
await shot(page, 'screenshot-sleep.png');
await page.evaluate(() => document.querySelector('#set-sleep').click());
await page.waitForTimeout(1000);
check(await page.evaluate(() => !document.body.classList.contains('sleep-mode')), 'сон: выключается');
// zoom slider
await page.evaluate(() => {
  const z = document.querySelector('#set-zoom');
  z.value = '125';
  z.dispatchEvent(new Event('input', { bubbles: true }));
  z.dispatchEvent(new Event('change', { bubbles: true }));
});
await page.waitForTimeout(300);
check(await page.evaluate(() => JSON.parse(localStorage.getItem('pzs_save_v2')).settings.zoom === 125), 'зум: сохранён 125%');
check(await page.textContent('#zoom-value') === '125%', 'зум: подпись 125%');
await page.evaluate(() => window.__PZS_TEST__.setZoom(100));
await shot(page, 'screenshot-settings.png');
await page.evaluate(() => document.querySelector('#set-music').click());
await page.click('#btn-settings-back');
await page.waitForTimeout(250);

// ---------- tables / levels ----------
await page.click('#btn-tables');
await page.waitForTimeout(350);
l = await checkBase(page, 'столы', { allowScrollY: true });
check(l.activeScreen === 'screen-tables', 'столы: экран');
check(await page.locator('#table-grid .table-card').count() === 30, 'столы: 30 карточек');
await shot(page, 'screenshot-tables.png');
await page.click('#table-grid .table-card[data-table="0"]');
await page.waitForTimeout(350);
l = await checkBase(page, 'уровни', { allowScrollY: true });
check(l.activeScreen === 'screen-levels', 'уровни: экран');
check(await page.locator('#level-grid .level-btn').count() === 50, 'уровни: 50 кнопок');
await shot(page, 'screenshot-levels.png');

// ---------- gameplay: 15 slots / level 21 ----------
await page.evaluate(() => window.__PZS_TEST__.startLevel(0, 21));
await page.waitForTimeout(1500);
l = await checkBase(page, 'игра');
check(l.bodyMode.includes('mode-game'), 'игра: mode-game');
check(l.stage && l.stage.h > 480, 'игра: высокий stage ' + (l.stage && l.stage.h));
check(l.hud && l.hud.bottom <= l.stage.y + 3, 'игра: HUD над сценой');
check(l.bottomDock && l.bottomDock.y >= l.stage.bottom - 3, 'игра: док под сценой');
check(l.bottomDock.bottom <= l.vh + 1, 'игра: док не выходит за низ');
check(l.deal && within(l.deal, l.vw, l.vh), 'игра: кнопка Раздать внутри');
const g = await page.evaluate(() => ({
  st: window.__PZS_TEST__.state(), r: window.__PZS_TEST__.renderer(),
  p: window.__PZS_TEST__.projected(), sol: window.__PZS_TEST__.solution(),
  stage: window.__PZS_TEST__.layout().stage
}));
check(g.r.ok && g.r.webgl2, 'игра: WebGL2');
await page.evaluate(() => window.__PZS_TEST__.setQuality('high'));
await page.waitForTimeout(500);
const hd = await page.evaluate(() => window.__PZS_TEST__.renderer());
check(hd.pixelRatio >= 2.5, 'игра: HD-режим (DPR ' + hd.pixelRatio + ')');
await page.evaluate(() => window.__PZS_TEST__.setQuality('auto'));
await page.waitForTimeout(500);
check(g.r.drawCalls > 40 && g.r.triangles > 15000, 'игра: 3D рисуется');
check(g.st.screen === 'game' && g.st.level === 21, 'игра: уровень 21');
check(g.st.slots.length === 15, 'игра: 15 слотов');
check(g.st.locked === 3, 'игра: 3 Rent-слота');
check(g.st.empties === 2, 'игра: два пустых буфера');
check(g.st.goal === 210, 'игра: цель 210');
check(g.p.length === 15 && g.p.every(p => p.visible), 'игра: 15 слотов проецируются');
check(g.p.every(p => p.x >= g.stage.x && p.x <= g.stage.right && p.y >= g.stage.y && p.y <= g.stage.bottom), 'игра: слоты внутри сцены');
check(await page.evaluate(() => !document.querySelector('#tag-rent').classList.contains('hidden')), 'игра: тег Rent');
check(await page.evaluate(() => !document.querySelector('#btn-deal').disabled), 'игра: Раздать доступна');
check(g.sol.length >= 2, 'игра: эталонные ходы');
// wheel zoom in the game
await page.mouse.move(180, 360);
await page.mouse.wheel(0, -120);
await page.waitForTimeout(500);
check(await page.evaluate(() => window.__PZS_TEST__.zoom()) > 100, 'игра: колесо масштабирует стол');
await page.evaluate(() => window.__PZS_TEST__.setZoom(100));
await page.waitForTimeout(500);

const frozenBefore = g.st.slots.reduce((a, s) => a + s.frozen, 0);
const p = g.p;
// touch first full group: chunk A -> buffer, chunk B -> buffer
for (let k = 0; k < 2; k++) {
  await page.touchscreen.tap(p[g.sol[k].from].x, p[g.sol[k].from].y);
  await page.waitForTimeout(240);
  await page.touchscreen.tap(p[g.sol[k].to].x, p[g.sol[k].to].y);
  await page.waitForTimeout(1000);
}
await page.waitForFunction(() => window.__PZS_TEST__.state().score >= 30 && !window.__PZS_TEST__.state().busy, { timeout: 9000 });
let st = await page.evaluate(() => window.__PZS_TEST__.state());
check(st.score >= 30 && st.merges >= 1, 'игра: слияние засчитано (' + st.score + ')');
check(st.locked === 0, 'игра: Rent открылся за очки');
check(st.empties === 3, 'игра: после слияния три свободных слота');
const frozenAfter = st.slots.reduce((a, s) => a + s.frozen, 0);
check(frozenAfter < frozenBefore, 'игра: лёд подтаял после слияния');
check(await page.evaluate(() => document.querySelector('#tag-rent').classList.contains('hidden')), 'игра: Rent-тег скрыт');
check(await page.evaluate(() => document.querySelector('#btn-deal').disabled === false), 'игра: после слияния Раздать снова доступна');
// select a stack for the screenshot
await page.evaluate(() => window.__PZS_TEST__.select(2));
await page.waitForTimeout(350);
await shot(page, 'screenshot-game.png');

// ---------- Deal ----------
const beforeDeal = await page.evaluate(() => window.__PZS_TEST__.state());
await page.click('#btn-deal');
await page.waitForFunction(() => window.__PZS_TEST__.state().empties === 1, { timeout: 5000 });
const afterDeal = await page.evaluate(() => window.__PZS_TEST__.state());
check(afterDeal.score === beforeDeal.score, 'раздача не меняет очки');
check(afterDeal.empties === 1, 'раздача оставляет буфер');
check(afterDeal.slots.reduce((a, s) => a + s.coins, 0) > beforeDeal.slots.reduce((a, s) => a + s.coins, 0), 'раздача добавила монеты');
check(await page.evaluate(() => document.querySelector('#btn-deal').disabled), 'раздача блокируется без буфера');

// ---------- hammer ----------
await page.click('#booster-hammer');
await page.waitForTimeout(250);
const proj = await page.evaluate(() => window.__PZS_TEST__.projected());
const beforeHammer = await page.evaluate(() => window.__PZS_TEST__.state().slots[2].coins);
await page.touchscreen.tap(proj[2].x, proj[2].y);
await page.waitForFunction(() => !window.__PZS_TEST__.state().busy, { timeout: 5000 });
const afterHammer = await page.evaluate(() => ({ st: window.__PZS_TEST__.state(), charges: document.querySelector('#charges-hammer').textContent }));
check(afterHammer.st.slots[2].coins < beforeHammer, 'молот убрал верхнюю группу');
check(afterHammer.charges === '1', 'молот потратил заряд');

// ---------- undo ----------
await page.click('#booster-undo');
await page.waitForTimeout(500);
const afterUndo = await page.evaluate(() => window.__PZS_TEST__.state());
check(afterUndo.slots[2].coins === beforeHammer, 'отмена вернула стопку');
check(await page.textContent('#charges-undo') === '1', 'отмена потратила заряд');

// ---------- shuffle ----------
const coinSum = s => s.slots.reduce((a, x) => a + x.coins, 0);
const beforeShuffle = await page.evaluate(() => window.__PZS_TEST__.state());
await page.click('#booster-shuffle');
await page.waitForFunction(() => !window.__PZS_TEST__.state().busy, { timeout: 6000 });
const afterShuffle = await page.evaluate(() => window.__PZS_TEST__.state());
check(coinSum(beforeShuffle) === coinSum(afterShuffle), 'тасовка сохранила монеты');

// ---------- pause ----------
await page.click('#btn-pause');
await page.waitForTimeout(300);
l = await checkBase(page, 'пауза');
check(l.activeOverlay === 'overlay-pause', 'пауза: оверлей');
check(within(l.overlay, l.vw, l.vh), 'пауза: модалка');
await shot(page, 'screenshot-pause.png');
await page.click('[data-close="overlay-pause"]');
await page.waitForTimeout(200);

// ---------- complete ----------
await page.evaluate(() => window.__PZS_TEST__.finish());
await page.waitForTimeout(900);
l = await checkBase(page, 'финиш');
check(l.activeOverlay === 'overlay-complete', 'финиш: оверлей');
check(within(l.overlay, l.vw, l.vh), 'финиш: модалка');
const complete = await page.evaluate(() => ({
  eyebrow: document.querySelector('#complete-eyebrow').textContent,
  title: document.querySelector('#complete-title').textContent,
  stats: [document.querySelector('#complete-merges').textContent, document.querySelector('#complete-moves').textContent, document.querySelector('#complete-coins').textContent]
}));
check(complete.eyebrow.length > 3, 'финиш: заголовок');
check(parseInt(complete.stats[2], 10) >= 210, 'финиш: монеты в статистике');
await shot(page, 'screenshot-complete.png');

// ---------- save / reload ----------
const savedRaw = await page.evaluate(() => localStorage.getItem('pzs_save_v2'));
check(!!savedRaw, 'сохранение: запись есть');
const saved = savedRaw ? JSON.parse(savedRaw) : null;
check(saved && saved.tables && saved.tables[0].done >= 21, 'сохранение: уровень 21 отмечен');
await page.evaluate(() => window.PZSFlushSave());
await page.reload({ waitUntil: 'load' });
await page.waitForFunction(() => window.__PZS_READY__ === true, { timeout: 20000 });
await page.waitForTimeout(900);
const resumed = await page.evaluate(() => ({
  done: JSON.parse(localStorage.getItem('pzs_save_v2')).tables[0].done,
  label: document.querySelector('#menu-level-name').textContent,
  coins: document.querySelector('#menu-coins').textContent
}));
check(resumed.done >= 21, 'сохранение: прогресс пережил перезагрузку');
check(/Уровень 22/.test(resumed.label), 'меню: продолжение с 22 уровня (' + resumed.label + ')');

// ---------- zen 15 slots ----------
await page.evaluate(() => window.__PZS_TEST__.startLevel(0, 50));
await page.waitForTimeout(1500);
l = await checkBase(page, 'дзен');
const zen = await page.evaluate(() => ({ st: window.__PZS_TEST__.state(), p: window.__PZS_TEST__.projected(), stage: window.__PZS_TEST__.layout().stage }));
check(zen.st.slots.length === 15, 'дзен: 15 слотов');
check(zen.st.locked === 0, 'дзен: все слоты открыты');
check(zen.p.every(x => x.x >= zen.stage.x && x.x <= zen.stage.right && x.y >= zen.stage.y && x.y <= zen.stage.bottom), 'дзен: 15 слотов внутри');
await shot(page, 'screenshot-zen.png');

// ---------- narrow phone ----------
await page.setViewportSize({ width: 320, height: 700 });
await page.waitForTimeout(700);
await page.evaluate(() => window.__PZS_TEST__.startLevel(0, 1));
await page.waitForTimeout(1200);
l = await checkBase(page, 'узкий экран');
check(l.stage && l.stage.h > 380, 'узкий экран: stage ' + (l.stage && l.stage.h));
check(l.scrollW <= 321, 'узкий экран: нет горизонтального скролла');
await shot(page, 'screenshot-narrow.png');

await page.close();
await browser.close();

if (failures.length) {
  console.error('\nUITEST FAILED — ' + failures.length + ' проблем:');
  failures.forEach(f => console.error('  ✗ ' + f));
  process.exit(1);
}
console.log('\nUITEST OK — 15 слотов, Deal, Rent, лёд, молот, сохранение, 360×800 и 320×700.\n');

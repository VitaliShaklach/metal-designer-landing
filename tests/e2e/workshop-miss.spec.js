// Мастерская (#207): раздел «Пороги» и кнопка «Где нет линии». Только desktop: npx playwright test tests/e2e/workshop-miss.spec.js --project=desktop
// Модель коня (workshop-m3k8w/models/horse/horse.glb, 53 МБ) в git не входит: без неё тесты с конём пропускаются.
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const HORSE_GLB = path.join(__dirname, '../../workshop-m3k8w/models/horse/horse.glb');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');

const DOG = '/workshop-m3k8w/#f=shepherd7_orig', HORSE = '/workshop-m3k8w/#f=horse_orig';
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && OW.o3.mask && $('loading').hidden, null, {timeout: 120000});
const horseReady = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'horse_orig' && ST.ver === 0 && OW.o3 && OW.o3.mask && $('loading').hidden, null, {timeout: 120000});
function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
// чистый браузер, «Править фигуру», раздел «Редактор» раскрыт, инструменты разметки видны (MK.fine — у headless нет точного указателя)
async function open(page, url, ready) {
  await page.goto(url);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await ready(page);
  await prepare(page);
}
async function prepare(page) {
  await page.evaluate(() => { const c = $('cEdit'); c.checked = true; c.dispatchEvent(new Event('change')); MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
}
const fill = async (page, id, v) => { await page.fill('#' + id, String(v)); await page.dispatchEvent('#' + id, 'change'); };
// «?» элемента: при наведении — текст подсказки
async function tipText(page, sel) {
  await page.hover(sel);
  await expect(page.locator('#tipBox')).toBeVisible();
  return page.locator('#tipBox').textContent();
}

test('«Пороги»: поля из OW_THR, ерунда откатывается к допустимому, значение помнится после перезагрузки; у раздела «?»', async ({page}) => {
  const errs = watch(page);
  await open(page, DOG, dog7Ready);
  await expect(page.locator('#thr-missLen')).toBeVisible();
  await expect(page.locator('#thr-missLen')).toHaveValue('15');
  await expect(page.locator('#thr-missGap')).toHaveValue('3');
  await expect(page.locator('#thrBox')).toContainText('Кусок шва от, мм');
  await expect(page.locator('#thrBox')).toContainText('Линия дальше, мм');
  await fill(page, 'thr-missLen', -5);
  await expect(page.locator('#thr-missLen')).toHaveValue('5');
  await fill(page, 'thr-missGap', 1000);
  await expect(page.locator('#thr-missGap')).toHaveValue('10');
  await fill(page, 'thr-missLen', 40);
  await page.reload();
  await dog7Ready(page);
  await prepare(page);
  await expect(page.locator('#thr-missLen')).toHaveValue('40');
  await expect(page.locator('#thr-missGap')).toHaveValue('10');
  expect(await tipText(page, '#thrGrp .tip')).toBe('Числа для кнопок разметки: миллиметры и градусы. Введите своё — запомнится и после перезагрузки. Ерунда в поле — вернётся ближайшее допустимое число.');
  expect(errs).toEqual([]);
});

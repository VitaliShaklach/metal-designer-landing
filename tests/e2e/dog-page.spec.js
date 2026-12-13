// Скрытая страница добермана /dog-k7q2m/ (#246): раздел «Редактор» спрятан, «Заготовки» нет, правка не включается; страница открывается без ошибок.
// Только desktop: npx playwright test tests/e2e/dog-page.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'страница добермана — проверка на десктопе');

const DOG = '/dog-k7q2m/';
const dogReady = page => page.waitForFunction(() => typeof CUR !== 'undefined' && CUR && $('loading').hidden && !camAnim, null, {timeout: 120000});
// #245: умолчание — полуавтомат и зазор 1 мм; числа этих тестов — для «TIG, зазор 0,5», ставим их явно в начале
const pinTig = page => page.evaluate(() => { $('sWeld').value = 'tig'; $('sWeld').dispatchEvent(new Event('change')); return new Promise(r => setTimeout(r, 400)); });
async function open(page, url = DOG) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url); await dogReady(page); await pinTig(page);
  return errs;
}

test('доберман: страница открылась, раздела «Редактор» не видно, «Заготовки» нет', async ({page}) => {
  const errs = await open(page);
  expect(await page.evaluate(() => CUR.R.parts.length)).toBeGreaterThan(10);
  await expect(page.locator('[data-g="edit"]')).toBeHidden();
  await page.setViewportSize({width: 390, height: 844});
  await expect(page.locator('[data-g="edit"]')).toBeHidden();
  await expect(page.locator('#blank')).toHaveCount(0);
  await expect(page.locator('#bBlank')).toHaveCount(0);
  await expect(page.locator('text=Начать с заготовки')).toHaveCount(0);
  await expect(page.locator('#bOpen')).toBeVisible();
  await expect(page.locator('#bSave')).toBeVisible();
  expect(errs).toEqual([]);
});

test('доберман: правка не включается ни ссылкой с edit, ни при открытии модели', async ({page}) => {
  const errs = await open(page, DOG + '#edit');
  expect(await page.evaluate(() => ({edit: ST.edit, box: $('edBox').hidden}))).toEqual({edit: false, box: true});
  expect(await page.evaluate(() => { const b = blankBox(300, 400, 260); setBase(polyBase(b.V, b.P), {name: 'куб'}); ST.edit = true; $('cEdit').dispatchEvent(new Event('change')); return ST.edit; })).toBe(false);
  expect(errs).toEqual([]);
});

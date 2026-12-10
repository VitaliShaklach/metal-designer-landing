// #236 выпадашка «Гибка»: таблица сравнения, «советуем», подсказка с картинкой, предупреждение. Мастерская и страница коня — один движок.
// Только desktop: npx playwright test tests/e2e/workshop-bend.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 900}});
test.skip(({isMobile}) => isMobile, 'проверка на десктопе; ширину телефона тест ставит сам');

const PAGES = [['мастерская', '/workshop-m3k8w/#f=horsep37', 'horsep37'], ['страница коня', '/horse-r4t9p/', 'horse']];

async function open(page, url, fig) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&ST.fig==="${fig}"&&$("loading").hidden`, null, {timeout: 120000});
  return errs;
}
const metal = page => page.click('.grp[data-g="metal"] .gt');
const pieces = page => page.evaluate('CUR.PC.length');
const row = (page, n) => page.locator(`#bendBox tr[data-n="${n}"]`);
async function calc(page) { await page.click('#bendRun'); await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(7, {timeout: 90000}); }

for (const [name, url, fig] of PAGES) {
  test(`${name}: вместо галочки выпадашка «Гибка», по умолчанию до 6; таблица по «Рассчитать», «советуем» на 4`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await metal(page);
    await expect(page.locator('#cBend')).toHaveCount(0);
    await expect(page.locator('#sBend')).toHaveValue('6');
    await expect(page.locator('#sBend option')).toHaveCount(7);
    expect(await pieces(page)).toBe(52);
    await expect(page.locator('#bendBox tr')).toHaveCount(0);
    await calc(page);
    await expect(row(page, 0).locator('td')).toHaveText(['Без гибки', '176', '0', '37,9']);
    await expect(row(page, 4).locator('td')).toHaveText(['До 4 советуем', '50', '0', '22,6']);
    await expect(page.locator('#bendBox .advice')).toHaveCount(1);
    await expect(page.locator('#sBend option[value="4"]')).toHaveText('До 4 сгибов — советуем');
    await expect(row(page, 6)).toHaveAttribute('aria-selected', 'true');
    await expect(page.locator('#bendBox')).toContainText('гнуть проще, брать первый раз');
    expect(errs).toEqual([]);
  });

  test(`${name}: клик по строке выбирает вариант и пересчитывает куски; предупреждение при больше 3 — один раз на браузер`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, fig); await metal(page); await calc(page);
    await row(page, 3).click();   // 3 сгиба — без предупреждения
    await expect.poll(() => pieces(page)).toBe(63);
    await expect(page.locator('#bendWarn')).toBeHidden();
    await row(page, 4).click();
    await expect(page.locator('#bendWarn')).toBeVisible();
    await expect(page.locator('#bendWarn')).toContainText('согнутое может упереться в стол');
    await expect.poll(() => page.locator('#bendWarn img').evaluate(i => i.naturalWidth)).toBe(900);
    await page.click('#bendWarnOk');
    await expect(page.locator('#bendWarn')).toBeHidden();
    await expect(page.locator('#sBend')).toHaveValue('4');
    await expect.poll(() => pieces(page)).toBe(50);
    await page.waitForTimeout(700);   // проверка ключей расчётов (0,5 с): выбор строки таблицу не сбрасывает
    await expect(page.locator('#bendBox tr[data-n]')).toHaveCount(7);
    await page.selectOption('#sBend', '0');
    await expect.poll(() => pieces(page)).toBe(176);
    await expect(row(page, 0)).toHaveAttribute('aria-selected', 'true');
    await page.selectOption('#sBend', '8');
    await expect.poll(() => pieces(page)).toBe(47);
    await expect(page.locator('#bendWarn')).toBeHidden();
    await page.reload(); await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&$("loading").hidden`, null, {timeout: 120000});
    await metal(page); await page.selectOption('#sBend', '5');
    await expect(page.locator('#bendWarn')).toBeHidden();
    expect(errs).toEqual([]);
  });

  test(`${name}: «?» у «Гибки» — простыми словами и с картинкой, картинка на экране`, async ({page}) => {
    const errs = await open(page, url, fig); await metal(page);
    await page.locator('label:has(#sBend) .tip').scrollIntoViewIfNeeded();
    await page.waitForTimeout(300);   // любая прокрутка прячет подсказку — наводим, когда панель уже встала
    await page.locator('label:has(#sBend) .tip').hover();
    await expect(page.locator('#tipBox')).toContainText('это потолок на один кусок');
    await expect.poll(() => page.locator('#tipBox img').evaluate(i => i.naturalWidth)).toBe(900);
    const b = await page.locator('#tipBox').boundingBox();
    expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(900);
    expect(errs).toEqual([]);
  });
}

test('предел, до которого фигура не дотягивает, неактивен: у куба нет заготовок на 6–8 сгибов', async ({page}) => {
  test.slow();
  const errs = await open(page, '/workshop-m3k8w/#f=horsep37', 'horsep37');
  await page.click('.grp[data-g="edit"] .gt');
  await page.click('#cEdit');
  await page.click('#bBlank');   // заготовка «Куб»
  await page.waitForFunction('CUR.R.parts.length===6');
  await metal(page); await calc(page);
  for (const n of [6, 7, 8]) {
    await expect(row(page, n)).toContainText('для этой фигуры не получается');
    await expect(page.locator(`#sBend option[value="${n}"]`)).toHaveJSProperty('disabled', true);
  }
  await row(page, 8).click({force: true});
  await expect(page.locator('#sBend')).toHaveValue('6');
  // другая фигура или лист — таблица убрана, пункты снова доступны
  await page.selectOption('#sT', '3');
  await expect(page.locator('#bendBox tr')).toHaveCount(0);
  await expect(page.locator('#sBend option[value="8"]')).toHaveJSProperty('disabled', false);
  expect(errs).toEqual([]);
});

test('телефон 390: таблица и предупреждение без прокрутки вбок', async ({page}) => {
  test.slow();
  await page.setViewportSize({width: 390, height: 844});
  await open(page, '/horse-r4t9p/', 'horse');
  await page.click('#drawerBtn'); await metal(page); await calc(page);
  await page.locator('#bendBox tr[data-n="8"]').click();
  await expect(page.locator('#bendWarnOk')).toBeInViewport();
  expect(await page.evaluate('document.documentElement.scrollWidth')).toBeLessThanOrEqual(390);
  expect(await page.evaluate('$("controls").scrollWidth-$("controls").clientWidth')).toBeLessThanOrEqual(0);
});

test('телефон: «?» у «Гибки» открывается нажатием и закрывается вторым', async ({browser}) => {
  const ctx = await browser.newContext({viewport: {width: 390, height: 844}, isMobile: true, hasTouch: true});
  const page = await ctx.newPage();
  await open(page, '/horse-r4t9p/', 'horse');
  await page.tap('#drawerBtn'); await page.tap('.grp[data-g="metal"] .gt');   // только касания: мышь на телефоне не бывает
  const tip = page.locator('label:has(#sBend) .tip');
  await tip.evaluate(e => e.scrollIntoView({block: 'center'}));
  await page.waitForTimeout(800);
  await tip.tap();
  await expect(page.locator('#tipBox img')).toBeVisible();
  const b = await page.locator('#tipBox').boundingBox();
  expect(b.x).toBeGreaterThanOrEqual(0); expect(b.x + b.width).toBeLessThanOrEqual(390);
  expect(b.y).toBeGreaterThanOrEqual(0); expect(b.y + b.height).toBeLessThanOrEqual(844);
  await page.waitForTimeout(900);
  await tip.tap();
  await expect(page.locator('#tipBox')).toBeHidden();
  await ctx.close();
});

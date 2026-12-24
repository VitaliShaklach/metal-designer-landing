// Мастерская, «Боня» (#287): пять фигур и галочка «Линии граней». Только desktop: npx playwright test tests/e2e/bonya.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп; узкий экран — отдельным тестом ниже');

function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
const ready = (page, id) => page.waitForFunction(id => typeof OW !== 'undefined' && OW.on && OW.fig === id && OW.o3 && $('loading').hidden, id, {timeout: 60000});
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
const options = page => page.locator('#figSel option').allTextContents();
const FIGS = [['bonya', 'Боня'], ['bonya1', 'Боня 1 (меши)'], ['bonya2', 'Боня 2'], ['bonya3', 'Боня 3 (ошейник)'], ['bonya4', 'Боня 4']];

test('модель «Боня»: пять фигур, каждая открывается по прямой ссылке, гипс гранями, без ошибок', async ({page}) => {
  const errs = watch(page);
  for (const [id, name] of FIGS) {
    await page.goto('about:blank');
    await page.goto('/workshop-m3k8w/#f=' + id);
    await ready(page, id);
    await expect(page.locator('#modelSel')).toHaveValue('bonya');
    await expect(page.locator('#figSel')).toHaveValue(id);
    await expect(page.locator('#ttl')).toHaveText(name);
    expect(await page.evaluate(() => [!!OW.o3.geo.index, OW.o3.edges.visible])).toEqual([false, true]);
  }
  expect((await options(page)).slice(0, 5)).toEqual(FIGS.map(f => f[1]));
  expect(errs).toEqual([]);
});

test('«Линии граней»: снял — чистый гипс; помнится при смене Бони и после обновления; у других фигур галочки нет', async ({page}) => {
  test.slow();
  const errs = watch(page);
  const lines = () => page.evaluate(() => OW.o3.edges.visible);
  await page.goto('/workshop-m3k8w/#f=bonya4');
  await ready(page, 'bonya4');
  await expect(page.locator('#facetRow')).toBeVisible();
  await page.locator('#cFacet').uncheck();
  expect(await lines()).toBe(false);
  await page.selectOption('#figSel', 'bonya2');
  await ready(page, 'bonya2');
  await expect(page.locator('#cFacet')).not.toBeChecked();
  expect(await lines()).toBe(false);
  await page.reload();
  await ready(page, 'bonya4');   // в адресе осталась bonya4
  await expect(page.locator('#cFacet')).not.toBeChecked();
  expect(await lines()).toBe(false);
  await page.locator('#cFacet').check();
  expect(await lines()).toBe(true);
  await page.selectOption('#modelSel', 'shepherd');
  await dog7Ready(page);
  await expect(page.locator('#facetRow')).toBeHidden();
  await page.selectOption('#modelSel', 'bonya');
  await ready(page, 'bonya');
  await expect(page.locator('#facetRow')).toBeVisible();
  expect(errs).toEqual([]);
});

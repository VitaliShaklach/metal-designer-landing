// Мастерская (#218): панель разметки секциями-выпадашками. Только desktop: npx playwright test tests/e2e/workshop-panel.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');

const DOG = '/workshop-m3k8w/#f=shepherd7_orig';
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
async function prepare(page) {
  await page.evaluate(() => { const c = $('cEdit'); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
}
const isOpen = (page, id) => page.evaluate(id => $(id).open, id);

test('по умолчанию «Разметка» открыта, «Изломы», «Где нет линии», «Близкие места» закрыты; числа — под своей кнопкой', async ({page}) => {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  await page.goto(DOG); await dog7Ready(page); await prepare(page);
  expect(await isOpen(page, 'secMk')).toBe(true);
  for (const id of ['creaseGrp', 'missGrp', 'nearGrp']) expect(await isOpen(page, id), id).toBe(false);
  await expect(page.locator('#mk_line')).toBeVisible();
  await expect(page.locator('#bNear')).toBeHidden();
  await expect(page.locator('#thrGrp')).toHaveText(/Сверка с оригиналом/);
  // числа — в своей секции
  for (const [k, g] of [['missLen', 'missGrp'], ['missGap', 'missGrp'], ['creaseAng', 'creaseGrp'], ['creaseLen', 'creaseGrp'], ['nearEnd', 'nearGrp'], ['crumb', 'nearGrp'], ['step', 'nearGrp']])
    expect(await page.evaluate(k => $('thr-' + k).closest('details').id, k), k).toBe(g);
  // клик по заголовку открывает секцию, остальные не трогает
  await page.click('#nearGrp > summary');
  await expect(page.locator('#bNear')).toBeVisible();
  expect(await isOpen(page, 'secMk')).toBe(true);
  expect(await isOpen(page, 'missGrp')).toBe(false);
  // «⌨» в заголовке «Разметки» открывает клавиши и не сворачивает секцию
  await page.click('#bKeys');
  await expect(page.locator('#keysBox')).toBeVisible();
  expect(await isOpen(page, 'secMk')).toBe(true);
  expect(errs).toEqual([]);
});

test('отметки у закрытых секций: «Изломы · включены», «Близкие места · N»', async ({page}) => {
  await page.goto(DOG); await dog7Ready(page); await prepare(page);
  await expect(page.locator('#fnb-crease')).toHaveText('');
  await page.click('#creaseGrp > summary');
  await page.check('#cCrease');
  await page.click('#creaseGrp > summary');
  expect(await isOpen(page, 'creaseGrp')).toBe(false);
  await expect(page.locator('#fnb-crease')).toHaveText('· включены');
  await expect(page.locator('#fnb-crease')).toBeVisible();
  await page.click('#nearGrp > summary');
  await page.click('#bNear');
  const n = await page.evaluate(() => OW.near.spots.length);
  await page.click('#nearGrp > summary');
  await expect(page.locator('#fnb-near')).toHaveText('· ' + n);
  // у открытой секции отметки не видно
  await page.click('#nearGrp > summary');
  await expect(page.locator('#fnb-near')).toBeHidden();
});

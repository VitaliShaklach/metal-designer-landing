// #245: страницы открываются с полуавтоматом (MIG/MAG) и зазором 1 мм; TIG ставит 0,5; тонкий лист — 0,5; файл фигуры открывается как записан.
// Только desktop: npx playwright test tests/e2e/workshop-weld.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 900}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'проверка на десктопе');

const PAGES = [['мастерская', '/workshop-m3k8w/#f=horsep38', 'ST.fig==="horsep38"'], ['страница коня', '/horse-r4t9p/', 'ST.fig==="horse"'], ['доберман', '/dog-k7q2m/', 'CUR.R.parts.length>10']];
async function open(page, url, cond) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(url);
  await page.waitForFunction(`typeof CUR!=="undefined"&&CUR&&${cond}&&$("loading").hidden&&!camAnim`, null, {timeout: 120000});
  return errs;
}
const state = page => page.evaluate(() => ({weld: ST.weld, gap: ST.gap, sWeld: $('sWeld').value, sGap: $('sGap').value, t: ST.t}));
const nums = page => page.evaluate(() => JSON.stringify([CUR.T, CUR.C]));
const pick = (page, id, v) => page.evaluate(([id, v]) => { $(id).value = v; $(id).dispatchEvent(new Event('change')); return new Promise(r => setTimeout(r, 400)); }, [id, v]);

for (const [name, url, cond] of PAGES) {
  test(`${name}: открывается с полуавтоматом и зазором 1 мм, как после выбора руками; TIG — 0,5; тонкий лист — 0,5`, async ({page}) => {
    test.slow();
    const errs = await open(page, url, cond);
    expect(await state(page)).toEqual({weld: 'mig', gap: 1, sWeld: 'mig', sGap: '1', t: 2});
    expect(await page.evaluate(() => { const o = CUR.N; CUR.N = {sheets: [], used: 0, too: []}; try { return JSON.stringify(sheetGeneral()).includes('полуавтомат (MIG/MAG), 1 мм'); } finally { CUR.N = o; } })).toBe(true);   // штамп листа (раскрой подставлен пустой — он считается по кнопке)
    const start = await nums(page);
    await pick(page, 'sWeld', 'tig');
    expect(await state(page)).toMatchObject({weld: 'tig', gap: 0.5, sGap: '0.5'});
    expect(await nums(page)).not.toBe(start);
    await pick(page, 'sWeld', 'mig');   // руками — те же числа, что при открытии
    expect(await state(page)).toMatchObject({weld: 'mig', gap: 1});
    expect(await nums(page)).toBe(start);
    await pick(page, 'sT', '1');   // тонкий лист: у полуавтомата зазор 0,5
    expect(await state(page)).toMatchObject({weld: 'mig', gap: 0.5, t: 1});
    await pick(page, 'sT', '2');
    expect(await state(page)).toMatchObject({weld: 'mig', gap: 1, t: 2});
    expect(errs).toEqual([]);
  });
}

// строка «Сварка» в «Итого»: на экране то же, что в полях
test('мастерская: в «Итого» — «полуавтомат (MIG/MAG) · зазор шва 1 мм»', async ({page}) => {
  const errs = await open(page, PAGES[0][1], PAGES[0][2]);
  expect(await page.evaluate(() => document.body.textContent.includes('полуавтомат (MIG/MAG) · зазор шва 1 мм'))).toBe(true);
  expect(errs).toEqual([]);
});

// файл фигуры не меняется: TIG и свой зазор — как записаны; старый файл без сварки и зазора — полуавтомат и 0,5, как было до #245
for (const [name, url, cond] of [PAGES[0], PAGES[2]]) test(`${name}: файл фигуры открывается как записан, старый файл без зазора — 0,5`, async ({page}) => {
  test.slow();
  const errs = await open(page, url, cond);
  await page.route('**/api/save', r => r.fulfill({status: 404, body: ''}));
  const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
  const fs = require('fs'), path = require('path'), os = require('os'), file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'n245-')), 'fig.json');
  await dl.saveAs(file);
  const j = JSON.parse(fs.readFileSync(file, 'utf8'));
  expect([j.weld, j.gap]).toEqual(['mig', 1]);
  const load = async (patch, del) => {
    const k = {...j, ...patch}; del.forEach(d => delete k[d]); fs.writeFileSync(file, JSON.stringify(k));
    await page.setInputFiles('#fileIn', file); await page.waitForTimeout(500);
    await page.waitForFunction('CUR&&$("loading").hidden', null, {timeout: 120000});
    return page.evaluate(() => ({weld: ST.weld, gap: ST.gap, sWeld: $('sWeld').value, sGap: $('sGap').value}));
  };
  expect(await load({weld: 'tig', gap: 0.5}, [])).toEqual({weld: 'tig', gap: 0.5, sWeld: 'tig', sGap: '0.5'});
  expect(await load({weld: 'tig', gap: 0.7}, [])).toEqual({weld: 'tig', gap: 0.7, sWeld: 'tig', sGap: '0.7'});
  expect(await load({weld: 'mig', gap: 1.25}, [])).toEqual({weld: 'mig', gap: 1.25, sWeld: 'mig', sGap: '1.25'});
  expect(await load({}, ['weld', 'gap'])).toEqual({weld: 'mig', gap: 0.5, sWeld: 'mig', sGap: '0.5'});
  expect(errs.filter(e => !/404/.test(e))).toEqual([]);
});

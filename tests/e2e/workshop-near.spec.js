// Мастерская (#204): «Близкие места» — по одному месту, правка только по нажатию, Ctrl+Z. Только desktop: npx playwright test tests/e2e/workshop-near.spec.js --project=desktop
// Модель коня (workshop-m3k8w/models/horse/horse.glb, 53 МБ) в git не входит: без неё тесты с конём пропускаются.
// Разметка коня .20 (фикстура workshop-m3k8w/tools/fixtures/horse-20.json): кнопки «Открыть разметку» в мастерской нет — кладём её в браузер под ключ разметки коня
// и перезагружаем страницу, как tests/e2e/model-switch.spec.js кладёт разметку коня.
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const HORSE_GLB = path.join(__dirname, '../../workshop-m3k8w/models/horse/horse.glb');
const MK20 = JSON.parse(fs.readFileSync(path.join(__dirname, '../../workshop-m3k8w/tools/fixtures/horse-20.json'), 'utf8')).mk;
const KEY = 'shepherd-mk-file:Конь на стену.glb';   // ключ разметки коня (как в model-switch.spec.js)

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'мастерская — только десктоп');
test.beforeEach(({page}) => page.addInitScript(() => addEventListener('DOMContentLoaded', () => document.querySelectorAll('#mkBox details').forEach(d => { d.open = true; }))));   // #218: секции-выпадашки разметки закрыты по умолчанию — тест открывает их, как Виталий руками

const DOG = '/workshop-m3k8w/#f=shepherd7_orig', HORSE = '/workshop-m3k8w/#f=horse_orig';
const dog7Ready = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.id === 'shepherd7_orig' && OW.o3 && $('loading').hidden, null, {timeout: 120000});
const horseReady = page => page.waitForFunction(() => typeof OW !== 'undefined' && OW.on && OW.fig === 'horse_orig' && ST.ver === 0 && OW.o3 && $('loading').hidden, null, {timeout: 120000});
// «Сохранить» не пишет в настоящий каталог markup/: сервер «не отвечает» — файл скачивается (как в model-switch.spec.js)
const noServer = page => page.route('**/api/save', r => r.fulfill({status: 404, body: ''}));
function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  return errs;
}
async function prepare(page) {
  await page.evaluate(() => { const c = $('cEdit'); if (!c.checked) { c.checked = true; c.dispatchEvent(new Event('change')); } MK.fine = true; $('controls').querySelector('[data-g="edit"]').classList.remove('shut'); renderAll(); });
}
const N = page => page.evaluate(() => OW.near && OW.near.key ? OW.near.spots.length : -1);
const info = page => page.locator('#nearInfo').textContent();
const mkNow = page => page.evaluate(() => mkSave(ST.mk));
// перейти к первому месту вида kind кнопкой «Пропустить» (как Виталий)
async function skipTo(page, kind) {
  const k = await page.evaluate(kind => OW.near.spots.findIndex((s, i) => i >= OW.near.k && s.kind === kind), kind);
  expect(k, 'есть место «' + kind + '»').toBeGreaterThanOrEqual(0);
  const from = await page.evaluate(() => OW.near.k);
  for (let i = from; i < k; i++) await page.click('#bNearSkip');
  expect(await page.evaluate(() => OW.near.spots[OW.near.k].kind)).toBe(kind);
}

test('конь, разметка .20: «Близкие места (N)» → место, «Пропустить», «Свести» + Ctrl+Z, «Удалить крошку» + Ctrl+Z, устаревшее не правится, «Сохранить» → строка', async ({page}) => {
  test.skip(!fs.existsSync(HORSE_GLB), 'нет модели коня (horse.glb не в git)');
  test.slow();
  const errs = watch(page);
  await noServer(page);
  await page.goto(DOG);
  await dog7Ready(page);
  await page.evaluate(([k, v]) => { localStorage.clear(); localStorage.setItem(k, v); }, [KEY, JSON.stringify(MK20)]);
  await page.goto(HORSE);
  await page.reload();
  await horseReady(page);
  await prepare(page);
  const mk0 = await mkNow(page);
  // кнопка показывает число мест, разметку не меняет
  const n = await N(page);
  expect(n).toBeGreaterThan(0);
  await expect(page.locator('#nearLbl')).toHaveText('Близкие места (' + n + ')');
  await expect(page.locator('#nearBox')).toBeHidden();
  await page.click('#bNear');
  await expect(page.locator('#nearBox')).toBeVisible();
  expect(await info(page)).toMatch(new RegExp('^Место 1 из ' + n + ': '));
  expect(await page.evaluate(() => document.querySelectorAll('.nearring').length)).toBe(1);
  expect(await mkNow(page)).toBe(mk0);
  // известные места разметки .20: у (32, 885, 126) и крошка у (96, 946, 176)
  expect(await page.evaluate(() => OW.near.spots.some(s => Math.hypot(s.at[0] - 32.27, s.at[1] - 884.75, s.at[2] - 126.22) < 2))).toBe(true);
  expect(await page.evaluate(() => OW.near.spots.some(s => s.kind === 'crumb' && Math.hypot(s.at[0] - 95.7, s.at[1] - 946.56, s.at[2] - 175.9) < 1.5))).toBe(true);
  // «Пропустить» → следующее место, N не изменилось
  await page.click('#bNearSkip');
  expect(await info(page)).toMatch(new RegExp('^Место 2 из ' + n + ': '));
  expect(await N(page)).toBe(n);
  expect(await mkNow(page)).toBe(mk0);
  // «Свести» на месте «концы»: N меньше, этого места нет; «Удалить крошку» скрыта. Ctrl+Z — всё как было
  await skipTo(page, 'end');
  await expect(page.locator('#bNearDel')).toBeHidden();
  await expect(page.locator('#bNearFix')).toBeVisible();
  const was = await page.evaluate(() => OW.near.spots[OW.near.k]);
  await page.click('#bNearFix');
  const n1 = await N(page);
  expect(n1).toBeLessThan(n);
  expect(await page.evaluate(w => OW.near.spots.some(s => s.kind === w.kind && Math.hypot(s.at[0] - w.at[0], s.at[1] - w.at[1], s.at[2] - w.at[2]) < 0.01), was)).toBe(false);
  expect(await mkNow(page)).not.toBe(mk0);
  await expect(page.locator('#nearBox')).toBeVisible();
  await page.keyboard.press('Control+z');
  expect(await N(page)).toBe(n);
  expect(await mkNow(page)).toBe(mk0);
  // «Удалить крошку» — только у крошки; линий меньше, Ctrl+Z вернул
  await skipTo(page, 'crumb');
  await expect(page.locator('#bNearFix')).toBeHidden();
  await expect(page.locator('#bNearDel')).toBeVisible();
  const lines = await page.evaluate(() => ST.mk.length);
  await page.click('#bNearDel');
  const lines1 = await page.evaluate(() => ST.mk.length);
  expect(lines1).toBeLessThan(lines);
  expect(lines - lines1).toBeLessThanOrEqual(2);
  await page.keyboard.press('Control+z');
  expect(await mkNow(page)).toBe(mk0);
  expect(await N(page)).toBe(n);
  // линию открытого места стёрли (то же, что «Ластик»: mkErase + mkReplace) — панель показывает другое место, а не старое
  const cur = await page.evaluate(() => OW.near.spots[OW.near.k]);
  await page.evaluate(i => { mkDo(mkReplace, mkErase(ST.mk, mkSides(ST.mk[i]).map((_, j) => ({i, j})))); renderAll(); }, cur.i);
  const now = await page.evaluate(() => OW.near.spots[OW.near.k]);
  expect(now && !(now.kind === cur.kind && Math.hypot(now.at[0] - cur.at[0], now.at[1] - cur.at[1], now.at[2] - cur.at[2]) < 0.01 && Math.abs(now.d - cur.d) < 0.01)).toBe(true);
  await page.keyboard.press('Control+z');
  expect(await mkNow(page)).toBe(mk0);
  // разметка поменялась мимо панели (без перерисовки) — «Свести» устаревшее место не правит
  await skipTo(page, 'end');
  const stale = await page.evaluate(() => { const s = OW.near.spots[OW.near.k]; ST.mk = ST.mk.filter((_, i) => i !== s.i); MK.ver++; return mkSave(ST.mk); });
  await page.click('#bNearFix');
  expect(await mkNow(page), '«Свести» не сработало: места уже нет').toBe(stale);
  await expect(page.locator('#msg')).toContainText('Разметка поменялась');
  await page.evaluate(() => { mkSet(JSON.parse(localStorage.getItem(mkKey(mkFig())))); renderAll(); });
  expect(await mkNow(page)).toBe(mk0);
  // порог «Концы ближе» 1 мм — мест меньше; вернули 6 — столько же
  await page.fill('#thr-nearEnd', '1'); await page.dispatchEvent('#thr-nearEnd', 'change');
  expect(await N(page)).toBeLessThan(n);
  await page.fill('#thr-nearEnd', '6'); await page.dispatchEvent('#thr-nearEnd', 'change');
  expect(await N(page)).toBe(n);
  // «Сохранить» — файл сохранён (скачан), строка «Близких мест: N — посмотреть»; клик открывает первое место
  await page.click('#bNear');
  await expect(page.locator('#nearBox')).toBeHidden();
  await Promise.all([page.waitForEvent('download'), page.click('#bSave')]);
  await expect(page.locator('#nearSave')).toBeVisible();
  await expect(page.locator('#nearSave')).toHaveText('Близких мест: ' + n + ' — посмотреть');
  await page.click('#nearSave');
  await expect(page.locator('#nearBox')).toBeVisible();
  expect(await info(page)).toMatch(new RegExp('^Место 1 из ' + n + ': '));
  await expect(page.locator('#nearSave')).toBeHidden();
  expect(errs.filter(e => !/status of 404/.test(e)), 'кроме 404 от «сервер не отвечает» (noServer)').toEqual([]);
  expect(errs.length).toBeLessThanOrEqual(1);
});

test('Овчарка 7: та же кнопка — два конца в 2 мм (одна половина, «Симметрия») → одно место, «Свести», зеркальная копия поправилась сама, Ctrl+Z', async ({page}) => {
  test.slow();
  const errs = watch(page);
  await page.goto(DOG);
  await page.evaluate(() => localStorage.clear());
  await page.reload();
  await dog7Ready(page);
  await prepare(page);
  await page.evaluate(() => { mkSet([]); mkDo(mkPush, [{k: 'line', pts: [[60, 500, 100], [60, 600, 100]]}, {k: 'line', pts: [[61, 602, 100], [60, 650, 100]]}]); renderAll(); });
  expect(await page.evaluate(() => ST.sym)).toBe(true);
  await expect(page.locator('#nearLbl')).toHaveText('Близкие места (1)');
  await page.click('#bNear');
  expect(await info(page)).toMatch(/^Место 1 из 1: концы в 2,2 мм друг от друга$/);
  const mk0 = await mkNow(page);
  await page.click('#bNearFix');
  expect(await N(page)).toBe(0);
  expect(await page.evaluate(() => ST.mk[1].pts[0])).toEqual([60, 600, 100]);
  await expect(page.locator('#nearNote')).toHaveText('Близких мест нет');
  await expect(page.locator('#msg')).toHaveText('Сведено — зеркальная копия по «Симметрии» поправилась сама. Ctrl+Z — отменить');
  await page.keyboard.press('Control+z');
  expect(await mkNow(page)).toBe(mk0);
  expect(await N(page)).toBe(1);
  expect(errs).toEqual([]);
});

test('подсказка «?» у «Близкие места» — текст из тикета', async ({page}) => {
  await page.goto(DOG);
  await dog7Ready(page);
  await prepare(page);
  await page.hover('#bNear .tip');
  await expect(page.locator('#tipBox')).toBeVisible();
  expect(await page.locator('#tipBox').textContent()).toBe('Места разметки, где линии почти сходятся: концы ближе „Концы ближе“, крошки короче „Крошка короче“, конец не дошёл до чужой линии („Ступенька ближе“). Камера подлетает к месту: „Свести“ — короткая линия дотягивается до длинной, „Удалить крошку“, „Пропустить“. Зеркальное место правится тем же нажатием. Сама ничего не правит; Ctrl+Z — отменить.');
  await expect(page.locator('#thr-nearEnd')).toHaveValue('6');
  await expect(page.locator('#thr-crumb')).toHaveValue('5');
  await expect(page.locator('#thr-step')).toHaveValue('6');
});

// Страница «Прототип» prototip-r6x3d/ (#269). Только её и гоняем: страница ни с чем не связана.
//   NODE_OPTIONS=--use-system-ca npx playwright test tests/e2e/prototip.spec.js -c .superpowers/eyes/pw8232.config.js --reporter=line
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../prototip-r6x3d'), URL_ = '/prototip-r6x3d/';
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const LEGS = ['asis', 'step2', 'step', 'show', 'stand'], MUZ = ['orig', 'deep'];
const IDS = LEGS.flatMap(l => MUZ.map(m => l + '-' + m));

function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push(r.url()));
  return errs;
}
const shown = (page, id) => page.waitForFunction(id => document.body.dataset.shown === id, id);
async function open(page, id = 'asis-orig') {
  const errs = watch(page);
  await page.goto(URL_);
  await shown(page, id);
  return errs;
}
const noScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const btn = (page, k, v) => page.locator(`[data-k="${k}"][data-v="${v}"]`);

test('данные: 10 тел без хвоста, дыра закрыта, хвост описан как у Блендера', () => {
  expect(fs.readdirSync(DIR + '/body').sort()).toEqual(IDS.map(i => i + '.json').sort());
  for (const id of IDS) {
    const {V, F} = json('body/' + id + '.json'), E = new Map();
    for (let i = 0; i < F.length; i += 3) for (let k = 0; k < 3; k++) { const e = F[i + k] + ',' + F[i + (k + 1) % 3]; E.set(e, (E.get(e) || 0) + 1); }
    expect([...E.values()].every(n => n === 1), id + ': ребро дважды в одну сторону').toBe(true);
    expect([...E.keys()].filter(e => { const [a, b] = e.split(','); return !E.has(b + ',' + a); }), id + ': открытые рёбра').toEqual([]);
    let zmin = 1e9; for (let i = 2; i < V.length; i += 3) zmin = Math.min(zmin, V[i]);
    expect(zmin, id + ': хвоста в теле нет').toBeGreaterThan(-560);       // хвост уходил до z = −760
  }
  const t = json('tail.json');
  expect(t.ax[0]).toEqual([-375, 547, 44, 30]);            // TAIL_BONYA после sit(…, [1, .8, .4])
  expect(t.ax[1]).toEqual([-430, 517.6, 48, 34]);
  expect(t.ax[8]).toEqual([-750, 122, 24, 19]);
  expect(t.tip).toEqual([-760, 125]);
});

test('страница: открывается без ошибок, кнопки ног, морд и видов, подпись у стыка', async ({page}) => {
  const errs = await open(page);
  expect(await page.locator('[data-k="legs"]').allTextContents()).toEqual(['как была', 'шаг, как на фото', 'шаг', 'выставочная', 'стойка как на фото']);
  expect(await page.locator('[data-k="muz"]').allTextContents()).toEqual(['как была', 'глубже']);
  expect(await page.locator('[data-c]').allTextContents()).toEqual(['Сбоку', 'Другой бок', '3/4', 'Спереди', 'Сзади']);
  await expect(page.locator('h1')).toHaveText('Боня — хвост');
  await expect(page).toHaveTitle('Боня — подбор хвоста');
  await expect(page.locator('#cap')).toHaveText('У корня — стык, на эскизах будет гладко');
  await expect(btn(page, 'legs', 'asis')).toHaveAttribute('aria-pressed', 'true');
  await expect(btn(page, 'muz', 'orig')).toHaveAttribute('aria-pressed', 'true');
  expect(await page.locator('input[type=range]').count()).toBe(0);      // ползунки — в следующем тикете
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('хвост: по умолчанию лежит в габарите прежнего хвоста ±15 мм', async ({page}) => {
  await open(page);
  const [lo, hi, n] = await page.evaluate(() => {
    const P = __proto.tail.attributes.position.array, a = [1e9, 1e9, 1e9], b = [-1e9, -1e9, -1e9];
    for (let i = 0; i < P.length; i += 3) for (let k = 0; k < 3; k++) { a[k] = Math.min(a[k], P[i + k]); b[k] = Math.max(b[k], P[i + k]); }
    return [a, b, P.every(Number.isFinite)];
  });
  expect(n).toBe(true);
  const [[zl, yl, xl], [zh, yh, xh]] = json('tail.json').box;      // [z, y, x]
  const [x0, y0, z0] = lo, [x1, y1, z1] = hi;
  for (const [got, want] of [[z0, zl], [z1, zh], [y0, yl], [y1, yh], [x0, xl], [x1, xh]]) expect(Math.abs(got - want)).toBeLessThanOrEqual(15);
});

test('ноги и морда: все 10 тел грузятся', async ({page}) => {
  const errs = await open(page);
  for (const id of IDS) {
    const [l, m] = id.split('-');
    await btn(page, 'legs', l).click(); await btn(page, 'muz', m).click();
    await shown(page, id);
    await expect(btn(page, 'legs', l)).toHaveAttribute('aria-pressed', 'true');
    await expect(btn(page, 'muz', m)).toHaveAttribute('aria-pressed', 'true');
    expect(await page.evaluate(() => body.children[0].geometry.attributes.position.count / 3)).toBeGreaterThan(2000);
    expect(await page.evaluate(() => s.children.includes(tail))).toBe(true);      // хвост на месте при любых ногах
  }
  expect(errs).toEqual([]);
});

test('быстрая смена: показано последнее выбранное', async ({page}) => {
  const errs = await open(page);
  await page.evaluate(() => {
    const c = (k, v) => document.querySelector(`[data-k="${k}"][data-v="${v}"]`).click();
    c('legs', 'step'); c('legs', 'show'); c('muz', 'deep'); c('legs', 'stand'); c('muz', 'orig'); c('muz', 'deep');
  });
  await shown(page, 'stand-deep');
  await page.waitForTimeout(600);                          // ответы старых загрузок уже пришли
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('stand-deep');
  expect(await page.evaluate(() => s.children.filter(c => c.isGroup).length)).toBe(2);      // тело и хвост, старого нет
  await expect(btn(page, 'legs', 'stand')).toHaveAttribute('aria-pressed', 'true');
  await expect(btn(page, 'muz', 'deep')).toHaveAttribute('aria-pressed', 'true');
  expect(errs).toEqual([]);
});

test('виды: 5 кнопок ставят камеру', async ({page}) => {
  await open(page);
  const eye = () => page.evaluate(() => cam.position.toArray().map(Math.round));
  const seen = [];
  for (const [v, test_] of [['side', p => p[0] < -2000 && Math.abs(p[2] + 100) < 5], ['left', p => p[0] > 2000], ['tq', p => p[0] < 0 && p[2] > 0], ['front', p => p[2] > 2000 && Math.abs(p[0]) < 5], ['back', p => p[2] < 0 && p[0] < 0]]) {
    await page.click(`[data-c="${v}"]`);
    const p = await eye();
    expect(test_(p), v + ' ' + p).toBe(true);
    await expect(page.locator(`[data-c="${v}"]`)).toHaveAttribute('aria-pressed', 'true');
    seen.push(p.join());
  }
  expect(new Set(seen).size).toBe(5);
});

test('раскладка: на десктопе панель слева, на телефоне сцена сверху и без прокрутки вбок', async ({page, isMobile}) => {
  await open(page);
  await noScroll(page);
  const L = await page.locator('#list').boundingBox(), S = await page.locator('#stage').boundingBox();
  if (!isMobile) { expect(L.x + L.width).toBeLessThanOrEqual(S.x + 1); expect(S.width).toBeGreaterThan(900); }
  else { expect(S.y).toBeLessThan(L.y); expect(S.height).toBeGreaterThan(844 * .4); expect(L.width).toBeLessThanOrEqual(390); }
});

test('в файлах страницы нет «мастерск» и путей к «Эскизам»', () => {
  for (const f of ['index.html', 'app.js', 'tail.js', 'style.css', 'tail.json']) {
    const t = fs.readFileSync(path.join(DIR, f), 'utf8');
    expect(t, f).not.toMatch(/мастерск/i);
    expect(t, f).not.toMatch(/eskizy/i);
  }
});

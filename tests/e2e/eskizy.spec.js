// Страница эскизов eskizy-t8w2k/ (#249), с #281 вместе с головой Бони. Только её и гоняем, когда правим эскизы: другие фигуры она не трогает.
//   npx playwright test tests/e2e/eskizy.spec.js (~2 мин)
const {test, expect} = require('@playwright/test');
const fs = require('fs'), path = require('path');
const DIR = path.join(__dirname, '../../eskizy-t8w2k'), URL_ = '/eskizy-t8w2k/';
const json = f => JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'));
const LIST = json('list.json');
const mix = (...parts) => parts.reduce((a, p) => a.flatMap(x => p.map(y => x ? x + '-' + y : y)), ['']);
const LEGS = ['asis', 'step2', 'step', 'show', 'stand'], TAILS = ['down', 'out', 'sabre', 'bonya'];
const START = 'bonya-asis-sabre-27', WAS0 = 'was-asis-down-orig';      // START — начальная страница, WAS0 — исходная «Было» (#was)
const NUM = [...Array(28).keys()].map(String), VIDY = ['prev', 'lips', ...NUM], LEGS27 = 'Другие ноги — у варианта 27.';
const WAS = mix(['was'], LEGS, TAILS, ['orig']), ORIGINAL = mix(['original'], LEGS, TAILS, ['orig']);
const BONYA = [...mix(['bonya'], ['asis'], ['live', ...TAILS], VIDY), ...mix(['bonya'], LEGS.slice(1), ['live', ...TAILS], ['27', 'prev', 'lips'])];      // другие ноги — только на теле 27
const IDS = [...WAS, ...ORIGINAL, ...BONYA];

test('данные: в списке все сочетания, в папке — только их сетки', () => {
  expect([WAS.length, ORIGINAL.length, BONYA.length, new Set(IDS).size]).toEqual([20, 20, 210, 250]);
  expect([...LIST.ready].sort()).toEqual([...IDS].sort());
  // у «Бони» файл на вид, а не на сочетание: хвосты и ноги к нему страница добавляет сама
  expect(fs.readdirSync(DIR + '/models').map(f => f.replace('.json', '')).sort()).toEqual([...WAS, ...ORIGINAL, ...VIDY.map(v => 'bonya-' + v)].sort());
  expect(LIST.models.map(m => m.name)).toEqual(['Оригинал', 'Было', 'Боня']);
  expect(LIST.options.map(g => g.name)).toEqual(['Ноги', 'Хвост', 'Морда']);
  expect(LIST.start).toBe(START);
  expect(NUM.every(n => LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === n).note)).toBe(true);
});

const Pick = require('../../eskizy-t8w2k/pick.js');
const at = (h, l = LIST) => Pick.parse(l, h), openId = h => Pick.id(LIST, at(h)), title = h => Pick.title(LIST, at(h));
const via = (h, steps, l = LIST) => { let st = at(h, l), note = ''; for (const [k, v] of steps) ({st, note} = Pick.choose(l, st, k, v)); return [Pick.id(l, st), note]; };      // несколько нажатий подряд → [что открыто, строка от последнего]
const go = (h, k, v, l) => via(h, [[k, v]], l);

test('выбор: ссылка и подпись; старые и битые ссылки открывают начальную страницу', () => {
  expect(title('#' + START)).toBe('Боня · ноги: как была · хвост саблей · вариант 27');
  expect(title('#bonya-step-down-prev')).toBe('Боня · ноги: шаг · хвост опущен · морда как была');
  expect(title('#bonya-asis-live-lips')).toBe('Боня · ноги: как была · хвост ползунками · морда опущенная');
  expect(title('#was-step2-bonya-orig')).toBe('Было · ноги: шаг, как на фото · хвост Бони · морда как была');
  for (const id of IDS) expect(openId('#' + id)).toBe(id);
  expect(openId('#was')).toBe(WAS0);                        // старая ссылка — на исходную «Было»
  for (const old of ['', '#e', '#bonya', '#was-step2', '#ears-asis-sabre-brow', '#bonya-asis-down-orig', '#was-asis-down-deep', '#step2-out-orig', '#bonya-asis-sabre-28', '#bonya-step-sabre-12', '#%E0%A4%A']) expect(openId(old), old).toBe(START);
});

test('выбор: нажатое остаётся, остальное — сколько можно, и потом возвращается', () => {
  // меняем одно — остальное на месте, исходное состояние не портится
  const from = at('#bonya-asis-down-12');
  expect(Pick.id(LIST, Pick.choose(LIST, from, 'tail', 'out').st)).toBe('bonya-asis-out-12');
  expect(Pick.id(LIST, from)).toBe('bonya-asis-down-12');
  expect(go('#was-show-out-orig', 'model', 'original')).toEqual(['original-show-out-orig', '']);
  // морда у моделей своя: у «Бони» сначала 27, а не прежняя, и об этом молчим
  expect(go('#was', 'model', 'bonya')).toEqual(['bonya-asis-down-27', '']);
  expect(go('#bonya-asis-sabre-12', 'model', 'was')).toEqual(['was-asis-sabre-orig', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['model', 'original'], ['model', 'bonya']])).toEqual(['bonya-asis-sabre-12', '']);
  expect(go('#was-step-out-orig', 'model', 'bonya')).toEqual(['bonya-step-out-27', '']);
  expect(via('#was-step-out-orig', [['model', 'bonya'], ['model', 'was']])).toEqual(['was-step-out-orig', '']);
  // хвост «ползунками» — только у «Бони»
  expect(go('#bonya-asis-live-27', 'model', 'was')).toEqual(['was-asis-down-orig', '«ползунками» — только для «Боня», показан «опущен».']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['model', 'bonya']])).toEqual(['bonya-asis-live-27', '']);
  expect(via('#bonya-asis-live-27', [['model', 'was'], ['tail', 'out'], ['model', 'bonya']])).toEqual(['bonya-asis-out-27', '']);      // сам выбрал хвост — он и остаётся
  // другие ноги — только на теле 27: у номера 27 и у прежних морд
  expect(go('#bonya-asis-sabre-12', 'legs', 'step')).toEqual(['bonya-step-sabre-27', LEGS27]);
  expect(go('#bonya-step-sabre-27', 'muzzle', '12')).toEqual(['bonya-asis-sabre-12', LEGS27]);
  expect(go('#bonya-show-sabre-27', 'muzzle', 'prev')).toEqual(['bonya-show-sabre-prev', '']);
  expect(go('#bonya-show-live-lips', 'legs', 'stand')).toEqual(['bonya-stand-live-lips', '']);
  expect(via('#bonya-asis-sabre-12', [['model', 'was'], ['legs', 'step'], ['model', 'bonya']])).toEqual(['bonya-step-sabre-27', LEGS27]);
});

test('выбор: чего нет в списке — серое и «в разработке»; что грузить заранее', () => {
  // список, где у «Было» нет сабли, а у её «шага» — ещё вытянутого хвоста и «Хвоста Бони»
  const CUT = {...LIST, ready: LIST.ready.filter(i => !/^was-\w+-sabre-|^was-step-(out|bonya)-/.test(i))};
  expect(Pick.can(LIST, at('#was'), 'tail', 'sabre')).toBe(true);
  expect(Pick.can(CUT, at('#was', CUT), 'tail', 'sabre')).toBe(false);
  expect(go('#was', 'tail', 'sabre', CUT)).toEqual([WAS0, '']);
  expect(go('#bonya-asis-sabre-5', 'model', 'was', CUT)).toEqual([WAS0, 'Хвост «саблей» в разработке, показан «опущен».']);
  expect(go('#was-asis-out-orig', 'legs', 'step', CUT)).toEqual(['was-step-down-orig', 'Хвост «вытянут» в разработке, показан «опущен».']);
  expect(go('#was-asis-bonya-orig', 'legs', 'step', CUT)).toEqual(['was-step-down-orig', '«Хвост Бони» в разработке, показан «опущен».']);
  // кнопки моделей
  const items = m => Pick.groups(LIST, m).map(g => g.items.map(i => i.id));
  expect(items('was')).toEqual([LEGS, TAILS, ['orig']]);
  expect(items('original')).toEqual(items('was'));
  expect(items('bonya')).toEqual([LEGS, ['live', ...TAILS], VIDY]);
  // в одном клике
  expect(Pick.near(LIST, at('#was')).sort()).toEqual([...LEGS.slice(1).map(l => `was-${l}-down-orig`), ...['out', 'sabre', 'bonya'].map(t => `was-asis-${t}-orig`), 'original-asis-down-orig', 'bonya-asis-down-27'].sort());
  expect(Pick.near(LIST, at('')).sort()).toEqual([...LEGS.slice(1).map(l => `bonya-${l}-sabre-27`), ...['live', 'down', 'out', 'bonya'].map(t => `bonya-asis-${t}-27`), ...VIDY.filter(v => v !== '27').map(v => 'bonya-asis-sabre-' + v), 'original-asis-sabre-orig', 'was-asis-sabre-orig'].sort());
});

// ---------- страница
function watch(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  page.on('requestfailed', r => errs.push(r.url()));
  return errs;
}
const shown = (page, id) => page.waitForFunction(id => document.body.dataset.shown === id, id);
// без адреса — прежняя модель: большинство проверок на ней; начальная страница («Уши Бони») — open(page, '', START)
async function open(page, hash = '#step2-out-orig', id = hash.slice(1)) {
  const errs = watch(page);
  await page.goto(URL_ + hash);
  await shown(page, id);
  return errs;
}
const model = async (page, m) => {                           // прежние модели свёрнуты — сначала раскрыть
  if (await page.evaluate(m => { const d = document.querySelector(`[data-model="${m}"]`).closest('details'); return !!d && !d.open; }, m)) await page.click('#old summary');
  await page.click(`[data-model="${m}"]`);
};
const opt = (page, g, v) => page.click(`[data-opt="${g}"][data-val="${v}"]`);
const pick = async (page, id) => {                          // нажать всё, из чего состоит сочетание
  const [m, ...v] = id.split('-');
  await model(page, m);
  for (const [k, g] of (v.length === 3 ? ['legs', 'tail', 'muzzle'] : ['tail', 'muzzle']).entries()) await opt(page, g, v[k]);
};
const pressed = page => page.locator('#pick button[aria-pressed="true"]').evaluateAll(b => b.map(x => x.textContent));
const eye = page => page.evaluate(() => cam.position.toArray().map(Math.round));
const noScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);

test('главные модели: все кнопки видны, прежние варианты свёрнуты', async ({page, isMobile}) => {
  const errs = await open(page, '#was', WAS0);
  const vis = page.locator('#pick button:visible');
  expect(await vis.evaluateAll(b => b.map(x => x.firstChild.textContent))).toEqual(['Было', 'Боня', 'Оригинал', 'Уши Бони', 'как была', 'шаг, как на фото', 'шаг', 'выставочная', 'стойка как на фото', 'опущен', 'вытянут', 'саблей', 'Хвост Бони', 'как была', 'глубже', ...['Голова 1', 'Голова 2', 'Голова 3']]);
  expect(await page.locator('#pick section h2:visible').allTextContents()).toEqual(['Модель', 'Ноги', 'Хвост', 'Морда']);      // ползунков у «Было» нет
  await expect(page.locator('#pick input[type=range]:visible')).toHaveCount(0);
  expect(await pressed(page)).toEqual(['Было', 'как была', 'опущен', 'как была']);
  expect(await page.locator('#pick button:visible:disabled').evaluateAll(b => b.map(x => x.textContent))).toEqual([...(MISSING.length ? ['вытянут', 'саблей', 'Хвост Бони'].filter((t, k) => MISSING.includes(`was-asis-${['out', 'sabre', 'bonya'][k]}-orig`)).map(t => t + 'в разработке') : []), ...['Голова 1', 'Голова 2', 'Голова 3'].map(t => t + 'в разработке')]);      // пробные носы собраны только у «Бони»
  await expect(page.locator('#old summary')).toHaveText('Прежние варианты (4)');
  expect(await page.locator('#old').evaluate(d => d.open)).toBe(false);
  await expect(page.locator('#title')).toHaveText('Было · ноги: как была · хвост опущен · морда как была');
  await noScroll(page);
  const box = (g, v) => page.locator(`[data-opt="${g}"][data-val="${v}"]`).boundingBox();
  const [a, b, last] = [await box('legs', 'asis'), await box('legs', 'step2'), await box('muzzle', 'deep')];
  if (isMobile) {
    const [p, q] = [await page.locator('[data-model="was"]').boundingBox(), await page.locator('[data-model="bonya"]').boundingBox()];
    expect([q.y, q.x > p.x], 'модели').toEqual([p.y, true]);
  }
  if (isMobile) for (const [g, l, r] of [['legs', 'asis', 'step2'], ['tail', 'down', 'out'], ['tail', 'sabre', 'bonya'], ['muzzle', 'orig', 'deep']]) {      // два столбца
    const [p, q] = [await box(g, l), await box(g, r)];
    expect([q.y, q.x > p.x], g + ' ' + r).toEqual([p.y, true]);
  }
  else {
    expect(b.y).toBeGreaterThan(a.y);
    expect(await page.locator('#list').evaluate(l => l.scrollTop)).toBe(0);
    expect(last.y + last.height).toBeLessThanOrEqual(900);
  }
  expect(errs).toEqual([]);
});

// каждая кнопка открывает свою сетку, остальное не сбивается
const NAMES = {legs: {asis: 'как была', step2: 'шаг, как на фото', step: 'шаг', show: 'выставочная', stand: 'стойка как на фото'}, tail: {down: 'опущен', out: 'вытянут', sabre: 'саблей', bonya: 'Бони', live: 'ползунками'}, muzzle: {orig: 'как была', deep: 'глубже', lips: 'опущенная', brow: 'опущенная, брови и глаза'}};
const say = id => {
  const v = id.split('-'), m = v.shift(), z = v.pop(), t = v.pop();
  return LIST.models.find(x => x.id === m).name + (v[0] ? ` · ноги: ${NAMES.legs[v[0]]}` : '') + ` · хвост ${NAMES.tail[t]} · морда ${NAMES.muzzle[z]}`;
};
for (const [what, ids] of [['«Было»', WAS], ['«Оригинал»', ORIGINAL]]) test('каждая кнопка открывает свою сетку, остальное не сбивается: ' + what, async ({page}) => {
  test.setTimeout(ids.length > 50 ? 300000 : 180000);
  const errs = await open(page);
  await page.click('[data-c="tq"]');
  const at = await eye(page);
  for (const id of ids) {
    await pick(page, id);
    await shown(page, id);
    expect(await page.evaluate(() => tri()), id).toBe(json(`models/${id}.json`).F.length / 3);
    await expect(page.locator('#title')).toHaveText(say(id));
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await eye(page), id).toEqual(at);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('заранее грузятся только сетки в одном клике', async ({page}) => {
  const asked = [];
  page.on('request', r => { const m = r.url().match(/models\/(.+)\.json/); if (m) asked.push(m[1]); });
  await open(page, '#was', WAS0);
  await page.waitForTimeout(1500);
  expect(asked.sort()).toEqual([WAS0, 'bonya-asis-down-orig', 'original-asis-down-orig', 'ears-asis-down-orig', 'was-asis-down-deep', 'was-asis-out-orig', 'was-asis-sabre-orig', 'was-asis-bonya-orig', ...LEGS.slice(1).map(l => `was-${l}-down-orig`)].sort());
});

test('«Было» ↔ «Боня»: ноги, хвост, морда и ракурс на месте', async ({page}) => {
  const errs = await open(page, '#was-show-down-deep');
  await page.click('[data-c="tq"]');
  const at = await eye(page);
  for (const [m, id] of [['bonya', 'bonya-show-down-deep'], ['was', 'was-show-down-deep'], ['bonya', 'bonya-show-down-deep']]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual([m === 'was' ? 'Было' : 'Боня', 'выставочная', 'опущен', 'глубже']);
    expect(await eye(page), id).toEqual(at);
  }
  await expect(page.locator('#title')).toHaveText('Боня · ноги: выставочная · хвост опущен · морда глубже');
  await opt(page, 'legs', 'asis');
  await opt(page, 'muzzle', 'orig');
  await shown(page, 'bonya-asis-down-orig');
  await expect(page.locator('#title')).toHaveText('Боня · ноги: как была · хвост опущен · морда как была');
  expect(errs).toEqual([]);
});

test('«Прежние варианты», раскрытые рукой, от выбора модели не закрываются', async ({page}) => {
  await open(page, '#was', WAS0);
  await page.click('#old summary');
  const place = () => page.locator('#old').evaluate(d => [d.offsetTop, d.offsetHeight]);      // место в панели: клик сам прокручивает к кнопке, поэтому не по экрану
  const top = await place();
  for (const [m, id] of [['bonya', 'bonya-asis-down-orig'], ['was', WAS0]]) {
    await model(page, m);
    await shown(page, id);
    await expect(page.locator('#old')).toHaveAttribute('open', '');
    expect(await place(), id).toEqual(top);
  }
});

test('ссылка на вариант; битая открывает начальный', async ({page}) => {
  const errs = await open(page, '#stand-sabre-deep');
  await page.evaluate(() => { location.hash = '#was'; });
  await shown(page, WAS0);
  await page.evaluate(() => { location.hash = '#step-out-orig'; });
  await shown(page, 'step-out-orig');
  await page.evaluate(() => { location.hash = '#%E0%A4%A'; });
  await shown(page, START);
  expect(new URL(page.url()).hash).toBe('#' + START);
  expect(errs).toEqual([]);
});

test('жмут быстрее, чем грузится: показана последняя нажатая', async ({page}) => {
  await page.route('**/models/step-*.json', async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await open(page);
  await model(page, 'step');
  await model(page, 'show');
  await page.waitForTimeout(800);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('show-out-orig');
  expect(await pressed(page)).toEqual(['вытянут', 'как была', 'Выставочная']);
  await expect(page.locator('#title')).toHaveText('Выставочная · хвост вытянут · морда как была');
  // два клика в разные группы подряд складываются
  await model(page, 'step');
  await opt(page, 'tail', 'sabre');
  await shown(page, 'step-sabre-orig');
});

test('сетка не загрузилась: сообщение, прежняя собака на месте, следующая кнопка работает', async ({page}) => {
  await page.route('**/models/step-*.json', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await model(page, 'step');
  await expect(page.locator('#err')).toBeVisible();
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('step2-out-orig');
  await expect(page.locator('#title')).toHaveText('Шаг, как на фото · хвост вытянут · морда как была');
  expect(await pressed(page)).toEqual(['вытянут', 'как была', 'Шаг, как на фото']);
  await model(page, 'show');
  await shown(page, 'show-out-orig');
  await expect(page.locator('#err')).toBeHidden();
  await page.unroute('**/models/step-*.json');
  await model(page, 'step');                                // сеть вернулась — та же кнопка срабатывает
  await shown(page, 'step-out-orig');
});

test('заказчик не уйдёт: ни ссылок, ни упоминаний, ничего со стороны', async ({page}) => {
  for (const f of fs.readdirSync(DIR, {recursive: true}).filter(f => /\.(html|js|css|json)$/.test(f)))
    expect(fs.readFileSync(path.join(DIR, f), 'utf8'), f).not.toMatch(/workshop|мастерск|\.superpowers|tools\/|editor|кобел|kobel|zara|(?<![а-яё])зар[аыуе](?![а-яё])/i);
  const asked = [];
  page.on('request', r => asked.push(new URL(r.url())));
  await open(page);
  await expect(page.locator('a[href], form, iframe')).toHaveCount(0);
  await expect(page.locator('#credit')).toHaveText('Фото: gomagoti, Flickr, CC BY-SA 2.0. Снимки обрезаны и уменьшены, контуры собак сняты с них же.');
  const own = new URL(page.url()).origin;
  expect(asked.filter(u => u.protocol !== 'data:' && (u.origin !== own || !/^\/(eskizy-t8w2k|vendor\/three|fonts)\//.test(u.pathname))).map(String)).toEqual([]);
});

test('раскладка: на десктопе панель слева, фигуре — остальное; на телефоне собака на виду, пока листаешь', async ({page, isMobile}) => {
  await open(page);
  const box = q => page.locator(q).boundingBox(), W = page.viewportSize().width, H = page.viewportSize().height;
  await noScroll(page);
  if (!isMobile) {
    const [l, s] = [await box('#list'), await box('#stage')];
    expect(l.x).toBe(0);
    expect(l.width).toBeLessThan(W * .3);
    expect(s.x).toBeGreaterThanOrEqual(l.width);
    expect(s.width).toBeGreaterThan(W * .7);
    expect(s.height).toBeGreaterThan(H * .7);
    return;
  }
  await opt(page, 'muzzle', 'deep');
  await shown(page, 'step2-out-deep');
  await page.locator('#bonya').scrollIntoViewIfNeeded();   // самый низ панели
  const [s, t] = [await box('#stage'), await box('#title')];
  expect(s.y).toBeGreaterThanOrEqual(0);
  expect(s.height).toBeGreaterThan(H * .3);
  expect(t.y + t.height).toBeLessThan(H * .7);
});

// ---------- совместить с фото
const look = (page, v) => page.click(`button[data-view="${v}"]`);
const slide = (page, t) => page.locator('#op').fill(String(t));
// что видно: непрозрачность снимка и модели, 0 — если слой скрыт
const layers = page => page.evaluate(() => {
  const o = e => !e || e.hidden || getComputedStyle(e).visibility === 'hidden' ? 0 : +getComputedStyle(e).opacity;
  return {photo: o([...document.querySelectorAll('#stage img')].find(i => !i.hidden)), model: o(document.querySelector('#stage canvas'))};
});
const onPhoto = page => expect.poll(() => page.evaluate(() => { const i = [...document.querySelectorAll('#stage img')].find(i => !i.hidden); return !!i && i.complete && i.naturalWidth > 0; })).toBe(true);

test('наложение: каждая модель ложится на оба снимка, разница цветом считается', async ({page}) => {
  test.setTimeout(180000);
  const errs = await open(page);
  for (const [v, min] of [['head', .85], ['side', .6]]) {
    await look(page, v);
    if (v === 'head') await page.click('#df');
    for (const id of IDS.filter(i => !/^(bonya|original|ears)-/.test(i))) {      // у «Бони», «Оригинала» и «Ушей Бони» наложения нет
      await pick(page, id);
      await page.waitForFunction(k => document.body.dataset.diff === k, v + ':' + id);
      expect(await page.evaluate(() => match), v + ' ' + id).toBeGreaterThan(min);
    }
  }
  expect(errs).toEqual([]);
});

test('ползунок: слева только фото, справа только модель, сначала 60', async ({page}) => {
  await open(page);
  await expect(page.locator('#mix')).toBeHidden();
  for (const v of ['side', 'head']) {
    await look(page, v);
    await onPhoto(page);
    if (v === 'side') await expect(page.locator('#op')).toHaveValue('60');
    await expect(page.locator('#mix')).toHaveText(/^\s*Фото\s*Модель\s*$/);
    await slide(page, 60);
    expect(await layers(page)).toEqual({photo: 1, model: .6});
    await slide(page, 0);
    expect(await layers(page)).toEqual({photo: 1, model: 0});
    await slide(page, 100);
    expect(await layers(page)).toEqual({photo: 0, model: 1});
  }
  await look(page, 'free');
  expect(await layers(page)).toEqual({photo: 0, model: 1});
});

test('режим не сбивается, «Выключено» возвращает прежний ракурс', async ({page}) => {
  const errs = await open(page);
  await page.click('[data-c="tq"]');
  const at = await eye(page);
  await look(page, 'head');
  await expect(page.locator('#turn')).toBeHidden();
  await slide(page, 30);
  await page.click('#df');
  await expect(page.locator('#mix')).toBeHidden();
  for (const [go, id] of [[() => model(page, 'show'), 'show-out-orig'], [() => opt(page, 'tail', 'sabre'), 'show-sabre-orig'], [() => opt(page, 'muzzle', 'deep'), 'show-sabre-deep'], [() => model(page, 'was'), 'was-asis-sabre-deep'], [() => opt(page, 'legs', 'stand'), 'was-stand-sabre-deep']]) {
    await go();
    await page.waitForFunction(k => document.body.dataset.diff === k, 'head:' + id);
    expect(await page.evaluate(() => document.body.dataset.view)).toBe('head');
    await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  }
  await page.click('#df');
  await expect(page.locator('#op')).toHaveValue('30');
  expect((await layers(page)).model).toBe(.3);
  await look(page, 'free');
  await expect(page.locator('#turn')).toBeVisible();
  await expect(page.locator('#df')).toBeHidden();
  expect(await eye(page)).toEqual(at);
  expect(errs).toEqual([]);
});

test('у «Бони» нет наложения, «Было» возвращает режим и ползунок', async ({page}) => {
  const errs = await open(page, '#was', WAS0);
  await look(page, 'side');
  await onPhoto(page);
  await slide(page, 30);
  await page.click('#df');
  await page.waitForFunction(k => document.body.dataset.diff === k, 'side:' + WAS0);
  await page.click('#df');
  await page.waitForFunction(() => !document.body.dataset.diff);
  const none = async what => {
    await expect(page.locator('#overlay'), what).toBeHidden();
    expect(await page.evaluate(() => document.body.dataset.view), what).toBe('free');
    expect(await layers(page), what).toEqual({photo: 0, model: 1});
    await expect(page.locator('#turn'), what).toBeVisible();
  };
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-orig');
  await none('Боня');
  for (const [width, height] of [[844, 390], [390, 844]]) {   // повернули экран
    await page.setViewportSize({width, height});
    await page.waitForTimeout(100);
    await none(width + '×' + height);
  }
  // крупные фото: «Совместить с моделью» нет ни у одного
  await thumb(page, 1).click();
  for (let i = 1; i <= 7; i++) {
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    await expect(page.locator('#match'), 'фото ' + i).toBeHidden();
    await page.click('#next');
  }
  await page.click('#close');
  await model(page, 'was');
  await shown(page, WAS0);
  await expect(page.locator('#overlay')).toBeVisible();
  expect(await page.evaluate(() => document.body.dataset.view)).toBe('side');
  await expect(page.locator('button[data-view="side"]')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#op')).toHaveValue('30');
  await onPhoto(page);
  expect((await layers(page)).model).toBe(.3);
  // «Разница цветом» на «Боне» включить нельзя, у «Было» она снова считается
  await page.click('#df');
  await page.waitForFunction(k => document.body.dataset.diff === k, 'side:' + WAS0);
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-orig');
  expect(await page.evaluate(() => [document.body.dataset.view, document.body.dataset.diff, document.getElementById('dc').hidden])).toEqual(['free', undefined, true]);
  await model(page, 'was');
  await page.waitForFunction(k => document.body.dataset.diff === k, 'side:' + WAS0);
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  await page.click('#df');
  await thumb(page, 1).click();
  await expect(page.locator('#match')).toBeVisible();
  expect(errs).toEqual([]);
});

test('сменили хвост, ноги или морду — собака на снимке не прыгает', async ({page}) => {
  await open(page, '#step2-down-orig');
  await look(page, 'side');
  const lens = () => page.evaluate(() => [...pc.matrixWorld.elements, ...pc.projectionMatrix.elements]);
  const was = await lens();
  for (const t of ['out', 'sabre']) {
    await opt(page, 'tail', t);
    await shown(page, `step2-${t}-orig`);
    expect(await lens()).toEqual(was);
  }
  await pick(page, WAS0);
  await shown(page, WAS0);
  const first = await lens();
  for (const id of WAS) {
    await pick(page, id);
    await shown(page, id);
    expect(await lens(), id).toEqual(first);
  }
});

test('повернули экран в наложении — снимок и модель по-прежнему совмещены', async ({page}) => {
  await open(page);
  await look(page, 'side');
  await onPhoto(page);
  for (const [width, height] of [[844, 390], [390, 844], [1100, 700]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.evaluate(() => {
      const b = e => { const r = e.getBoundingClientRect(); return [r.left, r.top, r.right, r.bottom]; };
      const S = b(document.getElementById('stage')), P = b([...document.querySelectorAll('#stage img')].find(i => !i.hidden)), M = b(document.querySelector('#stage canvas'));
      return P.every((v, i) => Math.abs(v - M[i]) < 1) && P[2] - P[0] > 100 && P[0] >= S[0] - 1 && P[1] >= S[1] - 1 && P[2] <= S[2] + 1 && P[3] <= S[3] + 1;
    }), width + '×' + height).toBe(true);
  }
});

test('снимок не загрузился: сообщение, и кнопка срабатывает снова', async ({page}) => {
  await page.route('**/photo/side.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await look(page, 'side');
  await expect(page.locator('#err')).toBeVisible();
  await page.unroute('**/photo/side.jpg');
  await look(page, 'side');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeHidden();
  // то же с контуром для «Разницы цветом»
  await page.route('**/photo/side-mask.png', r => r.fulfill({status: 503, body: ''}));
  await page.click('#df');
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'false');
  await page.unroute('**/photo/side-mask.png');
  await page.click('#df');
  await page.waitForFunction(() => document.body.dataset.diff === 'side:step2-out-orig');
  await expect(page.locator('#err')).toBeHidden();
});

// ---------- раздел «Фото»
const thumb = (page, n) => page.locator('#photos [data-photo]').nth(n - 1);
const bthumb = (page, n) => page.locator('#bonya [data-photo]').nth(n - 1);
const big = page => page.locator('#big');

test('7 фото: миниатюры загрузились, подписаны без имён', async ({page}) => {
  await open(page);
  const pics = page.locator('#photos [data-photo] img');
  await expect(pics).toHaveCount(7);
  expect(await pics.evaluateAll(a => a.map(i => i.alt))).toEqual([1, 2, 3, 4, 5, 6, 7].map(n => `Фото овчарки, ${n} из 7`));
  await page.locator('#credit').scrollIntoViewIfNeeded();
  await expect.poll(() => pics.evaluateAll(a => a.every(i => i.complete && i.naturalWidth > 0))).toBe(true);
});

test('фото крупно: листается по кругу, закрывается, под ним всё прежнее', async ({page}) => {
  const errs = await open(page, '#show-sabre-orig');
  await look(page, 'head');
  const count = page.locator('#count');
  const same = async n => {
    await expect(big(page)).toBeHidden();
    await expect.poll(() => page.evaluate(() => document.activeElement.dataset.photo)).toBe(await thumb(page, n).getAttribute('data-photo'));
    expect(await page.evaluate(() => [document.body.dataset.shown, document.body.dataset.view])).toEqual(['show-sabre-orig', 'head']);
  };
  await thumb(page, 1).click();
  await expect(count).toHaveText('1 из 7');
  const seen = new Set();
  for (let i = 0; i < 7; i++) {
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    seen.add(await page.locator('#shot').getAttribute('src'));
    await page.click('#next');
  }
  expect(seen.size).toBe(7);
  await expect(count).toHaveText('1 из 7');
  await page.keyboard.press('ArrowLeft');
  await expect(count).toHaveText('7 из 7');
  await page.keyboard.press('Escape');
  await same(7);
  await thumb(page, 3).click();
  await page.keyboard.press('ArrowRight');
  await expect(count).toHaveText('4 из 7');
  await page.click('#prev');
  await page.click('#close');
  await same(3);
  await thumb(page, 2).click();
  await page.mouse.click(4, page.viewportSize().height - 4);   // мимо снимка
  await same(2);
  expect(errs).toEqual([]);
});

test('«Совместить с моделью» — только у двух снимков, включает свой вид', async ({page}) => {
  await open(page);
  await thumb(page, 1).click();
  const has = [];
  const arrow = await page.locator('#next').boundingBox();
  for (let i = 1; i <= 7; i++) {
    if (await page.locator('#match').isVisible()) has.push(i);
    await page.click('#next');
    expect(await page.locator('#next').boundingBox()).toEqual(arrow);      // стрелка не убегает из-под пальца
  }
  expect(has).toEqual([1, 4]);
  await page.click('#match');
  await expect(big(page)).toBeHidden();
  expect(await page.evaluate(() => document.body.dataset.view)).toBe('side');
  await onPhoto(page);
  await thumb(page, 4).click();
  await page.click('#match');
  expect(await page.evaluate(() => document.body.dataset.view)).toBe('head');
});

test('фото крупно: снимок и кнопки целиком на экране', async ({page}) => {
  await open(page);
  const {width, height} = page.viewportSize();
  for (const n of [1, 3, 4]) {
    await thumb(page, n).click();
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    for (const q of ['#shot', '#prev', '#next', '#close', ...(n === 3 ? [] : ['#match'])]) {
      const b = await page.locator(q).boundingBox();
      expect(b.x >= 0 && b.y >= 0 && b.x + b.width <= width && b.y + b.height <= height, n + ' ' + q + ' ' + JSON.stringify(b)).toBe(true);
    }
    expect((await page.locator('#shot').boundingBox()).width).toBeGreaterThan(width * .25);
    await page.click('#close');
  }
});

test('фото Бони: 6 снимков, листаются только между собой', async ({page}) => {
  const errs = await open(page, '#was-step2-down-orig');
  await page.locator('#bonya').scrollIntoViewIfNeeded();
  const pics = page.locator('#bonya [data-photo] img');
  await expect(pics).toHaveCount(6);
  await noScroll(page);
  expect(await pics.evaluateAll(a => a.map(i => i.alt))).toEqual([1, 2, 3, 4, 5, 6].map(n => `Фото Бони, ${n} из 6`));
  await expect.poll(() => pics.evaluateAll(a => a.every(i => i.complete && i.naturalWidth > 0))).toBe(true);
  await bthumb(page, 2).click();
  await expect(page.locator('#count')).toHaveText('2 из 6');
  const seen = [];
  for (let i = 0; i < 6; i++) {
    await page.click('#next');
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    seen.push(await page.locator('#shot').getAttribute('src'));
    await expect(page.locator('#match')).toBeHidden();
  }
  await expect(page.locator('#count')).toHaveText('2 из 6');
  expect(seen.every(u => /\/g-b[1-6]\.jpg/.test(u))).toBe(true);
  expect(new Set(seen).size).toBe(6);
  await page.keyboard.press('ArrowLeft');
  await expect(page.locator('#count')).toHaveText('1 из 6');
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('Escape');
  await expect(big(page)).toBeHidden();
  await expect.poll(() => page.evaluate(() => [document.activeElement.dataset.photo, document.activeElement.closest('#bonya') !== null])).toEqual(['b2', true]);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('was-step2-down-orig');
  expect(errs).toEqual([]);
});

test('фото Бони: фокус возвращается на открытый снимок, а не на номер; прежние семь не смешиваются', async ({page}) => {
  await open(page);
  await bthumb(page, 1).click();
  await page.click('#next'); await page.click('#next');
  await page.click('#close');
  await expect.poll(() => page.evaluate(() => document.activeElement.dataset.photo)).toBe('b3');
  await thumb(page, 4).click();
  await expect(page.locator('#count')).toHaveText('4 из 7');
  await expect(page.locator('#match')).toBeVisible();
  await page.click('#close');
  await expect.poll(() => page.evaluate(() => [document.activeElement.dataset.photo, !!document.activeElement.closest('#photos')])).toEqual(['0345', true]);
});

test('подпись об авторе относится к прежним снимкам', async ({page}) => {
  await open(page);
  await expect(page.locator('#credit')).toHaveText('Фото: gomagoti, Flickr, CC BY-SA 2.0. Снимки обрезаны и уменьшены, контуры собак сняты с них же.');
  expect(await page.evaluate(() => !!(document.querySelector('#photos').compareDocumentPosition(document.querySelector('#credit')) & 4) && !!(document.querySelector('#credit').compareDocumentPosition(document.querySelector('#bonya')) & 4))).toBe(true);
  expect(await page.locator('#bonya').evaluate(e => e.closest('#list').lastElementChild.contains(e))).toBe(true);
  await expect(page.locator('#bonya').locator('xpath=..')).toContainText('Фото Бони');
  await expect(page.locator('#credit')).not.toContainText('Боня');
});

test('фото Бони крупно не растягиваются сверх исходного размера', async ({page}) => {
  await open(page);
  for (const n of [1, 2, 3, 4, 5, 6]) {
    await bthumb(page, n).click();
    await expect.poll(() => page.locator('#shot').evaluate(i => i.complete && i.naturalWidth > 0)).toBe(true);
    const [w, nat] = await page.locator('#shot').evaluate(i => [i.getBoundingClientRect().width, i.naturalWidth]);
    expect(w, 'b' + n).toBeGreaterThan(0);
    expect(w, 'b' + n).toBeLessThanOrEqual(nat + .5);
    await page.click('#close');
  }
});

test('кнопка «Эскизы» в мастерской открывает страницу отдельной вкладкой, пути назад нет', async ({page, context, isMobile}) => {
  test.skip(isMobile, 'мастерская — только десктоп');
  test.slow();
  await page.goto('/workshop-m3k8w/');
  const link = page.getByRole('link', {name: 'Эскизы'});
  await expect(link).toBeVisible();
  const [p] = await Promise.all([context.waitForEvent('page'), link.click()]);
  await p.waitForURL('**' + URL_ + '**');
  await shown(p, START);
  expect(await p.evaluate(() => [window.opener, document.referrer, history.length])).toEqual([null, '', 1]);
});

// ---------- сбои и повороты (ревью #249)
// крайние точки фигуры на сцене: −1…1 — в кадре
const inFrame = page => page.evaluate(() => {
  const b = new THREE.Box3().setFromObject(dog); let m = 0;
  for (const z of [b.min.z, b.max.z]) for (const y of [b.min.y, b.max.y]) m = Math.max(m, ...new THREE.Vector3(0, y, z).project(cam).toArray().slice(0, 2).map(Math.abs));
  return m;
});

test('повернули экран без наложения — собака целиком в кадре, панели есть место', async ({page}) => {
  await page.setViewportSize({width: 667, height: 375});
  await open(page);
  for (const [width, height] of [[667, 375], [390, 844], [844, 390], [390, 660]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => inFrame(page), width + '×' + height).toBeLessThan(1);
    const [l, s] = [await page.locator('#list').boundingBox(), await page.locator('#stage').boundingBox()];
    const room = width > height ? l.height : height - (s.y + s.height);
    expect(room, 'панель ' + width + '×' + height).toBeGreaterThan(200);
    await noScroll(page);
  }
});

// ---------- вид «Голова»
// голова с ушами на сцене: m — дальняя от середины точка (1 — край), nose — ширина мочки в точках экрана
const headBox = page => page.evaluate(() => {
  const g = dog.children[0].geometry.attributes.position; let m = 0, a = 9, b = -9;
  for (let i = 0; i < g.count; i++) {
    const q = new THREE.Vector3().fromBufferAttribute(g, i), {x, y, z} = q, p = q.project(cam);
    if (y > 742 && z > 385) m = Math.max(m, Math.abs(p.x), Math.abs(p.y));
    if (y > 799 && y < 837 && z > 676 && Math.abs(x) < 37) { a = Math.min(a, p.x); b = Math.max(b, p.x); }
  }
  return [m, (b - a) / 2 * stage.clientWidth];
});

test('вид «Голова»: нос крупно, голова целиком; выбор и поворот экрана не сбивают', async ({page}) => {
  const errs = await open(page, '#bonya-asis-down-orig');
  await page.click('[data-c="front"]');
  const [, nose0] = await headBox(page);
  await page.click('[data-c="head"]');
  const [m, nose] = await headBox(page), at = await eye(page);
  expect(m).toBeGreaterThan(.75);
  expect(m).toBeLessThan(1);
  expect(nose).toBeGreaterThan(nose0 * 2.5);
  expect(await page.evaluate(() => oc.target.y)).toBeGreaterThan(800);      // крутится вокруг головы
  for (const [go, id] of [[() => opt(page, 'muzzle', 'deep'), 'bonya-asis-down-deep'], [() => opt(page, 'legs', 'step'), 'bonya-step-down-deep'], [() => opt(page, 'tail', 'out'), 'bonya-step-out-deep'], [() => model(page, 'show'), 'show-out-deep']]) {
    await go();
    await shown(page, id);
    expect(await eye(page), id).toEqual(at);
    expect((await headBox(page))[0], id).toBeLessThan(1);
  }
  for (const [width, height] of [[844, 390], [390, 844], [360, 640]]) {
    await page.setViewportSize({width, height});
    await expect.poll(() => page.evaluate(() => Math.abs(cam.aspect - stage.clientWidth / stage.clientHeight) < .001)).toBe(true);      // страница уже перерисовалась
    const [q] = await headBox(page);
    expect(q, width + '×' + height).toBeGreaterThan(.75);
    expect(q, width + '×' + height).toBeLessThan(1);
  }
  await page.click('[data-c="side"]');
  expect(await inFrame(page)).toBeLessThan(1);
  expect(await page.evaluate(() => oc.target.y)).toBeLessThan(600);
  expect(errs).toEqual([]);
});

test('телефон: все виды в одну строку', async ({page, isMobile}) => {
  test.skip(!isMobile, 'только телефон');
  await open(page, '', START);
  await expect(page.locator('#turn button')).toHaveText(['Сбоку', 'Другой бок', '3/4', 'Спереди', 'Сзади', 'Голова', 'Линии']);
  for (const width of [390, 360]) {
    await page.setViewportSize({width, height: 700});
    const tops = await page.locator('#turn button').evaluateAll(b => b.map(x => x.getBoundingClientRect().top));
    expect(new Set(tops).size, width + ': ' + tops).toBe(1);
    await noScroll(page);
  }
});

test('телефон: панель не просвечивает сквозь кнопки ракурсов', async ({page}) => {
  await open(page);
  test.skip(page.viewportSize().width > 800);
  expect(await page.evaluate(() => getComputedStyle(document.querySelector('main')).backgroundColor)).not.toBe('rgba(0, 0, 0, 0)');
});

test('снимок не загрузился — сообщение держится, сменили хвост — пробуем снова', async ({page}) => {
  await page.route('**/photo/side.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await look(page, 'side');
  await expect(page.locator('#err')).toBeVisible();
  await opt(page, 'tail', 'sabre');
  await shown(page, 'step2-sabre-orig');
  await expect(page.locator('#err')).toBeVisible();
  await page.unroute('**/photo/side.jpg');
  await opt(page, 'tail', 'out');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeHidden();
});

test('ошибку сетки не гасит загрузившееся фото', async ({page}) => {
  await page.route('**/models/step-*.json', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await model(page, 'step');
  await expect(page.locator('#err')).toContainText('Шаг · хвост вытянут');
  await look(page, 'side');
  await onPhoto(page);
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('#err')).toContainText('Шаг · хвост вытянут');
});

test('упал контур одного вида — разница в другом работает', async ({page}) => {
  await page.route('**/photo/side-mask.png', async r => { await new Promise(f => setTimeout(f, 600)); await r.fulfill({status: 503, body: ''}); });
  await open(page);
  await look(page, 'side');
  await page.click('#df');
  await look(page, 'head');
  await page.waitForFunction(() => document.body.dataset.diff === 'head:step2-out-orig');
  await page.waitForTimeout(800);
  await expect(page.locator('#df')).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('#err')).toBeHidden();
});

test('разница: пока новый вид считается, старый силуэт не показан', async ({page}) => {
  await page.route('**/photo/head-mask.png', async r => { await new Promise(f => setTimeout(f, 700)); await r.continue(); });
  await open(page);
  await look(page, 'side');
  await page.click('#df');
  await expect(page.locator('#dc')).toBeVisible();
  await look(page, 'head');
  await expect(page.locator('#dc')).toBeHidden();
  await page.waitForFunction(() => document.body.dataset.diff === 'head:step2-out-orig');
  await expect(page.locator('#dc')).toBeVisible();
});

test('первая сетка не загрузилась: выбор из ссылки не теряется', async ({page}) => {
  await page.route('**/models/*.json', r => r.fulfill({status: 503, body: ''}));
  await page.goto(URL_ + '#step-sabre-deep');
  await expect(page.locator('#err')).toContainText('Выберите модель');
  await look(page, 'side');
  await expect(page.locator('#err')).toBeVisible();
  await expect(page.locator('button[data-view="side"]')).toHaveAttribute('aria-pressed', 'true');
  await page.unroute('**/models/*.json');
  await model(page, 'stand');
  await shown(page, 'stand-sabre-deep');
  await expect(page.locator('#err')).toBeHidden();
  await onPhoto(page);
});

test('адрес вернули, пока грузилась другая модель, — открыт адрес', async ({page}) => {
  await page.route('**/models/show-*.json', async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await open(page, '#step2-out-orig');
  await model(page, 'show');
  await page.evaluate(() => { location.hash = ''; location.hash = '#step2-out-orig'; });
  await page.waitForTimeout(900);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('step2-out-orig');
});

test('фото крупно: стрелки работают и после «Совместить», о сбое сказано', async ({page}) => {
  await page.route('**/photo/g-9921.jpg', r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await thumb(page, 1).click();
  await page.locator('#match').focus();
  await page.keyboard.press('ArrowRight');
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('3 из 7');
  await expect(page.locator('#lost')).toBeVisible();
  await page.keyboard.press('ArrowRight');
  await expect(page.locator('#count')).toHaveText('4 из 7');
  await expect(page.locator('#lost')).toBeHidden();
});

// ---------- «Уши Бони»: ползунки формы (#278)
// ползунки раздела: [название, значение] как на экране
const knobs = (page, box) => page.locator(box + ' label').evaluateAll(l => l.map(x => [x.querySelector('span').textContent, x.querySelector('input').value]));
const knob = (page, box, name) => page.locator(box + ' label', {hasText: name}).locator('input');
// насколько показанная сетка ушла от файла, мм: 0 — показана как есть
const moved = page => page.evaluate(() => {
  const g = dog.children[0].geometry.attributes.position.array, {V, F} = dog.M; let d = 0;
  F.forEach((i, k) => { for (let c = 0; c < 3; c++) d = Math.max(d, Math.abs(g[3 * k + c] - V[3 * i + c])); });
  return d;
});
const bbox = (page, tail = false) => page.evaluate(t => { const g = (t ? dog.tail : dog).children[0].geometry; g.computeBoundingBox(); return g.boundingBox; }, tail);
const MUZZLE_K = [['Уже', '15'], ['Горбинка убрать', '100'], ['Переносица уже', '0'], ['Нос ниже', '11'], ['Морда короче', '14'], ['Губа полукругом', '60'], ['Крутость морды', '140'], ['Губы раздельно', '6'], ['Глаза глубже', '0']];
const BODY_K = [['Уши короче', '20'], ['Передние лапы тоньше', '25'], ['Лапы выше', '-50'], ['Грудь меньше', '20'], ['Шея тоньше', '0'], ['Живот подтянуть', '15']];
const SABRE_K = [['Длина', '90'], ['Толщина', '80'], ['Ширина', '90'], ['Загиб кончика', '-5'], ['Шире у корня', '150'], ['Корень выше', '20']];

test('начальная страница: «Уши Бони», хвост саблей, ползунки на значениях черновика', async ({page}) => {
  const errs = await open(page, '', START);
  expect(await pressed(page)).toEqual(['Уши Бони', 'как была', 'саблей', 'опущенная, брови и глаза']);
  await expect(page.locator('#title')).toHaveText('Уши Бони · ноги: как была · хвост саблей · морда опущенная, брови и глаза');
  expect(await page.locator('#pick section h2:visible').allTextContents()).toEqual(['Модель', 'Ноги', 'Хвост', 'Тело и уши', 'Морда']);
  expect(await knobs(page, '#morph')).toEqual(MUZZLE_K);
  expect(await knobs(page, '#body')).toEqual(BODY_K);
  expect(await knobs(page, '#sabrek')).toEqual(SABRE_K);
  for (const b of ['#morph', '#body', '#sabrek']) await expect(page.locator(b)).toBeVisible();
  await expect(page.locator('#tailk')).toBeHidden();
  await expect(page.locator('#overlay')).toBeHidden();      // своих снимков у «Ушей Бони» нет
  expect(await moved(page)).toBeGreaterThan(5);            // ползунки уже применены
  expect(await inFrame(page)).toBeLessThan(1);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('ползунки меняют фигуру и держат значение при смене ног и морды', async ({page}) => {
  const errs = await open(page, '', START);
  const top = (await bbox(page)).max.y, end = (await bbox(page)).min.z;
  await knob(page, '#body', 'Уши короче').fill('0');
  await expect(page.locator('#body label', {hasText: 'Уши короче'}).locator('output')).toHaveText('0 мм');
  expect((await bbox(page)).max.y - top).toBeGreaterThan(10);        // уши стали выше
  await knob(page, '#sabrek', 'Длина').fill('140');
  expect(end - (await bbox(page)).min.z).toBeGreaterThan(50);        // хвост длиннее назад
  await opt(page, 'legs', 'step');
  await shown(page, 'ears-step-sabre-brow');
  await expect(knob(page, '#body', 'Уши короче')).toHaveValue('0');
  await expect(knob(page, '#sabrek', 'Длина')).toHaveValue('140');
  expect(await moved(page)).toBeGreaterThan(5);
  await opt(page, 'muzzle', 'lips');
  await shown(page, 'ears-step-sabre-lips');
  await expect(page.locator('#morph')).toBeHidden();
  expect(errs).toEqual([]);
});

test('хвост «ползунками»: свои ползунки, хвост строится отдельно и уходит с другим хвостом', async ({page}) => {
  const errs = await open(page, '', START);
  await opt(page, 'tail', 'live');
  await shown(page, 'ears-asis-live-brow');
  await expect(page.locator('#tailk')).toBeVisible();
  await expect(page.locator('#sabrek')).toBeHidden();
  expect((await knobs(page, '#tailk')).map(k => k[0])).toEqual(['Длина', 'Отвес сверху', 'Назад внизу', 'Загиб кончика', 'Толщина у корня', 'Толщина на кончике', 'Ширина']);
  const end = (await bbox(page, true)).min.z;
  await knob(page, '#tailk', 'Длина').fill('160');
  expect(end - (await bbox(page, true)).min.z).toBeGreaterThan(30);
  await opt(page, 'tail', 'sabre');
  await shown(page, 'ears-asis-sabre-brow');
  expect(await page.evaluate(() => !!dog.tail)).toBe(false);
  await expect(page.locator('#tailk')).toBeHidden();
  expect(errs).toEqual([]);
});

test('остальные модели: ползунков нет, сетка — как в файле', async ({page}) => {
  const errs = await open(page, '#was', WAS0);
  for (const id of [WAS0, 'bonya-asis-down-orig', 'original-asis-sabre-orig', 'step2-sabre-deep']) {
    await page.evaluate(h => { location.hash = h; }, '#' + id);
    await shown(page, id);
    await expect(page.locator('#pick input[type=range]:visible'), id).toHaveCount(0);
    expect(await moved(page), id).toBeLessThan(1e-3);
    expect(await page.evaluate(() => !!dog.tail), id).toBe(false);
  }
  expect(errs).toEqual([]);
});

test('tail.json не загрузился: страница работает, у хвоста «ползунками» нет только добавленного хвоста', async ({page}) => {
  await page.route('**/tail.json', r => r.fulfill({status: 503, body: ''}));
  await open(page, '', START);
  expect(await inFrame(page)).toBeLessThan(1);
  await expect(page.locator('#err')).toBeHidden();
  await opt(page, 'tail', 'live');
  await shown(page, 'ears-asis-live-brow');
  expect(await page.evaluate(() => !!dog.tail)).toBe(false);
});

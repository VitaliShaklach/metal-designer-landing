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

// ---------- «Боня»: хвосты и ноги добавляет сама страница (bonya.js)
const Bonya = require('../../eskizy-t8w2k/bonya.js');
const HVOSTY = json('hvosty.json'), NOGI = json('nogi.json'), ALLTAILS = ['live', ...TAILS];
const vid = v => json(`models/bonya-${v}.json`), sewn = (M, t) => Bonya.sew(M, HVOSTY[M.telo][t] || null);

test('хвосты: у каждого вида с любым хвостом сетка замкнута, файл не портится', () => {
  for (const v of VIDY) {
    const M = vid(v), was = JSON.stringify(M);
    for (const t of ALLTAILS) {
      const {V, F} = sewn(M, t), edges = new Map();
      expect(F.every(i => Number.isInteger(i) && i >= 0 && i < V.length / 3) && V.every(Number.isFinite), `${v} ${t}: номера точек`).toBe(true);
      for (let f = 0; f < F.length; f += 3) for (const [a, b] of [[0, 1], [1, 2], [2, 0]]) { const p = F[f + a], q = F[f + b], k = Math.min(p, q) * 1e5 + Math.max(p, q); edges.set(k, (edges.get(k) || 0) + 1); }
      expect([...edges.values()].filter(n => n !== 2).length, `${v} ${t}: рёбра не у двух граней`).toBe(0);
    }
    expect(new Set(ALLTAILS.map(t => JSON.stringify(sewn(M, t).V))).size, v + ': хвосты разные').toBe(5);
    expect(JSON.stringify(M) === was, v + ': файл вида не меняется').toBe(true);
  }
});

test('ноги: в любой позе четыре лапы на полу, хвост и голова на месте', () => {
  for (const v of ['27', 'prev', 'lips']) for (const t of ALLTAILS) for (const l of LEGS.slice(1)) {
    const Q = sewn(vid(v), t), V = Bonya.legs(Q.V.slice(), NOGI[l], v), what = `${v} ${t} ${l}`, low = [9e9, 9e9, 9e9, 9e9];
    let moved = 0, front = -9e9;
    for (let i = 0; i < V.length; i += 3) {
      if (Q.V[i + 1] < 30 && Q.V[i + 2] > -545) { const k = (Q.V[i] > 0) + 2 * (Q.V[i + 2] > 0); low[k] = Math.min(low[k], V[i + 1]); }      // чья лапа — по стойке; дальше назад — только опущенный хвост
      if (V[i] !== Q.V[i] || V[i + 1] !== Q.V[i + 1] || V[i + 2] !== Q.V[i + 2]) { moved++; front = Math.max(front, Q.V[i + 2]); }
    }
    expect(Math.max(...low.map(y => Math.abs(y + 27))), `${what}: лапы на ${low}`).toBeLessThanOrEqual(.5);
    expect(moved > 100 && front <= 480, `${what}: сдвинуто ${moved}, впереди до z ${front}`).toBe(true);
    const still = [...Q.hv, ...Array.from({length: Q.tail[1]}, (_, k) => Q.tail[0] + k)];      // край хвоста и сам хвост
    expect(still.every(i => [0, 1, 2].every(c => V[3 * i + c] === Q.V[3 * i + c])), what + ': хвост').toBe(true);
  }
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
// без адреса — «Было» с вытянутым хвостом: большинство проверок на нём; начальная страница — open(page, '', START)
async function open(page, hash = '#was-asis-out-orig', id = hash.slice(1)) {
  const errs = watch(page);
  await page.goto(URL_ + hash);
  await shown(page, id);
  return errs;
}
const model = (page, m) => page.click(`[data-model="${m}"]`);
const opt = (page, g, v) => page.click(`[data-opt="${g}"][data-val="${v}"]`);
const pick = async (page, id) => {                          // нажать всё, из чего состоит сочетание; морда у «Было» и «Оригинала» одна, кнопки для неё нет
  const [m, ...v] = id.split('-');
  await model(page, m);
  for (const [k, g] of ['legs', 'tail', 'muzzle'].entries()) if (v[k] !== 'orig') await opt(page, g, v[k]);
};
const pressed = page => page.locator('#pick button[aria-pressed="true"]:visible').evaluateAll(b => b.map(x => x.textContent));
const heads = page => page.locator('#pick h2:visible').allTextContents();
const eye = page => page.evaluate(() => cam.position.toArray().map(Math.round));
const noScroll = async page => expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
const note = v => LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === v).note;
// насколько показанные точки не там, где в сетке, мм. want — точки по граням, по три числа; порядок граней на сцене свой: тёмные — в конце
const off = async (page, {V, F, T = []}) => {
  const got = await page.evaluate(() => [...dog.children[0].geometry.attributes.position.array]), dark = new Set(T), n = F.length / 3;
  const order = [...Array(n).keys()].filter(f => !dark.has(f)).concat(T), want = order.flatMap(f => [0, 1, 2].flatMap(k => V.slice(3 * F[3 * f + k], 3 * F[3 * f + k] + 3)));
  return got.length !== want.length ? Infinity : got.reduce((m, x, i) => Math.max(m, Math.abs(x - want[i])), 0);
};
const built = id => { const [, l, t, v] = id.split('-'), Q = sewn(vid(v), t); return {...Q, V: l === 'asis' ? Q.V : Bonya.legs(Q.V.slice(), NOGI[l], v)}; };      // какой должна быть «Боня» по её id

test('старт: «Боня», вариант 27, хвост саблей — ровно как вылеплена', async ({page}) => {
  const errs = await open(page, '', START);
  expect(new URL(page.url()).hash).toBe('#' + START);
  expect(await pressed(page)).toEqual(['Боня', '27', 'как была', 'саблей', 'Морда Бони']);
  expect(await heads(page)).toEqual(['Модель', 'Варианты Бони', 'Ноги', 'Хвост', 'Тело и уши', 'Морда']);
  await expect(page.locator('#title')).toHaveText('Боня · ноги: как была · хвост саблей · вариант 27');
  await expect(page.locator('#cap')).toHaveText(note('27'));
  await expect(page.locator('#note')).toBeHidden();
  expect(await off(page, vid('27'))).toBeLessThan(.01);
  expect(await inFrame(page)).toBeLessThan(1);
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('номера: каждая кнопка открывает свой вариант и строку о нём, ракурс на месте', async ({page}) => {
  const errs = await open(page, '', START);
  expect(await page.locator('.nums button').allTextContents()).toEqual(NUM);
  await page.click('[data-c="tq"]');
  const from = await eye(page), place = () => page.locator('[data-opt="legs"][data-val="asis"]').evaluate(b => b.offsetTop), top = await place();
  for (const n of [...NUM.slice(20), ...NUM.slice(0, 20)]) {
    await opt(page, 'muzzle', n);
    await shown(page, 'bonya-asis-sabre-' + n);
    expect(await off(page, vid(n)), n).toBeLessThan(.01);
    expect(await pressed(page), n).toEqual(['Боня', n, 'как была', 'саблей', 'Морда Бони']);
    await expect(page.locator('#cap'), n).toHaveText(note(n));
    expect(new URL(page.url()).hash).toBe('#bonya-asis-sabre-' + n);
    expect(await eye(page), n).toEqual(from);
    expect(await place(), n + ': строка не двигает кнопки под ней').toBe(top);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('номера: у 20 глаз тёмный с любым хвостом, у остальных тёмных граней нет', async ({page}) => {
  await open(page, '#bonya-asis-sabre-20');
  const dark = () => page.evaluate(() => { const m = dog.children[0], g = m.geometry.groups.find(g => g.materialIndex === 1); return [g ? g.count / 3 : 0, m.material[1].color.getHex()]; });
  expect(vid('20').T.length).toBeGreaterThan(5);
  for (const t of ALLTAILS) {
    await opt(page, 'tail', t);
    await shown(page, `bonya-asis-${t}-20`);
    expect(await dark(), t).toEqual([vid('20').T.length, 0x2f2621]);
    expect(await off(page, built(`bonya-asis-${t}-20`)), t).toBeLessThan(.01);
  }
  await opt(page, 'muzzle', '19');
  await shown(page, 'bonya-asis-bonya-19');
  expect((await dark())[0]).toBe(0);
});

test('ноги: пять видов у 27 и у «как была»; на другом номере — 27 и строка об этом', async ({page}) => {
  const errs = await open(page, '', START), say = page.locator('#note');
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const v of ['27', 'prev']) {
    await opt(page, 'muzzle', v);
    for (const [k, l] of [...LEGS.slice(1), 'asis'].entries()) {
      const id = `bonya-${l}-sabre-${v}`;
      await opt(page, 'legs', l);
      await shown(page, id);
      expect(await off(page, built(id)), id).toBeLessThan(.01);
      expect(await pressed(page), id).toEqual(['Боня', ...(v === '27' ? ['27'] : []), ['шаг, как на фото', 'шаг', 'выставочная', 'стойка как на фото', 'как была'][k], 'саблей', v === '27' ? 'Морда Бони' : 'как была']);
      expect(await eye(page), id).toEqual(from);
      await expect(say, id).toBeHidden();
    }
  }
  await opt(page, 'muzzle', '12');
  await opt(page, 'legs', 'step');
  await shown(page, 'bonya-step-sabre-27');
  await expect(say).toHaveText(LEGS27);
  await expect(say).toBeInViewport({ratio: 1});            // длинную панель листать не надо
  expect(await eye(page)).toEqual(from);
  await opt(page, 'muzzle', '12');
  await shown(page, 'bonya-asis-sabre-12');
  expect(await pressed(page)).toEqual(['Боня', '12', 'как была', 'саблей', 'Морда Бони']);
  await expect(say).toHaveText(LEGS27);
  await expect(say).toBeInViewport({ratio: 1});
  await opt(page, 'tail', 'out');                          // строка — только о последнем нажатии
  await shown(page, 'bonya-asis-out-12');
  await expect(say).toBeHidden();
  expect(errs).toEqual([]);
});

test('хвосты: все пять у разных видов и у «шага», номер и ноги на месте', async ({page}) => {
  const errs = await open(page, '', START), asked = [];
  page.on('request', r => { const m = r.url().match(/models\/bonya-(27|5|prev)\.json/); if (m) asked.push(m[1]); });
  for (const [l, v] of [['asis', '27'], ['asis', '5'], ['asis', 'prev'], ['step', '27']]) {
    await opt(page, 'muzzle', v);
    await opt(page, 'legs', l);
    for (const t of [...ALLTAILS.slice(1), 'live']) {
      const id = `bonya-${l}-${t}-${v}`;
      await opt(page, 'tail', t);
      await shown(page, id);
      expect(await off(page, built(id)), id).toBeLessThan(.01);
      expect(await page.evaluate(() => !!dog.tail), id).toBe(t === 'live');      // «ползунками» — отдельная фигура у корня
      expect((await pressed(page)).filter(x => x !== 'Морда Бони'), id).toEqual(['Боня', ...(v === 'prev' ? [] : [v]), l === 'asis' ? 'как была' : 'шаг', {live: 'ползунками', down: 'опущен', out: 'вытянут', sabre: 'саблей', bonya: 'Хвост Бони'}[t], ...(v === 'prev' ? ['как была'] : [])]);
    }
  }
  expect([...asked].sort()).toEqual([...new Set(asked)].sort());      // файл вида — один раз на все хвосты и ноги
  expect(asked).not.toContain('27');
  // приставной хвост стоит у корня: тело «Бони» на 50 мм ниже, чем у «Было»
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-step-live-27');
  expect(await page.evaluate(() => dog.tail.position.toArray())).toEqual([0, -50, 0]);
  expect(errs).toEqual([]);
});

test('морда: «как была» и «опущенная» — на новом теле, «Морда Бони» возвращает последний номер', async ({page}) => {
  const errs = await open(page, '', START), nums = page.locator('.nums button[aria-pressed="true"]'), boni = page.locator('#boni');
  await opt(page, 'muzzle', 'lips');
  await shown(page, 'bonya-asis-sabre-lips');
  await boni.click();                                        // номер ещё не смотрели, кроме 27
  await shown(page, START);
  await opt(page, 'muzzle', '12');
  await shown(page, 'bonya-asis-sabre-12');
  for (const [v, name] of [['prev', 'как была'], ['lips', 'опущенная']]) {
    await opt(page, 'muzzle', v);
    await shown(page, 'bonya-asis-sabre-' + v);
    expect(await pressed(page), v).toEqual(['Боня', 'как была', 'саблей', name]);
    await expect(nums, v).toHaveCount(0);
    await expect(page.locator('#cap'), v).toHaveText('Прежняя морда на новом теле.');
    await expect(page.locator('#morph'), v).toBeHidden();
    await boni.click();
    await shown(page, 'bonya-asis-sabre-12');
    await expect(nums, v).toHaveText('12');
    await expect(boni, v).toHaveAttribute('aria-pressed', 'true');
  }
  await boni.click();                                        // уже она — ничего не меняется
  await expect(nums).toHaveText('12');
  await model(page, 'was');
  await shown(page, 'was-asis-sabre-orig');
  await expect(boni).toBeHidden();
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-sabre-12');
  expect(errs).toEqual([]);
});

test('быстро щёлкают номера на медленной сети: показан и подписан последний', async ({page}) => {
  await page.route(/models\/bonya-[56]\.json/, async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await open(page, '', START);
  for (const n of ['5', '6', '7']) await opt(page, 'muzzle', n);
  await page.waitForTimeout(1300);
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('bonya-asis-sabre-7');
  await expect(page.locator('#cap')).toHaveText(note('7'));
  expect(await pressed(page)).toContain('7');
  expect(await off(page, vid('7'))).toBeLessThan(.01);
  // пока 6 грузится, «Морда Бони» выбор не сбивает; разные группы подряд складываются
  await page.route(/models\/bonya-prev\.json/, async r => { await new Promise(f => setTimeout(f, 500)); await r.continue(); });
  await page.goto(URL_ + '#bonya-asis-sabre-3');
  await page.reload();
  await shown(page, 'bonya-asis-sabre-3');
  await opt(page, 'muzzle', '6');
  await page.click('#boni');
  await opt(page, 'tail', 'out');
  await shown(page, 'bonya-asis-out-6');
});

test('заголовки: крупные, жирные, подчёркнутые', async ({page}) => {
  await open(page, '', START);
  const H = await page.locator('#list h2, #old summary').evaluateAll(h => h.map(x => { const c = getComputedStyle(x); return [x.textContent, parseFloat(c.fontSize) >= 18, +c.fontWeight >= 700, parseFloat(c.borderBottomWidth) >= 2 && c.borderBottomStyle === 'solid', c.color]; }));
  expect(H.length).toBeGreaterThan(7);
  for (const h of H) expect(h.slice(1), h[0]).toEqual([true, true, true, 'rgb(27, 33, 36)']);      // --ink
  expect(H.map(h => h[0])).toEqual(expect.arrayContaining(['Модель', 'Морда', 'Фото Бони', 'Прежняя овчарка: 7 фото']));
});

test('«Было» и «Оригинал»: своя панель, модели в одну строку', async ({page, isMobile}) => {
  const errs = await open(page, '#was', WAS0);
  for (const [m, name, id] of [['was', 'Было', WAS0], ['original', 'Оригинал', 'original-asis-down-orig']]) {
    await model(page, m);
    await shown(page, id);
    expect(await page.locator('#pick button:visible').allTextContents(), name).toEqual(['Оригинал', 'Было', 'Боня', 'как была', 'шаг, как на фото', 'шаг', 'выставочная', 'стойка как на фото', 'опущен', 'вытянут', 'саблей', 'Хвост Бони']);
    expect(await heads(page), name).toEqual(['Модель', 'Ноги', 'Хвост']);
    await expect(page.locator('#pick input:visible'), name).toHaveCount(0);
    expect(await pressed(page), name).toEqual([name, 'как была', 'опущен']);
    await expect(page.locator('#title')).toHaveText(name + ' · ноги: как была · хвост опущен · морда как была');
    await expect(page.locator('#cap')).toBeHidden();
  }
  const box = q => page.locator(q).boundingBox(), row = await Promise.all(['original', 'was', 'bonya'].map(m => box(`[data-model="${m}"]`)));
  expect(new Set(row.map(b => b.y)).size).toBe(1);
  expect(row[0].x < row[1].x && row[1].x < row[2].x).toBe(true);
  const [a, b] = [await box('[data-opt="legs"][data-val="asis"]'), await box('[data-opt="legs"][data-val="step2"]')];
  if (isMobile) expect([b.y, b.x > a.x]).toEqual([a.y, true]);      // два столбца
  else expect(b.y).toBeGreaterThan(a.y);
  await noScroll(page);
  expect(errs).toEqual([]);
});

// «Было» и «Оригинал»: каждая кнопка открывает свою сетку, остальное не сбивается
for (const [what, ids] of [['«Было»', WAS], ['«Оригинал»', ORIGINAL]]) test('каждая кнопка открывает свою сетку: ' + what, async ({page}) => {
  test.setTimeout(180000);
  const errs = await open(page);
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const id of ids) {
    await pick(page, id);
    await shown(page, id);
    expect(await off(page, json(`models/${id}.json`)), id).toBeLessThan(.01);
    await expect(page.locator('#title')).toHaveText(title('#' + id));
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await eye(page), id).toEqual(from);
  }
  await noScroll(page);
  expect(errs).toEqual([]);
});

test('заранее грузятся только сетки в одном клике, каждая — один раз', async ({page}) => {
  const asked = [], idle = async () => { for (let n = -1; n !== asked.length;) { n = asked.length; await page.waitForTimeout(700); } };
  page.on('request', r => { const m = r.url().match(/models\/(.+)\.json/); if (m) asked.push(m[1]); });
  await open(page, '#was', WAS0);
  await idle();
  expect([...asked].sort()).toEqual([WAS0, 'original-asis-down-orig', 'bonya-27', 'was-asis-out-orig', 'was-asis-sabre-orig', 'was-asis-bonya-orig', ...LEGS.slice(1).map(l => `was-${l}-down-orig`)].sort());
  await model(page, 'bonya');
  await shown(page, 'bonya-asis-down-27');
  await idle();
  expect([...asked].sort()).toEqual([...new Set(asked)].sort());
  expect(asked.filter(i => /^bonya-/.test(i)).sort()).toEqual(VIDY.map(v => 'bonya-' + v).sort());
});

test('«Было» ↔ «Боня»: ноги, хвост и ракурс на месте', async ({page}) => {
  const errs = await open(page, '#was-show-down-orig');
  await page.click('[data-c="tq"]');
  const from = await eye(page);
  for (const [m, id, on] of [['bonya', 'bonya-show-down-27', ['Боня', '27', 'выставочная', 'опущен', 'Морда Бони']], ['was', 'was-show-down-orig', ['Было', 'выставочная', 'опущен']], ['bonya', 'bonya-show-down-27', ['Боня', '27', 'выставочная', 'опущен', 'Морда Бони']]]) {
    await model(page, m);
    await shown(page, id);
    expect(await pressed(page), id).toEqual(on);
    expect(await eye(page), id).toEqual(from);
    await expect(page.locator('#note'), id).toBeHidden();
  }
  // хвоста «ползунками» у «Было» нет — об этом строка
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-show-live-27');
  await model(page, 'was');
  await shown(page, 'was-show-down-orig');
  await expect(page.locator('#note')).toHaveText('«ползунками» — только для «Боня», показан «опущен».');
  await expect(page.locator('#note')).toBeInViewport({ratio: 1});
  expect(errs).toEqual([]);
});

test('ссылка на вариант; битая и старая открывают начальный', async ({page}) => {
  const errs = await open(page, '#original-stand-sabre-orig');
  for (const [h, id] of [['#was', WAS0], ['#bonya-step-out-prev', 'bonya-step-out-prev'], ['#bonya-asis-live-12', 'bonya-asis-live-12'], ['#%E0%A4%A', START], ['#was-step-out-orig', 'was-step-out-orig'], ['#ears-asis-sabre-brow', START]]) {
    await page.evaluate(h => { location.hash = h; }, h);
    await shown(page, id);
    expect(new URL(page.url()).hash).toBe('#' + id);
    expect(await off(page, /^bonya/.test(id) ? built(id) : json(`models/${id}.json`)), id).toBeLessThan(.01);
  }
  expect(errs).toEqual([]);
});

test('сетка не загрузилась: сообщение, прежняя собака на месте, следующая кнопка работает', async ({page}) => {
  await page.route(/models\/(was-step-|bonya-6\.)/, r => r.fulfill({status: 503, body: ''}));
  await open(page);
  await opt(page, 'legs', 'step');
  await expect(page.locator('#err')).toContainText('Было · ноги: шаг · хвост вытянут');
  expect(await page.evaluate(() => document.body.dataset.shown)).toBe('was-asis-out-orig');
  await expect(page.locator('#title')).toHaveText('Было · ноги: как была · хвост вытянут · морда как была');
  expect(await pressed(page)).toEqual(['Было', 'как была', 'вытянут']);
  await opt(page, 'legs', 'show');
  await shown(page, 'was-show-out-orig');
  await expect(page.locator('#err')).toBeHidden();
  // то же у номера «Бони»: остаётся прежний, и «Морда Бони» — он же
  await model(page, 'bonya');
  await shown(page, 'bonya-show-out-27');
  await opt(page, 'legs', 'asis');
  await opt(page, 'muzzle', '5');
  await shown(page, 'bonya-asis-out-5');
  await opt(page, 'muzzle', '6');
  await expect(page.locator('#err')).toContainText('вариант 6');
  await expect(page.locator('#cap')).toHaveText(note('5'));
  await page.click('#boni');
  await expect(page.locator('#err')).toBeHidden();
  await expect(page.locator('.nums button[aria-pressed="true"]')).toHaveText('5');
  await page.unroute(/models\/(was-step-|bonya-6\.)/);
  await opt(page, 'muzzle', '6');                           // сеть вернулась — та же кнопка срабатывает
  await shown(page, 'bonya-asis-out-6');
});

for (const f of ['list.json', 'cams.json', 'hvosty.json', 'nogi.json']) test('без ' + f + ' страница просит обновить её', async ({page}) => {
  await page.route('**/' + f, r => r.fulfill({status: 503, body: ''}));
  await page.goto(URL_);
  await expect(page.locator('#err')).toHaveText('Страница не загрузилась, обновите её.');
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

// ---------- ползунки «Бони»: формулы (morph.js)
const Morph = require('../../eskizy-t8w2k/morph.js');
const bent = (Q, set, {head = true, sabre = false} = {}) => {      // точки сетки Q с ползунками set; остальные — на старте
  for (const p of ['legs', 'tail', 'body', 'head']) Morph.reset(p);
  Object.assign(Morph.val, set);
  const V = Morph.apply(Q, {head, sabre, raw: HVOSTY.sabre});
  for (const p of ['legs', 'tail', 'body', 'head']) Morph.reset(p);
  return V;
};
const gone = (A, B, fits = () => true) => { let n = 0, d = 0; for (let i = 0; i < A.length; i += 3) { const x = Math.hypot(A[i] - B[i], A[i + 1] - B[i + 1], A[i + 2] - B[i + 2]); if (x > 1e-9 && fits(i / 3)) { n++; d = Math.max(d, x); } } return [n, d]; };      // [сколько точек сдвинулось, наибольший сдвиг]
const axis = name => Morph.axes.find(a => a.name === name), box3 = V => [0, 1, 2].map(c => { let lo = 9e9, hi = -9e9; for (let i = c; i < V.length; i += 3) { lo = Math.min(lo, V[i]); hi = Math.max(hi, V[i]); } return [lo, hi]; });

test('ползунки: на старте форма как вылеплена, у всех видов и хвостов', () => {
  for (const v of VIDY) for (const t of ALLTAILS) { const Q = sewn(vid(v), t); expect(gone(Q.V, bent(Q, {}, {head: NUM.includes(v), sabre: t === 'sabre'})), `${v} ${t}`).toEqual([0, 0]); }
});

test('ползунки морды: на обоих краях меняют форму, и только морду', () => {
  const head = Morph.axes.filter(a => a.part === 'head');
  expect(head.map(a => a.name)).toEqual(['Морда уже', 'Горбинка убрать', 'Морда короче', 'Крутость морды', 'Губы раздельно']);
  for (const v of ['0', '1', '12', '27']) {
    const M = vid(v);
    expect(Morph.lip(M), v + ': край губы').toBe(v !== '0');
    for (const a of head) for (const k of [a.min, a.max]) {
      const W = bent(M, {[a.id]: k}), [n, d] = gone(M.V, W), what = `${v} ${a.name} ${k}`;
      if (v === '0' && a.name === 'Губы раздельно') { expect(n, what).toBe(0); continue; }      // рот у прежней головы другой
      expect(n > 3 && d > 1, `${what}: ${n} точек, ${d} мм`).toBe(true);
      expect(gone(M.V, W, i => M.V[3 * i + 2] <= 540)[0], what + ': за мордой').toBe(0);
      expect(gone(M.V, bent(M, {[a.id]: k}, {head: false}))[0], what + ': у прежних морд').toBe(0);
    }
  }
});

test('ползунки тела и ног: сколько на подписи, столько и на собаке', () => {
  const ears = i => i[1][1];
  for (const v of ['27', '12', 'prev']) {
    const M = vid(v), B = box3(M.V), tip = M.V.slice(3 * M.tail[0]);
    const len = box3(bent(M, {[axis('Туловище').id]: -30}));
    expect(Math.abs(len[2][0] - B[2][0] - 30), v + ': сзади короче на 30').toBeLessThan(.5);
    expect(Math.max(Math.abs(len[2][1] - B[2][1]), Math.abs(ears(len) - ears(B))), v + ': нос и уши на месте').toBeLessThan(.01);
    const W = bent(M, {[axis('Лапы').id]: 30}), tall = box3(W);
    expect(Math.abs(B[1][0] - tall[1][0] - 30), v + ': лапы длиннее на 30').toBeLessThan(.5);
    expect(ears(tall)).toBeCloseTo(ears(B), 6);
    expect(gone(tip, W.slice(3 * M.tail[0]))[0], v + ': хвост на месте').toBe(0);
    // каждый что-то меняет и не трогает чужого: уши — только уши, передние лапы — только их
    for (const [name, mine] of [['Уши короче', i => M.V[3 * i + 1] > 900], ['Передние лапы тоньше', i => M.V[3 * i + 1] < 300 && M.V[3 * i + 2] > 0], ['Грудь меньше', i => M.V[3 * i + 2] > -61 && M.V[3 * i + 2] < 441], ['Шея тоньше', i => M.V[3 * i + 2] > 329 && M.V[3 * i + 2] < 561], ['Живот подтянуть', i => M.V[3 * i + 2] > -331 && M.V[3 * i + 2] < 121]])
      for (const k of [axis(name).min, axis(name).max]) { const X = bent(M, {[axis(name).id]: k}); expect(gone(M.V, X)[1], `${v} ${name} ${k}`).toBeGreaterThan(3); expect(gone(M.V, X, i => !mine(i))[0], `${v} ${name} ${k}: чужое`).toBe(0); }
  }
  expect(Morph.shift()).toEqual({y: -50, z: 0});
  Morph.val[axis('Туловище').id] = 80;
  expect(Morph.shift()).toEqual({y: -50, z: -80});           // приставной хвост едет за крупом
  Morph.reset('body');
  expect(Morph.shift()).toEqual({y: -50, z: 0});
});

test('ползунки и другие ноги: шаг не ломается, все лапы на одном полу', () => {
  const M = vid('27'), hind = i => M.V[3 * i + 1] < 200 && M.V[3 * i + 2] < -240 && i < M.tail[0], paw = i => M.V[3 * i + 1] < 0;
  for (const l of LEGS.slice(1)) {
    const go = set => Bonya.legs(bent(M, set), NOGI[l], '27'), A = go({}), len = go({[axis('Туловище').id]: -30}), tall = go({[axis('Лапы').id]: 30}), low = [[], []];
    for (let i = 0; i < A.length / 3; i++) {
      if (hind(i)) expect(Math.abs(len[3 * i + 2] - A[3 * i + 2] - 30), l + ': задние лапы едут целиком').toBeLessThan(.01);
      if (paw(i)) { const k = (M.V[3 * i] > 0) + 2 * (M.V[3 * i + 2] > 0); [A, tall].forEach((V, j) => low[j][k] = Math.min(low[j][k] ?? 9e9, V[3 * i + 1])); }
    }
    expect(low[0].map((y, k) => Math.abs(y - low[1][k] - 30) < 1), `${l}: ${low}`).toEqual([true, true, true, true]);
  }
});

test('ползунки хвоста «саблей»: меняют только хвост, у других хвостов не действуют', () => {
  for (const v of ['27', '26', '5']) for (const a of Morph.axes.filter(a => a.part === 'tail')) for (const k of [a.min, a.max]) {
    const M = vid(v), W = bent(M, {[a.id]: k}, {sabre: true}), tail = i => i >= M.tail[0], what = `${v} ${a.name} ${k}`;
    expect(gone(M.V, W, i => !tail(i))[0], what + ': тело').toBe(0);
    expect(gone(M.V, W, tail)[1], what).toBeGreaterThan(3);
    const Q = sewn(M, 'out');
    expect(gone(Q.V, bent(Q, {[a.id]: k}))[0], what + ': вытянутый').toBe(0);
  }
});

// ---------- ползунки «Бони» на странице
const part = (page, title) => page.locator('#pick section').filter({has: page.getByRole('heading', {name: title, exact: true})});
const knobs = (page, title) => part(page, title).locator('.knob:visible').evaluateAll(l => l.map(x => [x.querySelector('span').textContent, x.querySelector('input').value]));
const knob = (page, name) => page.locator('.knob:visible', {hasText: name}).locator('input');
const says = (page, name) => page.locator('.knob:visible', {hasText: name}).locator('output');
const bbox = (page, tail = false) => page.evaluate(t => { const g = (t ? dog.tail : dog).children[0].geometry; g.computeBoundingBox(); return g.boundingBox; }, tail);
const LEGS_K = [['Лапы', '0'], ['Передние лапы тоньше', '0']];
const SABRE_K = [['Длина', '90'], ['Толщина', '80'], ['Ширина', '90'], ['Загиб кончика', '-5'], ['Шире у корня', '150'], ['Корень выше', '20']];
const LIVE_K = [['Длина', '114'], ['Отвес сверху', '-8'], ['Назад внизу', '19'], ['Загиб кончика', '0'], ['Толщина у корня', '87'], ['Толщина на кончике', '65'], ['Ширина', '118']];
const BODY_K = [['Туловище', '0'], ['Уши короче', '0'], ['Грудь меньше', '0'], ['Шея тоньше', '0'], ['Живот подтянуть', '0']];
const HEAD_K = [['Морда уже', '0'], ['Горбинка убрать', '0'], ['Морда короче', '0'], ['Крутость морды', '0'], ['Губы раздельно', '0']];

test('ползунки по темам: каждый под кнопками своего раздела', async ({page}) => {
  const errs = await open(page, '', START), have = async () => Object.fromEntries(await Promise.all(['Модель', 'Варианты Бони', 'Ноги', 'Хвост', 'Тело и уши', 'Морда'].map(async t => [t, await knobs(page, t)])));
  const all = {'Модель': [], 'Варианты Бони': [], 'Ноги': LEGS_K, 'Хвост': SABRE_K, 'Тело и уши': BODY_K, 'Морда': HEAD_K};
  expect(await have()).toEqual(all);
  for (const t of ['Ноги', 'Хвост', 'Морда']) {              // сначала кнопки, под ними ползунки, под ползунками — «Сбросить ползунки»
    const [b, k, r] = await Promise.all([part(page, t).locator('.btns').boundingBox(), part(page, t).locator('.knob:visible').first().boundingBox(), part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).boundingBox()]);
    expect(b.y + b.height <= k.y && k.y + k.height < r.y, t).toBe(true);
  }
  await noScroll(page);
  await opt(page, 'legs', 'step');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-step-live-27');
  expect(await have()).toEqual({...all, 'Хвост': LIVE_K});
  for (const t of ['down', 'out', 'bonya']) {
    await opt(page, 'tail', t);
    await shown(page, `bonya-step-${t}-27`);
    expect(await have(), t).toEqual({...all, 'Хвост': []});
    await expect(part(page, 'Хвост').getByRole('button', {name: 'Сбросить ползунки'}), t).toBeHidden();
  }
  await opt(page, 'muzzle', 'prev');                       // ползунки морды — только у «Морды Бони»
  await shown(page, 'bonya-step-bonya-prev');
  expect(await have()).toEqual({...all, 'Хвост': [], 'Морда': []});
  await model(page, 'was');
  await shown(page, 'was-step-bonya-orig');
  await expect(page.locator('#pick .knob:visible')).toHaveCount(0);
  expect(errs).toEqual([]);
});

test('ползунки двигают собаку, подписи со знаком', async ({page}) => {
  const errs = await open(page, '', START), a = await bbox(page);
  await expect(says(page, 'Туловище')).toHaveText('0');
  await knob(page, 'Туловище').fill('-30');
  await expect(says(page, 'Туловище')).toHaveText('−3 см');
  expect(Math.abs((await bbox(page)).min.z - a.min.z - 30)).toBeLessThan(.5);
  expect((await bbox(page)).max.z).toBeCloseTo(a.max.z, 2);
  await knob(page, 'Лапы').first().fill('15');
  await expect(says(page, 'Лапы').first()).toHaveText('+1,5 см');
  expect(Math.abs(a.min.y - (await bbox(page)).min.y - 15)).toBeLessThan(.5);
  await knob(page, 'Морда уже').fill('10');
  await expect(says(page, 'Морда уже')).toHaveText('+10 %');
  await knob(page, 'Загиб кончика').fill('-60');
  await expect(says(page, 'Загиб кончика')).toHaveText('−60°');
  await knob(page, 'Загиб кончика').fill('-5');
  await knob(page, 'Длина').fill('140');
  await expect(says(page, 'Длина')).toHaveText('140 %');
  expect(a.min.z + 30 - (await bbox(page)).min.z).toBeGreaterThan(40);
  await noScroll(page);
  // хвост «ползунками» едет вместе с крупом, у каждого хвоста ползунки свои
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-asis-live-27');
  await knob(page, 'Туловище').fill('80');
  expect(await page.evaluate(() => dog.tail.position.toArray())).toEqual([0, -50, -80]);
  const end = (await bbox(page, true)).min.z;
  await knob(page, 'Длина').fill('160');
  expect(end - (await bbox(page, true)).min.z).toBeGreaterThan(30);
  expect(errs).toEqual([]);
});

test('ползунки держатся: номера, прежние морды, «Было» и обратно', async ({page}) => {
  const errs = await open(page, '', START);
  await knob(page, 'Туловище').fill('-30');
  await knob(page, 'Морда уже').fill('10');
  const keep = async (id, set) => { await shown(page, id); const Q = built(id.replace(/-(step2?|show|stand)-/, '-asis-')), l = id.split('-')[1], V = bent(Q, set, {head: NUM.includes(id.split('-')[3]), sabre: true}); expect(await off(page, {...Q, V: NOGI[l] ? Bonya.legs(V, NOGI[l], id.split('-')[3]) : V}), id).toBeLessThan(.01); };
  const set = {[axis('Туловище').id]: -30, [axis('Морда уже').id]: 10};
  await keep(START, set);
  await opt(page, 'muzzle', '12');
  await keep('bonya-asis-sabre-12', set);
  await opt(page, 'legs', 'step');
  await keep('bonya-step-sabre-27', set);
  await opt(page, 'muzzle', 'lips');
  await keep('bonya-step-sabre-lips', set);                 // морда прежняя: её ползунки спрятаны и не действуют
  await model(page, 'was');
  await shown(page, 'was-step-sabre-orig');
  expect(await off(page, json('models/was-step-sabre-orig.json'))).toBeLessThan(.01);      // у «Было» — как в файле
  await model(page, 'bonya');
  await keep('bonya-step-sabre-lips', set);
  await page.click('#boni');
  await keep('bonya-step-sabre-27', set);
  await expect(knob(page, 'Туловище')).toHaveValue('-30');
  await expect(knob(page, 'Морда уже')).toHaveValue('10');
  expect(errs).toEqual([]);
});

test('ползунки: «Сбросить ползунки» возвращает только свой раздел', async ({page}) => {
  const errs = await open(page, '', START), back = t => part(page, t).getByRole('button', {name: 'Сбросить ползунки'}).locator('visible=true');
  for (const t of ['Ноги', 'Хвост', 'Тело и уши', 'Морда']) await expect(back(t), t).toBeDisabled();
  await knob(page, 'Лапы').first().fill('-20');
  await knob(page, 'Толщина').fill('100');
  await knob(page, 'Туловище').fill('20');
  await knob(page, 'Морда короче').fill('8');
  for (const t of ['Ноги', 'Хвост', 'Тело и уши', 'Морда']) await expect(back(t), t).toBeEnabled();
  await back('Тело и уши').click();
  expect(await knobs(page, 'Тело и уши')).toEqual(BODY_K);
  await expect(says(page, 'Туловище')).toHaveText('0');
  await expect(back('Тело и уши')).toBeDisabled();
  await expect(knob(page, 'Лапы').first()).toHaveValue('-20');
  await back('Хвост').click();
  expect(await knobs(page, 'Хвост')).toEqual(SABRE_K);
  // у хвоста «ползунками» сброс свой
  await knob(page, 'Толщина').fill('100');
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-asis-live-27');
  await expect(back('Хвост')).toBeDisabled();
  await knob(page, 'Ширина').fill('60');
  await back('Хвост').click();
  expect(await knobs(page, 'Хвост')).toEqual(LIVE_K);
  await opt(page, 'tail', 'sabre');
  await shown(page, START);
  await expect(knob(page, 'Толщина')).toHaveValue('100');
  for (const t of ['Ноги', 'Хвост', 'Морда']) await back(t).click();
  expect(await off(page, vid('27'))).toBeLessThan(.01);     // всё сброшено — форма снова ровно вылепленная
  expect(errs).toEqual([]);
});

test('ползунки: «Губы раздельно» не работает только у номера 0', async ({page}) => {
  const errs = await open(page, '', START), lips = knob(page, 'Губы раздельно');
  await expect(lips).toBeEnabled();
  await lips.fill('8');
  await opt(page, 'muzzle', '0');
  await shown(page, 'bonya-asis-sabre-0');
  await expect(lips).toBeDisabled();
  expect(await off(page, vid('0'))).toBeLessThan(.01);
  await opt(page, 'muzzle', '1');
  await shown(page, 'bonya-asis-sabre-1');
  await expect(lips).toBeEnabled();
  await expect(lips).toHaveValue('8');
  expect(errs).toEqual([]);
});

test('ползунки: tail.json не загрузился — страница работает, у хвоста «ползунками» нет только самого хвоста', async ({page}) => {
  await page.route('**/tail.json', r => r.fulfill({status: 503, body: ''}));
  await open(page, '', START);
  await expect(page.locator('#err')).toBeHidden();
  await opt(page, 'tail', 'live');
  await shown(page, 'bonya-asis-live-27');
  expect(await page.evaluate(() => !!dog.tail)).toBe(false);
  expect(await off(page, built('bonya-asis-live-27'))).toBeLessThan(.01);
  await knob(page, 'Ширина').fill('60');
  await expect(page.locator('#err')).toBeHidden();
});

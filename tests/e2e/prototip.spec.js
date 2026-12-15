// Страница «Прототип» prototip-r6x3d/ (#269, #270). Только её и гоняем: страница ни с чем не связана.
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
  expect(await page.locator('input[type=range]').count()).toBe(7);
  expect(await page.locator('#sizes dd').count()).toBe(5);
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

// ---------- #270: ползунки, размеры, адрес, кнопки, фото
const setS = (page, k, v) => page.evaluate(([k, v]) => { const i = document.getElementById('s-' + k); i.value = v; i.dispatchEvent(new Event('input', {bubbles: true})); }, [k, v]);
const sizes = page => page.evaluate(() => __proto.sizes);
const vsum = page => page.evaluate(() => { const P = __proto.tail.attributes.position.array; let s = 0; for (const v of P) s += Math.abs(v); return s; });

test('хвост: по умолчанию ось = tail.json', async ({page}) => {
  await open(page);
  const [base, sh] = await page.evaluate(async () => { const b = await (await fetch('tail.json')).json(); return [b, Tail.shape(b, Tail.read('').p)]; });
  sh.ax.forEach((q, i) => q.forEach((v, k) => expect(v).toBeCloseTo(base.ax[i][k], 6)));
  sh.tip.forEach((v, k) => expect(v).toBeCloseTo(base.tip[k], 6));
});

test('хвост: длина 160 % — дуга в 1.6 раза длиннее, корень на месте; толщина у корня 50 % — rootH вдвое меньше, tipH прежний', async ({page}) => {
  await open(page);
  const r = await page.evaluate(async () => {
    const b = await (await fetch('tail.json')).json(), d = Tail.read('').p;
    const s0 = Tail.shape(b, d), z0 = Tail.sizes(s0), a = Tail.shape(b, {...d, L: 160}), c = Tail.shape(b, {...d, r: 50});
    return {z0, za: Tail.sizes(a), zc: Tail.sizes(c), root: [a.ax[0], s0.ax[0]]};
  });
  expect(Math.abs(r.za.arc - 1.6 * r.z0.arc)).toBeLessThanOrEqual(1);
  expect(r.root[0].slice(0, 2)).toEqual(r.root[1].slice(0, 2));
  expect(r.zc.rootH).toBe(Math.round(r.z0.rootH / 2));
  expect(r.zc.tipH).toBe(r.z0.tipH);
});

test('хвост: крайние положения — без NaN', async ({page}) => {
  await open(page);
  const bad = await page.evaluate(async () => {
    const b = await (await fetch('tail.json')).json(), out = [];
    const sets = [{L: 160, top: -40, bot: 40, up: 45, r: 40, t: 130, w: 50}, {L: 70, top: 40, bot: -40, up: 0, r: 130, t: 40, w: 130}, {L: 160, top: 40, bot: 40, up: 45, r: 130, t: 130, w: 130}, {L: 70, top: -40, bot: -40, up: 45, r: 40, t: 40, w: 50}];
    for (const p of sets) { const sh = Tail.shape(b, p), m = Tail.mesh(b, sh); out.push([...m].every(Number.isFinite), Object.values(Tail.sizes(sh)).every(Number.isFinite), m.length > 0); }
    return out;
  });
  expect(bad.every(Boolean)).toBe(true);
  const errs = watch(page);
  for (const [k, v] of [['L', 160], ['top', -40], ['up', 45], ['w', 50]]) await setS(page, k, v);
  expect(await page.evaluate(() => [...__proto.tail.attributes.position.array].every(Number.isFinite))).toBe(true);
  expect(errs).toEqual([]);
});

test('ползунок: пока тянешь, хвост, размеры и адрес меняются; история не растёт', async ({page}) => {
  await open(page);
  const h0 = await page.evaluate(() => history.length), v0 = await vsum(page), z0 = await sizes(page);
  await setS(page, 'L', 140);
  expect(await vsum(page)).not.toBe(v0);
  const z1 = await sizes(page);
  expect(z1.arc).toBeGreaterThan(z0.arc * 1.35);
  await expect(page.locator('#z-arc')).toHaveText(String(z1.arc));
  await expect(page.locator('#o-L')).toHaveText('140 %');
  expect(await page.evaluate(() => location.hash)).toContain('L=140');
  await setS(page, 'up', 30);
  expect(await page.evaluate(() => location.hash)).toContain('up=30');
  expect(await page.evaluate(() => history.length)).toBe(h0);
  // пять размеров на месте
  expect(await page.locator('#sizes dt').allTextContents()).toEqual(['Длина по дуге', 'Толщина у корня', 'Толщина на кончике', 'Ширина у корня', 'Кончик над землёй']);
});

test('размеры: кончик ниже земли — красным', async ({page}) => {
  await open(page);
  await expect(page.locator('#z-tipY')).not.toHaveClass('neg');
  await setS(page, 'L', 160); await setS(page, 'top', 40); await setS(page, 'up', 0);
  const y = (await sizes(page)).tipY;
  expect(y).toBeLessThan(0);
  await expect(page.locator('#z-tipY')).toHaveClass('neg');
  await expect(page.locator('#z-tipY')).toHaveText(String(y));
});

test('адрес: открыл ссылку — те же ползунки, ноги и морда', async ({page}) => {
  await page.goto(URL_ + '#legs=stand&muz=deep&L=130&top=-20&bot=15&up=25&r=70&t=60&w=90');
  await shown(page, 'stand-deep');
  for (const [k, v] of [['L', 130], ['top', -20], ['bot', 15], ['up', 25], ['r', 70], ['t', 60], ['w', 90]]) await expect(page.locator('#s-' + k)).toHaveValue(String(v));
  await expect(btn(page, 'legs', 'stand')).toHaveAttribute('aria-pressed', 'true');
  await expect(btn(page, 'muz', 'deep')).toHaveAttribute('aria-pressed', 'true');
  // нажатие кнопки ног тоже пишется в адрес
  await btn(page, 'legs', 'show').click(); await shown(page, 'show-deep');
  expect(await page.evaluate(() => location.hash)).toContain('legs=show&muz=deep&L=130');
});

test('адрес: мусор и вне пределов — по умолчанию, без ошибок', async ({page}) => {
  for (const h of ['#L=abc', '#legs=xxx', '#', '#L=999&up=-5&top=1.5&r=', '#legs=step&L=%E0%A4%A&w=50', '#L=120x', '#%%%&&=&=', '#old-format-step2-sabre']) {
    const errs = watch(page);
    await page.goto(URL_ + h);
    await page.waitForFunction(() => document.body.dataset.shown);
    const st = await page.evaluate(h => Tail.read(h), h);
    for (const k in st.p) await expect(page.locator('#s-' + k)).toHaveValue(String(st.p[k]));
    expect(await page.evaluate(() => Tail.write(Tail.read('')))).toBe('#legs=asis&muz=orig&L=100&top=0&bot=0&up=0&r=100&t=100&w=100');
    expect(await page.evaluate(() => [...__proto.tail.attributes.position.array].every(Number.isFinite)), h).toBe(true);
    expect(errs, h).toEqual([]);
  }
  expect(await page.evaluate(() => { const r = Tail.read('#L=abc&legs=xxx&up=99'); return [r.p.L, r.legs, r.p.up]; })).toEqual([100, 'asis', 0]);
  expect(await page.evaluate(() => { const r = Tail.read('#legs=step&muz=deep&L=120&top=-7'); return Tail.read(Tail.write(r)).p.top + ',' + Tail.read(Tail.write(r)).legs; })).toBe('-7,step');
});

test('Сбросить: ползунки и адрес по умолчанию', async ({page}) => {
  await open(page);
  const v0 = await vsum(page);
  await setS(page, 'L', 150); await setS(page, 'r', 50);
  await page.click('#reset');
  for (const k of ['L', 'r']) await expect(page.locator('#s-' + k)).toHaveValue('100');
  expect(await page.evaluate(() => location.hash)).toBe('#legs=asis&muz=orig&L=100&top=0&bot=0&up=0&r=100&t=100&w=100');
  expect(await vsum(page)).toBeCloseTo(v0, 1);
});

test('Скопировать ссылку: в буфере адрес; без доступа к буферу — подсказка', async ({page, context, browserName}) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']).catch(() => {});
  await open(page);
  await setS(page, 'L', 120);
  await page.click('#copy');
  await expect(page.locator('#note')).toHaveText('Скопировано');
  const clip = await page.evaluate(() => navigator.clipboard.readText()).catch(() => null);
  if (clip !== null) expect(clip).toBe(await page.evaluate(() => location.href));
  expect(await page.evaluate(() => location.href)).toContain('L=120');
  const errs = watch(page);
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', {value: {writeText: () => Promise.reject(new Error('нет'))}, configurable: true}); });
  await page.click('#copy');
  await expect(page.locator('#note')).toHaveText('Скопируйте адрес из строки браузера');
  await page.evaluate(() => { Object.defineProperty(navigator, 'clipboard', {value: undefined, configurable: true}); });
  await page.click('#copy');
  await expect(page.locator('#note')).toHaveText('Скопируйте адрес из строки браузера');
  expect(errs).toEqual([]);
});

test('фото: миниатюра открывает крупно, Esc закрывает, фокус возвращается', async ({page}) => {
  await open(page);
  await expect(page.locator('#big')).toBeHidden();
  await page.click('#ph');
  await expect(page.locator('#big')).toBeVisible();
  expect(await page.evaluate(() => document.getElementById('big').querySelector('img').getAttribute('src'))).toBe('photo/g-b3.jpg');
  expect(await page.evaluate(() => document.activeElement.id)).toBe('bigx');
  await page.keyboard.press('Escape');
  await expect(page.locator('#big')).toBeHidden();
  expect(await page.evaluate(() => document.activeElement.id)).toBe('ph');
  await page.click('#ph'); await page.click('#bigx');
  await expect(page.locator('#big')).toBeHidden();
});

test('телефон: ползунки ≥ 44 px, без прокрутки вбок, сцена ≥ 45 % высоты', async ({page, isMobile}) => {
  test.skip(!isMobile, 'только телефон');
  await open(page);
  await noScroll(page);
  for (const k of ['L', 'top', 'bot', 'up', 'r', 't', 'w']) expect((await page.locator('#s-' + k).boundingBox()).height).toBeGreaterThanOrEqual(44);
  expect((await page.locator('#stage').boundingBox()).height).toBeGreaterThanOrEqual(844 * .45);
  await page.locator('#copy').scrollIntoViewIfNeeded();
  await noScroll(page);
});

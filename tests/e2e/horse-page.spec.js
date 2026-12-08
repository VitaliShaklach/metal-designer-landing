// Страница коня /horse-r4t9p/ (#226, движок мастерской): набор деталей и выпадашка «Прозрачность» (#225) — то же, что tests/e2e/workshop-view.spec.js 2.x–3.x.
// Только desktop: npx playwright test tests/e2e/horse-page.spec.js --project=desktop
const {test, expect} = require('@playwright/test');

test.use({viewport: {width: 1440, height: 1400}, launchOptions: {args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu']}});
test.skip(({isMobile}) => isMobile, 'страница коня — проверка на десктопе');

const HORSE = '/horse-r4t9p/';
const horseReady = page => page.waitForFunction(() => typeof CUR !== 'undefined' && CUR && ST.fig === 'horse' && $('loading').hidden && !camAnim, null, {timeout: 120000});
// точка холста над плитой, ближе всего к центру; skip и avoid — детали, которые пропустить
const plateAt = (page, skip = -1, avoid = []) => page.evaluate(([skip, avoid]) => { const r = renderer.domElement.getBoundingClientRect(); let best = null;
  for (let i = 1; i < 30; i++) for (let j = 1; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30, t = pickTri({clientX: x, clientY: y});
    if (t < 0 || CUR.R.partOf[t] === skip || avoid.includes(CUR.R.partOf[t])) continue; const d = Math.hypot(x - r.left - r.width / 2, y - r.top - r.height / 2); if (!best || d < best.d) best = {x, y, d, p: CUR.R.partOf[t]}; }
  return best; }, [skip, avoid]);
// точка холста мимо фигуры
const missAt = page => page.evaluate(() => { const r = renderer.domElement.getBoundingClientRect();
  for (let i = 2; i < 30; i++) for (let j = 2; j < 30; j++) { const x = r.left + r.width * i / 30, y = r.top + r.height * j / 30;
    if (pickTri({clientX: x, clientY: y}) < 0 && document.elementFromPoint(x, y) === renderer.domElement) return {x, y}; }
  return null; });
const xs = page => page.evaluate(() => ({set: [...ST.xset].sort((a, b) => a - b), sel: ST.sel}));
const partColor = (page, p) => page.evaluate(p => { const m = root.children.find(o => o.userData.pick), col = m.geometry.getAttribute('color'), t = CUR.R.partOf.indexOf(p); return [col.getX(t * 3), col.getY(t * 3), col.getZ(t * 3)]; }, p);
const isOrange = c => [0xd0 / 255, 0x56 / 255, 0x1f / 255].every((v, i) => Math.abs(c[i] - v) < .01);
const xray = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick).material; return {checked: $('cXray').checked, tr: m.transparent, op: m.opacity}; });
// что нарисовано: детали с треугольниками ненулевой площади, вершины швов и сколько их ждём по рёбрам набора, номера деталей
const shown = page => page.evaluate(() => { const m = root.children.find(o => o.userData.pick), P = m.geometry.getAttribute('position'), vis = new Set(), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3();
  for (let t = 0; t < P.count / 3; t++) { A.fromBufferAttribute(P, t * 3); B.fromBufferAttribute(P, t * 3 + 1).sub(A); C.fromBufferAttribute(P, t * 3 + 2).sub(A); if (B.cross(C).length() > 1e-9) vis.add(CUR.R.partOf[t]); }
  const segs = root.children.filter(o => o.isLineSegments && o.renderOrder !== 2).reduce((s, l) => s + l.geometry.getAttribute('position').count, 0);
  const XO = ST.xray && ST.xset.size ? ST.xset : null, want = CUR.R.edges.filter(e => !XO || e.p.some(p => XO.has(p))).length * 2;
  return {vis: [...vis].sort((a, b) => a - b), segs, want, nums: LBL.filter(l => l.element && l.element.classList.contains('pno')).length}; });

async function open(page) {
  const errs = [];
  page.on('pageerror', e => errs.push(e.message));
  page.on('console', m => { if (m.type() === 'error') errs.push(m.text()); });
  await page.goto(HORSE); await horseReady(page);
  return errs;
}

test('конь: клик набирает детали (обе оранжевые, выбрана последняя), повторный убирает, мимо фигуры — набор пуст', async ({page}) => {
  const errs = await open(page);
  await page.click('#xrayGrp .gt');
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 0');
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  let s = await xs(page);
  expect(s.set).toEqual([p.p, q.p].sort((a, b) => a - b)); expect(s.sel).toBe(q.p);
  await expect(page.locator('#xsetN')).toHaveText('выбрано: 2');
  expect(isOrange(await partColor(page, p.p))).toBe(true); expect(isOrange(await partColor(page, q.p))).toBe(true);
  await expect(page.locator('#selBox')).toContainText(String(await page.evaluate(i => CUR.R.parts[i].no, q.p)));
  await page.mouse.click(p.x, p.y);
  s = await xs(page);
  expect(s.set).toEqual([q.p]); expect(isOrange(await partColor(page, p.p))).toBe(false);
  const m = await missAt(page); expect(m).not.toBeNull();
  await page.mouse.click(m.x, m.y);
  s = await xs(page);
  expect(s.set).toEqual([]); expect(s.sel).toBe(-1);
  expect(errs).toEqual([]);
});

test('конь: «Прозрачность» — выпадашка после «Вида», клавиша X; с набором видны только его детали, чужую не выбрать; сняли — фигура целиком, набор на месте', async ({page}) => {
  const errs = await open(page);
  expect(await page.evaluate(() => { const g = $('xrayRow').closest('.grp'); return g && g.id + '|' + (g.previousElementSibling && g.previousElementSibling.dataset.g); })).toBe('xrayGrp|view');
  await page.evaluate(() => { const c = $('cNums'); c.checked = true; c.dispatchEvent(new Event('change')); });
  const all = (await shown(page)).vis.length, parts = await page.evaluate(() => CUR.R.parts.length);
  // пустой набор: вся фигура прозрачная
  await page.locator('#stage canvas').first().hover();
  await page.keyboard.press('x');
  let st = await xray(page), v = await shown(page);
  expect(st.checked).toBe(true); expect(st.tr).toBe(true); expect(st.op).toBeLessThanOrEqual(.4); expect(v.vis.length).toBe(all);
  await page.keyboard.press('x');
  const p = await plateAt(page); await page.mouse.click(p.x, p.y);
  const q = await plateAt(page, p.p); await page.mouse.click(q.x, q.y);
  const set = [p.p, q.p].sort((a, b) => a - b), r = await plateAt(page, -1, set);
  expect(r).not.toBeNull();
  await page.keyboard.press('x');
  v = await shown(page);
  expect((await xray(page)).tr).toBe(true); expect(v.vis).toEqual(set); expect(v.segs).toBe(v.want); expect(v.nums).toBe(2);
  await page.mouse.click(r.x, r.y);
  expect((await xs(page)).set).toEqual(set);
  await page.keyboard.press('x');
  v = await shown(page);
  expect((await xray(page)).tr).toBe(false); expect(v.vis.length).toBe(all); expect(v.nums).toBe(parts);
  expect((await xs(page)).set).toEqual(set);
  // «Сбросить набор» и перезагрузка — набор пуст
  await page.click('#xrayGrp .gt'); await page.click('#bXsetClr');
  expect((await xs(page)).set).toEqual([]);
  await page.mouse.click(p.x, p.y);
  expect((await xs(page)).set).toEqual([p.p]);
  await page.reload(); await horseReady(page);
  expect((await xs(page)).set).toEqual([]);
  expect(errs).toEqual([]);
});

test('конь: «Габариты на модели» — три подписи = поля размера, меняются с высотой, вид «Сбоку» — три подписи на месте', async ({page}) => {
  const errs = await open(page);
  await page.click('[data-g="size"] .gt');
  await expect(page.locator('#cGab')).not.toBeChecked();
  await expect(page.locator('#stage .d3')).toHaveCount(0);
  await page.locator('#cGab').check();
  // подпись каждой линии (data-dim: w — ширина, h — высота, d — глубина) = своё поле
  const nums = () => page.evaluate(() => Object.fromEntries([...document.querySelectorAll('#stage .d3')].map(e => [e.dataset.dim, +e.textContent])));
  const fields = () => page.evaluate(() => ({w: +$('dW').value, h: +$('dH').value, d: +$('dD').value}));
  await expect.poll(nums).toEqual(await fields());
  await page.locator('#cProp').uncheck();
  await page.locator('#dH').fill('800'); await page.locator('#dH').press('Enter');
  await expect.poll(async () => (await nums()).h).toBe(800);
  await expect.poll(nums).toEqual(await fields());
  await page.click('.vbar [data-v="side"]');
  await page.waitForFunction(() => !camAnim);
  await expect(page.locator('#stage .d3')).toHaveCount(3);
  await expect.poll(nums).toEqual(await fields());
  await page.locator('#cGab').uncheck();
  await expect(page.locator('#stage .d3')).toHaveCount(0);
  expect(errs).toEqual([]);
});

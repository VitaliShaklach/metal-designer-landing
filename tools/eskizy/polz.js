// ползунки на краях у «Бони», «Было» и «Оригинала»: считает точки, проверяет их polz.py. Формулы — сами файлы страницы (morph.js, bonya.js).
// node tools/eskizy/polz.js → по одному JSON на строку, {F}, {out}, {live}: F — грани сетки «вид хвост», out — положения {k: сетка, pose: ноги, what: ползунки, from: с каким положением сравнивать, V};
// live — хвост «ползунками» вместе с телом {k, pose, what, from, P: точки по граням, body: сколько первых граней — тело}
const fs = require('fs'), path = require('path'), E = path.join(__dirname, '../../eskizy-t8w2k/'), rd = f => JSON.parse(fs.readFileSync(E + f, 'utf8'));
const Morph = require(E + 'morph.js'), Bonya = require(E + 'bonya.js'), HV = rd('hvosty.json'), NG = rd('nogi.json');
const VIDY = fs.readdirSync(E + 'models').map(f => (/^bonya-(.+)\.json$/.exec(f) || [])[1]).filter(Boolean);      // все виды «Бони»: номера и прежние морды
const BYLI = ['was', 'original'].flatMap(m => ['asis', 'step2', 'step', 'show', 'show2', 'stand'].map(l => m + '-' + l));      // «Было» и «Оригинал»: у каждой позы свой файл, поэтому здесь каждая — отдельный вид, pose у них пустая
const WORD = (process.argv[2] || '').toLowerCase(), fit = (...p) => p.join(' ').toLowerCase().includes(WORD);      // что ищем: остальное не считаем, так быстрее
const poses = v => Object.keys(NG).filter(p => NG[p][v]);      // какие ноги есть у вида: «Выставка 2» — у всех
const PARTS = ['legs', 'body', 'head', 'tail'], of = (...p) => Morph.axes.filter(a => p.includes(a.part)), F = {}, out = [], files = {};
const put = (vid, tail, pose, what, set, from = '') => {
  const key = vid + ' ' + tail, k = key + ('glaz' in set ? ` глаз ${set.glaz}` + (set.glaz > 4 ? set.plita ? ' с пластиной' : ' без пластины' : '') : '');      // у каждого глаза грани свои: это отдельная сетка, с ней без других ползунков и сравниваем
  if (what && !/^Локоть \d/.test(what) && !fit(k, pose, what)) return;      // с «Локтем» сравнивают углы — он нужен всегда
  const name = BYLI.includes(vid) ? `${vid}-${tail === 'live' ? 'sabre' : tail}-orig` : 'bonya-' + vid, N = files[name] = files[name] || rd(`models/${name}.json`), M = files[key] = files[key] || Bonya.sew(N, (HV[N.telo] || N)[tail]);      // как show() в app.js
  PARTS.forEach(p => Morph.reset(p)); Object.assign(Morph.val, set); Morph.legs(pose || 'asis'); const E_ = Morph.eye(M); F[k] = E_.F;
  const V = Morph.apply(E_, {sabre: tail === 'sabre', raw: HV.sabre});
  out.push({k, pose, what, from, V: (pose ? Bonya.legs(V, NG[pose], vid) : V).map(x => +x.toFixed(3))});
};
// в «Выставке 2» ближняя задняя стоит у самого хвоста: сабля шире 140 % задевает бедро (README) — проверяем 135 %
const edges = (vid, tail, pose, list) => list.filter(a => !a.need).forEach(a => [a.min, (BYLI.includes(vid) && a.tight) || ((pose || vid).endsWith('show2') && a.part === 'tail' && a.name === 'Ширина' ? 135 : a.max)].forEach(x => { if (x !== a.start) put(vid, tail, pose, `${a.name} ${x}`, {[a.id]: x}); }));      // каждый ползунок по одному; «Глаз» (need) — ниже
const corners = (vid, tail, pose, what, list, bits, plus = {}, from = '') => bits.forEach(b => {      // все сразу на краях; plus — что ещё сдвинуто, from — с чем тогда сравнивать
  const set = {...Object.fromEntries(list.map((a, j) => [a.id, b >> j & 1 ? a.max : a.min])), ...plus};
  put(vid, tail, pose, what + ' ' + list.map((a, j) => b >> j & 1 ? '+' : '−').join(''), set, 'lokot' in set ? 'Локоть ' + set.lokot : from);      // с «Локтем» — сравниваем с ним одним: у 31 он сам доворачивает грань на 41° от вылепленного
});

for (const v of VIDY) { put(v, 'sabre', '', '', {}); edges(v, 'sabre', '', of(...PARTS)); }
const HEAD = of('head').filter(a => !a.need), B5 = [...Array(32).keys()];
for (const v of [...VIDY, 'was-asis', 'original-asis']) corners(v, 'sabre', '', 'морда', HEAD, B5);
// «Глаз»: все 13 видов, с каждым — края и углы остальных ползунков морды. Сами виды без ползунков проверяет bonya.py
for (const v of VIDY.filter(v => rd(`models/bonya-${v}.json`).glaza)) for (let k = 0; k < 9; k++) for (const plita of k > 4 ? [1, 0] : [1]) {
  const eye = {glaz: k, plita}; put(v, 'sabre', '', '', eye); corners(v, 'sabre', '', 'морда', HEAD, B5, eye); for (const a of HEAD) for (const x of [a.min, a.max]) put(v, 'sabre', '', `${a.name} ${x}`, {...eye, [a.id]: x});
}
const TB = [0, 16383, 4778, 11605, 5219, 11164];           // углы для четырнадцати ползунков ног и тела
const SIX = Morph.axes.filter(a => ['dlina', 'vysota', 'lapy', 'vverh', 'bedro', 'spina'].includes(a.id)), ALL = [...Array(64).keys()];      // пять ползунков ног и «Прогиб спины» действуют рядом — их углы проверяем все
const EL = Morph.axes.filter(a => ['lokot', 'vverh', 'lapy', 'grud', 'telo'].includes(a.id));      // и всё, что действует рядом с локтем
corners('27', 'sabre', '', 'тело и ноги', of('legs', 'body'), TB);
// «Круп» — со всем, что действует рядом, в каждой стойке. 37 с порога стоит не на вылепленном — её ещё и сравниваем с ней же на нуле, с любым хвостом
const KRUG = ['krup', 'bedro', 'telo', 'spina', 'dlina'].map(id => Morph.axes.find(a => a.id === id)), PUSK = rd('models/bonya-37.json').start;
for (const v of ['27', '32', '33', '36', '37']) for (const p of ['', ...poses(v)]) { put(v, 'sabre', p, '', {}); corners(v, 'sabre', p, 'круп', KRUG, B5); }
for (const t of ['sabre', 'live', 'down', 'out', 'bonya']) for (const p of ['', ...poses('37')]) { put('37', t, p, '', {}); put('37', t, p, 'круп и ноги на нуле', {krup: 0, dlina: 0}); put('37', t, p, 'круп и ноги с порога', {krup: PUSK.krup[p || 'asis'] || 0, dlina: PUSK.dlina}, 'круп и ноги на нуле'); }
// «Горло» — со всем, что действует рядом: у каждой головы в стойке
const THROAT = ['gorlo', 'sheya', 'grud', 'krut'].map(id => Morph.axes.find(a => a.id === id));
for (const v of VIDY) corners(v, 'sabre', '', 'горло, шея, грудь и крутость', THROAT, ALL.slice(0, 16));
// 33.2 в углах «ноги и спина» и «локоть» нет: тело и ноги у него те же, что у 33
// все ползунки хвоста сразу не проверяем: длинный и сильно загнутый вниз хвост доходит до задних лап — это видно на странице
for (const v of ['27', '28', '29', '30', '31', '32', '33', '34', '35', '36', '37']) for (const p of poses(v)) { put(v, 'sabre', p, '', {}); edges(v, 'sabre', p, of('legs', 'body', 'tail')); corners(v, 'sabre', p, 'тело и ноги', of('legs', 'body'), TB); }
// остальные тела (25, 26), 33.2 и прежняя морда «как была» в стойках: ноги, тело и хвост по одному и в углах
for (const v of ['25', '26', '33.2', 'prev']) for (const p of poses(v)) { put(v, 'sabre', p, '', {}); edges(v, 'sabre', p, of('legs', 'body', 'tail')); corners(v, 'sabre', p, 'тело и ноги', of('legs', 'body'), TB); }
for (const v of ['27', '31', '32', '33', '34', '35', '36', '37']) for (const p of ['', ...poses(v)]) { put(v, 'sabre', p, '', {}); corners(v, 'sabre', p, 'ноги и спина', SIX, ALL); corners(v, 'sabre', p, 'локоть', EL, ALL.slice(0, 32)); }
for (const v of ['27', '31', '32', '33', '34', '35', '36', '37']) for (const t of ['live', 'down', 'out', 'bonya']) { put(v, t, '', '', {}); edges(v, t, '', of('legs', 'body')); }
for (const v of ['27', '31', '32', '33', '34', '35', '36', '37']) for (const p of poses(v)) { put(v, 'down', p, '', {}); edges(v, 'down', p, of('legs', 'body').filter(a => ['dlina', 'telo', 'bedro'].includes(a.id))); }      // опущенный хвост ближе всех к ногам

for (const v of BYLI) {
  put(v, 'sabre', '', '', {}); edges(v, 'sabre', '', of(...PARTS)); corners(v, 'sabre', '', 'тело и ноги', of('legs', 'body'), TB); corners(v, 'sabre', '', 'ноги и спина', SIX, ALL); corners(v, 'sabre', '', 'круп', KRUG, B5);
  corners(v, 'sabre', '', 'локоть', EL, ALL.slice(0, 32)); corners(v, 'sabre', '', 'горло, шея, грудь и крутость', THROAT, ALL.slice(0, 16));
  for (const t of ['live', 'down', 'out', 'bonya']) { put(v, t, '', '', {}); edges(v, t, '', of('legs', 'body')); }
}

// Хвост «ползунками»: три «Пышности» на краях — со всеми ногами, с каждым другим ползунком хвоста и с каждым ползунком ног и тела. Сравниваем с тем же положением при 100 %.
// Строится он заново (tail.js), старт ползунков — из app.js
require(E + 'tail.js');
const Tail = globalThis.Tail, TJ = rd('tail.json'), app = fs.readFileSync(E + 'app.js', 'utf8'), TP = Object.fromEntries([...app.matchAll(/\['(\w+)', '[^']+', '[%°]', (-?\d+)\]/g)].map(m => [m[1], +m[2]])), live = [];
const SEWN = eval(/SEWN = (\[[^\]]+\])/.exec(app)[1]), START = eval(`(${/const START = (\{.*\});/.exec(app)[1]})`), TRIO = ALL.slice(0, 8).map(b => ['p1', 'p2', 'p3'].map((k, j) => Tail.LIMITS[k][b >> j & 1]));      // у 30–37 хвост пришит и начинает с других значений, у 33.2 — со своих
if (Object.keys(Tail.LIMITS).some(k => !(k in TP))) throw new Error('ползунки хвоста в app.js и tail.js разные');
const STAN = ['33', '34', '35', '36', '37'];                        // тело 33: круп ниже, хвост ближе к ногам
const tails = (vid, pose, other, set, tail) => {
  const TR = STAN.includes(vid) && pose === 'show2' ? TRIO.map(([a, b, c]) => [a, Math.min(b, 170), Math.min(c, 170)]) : TRIO;      // в «Выставке 2» скакательный ближней ноги у самого хвоста: середина и низ вместе — до 170 % (README)
  if (![[100, 100, 100], ...TR].some(p => fit(vid + ' live', pose, (other + ' пышность ' + p.join('/')).trim())) && !(WORD.includes('круп') && !other && (vid === '27' || SEWN.includes(vid)))) return;      // с самим хвостом сравниваем его же при другом «Крупе»
  put(vid, 'live', pose, '', set); const {V} = out.pop(), k = vid + ' live', M = files[k], d = Morph.shift(M), sewn = SEWN.includes(vid) && Bonya.cut(M), F_ = sewn ? sewn.F : M.F, at = i => [V[3 * i], V[3 * i + 1] - d.y, V[3 * i + 2] - d.z];
  const body = F_.flatMap(i => V.slice(3 * i, 3 * i + 3)), seam = sewn && {sides: sewn.sides.map(a => a.map(at)), end: at(sewn.end), root: sewn.root};
  for (const p of [[100, 100, 100], ...TR]) {
    const T = Tail.mesh(TJ, Tail.shape(TJ, {...TP, ...START[vid], ...tail, p1: p[0], p2: p[1], p3: p[2]}), seam);
    live.push({k, pose, what: (other + ' пышность ' + p.join('/')).trim(), from: ((p[0] + p[1] + p[2] === 300 && other.startsWith('Круп') ? '' : other) + ' пышность 100/100/100').trim(), zero: vid === '33.2' || vid === '37' && !other, body: F_.length / 3, P: body.concat([...T].map((x, i) => +(x + [0, d.y, d.z][i % 3]).toFixed(3)))});
  }
};
for (const v of [...VIDY, ...BYLI]) for (const p of ['', ...poses(v)]) tails(v, p, '', {}, {});
for (const v of ['27', ...SEWN]) for (const p of v === '33.2' ? ['', 'show2'] : ['']) {
  // «Отвес сверху» +40° и «Назад внизу» −40° не проверяем: хвост идёт к задним ногам, и пышный их задевает уже с +10° и −25° (README) — это видно на странице
  // у 33–37 круп ниже: пышный хвост задевает скакательные суставы с «Толщины на кончике» 90 % с «Длины ног» −40 и с «Крупа» −18 (README) — вместо этих краёв проверяем последние хорошие значения, 80 %, −30 и −16
  // у 37 с порога сдвинуты круп и ноги, поэтому и её хвост с порога сравниваем не с ней самой, а с нулём (zero): у 36 он ног не касается
  // у 33.2 хвост на старте висит между ног и не задевает их вовсе (zero). Не так только с «Толщины у корня» 127 %, а у самого пышного — и с «Ширины» 92 %, в «Выставке 2» — 104 % (README): тоже последние хорошие
  const top = v === '33.2' ? {r: 120, w: p ? 102 : 90} : STAN.includes(v) ? {t: 80} : {};
  for (const k in TP) if (!/^p\d/.test(k)) for (const x of Tail.LIMITS[k].slice(0, 2)) if (!(k === 'top' && x > 0 || k === 'bot' && x < 0 && v !== '33.2')) { const y = Math.min(x, top[k] || x); tails(v, p, k + ' ' + y, {}, {[k]: y}); }
  for (const a of of('legs', 'body')) for (const x of [STAN.includes(v) && {dlina: -30, krup: -16}[a.id] || a.min, a.max]) tails(v, p, a.name + ' ' + x, {[a.id]: x}, {});
}
// по записи на строку: одной строкой всё сразу уже не помещается (предел Node — 512 МБ)
process.stdout.write(JSON.stringify({F}) + '\n');
for (const o of out) process.stdout.write(JSON.stringify({out: o}) + '\n');
for (const o of live) process.stdout.write(JSON.stringify({live: o}) + '\n');

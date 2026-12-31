// ползунки «Бони» на краях: считает точки, проверяет их polz.py. Формулы — сами файлы страницы (morph.js, bonya.js).
// node tools/eskizy/polz.js → по одному JSON на строку, {F}, {out}, {live}: F — грани сетки «вид хвост», out — положения {k: сетка, pose: ноги, what: ползунки, from: с каким положением сравнивать, V};
// live — хвост «ползунками» вместе с телом {k, pose, what, from, P: точки по граням, body: сколько первых граней — тело}
const fs = require('fs'), path = require('path'), E = path.join(__dirname, '../../eskizy-t8w2k/'), rd = f => JSON.parse(fs.readFileSync(E + f, 'utf8'));
const Morph = require(E + 'morph.js'), Bonya = require(E + 'bonya.js'), HV = rd('hvosty.json'), NG = rd('nogi.json');
const VIDY = fs.readdirSync(E + 'models').map(f => (/^bonya-(.+)\.json$/.exec(f) || [])[1]).filter(Boolean);      // все виды «Бони»: номера и прежние морды
const PARTS = ['legs', 'body', 'head', 'tail'], of = (...p) => Morph.axes.filter(a => p.includes(a.part)), F = {}, out = [], files = {};
const put = (vid, tail, pose, what, set, from = '') => {
  const k = vid + ' ' + tail, M = files[k] = files[k] || Bonya.sew(files[vid] = files[vid] || rd(`models/bonya-${vid}.json`), HV[files[vid] ? files[vid].telo : rd(`models/bonya-${vid}.json`).telo][tail]);
  PARTS.forEach(p => Morph.reset(p)); Object.assign(Morph.val, set); F[k] = M.F;
  const V = Morph.apply(M, {head: /^\d/.test(vid), sabre: tail === 'sabre', raw: HV.sabre});
  out.push({k, pose, what, from, V: (pose ? Bonya.legs(V, NG[pose], vid) : V).map(x => +x.toFixed(3))});
};
const edges = (vid, tail, pose, list) => list.filter(a => !a.need).forEach(a => [a.min, a.max].forEach(x => { if (x !== a.start && !(a.id === 'guby' && vid === '0')) put(vid, tail, pose, `${a.name} ${x}`, {[a.id]: x}); }));      // каждый ползунок по одному; «Глаз» (need) — ниже, он только у 36
const corners = (vid, tail, pose, what, list, bits, plus = {}, from = '') => bits.forEach(b => {      // все сразу на краях; plus — что ещё сдвинуто, from — с чем тогда сравнивать
  const set = {...Object.fromEntries(list.map((a, j) => [a.id, b >> j & 1 ? a.max : a.min])), ...plus};
  put(vid, tail, pose, what + ' ' + list.map((a, j) => b >> j & 1 ? '+' : '−').join(''), set, 'lokot' in set ? 'Локоть ' + set.lokot : from);      // с «Локтем» — сравниваем с ним одним: у 31 он сам доворачивает грань на 41° от вылепленного
});

for (const v of VIDY) { put(v, 'sabre', '', '', {}); edges(v, 'sabre', '', of('legs', 'body', 'tail', ...(/^\d/.test(v) ? ['head'] : []))); }
const HEAD = of('head').filter(a => !a.need), B5 = [...Array(32).keys()];
corners('27', 'sabre', '', 'морда', HEAD, B5);
// «Глаз»: все пять положений и при каждом углы остальных ползунков морды — их сравниваем с тем же глазом
for (const v of VIDY.filter(v => rd(`models/bonya-${v}.json`).glaza)) for (let k = 0; k < 5; k++) { put(v, 'sabre', '', 'Глаз ' + k, {glaz: k}); corners(v, 'sabre', '', `Глаз ${k}, морда`, HEAD, B5, {glaz: k}, 'Глаз ' + k); }
const TB = [0, 4095, 2730, 1365, 3171, 924];               // углы для двенадцати ползунков ног и тела
const SIX = Morph.axes.filter(a => ['dlina', 'vysota', 'lapy', 'vverh', 'bedro', 'spina'].includes(a.id)), ALL = [...Array(64).keys()];      // пять ползунков ног и «Прогиб спины» действуют рядом — их углы проверяем все
const EL = Morph.axes.filter(a => ['lokot', 'vverh', 'lapy', 'grud', 'telo'].includes(a.id));      // и всё, что действует рядом с локтем
corners('27', 'sabre', '', 'тело и ноги', of('legs', 'body'), TB);
// все ползунки хвоста сразу не проверяем: длинный и сильно загнутый вниз хвост доходит до задних лап — это видно на странице
for (const v of ['27', '28', '29', '30', '31', '32', '33', '34', '35', '36']) for (const p in NG) { put(v, 'sabre', p, '', {}); edges(v, 'sabre', p, of('legs', 'body', 'tail')); corners(v, 'sabre', p, 'тело и ноги', of('legs', 'body'), TB); }
for (const v of ['27', '31', '32', '33', '34', '35', '36']) for (const p of ['', ...Object.keys(NG)]) { put(v, 'sabre', p, '', {}); corners(v, 'sabre', p, 'ноги и спина', SIX, ALL); corners(v, 'sabre', p, 'локоть', EL, ALL.slice(0, 32)); }
for (const v of ['27', '31', '32', '33', '34', '35', '36']) for (const t of ['live', 'down', 'out', 'bonya']) { put(v, t, '', '', {}); edges(v, t, '', of('legs', 'body')); }
for (const v of ['27', '31', '32', '33', '34', '35', '36']) for (const p in NG) { put(v, 'down', p, '', {}); edges(v, 'down', p, of('legs', 'body').filter(a => ['dlina', 'telo', 'bedro'].includes(a.id))); }      // опущенный хвост ближе всех к ногам

// Хвост «ползунками»: три «Пышности» на краях — со всеми ногами, с каждым другим ползунком хвоста и с каждым ползунком ног и тела. Сравниваем с тем же положением при 100 %.
// Строится он заново (tail.js), старт ползунков — из app.js
require(E + 'tail.js');
const Tail = globalThis.Tail, TJ = rd('tail.json'), app = fs.readFileSync(E + 'app.js', 'utf8'), TP = Object.fromEntries([...app.matchAll(/\['(\w+)', '[^']+', '[%°]', (-?\d+)\]/g)].map(m => [m[1], +m[2]])), live = [];
const [, SEWN, START] = /SEWN = (\[[^\]]+\]), START = .*?(\{L: [^}]+\})/.exec(app).map(x => x[0] === '[' || x[0] === '{' ? eval(`(${x})`) : 0), TRIO = ALL.slice(0, 8).map(b => ['p1', 'p2', 'p3'].map((k, j) => Tail.LIMITS[k][b >> j & 1]));      // у 30–36 хвост пришит и начинает с других значений
if (Object.keys(Tail.LIMITS).some(k => !(k in TP))) throw new Error('ползунки хвоста в app.js и tail.js разные');
const tails = (vid, pose, other, set, tail) => {
  put(vid, 'live', pose, '', set); const {V} = out.pop(), k = vid + ' live', M = files[k], d = Morph.shift(M), sewn = SEWN.includes(vid) && Bonya.cut(M), F_ = sewn ? sewn.F : M.F, at = i => [V[3 * i], V[3 * i + 1] - d.y, V[3 * i + 2] - d.z];
  const body = F_.flatMap(i => V.slice(3 * i, 3 * i + 3)), seam = sewn && {sides: sewn.sides.map(a => a.map(at)), end: at(sewn.end)};
  for (const p of [[100, 100, 100], ...TRIO]) {
    const T = Tail.mesh(TJ, Tail.shape(TJ, {...TP, ...sewn ? START : {}, ...tail, p1: p[0], p2: p[1], p3: p[2]}), seam);
    live.push({k, pose, what: (other + ' пышность ' + p.join('/')).trim(), from: (other + ' пышность 100/100/100').trim(), body: F_.length / 3, P: body.concat([...T].map((x, i) => +(x + [0, d.y, d.z][i % 3]).toFixed(3)))});
  }
};
const STAN = ['33', '34', '35', '36'];                        // тело 33: круп ниже, хвост ближе к ногам
for (const v of VIDY) for (const p of ['', ...Object.keys(NG)]) if (!p || NG[p][v]) tails(v, p, '', {}, {});
for (const v of ['27', ...SEWN]) {
  // «Отвес сверху» +40° и «Назад внизу» −40° не проверяем: хвост идёт к задним ногам, и пышный их задевает уже с +10° и −25° (README) — это видно на странице
  // у 33–36 круп ниже: пышный хвост задевает скакательные суставы с «Толщины на кончике» 90 % и с «Длины ног» −40 (README) — вместо этих краёв проверяем последние хорошие значения, 80 % и −30
  for (const k in TP) if (!/^p\d/.test(k)) for (const x of Tail.LIMITS[k].slice(0, 2)) if (!(k === 'top' && x > 0 || k === 'bot' && x < 0)) { const y = STAN.includes(v) && k === 't' ? Math.min(x, 80) : x; tails(v, '', k + ' ' + y, {}, {[k]: y}); }
  for (const a of of('legs', 'body')) for (const x of [STAN.includes(v) && a.id === 'dlina' ? -30 : a.min, a.max]) tails(v, '', a.name + ' ' + x, {[a.id]: x}, {});
}
// по записи на строку: одной строкой всё сразу уже не помещается (предел Node — 512 МБ)
process.stdout.write(JSON.stringify({F}) + '\n');
for (const o of out) process.stdout.write(JSON.stringify({out: o}) + '\n');
for (const o of live) process.stdout.write(JSON.stringify({live: o}) + '\n');

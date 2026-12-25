// ползунки «Бони» на краях: считает точки, проверяет их polz.py. Формулы — сами файлы страницы (morph.js, bonya.js).
// node tools/eskizy/polz.js → JSON: F — грани сетки «вид хвост», out — положения {k: сетка, pose: ноги, what: ползунки, from: с каким положением сравнивать, V}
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
const edges = (vid, tail, pose, list) => list.forEach(a => [a.min, a.max].forEach(x => { if (x !== a.start && !(a.id === 'guby' && vid === '0')) put(vid, tail, pose, `${a.name} ${x}`, {[a.id]: x}); }));      // каждый ползунок по одному
const corners = (vid, tail, pose, what, list, bits) => bits.forEach(b => {                 // все сразу на краях
  const set = Object.fromEntries(list.map((a, j) => [a.id, b >> j & 1 ? a.max : a.min]));
  put(vid, tail, pose, what + ' ' + list.map((a, j) => b >> j & 1 ? '+' : '−').join(''), set, 'lokot' in set ? 'Локоть ' + set.lokot : '');      // с «Локтем» — сравниваем с ним одним: у 31 он сам доворачивает грань на 41° от вылепленного
});

for (const v of VIDY) { put(v, 'sabre', '', '', {}); edges(v, 'sabre', '', of('legs', 'body', 'tail', ...(/^\d/.test(v) ? ['head'] : []))); }
corners('27', 'sabre', '', 'морда', of('head'), [...Array(32).keys()]);
const TB = [0, 4095, 2730, 1365, 3171, 924];               // углы для двенадцати ползунков ног и тела
const SIX = Morph.axes.filter(a => ['dlina', 'vysota', 'lapy', 'vverh', 'bedro', 'spina'].includes(a.id)), ALL = [...Array(64).keys()];      // пять ползунков ног и «Прогиб спины» действуют рядом — их углы проверяем все
const EL = Morph.axes.filter(a => ['lokot', 'vverh', 'lapy', 'grud', 'telo'].includes(a.id));      // и всё, что действует рядом с локтем
corners('27', 'sabre', '', 'тело и ноги', of('legs', 'body'), TB);
// все ползунки хвоста сразу не проверяем: длинный и сильно загнутый вниз хвост доходит до задних лап — это видно на странице
for (const v of ['27', '28', '29', '30', '31', '32']) for (const p in NG) { put(v, 'sabre', p, '', {}); edges(v, 'sabre', p, of('legs', 'body', 'tail')); corners(v, 'sabre', p, 'тело и ноги', of('legs', 'body'), TB); }
for (const v of ['27', '31', '32']) for (const p of ['', ...Object.keys(NG)]) { put(v, 'sabre', p, '', {}); corners(v, 'sabre', p, 'ноги и спина', SIX, ALL); corners(v, 'sabre', p, 'локоть', EL, ALL.slice(0, 32)); }
for (const v of ['27', '31', '32']) for (const t of ['live', 'down', 'out', 'bonya']) { put(v, t, '', '', {}); edges(v, t, '', of('legs', 'body')); }
for (const v of ['27', '31', '32']) for (const p in NG) { put(v, 'down', p, '', {}); edges(v, 'down', p, of('legs', 'body').filter(a => ['dlina', 'telo', 'bedro'].includes(a.id))); }      // опущенный хвост ближе всех к ногам
process.stdout.write(JSON.stringify({F, out}));

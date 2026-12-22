// Прежние «Уши Бони» — с них сняты хвосты и прежние морды для «Бони»: сетки и morph.js берём из git (коммит 1da9413), форма — как её
// показывала страница, со стартовыми ползунками. Печатает JSON {<хвост>-<морда>: {V, F, tail, raw}}; raw — точки сабли до ползунков. Зовёт bonya.py
const {execFileSync} = require('child_process'), vm = require('vm');
const git = f => execFileSync('git', ['show', '1da9413:eskizy-t8w2k/' + f], {cwd: __dirname, encoding: 'utf8', maxBuffer: 1 << 26});
const Morph = vm.runInNewContext(git('morph.js') + ';Morph'), out = {};
for (const k of ['sabre-brow', 'live-brow', 'down-brow', 'out-brow', 'bonya-brow', 'sabre-orig', 'sabre-lips']) {
  const id = 'ears-asis-' + k, M = JSON.parse(git(`models/${id}.json`)), [a, n] = M.tail || [0, 0];
  out[k] = {V: Array.from(Morph.apply(M.V, id, M)), F: M.F, tail: M.tail, raw: M.V.slice(3 * a, 3 * (a + n))};
}
process.stdout.write(JSON.stringify(out));

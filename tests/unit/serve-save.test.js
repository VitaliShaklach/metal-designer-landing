const test = require('node:test');
const assert = require('node:assert');
const fs = require('fs'), os = require('os'), path = require('path'), net = require('net');
const { spawn, spawnSync } = require('child_process');

const SERVE = path.join(__dirname, '..', 'serve.py');
const free = () => new Promise(r => { const s = net.createServer(); s.listen(0, () => { const p = s.address().port; s.close(() => r(p)); }); });
const NAME = 'Конь на стену';
let root, port, proc, base;
const mk = o => ({ dir: 'horse', base: 'horse_orig', name: NAME, n: 1, data: { lines: [1, 2] }, ...o });
const post = (body, headers = {}, raw) => fetch(base + '/api/save', {
  method: 'POST', headers: { 'Content-Type': 'application/json', ...headers }, body: raw !== undefined ? raw : JSON.stringify(body) });
const mdir = d => path.join(root, 'workshop-m3k8w', 'markup', d);
const files = d => fs.existsSync(mdir(d)) ? fs.readdirSync(mdir(d)).filter(f => !f.endsWith('index.json')).sort() : [];
const readIndex = d => JSON.parse(fs.readFileSync(path.join(mdir(d), 'index.json'), 'utf8'));
const allowedPy = cases => {
  const code = 'import sys,json;sys.path.insert(0,sys.argv[1]);import serve;print(json.dumps([serve.allowed(*a) for a in json.loads(sys.argv[2])]))';
  const r = spawnSync('python', ['-c', code, path.dirname(SERVE), JSON.stringify(cases)], { encoding: 'utf8' });
  assert.strictEqual(r.status, 0, r.stderr);
  return JSON.parse(r.stdout);
};

test.before(async () => {
  root = fs.mkdtempSync(path.join(os.tmpdir(), 'serve-save-'));
  fs.writeFileSync(path.join(root, 'index.html'), '<title>stub</title>');
  port = await free(); base = 'http://localhost:' + port;
  proc = spawn('python', [SERVE], { cwd: root, env: { ...process.env, PORT: String(port) }, stdio: 'ignore' });
  for (let i = 0; i < 300; i++) { try { await fetch(base + '/'); return; } catch (e) { await new Promise(r => setTimeout(r, 100)); } }
  throw new Error('сервер не поднялся');
});
test.after(async () => {
  if (proc) { const done = new Promise(r => proc.once('exit', r)); proc.kill(); await done; }
  fs.rmSync(root, { recursive: true, force: true });
});

test('сохраняет файл и обновляет index.json', async () => {
  const r = await post(mk({ n: 2 }));
  assert.strictEqual(r.status, 200);
  assert.deepStrictEqual(await r.json(), { file: 'markup/horse/' + NAME + '.2.json', n: 2 });
  assert.deepStrictEqual(JSON.parse(fs.readFileSync(path.join(mdir('horse'), NAME + '.2.json'), 'utf8')), { lines: [1, 2] });
  const r1 = await post(mk({ n: 1 }));
  assert.strictEqual(r1.status, 200);
  const idx = readIndex('horse');
  assert.deepStrictEqual(idx.map(i => i.n), [1, 2]);
  assert.strictEqual(idx[0].file, NAME + '.1.json');
  assert.strictEqual(idx[0].base, 'horse_orig');
  assert.strictEqual(idx[0].name, NAME);
  assert.ok(Number.isFinite(idx[0].at));
});

test('отвечает 409 и не перезаписывает при занятом номере', async () => {
  const f = path.join(mdir('horse'), NAME + '.2.json');
  const before = fs.readFileSync(f, 'utf8'), idxBefore = fs.readFileSync(path.join(mdir('horse'), 'index.json'), 'utf8');
  const r = await post(mk({ n: 2, data: { other: true } }));
  assert.strictEqual(r.status, 409);
  assert.deepStrictEqual(await r.json(), { err: 'exists' });
  assert.strictEqual(fs.readFileSync(f, 'utf8'), before);
  assert.strictEqual(fs.readFileSync(path.join(mdir('horse'), 'index.json'), 'utf8'), idxBefore);
});

test('403 на чужой Origin', async () => {
  const before = files('horse');
  for (const o of ['http://evil.example', 'null', 'http://localhost:' + (port + 1), 'https://localhost:' + port, 'http://localhost.evil.com:' + port]) {
    const r = await post(mk({ n: 50 }), { Origin: o });
    assert.strictEqual(r.status, 403, o);
  }
  assert.deepStrictEqual(files('horse'), before);
  const ok = await post(mk({ n: 51 }), { Origin: base });
  assert.strictEqual(ok.status, 200);
});

test('403 на чужой Host', async () => {
  const before = files('horse');
  const send = host => new Promise((res, rej) => {
    const body = JSON.stringify(mk({ n: 60 }));
    const s = net.connect(port, '127.0.0.1', () => s.write('POST /api/save HTTP/1.1\r\nHost: ' + host + '\r\nContent-Type: application/json\r\nConnection: close\r\nContent-Length: ' + Buffer.byteLength(body) + '\r\n\r\n' + body));
    let out = ''; s.on('data', d => out += d); s.on('end', () => res(out)); s.on('error', rej);
  });
  for (const h of ['evil.example', 'evil.example:' + port, 'localhost', 'localhost:' + (port + 1), '127.0.0.1.evil.com:' + port, '[::1]:' + port]) {
    assert.match(await send(h), /^HTTP\/1\.\d 403/, h);
  }
  assert.deepStrictEqual(files('horse'), before);
});

test('allowed(): не loopback, чужой Host и Origin отклоняются, свои принимаются', () => {
  const p = 8123, L = 'localhost:' + p, good = [], bad = [];
  good.push(['127.0.0.1', L, null, p], ['::1', '127.0.0.1:' + p, 'http://127.0.0.1:' + p, p], ['::ffff:127.0.0.1', L, 'http://localhost:' + p, p]);
  for (const c of ['192.168.1.5', '10.0.0.1', '::ffff:192.168.1.5', 'fe80::1', '8.8.8.8', '']) bad.push([c, L, null, p]);
  for (const h of [null, '', 'evil.com', 'localhost', 'localhost:1', '192.168.1.5:' + p]) bad.push(['127.0.0.1', h, null, p]);
  for (const o of ['http://evil.com', 'null', '', 'http://localhost', 'http://localhost:1']) bad.push(['127.0.0.1', L, o, p]);
  assert.deepStrictEqual(allowedPy(good), good.map(() => true));
  assert.deepStrictEqual(allowedPy(bad), bad.map(() => false));
});

test('400 на name с .. / \\ и пустой', async () => {
  const before = files('horse');
  const bad = ['', '..', 'a..b', '../x', 'a/b', 'a\\b', '..\\x', 'x'.repeat(121), 'a:b', 'a*b', 'CON', 'nul.x', null, 5, undefined, 'a\0b'];
  for (const name of bad) {
    const r = await post(mk({ n: 70, name }));
    assert.strictEqual(r.status, 400, JSON.stringify(name));
  }
  assert.deepStrictEqual(files('horse'), before);
  assert.ok(!fs.existsSync(path.join(root, 'workshop-m3k8w', 'markup', 'evil.1.json')));
  assert.strictEqual((await post(mk({ n: 70, name: 'x'.repeat(120) }))).status, 200);
});

test('400 на dir вне horse|shepherd и на плохие n/base/data', async () => {
  const before = files('horse');
  for (const dir of ['', 'dog', '../horse', 'horse/', 'HORSE', null, undefined]) assert.strictEqual((await post(mk({ dir }))).status, 400, String(dir));
  for (const n of [0, -1, 1.5, '3', null, true]) assert.strictEqual((await post(mk({ n }))).status, 400, String(n));
  assert.strictEqual((await post(mk({ base: 7 }))).status, 400);
  assert.deepStrictEqual(files('horse'), before);
  assert.ok(!fs.existsSync(mdir('dog')));
});

test('413 на тело больше 2 МБ', async () => {
  const before = files('horse');
  const r = await post(mk({ n: 80, data: { pad: 'x'.repeat(2 * 1024 * 1024 + 10) } }));
  assert.strictEqual(r.status, 413);
  const r2 = await post(null, {}, '[' + '1,'.repeat(1.2 * 1024 * 1024) + '1]');
  assert.strictEqual(r2.status, 413);
  assert.deepStrictEqual(files('horse'), before);
});

test('400 на не-json и на отсутствие data', async () => {
  const before = files('horse');
  assert.strictEqual((await post(null, {}, 'это не json')).status, 400);
  assert.strictEqual((await post(null, {}, '')).status, 400);
  assert.strictEqual((await post(null, {}, '[1,2]')).status, 400);
  assert.strictEqual((await post(null, { 'Content-Type': 'text/plain' }, JSON.stringify(mk({ n: 90 })))).status, 400);
  const { data, ...noData } = mk({ n: 90 });
  assert.strictEqual((await post(noData)).status, 400);
  for (const d of [null, [1], 'str', 5]) assert.strictEqual((await post(mk({ n: 90, data: d }))).status, 400, JSON.stringify(d));
  assert.deepStrictEqual(files('horse'), before);
});

test('POST на другой путь — 404', async () => {
  const r = await fetch(base + '/index.html', { method: 'POST', body: '{}' });
  assert.strictEqual(r.status, 404);
});

test('GET остаётся статикой (отдаёт index.html)', async () => {
  for (const u of ['http://localhost:' + port + '/', 'http://127.0.0.1:' + port + '/']) {
    const r = await fetch(u);
    assert.strictEqual(r.status, 200);
    assert.match(await r.text(), /stub/);
  }
  assert.strictEqual((await fetch(base + '/workshop-m3k8w/markup/horse/index.json')).status, 200);
});

test('index.json остаётся валидным при двух подряд сохранениях', async () => {
  const rs = await Promise.all([...Array(8)].map((_, i) => post(mk({ dir: 'shepherd', name: 'Овчарка 7 — оригинал', base: 'shepherd7_orig', n: i + 1 }))));
  assert.ok(rs.every(r => r.status === 200));
  const idx = readIndex('shepherd');
  assert.deepStrictEqual(idx.map(i => i.n), [1, 2, 3, 4, 5, 6, 7, 8]);
  assert.strictEqual(files('shepherd').length, 8);
  assert.deepStrictEqual(fs.readdirSync(mdir('shepherd')).filter(f => f.includes('.tmp')), []);
  const racing = await Promise.all([post(mk({ dir: 'shepherd', n: 20 })), post(mk({ dir: 'shepherd', n: 20 }))]);
  assert.deepStrictEqual(racing.map(r => r.status).sort(), [200, 409]);
});

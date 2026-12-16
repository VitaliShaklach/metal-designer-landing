// Прототип: сцена и кнопки. Тело — body/<ноги>-<морда>.json (без хвоста), хвост строит tail.js из tail.json
const $ = i => document.getElementById(i);
const el = (t, p, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; };

const LEGS = [['asis', 'как была'], ['step2', 'шаг, как на фото'], ['step', 'шаг'], ['show', 'выставочная'], ['stand', 'стойка как на фото']];
const MUZ = [['orig', 'как была'], ['deep', 'глубже']];

const stage = $('stage'), r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}), cv = r.domElement;
stage.prepend(cv);
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 10, 20000), oc = new THREE.OrbitControls(cam, cv);
const sun = new THREE.DirectionalLight(0xffffff, .55);
s.add(cam, sun, new THREE.HemisphereLight(0xffffff, 0x555049, .75));
const skin = new THREE.MeshLambertMaterial({color: 0xc9bcab, side: 2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
const ink = new THREE.LineBasicMaterial({color: 0x3a312a});
r.setClearColor(0xdce0dd, 1);

const get = async u => { const q = await fetch(u, {cache: 'no-cache'}); if (!q.ok) throw new Error(u + ': ' + q.status); return q.json(); };
const solid = P => {                                          // треугольники → сетка с рёбрами
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  const q = new THREE.Group(); q.add(new THREE.Mesh(g, skin), new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), ink)); q.geometry = g; return q;
};
const bodies = {};
const load = id => bodies[id] = bodies[id] || get('body/' + id + '.json').then(M => {
  const P = []; M.F.forEach(i => P.push(M.V[3 * i], M.V[3 * i + 1], M.V[3 * i + 2])); return solid(P);
}).catch(e => { delete bodies[id]; throw e; });             // в следующий раз пробуем снова

let base = null, legs = 'asis', muz = 'orig', body = null, tail = null, last = 0, P = Tail.read('').p;
const say = t => { $('err').textContent = t; $('err').hidden = !t; };
const press = () => document.querySelectorAll('[data-k]').forEach(b => b.setAttribute('aria-pressed', (b.dataset.k === 'legs' ? legs : muz) === b.dataset.v));

// нажали несколько раз подряд — на экране остаётся последнее, ответ старой загрузки его не перебивает
const show = async () => {
  const n = ++last, id = legs + '-' + muz;
  press();
  try {
    const q = await load(id);
    if (n !== last) return;
    if (body) s.remove(body);
    s.add(body = q); say(''); document.body.dataset.shown = id; draw();
  } catch (e) { if (n === last) say('Не загрузилось. Нажмите ещё раз.'); }
};
const pick = (k, v) => { if (k === 'legs') legs = v; else muz = v; sync(); show(); };
for (const [k, list, box] of [['legs', LEGS, 'legs'], ['muz', MUZ, 'muz']]) $(box).append(...list.map(([v, name]) => {
  const b = el('button', {type: 'button', textContent: name, onclick: () => pick(k, v)}); b.dataset.k = k; b.dataset.v = v; return b;
}));

// ---------- сцена
let size = '';
const fit = (w, h, p) => { const q = [w, h, p].join(); if (q !== size) { size = q; r.setPixelRatio(p); r.setSize(w, h); } };
const back = () => Math.max(1, 1.45 * stage.clientHeight / stage.clientWidth);      // фигура вытянута вбок: на узкой сцене отходим дальше
let far = 1;
const draw = () => {
  const W = stage.clientWidth, H = stage.clientHeight, b = back();
  if (!W || !H) return;
  if (b !== far) { cam.position.sub(oc.target).multiplyScalar(b / far).add(oc.target); far = b; }
  fit(W, H, devicePixelRatio); cam.aspect = W / H; cam.updateProjectionMatrix();
  sun.position.copy(cam.position).sub(oc.target).normalize().add(new THREE.Vector3(.35, .7, 0));
  r.render(s, cam);
};
const view = n => {
  const [c, d, l] = {side: [[0, 480, -100], [-1, 0, 0], 2900], left: [[0, 480, -100], [1, 0, 0], 2900], tq: [[0, 470, 0], [-1, .22, .85], 2700], front: [[0, 500, 0], [0, .06, 1], 2700], back: [[0, 470, 0], [-.8, .2, -.9], 2700]}[n];
  oc.target.set(...c); cam.position.copy(new THREE.Vector3(...d).normalize().multiplyScalar(l * (far = back())).add(oc.target)); oc.update(); draw();
  document.body.dataset.view = n; document.querySelectorAll('[data-c]').forEach(b => b.setAttribute('aria-pressed', b.dataset.c === n));
};
oc.addEventListener('change', draw); addEventListener('resize', draw);
document.querySelectorAll('[data-c]').forEach(b => b.onclick = () => view(b.dataset.c));

// ---------- ползунки, размеры, адрес
const SL = [['L', 'Длина', '%'], ['top', 'Отвес сверху', '°'], ['bot', 'Назад внизу', '°'], ['up', 'Загиб кончика', '°'], ['r', 'Толщина у корня', '%'], ['t', 'Толщина на кончике', '%'], ['w', 'Ширина', '%']];
const SZ = [['arc', 'Длина по дуге'], ['rootH', 'Толщина у корня'], ['tipH', 'Толщина на кончике'], ['rootW', 'Ширина у корня'], ['tipY', 'Кончик над землёй']];
const note = t => $('note').textContent = t;
SL.forEach(([k, name, u]) => {
  const [a, b] = Tail.LIMITS[k], inp = el('input', {type: 'range', id: 's-' + k, min: a, max: b, step: 1, value: P[k]}), out = el('output', {id: 'o-' + k});
  inp.oninput = () => { P[k] = +inp.value; rebuild(); };
  $('sliders').append(el('div', {className: 'srow'}, el('label', {htmlFor: 's-' + k}, name, out), inp));
});
SZ.forEach(([k, name]) => $('sizes').append(el('dt', {textContent: name}), el('dd', {id: 'z-' + k})));
const sync = () => { history.replaceState(null, '', Tail.write({legs, muz, p: P})); };       // без новых записей в истории
const rebuild = () => {
  SL.forEach(([k, , u]) => { $('s-' + k).value = P[k]; $('o-' + k).textContent = P[k] + ' ' + u; });
  sync(); if (!base) return;
  const sh = Tail.shape(base, P), z = Tail.sizes(sh);
  SZ.forEach(([k]) => { $('z-' + k).textContent = z[k]; });
  $('z-tipY').className = z.tipY < 0 ? 'neg' : '';
  const old = tail; tail = solid(Tail.mesh(base, sh)); s.add(tail);
  if (old) { s.remove(old); old.traverse(o => o.geometry && o.geometry.dispose()); }
  window.__proto = {tail: tail.geometry, base, shape: sh, sizes: z}; draw();
};
const apply = h => { const st = Tail.read(h); legs = st.legs; muz = st.muz; P = st.p; rebuild(); show(); };
$('reset').onclick = () => { P = Tail.read('').p; note(''); rebuild(); };
$('copy').onclick = async () => {
  sync();
  try { await navigator.clipboard.writeText(location.href); note('Скопировано'); }
  catch (e) { note('Скопируйте адрес из строки браузера'); }
};
addEventListener('hashchange', () => apply(location.hash));

// фото: миниатюра → крупно; Esc, крестик и щелчок мимо закрывают, фокус возвращается
const shut = () => { $('big').hidden = true; $('ph').focus(); };
$('ph').onclick = () => { $('big').hidden = false; $('bigx').focus(); };
$('bigx').onclick = shut;
$('big').onclick = e => { if (e.target === $('big')) shut(); };
addEventListener('keydown', e => { if (e.key === 'Escape' && !$('big').hidden) shut(); });

(async () => {
  const st = Tail.read(location.hash); legs = st.legs; muz = st.muz; P = st.p;
  view('side'); press(); rebuild();
  try {
    base = await get('tail.json');
    rebuild();                                                // сам кладёт хвост на сцену; window.__proto — для тестов
  } catch (e) { say('Хвост не загрузился, обновите страницу.'); return; }
  await show();
})();

// Эскизы: сцена и панель. Что выбрано и что из этого готово — pick.js, хвосты и ноги «Бони» — bonya.js, ползунки — morph.js и tail.js
const $ = i => document.getElementById(i), all = q => [...document.querySelectorAll(q)];
const el = (t, p, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; };
const press = (b, on) => b.setAttribute('aria-pressed', !!on);

const stage = $('stage'), dc = $('dc'), r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}), cv = r.domElement;
stage.prepend(cv);
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 10, 20000), oc = new THREE.OrbitControls(cam, cv);
const pc = new THREE.PerspectiveCamera();                   // камера снимка
const sun = new THREE.DirectionalLight(0xffffff, .55);
s.add(cam, pc, sun, new THREE.HemisphereLight(0xffffff, 0x555049, .75));
const skin = new THREE.MeshLambertMaterial({color: 0xc9bcab, side: 2, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 2});
const dark = skin.clone(); dark.color.set(0x2f2621);         // тёмный глаз: грани T в файле сетки
r.localClippingEnabled = true;
const ink = new THREE.LineBasicMaterial({color: 0x3a312a});
const strap = new THREE.MeshLambertMaterial({color: 0x9a5638, side: 2}), steel = new THREE.MeshLambertMaterial({color: 0xaeb4ba, side: 2});      // ошейник: лента и кольцо

let LIST = null, CAMS = null, HV = null, NOGI = null, TB = null;      // состав страницы, камеры снимков, хвосты и ноги «Бони», хвост «ползунками»
let st = null, dog = null;                                  // что на экране: выбор и его сетка
let want = null;                                            // что нажали последним; пока сетка грузится, st прежний
let v = 'free', lines = false, df = false, match = 0;         // v — выбранный режим: free или снимок, на который ложится модель (side, head, b16…); match — доля совпадения с контуром на снимке
const linked = () => (q => q ? q[1] === 'gips' ? 'gips' : 'brown' : '')(/[?&]collar(?:=(\w+))?/.exec(location.search));
let collar = linked();      // ошейник (collar.js) на собаке, что на экране: brown, gips или '' — без него. В ссылке — ?collar (коричневый) или ?collar=gips. Снимает его только «без ошейника»
const worn = () => !!collar, strapName = () => collar === 'gips' ? ' · ошейник гипсовый' : collar ? ' · ошейник коричневый' : '';
const addr = id => history.replaceState(null, '', location.pathname + (worn() ? '?collar' + (collar === 'gips' ? '=gips' : '') : '') + '#' + id);
let dir = 'side', part = 'all', left = null;                 // откуда смотрим и на что: all | head | eye; left — собака слева в «Сравнить»

// ---------- собака
const get = async u => { const q = await fetch(u, {cache: 'no-cache'}); if (!q.ok) throw new Error(u + ': ' + q.status); return q.json(); };
const UPPER = 50;                                           // шея у «Было» и «Оригинала» выше, чем у «Бони», на столько мм: там и ошейник
const own = m => m === 'bonya';                             // «Боня»: в файле только вид, хвост и ноги добавляем здесь. У остальных файл — собака уже с хвостом и в позе; хвост «ползунками» ставим на ту, что с саблей. Ползунки действуют на всех
const files = {};                                           // файл — один раз на все хвосты и ноги; не загрузился — в следующий раз пробуем снова
const file = q => {
  const n = own(q.model) ? 'bonya-' + q.opt.muzzle : Pick.id(LIST, {...q, opt: {...q.opt, tail: q.opt.tail === 'live' ? 'sabre' : q.opt.tail}});
  return files[n] = files[n] || get('models/' + n + '.json').catch(e => { delete files[n]; throw e; });
};
const solid = (P, n = P.length / 3) => {                     // P — точки по граням, с n-й начинаются тёмные грани
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals();
  g.addGroup(0, n, 0); g.addGroup(n, P.length / 3 - n, 1); return g;
};
const geo = (V, F, T = []) => {
  const D = new Set(T), P = [], add = f => { for (let k = 3 * f; k < 3 * f + 3; k++) P.push(V[3 * F[k]], V[3 * F[k] + 1], V[3 * F[k] + 2]); };
  for (let f = 0; f < F.length / 3; f++) if (!D.has(f)) add(f);
  const n = P.length / 3; D.forEach(add); return solid(P, n);
};
const figure = g => { const q = new THREE.Group(); q.lines = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), ink); q.add(new THREE.Mesh(g, [skin, dark]), q.lines); return q; };
// точки выбранной собаки. Хвост уже пришит, дальше ползунки, последними — ноги «Бони»
const shape = M => {
  const {legs, tail, muzzle} = st.opt, V = Morph.apply(M, {sabre: tail === 'sabre', raw: HV.sabre});
  return own(st.model) && NOGI[legs] ? Bonya.legs(V, NOGI[legs], muzzle) : V;
};
// хвост «ползунками» строится отдельно по описанию tail.json (tail.js) и приставлен к телу. Последнее число — с чего ползунок начинает и куда его возвращает сброс (решение Виталия 23.12)
const TAILK = [['L', 'Длина', '%', 97], ['top', 'Отвес сверху', '°', -8], ['bot', 'Назад внизу', '°', 19], ['up', 'Загиб кончика', '°', 0], ['r', 'Толщина у корня', '%', 87], ['wr', 'Ширина у корня', '%', 119], ['t', 'Толщина на кончике', '%', 52], ['w', 'Ширина', '%', 118],
  ['p1', 'Пышность начала', '%', 100], ['p2', 'Пышность середины', '%', 100], ['p3', 'Пышность низа', '%', 100]]
  .map(([id, name, unit, start]) => ({id, name, unit, start, min: Tail.LIMITS[id][0], max: Tail.LIMITS[id][1], step: 1}));
const TP = Object.fromEntries(TAILK.map(a => [a.id, a.start]));
// у вариантов 30–37 хвост свой: пришит к крупу (у остальных приставлен), и ползунки начинают с других значений (START). Что человек сдвинул сам, при смене варианта не трогаем
const SEWN = ['30', '31', '32', '33', '33.2', '34', '35', '36', '37'], START0 = {...TP};
// у 33.2 хвост висит вниз, низ пышный — как у собаки с фото, с которой снят и его стан (#312)
const START = {...Object.fromEntries(SEWN.map(v => [v, {L: 93, top: -1}])), '33.2': {L: 84, top: 2, bot: -38, r: 60, wr: 105, t: 85, w: 88, p2: 115, p3: 170}};
const HAND = new Set();      // что сдвинул человек: по числу не узнать — 100 % «Пышности» у одних вариантов старт, у 33.2 — нет
const starts = v => { for (const a of TAILK) { a.start = (START[v] || {})[a.id] ?? START0[a.id]; if (!HAND.has(a.id)) TP[a.id] = a.start; } };
const drop = q => { if (q) { s.remove(q); q.traverse(o => { if (o.geometry) o.geometry.dispose(); }); } };
// собака на сцене по сетке M вместо прежней: зовём и при новом выборе, и при каждом движении ползунка
const put = M => {
  const live = TB && st.opt.tail === 'live', sewn = live && own(st.model) && SEWN.includes(st.opt.muzzle) && Bonya.cut(M), E = Morph.eye(M, sewn ? sewn.F : M.F), {F, T = []} = E, shaped = shape(E), c = worn() && Collar.mesh(shaped, F, {T, up: own(st.model) ? 0 : UPPER});      // ошейник — часть фигуры: шея под ним вырезана
  drop(dog); dog = figure(c ? solid([...c.body, ...c.dark], c.body.length / 3) : geo(shaped, F, T)); dog.M = M; dog.bare = worn() && !c;
  if (live) {
    const d = Morph.shift(M), at = i => [shaped[3 * i], shaped[3 * i + 1] - d.y, shaped[3 * i + 2] - d.z];
    dog.add(dog.tail = figure(solid(Tail.mesh(TB, Tail.shape(TB, TP), sewn && {sides: sewn.sides.map(a => a.map(at)), end: at(sewn.end), root: sewn.root})))); dog.tail.position.set(0, d.y, d.z);
  }
  if (c) { const P = [...c.band, ...c.metal], q = figure(solid(P, c.band.length / 3)); q.children[0].material = collar === 'gips' ? [skin, skin] : [strap, steel]; dog.add(q); }
  s.add(dog); hint();
};
// строка под собакой: о последнем нажатии и о том, что ошейник не сел
let said = '';
const hint = (t = said) => { said = t; const n = $('note'); n.textContent = [t, dog && dog.bare ? 'При таких ползунках ошейник не садится' : ''].filter(Boolean).join(' '); n.hidden = !n.textContent; };
const caption = () => { $('title').textContent = Pick.title(LIST, st) + strapName(); addr(Pick.id(LIST, st)); };

// что не загрузилось: сетка, снимок или контур вида. Каждую ошибку гасит только свой успех; снимок и контур видны лишь в своём виде
const lost = {mesh: '', photo: {}, mask: {}};
// что показано на деле: снимки у каждой модели свои (views в list.json), на чужом — free, а выбранный режим v ждёт возврата
const views = () => LIST.models.find(m => m.id === (st || aim()).model).views || [];
const mode = () => LIST && views().includes(v) ? v : 'free';
const tell = () => { const t = lost.mesh || lost.photo[mode()] || lost.mask[mode()] || ''; $('err').textContent = t; $('err').hidden = !t; };

// показать выбор: старая собака остаётся, пока не загрузится новая; нажали ещё раз — важна только последняя
const show = async (next, note = '') => {
  const w = want = {st: next}, id = Pick.id(LIST, next);
  let M;
  try { M = await file(next); } catch (e) {
    if (want !== w) return;
    want = null; lost.mesh = 'Не загрузилось: ' + Pick.title(LIST, next) + (st ? '. Нажмите ещё раз.' : '. Выберите модель или обновите страницу.'); tell();
    if (st) addr(Pick.id(LIST, st));
    return;
  }
  if (want !== w) return;
  if (st && part !== 'all') { const d = HEAD(next).sub(HEAD(st)); cam.position.add(d); oc.target.add(d); }      // крупный план — за головой новой модели
  st = next; want = null; if (vid(st).full) num = st.opt.muzzle;
  starts(st.opt.muzzle); Morph.legs(st.opt.legs);
  put(Bonya.sew(M, (HV[M.telo] || M)[st.opt.tail]));         // заплатка под хвост: у «Бони» — по её телу, у «Было» и «Оригинала» — в самом файле, и только под хвост «ползунками»
  lost.mesh = ''; hint(note); caption();
  panel(); draw(); document.body.dataset.shown = id;
  ahead(st);
};
// сетки, до которых один клик, — заранее и по очереди, чтобы ноги, хвост и морда переключались сразу
const ahead = async from => {
  for (const id of Pick.near(LIST, from)) {
    if (want || st !== from) return;
    try { await file(Pick.parse(LIST, id)); } catch (e) { return; }
  }
};

// ---------- панель
const aim = () => want ? want.st : st || Pick.parse(LIST, location.hash);      // что выбрано с учётом ещё не загруженного
const choose = (key, value) => { const c = Pick.choose(LIST, aim(), key, value); show(c.st, c.note); };
// ошейник: собака, ползунки и камера на месте
const wear = id => { collar = id; if (dog) { put(dog.M); hint(''); caption(); draw(); } panel(); };
const vid = q => LIST.options.find(g => g.id === 'muzzle').items.find(i => i.id === q.opt.muzzle);      // вид морды; у номеров «Бони» есть full — «вариант 12»
let num = '37';                                              // последний показанный номер: его возвращает «Морда Бони»
const button = (text, data, onclick) => { const b = el('button', {type: 'button', textContent: text, onclick}); Object.assign(b.dataset, data); return b; };
// подпись ползунка: «+1,5 см», «−3 см», «0» — у тех, что ходят от нуля в обе стороны; у остальных — само значение: «90 %», «−5°»; у «Глаза» — слово
const say = ({unit, min, start, names}, x) => {
  if (names) return names[x];
  const both = !start && min < 0, n = unit === 'см' ? x / 10 : x;
  return both && !n ? '0' : (n < 0 ? '−' : both ? '+' : '') + String(Math.abs(n)).replace('.', ',') + (unit === '°' ? '' : ' ') + unit;
};
// ползунки раздела; val — где лежат их значения. «Сбросить ползунки» возвращает только их. Ползунок с need виден лишь у тех видов, у которых в файле сетки есть это поле («Глаз» — у последних одиннадцати), с when — ещё и не всегда («Пластина в глазу» — только у глаз с пластиной)
const sliders = (id, list, val, reset, moved = () => {}) => {
  const redo = () => { sync(); if (dog) { put(dog.M); draw(); } };
  const base = a => Morph.base(a, dog && dog.M), top = a => Morph.top(a, dog && dog.M), at = a => Math.min(val[a.id] ?? base(a), top(a)), none = a => !!a.need && !(dog && dog.M[a.need] && (!a.when || a.when(dog.M)));      // с чего ползунок начинает: у «Локтя», «Глаза» и сабли — как вылеплено у этого вида, у «Крупа» и «Длины ног» варианта 37 — его числа. null — его не трогали
  const rows = list.map(a => {
    const i = el('input', {type: 'range', min: a.min, max: a.max, step: a.step}), o = el('output');
    i.dataset.k = a.id; i.oninput = () => { val[a.id] = (a.own || a.vary) && +i.value === base(a) ? null : +i.value; moved(a, +i.value); redo(); }; return {a, i, o, l: el('label', {className: 'knob' + (a.names ? ' word' : '')}, el('span', {textContent: a.name}), i, o)};
  });
  const back = button('Сбросить ползунки', {}, () => { reset(); if (back.matches(':focus-visible')) rows[0].i.focus(); redo(); });      // кнопка сейчас станет серой: с клавиатуры — на первый ползунок
  const sync = () => {
    for (const {a, i, o, l} of rows) { i.max = top(a); i.value = at(a); o.textContent = say(a, at(a)); if (a.names) i.setAttribute('aria-valuetext', o.textContent); l.hidden = none(a); }
    back.disabled = list.every(a => none(a) || at(a) === base(a));
  };
  sync();
  return Object.assign(el('div', {id}, ...rows.map(r => r.l), back), {sync});
};
const build = () => {
  const [legs, tail, muzzle] = LIST.options, sect = (title, ...kids) => el('section', {}, el('h2', {textContent: title}), ...kids);
  const morph = (id, p) => sliders(id, Morph.axes.filter(a => a.part === p), Morph.val, () => Morph.reset(p));
  const opts = (g, items, look = 'col') => el('div', {className: 'btns ' + look}, ...items.map(i => button(i.name, {opt: g.id, val: i.id}, () => choose(g.id, i.id))));
  const head = sect(muzzle.name, opts(muzzle, muzzle.items.filter(i => !i.full)), morph('morph', 'head')), body = sect('Тело и уши', morph('bodyk', 'body'));
  head.querySelector('.btns').append(Object.assign(button('Морда Бони', {}, () => choose('muzzle', vid(aim()).full ? aim().opt.muzzle : num)), {id: 'boni'}));
  const osh = sect('Ошейник', el('div', {className: 'btns'}, ...[['', 'без ошейника'], ['brown', 'коричневый'], ['gips', 'гипсовый']].map(([id, name]) => button(name, {collar: id}, () => wear(id))))); osh.id = 'collar';
  $('pick').append(
    sect('Модель', el('div', {className: 'btns'}, ...LIST.models.map(m => button(m.name, {model: m.id}, () => choose('model', m.id))))),
    sect('Варианты Бони', opts(muzzle, muzzle.items.filter(i => i.full), 'nums'), el('p', {id: 'cap', role: 'status'})),
    osh,
    sect(legs.name, opts(legs, legs.items), morph('legsk', 'legs')),
    sect(tail.name, opts(tail, tail.items), sliders('tailk', TAILK, TP, () => { HAND.clear(); TAILK.forEach(a => { TP[a.id] = a.start; }); }, (a, x) => HAND[x === a.start ? 'delete' : 'add'](a.id)), morph('sabrek', 'tail')),
    body, head);
  panel();
};
const soon = (b, off) => { b.disabled = off; const t = b.querySelector('small'); if (off && !t) b.append(el('small', {textContent: 'в разработке'})); if (!off && t) t.remove(); };
// пока не показана ни одна собака — кнопки той модели, что в ссылке, нажатых нет
const panel = () => {
  const now = st || aim(), groups = Pick.groups(LIST, now.model), v = st && vid(st);
  all('[data-model]').forEach(b => { press(b, st && b.dataset.model === st.model); soon(b, !Pick.can(LIST, now, 'model', b.dataset.model)); });
  all('[data-opt]').forEach(b => {
    const {opt: g, val} = b.dataset;
    b.hidden = !groups.some(x => x.id === g && x.items.some(i => i.id === val));
    press(b, !b.hidden && st && st.opt[g] === val); soon(b, !b.hidden && !Pick.can(LIST, now, g, val));
  });
  // кнопки, где выбирать не из чего, не показываем: морда у «Было» и «Оригинала» одна, номеров нет. Раздел без ползунков тогда прячем целиком
  all('#pick section').forEach(x => { const b = [...x.querySelectorAll('[data-opt]')]; if (b.length) (x.querySelector('.knob') ? x.querySelector('.btns') : x).hidden = b.filter(i => !i.hidden).length < 2; });
  const num = !!(v && v.full);
  all('[data-collar]').forEach(b => press(b, st && b.dataset.collar === collar)); $('tailk').hidden = !(st && st.opt.tail === 'live'); $('tailk').sync(); $('legsk').sync(); $('bodyk').sync(); $('morph').sync(); $('sabrek').sync(); $('sabrek').hidden = !(st && st.opt.tail === 'sabre');
  press($('boni'), num); $('cap').textContent = v && v.note || '';
};

// ---------- сцена
let size = '';
const fit = (w, h, p) => { const q = [w, h, p].join(); if (q !== size) { size = q; r.setPixelRatio(p); r.setSize(w, h); } };
const light = d => sun.position.copy(d).normalize().add(new THREE.Vector3(.35, .7, 0));
const draw = () => {
  const m = mode(), f = m === 'free', can = !f && m in CAMS.views, d = can && df;      // «Разница цветом» — только у снимков, с которых снят контур
  document.body.dataset.view = m; if (LIST) { $('overlay').hidden = !views().includes('side'); $('lay').hidden = !views().some(n => n in CAMS.boni); }
  all('button[data-view]').forEach(b => press(b, b.dataset.view === v)); press($('ed'), lines); press($('df'), df); press($('cmp'), left);
  all('[data-c]').forEach(b => press(b, b.dataset.c === dir)); all('[data-part]').forEach(b => press(b, b.dataset.part === part));
  $('turn').hidden = !f; $('under').hidden = f; $('df').hidden = !can; $('mix').hidden = d; $('leg').hidden = !d;
  for (const n in snaps) snaps[n].hidden = n !== m || d;
  if (!d) delete document.body.dataset.diff;
  cv.style.visibility = d ? 'hidden' : ''; oc.enabled = f; tell();
  $('two').hidden = !(left && f); if (left) { $('t1').textContent = left.say; $('t2').textContent = tag(); }
  if (!dog) { dc.hidden = true; return; }
  dc.hidden = document.body.dataset.diff !== m + ':' + Pick.id(LIST, st);                                 // силуэт от прошлого выбора не показываем
  for (const q of [dog, left]) if (q) q.traverse(o => { if (o.isLineSegments) o.visible = lines && f; });
  if (f) free(); else over();
};
// фигура вытянута вбок: на узкой сцене или половине сцены отходим дальше, чтобы влезла в ширину. Сцена сменила форму — отход пересчитываем
let far = 1;
const half = () => stage.clientWidth / (left ? 2 : 1);
const back = () => Math.max(1, {all: 1.45, head: .95, eye: .6}[part] * stage.clientHeight / half());
const free = () => {
  const W0 = half(), H0 = stage.clientHeight, b = back();
  if (b !== far) { cam.position.sub(oc.target).multiplyScalar(b / far).add(oc.target); far = b; }
  Object.assign(cv.style, {transform: '', left: 0, top: 0, opacity: 1}); skin.clippingPlanes = null;
  fit(stage.clientWidth, H0, devicePixelRatio); cam.aspect = W0 / H0; cam.updateProjectionMatrix();
  light(cam.position.clone().sub(oc.target)); r.setClearColor(0xdce0dd, 1);
  if (!left) { r.render(s, cam); return; }
  // камера на обе половины одна; головы у моделей на разной высоте — вблизи сдвигаем левую собаку, чтобы и её голова была посередине
  left.position.set(0, 0, 0); if (part !== 'all') left.position.copy(HEAD(st)).sub(HEAD(left.st));
  r.setScissorTest(true);
  for (const [q, x] of [[left, 0], [dog, W0]]) { left.visible = q === left; dog.visible = q === dog; r.setViewport(x, 0, W0, H0); r.setScissor(x, 0, W0, H0); r.render(s, cam); }
  r.setScissorTest(false); r.setViewport(0, 0, 2 * W0, H0);
};

// ---------- «Сравнить»: показанная собака остаётся слева какая есть, с ползунками и хвостом; справа — такая же, дальше меняется она
const tag = () => {                                          // подпись половины: «Вариант 27 · шаг», «Морда как была», «Было»
  const i = vid(st), legs = LIST.options.find(g => g.id === 'legs').items.find(l => l.id === st.opt.legs);
  return (own(st.model) ? (i.full ? 'Вариант ' : 'Морда ') + i.name : LIST.models.find(m => m.id === st.model).name) + (legs.id === 'asis' ? '' : ' · ' + legs.name) + strapName();
};
$('cmp').onclick = () => {
  if (left) { drop(left); left = null; dog.visible = true; }
  else if (dog) { v = 'free'; left = Object.assign(dog, {say: tag(), st}); dog = null; put(left.M); }      // снимок, который ждал свою модель, больше не ждём: он закрыл бы сравнение
  draw();
};

// ---------- совместить с фото
const snaps = {};                                            // снимки грузим, когда понадобились
const snap = n => {
  if (snaps[n]) return;
  const i = snaps[n] = el('img', {alt: {side: 'Фото овчарки сбоку', head: 'Фото овчарки: морда спереди'}[n] || 'Фото Бони', hidden: true, src: 'photo/' + (n in CAMS.boni ? 'g-' : '') + n + '.jpg'});
  i.onload = () => { lost.photo[n] = ''; if (mode() === n) draw(); };
  i.onerror = () => { i.remove(); delete snaps[n]; lost.photo[n] = 'Фото не загрузилось. Нажмите ещё раз.'; tell(); };      // следующая отрисовка попробует снова
  stage.insertBefore(i, cv);
};
const N = 100, F = 20000;                                    // ближе и дальше этого камера снимка не видит, мм
// камера снимка: поворот, наклон, 1/расстояние, масштаб, сдвиг — подобраны по контуру собаки; у модели одна на все ноги, хвосты и морды
const byOutline = m => {
  const {size: [W, H], o, cut} = CAMS.views[m], [yw, pt, iD, sc, X0, Y0] = CAMS.models[st.model][m];
  const D = 1 / iD, a = yw * Math.PI / 180, b = pt * Math.PI / 180;
  const d = new THREE.Vector3(-Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
  pc.position.set(...o).addScaledVector(d, D); pc.lookAt(...o);
  pc.projectionMatrix.set(2 * sc * D / W, 0, 1 - 2 * X0 / W, 0, 0, 2 * sc * D / H, 2 * Y0 / H - 1, 0, 0, 0, -(F + N) / (F - N), -2 * F * N / (F - N), 0, 0, -1, 0);
  skin.clippingPlanes = cut ? [new THREE.Plane(new THREE.Vector3(0, cut[1], cut[0]), -cut[2])] : null;      // морда спереди — видна только голова
  return {W, H, k: 1, d};
};
// камера снимка Бони — готовая матрица. Снимок небольшой: модель рисуем вдвое крупнее, чтобы края были чёткие
const byMatrix = m => {
  const W = 720, H = 1280, {P, view} = CAMS.boni[m];
  pc.position.set(0, 0, 0); pc.quaternion.identity(); pc.projectionMatrix.set(...Bonya.proj(P, W, H, N, F)); skin.clippingPlanes = null;
  return {W, H, k: 2, d: new THREE.Vector3(...view)};
};
const over = () => {
  const m = mode();
  snap(m);
  const {W, H, k, d} = m in CAMS.boni ? byMatrix(m) : byOutline(m);      // снимок W × H, модель — в k раз подробнее, d — откуда снято
  fit(W * k, H * k, 1); pc.updateMatrixWorld(); pc.projectionMatrixInverse.copy(pc.projectionMatrix).invert();
  dog.visible = true; if (left) left.visible = false;
  light(d); r.setClearColor(0, 0); r.render(s, pc);
  const W0 = stage.clientWidth, H0 = stage.clientHeight, z = Math.min(W0 / W, H0 / H), t = +$('op').value;
  for (const e of [cv, dc, snaps[m]]) Object.assign(e.style, {transform: 'scale(' + (e === cv ? z / k : z) + ')', left: (W0 - W * z) / 2 + 'px', top: (H0 - H * z) / 2 + 'px'});
  // до 60 проявляется модель поверх снимка, дальше уходит снимок: слева только фото, справа только модель
  cv.style.opacity = t / 100; snaps[m].style.opacity = t <= 60 ? 1 : (100 - t) / 40;
  if (df && m in CAMS.views) diff(m, Pick.id(LIST, st));
};

const masks = {};
const mask = async n => {
  if (masks[n]) return masks[n];
  const i = new Image(); i.src = 'photo/' + n + '-mask.png';
  try { await i.decode(); } catch (e) { lost.mask[n] = 'Контур не загрузился. Нажмите ещё раз.'; throw e; }
  lost.mask[n] = '';
  const c = el('canvas', {width: i.width, height: i.height}), x = c.getContext('2d');
  x.drawImage(i, 0, 0); return masks[n] = x.getImageData(0, 0, i.width, i.height).data;
};
// «Разница цветом»: силуэт модели против контура собаки. low — ниже этой строки не сверяем, там сам снимок
const diff = async (n, id) => {
  const now = () => mode() === n && Pick.id(LIST, st) === id && df;      // пока грузили, выбор мог смениться
  let M;
  try { M = await mask(n); await snaps[n].decode(); } catch (e) { if (now()) { df = false; draw(); } return; }
  if (!now()) return;
  const {size: [W, H], low = H} = CAMS.views[n]; dc.width = W; dc.height = H;
  const g = dc.getContext('2d'); g.drawImage(cv, 0, 0);
  const I = g.getImageData(0, 0, W, low), q = I.data; let both = 0, any = 0;
  for (let i = 0; i < q.length; i += 4) {
    const p = M[i] > 128, o = q[i + 3] > 128, c = p && o ? [186, 190, 196] : p ? [40, 120, 214] : o ? [225, 60, 60] : [255, 255, 255];
    both += p && o; any += p || o; q[i] = c[0]; q[i + 1] = c[1]; q[i + 2] = c[2]; q[i + 3] = 255;
  }
  g.putImageData(I, 0, 0); if (low < H) g.drawImage(snaps[n], 0, low, W, H - low, 0, low, W, H - low);
  match = both / any; document.body.dataset.diff = n + ':' + id; dc.hidden = false; tell();
};

// ---------- ракурсы: направление, для собаки целиком — середина и расстояние; последнее — направление вблизи, если оно другое
const DIRS = {
  side: [[-1, 0, 0], [0, 480, -100], 2900], left: [[1, 0, 0], [0, 480, -100], 2900], tq: [[-1, .22, .85], [0, 470, 0], 2700], front: [[0, .06, 1], [0, 500, 0], 2700],
  back: [[-.8, .2, -.9], [0, 470, 0], 2700], top: [[-.01, 1, 0], [0, 480, -100], 2900, [-.3, .75, .8]]};
const HEAD = q => new THREE.Vector3(...(own(q.model) ? [0, 838 + (vid(q).up || 0), 555] : [0, 887, 545]));      // середина головы: у «Бони» она ниже; up — на сколько мм голова этого варианта выше остальных
const view = (d, p) => {
  dir = d; part = p;
  const [way, mid, dist, near = way] = DIRS[d], n = new THREE.Vector3(...(p === 'all' ? way : near)).normalize(), c = p === 'all' ? new THREE.Vector3(...mid) : HEAD(st || aim());
  if (p === 'eye') c.add(new THREE.Vector3(n.x > 0 ? 34 : -34, -17, 15));      // глаз — с той стороны, откуда смотрим
  oc.target.copy(c); cam.position.copy(n).multiplyScalar({all: dist, head: 760, eye: 250}[p] * (far = back())).add(c); oc.update(); draw();
};
oc.addEventListener('change', draw); addEventListener('resize', draw);
$('ed').onclick = () => { lines = !lines; draw(); }; $('df').onclick = () => { lost.mask[v] = ''; df = !df; draw(); }; $('op').oninput = draw;
const overlay = n => { v = n; draw(); };
all('button[data-view]').forEach(b => b.onclick = () => overlay(b.dataset.view));
$('off').onclick = () => { overlay('free'); document.querySelector('[data-part]').focus({preventScroll: true}); };      // кнопка спряталась вместе со снимком — фокус на первую над собакой
all('[data-c]').forEach(b => b.onclick = () => view(b.dataset.c, part)); all('[data-part]').forEach(b => b.onclick = () => view(dir, b.dataset.part));

// ---------- все фото: миниатюры и просмотр крупно
const big = $('big'), shot = $('shot');
// два альбома: прежние семь снимков и фото Бони; крупно листается только открытый альбом
const ALBUMS = () => ({photos: {box: 'photos', list: LIST.photos, say: 'Фото овчарки'}, bonya: {box: 'bonya', list: LIST.bonya, say: 'Фото Бони'}});
let album = null, at = 0;                                    // какой альбом и какой снимок в нём открыты
const name = (a, k) => `${a.say}, ${k + 1} из ${a.list.length}`;
const turn = k => {
  const n = album.list.length; at = (k + n) % n;
  shot.src = 'photo/g-' + album.list[at].id + '.jpg'; shot.alt = name(album, at);
  shot.hidden = false; $('lost').hidden = true; $('count').textContent = at + 1 + ' из ' + n;
  // кнопку прячем, а место держим, чтобы стрелки не прыгали; фокус с неё — на стрелку, иначе клавиши замолчат
  const can = views().includes(album.list[at].view);
  if (!can && document.activeElement === $('match')) $('next').focus();
  $('match').style.visibility = can ? '' : 'hidden';
};
shot.onerror = () => { shot.hidden = true; $('lost').hidden = false; };
const gallery = () => {
  const A = ALBUMS(), mini = (a, f, onclick) => el('button', {type: 'button', onclick}, el('img', {src: 'photo/s-' + f.id + '.jpg', width: 160, height: 160, alt: name(a, a.list.indexOf(f))}));
  for (const key in A) {
    const a = A[key]; $(a.box).append(...a.list.map((f, k) => { const b = mini(a, f, () => { album = a; turn(k); big.showModal(); }); b.dataset.photo = f.id; return b; }));
  }
  // «Наложить на фото»: нажал — модель поверх снимка, нажал ещё раз — убрал; снимок не загрузился — пробуем снова
  $('lay').append(el('div', {}, ...A.bonya.list.filter(f => f.view).map(f => { const b = mini(A.bonya, f, () => overlay(v === f.view && !lost.photo[f.view] ? 'free' : f.view)); b.dataset.view = f.view; return b; })));
};
$('prev').onclick = () => turn(at - 1); $('next').onclick = () => turn(at + 1); $('close').onclick = () => big.close();
$('match').onclick = () => { const n = album.list[at].view; big.close(n); overlay(n); };
big.onkeydown = e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); turn(at + d); } };
big.onclick = e => { if (e.target === big || e.target === shot.parentNode) big.close(); };      // мимо снимка
// закрыли: обычно — на миниатюру открытого снимка (по его id, а не по номеру: альбомов два), после «Совместить» — на кнопку вида, под ней ползунок
big.onclose = () => { (document.querySelector(`button[data-view="${big.returnValue}"]`) || $(album.box).querySelector(`[data-photo="${album.list[at].id}"]`)).focus(); big.returnValue = ''; };

// адрес поменяли не кнопками страницы: ссылкой, «назад» или «вперёд». Если отличается и ?collar, браузер присылает только popstate, на обычную ссылку — оба события: второе уже ничего не меняет
const follow = () => {
  const c = linked();
  if (!LIST) { collar = c; return; }
  const next = Pick.parse(LIST, location.hash), same = (want || st) && Pick.id(LIST, next) === Pick.id(LIST, aim());      // до wear: она пишет в адрес собаку, что на экране
  if (c !== collar) wear(c);
  if (!same) show(next); else if (!want) addr(Pick.id(LIST, st));      // та же собака — только полный адрес
};
addEventListener('popstate', follow); addEventListener('hashchange', follow);
(async () => {
  [LIST, CAMS, HV, NOGI, TB] = await Promise.all([...['list', 'cams', 'hvosty', 'nogi'].map(f => get(f + '.json')), get('tail.json').catch(() => null)]);      // без tail.json пропадает только хвост «ползунками»
  build(); gallery(); view(dir, part);
  await show(Pick.parse(LIST, location.hash));
})().catch(() => { lost.mesh = 'Страница не загрузилась, обновите её.'; tell(); });

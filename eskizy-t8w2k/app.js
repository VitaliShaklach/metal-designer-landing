// Эскизы: сцена и панель. Что выбрано и что из этого готово — pick.js
const $ = i => document.getElementById(i), all = q => [...document.querySelectorAll(q)];
const el = (t, p, ...kids) => { const e = Object.assign(document.createElement(t), p); e.append(...kids); return e; };
const press = (b, on) => b.setAttribute('aria-pressed', !!on);

const stage = $('stage'), dc = $('dc'), r = new THREE.WebGLRenderer({antialias: true, alpha: true, preserveDrawingBuffer: true}), cv = r.domElement;
stage.prepend(cv);
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 10, 20000), oc = new THREE.OrbitControls(cam, cv);
const pc = new THREE.PerspectiveCamera();                   // камера снимка
const sun = new THREE.DirectionalLight(0xffffff, .55);
s.add(cam, pc, sun, new THREE.HemisphereLight(0xffffff, 0x555049, .75));
const skin = new THREE.MeshLambertMaterial({color: 0xc9bcab, side: 2, polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1});
r.localClippingEnabled = true;
const ink = new THREE.LineBasicMaterial({color: 0x3a312a});

let LIST = null, CAMS = null;
let st = null, dog = null;                                  // что на экране: выбор и его сетка
let want = null;                                            // что нажали последним; пока сетка грузится, st прежний
let v = 'free', lines = false, df = false, match = 0;         // v — выбранный режим: free | side | head; match — доля совпадения с контуром на снимке

// ---------- сетки
const get = async u => { const q = await fetch(u, {cache: 'no-cache'}); if (!q.ok) throw new Error(u + ': ' + q.status); return q.json(); };
const meshes = {};
const geo = (V, F) => {
  const P = []; F.forEach(i => P.push(V[3 * i], V[3 * i + 1], V[3 * i + 2]));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.computeVertexNormals(); return g;
};
const load = id => meshes[id] = meshes[id] || get('models/' + id + '.json').then(M => {
  const g = geo(M.V, M.F);
  const q = new THREE.Group(); q.lines = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), ink); q.add(new THREE.Mesh(g, skin), q.lines);
  q.M = M; q.mid = id; q.bent = ''; return q;
}).catch(e => { delete meshes[id]; throw e; });             // в следующий раз пробуем снова
const bend = () => {                                        // «Уши Бони»: ползунки формы (morph.js) — сетка от исходных точек файла
  if (!dog) return;
  const key = Morph.on(dog.mid) ? Morph.head(dog.mid) + JSON.stringify(Morph.val) : '';
  if (dog.bent === key) return;
  const g = geo(key ? Morph.apply(dog.M.V, dog.mid, dog.M) : dog.M.V, dog.M.F), m = dog.children[0];
  m.geometry.dispose(); m.geometry = g; dog.lines.geometry.dispose(); dog.lines.geometry = new THREE.EdgesGeometry(g, 1); dog.bent = key;
};
// хвост «ползунками» (live): строится отдельно по описанию tail.json (tail.js), к телу приставлен
let TB = null;
const TP = {L: 114, top: -8, bot: 19, up: 0, r: 87, t: 65, w: 118};      // с чего начинают ползунки (решение Виталия 21.12)
const TSL = [['L', 'Длина', '%'], ['top', 'Отвес сверху', '°'], ['bot', 'Назад внизу', '°'], ['up', 'Загиб кончика', '°'], ['r', 'Толщина у корня', '%'], ['t', 'Толщина на кончике', '%'], ['w', 'Ширина', '%']];
const tailOn = () => {
  if (!dog) return;
  if (dog.tail) { dog.remove(dog.tail); dog.tail.children.forEach(o => o.geometry.dispose()); dog.tail = null; }
  if (!TB || !/-live-/.test(dog.mid)) return;
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(Tail.mesh(TB, Tail.shape(TB, TP)), 3)); g.computeVertexNormals();
  const t = new THREE.Group(); t.lines = new THREE.LineSegments(new THREE.EdgesGeometry(g, 1), ink); t.add(new THREE.Mesh(g, skin), t.lines);
  t.position.y = Morph.on(dog.mid) ? Morph.val.tall : 0;      // «Лапы выше» поднимает и хвост
  dog.add(dog.tail = t);
};
const tri = () => dog.children[0].geometry.attributes.position.count / 3;

// что не загрузилось: сетка, снимок или контур вида. Каждую ошибку гасит только свой успех; снимок и контур видны лишь в своём виде
const lost = {mesh: '', photo: {}, mask: {}};
// что показано на деле: у модели без наложения («Боня» — снимки чужой собаки) всегда free, выбранный режим v ждёт возврата
const lap = () => LIST.models.find(m => m.id === (st || aim()).model).overlay !== false;
const mode = () => LIST && lap() ? v : 'free';
const tell = () => { const t = lost.mesh || lost.photo[mode()] || lost.mask[mode()] || ''; $('err').textContent = t; $('err').hidden = !t; };

// показать выбор: старая собака остаётся, пока не загрузится новая; нажали ещё раз — важна только последняя
const show = async (next, note = '') => {
  const w = want = {st: next}, id = Pick.id(LIST, next);
  let q;
  try { q = await load(id); } catch (e) {
    if (want !== w) return;
    want = null; lost.mesh = 'Не загрузилось: ' + Pick.title(LIST, next) + (st ? '. Нажмите ещё раз.' : '. Выберите модель или обновите страницу.'); tell();
    if (st) history.replaceState(null, '', '#' + Pick.id(LIST, st));
    return;
  }
  if (want !== w) return;
  if (dog) s.remove(dog);
  s.add(dog = q); bend(); tailOn(); st = next; want = null;
  lost.mesh = ''; $('note').textContent = note; $('note').hidden = !note; $('title').textContent = Pick.title(LIST, st);
  history.replaceState(null, '', '#' + id);
  panel(); draw(); document.body.dataset.shown = id;
  ahead(st);
};
// сетки, до которых один клик, — заранее и по очереди, чтобы ноги, хвост и морда переключались сразу
const ahead = async from => {
  for (const id of Pick.near(LIST, from)) {
    if (want || st !== from) return;
    try { await load(id); } catch (e) { return; }
  }
};

// ---------- панель
const aim = () => want ? want.st : st || Pick.parse(LIST, location.hash);      // что выбрано с учётом ещё не загруженного
const choose = (key, value) => { const c = Pick.choose(LIST, aim(), key, value); show(c.st, c.note); };
const models = old => el('div', {className: 'btns col'}, ...LIST.models.filter(m => !!m.old === old).map(m => {
  const b = el('button', {type: 'button', textContent: m.name, onclick: () => choose('model', m.id)}); b.dataset.model = m.id; return b;
}));
const build = () => {
  $('pick').append(el('section', {}, el('h2', {textContent: 'Модель'}), models(false)));
  for (const g of LIST.options) {
    const box = el('section', {}, el('h2', {textContent: g.name}), el('div', {className: 'btns col'}, ...g.items.map(i => {
      const b = el('button', {type: 'button', textContent: i.name, onclick: () => choose(g.id, i.id)}); b.dataset.opt = g.id; b.dataset.val = i.id; return b;
    })));
    if (g.id === 'muzzle') {                                // ползунки морды; ползунки тела — своим разделом «Тело и уши»
      const m = el('div', {id: 'morph'}), mb = el('div', {id: 'morphb'});
      for (const a of Morph.axes) {
        const k = el('input', {type: 'range', min: a.min || 0, max: a.max, step: a.step || (a.max > 20 ? 5 : 1), value: Morph.val[a.id]}), o = el('output', {textContent: Morph.val[a.id] + a.unit});
        k.oninput = () => { Morph.val[a.id] = +k.value; o.textContent = k.value + a.unit; bend(); if (a.id === 'tall') tailOn(); draw(); };
        (a.body ? mb : m).append(el('label', {className: 'knob'}, el('span', {textContent: a.name}), k, o));
      }
      box.append(m);
      $('pick').append(el('section', {id: 'body'}, el('h2', {textContent: 'Тело и уши'}), mb));
    }
    if (g.id === 'tail') {                                  // ползунки хвоста «ползунками»
      const m = el('div', {id: 'tailk'});
      for (const [k, name, u] of TSL) {
        const [lo, hi] = Tail.LIMITS[k], i = el('input', {type: 'range', min: lo, max: hi, step: 1, value: TP[k]}), o = el('output', {textContent: TP[k] + ' ' + u});
        i.oninput = () => { TP[k] = +i.value; o.textContent = i.value + ' ' + u; tailOn(); draw(); };
        m.append(el('label', {className: 'knob'}, el('span', {textContent: name}), i, o));
      }
      box.append(m);
      const sb = el('div', {id: 'sabrek'});                // ползунки хвоста «саблей» (morph.js)
      for (const a of Morph.tailAxes) {
        const k = el('input', {type: 'range', min: a.min, max: a.max, step: a.step, value: Morph.val[a.id]}), o = el('output', {textContent: Morph.val[a.id] + a.unit});
        k.oninput = () => { Morph.val[a.id] = +k.value; o.textContent = k.value + a.unit; bend(); draw(); };
        sb.append(el('label', {className: 'knob'}, el('span', {textContent: a.name}), k, o));
      }
      box.append(sb);
    }
    box.dataset.group = g.id; $('pick').append(box);
  }
  const old = models(true);
  $('pick').append(el('details', {id: 'old'}, el('summary', {textContent: `Прежние варианты (${old.childElementCount})`}), old));
  panel();
};
const soon = (b, off) => { b.disabled = off; const t = b.querySelector('small'); if (off && !t) b.append(el('small', {textContent: 'в разработке'})); if (!off && t) t.remove(); };
// пока не показана ни одна собака — кнопки той модели, что в ссылке, нажатых нет
let was = '';                                               // модель при прошлой отрисовке панели
const panel = () => {
  const now = st || aim(), groups = Pick.groups(LIST, now.model);
  all('[data-model]').forEach(b => { press(b, st && b.dataset.model === st.model); soon(b, !Pick.can(LIST, now, 'model', b.dataset.model)); });
  all('[data-group]').forEach(box => box.hidden = !groups.some(g => g.id === box.dataset.group));
  all('[data-opt]').forEach(b => {
    const {opt: g, val} = b.dataset;
    b.hidden = !groups.some(x => x.id === g && x.items.some(i => i.id === val));
    press(b, !b.hidden && st && st.opt[g] === val); soon(b, !b.hidden && !Pick.can(LIST, now, g, val));
  });
  if ($('tailk')) $('tailk').hidden = !(st && st.opt.tail === 'live');
  if ($('sabrek')) $('sabrek').hidden = !(st && st.opt.tail === 'sabre' && Morph.on(Pick.id(LIST, st)));
  if ($('morph')) $('morph').hidden = !(st && Morph.head(Pick.id(LIST, st)));
  if ($('body')) $('body').hidden = !(st && Morph.on(Pick.id(LIST, st)));
  if (now.model !== was && LIST.models.find(m => m.id === now.model).old) $('old').open = true;      // раскрываем, когда пришли на прежнюю модель; закрывает только рука
  was = now.model;
};

// ---------- сцена
let size = '';
const fit = (w, h, p) => { const q = [w, h, p].join(); if (q !== size) { size = q; r.setPixelRatio(p); r.setSize(w, h); } };
const light = d => sun.position.copy(d).normalize().add(new THREE.Vector3(.35, .7, 0));
const draw = () => {
  const m = mode(), f = m === 'free';
  document.body.dataset.view = m; $('overlay').hidden = !!LIST && !lap();
  all('button[data-view]').forEach(b => press(b, b.dataset.view === v)); press($('ed'), lines); press($('df'), df);
  $('turn').hidden = !f; $('df').hidden = v === 'free'; $('mix').hidden = v === 'free' || df; $('leg').hidden = v === 'free' || !df;
  for (const n in snaps) snaps[n].hidden = n !== m || df;
  if (f || !df) delete document.body.dataset.diff;
  cv.style.visibility = !f && df ? 'hidden' : ''; oc.enabled = f; tell();
  if (!dog) { dc.hidden = true; return; }
  dc.hidden = document.body.dataset.diff !== m + ':' + Pick.id(LIST, st);                                 // силуэт от прошлого выбора не показываем
  dog.lines.visible = lines && f; if (dog.tail) dog.tail.lines.visible = lines && f;
  if (f) free(); else over();
};
// фигура вытянута вбок: на узкой сцене отходим дальше, чтобы влезла в ширину. Сцена сменила форму — отход пересчитываем
// голова не вытянута, ей хватает одного расстояния на любой сцене
let far = 1, zoomed = false;                                 // zoomed — вид «Голова»
const back = () => zoomed ? 1 : Math.max(1, 1.45 * stage.clientHeight / stage.clientWidth);
const free = () => {
  const W0 = stage.clientWidth, H0 = stage.clientHeight, b = back();
  if (b !== far) { cam.position.sub(oc.target).multiplyScalar(b / far).add(oc.target); far = b; }
  Object.assign(cv.style, {transform: '', left: 0, top: 0, opacity: 1}); skin.clippingPlanes = null;
  fit(W0, H0, devicePixelRatio); cam.aspect = W0 / H0; cam.updateProjectionMatrix();
  light(cam.position.clone().sub(oc.target)); r.setClearColor(0xdce0dd, 1); r.render(s, cam);
};

// ---------- совместить с фото
const snaps = {};                                            // снимки грузим, когда понадобились
const snap = n => {
  if (snaps[n]) return;
  const i = snaps[n] = el('img', {alt: n === 'head' ? 'Фото овчарки: морда спереди' : 'Фото овчарки сбоку', hidden: true, src: 'photo/' + n + '.jpg'});
  i.onload = () => { lost.photo[n] = ''; if (mode() === n) draw(); };
  i.onerror = () => { i.remove(); delete snaps[n]; lost.photo[n] = 'Фото не загрузилось. Нажмите ещё раз.'; tell(); };      // следующая отрисовка попробует снова
  stage.insertBefore(i, cv);
};
const over = () => {
  const m = mode();
  snap(m);
  // камера снимка: поворот, наклон, 1/расстояние, масштаб, сдвиг — подобраны по контуру собаки; у модели одна на все ноги, хвосты и морды
  const {size: [W, H], o, cut} = CAMS.views[m], [yw, pt, iD, sc, X0, Y0] = CAMS.models[st.model][m];
  const D = 1 / iD, a = yw * Math.PI / 180, b = pt * Math.PI / 180, n = 100, F = 20000;
  const d = new THREE.Vector3(-Math.cos(a) * Math.cos(b), Math.sin(b), Math.sin(a) * Math.cos(b));
  fit(W, H, 1); pc.position.set(...o).addScaledVector(d, D); pc.lookAt(...o); pc.updateMatrixWorld();
  pc.projectionMatrix.set(2 * sc * D / W, 0, 1 - 2 * X0 / W, 0, 0, 2 * sc * D / H, 2 * Y0 / H - 1, 0, 0, 0, -(F + n) / (F - n), -2 * F * n / (F - n), 0, 0, -1, 0);
  pc.projectionMatrixInverse.copy(pc.projectionMatrix).invert();
  skin.clippingPlanes = cut ? [new THREE.Plane(new THREE.Vector3(0, cut[1], cut[0]), -cut[2])] : null;      // морда спереди — видна только голова
  light(d); r.setClearColor(0, 0); r.render(s, pc);
  const W0 = stage.clientWidth, H0 = stage.clientHeight, z = Math.min(W0 / W, H0 / H), t = +$('op').value;
  for (const e of [cv, dc, snaps[m]]) Object.assign(e.style, {transform: 'scale(' + z + ')', left: (W0 - W * z) / 2 + 'px', top: (H0 - H * z) / 2 + 'px'});
  // до 60 проявляется модель поверх снимка, дальше уходит снимок: слева только фото, справа только модель
  cv.style.opacity = t / 100; snaps[m].style.opacity = t <= 60 ? 1 : (100 - t) / 40;
  if (df) diff(m, Pick.id(LIST, st));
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

const view = n => {
  const [c, d, l] = {side: [[0, 480, -100], [-1, 0, 0], 2900], left: [[0, 480, -100], [1, 0, 0], 2900], tq: [[0, 470, 0], [-1, .22, .85], 2700], front: [[0, 500, 0], [0, .06, 1], 2700], back: [[0, 470, 0], [-.8, .2, -.9], 2700], head: [[0, 887, 545], [-.45, .1, 1], 720]}[n];
  zoomed = n === 'head';
  oc.target.set(...c); cam.position.copy(new THREE.Vector3(...d).normalize().multiplyScalar(l * (far = back())).add(oc.target)); oc.update(); draw();
};
oc.addEventListener('change', draw); addEventListener('resize', draw);
$('ed').onclick = () => { lines = !lines; draw(); }; $('df').onclick = () => { lost.mask[v] = ''; df = !df; draw(); }; $('op').oninput = draw;
const overlay = n => { v = n; draw(); };
all('button[data-view]').forEach(b => b.onclick = () => overlay(b.dataset.view));
all('[data-c]').forEach(b => b.onclick = () => view(b.dataset.c));

// ---------- все фото: миниатюры и просмотр крупно
const big = $('big'), shot = $('shot');
// два альбома: прежние семь снимков и фото Бони; крупно листается только открытый альбом
const ALBUMS = () => ({photos: {box: 'photos', list: LIST.photos, say: 'Фото овчарки', match: true}, bonya: {box: 'bonya', list: LIST.bonya, say: 'Фото Бони'}});
let album = null, at = 0;                                    // какой альбом и какой снимок в нём открыты
const name = (a, k) => `${a.say}, ${k + 1} из ${a.list.length}`;
const turn = k => {
  const n = album.list.length; at = (k + n) % n;
  shot.src = 'photo/g-' + album.list[at].id + '.jpg'; shot.alt = name(album, at);
  shot.hidden = false; $('lost').hidden = true; $('count').textContent = at + 1 + ' из ' + n;
  // кнопку прячем, а место держим, чтобы стрелки не прыгали; фокус с неё — на стрелку, иначе клавиши замолчат
  const can = album.match && album.list[at].view && lap();
  if (!can && document.activeElement === $('match')) $('next').focus();
  $('match').style.visibility = can ? '' : 'hidden';
};
shot.onerror = () => { shot.hidden = true; $('lost').hidden = false; };
const gallery = () => { const A = ALBUMS(); for (const key in A) {
  const a = A[key]; $(a.box).append(...a.list.map((f, k) => {
    const b = el('button', {type: 'button', onclick: () => { album = a; turn(k); big.showModal(); }}, el('img', {src: 'photo/s-' + f.id + '.jpg', width: 160, height: 160, alt: name(a, k)}));
    b.dataset.photo = f.id; return b;
  }));
} };
$('prev').onclick = () => turn(at - 1); $('next').onclick = () => turn(at + 1); $('close').onclick = () => big.close();
$('match').onclick = () => { const n = album.list[at].view; big.close(n); overlay(n); };
big.onkeydown = e => { const d = {ArrowLeft: -1, ArrowRight: 1}[e.key]; if (d) { e.preventDefault(); turn(at + d); } };
big.onclick = e => { if (e.target === big || e.target === shot.parentNode) big.close(); };      // мимо снимка
// закрыли: обычно — на миниатюру открытого снимка (по его id, а не по номеру: альбомов два), после «Совместить» — на кнопку вида, под ней ползунок
big.onclose = () => { (document.querySelector(`button[data-view="${big.returnValue}"]`) || $(album.box).querySelector(`[data-photo="${album.list[at].id}"]`)).focus(); big.returnValue = ''; };

addEventListener('hashchange', () => { if (LIST && !((want || st) && location.hash === '#' + Pick.id(LIST, aim()))) show(Pick.parse(LIST, location.hash)); });
(async () => {
  [LIST, CAMS, TB] = await Promise.all([get('list.json'), get('cams.json'), get('tail.json').catch(() => null)]); build(); gallery(); view('side');      // без tail.json пропадает только хвост «ползунками»
  const s0 = Pick.parse(LIST, location.hash);                // «Уши Бони» всегда открываются с хвостом «саблей»,
  if (/^ears-/.test(Pick.id(LIST, s0)) && s0.opt.tail !== 'sabre') s0.opt.tail = 'sabre';   // даже по старой ссылке с другим хвостом
  await show(s0);
})().catch(() => { lost.mesh = 'Страница не загрузилась, обновите её.'; tell(); });

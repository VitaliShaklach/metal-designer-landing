// Выбор на странице: что нажато ↔ какая сетка. Состояние st = {model, opt: {группа: значение}, keep: {группа: значение}}, функции его не меняют.
// keep — выбранное, чего у этой модели нет (номер варианта Бони, хвост «ползунками»): вернётся вместе с моделью, у которой оно есть.
// Названия групп здесь не зашиты: новая группа, модель или вариант — только строки в list.json. for — для каких моделей группа или вариант;
// у варианта full — его слова в подписи целиком, quiet — о замене при смене модели молчим, as — какой вариант вместо него у остальных моделей
// (и в старых ссылках); у модели first — что показать, если прежний выбор не подходит, why — строка, когда такого сочетания внутри модели нет.
const Pick = (() => {
  const model = (list, m) => list.models.find(x => x.id === m);
  const fits = (x, m) => !x.for || x.for.includes(m);
  const groups = (list, m) => list.options.filter(g => fits(g, m)).map(g => ({...g, items: g.items.filter(i => fits(i, m))}));
  const item = (g, v) => g.items.find(i => i.id === v);
  const like = (list, g, v, m) => { const all = list.options.find(o => o.id === g.id), i = item(all, v); return i && i.as && !fits(i, m) ? item(all, i.as) : i; };      // вариант v, каким он будет у модели m
  const id = (list, st) => [st.model, ...groups(list, st.model).map(g => st.opt[g.id])].join('-');

  const split = (list, id) => {
    const [m, ...v] = id.split('-');
    return {model: m, opt: Object.fromEntries(groups(list, m).map((g, k) => [g.id, v[k]])), keep: {}};
  };
  const parse = (list, hash) => {
    let h = '';
    try { h = decodeURIComponent(hash.replace(/^#/, '')); } catch (e) { /* битая ссылка — открываем начальную модель */ }
    h = (list.alias || {})[h] || h;
    const [m, ...v] = h.split('-'), G = groups(list, m);
    h = [m, ...v.map((x, k) => (G[k] && like(list, G[k], x, m) || {id: x}).id)].join('-');
    return split(list, list.ready.includes(h) ? h : list.start);
  };

  const ready = (list, m) => list.ready.map(i => split(list, i)).filter(s => s.model === m);
  const can = (list, st, key, value) => key === 'model' ? ready(list, value).length > 0 : ready(list, st.model).some(s => s.opt[key] === value);

  const and = a => a.length > 1 ? a.slice(0, -1).join(', ') + ' и ' + a[a.length - 1] : a.join('');      // «А», «Б» и «В»

  // нажали value в группе key. Такого сочетания нет → ближайшее готовое: нажатое остаётся, остальное сохраняем, сколько можем, по порядку групп
  const choose = (list, st, key, value) => {
    if (!can(list, st, key, value)) return {st, note: ''};
    const m = key === 'model' ? value : st.model, want = {...st.opt, ...st.keep}, keep = {...want}, opt = {}, note = [];
    if (key !== 'model') want[key] = value;
    let left = ready(list, m);
    if (key !== 'model') left = left.filter(s => s.opt[key] === value);
    for (const g of groups(list, m)) {
      const has = v => left.some(s => s.opt[g.id] === v), w = like(list, g, want[g.id], m);
      const own = (model(list, m).first || {})[g.id], v = opt[g.id] = w && has(w.id) ? w.id : has(own) ? own : g.items.find(i => has(i.id)).id;
      left = left.filter(s => s.opt[g.id] === v);
      const alien = w && !fits(w, m);                        // у модели такого варианта нет вовсе
      if (!alien && (v !== w?.id || v === want[g.id])) delete keep[g.id];      // показан вместо другого (as) — тот вернётся вместе со своей моделью
      if (alien && key === 'model' && !w.quiet) note.push(`«${w.name}» — только для ${and(list.models.filter(x => fits(w, x.id)).map(x => `«${x.name}»`))}, ${g.shown} «${item(g, v).name}».`);
      if (w && !alien && v !== w.id) note.push(model(list, m).why || `${w.say ? '' : g.name + ' '}«${w.name}» в разработке, ${g.shown} «${item(g, v).name}».`);
    }
    return {st: {model: m, opt, keep}, note: [...new Set(note)].join(' ')};
  };

  // готовые сочетания в одном клике от этого
  const near = (list, st) => {
    const go = (key, values) => values.filter(v => can(list, st, key, v)).map(v => id(list, choose(list, st, key, v).st));
    return [...new Set([...groups(list, st.model).flatMap(g => go(g.id, g.items.map(i => i.id))), ...go('model', list.models.map(m => m.id))])].filter(i => i !== id(list, st));
  };

  const title = (list, st) => [model(list, st.model).name, ...groups(list, st.model).map(g => { const i = item(g, st.opt[g.id]); return i.full || (g.say || g.name.toLowerCase()) + ' ' + (i.say || i.name); })].join(' · ');
  return {id, parse, choose, can, title, groups, near};
})();
if (typeof module !== 'undefined') module.exports = Pick;

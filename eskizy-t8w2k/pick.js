// Выбор на странице: что нажато ↔ какая сетка. Состояние st = {model, opt: {группа: значение}}, функции его не меняют.
// Названия групп здесь не зашиты: новая группа или модель — только строки в list.json.
const Pick = (() => {
  const model = (list, st) => list.models.find(m => m.id === st.model);
  const id = (list, st) => model(list, st).fixed ? st.model : [st.model, ...list.options.map(g => st.opt[g.id])].join('-');
  const name = (g, v) => g.items.find(i => i.id === v).name;

  const split = (list, id) => {
    const [m, ...v] = id.split('-');
    return {model: m, opt: Object.fromEntries(list.options.map((g, k) => [g.id, v[k]]))};
  };
  const parse = (list, hash) => {
    let h = '';
    try { h = decodeURIComponent(hash.replace(/^#/, '')); } catch (e) { /* битая ссылка — открываем начальную модель */ }
    const start = split(list, list.start), st = split(list, list.ready.includes(h) ? h : list.start);
    return model(list, st).fixed ? {model: st.model, opt: start.opt} : st;
  };

  const ready = (list, m) => list.ready.map(i => split(list, i)).filter(s => s.model === m);
  const can = (list, st, key, value) => key === 'model' ? ready(list, value).length > 0 : ready(list, st.model).some(s => s.opt[key] === value);

  // нажали value в группе key. Такого сочетания нет → ближайшее готовое: нажатое остаётся, остальное сохраняем, сколько можем, по порядку групп
  const choose = (list, st, key, value) => {
    if (!can(list, st, key, value)) return {st, note: ''};
    const want = key === 'model' ? {model: value, opt: st.opt} : {model: st.model, opt: {...st.opt, [key]: value}};
    if (model(list, want).fixed) return {st: want, note: ''};
    let left = ready(list, want.model);
    if (key !== 'model') left = left.filter(s => s.opt[key] === value);
    const opt = {}, note = [];
    for (const g of list.options) {
      const has = v => left.some(s => s.opt[g.id] === v), w = want.opt[g.id];
      const v = opt[g.id] = has(w) ? w : g.items.find(i => has(i.id)).id;
      left = left.filter(s => s.opt[g.id] === v);
      if (v !== w) note.push(`${g.name} «${name(g, w)}» в разработке, ${g.shown} «${name(g, v)}».`);
    }
    return {st: {model: want.model, opt}, note: note.join(' ')};
  };

  const title = (list, st) => {
    const m = model(list, st);
    return [m.name, ...(m.fixed ? [] : list.options.map(g => g.name.toLowerCase() + ' ' + name(g, st.opt[g.id])))].join(' · ');
  };
  return {id, parse, choose, can, title};
})();
if (typeof module !== 'undefined') module.exports = Pick;

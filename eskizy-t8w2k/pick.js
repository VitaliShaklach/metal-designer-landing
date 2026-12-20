// Выбор на странице: что нажато ↔ какая сетка. Состояние st = {model, opt: {группа: значение}, keep: {группа: значение}}, функции его не меняют.
// keep — выбранное, чего у этой модели нет («Ноги», «Хвост Бони» у прежних): вернётся вместе с моделью, у которой оно есть.
// Названия групп здесь не зашиты: новая группа или модель — только строки в list.json; for — для каких моделей группа или вариант.
const Pick = (() => {
  const model = (list, m) => list.models.find(x => x.id === m);
  const fits = (x, m) => !x.for || x.for.includes(m);
  const groups = (list, m) => list.options.filter(g => fits(g, m)).map(g => ({...g, items: g.items.filter(i => fits(i, m))}));
  const item = (g, v) => g.items.find(i => i.id === v);
  const id = (list, st) => [st.model, ...groups(list, st.model).map(g => st.opt[g.id])].join('-');

  const split = (list, id) => {
    const [m, ...v] = id.split('-');
    return {model: m, opt: Object.fromEntries(groups(list, m).map((g, k) => [g.id, v[k]])), keep: {}};
  };
  const parse = (list, hash) => {
    let h = '';
    try { h = decodeURIComponent(hash.replace(/^#/, '')); } catch (e) { /* битая ссылка — открываем начальную модель */ }
    h = (list.alias || {})[h] || h;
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
      const has = v => left.some(s => s.opt[g.id] === v), w = item(list.options.find(o => o.id === g.id), want[g.id]);
      const v = opt[g.id] = w && has(w.id) ? w.id : g.items.find(i => has(i.id)).id;
      left = left.filter(s => s.opt[g.id] === v);
      const alien = w && !fits(w, m);                        // у модели такого варианта нет вовсе
      if (!alien) delete keep[g.id];
      if (alien && key === 'model') note.push(`«${w.name}» — только для ${and(list.models.filter(x => fits(w, x.id)).map(x => `«${x.name}»`))}, ${g.shown} «${item(g, v).name}».`);
      else if (w && !alien && v !== w.id) note.push(`${w.say ? '' : g.name + ' '}«${w.name}» в разработке, ${g.shown} «${item(g, v).name}».`);
    }
    return {st: {model: m, opt, keep}, note: note.join(' ')};
  };

  // готовые сочетания в одном клике от этого; прежние модели свёрнуты, для главных их не считаем
  const near = (list, st) => {
    const go = (key, values) => values.filter(v => can(list, st, key, v)).map(v => id(list, choose(list, st, key, v).st));
    const models = list.models.filter(m => !m.old || model(list, st.model).old).map(m => m.id);
    return [...new Set([...groups(list, st.model).flatMap(g => go(g.id, g.items.map(i => i.id))), ...go('model', models)])].filter(i => i !== id(list, st));
  };

  const title = (list, st) => [model(list, st.model).name, ...groups(list, st.model).map(g => { const i = item(g, st.opt[g.id]); return (g.say || g.name.toLowerCase()) + ' ' + (i.say || i.name); })].join(' · ');
  return {id, parse, choose, can, title, groups, near};
})();
if (typeof module !== 'undefined') module.exports = Pick;

/* ---------- «Рассчитать» в отдельном потоке браузера: у каждой группы заказа (толщины) свой поток ----------
   Ушли на другую вкладку — поток считает дальше: таймеров в расчёте нет, генератор крутится без пауз (таймер скрытой вкладки браузер почти останавливает).
   Файлы расчёта — те же, что у страницы, и с той же меткой ?v=, что у самого потока (её ставит ui.js).
   Получает {o, id, lim} — заказ, группу и пределы перебора (LIMIT страницы); шлёт {step:{ms, sheets, strip}} не чаще раза в STEP_MS, в конце {res} — то же, что runOrder(o, id). Ошибка — событие error у потока */
const CALC_FILES=['geom','logo','engrave','nest','columns','strip','turn','rows','search','pack','corner','press','pattern','fill','lay','order','calc-run'];
importScripts(...CALC_FILES.map(f=>f+'.js'+self.location.search));
const STEP_MS=250;
self.onmessage=e=>{const t0=performance.now(),g=runOrderGen(e.data.o,e.data.id,e.data.lim||LIMIT);let v,last=t0;
  while(!(v=g.next()).done){const t=performance.now();if(t-last>=STEP_MS){last=t;self.postMessage({step:{ms:t-t0,sheets:v.value.sheets,strip:v.value.strip}});}}
  self.postMessage({res:v.value});};

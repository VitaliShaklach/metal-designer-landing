/* ---------- поворот готовой раскладки вместе с листом (#260) ----------
   Считаем полосу только у левого и нижнего края; правый и верхний — та же раскладка на листе, повёрнутом на 180°. Зеркала нет: tr.f не меняется.
   q — сколько раз по 90° против часовой: 1 — точка (x, y) → (dx − y, dy + x), 2 — (dx − x, dy − y); для листа W × H при q = 2 это dx = W, dy = H */
const turnPt=([x,y],q,dx,dy)=>q===1?[dx-y,dy+x]:[dx-x,dy-y];
// место детали tr (см. trPt) после поворота
function turnTr(t,q,dx,dy){const [x,y]=turnPt([t.x,t.y],q,dx,dy);return q===1?{f:t.f,c:-t.s,s:t.c,x,y}:{f:t.f,c:-t.c,s:-t.s,x,y};}
// деталь раскладки {tr, pts, bb, …} после поворота; остальные поля прежние
function turnItem(it,q,dx,dy){const pts=it.pts.map(p=>turnPt(p,q,dx,dy));return {...it,tr:turnTr(it.tr,q,dx,dy),pts,bb:bbOf(pts)};}

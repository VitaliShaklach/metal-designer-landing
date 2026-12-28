/* ---------- раскладка «вниз, вверх и только потом вширь» (#307, спека 2026-12-28-drovokol-usil-raskladka-design.md) ----------
   Нынешний расчёт (packGen) считает как считал; его листы прижимаются к своему углу (press.js) в рабочей рамке края (corner.js).
   Лучшую раскладку выбирает layPick */
// near — «почти та же полоса», мм; kinds — больше видов ручек стопками не складываем; bases — основ в проверку; wide — раздвижка пары ручек, мм; tries — проб мелочи рядами
const LAY={near:10,kinds:6,bases:40,wide:12,tries:300};
/* лучшая из C [{sheets, too, box: [полоса, высота], even}]: меньше не поместилось → меньше листов → из тех, что шире самой узкой не больше чем на LAY.near,
   ровные, если есть, → меньше ширина × высота → найденная раньше. Предел считается от самой узкой из всех: при сравнении парами ответ зависел бы от порядка */
function layPick(C){const least=(L,f)=>{const m=Math.min(...L.map(f));return L.filter(c=>f(c)===m);};let L=least(least(C,c=>c.too.length),c=>c.sheets.length);if(!L[0].box)return L[0];
  const w=Math.min(...L.map(c=>c.box[0]));L=L.filter(c=>c.box[0]<=w+LAY.near);const E=L.filter(c=>c.even);return least(E.length?E:L,c=>c.box[0]*c.box[1])[0];}
// раскладка кандидата c на листе W × H с выбранным краем: листы в координатах листа
function layOut(c,place,W,H){return c.sheets.map(L=>{const items=L.map(i=>cornerOut(i,place,W,H));return {items,len:rightOf(items),used:items.reduce((a,o)=>a+o.area,0)/(W*H)};});}
/* раскладка заказа: items — детали (orderItems), W — длинная сторона листа, H — короткая, place — край. yield {sheets, strip} — лучшее найденное;
   итог {sheets, too, W, H, box, now} в координатах листа, now {sheets, too, box} — числа нынешнего расчёта до прижима */
function* layGen(items,W,H,gap,margin,place,lim=LIMIT){const {dir,half}=PLACE_OF[place],flat=b=>b&&(dir==='up'?b:[b[1],b[0]]);
  const N=yield* packGen(items,W,H,gap,margin,dir,lim),now={sheets:N.sheets.length,too:N.too.length,box:N.box};if(!N.sheets.length)return {...N,now};
  const show={sheets:N.sheets.length,strip:flat(N.box)[0]},all=function*(g){let v;while(!(v=g.next()).done)yield show;return v.value;};
  const byId=new Map(cornerItems(items,place).map(i=>[i.id,i])),[w,h]=cornerSheet(place,N.W,N.H),C=[];
  // раскладка нынешнего расчёта, прижатая к своему углу. «Занято» — его собственное, уже проверенное; переложенная выше мелочь его поднимает
  {const S=[];for(const s of N.sheets)S.push(yield* all(pressGen(s.items.map(i=>cornerIn(half?turnItem(i,2,N.W,N.H):i,place,N.W,N.H)),w,h,gap,margin,byId)));
    const last=S[S.length-1],own=usedBox(last,margin),b=flat(N.box);C.push({sheets:S,too:N.too,W:N.W,H:N.H,box:[Math.max(b[0],own[0]),Math.max(b[1],own[1])],even:S.every(L=>layEven(L,byId))});}
  const c=layPick(C);return {sheets:layOut(c,place,c.W,c.H),too:c.too,W:c.W,H:c.H,box:flat(c.box),now};}

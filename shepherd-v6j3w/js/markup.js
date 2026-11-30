/* ---------- разметка на фигуре (#150): «Линия», «Зачеркнуть» (и «Карандаш», #151) — штрихи поверх граней, фигура от них не меняется до «Нарезать» ----------
   штрих {k:'line'|'pen'|'cross', pts:[[x,y,z],…] (кадр фигуры, мм), closed?:true}; хранится в браузере по фигуре (mkKey) */
const MK_KINDS=['line','pen','cross'],MK_SNAP=5,MK_AXIS=1;   // магнит к линии кальки, мм; штрих в MK_AXIS мм от x = 0 целиком — на оси симметрии, не зеркалится
const mkKey=fig=>'shepherd-mk-'+fig;
// → [] при пустом/битом; лишнее отбрасывается: штрих — известный вид и ≥ 1 точки из трёх конечных чисел
function mkLoad(raw){let a;try{a=JSON.parse(raw);}catch(e){return [];}if(!Array.isArray(a))return [];
  return a.filter(s=>s&&MK_KINDS.includes(s.k)&&Array.isArray(s.pts)&&s.pts.length&&s.pts.every(p=>Array.isArray(p)&&p.length===3&&p.every(Number.isFinite)))
    .map(s=>{const o={k:s.k,pts:s.pts.map(p=>p.slice())};if(s.closed===true)o.closed=true;if(typeof s.why==='string')o.why=s.why;return o;});}   // why — причина отказа «Нарезать» (#152)
function mkSave(mk){return JSON.stringify(mk.map(s=>{const o={k:s.k,pts:s.pts.map(p=>p.map(x=>Math.round(x*100)/100))};if(s.closed)o.closed=true;if(typeof s.why==='string')o.why=s.why;return o;}));}
// зеркальная копия (x → −x); штрих на оси симметрии — null (не двоится)
function mkMirror(s){if(s.pts.every(p=>Math.abs(p[0])<=MK_AXIS))return null;const o={k:s.k,pts:s.pts.map(p=>[-p[0],p[1],p[2]])};if(s.closed)o.closed=true;return o;}
// замкнут ли (концы ближе 6 мм, и сам штрих заметно длиннее этого)
function mkClosed(pts,eps=6){if(pts.length<3)return false;const a=pts[0],b=pts[pts.length-1];let L=0;for(let i=1;i<pts.length;i++)L+=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1],pts[i][2]-pts[i-1][2]);
  return Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2])<eps&&L>eps*4;}
// магнит: ближайшая точка нарисованных линий кальки (отрезки seg — пары точек, как из tlinesOnFigure) к p в радиусе r; нет — p как есть
// сетка отрезков для магнита (клетки 8 мм): строится один раз на массив и лежит в seg._g; #177 — её же склеивает owSnapJoin (облако швов + свои линии)
function mkSnapGrid(seg){const n=seg.length/6,items=[];for(let k=0;k<n;k++)items.push(k);return tlGrid(items,k=>[[0,1,2].map(i=>Math.min(seg[k*6+i],seg[k*6+3+i])),[0,1,2].map(i=>Math.max(seg[k*6+i],seg[k*6+3+i]))],8,0);}
function mkSnap(p,seg,on=true,r=MK_SNAP){if(!on||!seg||!seg.length)return p;
  if(!seg._g)seg._g=mkSnapGrid(seg);
  const G=seg._g,cs=G.cs,R=Math.ceil(r/cs),seen=new Set();let best=null,bd=r;
  for(let dx=-R;dx<=R;dx++)for(let dy=-R;dy<=R;dy++)for(let dz=-R;dz<=R;dz++)for(const k of G.get((Math.floor(p[0]/cs)+dx)+','+(Math.floor(p[1]/cs)+dy)+','+(Math.floor(p[2]/cs)+dz))||[]){if(seen.has(k))continue;seen.add(k);
    const o=k*6,ab=[seg[o+3]-seg[o],seg[o+4]-seg[o+1],seg[o+5]-seg[o+2]],l2=ab[0]**2+ab[1]**2+ab[2]**2,t=l2?Math.max(0,Math.min(1,((p[0]-seg[o])*ab[0]+(p[1]-seg[o+1])*ab[1]+(p[2]-seg[o+2])*ab[2])/l2)):0,
      c=[seg[o]+ab[0]*t,seg[o+1]+ab[1]*t,seg[o+2]+ab[2]*t],d=Math.hypot(c[0]-p[0],c[1]-p[1],c[2]-p[2]);if(d<=bd){bd=d;best=c;}}
  return best||p;}
/* «Карандаш» (#151) без настроек: стабилизатор (точка тянется за курсором на нитке r мм — дрожь руки меньше r не доходит) → Дуглас — Пекер 0,7 мм → Чайкин ×2 (углы скругляются);
   концы — первая и последняя точки руки; замкнутая (концы ближе 6 мм) — кольцо без повтора первой точки, сглаживание по кругу */
function mkSmooth(pts,r=4){if(pts.length<3)return pts.map(p=>p.slice());const closed=mkClosed(pts),D=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
  let c=pts[0].slice();const st=[c.slice()];for(let i=1;i<pts.length;i++){const p=pts[i],d=D(p,c);if(d<=r)continue;c=c.map((x,k)=>x+(p[k]-x)*(d-r)/d);if(D(c,st[st.length-1])>=.5)st.push(c.slice());}
  if(closed){st.push(st[0].slice());}else st.push(pts[pts.length-1].slice());
  let q=mkDP(st,.7);
  const ch=(a,ring)=>{const o=ring?[]:[a[0]],n=a.length-1;for(let i=0;i<n;i++){const A=a[i],B=a[i+1];o.push(A.map((x,k)=>x*.75+B[k]*.25),A.map((x,k)=>x*.25+B[k]*.75));}if(ring)o.push(o[0].slice());else o.push(a[n]);return o;};
  for(let k=0;k<2;k++)q=ch(q,closed);return closed?q.slice(0,-1):q;}
function mkDP(l,eps){if(l.length<3)return l;const keep=new Uint8Array(l.length);keep[0]=keep[l.length-1]=1;const st=[[0,l.length-1]];
  while(st.length){const [a,b]=st.pop(),A=l[a],B=l[b],ab=[0,1,2].map(k=>B[k]-A[k]),L2=ab[0]**2+ab[1]**2+ab[2]**2;let bi=-1,bd=eps*eps;
    for(let i=a+1;i<b;i++){const ap=[0,1,2].map(k=>l[i][k]-A[k]),t=L2?Math.max(0,Math.min(1,(ap[0]*ab[0]+ap[1]*ab[1]+ap[2]*ab[2])/L2)):0,d=(ap[0]-ab[0]*t)**2+(ap[1]-ab[1]*t)**2+(ap[2]-ab[2]*t)**2;if(d>bd){bd=d;bi=i;}}
    if(bi>=0){keep[bi]=1;st.push([a,bi],[bi,b]);}}
  return l.filter((_,i)=>keep[i]);}
// штрих карандаша из точек руки: сгладить → магнит по каждой точке → замкнутость
function mkPen(raw,seg,magnet){const closed=mkClosed(raw),p=mkSmooth(raw).map(q=>mkSnap(q,seg,magnet)),o={k:'pen',pts:p};if(closed)o.closed=true;return o;}
/* #192 «Магнит» к своей разметке: p — точка под курсором, T — цели [{pts — углы, segs — отрезки линии по поверхности (пары точек)}], r — радиус, мм (MK_PX px на экране),
   seam — отрезки шва кальки (mkSnap, свои MK_SNAP мм). view — направление взгляда в p: расстояние тогда — поперёк взгляда, как на экране (на склоне 7 px — это и 20 мм в глубину);
   цель берётся, только если seen(точка) — видна, а не с обратной стороны (тонкое ухо). Главнее угол, потом линия, потом шов → {p, kind:'point'|'line'|'seam'} | null */
const MK_PX=10;
function mkSnapAt(p,T,r,seam,view,seen){const [x,y,z]=p,[vx,vy,vz]=view||[0,0,0],r2=r*r;let best=null,bd=r2;
  // q — кандидат: ближе лучшего на экране и виден
  const take=(qx,qy,qz)=>{const dx=qx-x,dy=qy-y,dz=qz-z,w=dx*vx+dy*vy+dz*vz,d=dx*dx+dy*dy+dz*dz-w*w;if(d>bd)return;if(seen&&!seen([qx,qy,qz]))return;bd=d;best=[qx,qy,qz];};
  for(const t of T)for(const q of t.pts)take(q[0],q[1],q[2]);
  if(best)return {p:best,kind:'point'};
  for(const t of T)for(const S of t.segs)for(let i=0;i<S.length;i+=6){const ux=S[i+3]-S[i],uy=S[i+4]-S[i+1],uz=S[i+5]-S[i+2],ax=S[i]-x,ay=S[i+1]-y,az=S[i+2]-z,
    au=ax*vx+ay*vy+az*vz,uu=ux*vx+uy*vy+uz*vz,l2=ux*ux+uy*uy+uz*uz-uu*uu,k=l2>1e-12?Math.max(0,Math.min(1,-(ax*ux+ay*uy+az*uz-au*uu)/l2)):0;
    take(S[i]+ux*k,S[i+1]+uy*k,S[i+2]+uz*k);}
  if(best)return {p:best,kind:'line'};
  if(!seam)return null;const s=mkSnap(p,seam);return s===p?null:{p:s,kind:'seam'};}
// отрезки штриха на фигуре подняты над поверхностью на TL_LIFT по нормали (S.nrm) — для магнита обратно на поверхность
function mkUnlift(S){return S.nrm?Float32Array.from(S,(v,i)=>v-S.nrm[i]*TL_LIFT):S;}
// концы штриха пера — в цель «Магнита» по точкам руки: end(p) → точка | null; замкнутый штрих концов не имеет
function mkEnds(s,raw,end){if(s.closed||!end)return s;const a=end(raw[0]),b=end(raw[raw.length-1]);if(a)s.pts[0]=a;if(b)s.pts[s.pts.length-1]=b;return s;}
// штрихи → отрезки на поверхности фигуры: прямая между точками штриха — по поверхности (через 2 мм на ближайшую грань, подъём 0,6 мм), как линии кальки
function mkDrape(list,V,P,FT){if(!list.length)return new Float32Array(0);const pts=[],S=[];list.forEach(s=>{S.push(pts.length/3);const q=s.closed?[...s.pts,s.pts[0]]:s.pts;(q.length===1?[q[0],q[0]]:q).forEach(p=>pts.push(...p));});S.push(pts.length/3);
  const ID=p=>p;ID.inv=p=>p;return tlinesOnFigure({n:list.length,S:Uint32Array.from(S),P:Float32Array.from(pts)},ID,V,P,40,FT);}
/* ---------- отмена в разметке (#180): свой стек, не UNDO/REDO правок формы. Состояние h = {mk, cur, und, red}: mk — законченные штрихи, cur — линия в процессе (ST.mkCur),
   und/red — шаги «убрать»/«вернуть»: {add:n} — добавлено n штрихов (одно движение пера может дать несколько); {clear:mk} — «Очистить разметку» (вся разметка одним шагом).
   Функции не меняют h и его массивы — возвращают новое состояние; нечего делать — тот же h (по нему ui.js понимает, что не сработало) */
// положить законченные штрихи: новый штрих очищает «вернуть»
function mkPush(h,list){if(!list||!list.length)return h;return {mk:h.mk.concat(list),cur:h.cur,und:h.und.concat([{add:list.length}]),red:[]};}
// убрать: идёт линия — её последнюю точку (последняя — линия пропадает целиком; в «вернуть» точки не идут); иначе — последний законченный шаг, он уходит в «вернуть»
function mkUndo(h){if(h.cur)return {mk:h.mk,cur:h.cur.pts.length>1?{...h.cur,pts:h.cur.pts.slice(0,-1)}:null,und:h.und,red:h.red};const u=h.und[h.und.length-1]||(h.mk.length?{add:1}:null);if(!u)return h;   // шагов нет, а штрихи есть (разметка из браузера) — по одному с конца
  if(u.ins)return {mk:mkSwap(h.mk,u.at,u.ins.length,u.del),cur:h.cur,und:h.und.slice(0,-1),red:h.red.concat([u])};
  if(u.was)return {mk:u.was,cur:h.cur,und:h.und.slice(0,-1),red:h.red.concat([u])};
  if(u.clear)return {mk:u.clear,cur:h.cur,und:h.und.slice(0,-1),red:h.red.concat([{clear:u.clear}])};const n=u.add;
  return {mk:h.mk.slice(0,h.mk.length-n),cur:h.cur,und:h.und.slice(0,-1),red:h.red.concat([{add:h.mk.slice(h.mk.length-n)}])};}
// «Очистить разметку»: вся разметка — один шаг отмены; линия в процессе просто пропадает (она ещё не штрих)
function mkClearAll(h){if(!h.mk.length)return h.cur?{mk:h.mk,cur:null,und:h.und,red:h.red}:h;return {mk:[],cur:null,und:h.und.concat([{clear:h.mk}]),red:[]};}
// вернуть убранное
function mkRedo(h){const r=h.red[h.red.length-1];if(!r)return h;if(r.now)return {mk:r.now,cur:h.cur,und:h.und.concat([r]),red:h.red.slice(0,-1)};if(r.ins)return {mk:mkSwap(h.mk,r.at,r.del.length,r.ins),cur:h.cur,und:h.und.concat([r]),red:h.red.slice(0,-1)};if(r.clear)return {mk:[],cur:h.cur,und:h.und.concat([{clear:h.mk}]),red:h.red.slice(0,-1)};return {mk:h.mk.concat(r.add),cur:h.cur,und:h.und.concat([{add:r.add.length}]),red:h.red.slice(0,-1)};}
// замена штриха (#191: «Зачеркнуть» убрал сторону, «Точки» передвинули или добавили точку): шаг {at, del:[был], ins:[стали]} — ins может быть пустым
const mkSwap=(mk,at,n,ins)=>mk.slice(0,at).concat(ins,mk.slice(at+n));
function mkSplice(h,at,ins){if(at<0||at>=h.mk.length)return h;return {mk:mkSwap(h.mk,at,1,ins),cur:h.cur,und:h.und.concat([{at,del:[h.mk[at]],ins}]),red:[]};}
// вся разметка заменена разом (#202 «Ластик»): один шаг отмены {was, now}; та же разметка — тот же h
function mkReplace(h,mk){if(mk===h.mk)return h;return {mk,cur:h.cur,und:h.und.concat([{was:h.mk,now:mk}]),red:[]};}
// клавиши отмены → 'undo' | 'redo' | ''; русская раскладка: Я = Z, Н = Y
function mkUndoKey(e){if(!(e.ctrlKey||e.metaKey)||typeof e.key!=='string')return '';const k=e.key.toLowerCase(),z=k==='z'||k==='я';if(z&&!e.shiftKey)return 'undo';return z||k==='y'||k==='н'?'redo':'';}
/* ---------- #191 «Зачеркнуть» по своей линии и «Точки» ----------
   drape(pts) — отрезки по поверхности (пары точек), как штрих виден на фигуре: mkDrape у плит, owDrape у оригинала. Черта и сторона «пересеклись», когда их отрезки ближе MK_CUT мм */
const MK_CUT=3,MK_FAR=60,MK_SAME=1.5;   // MK_FAR — сторону, чей габарит дальше от черты, на поверхность не кладём; MK_SAME — концы ближе — одна точка
const mkDist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
// стороны штриха: у линии из кликов — пары соседних точек (номер пары — номер стороны), у остальных штрих — один кусок
function mkSides(s){const P=s.closed?[...s.pts,s.pts[0]]:s.pts;return s.k==='line'?P.slice(1).map((b,i)=>[P[i],b]):[P];}
// ближайшие точки двух отрезков (a, b — начала в массивах пар A, B) → [расстояние, доля вдоль первого]
function mkSegSeg(A,a,B,b){const d1=[0,1,2].map(k=>A[a+3+k]-A[a+k]),d2=[0,1,2].map(k=>B[b+3+k]-B[b+k]),r=[0,1,2].map(k=>A[a+k]-B[b+k]),D=(u,v)=>u[0]*v[0]+u[1]*v[1]+u[2]*v[2],cl=x=>Math.max(0,Math.min(1,x)),
    l1=D(d1,d1),l2=D(d2,d2),f=D(d2,r),c=D(d1,r),e=D(d1,d2),den=l1*l2-e*e;
  let s=l1?(l2?(den>1e-9?cl((e*f-c*l2)/den):0):cl(-c/l1)):0,t=l2?(e*s+f)/l2:0;if(t<0||t>1){t=cl(t);s=l1?cl((e*t-c)/l1):0;}
  return [Math.hypot(...[0,1,2].map(k=>r[k]+d1[k]*s-d2[k]*t)),s];}
// где черта X пересекает отрезки S: насколько это место далеко от середины черты (0…0,5); не пересекает — Infinity
function mkCrossAt(X,S){const n=X.length/6;let best=Infinity;for(let i=0;i<n;i++)for(let j=0;j<S.length;j+=6){const [d,t]=mkSegSeg(X,i*6,S,j);if(d<=MK_CUT)best=Math.min(best,Math.abs((i+t)/n-.5));}return best;}
// убрать сторону j линии → что осталось: замкнутая становится открытой («П»), разорванная посередине — две; из одной точки линии нет
function mkDropSide(s,j){const P=s.pts,n=P.length,line=pts=>({k:'line',pts:pts.map(p=>p.slice())});
  if(s.closed)return [line(P.slice(j+1).concat(P.slice(0,j+1)))];
  if(mkClosed(P))return [line(P.slice(j+1).concat(P.slice(mkDist(P[0],P[n-1])<MK_SAME?1:0,j+1)))];
  return [P.slice(0,j+1),P.slice(j+1)].filter(a=>a.length>1).map(line);}
/* черта поперёк разметки → {at — какой штрих, ins — чем его заменить} или null (мимо). Убирается одно: то, что пересечено ближе к середине черты. У линии — сторона, штрих карандаша — целиком.
   sym — черта по зеркальной (бледной) копии убирает то же у своей; marks — старые черты тоже цель (у оригинала швов нет, такая пометка ничего не значит), но только если линий под чертой нет */
function mkCut(mk,x,drape,sym,marks){const X=drape(x.pts);if(!X.length)return null;
  const lo=[0,1,2].map(k=>Math.min(...x.pts.map(p=>p[k]))-MK_FAR),hi=[0,1,2].map(k=>Math.max(...x.pts.map(p=>p[k]))+MK_FAR),near=q=>[0,1,2].every(k=>Math.min(...q.map(p=>p[k]))<=hi[k]&&Math.max(...q.map(p=>p[k]))>=lo[k]);
  let best=null;mk.forEach((s,i)=>{const mark=s.k==='cross';if(mark&&!marks)return;mkSides(s).forEach((q,j)=>{const m=sym?mkMirror({k:s.k,pts:q}):null;
    (m?[q,m.pts]:[q]).forEach(v=>{if(!near(v))return;const d=mkCrossAt(X,drape(v))+(mark?1:0);if(d<Infinity&&(!best||d<best.d))best={d,i,j};});});});
  if(!best)return null;const s=mk[best.i];return {at:best.i,ins:s.k==='line'?mkDropSide(s,best.j):[]};}
/* #202 «Ластик»: hits = [{i — штрих, j — сторона из mkSides}]. У линии из кликов уходят названные стороны, остаток — открытые линии; перо и пометка уходят целиком.
   Ничего не задето — тот же mk; нетронутые штрихи — те же объекты */
function mkErase(mk,hits){const by=new Map();hits.forEach(h=>{if(!by.has(h.i))by.set(h.i,new Set());by.get(h.i).add(h.j);});let hit=false;const out=[];
  mk.forEach((s,i)=>{const left=by.has(i)?mkEraseSides(s,by.get(i)):null;if(left){hit=true;out.push(...left);}else out.push(s);});return hit?out:mk;}
// что осталось от штриха без сторон J (не задет — null). Замкнутую (и ту, чьи концы сошлись, как у mkDropSide) обходим по кругу от стёртой стороны — на стыке начала и конца она не рвётся
function mkEraseSides(s,J){const n=mkSides(s).length,gone=[...J].filter(j=>j>=0&&j<n);if(!gone.length)return null;if(s.k!=='line')return [];
  const P=s.pts,near=!s.closed&&mkClosed(P),dup=near&&mkDist(P[0],P[P.length-1])<MK_SAME,Q=dup?P.slice(0,-1):P,ring=s.closed||near,m=Q.length,sides=ring?m:m-1,from=ring?gone[0]+1:0,out=[];let run=[];
  // зазор между почти сошедшимися концами, оставшийся один, — не линия
  const end=()=>{const gap=near&&!dup&&run.length===2&&run[0]===P[m-1]&&run[1]===P[0];if(run.length>1&&!gap)out.push({k:'line',pts:run.map(p=>p.slice())});run=[];};
  for(let k=0;k<sides;k++){const j=(from+k)%sides;if(J.has(j)){end();continue;}if(!run.length)run.push(Q[j]);run.push(Q[(j+1)%m]);}end();return out;}
// «Точки»: новая копия линии с точкой i в p; у замкнутой повтором первой точки оба конца едут вместе
function mkMovePoint(s,i,p){const o={k:s.k,pts:s.pts.map(q=>q.slice())},n=o.pts.length;if(s.closed)o.closed=true;
  const both=!s.closed&&(i===0||i===n-1)&&n>2&&mkDist(s.pts[0],s.pts[n-1])<MK_SAME;o.pts[i]=p.slice();if(both){o.pts[0]=p.slice();o.pts[n-1]=p.slice();}return o;}
// новая точка p на стороне j (между точками j и j+1)
function mkAddPoint(s,j,p){const o={k:s.k,pts:s.pts.map(q=>q.slice())};if(s.closed)o.closed=true;o.pts.splice(j+1,0,p.slice());return o;}
// расстояние от точки до отрезков (пары точек)
function mkNearSeg(p,S){const A=[...p,...p];let d=Infinity;for(let j=0;j<S.length;j+=6)d=Math.min(d,mkSegSeg(S,j,A,0)[0]);return d;}
/* #200 разметка коня уже в браузере (было на странице коня, #199): штрихи из removed и их куски после «Зачеркнуть» — убрать; ломаные 'line', совпадающие с цельной кривой 'pen' из lines, — сделать 'pen';
   своё не трогается. Менять нечего — тот же массив */
function mkTidy(mk,lines,removed){const S=p=>';'+p.map(q=>JSON.stringify(q)).join(';')+';',inside=(a,b)=>S(b).includes(S(a))||S(b).includes(S(a.slice().reverse())),whole=new Set(lines.filter(s=>s.k==='pen').map(s=>S(s.pts)));
  let changed=false;const out=mk.filter(s=>{const gone=removed.some(r=>inside(s.pts,r.pts));if(gone)changed=true;return !gone;}).map(s=>{if(s.k!=='line'||!whole.has(S(s.pts)))return s;changed=true;return {...s,k:'pen'};});
  return changed?out:mk;}
/* горячие клавиши одним списком: из него и шпаргалка «⌨», и подсказка под холстом (строки с hint) */
const MK_KEYS=[{t:'левая кнопка — рисовать',hint:true},{t:'правая — крутить',hint:true},{t:'Shift + правая — сдвиг (или Ctrl + правая)',hint:true},{t:'колесо — масштаб',hint:true},
  {t:'Enter или двойной клик — закончить линию'},{t:'Esc — отменить текущую линию'},{t:'Ctrl+Z — убрать последнее (идёт линия — её последнюю точку)'},{t:'Ctrl+Y — вернуть'},
  {t:'«Зачеркнуть» поперёк линии — убрать её сторону'},{t:'Ластик: клик — стереть линию, протяжка — всё по пути'},{t:'галочка «Точки»: тянуть кружок — двигать точку'},{t:'Alt + клик по стороне — новая точка (при «Точках»)'}];
const mkHint=tool=>'Разметка: '+MK_KEYS.filter(k=>k.hint).map(k=>k.t).join(', ').replace('рисовать',tool==='erase'?'стирать':'рисовать');   // #202: «Ластик» не рисует

/* ---------- #204 «Близкие места» (план docs/superpowers/plans/2026-12-03-ws-near-spots.md): где линии разметки почти сходятся — по одному месту, правка только по нажатию ----------
   Линии — штрихи 'line' и 'pen' (зачёркивание — не линия). Узел — концы линий в одной точке (ближе OW_NEAR_EPS). Виды мест:
   'end' — два узла ближе «Концы ближе», но не в одной точке, и их не соединяет одна линия (короткую между ними покажет 'crumb'; уберут её — станет 'end');
   'crumb' — линия короче «Крошка короче» (длина по точкам, у замкнутой — с замыкающей стороной);
   'step' — узел ближе «Ступенька ближе» к чужой линии, но не к её концу (тогда это 'end') и не на ней. Замкнутая линия концов не имеет — сама мест 'end'/'step' не даёт, а цель ступеньки — да */
const OW_NEAR_EPS=0.01;
const owNearIsLine=s=>!!s&&(s.k==='line'||s.k==='pen')&&Array.isArray(s.pts)&&s.pts.length>0;
// точки штриха по порядку (у замкнутой — с повтором первой в конце)
const owNearPath=s=>s.closed?s.pts.concat([s.pts[0]]):s.pts;
function owNearLen(s){const P=owNearPath(s);let L=0;for(let k=1;k<P.length;k++)L+=mkDist(P[k-1],P[k]);return L;}
// середина штриха по длине — точка места «крошка»
function owNearMid(s){const P=owNearPath(s),h=owNearLen(s)/2;let a=0;for(let k=1;k<P.length;k++){const l=mkDist(P[k-1],P[k]);if(a+l>=h&&l>0){const t=(h-a)/l;return [0,1,2].map(q=>P[k-1][q]+(P[k][q]-P[k-1][q])*t);}a+=l;}return P[0].slice();}
// ближайшая к p точка отрезка a–b → [точка, расстояние]
function owNearSeg(p,a,b){const ab=[b[0]-a[0],b[1]-a[1],b[2]-a[2]],l2=ab[0]**2+ab[1]**2+ab[2]**2,t=l2?Math.max(0,Math.min(1,((p[0]-a[0])*ab[0]+(p[1]-a[1])*ab[1]+(p[2]-a[2])*ab[2])/l2)):0,q=[a[0]+ab[0]*t,a[1]+ab[1]*t,a[2]+ab[2]*t];return [q,mkDist(p,q)];}
/* узлы: концы открытых линий, сведённые в точки. → {ends:[{i, ei, p, n — номер узла}], nodes:[{p, ends:[номера в ends], lines:Set}]}; сетка клеток cs мм — и для поиска соседних узлов */
function owNearNodes(mk,cs){const ends=[],G=new Map(),key=(x,y,z)=>x+','+y+','+z,cell=p=>p.map(v=>Math.floor(v/cs));
  mk.forEach((s,i)=>{if(!owNearIsLine(s)||s.closed)return;ends.push({i,ei:0,p:s.pts[0]},{i,ei:1,p:s.pts[s.pts.length-1]});});
  const nodes=[];ends.forEach((e,k)=>{const [x,y,z]=cell(e.p);let hit=-1;
    for(let a=-1;a<=1&&hit<0;a++)for(let b=-1;b<=1&&hit<0;b++)for(let d=-1;d<=1&&hit<0;d++)for(const n of G.get(key(x+a,y+b,z+d))||[])if(mkDist(nodes[n].p,e.p)<=OW_NEAR_EPS){hit=n;break;}
    if(hit<0){hit=nodes.length;nodes.push({p:e.p,ends:[],lines:new Set()});const q=key(x,y,z);if(!G.has(q))G.set(q,[]);G.get(q).push(hit);}
    e.n=hit;nodes[hit].ends.push(k);nodes[hit].lines.add(e.i);});
  return {ends,nodes,G,key,cell};}
// какой конец узла «короткий» (двигается): линия наименьшей длины, при равных — с бо́льшим номером → [длина, номер в ends]; «длинный» (стоит): наибольшей длины, при равных — с меньшим номером
function owNearPick(N,ends,len,short){let best=-1;for(const k of N.ends){if(best<0){best=k;continue;}const a=len[ends[k].i],b=len[ends[best].i];
    if(short?(a<b||a===b&&ends[k].i>ends[best].i):(a>b||a===b&&ends[k].i<ends[best].i))best=k;}return best;}
/* места разметки: o = {end, crumb, step} — пороги, мм. → [{kind, i, ei, j, ej, at, d, mv, to}] сверху вниз (по at[1]), потом по at[0].
   i/ei — линия и её конец (0 — первый, 1 — последний): «короткая», что двигается; 'end': j/ej — конец «длинной» линии другого узла; 'step': j — чужая линия, ej — её отрезок; 'crumb': только i.
   mv — все концы узла, который двигается ([[линия, конец],…]: узел едет целиком, соединённое в нём не рвётся), to — куда */
function owNearSpots(mk,o={}){const E=o.end??6,C=o.crumb??5,T=o.step??6,out=[],len={};
  mk.forEach((s,i)=>{if(owNearIsLine(s))len[i]=owNearLen(s);});
  mk.forEach((s,i)=>{if(owNearIsLine(s)&&len[i]<C)out.push({kind:'crumb',i,ei:-1,j:-1,ej:-1,at:owNearMid(s),d:len[i]});});
  const cs=Math.max(E,T,1),{ends,nodes,G,key,cell}=owNearNodes(mk,cs),mv=N=>N.ends.map(k=>[ends[k].i,ends[k].ei]);
  // 'end': пары узлов
  nodes.forEach((A,a)=>{const [x,y,z]=cell(A.p);for(let u=-1;u<=1;u++)for(let v=-1;v<=1;v++)for(let w=-1;w<=1;w++)for(const b of G.get(key(x+u,y+v,z+w))||[]){if(b<=a)continue;const B=nodes[b],d=mkDist(A.p,B.p);
    if(d<=OW_NEAR_EPS||d>=E)continue;if([...A.lines].some(i=>B.lines.has(i)))continue;   // одна линия от узла к узлу — уже соединены (короткую покажет 'crumb')
    const ka=owNearPick(A,ends,len,true),kb=owNearPick(B,ends,len,true),la=len[ends[ka].i],lb=len[ends[kb].i],moveA=la<lb||la===lb&&ends[ka].i>ends[kb].i,M=moveA?A:B,S=moveA?B:A,
      m=ends[moveA?ka:kb],st=ends[owNearPick(S,ends,len,false)];
    out.push({kind:'end',i:m.i,ei:m.ei,j:st.i,ej:st.ei,at:[0,1,2].map(q=>(A.p[q]+B.p[q])/2),d,mv:mv(M),to:S.p.slice()});}});
  // 'step': узел у середины чужой линии. Отрезки линий — в сетку клеток cs по габариту
  // отрезок — в клетки своих точек через cs/2 (не во все клетки габарита: длинная диагональ «Линии» дала бы десятки тысяч); любая его точка ближе cs/4 к такой, поэтому ищем в ±2 клетках
  const SG=new Map();mk.forEach((s,i)=>{if(!owNearIsLine(s))return;const P=owNearPath(s);for(let k=0;k+1<P.length||k===0&&P.length===1;k++){const a=P[k],b=P[Math.min(k+1,P.length-1)],m=Math.max(1,Math.ceil(mkDist(a,b)/(cs/2))),seen=new Set();
    for(let t=0;t<=m;t++){const q=key(...cell([0,1,2].map(r=>a[r]+(b[r]-a[r])*t/m)));if(seen.has(q))continue;seen.add(q);if(!SG.has(q))SG.set(q,[]);SG.get(q).push(i,k);}}});
  nodes.forEach(N=>{const [x,y,z]=cell(N.p),best=new Map();
    for(let u=-2;u<=2;u++)for(let v=-2;v<=2;v++)for(let w=-2;w<=2;w++){const L=SG.get(key(x+u,y+v,z+w));if(!L)continue;
      for(let r=0;r<L.length;r+=2){const j=L[r],k=L[r+1];if(N.lines.has(j))continue;const P=owNearPath(mk[j]),[q,d]=owNearSeg(N.p,P[k],P[Math.min(k+1,P.length-1)]),b=best.get(j);if(!b||d<b.d)best.set(j,{d,q,k});}}
    best.forEach((b,j)=>{if(b.d<=OW_NEAR_EPS||b.d>=T)return;const s=mk[j];
      if(!s.closed){const f=s.pts[0],l=s.pts[s.pts.length-1];if(mkDist(b.q,f)<=OW_NEAR_EPS||mkDist(b.q,l)<=OW_NEAR_EPS||mkDist(N.p,f)<E||mkDist(N.p,l)<E)return;}   // у конца чужой линии — это 'end'
      const m=ends[owNearPick(N,ends,len,true)];out.push({kind:'step',i:m.i,ei:m.ei,j,ej:b.k,at:N.p.slice(),d:b.d,mv:mv(N),to:b.q});});});
  return out.sort((a,b)=>b.at[1]-a.at[1]||a.at[0]-b.at[0]||a.at[2]-b.at[2]);}
/* зеркальное место (x → −x) из списка spots: тот же вид, at — в 0,5 мм от зеркала at. Место на оси (|x| ≤ 0,25 мм — зеркало совпадает с собой) и нет такого — null */
const OW_NEAR_MIR=0.5;
function owMirrorSpot(mk,spot,spots){if(!spot||Math.abs(spot.at[0])<=OW_NEAR_MIR/2)return null;const m=[-spot.at[0],spot.at[1],spot.at[2]];let best=null,bd=OW_NEAR_MIR;
  for(const s of spots||[]){if(s===spot||s.kind!==spot.kind)continue;const d=mkDist(s.at,m);if(d<=bd){bd=d;best=s;}}return best;}
/* правка одного места → {mk — новая разметка (вход не меняется, нетронутые штрихи — те же объекты), mirrored — поправлено и зеркальное}.
   'end' / 'step': узел короткой линии (spot.mv) — в spot.to (mkMovePoint, как «Точки»); 'crumb': линия spot.i уходит. sym — искать зеркальное место среди owNearSpots(mk, o) и править его тем же шагом */
function owFixSpot(mk,spot,sym,o){const m=sym?owMirrorSpot(mk,spot,owNearSpots(mk,o)):null,mv=new Map(),del=new Set();
  [spot,m].filter(Boolean).forEach(s=>{if(s.kind==='crumb'){del.add(s.i);return;}s.mv.forEach(([i,e])=>{if(!mv.has(i))mv.set(i,[]);mv.get(i).push([e,s.to]);});});
  const out=[];mk.forEach((s,i)=>{if(del.has(i))return;let q=s;(mv.get(i)||[]).forEach(([e,to])=>{q=mkMovePoint(q,e?q.pts.length-1:0,to);});out.push(q);});
  return {mk:out,mirrored:!!m};}

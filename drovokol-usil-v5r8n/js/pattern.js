/* ---------- узор одинаковых ручек (#307) — в рабочей рамке края (corner.js), полоса растёт вправо ----------
   Пара — ручка и она же, повёрнутая на 180° или нет, наклон у обеих общий; пара повторяется с шагом D. Перебираются все наклоны и сдвиги второй ручки
   подряд, без случайного поиска: ручка опускается вдоль соседней наискосок, поэтому сдвиг — часть поиска, одного прижима в конце мало.
   Узор годится стоя (повторяется вширь, можно в несколько этажей) и лёжа (повёрнут на 90°, повторяется вверх, стопками).
   Расстояния — по профилям контура через PAT.st мм; готовый узор доводится до зазора на точных контурах */
const PAT={st:2,tilt:20,turn:2,more:60,shift:4,beam:10};   // шаг строк профиля и сдвига, мм; наклон до, шаг наклона, °; насколько шире самого узкого, мм; сдвиг стопок, мм; стопок в запасе
/* профиль контура L (список контуров): far[j] — правее какого x на высоте строки точка не ближе gap, near[j] — самый левый металл строки.
   Строка j — высота (j − o) · PAT.st */
function patProfile(L,h,gap){const st=PAT.st,o=Math.ceil(gap/st)+1,n=Math.ceil(h/st)+2*o+1,far=new Float64Array(n).fill(-1e9),near=new Float64Array(n).fill(1e9);
  const row=y=>[Math.max(0,Math.ceil(y/st)+o),Math.min(n-1,Math.floor(y/st)+o)];
  for(const P of L)for(let i=0;i<P.length;i++){const a=P[i],e=P[i+1<P.length?i+1:0],y0=Math.min(a[1],e[1]),y1=Math.max(a[1],e[1]);
    for(let j=row(y0-gap)[0];j<=row(y1+gap)[1];j++){const b=searchBand(a,e,(j-o)*st,gap);if(b&&b[1]>far[j])far[j]=b[1];}
    for(let j=row(y0-st/2)[0];j<=row(y1+st/2)[1];j++){const t=y1===y0?0:Math.max(0,Math.min(1,((j-o)*st-a[1])/(e[1]-a[1]))),x=y1===y0?Math.min(a[0],e[0]):a[0]+t*(e[0]-a[0]);if(x<near[j])near[j]=x;}}
  return {far,near,o};}
// на сколько правее A должна стоять B, поднятая на s строк; −1e9 — не мешают друг другу
function patDist(A,B,s){const f=A.far,g=B.near;let m=-1e9;for(let j=Math.max(0,s),e=Math.min(f.length,g.length+s);j<e;j++){const v=f[j]-g[j-s];if(v>m)m=v;}return m;}
// все пары контура P при зазоре gap: [{A, B, x, dy, D, h}] — B стоит в (x, dy) от A, шаг пары D, высота h. Запоминается по контуру и зазору
const PATS=new Map();
function patPairs(P,gap){const key=gap+'|'+P.map(p=>p.map(v=>v.toFixed(2)).join()).join(' ');if(PATS.has(key))return PATS.get(key);const S=[],R=[];
  for(const b of [90,-90])for(let t=-PAT.tilt;t<=PAT.tilt;t+=PAT.turn){const c=Math.cos(deg(b+t)),s=Math.sin(deg(b+t)),q=orientAt(P,false,c,s),A={b,t,c,s,pts:q.pts,w:q.bb[2],h:q.bb[3],...patProfile([q.pts],q.bb[3],gap)};A.self=patDist(A,A,0);S.push(A);}
  for(const A of S)for(const B of S){if(A.t!==B.t)continue;for(let k=-Math.floor(A.h/PAT.st);k<=Math.floor(A.h/PAT.st);k++){const x=patDist(A,B,k);if(x<-A.w)continue;const D=Math.max(A.self,B.self,x+patDist(B,A,-k)),dy=k*PAT.st;if(D>0&&D<1e8)R.push({A,B,x,dy,D,h:Math.max(A.h,dy+B.h)-Math.min(0,dy)});}}
  const r={S,R};PATS.set(key,r);return r;}
// длина n ручек узором q; {x, D} — сдвиги: по профилям (сам q) или точные (patExact)
const patLen=(q,n,{x,D}=q)=>{const k=n>>1,lo=n>1?Math.min(0,x):0;return n===1?q.A.w:(n%2?Math.max(k*D+q.A.w,(k-1)*D+x+q.B.w):(k-1)*D+Math.max(q.A.w,x+q.B.w))-lo;};
/* длина по профилям чуть расходится с точной: у самого предела h (в 1,5 мм) узор сначала доводится до точного. Так обрезок «в обрез» принимает то, что на него ложится */
function patFits(q,n,h,gap){const l=patLen(q,n);if(l>h+1.5)return false;if(l<=h-1.5)return true;return patLen(q,n,n>1?patExact(q,gap):q)<=h+1e-6;}
// самые узкие из C [{len, h}]: от узкого к широкому, каждый следующий ниже прежних, до PAT.more мм от самого узкого
function patFront(C){const m=Math.min(...C.map(c=>c.len)),F=[];let hm=Infinity;for(const c of C.filter(c=>c.len<=m+PAT.more).sort((a,b)=>a.len-b.len||a.h-b.h))if(c.h<hm-1){F.push(c);hm=c.h;}return F;}
/* узоры для n ручек с контуром P на листе высотой h: [{len, h, lie, parts}] от узкого к широкому. parts — куски слева направо:
   {q, n, floors} — стоя в floors этажей, {q, n, lie: true} — стопка лёжа */
const BLOCKS=new Map();
function patternBlocks(P,n,h,gap,margin){const H=h-2*margin,{S,R}=patPairs(P,gap),key=[n,H].join(),memo=BLOCKS.get(R)||BLOCKS.set(R,new Map()).get(R);if(memo.has(key))return memo.get(key);
  // стоя и лёжа одним куском; лишние отсекаем сразу: шире лучшего на PAT.more уже не нужны
  const plain=n=>{let m=Infinity;const C=[],add=(len,hh,f)=>{if(len>m+PAT.more||hh>H+1e-6)return;if(len<m)m=len;const b=f();C.push({len,h:hh,lie:!!b.lie,parts:[b]});};
    if(n===1){for(const A of S){const q={A,B:A,x:0,dy:0,D:A.w,h:A.h};add(A.w,A.h,()=>({q,n,floors:1}));add(A.h,A.w,()=>({q,n,lie:true}));}return patFront(C);}
    for(const q of R){for(let f=1;f<=n&&f*(q.h+gap)-gap<=H;f++)add(patLen(q,Math.ceil(n/f)),f*(q.h+gap)-gap,()=>({q,n,floors:f}));
      if(q.h<=m+PAT.more&&patFits(q,n,H,gap))add(q.h,patLen(q,n),()=>({q,n,lie:true}));}
    if(!C.length)return [];const F=patFront(C);
    F.forEach(c=>{const p=c.parts[0],z=patExact(p.q,gap);if(p.lie)c.h=patLen(p.q,n,z);else c.len=patLen(p.q,Math.ceil(n/p.floors),z);});return patFront(F);};
  let C=plain(n);
  // полные стопки лёжа, остаток — чем у́же
  let cap=0;for(const q of R)while(patFits(q,cap+1,H,gap))cap++;
  if(cap>1&&n>cap){let q0=null;for(const q of R)if((!q0||q.h<q0.h)&&patFits(q,cap,H,gap))q0=q;
    for(let k=1;k*cap<=n&&k<=8;k++){const r=n-k*cap,full=Array.from({length:k},()=>({q:q0,n:cap,lie:true})),w=k*(q0.h+gap),top=patLen(q0,cap,patExact(q0,gap));
      if(!r)C.push({len:w-gap,h:top,lie:true,parts:full});else plain(r).slice(0,4).forEach(b=>C.push({len:w+b.len,h:Math.max(top,b.h),lie:true,parts:[...full,...b.parts]}));}}
  C=C.length?patFront(C):[];memo.set(key,C);return C;}
// сдвинуть контур Q вправо от x мелкими шагами, пока не станет не ближе gap ко всем контурам L; dy — его высота
function patClear(Q,x,dy,L,gap){const [,,w,h]=bbOf(Q),N=L.map(P=>({pts:P,bb:bbOf(P)}));for(let i=0;i<4000&&N.some(o=>tooClose(Q,w,h,x,dy,o,gap));i++)x+=.05;return x;}
// точные сдвиги узора {x, D}: x второй ручки и шаг пары D — по отдельности, иначе они растут вместе. Сам q не меняется: ответ не зависит от того, что считали раньше
function patExact(q,gap){if(q.ex)return q.ex;const A=q.A.pts,B=q.B.pts,sh=(P,x,y)=>P.map(p=>[p[0]+x,p[1]+y]),x=patClear(B,q.x-1.5,q.dy,[A],gap);
  const D=Math.max(patClear(A,q.D-1.5,0,[A,sh(B,x,q.dy)],gap),patClear(B,x+q.D-1.5,q.dy,[sh(B,x,q.dy)],gap)-x);return q.ex={x:x+1e-3,D:D+2e-3};}
// один кусок узора: детали items от (0, 0); пары раздвинуты на wide
function patPart({q,n,floors=1,lie},items,gap,wide){const {x,D}=n>1?patExact(q,gap):{x:0,D:0},per=lie?n:Math.ceil(n/floors),L=items.map((o,i)=>{const k=i%per,f=Math.floor(i/per),T=k%2?q.B:q.A;
    return layItem(o,orientAt(o.pts,false,T.c,T.s,(k>>1)*(D+wide)+(k%2?x:0),(k%2?q.dy:0)+f*(q.h+gap)));});
  const M=lie?L.map(i=>turnItem(i,1,0,0)):L,x0=Math.min(...M.map(i=>i.bb[0])),y0=Math.min(...M.map(i=>i.bb[1]));return M.map(i=>moveItem(i,-x0,-y0));}
// узор b ручками items от угла (margin, margin); каждая пара раздвинута на wide мм
function patternLay(b,items,gap,margin,wide=0){const out=[];let i=0,x=margin;for(const p of b.parts){const L=patPart(p,items.slice(i,i+p.n),gap,wide).map(o=>moveItem(o,x,margin));i+=p.n;out.push(...L);x=rightOf(L)+gap;}return out;}

/* разные ручки — стопками рядом, у каждого вида свой узор; порядок стопок (до трёх видов — все, больше — длинные первыми) и сдвиг по высоте перебираются,
   следующая стопка придвигается к прежним до зазора. handles — ручки заказа, w × h — лист. Итог [{len, L, rest, wider(wide)}] от узкого к широкому;
   все не влезли — раскладка с наибольшим числом ручек, остальные в rest; не влезла ни одна — пустой список */
function* stacksGen(handles,w,h,gap,margin){const Q=handleQueue(handles),W=w-2*margin,H=h-2*margin,st=PAT.st;
  const kinds=n=>{const M=new Map();Q.slice(0,n).forEach(o=>{if(!M.has(o.no))M.set(o.no,[]);M.get(o.no).push(o);});return [...M.values()];};
  const perms=A=>A.length<2?[A]:A.flatMap((a,i)=>perms([...A.slice(0,i),...A.slice(i+1)]).map(r=>[a,...r]));
  const prof=new Map(),edge=(b,A)=>{if(!prof.has(b)){const L=patternLay(b,A,gap,0);prof.set(b,{h:Math.max(...L.map(i=>i.bb[3])),w:rightOf(L),...patProfile(L.map(i=>i.pts),b.h+4,gap)});}return prof.get(b);};
  // ряды стопок для первых n ручек: [{len, h, seq: [{b, A, s, x}]}]
  const rows=function*(n){const K=kinds(n);if(!K.length)return [];const B=new Map(K.map(A=>[A,patternBlocks(A[0].pts,A.length,h,gap,margin)]));if([...B.values()].some(b=>!b.length))return [];
    if(K.length===1)return B.get(K[0]).map(b=>({len:b.len,h:b.h,seq:[{b,A:K[0],s:0,x:0}]}));const out=[],o=Math.ceil(gap/st)+1,N=Math.ceil(H/st)+2*o+1;
    for(const ord of K.length<=3?perms(K):[K]){let beam=[{len:0,h:0,far:new Float64Array(N).fill(-1e9),seq:[]}];
      for(const A of ord){const next=[];for(const p of beam)for(const b of B.get(A)){yield;const e=edge(b,A);let loc=null;
            for(let s=0;s*st+e.h<=H+1e-6;s+=PAT.shift/st){const x=Math.max(0,patDist(p,e,s)),len=Math.max(p.len,x+e.w),hh=Math.max(p.h,s*st+e.h);if(!loc||len<loc.len-.5||len<loc.len+.5&&hh<loc.h)loc={len,h:hh,s,x};}
            if(loc)next.push({p,b,A,...loc});}
        next.sort((a,b)=>a.len-b.len||a.h-b.h);beam=next.slice(0,PAT.beam).map(({p,b,A,len,h,s,x})=>{const e=edge(b,A),far=Float64Array.from(p.far);for(let j=0;j<e.far.length&&j+s<N;j++)if(e.far[j]>-1e8)far[j+s]=Math.max(far[j+s],e.far[j]+x);return {len,h,far,seq:[...p.seq,{b,A,s,x}]};});}
      out.push(...beam);}
    return out.length?patFront(out):[];};
  // точная раскладка ряда стопок
  const lay=(r,wide)=>{const L=[];let add=0;for(const {b,A,s,x} of r.seq){const P=patternLay(b,A,gap,0,wide).map(i=>moveItem(i,margin,margin+s*st));let d=0;if(L.length){d=x+add-1.5;while(d<5e3&&P.some(i=>{const N=L.filter(k=>k.bb[2]>i.bb[0]+d-gap),[a,y,a1,y1]=i.bb,q=i.pts.map(p=>[p[0]-a,p[1]-y]);return N.some(k=>tooClose(q,a1-a,y1-y,a+d,y,k,gap));}))d+=.1;}
      L.push(...P.map(i=>moveItem(i,d,0)));add+=wide*(b.parts.some(p=>!p.lie)?Math.ceil(b.parts.reduce((m,p)=>Math.max(m,p.lie?0:p.n/p.floors),0)/2):0);}
    const y0=Math.min(...L.map(i=>i.bb[1]))-margin,x0=Math.min(...L.map(i=>i.bb[0]))-margin;return L.map(i=>moveItem(i,-x0,-y0));};
  // ряды для первых k ручек, которые точно помещаются на лист
  const fits=function*(k){const out=[];for(const r of (yield* rows(k)))if(r.len<=W+1.5){yield;const L=lay(r,0),x=rightOf(L)-margin;if(x<=W+1e-6&&L.every(i=>i.bb[3]<=h-margin+1e-6))out.push({r,L,len:x});}return out;};
  let n=Q.length,R=[];
  R=yield* fits(n);if(!R.length){let lo=0,hi=n-1;while(lo<hi){const m=Math.ceil((lo+hi)/2);if((yield* fits(m)).length)lo=m;else hi=m-1;}n=lo;if(!n)return [];R=yield* fits(n);}
  return R.map(({r,L,len})=>({len,L,rest:Q.slice(n),wider:wide=>lay(r,wide)}));}

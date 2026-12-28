/* ---------- мелочь рядами (#307) — в рабочей рамке края (corner.js) ----------
   Свободное место — наибольшие прямоугольники над верхней кромкой лежащего и справа от него. В угол места ставится блок a × b одинаковых деталей,
   стоя или лёжа; лучший — тот, что полнее занимает место и меньше тянет полосу вправо. Проб много, у каждой своя добавка к оценке — хеш номера пробы
   (searchHash), Math.random и часов нет. Вдоль места числа точные: над двумя парами пластин свободно ровно 130 мм, и три ряда ушей занимают ровно 130 */
const FILL_ROUGH=8;   // неровная кромка — ступенями не мельче, мм, наружу: иначе мест сотни и проб в секунду мало
const FILL_E=1e-6;
// размеры мелкой детали лёжа и стоя: [{w, h, g}], g — поворот, °
function fillPoses(o){const b=bbOf(o.pts),w=b[2]-b[0],h=b[3]-b[1],P=[{w,h,g:0}];if(Math.abs(w-h)>FILL_E)P.push({w:h,h:w,g:90});return P;}
const rectIn=(a,b)=>a[0]>=b[0]-FILL_E&&a[1]>=b[1]-FILL_E&&a[2]<=b[2]+FILL_E&&a[3]<=b[3]+FILL_E;
// оставить места, куда влезает хоть одна из sizes, без вложенных друг в друга
function fillClean(R,sizes){const A=R.filter(r=>sizes.some(([w,h])=>r[2]-r[0]>=w-FILL_E&&r[3]-r[1]>=h-FILL_E));return A.filter((r,i)=>!A.some((q,j)=>j!==i&&rectIn(r,q)&&!(rectIn(q,r)&&i<j)));}
// кромка лежащего по оси a (0 — сверху по x, 1 — справа по y): в каждом миллиметре — первое свободное место, потом ступени [от, до, место]
function fillEdge(L,n,a,gap,margin){const E=new Float64Array(Math.max(0,Math.ceil(n))).fill(margin),b=1-a;
  for(const {pts} of L)for(let i=0;i<pts.length;i++){const p=pts[i],q=pts[i+1<pts.length?i+1:0],u0=Math.min(p[a],q[a]),u1=Math.max(p[a],q[a]),flat=u1-u0<1e-9,f=v=>flat?Math.max(p[b],q[b]):p[b]+(q[b]-p[b])*(v-p[a])/(q[a]-p[a]);
    for(let k=Math.max(0,Math.floor(u0-gap+FILL_E));k<Math.min(E.length,Math.ceil(u1+gap-FILL_E));k++){const v=Math.max(f(Math.min(u1,Math.max(u0,k-gap))),f(Math.max(u0,Math.min(u1,k+1+gap))))+gap;if(v>E[k])E[k]=v;}}
  const S=[];let lo=0,hi=0;for(let k=Math.floor(margin);k<E.length;k++){const s=S[S.length-1],v=E[k];if(s&&Math.max(hi,v)-Math.min(lo,v)<=FILL_ROUGH){hi=Math.max(hi,v);lo=Math.min(lo,v);s[1]=k+1;s[2]=hi;}else{S.push([Math.max(margin,k),k+1,v]);lo=hi=v;}}
  return S;}
// свободные места на листе w × h вокруг L: [[x0, y0, x1, y1]…]; sizes — [[ширина, высота]…] того, что класть
function fillFree(L,w,h,gap,margin,sizes){const xe=w-margin,ye=h-margin,R=[];
  for(const a of [0,1]){const n=a?ye:xe,e=a?xe:ye,S=fillEdge(L,n,a,gap,margin);S.forEach(([,,v],i)=>{let p=i,q=i;while(p&&S[p-1][2]<=v)p--;while(q+1<S.length&&S[q+1][2]<=v)q++;const u0=S[p][0],u1=q===S.length-1?n:S[q][1];if(v<e)R.push(a?[v,u0,e,u1]:[u0,v,u1,e]);});}
  return fillClean(R,sizes);}
// места R без блока b (с зазором вокруг)
function fillCut(R,b,gap,sizes){const x0=b[0]-gap,y0=b[1]-gap,x1=b[2]+gap,y1=b[3]+gap,E=FILL_E,out=[];let hit=false;for(const r of R){if(r[0]>=x1-E||r[2]<=x0+E||r[1]>=y1-E||r[3]<=y0+E){out.push(r);continue;}hit=true;
    if(x0>r[0]+E)out.push([r[0],r[1],x0,r[3]]);if(x1<r[2]-E)out.push([x1,r[1],r[2],r[3]]);if(y0>r[1]+E)out.push([r[0],r[1],r[2],y0]);if(y1<r[3]-E)out.push([r[0],y1,r[2],r[3]]);}
  return hit?fillClean(out,sizes):out;}
/* одна проба: K — виды мелочи [{n, poses}], R — свободные места, no — номер пробы. Итог {B: [{k, p, x, y, a, b}] — блоки, left — сколько не легло} */
function fillTry(K,R,no,gap){const left=K.map(k=>k.n),B=[],E=FILL_E,lam=searchHash(no,1,1)*2,noise=no<4?0:searchHash(no,2,1)*.5,pow=searchHash(no,3,1),fillH=no%2?.3:.8*searchHash(no,4,1),sizes=()=>K.flatMap((k,i)=>left[i]?k.poses.map(p=>[p.w,p.h]):[]);
  for(let step=1;left.some(n=>n>0);step++){let c=null;
    for(let ri=0;ri<R.length;ri++){const r=R[ri],rw=r[2]-r[0],rh=r[3]-r[1];for(let k=0;k<K.length;k++)if(left[k])for(let pi=0;pi<K[k].poses.length;pi++){const {w,h}=K[k].poses[pi],n=left[k],nx=Math.floor((rw+gap+E)/(w+gap)),ny=Math.floor((rh+gap+E)/(h+gap));if(!nx||!ny)continue;
        const O=nx*ny<=n?[[nx,ny]]:[[Math.floor(n/ny),ny],[nx,Math.floor(n/nx)],[1,Math.min(n,ny)],[Math.min(n,nx),1]];if(nx*ny<=n&&nx>1)O.push([1,ny]);
        for(const [a,b] of O){if(!a||!b)continue;const bw=a*(w+gap)-gap,bh=b*(h+gap)-gap,use=a*b*w*h/((bw+gap)*(rh+gap)),cost=-use*(1+pow)+lam*(r[0]+bw)/2500-fillH*bh/rh+(noise?noise*searchHash(no,step*97+ri,(k*2+pi)*7+a*31+b):0);if(!c||cost<c.cost-1e-12)c={cost,r,k,p:K[k].poses[pi],a,b,bw,bh};}}}
    if(!c)break;const {r,k,p,a,b,bw,bh}=c;B.push({k,p,x:r[0],y:r[1],a,b});left[k]-=a*b;R=fillCut(R,[r[0],r[1],r[0]+bw,r[1]+bh],gap,sizes());}
  return {B,left:left.reduce((s,n)=>s+n,0),right:B.reduce((m,{p,x,a})=>Math.max(m,x+a*(p.w+gap)-gap),0)};}
/* мелочь small рядами вокруг L на листе w × h, самая узкая полоса за tries проб. Итог {L — всё вместе, rest — что не вошло, strip — полоса с отступом};
   не вошло всё — раскладка, где больше всего легло. Нашлась полоса — дальше ищем только у́же */
function* fillGen(L,small,w,h,gap,margin,tries){const K=smallKinds(small).map(A=>({A,n:A.length,poses:fillPoses(A[0])})),sizes=K.flatMap(k=>k.poses.map(p=>[p.w,p.h])),base=Math.ceil(rightOf(L)+margin-FILL_E);
  if(!small.length)return {L,rest:[],strip:base};let X=w,F=fillFree(L,X,h,gap,margin,sizes),best=null;
  for(let no=1;no<=tries;no++){if(no%8===1)yield;const r=fillTry(K,F,no,gap);
    if(r.left){if(!best||r.left<best.left)best=r;continue;}
    best={...r,strip:Math.max(base,Math.ceil(r.right+margin-FILL_E))};if(best.strip<=base)break;X=Math.min(X,best.strip)-1;F=fillFree(L,X,h,gap,margin,sizes);}
  const S=[...L],Q=K.map(k=>[...k.A]);best.B.forEach(({k,p,x,y,a,b})=>{for(let i=0;i<a;i++)for(let j=0;j<b;j++){const o=Q[k].shift();S.push(layItem(o,orientAt(o.pts,false,Math.cos(deg(p.g)),Math.sin(deg(p.g)),x+i*(p.w+gap),y+j*(p.h+gap))));}});
  return {L:S,rest:Q.flat(),strip:best.strip||Math.ceil(Math.max(rightOf(S)+margin,base)-FILL_E)};}

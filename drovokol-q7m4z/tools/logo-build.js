// лого LOFT KAVERLAND со значком → готовые контуры прорезей в js/logo.js: node drovokol-q7m4z/tools/logo-build.js
// Осевые линии и места — из черновика лого (.superpowers/drovokol-logo/logo.js: GL, word, icon), разрывы-перемычки BR = 2,2 мм.
// Прорезь линии = «капсула»: полоса шириной sw с полукруглыми концами. Здесь капсула = прямоугольник на каждый отрезок + круг на каждую вершину
// (круг — описанный многоугольник, шаг 15°: прорезь не уже sw). Контур группы связанных линий — объединение капсул:
// границы режутся в точках пересечения, куски внутри других фигур выбрасываются, остальные сшиваются в петли.
// У группы ровно одна петля, иначе ошибка: внутренняя петля — кусок металла, который вывалится. Перемычки между группами ≥ BR_MIN, иначе ошибка.
const fs=require('fs'),OUT=__dirname+'/../js/logo.js';
const BR=2.2,BR_MIN=2,DISK_STEP=15,DISK_PHASE=3.7,ROUND=100;   // перемычка в разрыве, мин. перемычка, шаг круга (°), сдвиг круга (°): касания не совпадают с осями; координаты до 0,01

/* ---------- осевые линии (как в черновике) ---------- */
const arc=(cx,cy,rx,ry,a0,a1,n=14)=>Array.from({length:n+1},(_,i)=>{const a=(a0+(a1-a0)*i/n)*Math.PI/180;return [cx+rx*Math.cos(a),cy+ry*Math.sin(a)];});
// буквы: (w, h, G) → ломаные в координатах буквы; G — разрыв по осям = прорезь + перемычка. у A перекладина на .35h и разрыв посередине верхней части правой ноги — иначе вывалится треугольник
// отличия от черновика ради перемычек ≥ 2: у R ножка начинается не ближе G к стойке, у D дуга — не ближе G (в черновике 1,7 и 1,9 мм), край буквы тот же
const GL={
  L:(w,h)=>[[[0,h],[0,0],[w,0]]],
  O:(w,h,G)=>{const r=w/2,d=G/2;return [[[0,h/2+d],...arc(r,h-r,r,r,180,0),[w,h/2+d]],[[0,h/2-d],...arc(r,r,r,r,180,360),[w,h/2-d]]];},
  F:(w,h)=>[[[0,0],[0,h],[w,h]],[[0,h/2],[w*.8,h/2]]],
  T:(w,h)=>[[[0,h],[w,h]],[[w/2,h],[w/2,0]]],
  K:(w,h)=>[[[0,0],[0,h]],[[w,h],[w*.12,h/2],[w,0]]],
  A:(w,h,G)=>{const at=t=>[w/2+w/2*t,h*(1-t)],d=G/2/Math.hypot(w/2,h),m=.325,x=w*.175;return [[[0,0],[w/2,h],at(m-d)],[at(m+d),[w,0]],[[x,h*.35],[w-x,h*.35]]];},
  V:(w,h)=>[[[0,h],[w/2,0],[w,h]]],
  E:(w,h)=>[[[w,h],[0,h],[0,0],[w,0]],[[0,h/2],[w*.8,h/2]]],
  R:(w,h,G)=>{const r=h*.25,x=w-r;return [[[0,0],[0,h]],[[G,h],...arc(x,h-r,r,r,90,-90),[G,h/2]],[[Math.max(x-.5,G),h/2],[w,0]]];},
  N:(w,h)=>[[[0,0],[0,h],[w,0],[w,h]]],
  D:(w,h,G)=>{const cx=Math.max(w*.52,G);return [[[0,0],[0,h]],[[G,h],...arc(cx,h/2,w-cx,h/2,90,-90),[G,0]]];}};
// слово сверху вниз, буквы стоят прямо: cx — середина строки, top и bot — верх первой и низ последней буквы, h × w — буква по осям; каждая буква — своя группа
function word(t,cx,top,bot,h,w,sw){const G=sw+BR,p=(top-bot-h)/(t.length-1);
  return [...t].flatMap((ch,i)=>ch===' '?[]:[GL[ch](w,h,G).map(L=>({sw,pts:L.map(([x,y])=>[cx-w/2+x,top-i*p-h+y])}))]);}
// значок 1 в 1: узлы сняты с картинки (×5); третье число ребра — где разрыв-перемычка (доля длины)
const N={a:[221,632],b:[221,148],c:[465,35],d:[465,540],e:[648,619],f:[648,165],g:[868,265],h:[868,590],S:[868,715],x:[733,656],m:[648,695],F:[644,822],n:[275,656],p:[275,785],q:[490,885],r:[490,753],t:[419,721]};
const EDGES=[['a','b',.5],['b','c'],['c','d',.5],['a','d',.5],['e','f',.5],['f','g'],['g','h',.5],['h','S',.5],['h','x'],['x','m'],['m','F'],['S','F',.5],
  ['d','e',.5],['e','x'],['x','S'],['a','n'],['n','t'],['t','r'],['r','F',.5],['t','e',.5],['p','t'],['n','p',.5],['p','q',.5],['q','F',.5],['r','q']];
const ISW=2;   // прорезь значка, мм
function icon(cx,y0,w){const k=w/(868-221),P=v=>[cx+(N[v][0]-544.5)*k,y0+(885-N[v][1])*k],out=[];
  EDGES.forEach(([u,v,g])=>{const A=P(u),B=P(v),l=Math.hypot(B[0]-A[0],B[1]-A[1]),at=t=>[A[0]+(B[0]-A[0])*t,A[1]+(B[1]-A[1])*t];
    if(g==null)out.push([A,B]);else{const d=(ISW+BR)/2/l;out.push([A,at(g-d)],[at(g+d),B]);}});
  return out.map(pts=>({sw:ISW,pts}));}

/* ---------- геометрия ---------- */
const ptSegD=(p,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],l=dx*dx+dy*dy||1,t=Math.max(0,Math.min(1,((p[0]-a[0])*dx+(p[1]-a[1])*dy)/l));return Math.hypot(p[0]-a[0]-t*dx,p[1]-a[1]-t*dy);};
const orient=(p,q,r)=>(q[0]-p[0])*(r[1]-p[1])-(q[1]-p[1])*(r[0]-p[0]);
const cross=(a,b,c,d)=>Math.sign(orient(a,b,c))*Math.sign(orient(a,b,d))<0&&Math.sign(orient(c,d,a))*Math.sign(orient(c,d,b))<0;
const segD=(a,b,c,d)=>cross(a,b,c,d)?0:Math.min(ptSegD(a,c,d),ptSegD(b,c,d),ptSegD(c,a,b),ptSegD(d,a,b));
const inPoly=(p,P)=>{let c=false;for(let i=0,j=P.length-1;i<P.length;j=i++){const a=P[i],b=P[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])c=!c;}return c;};
const polyD=(p,P)=>P.reduce((m,a,i)=>Math.min(m,ptSegD(p,a,P[(i+1)%P.length])),Infinity);
const areaS=P=>P.reduce((s,p,i)=>{const q=P[(i+1)%P.length];return s+p[0]*q[1]-q[0]*p[1];},0)/2;
const segs=L=>L.pts.slice(1).map((b,i)=>[L.pts[i],b]);
const lineGap=(A,B)=>Math.min(...segs(A).flatMap(([a,b])=>segs(B).map(([c,d])=>segD(a,b,c,d))))-(A.sw+B.sw)/2;
const polyGap=(A,B)=>{let d=Infinity;A.forEach((a,i)=>{const a2=A[(i+1)%A.length];B.forEach((b,j)=>{const b2=B[(j+1)%B.length];d=Math.min(d,segD(a,a2,b,b2));});});return inPoly(A[0],B)||inPoly(B[0],A)?0:d;};

// фигуры линии: прямоугольник на отрезок и круг на вершину, все против часовой
function shapes(lines){const out=[],seen=new Set(),cr=DISK_STEP/2*Math.PI/180;
  lines.forEach(L=>{const r=L.sw/2;segs(L).forEach(([a,b])=>{const l=Math.hypot(b[0]-a[0],b[1]-a[1]),n=[-(b[1]-a[1])/l*r,(b[0]-a[0])/l*r];
      out.push([[a[0]-n[0],a[1]-n[1]],[b[0]-n[0],b[1]-n[1]],[b[0]+n[0],b[1]+n[1]],[a[0]+n[0],a[1]+n[1]]]);});
    L.pts.forEach(p=>{const k=p.map(v=>v.toFixed(6)).join()+','+r;if(seen.has(k))return;seen.add(k);
      out.push(Array.from({length:360/DISK_STEP},(_,i)=>{const a=(DISK_PHASE+i*DISK_STEP)*Math.PI/180;return [p[0]+r/Math.cos(cr)*Math.cos(a),p[1]+r/Math.cos(cr)*Math.sin(a)];}));});});
  return out;}
// объединение фигур группы → петли (каждая — против часовой снаружи, по часовой у дыры)
function union(S){const E=[];S.forEach((P,s)=>P.forEach((a,i)=>E.push({s,a,b:P[(i+1)%P.length],cut:[]})));
  const bb=E.map(e=>[Math.min(e.a[0],e.b[0]),Math.min(e.a[1],e.b[1]),Math.max(e.a[0],e.b[0]),Math.max(e.a[1],e.b[1])]);
  for(let i=0;i<E.length;i++)for(let j=i+1;j<E.length;j++){const e=E[i],f=E[j],u=bb[i],v=bb[j];
    if(e.s===f.s||u[0]>v[2]||v[0]>u[2]||u[1]>v[3]||v[1]>u[3]||!cross(e.a,e.b,f.a,f.b))continue;
    const d1=orient(f.a,f.b,e.a),d2=orient(f.a,f.b,e.b),t=d1/(d1-d2),p=[e.a[0]+(e.b[0]-e.a[0])*t,e.a[1]+(e.b[1]-e.a[1])*t],
      l2=(f.b[0]-f.a[0])**2+(f.b[1]-f.a[1])**2,u2=((p[0]-f.a[0])*(f.b[0]-f.a[0])+(p[1]-f.a[1])*(f.b[1]-f.a[1]))/l2;
    e.cut.push([t,p]);f.cut.push([u2,p]);}
  const key=p=>p[0]+','+p[1],out=new Map();let n=0;
  E.forEach(e=>{const pts=[e.a,...e.cut.sort((x,y)=>x[0]-y[0]).map(c=>c[1]),e.b];
    for(let i=0;i+1<pts.length;i++){const a=pts[i],b=pts[i+1],m=[(a[0]+b[0])/2,(a[1]+b[1])/2];
      if(S.some((P,s)=>s!==e.s&&inPoly(m,P)&&polyD(m,P)>1e-9))continue;
      if(S.some((P,s)=>s!==e.s&&polyD(m,P)<=1e-9))throw new Error(`край совпал с краем другой фигуры у (${m.map(v=>v.toFixed(3))}): поменяйте DISK_PHASE`);
      const k=key(a);if(!out.has(k))out.set(k,[]);out.get(k).push({a,b,used:false});n++;}});
  const loops=[];out.forEach(L=>L.forEach(st=>{if(st.used)return;const loop=[];let e=st;
    while(!e.used){e.used=true;loop.push(e.a);const nx=(out.get(key(e.b))||[]).filter(q=>!q.used);
      if(nx.length>1)throw new Error(`развилка контура у (${e.b.map(v=>v.toFixed(3))})`);if(!nx.length){if(key(e.b)!==key(st.a))throw new Error('контур не замкнулся');break;}e=nx[0];}
    loops.push(loop);}));
  return loops;}
// петля → до 0,01 мм: без повторов и без точек на прямой (отклонение < 0,003); проверка самопересечений
function tidy(P){let Q=P.map(p=>p.map(v=>Math.round(v*ROUND)/ROUND+0));
  for(let ch=true;ch;){ch=false;const R=[];Q.forEach((p,i)=>{const a=R.length?R[R.length-1]:Q[Q.length-1],b=Q[(i+1)%Q.length];
      if((p[0]===a[0]&&p[1]===a[1])||ptSegD(p,a,b)<.003){ch=true;return;}R.push(p);});Q=R;}
  for(let i=0;i<Q.length;i++)for(let j=i+2;j<Q.length;j++){if(i===0&&j===Q.length-1)continue;if(cross(Q[i],Q[(i+1)%Q.length],Q[j],Q[(j+1)%Q.length]))throw new Error(`самопересечение контура у (${Q[i]})`);}
  return Q;}
// группы связанных линий (капсулы перекрываются) → по одному контуру; совпадающие соседние точки линии убираются
function cutsOf(lines,name){lines=lines.map(L=>({...L,pts:L.pts.filter((p,i)=>!i||Math.hypot(p[0]-L.pts[i-1][0],p[1]-L.pts[i-1][1])>1e-9)}));const g=lines.map((_,i)=>i),f=i=>g[i]===i?i:(g[i]=f(g[i]));
  lines.forEach((A,i)=>lines.forEach((B,j)=>{if(j>i&&lineGap(A,B)<0)g[f(i)]=f(j);}));
  const G=new Map();lines.forEach((L,i)=>{const r=f(i);if(!G.has(r))G.set(r,[]);G.get(r).push(L);});
  return [...G.values()].map((ls,k)=>{const loops=union(shapes(ls));
    if(loops.length!==1)throw new Error(`${name}, группа ${k+1}: петель ${loops.length} — внутри прорези кусок металла, который вывалится`);
    const P=tidy(loops[0]);if(areaS(P)<=0)throw new Error(`${name}, группа ${k+1}: контур по часовой`);return P;});}

/* ---------- сборка: левая (стена при x = 0), правая — сдвиг, не зеркало ---------- */
const TEXT='LOFT KAVERLAND',CH=[...TEXT].filter(c=>c!==' '),
  letters=word(TEXT,21,362,112,13,8,2).map((ls,i)=>({ls,name:CH[i]+' №'+(i+1)})),
  named=[...letters.flatMap(({ls,name})=>cutsOf(ls,name).map(P=>({P,name}))),...cutsOf(icon(35,13,37.5),'значок').map(P=>({P,name:'значок'}))],
  textL=named.filter(c=>c.name!=='значок').map(c=>c.P),iconL=named.filter(c=>c.name==='значок').map(c=>c.P),all=named.map(c=>c.P),thin=[];
all.forEach((A,i)=>all.forEach((B,j)=>{if(j<=i)return;const d=polyGap(A,B);if(d<BR_MIN-1e-9)thin.push(`${d.toFixed(2)} мм: ${named[i].name} №${i+1} — ${named[j].name} №${j+1}`);}));
if(thin.length)throw new Error(`перемычки тоньше ${BR_MIN} мм:\n`+thin.join('\n'));
const sh=(C,dx)=>C.map(P=>P.map(([x,y])=>[Math.round((x+dx)*ROUND)/ROUND+0,y]));
const LOGO={L:{text:textL,icon:iconL},R:{text:sh(textL,58),icon:sh(iconL,30)}};   // правая: стена при x = 100, середина строки 79 (= 100 − 21), значка 65 (= 100 − 35)
const js=C=>'[\n'+C.map(P=>'  '+JSON.stringify(P)).join(',\n')+']';
fs.writeFileSync(OUT,`/* ---------- лого LOFT KAVERLAND со значком: готовые контуры прорезей, мм ----------
   Собрано tools/logo-build.js — руками не править. Контур [[x, y]…] против часовой, в координатах пластины своей стороны, вид снаружи:
   у R стена при x = 100, у L — при x = 0. На правой текст и значок сдвинуты, не зеркальны: читаются одинаково. */
const LOGO={L:{text:${js(LOGO.L.text)},\nicon:${js(LOGO.L.icon)}},\nR:{text:${js(LOGO.R.text)},\nicon:${js(LOGO.R.icon)}}};
`);
console.log(`js/logo.js: букв ${textL.length} прорезей, значок ${iconL.length}, точек ${all.reduce((s,P)=>s+P.length,0)}`);

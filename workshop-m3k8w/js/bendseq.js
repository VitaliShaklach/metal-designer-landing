/* ---------- #234 гибка на столе: порядок гибки без помех (край стола, дощечка сверху по линии, две струбцины) ----------
   Заготовка — дерево деталей (стыки b.bends), не обязательно цепочка. На шаге гнём один стык: одна сторона от линии ещё совсем плоская — лежит на столе,
   линия сгиба по краю стола, сверху по линии дощечка, её прижимают две струбцины; другая сторона свисает — её гнут руками.
   Уже согнутое не должно упираться в стол и в дощечку — ни до сгиба, ни на полпути, ни после.
   Местная система шага: x — вдоль линии (0 — середина), y — от края стола (стол при y < 0), z — вверх (sg = −1 — заготовка перевёрнута).
   Помеха — точка свисающей стороны внутри стола (−40 < z < −1 при y < −6, у самой кромки запас) или внутри дощечки (1 < z < 22, −45 < y < −6, |x| < длины линии / 2).
   Порядок — одна функция (bendSeq): из неё номера линий на картах, чертежах, гравировке и в инструкции «Гибка на столе» (bendSeqApply); поза шага — bendPose / bendStepScene (и для #235) */
const BSEQ={table:40,board:22,deep:45,edge:6,tol:1,grid:8,dp:12000,ms:4000};   // grid — шаг точек проверки, мм; dp — точный перебор, пока шагов ≤ dp, иначе лучом; ms — время на всю фигуру
// поворот вокруг оси (точка A, единичный u) на угол f — аффинно {m: 3 × 3 по строкам, t}; композиция и применение к точке
const bsRotA=(A,u,f)=>{const c=Math.cos(f),s=Math.sin(f),C=1-c,[x,y,z]=u,m=[c+x*x*C,x*y*C-z*s,x*z*C+y*s,y*x*C+z*s,c+y*y*C,y*z*C-x*s,z*x*C-y*s,z*y*C+x*s,c+z*z*C];
  return {m,t:[A[0]-(m[0]*A[0]+m[1]*A[1]+m[2]*A[2]),A[1]-(m[3]*A[0]+m[4]*A[1]+m[5]*A[2]),A[2]-(m[6]*A[0]+m[7]*A[1]+m[8]*A[2])]};};
const bsMul=(P,Q)=>{const a=P.m,b=Q.m,m=[];for(let r=0;r<3;r++)for(let c=0;c<3;c++)m.push(a[r*3]*b[c]+a[r*3+1]*b[3+c]+a[r*3+2]*b[6+c]);return {m,t:[0,1,2].map(r=>a[r*3]*Q.t[0]+a[r*3+1]*Q.t[1]+a[r*3+2]*Q.t[2]+P.t[r])};};
const bsAp=(T,q)=>{const m=T.m;return [m[0]*q[0]+m[1]*q[1]+m[2]*q[2]+T.t[0],m[3]*q[0]+m[4]*q[1]+m[5]*q[2]+T.t[1],m[6]*q[0]+m[7]*q[1]+m[8]*q[2]+T.t[2]];};
const BS_I={m:[1,0,0,0,1,0,0,0,1],t:[0,0,0]};
/* поза заготовки: деталь root — на месте (как на модели), стыки из bent — согнуты как на модели, остальные разогнуты в плоскость родителя; half — {id, t}: стык id согнут на долю t.
   → Map деталь → аффинное {m, t} (точка в позе — bsAp) */
function bendPose(b,R,V,J,root,bent,half){const T=new Map([[root,BS_I]]),N=new Map(b.parts.map(p=>[p,[]]));b.bends.forEach(id=>{const j=J[id];N.get(j.p).push(j);N.get(j.q).push(j);});
  for(const Q=[root];Q.length;){const p=Q.shift(),tp=T.get(p);N.get(p).forEach(j=>{const ch=j.p===p?j.q:j.p;if(T.has(ch))return;Q.push(ch);const A=V[j.A],u=V3.norm(V3.sub(V[j.B],A)),nc=R.parts[ch].n,np=R.parts[p].n,f0=Math.atan2(V3.dot(V3.cross(nc,np),u),V3.dot(nc,np));
    const f=half&&half.id===j.id?f0*(1-half.t):bent.has(j.id)?0:f0;T.set(ch,f?bsMul(tp,bsRotA(A,u,f)):tp);});}
  return T;}
// точки проверки детали: вершины, стороны и сетка внутри с шагом g мм (в 3D, как на модели)
function bendSamples(P,V,g){const o=V[P.full[0]],n=P.n;let u=Math.abs(n[0])<.9?[1,0,0]:[0,1,0];u=V3.norm(V3.sub(u,V3.mul(n,V3.dot(u,n))));const w=V3.cross(n,u),F=P.full.map(i=>{const d=V3.sub(V[i],o);return [V3.dot(d,u),V3.dot(d,w)];}),out=[];
  const to=p=>V3.add(o,V3.add(V3.mul(u,p[0]),V3.mul(w,p[1])));F.forEach((a,i)=>{const b=F[(i+1)%F.length],k=Math.max(1,Math.ceil(Math.hypot(b[0]-a[0],b[1]-a[1])/g));for(let s=0;s<k;s++)out.push(to([a[0]+(b[0]-a[0])*s/k,a[1]+(b[1]-a[1])*s/k]));});
  const xs=F.map(p=>p[0]),ys=F.map(p=>p[1]);for(let x=Math.min(...xs)+g/2;x<Math.max(...xs);x+=g)for(let y=Math.min(...ys)+g/2;y<Math.max(...ys);y+=g)if(inPoly([x,y],F))out.push(to([x,y]));
  return out;}
// заготовка → всё, что нужно перебору: стыки по номерам, стороны от каждого стыка, стыки внутри стороны (маской), точки деталей
function bendSeqCtx(b,R,V,J,o){o=Object.assign({},BSEQ,o||{});const n=b.bends.length,ix=new Map(b.bends.map((id,i)=>[id,i])),S=new Map(b.parts.map(pi=>[pi,bendSamples(R.parts[pi],V,o.grid)]));
  const side=b.bends.map(id=>{const u=new Map(b.parts.map(p=>[p,p])),f=p=>u.get(p)===p?p:f(u.get(p));b.bends.forEach(k=>{if(k!==id)u.set(f(J[k].p),f(J[k].q));});const j=J[id],A=b.parts.filter(p=>f(p)===f(j.p)),B=b.parts.filter(p=>f(p)!==f(j.p));
    const m=X=>{const s=new Set(X);let r=0;b.bends.forEach((k,i)=>{if(s.has(J[k].p)&&s.has(J[k].q))r|=1<<i;});return r;};return [{parts:A,root:j.p,mask:m(A)},{parts:B,root:j.q,mask:m(B)}];});
  return {b,R,V,J,o,n,ix,S,side,area:p=>R.parts[p].area||0};}
// местная система шага: стык j у края стола, root — на столе
function bendFrame(C,j,root){const {R,V}=C,A=V[j.A],B=V[j.B],M=V3.mul(V3.add(A,B),.5),x=V3.norm(V3.sub(B,A)),P=R.parts[root],c=V3.sub(P.full.reduce((s,i)=>V3.add(s,V[i]),[0,0,0]).map(v=>v/P.full.length),M);
  const y=V3.mul(V3.norm(V3.sub(c,V3.mul(x,V3.dot(c,x)))),-1),z=V3.cross(x,y);const Fa={m:[...x,...y,...z],t:[-V3.dot(M,x),-V3.dot(M,y),-V3.dot(M,z)]};return {M,x,y,z,L:V3.len(V3.sub(B,A)),A:Fa,loc:q=>bsAp(Fa,q)};}
// сколько точек свисающей стороны в столе и в дощечке (по позам до, на полпути, после); sg — заготовка как есть или перевёрнута
function bendHits(C,mask,i,s){const {b,J,o}=C,j=J[b.bends[i]],sd=C.side[i][s],mv=C.side[i][1-s].parts,bent=new Set(b.bends.filter((_,k)=>mask>>k&1)),F=bendFrame(C,j,sd.root),h=[0,0];
  [0,.5,1].forEach(t=>{const T=bendPose(b,C.R,C.V,J,sd.root,bent,{id:j.id,t});mv.forEach(pi=>{const f=bsMul(F.A,T.get(pi));C.S.get(pi).forEach(q=>{const [x,y,z]=bsAp(f,q);if(y>=-o.edge)return;
    [1,-1].forEach((sg,k)=>{const zz=z*sg;if(zz<-o.tol&&zz>-o.table||zz>o.tol&&zz<o.board&&y>-o.deep&&Math.abs(x)<F.L/2)h[k]++;});});});});
  return h;}
// шаг: гнём стык i, когда согнуты стыки mask → лучшая сторона на столе и переворот {s, sg, hit, mv — площадь свисающей стороны}; ни одна сторона не плоская → null
function bendStepCost(C,mask,i){const key=mask*64+i;C.memo=C.memo||new Map();if(C.memo.has(key))return C.memo.get(key);let best=null;C.evals=(C.evals||0)+1;
  for(const s of [0,1]){const sd=C.side[i][s];if(mask&sd.mask)continue;const h=bendHits(C,mask,i,s),mv=C.side[i][1-s].parts.reduce((a,p)=>a+C.area(p),0);
    [0,1].forEach(k=>{const c={s,sg:k?-1:1,hit:h[k],mv};if(!best||c.hit<best.hit||c.hit===best.hit&&(c.mv<best.mv-1e-6||Math.abs(c.mv-best.mv)<=1e-6&&c.sg>best.sg))best=c;});}
  C.memo.set(key,best);return best;}
const bsCost=c=>c.hit*1e9+c.mv;   // сначала помехи, потом меньше гнуть руками (свисающая сторона легче)
// шаги в подробности: какие детали на столе, какие свисают, гравировка сверху или снизу, свисающее идёт вверх или вниз
function bendSeqSteps(C,order){let mask=0;return order.map((i,k)=>{const r=bendStepCost(C,mask,i);if(!r)return null;const j=C.J[C.b.bends[i]],sd=C.side[i][r.s],F=bendFrame(C,j,sd.root),nz=V3.dot(C.R.parts[sd.root].n,F.z)*r.sg;
    const T=bendPose(C.b,C.R,C.V,C.J,sd.root,new Set(C.b.bends.filter((_,m)=>mask>>m&1||m===i))),mv=C.side[i][1-r.s].parts,zs=mv.flatMap(pi=>C.S.get(pi).map(q=>F.loc(bsAp(T.get(pi),q))[2]*r.sg)),up=zs.reduce((a,z)=>a+z,0)>0;
    mask|=1<<i;return {k:k+1,id:j.id,clamp:sd.parts.slice(),move:mv.slice(),root:sd.root,sg:r.sg,hit:r.hit,engrUp:nz<0,up};});}
/* порядок гибки заготовки b: точный перебор по наборам согнутых стыков (пока стыков немного), иначе лучом (8 лучших продолжений). o.order — не искать, оценить этот порядок (id стыков).
   → {steps: [{k, id, clamp, move, root, sg, hit, engrUp — гравировка сверху, up — свисающее идёт вверх}], hit — точек с помехой всего, ok — без помех, full — перебор полный} */
function bendSeq(b,R,V,J,o){const C=bendSeqCtx(b,R,V,J,o),n=C.n,all=(1<<n)-1;if(!n)return {steps:[],hit:0,ok:true,full:true};let ord=null,full=true;
  if(o&&o.order){ord=o.order.map(id=>C.ix.get(id));if(ord.some(i=>i==null)||new Set(ord).size!==n)return null;}
  else if(n<=12&&(1<<n)*n<=C.o.dp&&!(o&&o.quick)){const F=new Map([[all,{c:0,i:-1}]]),f=m=>{if(F.has(m))return F.get(m);let best={c:Infinity,i:-1};for(let i=0;i<n;i++){if(m>>i&1)continue;const r=bendStepCost(C,m,i);if(!r)continue;const t=bsCost(r)+f(m|1<<i).c;if(t<best.c)best={c:t,i};}F.set(m,best);return best;};
    f(0);ord=[];for(let m=0;m!==all;){const i=F.get(m).i;if(i<0)break;ord.push(i);m|=1<<i;}}
  // луч: тупик (обе стороны каждого оставшегося стыка уже с согнутым) не берём — проверка только по маскам, без геометрии
  else{full=false;const W=o&&o.quick?1:8,LV=new Map(),live=m=>{if(m===all)return true;if(LV.has(m))return LV.get(m);let r=false;for(let i=0;i<n&&!r;i++)if(!(m>>i&1)&&C.side[i].some(sd=>!(m&sd.mask))&&live(m|1<<i))r=true;LV.set(m,r);return r;};
    let L=[{m:0,c:0,ord:[]}];for(let s=0;s<n;s++){const X=[];L.forEach(e=>{for(let i=0;i<n;i++){if(e.m>>i&1||!live(e.m|1<<i))continue;const r=bendStepCost(C,e.m,i);if(r)X.push({m:e.m|1<<i,c:e.c+bsCost(r),ord:e.ord.concat(i)});}});
      const seen=new Set();L=X.sort((a,b)=>a.c-b.c||(a.ord.join()<b.ord.join()?-1:1)).filter(e=>!seen.has(e.m)&&seen.add(e.m)).slice(0,W);}ord=L[0].ord;}
  const steps=bendSeqSteps(C,ord);if(steps.some(s=>!s))return null;const hit=steps.reduce((a,s)=>a+s.hit,0);return {steps,hit,ok:hit===0,full};}
// оценить заданный порядок (id стыков) — для зеркальной заготовки и проверок
function bendSeqEval(b,R,V,J,order,o){return bendSeq(b,R,V,J,Object.assign({},o,{order}));}
/* порядок всем заготовкам: номера линий (l.k) и b.order — по нему, b.seq — шаги. Зеркальная (Г3.1) — порядок основной через зеркальные стыки (mate), не вышло — свой перебор.
   Вызывать после blankNumbers и до blankTwins. Перебор помнится по геометрии (V и детали со стыками), o.fresh — не брать из памяти; время на фигуру — BSEQ.ms, дальше — быстро (жадно) */
const BSEQ_MEMO=new Map();
function bendSeqApply(BL,R,V,J,o){o=o||{};const t0=Date.now(),ms=o.ms||BSEQ.ms;if(BSEQ_MEMO.get('V')!==V){BSEQ_MEMO.clear();BSEQ_MEMO.set('V',V);}const byNo=new Map(BL.map(b=>[b.no,b]));
  const put=(b,s)=>{b.seq=s;const k=new Map(s.steps.map(x=>[x.id,x.k]));b.lines.forEach(l=>{if(k.has(l.id))l.k=k.get(l.id);});b.lines.sort((x,y)=>x.k-y.k);b.order=s.steps.map(x=>x.id);};
  const find=b=>{const key=b.parts.slice().sort((x,y)=>x-y).join()+'|'+b.bends.slice().sort((x,y)=>x-y).join();if(!o.fresh&&BSEQ_MEMO.has(key))return BSEQ_MEMO.get(key);const s=bendSeq(b,R,V,J,Date.now()-t0>ms?{quick:true}:null);BSEQ_MEMO.set(key,s);return s;};
  BL.filter(b=>!(b.no%1)||!byNo.has(Math.floor(b.no))).forEach(b=>put(b,find(b)));
  BL.filter(b=>b.no%1&&byNo.has(Math.floor(b.no))).forEach(b=>{const m=byNo.get(Math.floor(b.no)),ord=m.seq.steps.map(x=>J[x.id].mate),s=ord.every(id=>b.bends.includes(id))?bendSeqEval(b,R,V,J,ord):null;put(b,s||find(b));});}
/* сцена шага k (1…) для картинки: детали в позе — до сгиба (after = false) или после, в осях стола: [x, y, z], z — вверх, стол при y < 0.
   → {L — длина линии, k, id, parts: [{pi, move, P — вершины детали}]} */
function bendStepScene(b,R,V,J,k,after){const s=b.seq&&b.seq.steps[k-1];if(!s)return null;const C={R,V},j=J[s.id],F=bendFrame(C,j,s.root),done=new Set(b.seq.steps.slice(0,after?k:k-1).map(x=>x.id)),T=bendPose(b,R,V,J,s.root,done),mv=new Set(s.move);
  return {L:F.L,k,id:s.id,parts:b.parts.map(pi=>({pi,move:mv.has(pi),P:R.parts[pi].full.map(i=>{const [x,y,z]=F.loc(bsAp(T.get(pi),V[i]));return [x*s.sg,y,z*s.sg];})}))};}
/* #235 форма по шагам: что получается из плоского листа. Кадр 0 — плоский лист, кадр k — согнуты первые k стыков порядка b.seq (поза — bendPose).
   Ракурс и масштаб одни на все кадры: неподвижна деталь root — та, что чаще всех лежит на столе (поровну — большая); moved — сторона от линии шага без неё, она и повернулась.
   o.flat: Map деталь → [x, y] — середина детали на развёртке: плоский кадр ложится так же, как на картинках «Как вышла из лазера» и «Линии сгиба», потом наклон BS_TILT.
   → {root, tilt, frames: [{k, id — стык, согнутый на этом кадре (0 — null), next — следующий, moved, parts: [{pi, move, P: [[x вправо, y вверх, z к нам]]}], lines: [{id, k, A, B}]}], box: [x0, y0, x1, y1] — общая рамка */
const BS_TILT=-48;
function bendShapeFrames(b,R,V,J,o){const S=b.seq&&b.seq.steps;if(!S||!S.length)return null;
  const on=pi=>S.filter(s=>s.clamp.includes(pi)).length,area=pi=>R.parts[pi].area||0,root=b.parts.reduce((a,p)=>on(p)>on(a)||on(p)===on(a)&&area(p)>area(a)?p:a,b.parts[0]);
  const pose=k=>bendPose(b,R,V,J,root,new Set(S.slice(0,k).map(s=>s.id))),mid=Q=>Q.reduce((a,q)=>V3.add(a,V3.mul(q,1/Q.length)),[0,0,0]),at=(T,pi)=>R.parts[pi].full.map(i=>bsAp(T.get(pi),V[i]));
  // поворот (и зеркало — смотрим со стороны гравировки), при котором середины деталей плоской позы ложатся на середины на развёртке
  const T0=pose(0),F=R.parts[root].full,n0=R.parts[root].n,a0=V3.norm(V3.sub(V[F[1]],V[F[0]])),b0=V3.cross(n0,a0),C=b.parts.map(pi=>mid(at(T0,pi))),O=mid(C),U=C.map(q=>[V3.dot(V3.sub(q,O),a0),V3.dot(V3.sub(q,O),b0)]);
  const W=b.parts.map((pi,i)=>o&&o.flat&&o.flat.get(pi)||U[i]),w0=[0,1].map(k=>W.reduce((a,q)=>a+q[k]/W.length,0));let best=null;
  [1,-1].forEach(m=>{let sn=0,cs=0;U.forEach((q,i)=>{const x=q[0],y=q[1]*m,X=W[i][0]-w0[0],Y=W[i][1]-w0[1];cs+=x*X+y*Y;sn+=x*Y-y*X;});const th=Math.atan2(sn,cs),c=Math.cos(th),s=Math.sin(th);
    const err=U.reduce((a,q,i)=>a+Math.hypot(c*q[0]-s*q[1]*m-(W[i][0]-w0[0]),s*q[0]+c*q[1]*m-(W[i][1]-w0[1])),0);if(!best||err<best.err-1e-6)best={m,c,s,err};});
  const {m,c,s}=best,e1=V3.add(V3.mul(a0,c),V3.mul(b0,-s*m)),e2=V3.add(V3.mul(a0,s),V3.mul(b0,c*m)),e3=V3.cross(e1,e2),al=BS_TILT*Math.PI/180,ca=Math.cos(al),sa=Math.sin(al);
  const view=q=>{const v=V3.sub(q,O),x=V3.dot(v,e1),y=V3.dot(v,e2),z=V3.dot(v,e3);return [x,y*ca-z*sa,y*sa+z*ca];};
  const frames=[],box=[1e9,1e9,-1e9,-1e9],kOf=new Map(S.map(x=>[x.id,x.k]));
  for(let k=0;k<=S.length;k++){const T=k?pose(k):T0,st=k?S[k-1]:null,moved=st?(st.clamp.includes(root)?st.move:st.clamp).slice():[];
    const parts=b.parts.map(pi=>{const P=at(T,pi).map(view);P.forEach(q=>{box[0]=Math.min(box[0],q[0]);box[1]=Math.min(box[1],q[1]);box[2]=Math.max(box[2],q[0]);box[3]=Math.max(box[3],q[1]);});return {pi,move:moved.includes(pi),P};});
    const lines=b.bends.map(id=>{const j=J[id];return {id,k:kOf.get(id),A:view(bsAp(T.get(j.p),V[j.A])),B:view(bsAp(T.get(j.p),V[j.B]))};}).sort((x,y)=>x.k-y.k);
    frames.push({k,id:st?st.id:null,next:S[k]?S[k].id:null,moved,parts,lines});}
  return {root,tilt:BS_TILT,frames,box};}
/* картинка шага k заготовки B для листа «Гибка на столе»: стол, дощечка по линии, две струбцины, заготовка до сгиба — на столе голубым, свисает оранжевым, линия сгиба красным по краю.
   Рендерер — снимков (shotScene), сцена своя. asp — ширина/высота → {url, labs: [{x, y, t}] — номера деталей в долях кадра}; нет WebGL → null */
function bendTableShot(B,k,asp){if(typeof THREE==='undefined'||typeof shotScene!=='function'||!CUR||!CUR.BP||!CUR.M3)return null;let S;try{S=shotScene();}catch(e){return null;}
  const s=bendStepScene(B,CUR.R,CUR.M3.V,CUR.BP.J,k,false);if(!s)return null;const W=1200,H=Math.round(W/asp),G=[],sc=new THREE.Scene();sc.background=new THREE.Color(0xeef0f2);
  sc.add(new THREE.HemisphereLight(0xffffff,0x777777,.95));const dl=new THREE.DirectionalLight(0xffffff,.45);dl.position.set(200,400,300);sc.add(dl);
  const mat=(c,o)=>{const m=new THREE.MeshLambertMaterial(Object.assign({color:c},o));G.push(m);return m;},lm=new THREE.LineBasicMaterial({color:0x4a3010}),km=new THREE.LineBasicMaterial({color:0x111111});G.push(lm,km);
  const box=(w,h,d,x,y,z,c)=>{const g=new THREE.BoxGeometry(w,h,d),e=new THREE.EdgesGeometry(g);G.push(g,e);const m=new THREE.Mesh(g,mat(c)),l=new THREE.LineSegments(e,lm);m.position.set(x,y,z);l.position.set(x,y,z);sc.add(m,l);};
  // три оси: X — вдоль края стола, Y — вверх, Z — к нам (стол — за краем, Z < 0)
  const W3=q=>new THREE.Vector3(q[0],q[2]+1,q[1]),all=s.parts.flatMap(p=>p.P),xs=all.map(q=>q[0]),zs=all.map(q=>q[1]),TW=Math.max(600,(Math.max(...xs)-Math.min(...xs))*1.4),TD=Math.max(420,-Math.min(...zs)*1.3);
  box(TW,36,TD,0,-18.5,-TD/2-2,0x9c8c7a);[[-1,-1],[1,-1],[-1,0],[1,0]].forEach(([a,b])=>box(36,260,36,a*(TW/2-30),-166,b?-TD+30:-30,0x7a6a58));
  box(s.L,20,42,0,12,-23,0xe3bd86);[-1,1].forEach(d=>{const x=d*(s.L/2-9);box(12,10,80,x,36,-48,0x4b5056);box(12,92,10,x,-5,-86,0x4b5056);box(12,10,80,x,-48,-48,0x4b5056);box(8,22,8,x,26,-18,0xc0392b);});
  s.parts.forEach(p=>{const V=p.P.map(W3),n=new THREE.Vector3();p.P.forEach((a,i)=>{const b=p.P[(i+1)%p.P.length];n.add(new THREE.Vector3(a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]));});n.normalize();
    const L=p.P.map(q=>new THREE.Vector3(...q)),u=L[1].clone().sub(L[0]).normalize(),w=new THREE.Vector3().crossVectors(n,u),tris=THREE.ShapeUtils.triangulateShape(L.map(q=>{const v=q.clone().sub(L[0]);return new THREE.Vector2(v.dot(u),v.dot(w));}),[]);
    const g=new THREE.BufferGeometry().setFromPoints(tris.flat().map(i=>V[i])),e=new THREE.BufferGeometry().setFromPoints(V);G.push(g,e);g.computeVertexNormals();sc.add(new THREE.Mesh(g,mat(p.move?0xf28c2a:0x8fa8c4,{side:THREE.DoubleSide})),new THREE.LineLoop(e,km));});
  const cg=new THREE.CylinderGeometry(2.4,2.4,s.L,10),cm=new THREE.MeshBasicMaterial({color:0xe00000,depthTest:false});G.push(cg,cm);const ln=new THREE.Mesh(cg,cm);ln.rotation.z=Math.PI/2;ln.position.y=1;ln.renderOrder=3;sc.add(ln);
  // камера: спереди сбоку сверху, как на картинках прототипа; расстояние — чтобы влезли заготовка и струбцины
  const pts=s.parts.flatMap(p=>p.P.map(W3)).concat([[-s.L/2-10,40,-90],[s.L/2+10,40,-90],[0,-50,0]].map(q=>new THREE.Vector3(...q))),bx=new THREE.Box3().setFromPoints(pts),c=bx.getCenter(new THREE.Vector3());
  const cam=new THREE.PerspectiveCamera(32,asp,1,20000),d=new THREE.Vector3(560,470,420).normalize();cam.up.set(0,1,0);let dist=300;
  for(let i=0;i<30;i++){cam.position.copy(c).addScaledVector(d,dist);cam.lookAt(c);cam.updateMatrixWorld();cam.updateProjectionMatrix();if(pts.every(q=>{const p=q.clone().project(cam);return Math.abs(p.x)<.92&&Math.abs(p.y)<.88&&p.z<1;}))break;dist*=1.15;}
  S.r.setSize(W,H,false);S.r.render(sc,cam);const url=S.r.domElement.toDataURL('image/jpeg',.9);
  const labs=s.parts.map(p=>{const q=p.P.reduce((a,v)=>a.add(W3(v)),new THREE.Vector3()).multiplyScalar(1/p.P.length).project(cam);return {x:(q.x+1)/2,y:(1-q.y)/2,t:String(CUR.R.parts[p.pi].no)};}).filter(o=>o.x>.03&&o.x<.97&&o.y>.04&&o.y<.96);
  G.forEach(o=>o.dispose());return {url,labs};}

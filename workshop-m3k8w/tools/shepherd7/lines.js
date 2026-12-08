// #228: черновик линий граней «Овчарка 7 — оригинал» → markup/shepherd/Овчарка 7 — оригинал.15.json (+ запись в index.json) и отчёт lines-report.json для снимков.
// Линия — излом модели (creaseStrokes коня, tools/horse/lines.js), и только там, где под ней чёткий белый шов текстуры (seams.js), на ≥ CONFIRM длины в пределах NEAR мм.
// Остальное не проводим, а отдаём списками: «нечёткий шов» (излом на размытом / бледном шве), «шов без излома» (чёткий шов, рядом излома нет). Модель и текстура только читаются.
// node workshop-m3k8w/tools/shepherd7/lines.js [ang=8] [minArea=1200] [tol=3]       (--dry — без записи разметки)
const fs=require('fs'),path=require('path'),vm=require('vm');
const {creaseStrokes}=require('../horse/lines.js'),{loadModel,loadPhotos,readPng,artFile,WS,ID,NAME}=require('./model.js'),S=require('./seams.js');
const DEF={ang:8,minArea:1200,tol:3,near:2};   // near — шов в пределах, мм (правило 70 % по 2 мм — из тикета)
const NEAR=2,CONFIRM=.7,STEP=2,GAP=10,MKTOL=1,TOEND=16,MINP=20,MISS=5,MINMISS=20,PHOTO_R=3,PHOTO_COS=.5;
// TOEND — дотянуть кусок до узла излома, мм; MKTOL — спрямление куска при записи, мм (меньше NEAR: хорда не уходит со шва); NEAR — шов в пределах, мм; STEP — шаг проверки вдоль линии, мм; GAP — разрыв шва внутри куска, шагов (20 мм: излом тот же, шов прерывается); MINP — кусок короче не проводим, мм;
// MISS — шов дальше от любой линии излома считается «без излома», мм; MINMISS — такой кусок короче не показываем, мм; PHOTO_R — шов фото в пределах, мм; PHOTO_COS — фото видит точку прямо

const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const pathLen=p=>{let s=0;for(let i=1;i<p.length;i++)s+=dist(p[i-1],p[i]);return s;};
// точки пути через STEP мм с положением вдоль пути (t — номер звена + доля)
function sample(P){const out=[];for(let i=1;i<P.length;i++){const a=P[i-1],b=P[i],n=Math.max(1,Math.ceil(dist(a,b)/STEP));for(let k=0;k<n;k++){const f=(k+.5)/n;out.push({p:a.map((x,j)=>x+(b[j]-x)*f),t:i-1+f});}}return out;}
// кусок пути между положениями t0 … t1
function cut(P,t0,t1){const at=t=>{const i=Math.min(P.length-2,Math.floor(t)),f=t-i;return P[i].map((x,j)=>x+(P[i+1][j]-x)*f);},out=[at(t0)];
  for(let i=Math.floor(t0)+1;i<=Math.floor(t1)&&i<P.length;i++)if(i>t0&&i<t1)out.push(P[i]);out.push(at(t1));return out.filter((q,i)=>!i||dist(q,out[i-1])>1e-6);}

// состояние точки поверхности q: 2 — чёткий шов рядом (чётких не меньше размытых), 1 — размытый, 0 — бледный след, -1 — шва нет
function seamAt(Q,q,near=NEAR){let c=[0,0,0];S.each(Q.G,q,near,i=>{c[Q.kind[i]]++;});return c[2]+c[1]?(c[2]>=c[1]?2:1):c[0]?0:-1;}

// шов на фото-кальке под точкой: −1 — фото её не видит, 1 — светлый пиксель (шов) в пределах PHOTO_R мм, 0 — нет
function photoAt(PH,p,n){PH=PH||PHS;let seen=false;for(const ph of PH){const r=vmPick(ph,p,n);if(!r||r.cos<PHOTO_COS)continue;
    for(const [img,uv,sc] of [r.head?[ph.head.px,r.head,ph.head.sc]:null,[ph.px,r.uv,ph.sc]].filter(Boolean)){const {W,H,data}=img,x=uv[0]*W,y=uv[1]*H,R=Math.ceil(PHOTO_R*sc*W);
      const c=data[(Math.min(H-1,y|0)*W+Math.min(W-1,x|0))*4+3];if(!c)continue;seen=true;
      for(let a=-R;a<=R;a++)for(let b=-R;b<=R;b++){if(a*a+b*b>R*R)continue;const X=(x|0)+b,Y=(y|0)+a;if(X<0||Y<0||X>=W||Y>=H)continue;const o=(Y*W+X)*4;if(data[o+3]&&Math.max(data[o],data[o+1],data[o+2])>=PHSEAM)return 1;}
      break;}}
  return seen?0:-1;}
let vmPick=null,PHSEAM=217,PHS=null;

function run(opt={}){const o={...DEF,...opt},M=loadModel(),c=M.c,px=readPng(M.tex),Q=S.seamCloud(M.V,M.T,M.F,px,c.OW_SEAM);
  c.V=M.V;c.F=M.F;vm.runInContext('G=owGrid(V,F)',c);const near=p=>{c.p=p;return vm.runInContext('owNear(G,p,8)||owNear(G,p,40)',c);};
  const PH=loadPhotos(c);PHS=PH;PHSEAM=c.OW_PHOTO_SEAM[1]*255;vmPick=(ph,p,n)=>{c.ph=ph;c.p=p;c.n=n;return vm.runInContext('owPhotoPick(ph,p,n)',c);};
  PH.forEach(ph=>{ph.sc=Math.abs(ph.m[0])+Math.abs(ph.m[1])+Math.abs(ph.m[2]);if(ph.head)ph.head.sc=Math.abs(ph.head.m[0])+Math.abs(ph.head.m[1])+Math.abs(ph.head.m[2]);});   // доля картинки на мм
  const crease=creaseStrokes(M.V,M.F,o),drawn=[],fuzzy=[],stat={crease:crease.length,creaseM:0,drawnM:0,fuzzyM:0,noneM:0};
  crease.forEach((s,si)=>{const P=s.closed?[...s.pts,s.pts[0]]:s.pts,L=pathLen(P);stat.creaseM+=L;
    const X=sample(P).map(x=>{const h=near(x.p),q=h?h.p:x.p;return {...x,q,n:h?h.n:[0,0,1],st:seamAt(Q,q,o.near)};});
    // куски чёткого шва: подряд «2», разрывы до GAP точек внутри; кусок, где чёткого шва меньше CONFIRM, режется по самому длинному разрыву
    const runs=[],split=(i0,i1)=>{if((i1-i0+1)*STEP<MINP)return;const seg=X.slice(i0,i1+1);if(seg.filter(x=>x.st===2).length/seg.length>=CONFIRM){runs.push([i0,i1]);return;}
      let bg=0,ba=-1,prev=i0;for(let i=i0+1;i<=i1;i++)if(X[i].st===2){if(i-prev-1>bg){bg=i-prev-1;ba=prev;}prev=i;}
      if(ba<0)return;let e=ba+bg+1;split(i0,ba);split(e,i1);};
    let a=-1,last=-1;X.forEach((x,i)=>{if(x.st===2){if(a>=0&&i-last>GAP+1){split(a,last);a=-1;}if(a<0)a=i;last=i;}});if(a>=0)split(a,last);
    const used=new Uint8Array(X.length);
    for(const [i0,i1] of runs){const seg=X.slice(i0,i1+1),share=seg.filter(x=>x.st===2).length/seg.length,len=seg.length*STEP;
      // до узла излома (там сходятся линии) осталось ≤ TOEND мм — кусок дотягивается до него (свободный конец в паре мм от соседней линии мастерская метит красным), если и так ≥ CONFIRM на шве
      const T0=i0?(X[i0-1].t+X[i0].t)/2:0,T1=i1<X.length-1?(X[i1].t+X[i1+1].t)/2:P.length-1,e0=i0*STEP<=TOEND,e1=(X.length-1-i1)*STEP<=TOEND;
      const ph=seg.map(x=>photoAt(PH,x.q,x.n)).filter(v=>v>=0);let mp=null,mshare=0;
      for(const [u0,u1] of [[e0?0:T0,e1?P.length-1:T1],[e0?0:T0,T1],[T0,e1?P.length-1:T1],[T0,T1]]){   // сверка уже спрямлённого — как verify.js
        const q=simplify(cut(P,u0,u1),MKTOL).map(p=>p.map(v=>Math.round(v*100)/100)),ms=sample(q),sh=ms.filter(x=>{const h=near(x.p);return seamAt(Q,h?h.p:x.p,o.near)===2;}).length/(ms.length||1);
        if(sh>=CONFIRM){mp=q;mshare=sh;break;}}
      if(!mp)continue;
      drawn.push({src:si,pts:mp,len:pathLen(mp),share:+Math.min(share,mshare).toFixed(2),photo:ph.length?+(ph.filter(v=>v).length/ph.length).toFixed(2):null,photoN:ph.length});for(let i=i0;i<=i1;i++)used[i]=1;}
    // остальное: подряд точки с любым следом шва (0, 1, 2), не вошедшие в проведённое, длиной ≥ MINP и с размытыми / бледными на ≥ половине — «нечёткий шов»
    let b=-1;const flush=e=>{if(b<0)return;const seg=X.slice(b,e),len=seg.length*STEP,soft=seg.filter(x=>x.st===0||x.st===1).length/seg.length;
      if(len>=MINP&&soft>=.5)fuzzy.push({src:si,pts:cut(P,b?(X[b-1].t+X[b].t)/2:0,e<X.length?(X[e-1].t+X[e].t)/2:P.length-1),len,soft:+soft.toFixed(2),at:seg[seg.length>>1].q.map(v=>+v.toFixed(1))});b=-1;};
    X.forEach((x,i)=>{if(!used[i]&&x.st>=0){if(b<0)b=i;}else flush(i);});flush(X.length);});
  stat.drawnM=drawn.reduce((s,d)=>s+d.len,0);stat.fuzzyM=fuzzy.reduce((s,d)=>s+d.len,0);
  // «шов без излома»: точки чёткого шва (половина x ≥ 0) дальше MISS мм от любого излома (и его зеркала) → клетки 3 мм → связные куски от MINMISS мм
  const cp=[];for(const s of crease)for(const x of sample(s.closed?[...s.pts,s.pts[0]]:s.pts))cp.push(...x.p,-x.p[0],x.p[1],x.p[2]);
  const CG=S.grid(Float32Array.from(cp),2),VX=3,miss=new Map();
  for(let i=0;i<Q.kind.length;i++){if(Q.kind[i]!==2||Q.P[i*3]<0)continue;const p=[Q.P[i*3],Q.P[i*3+1],Q.P[i*3+2]],k=p.map(x=>Math.floor(x/VX)).join();if(miss.has(k))continue;let hit=false;S.each(CG,p,MISS,()=>{hit=true;});if(!hit)miss.set(k,p);}
  const seen=new Set(),noCrease=[];for(const [k0] of miss){if(seen.has(k0))continue;seen.add(k0);const st=[k0],q=[];while(st.length){const k=st.pop(),[x,y,z]=k.split(',').map(Number);q.push(miss.get(k));
      for(let a=-1;a<=1;a++)for(let b=-1;b<=1;b++)for(let d=-1;d<=1;d++){const n=(x+a)+','+(y+b)+','+(z+d);if(miss.has(n)&&!seen.has(n)){seen.add(n);st.push(n);}}}
    const lo=[0,1,2].map(j=>Math.min(...q.map(p=>p[j]))),hi=[0,1,2].map(j=>Math.max(...q.map(p=>p[j]))),len=dist(lo,hi);
    if(len>=MINMISS)noCrease.push({len:Math.round(len),at:q.reduce((s,p)=>s.map((v,j)=>v+p[j]/q.length),[0,0,0]).map(v=>+v.toFixed(1)),pts:q.map(p=>p.map(v=>+v.toFixed(1)))});}
  noCrease.sort((a,b)=>b.len-a.len);fuzzy.sort((a,b)=>b.len-a.len);
  return {o,M,c,drawn,fuzzy,noCrease,stat};}

// проведённое → штрихи разметки: упрощение (Дуглас — Пекер tol), 3+ точек — pen, 2 — line
function toMk(drawn,tol){return drawn.map(d=>{const q=simplify(d.pts,tol);return {k:q.length>2?'pen':'line',pts:q.map(p=>p.map(v=>Math.round(v*100)/100))};});}
function simplify(l,tol){if(l.length<3)return l;const keep=new Uint8Array(l.length);keep[0]=keep[l.length-1]=1;const st=[[0,l.length-1]];
  while(st.length){const [a,b]=st.pop(),A=l[a],B=l[b],ab=[B[0]-A[0],B[1]-A[1],B[2]-A[2]],L2=ab[0]**2+ab[1]**2+ab[2]**2;let bi=-1,bd=tol*tol;
    for(let i=a+1;i<b;i++){const p=l[i],t=L2?Math.max(0,Math.min(1,((p[0]-A[0])*ab[0]+(p[1]-A[1])*ab[1]+(p[2]-A[2])*ab[2])/L2)):0,d=(p[0]-A[0]-ab[0]*t)**2+(p[1]-A[1]-ab[1]*t)**2+(p[2]-A[2]-ab[2]*t)**2;if(d>bd){bd=d;bi=i;}}
    if(bi>=0){keep[bi]=1;st.push([a,bi],[bi,b]);}}
  return l.filter((_,i)=>keep[i]);}

const {writeIndex}=require('../markup-index.js'),NOTE='черновик Claude';
const OUT=path.join(WS,'markup/shepherd'),FILE=NAME+'.15.json',REPORT=path.join(__dirname,'lines-report.json');
module.exports={photoAt:(...a)=>photoAt(...a),run,toMk,NOTE,simplify,sample,cut,seamAt,DEF,NEAR,CONFIRM,STEP,FILE,OUT,REPORT};

if(require.main===module){const args=process.argv.slice(2),dry=args.includes('--dry'),[ang,minArea,tol]=args.filter(a=>a[0]!=='-').map(Number),opt={};
  Object.entries({ang,minArea,tol}).forEach(([k,v])=>{if(Number.isFinite(v))opt[k]=v;});
  console.time('всего');const r=run(opt),mk=toMk(r.drawn,0);console.timeEnd('всего');
  const st=r.stat,f=x=>(x/1000).toFixed(1),ph=r.drawn.filter(d=>d.photo!==null);
  console.log(JSON.stringify(r.o),'изломов',st.crease,f(st.creaseM),'м; проведено',r.drawn.length,'кусков',f(st.drawnM),'м; нечёткий шов',r.fuzzy.length,f(st.fuzzyM),'м; шов без излома',r.noCrease.length,'кусков',f(r.noCrease.reduce((s,x)=>s+x.len,0)),'м');
  console.log('фото видит',ph.length,'из',r.drawn.length,'; доля на шве фото: медиана',ph.map(d=>d.photo).sort((a,b)=>a-b)[ph.length>>1],'; < 0,3:',ph.filter(d=>d.photo<.3).length);
  fs.writeFileSync(REPORT,JSON.stringify({opt:r.o,stat:r.stat,drawn:r.drawn.map((d,i)=>({n:i+1,len:Math.round(d.len),share:d.share,photo:d.photo,pts:d.pts.map(p=>p.map(v=>+v.toFixed(1)))})),
    fuzzy:r.fuzzy.map((d,i)=>({n:i+1,len:Math.round(d.len),soft:d.soft,at:d.at,pts:d.pts.map(p=>p.map(v=>+v.toFixed(1)))})),noCrease:r.noCrease.map((d,i)=>({n:i+1,...d}))}));
  if(!dry){fs.writeFileSync(path.join(OUT,FILE),artFile(r.c,mk,NOTE));const L=writeIndex(OUT);console.log('записано',FILE,mk.length,'штрихов; index.json:',L.map(e=>e.n).join(', '));}}

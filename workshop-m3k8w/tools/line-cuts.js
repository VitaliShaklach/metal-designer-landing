/* ---------- резы гнутых плит: CLI (#206, план docs/superpowers/plans/2026-12-01-horse-cuts.md, Task 3) ----------
   node workshop-m3k8w/tools/line-cuts.js <N> "<разметка.json>" [t=3 w=8 keep=<файл.json> gap=<мм>]
   Разметка Виталия → конвейер сборщика до плит (lp-core.js: lpStrokes → lpMergeDup → lpNetwork → lpDrape → lpRegions → lpPlates, те же параметры, что в line-plates.js)
   → резы гнутых плит (lp-cuts.js: [lpCutClear →] lpCutPlan → lpCutStrokes; рез — прямая хорда между углами, части не меньше sliver) → файл разметки «линии Виталия + резы» tools/lineplates/marks/<id>-cuts-in.json (вход как есть, резы — штрихи pen в конце mk)
   → обычный сборщик node tools/line-plates.js <N> <…-cuts-in.json> (сборщик не меняется: плита = кусок между линиями, Р1).
   Проверка выхода: деталь уже w мм (2·площадь/периметр) после выравнивания, у которой ребро — рез (оба конца ближе 3 мм к концам реза или его зеркала), — рез запрещается (ban),
   сборка повторяется, кругов не больше 3; узкая не от реза — «из линий — раздвинуть до 10 мм». Номера резов для снимка — tools/lineplates/marks/<id>-cuts.json.
   keep — список «не резать» [{at:[x,y,z], why}]: плита, в которой лежит ближайшая к at точка, не режется (по умолчанию tools/lineplates/nocut-horse.json).
   Пока только конь («Конь на стену»): Овчарку 7 не режем (#206, «Не входит»). Детерминированно: тот же вход → те же файлы. */
'use strict';
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),L=require('./lp-core.js'),{lpCutPlan,lpCutStrokes,lpCutClear,lpWidth}=require('./lp-cuts.js');
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]),mir=p=>[-p[0],p[1],p[2]];
const cen=(V,Q)=>Q.reduce((s,i)=>s.map((x,t)=>x+V[i][t]/Q.length),[0,0,0]);

/* Круги сборки: plan(ban) → резы [{key, a:[x,y,z], b:[x,y,z]}] (правая сторона и ось; ключ — для запрета), build(cuts, круг) → плиты выхода {V, P, lineP?}.
   Концы ребра сравниваются с концами реза по lineP (исходная точка линии вершины; null — не на линии), если он есть: после выравнивания углы уходят от линий.
   Узкая деталь (lpWidth < w) с ребром реза (или его зеркала, концы ближе tol мм) — все такие резы в ban, круг заново; кругов не больше max.
   → {rounds, ban: Set ключей, banned: [{key, round, a, b, plate}], cuts, out, laid: [рез лёг ребром плит выхода], narrowFromCuts: [{plate, w, at, cut, cuts}], narrowFromLines: [{plate, w, at}]} */
function cutRounds(build,plan,o={}){const w=o.w??8,tol=o.tol??3,max=o.max??3,ban=new Set(),banned=[];
  const hit=(c,u,v)=>!!u&&!!v&&[[c.a,c.b],[mir(c.a),mir(c.b)]].some(([A,B])=>(dist(u,A)<tol&&dist(v,B)<tol)||(dist(u,B)<tol&&dist(v,A)<tol));
  // конец реза (или его зеркала) ближе tol к точке p
  const atEnd=(c,p)=>!!p&&[c.a,c.b,mir(c.a),mir(c.b)].some(A=>dist(p,A)<tol);
  for(let r=1;;r++){const cuts=plan(ban),E=build(cuts,r),narrow=[],X=E.lineP||E.V,edges=(_,Q)=>Q.map((a,i)=>[X[a],X[Q[(i+1)%Q.length]]]);
    const laid=cuts.map(c=>E.P.some(Q=>edges(E.V,Q).some(([u,v])=>hit(c,u,v))));
    // виноват рез, ставший ребром узкой детали, или не легший рез (сеть его порвала), у конца которого угол узкой детали
    E.P.forEach((Q,k)=>{const wd=lpWidth(E.V,Q);if(wd>=w)return;const es=edges(E.V,Q);
      narrow.push({plate:k,w:wd,at:cen(E.V,Q),cuts:cuts.filter((c,i)=>es.some(([u,v])=>hit(c,u,v))||(!laid[i]&&Q.some(a=>atEnd(c,X[a])))).map(c=>c.key)});});
    const fromCuts=narrow.filter(x=>x.cuts.length);
    if(!fromCuts.length||r>=max){
      return {rounds:r,ban,banned,cuts,out:E,laid,narrowFromCuts:fromCuts.map(x=>Object.assign({},x,{cut:x.cuts[0]})),narrowFromLines:narrow.filter(x=>!x.cuts.length).map(({plate,w,at})=>({plate,w,at}))};}
    fromCuts.forEach(x=>x.cuts.forEach(key=>{if(ban.has(key))return;ban.add(key);const c=cuts.find(q=>q.key===key);banned.push({key,round:r,a:c.a,b:c.b,plate:c.plate});}));}}

// файл разметки «линии Виталия + резы»: вход как есть, резы — в конце mk (вход не меняется)
function cutsInput(j,strokes){return Object.assign({},j,{mk:strokes.length?j.mk.concat(strokes):j.mk});}

/* «не резать»: для каждой точки at — плита, ближайшая к ней (проекция на плоскость плиты внутри контура — расстояние до плоскости, иначе — до края) → Set номеров плит */
function keepPlates(pl,list){const V=pl.V,out=new Set();if(!list.length)return out;
  const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2],cr=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]],
    unit=a=>{const l=Math.hypot(...a)||1;return a.map(x=>x/l);};
  const segD=(q,a,b)=>{const ab=sub(b,a),L2=dot(ab,ab),t=L2?Math.max(0,Math.min(1,dot(sub(q,a),ab)/L2)):0;return dist(q,a.map((x,k)=>x+ab[k]*t));};
  const F=pl.P.map(Q=>{const m=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];m[0]+=(a[1]-b[1])*(a[2]+b[2]);m[1]+=(a[2]-b[2])*(a[0]+b[0]);m[2]+=(a[0]-b[0])*(a[1]+b[1]);});
    const n=unit(m),c=cen(V,Q),u=unit(cr(n,Math.abs(n[0])<.9?[1,0,0]:[0,1,0])),w=cr(n,u),pr=p=>{const d=sub(p,c);return [dot(d,u),dot(d,w)];};return {n,c,pr,P2:Q.map(i=>pr(V[i]))};});
  const inside=(p,P2)=>{let r=false;for(let i=0,j=P2.length-1;i<P2.length;j=i++){const a=P2[i],b=P2[j];if((a[1]>p[1])!==(b[1]>p[1])&&p[0]<(b[0]-a[0])*(p[1]-a[1])/(b[1]-a[1])+a[0])r=!r;}return r;};
  const far=(p,k)=>{const Q=pl.P[k],f=F[k];if(inside(f.pr(p),f.P2))return Math.abs(dot(sub(p,f.c),f.n));return Math.min(...Q.map((a,i)=>segD(p,V[a],V[Q[(i+1)%Q.length]])));};
  list.forEach(({at})=>{let best=-1,bd=Infinity;pl.P.forEach((_,k)=>{const d=far(at,k);if(d<bd){bd=d;best=k;}});if(best>=0)out.add(best);});
  return out;}

// #213: подпись плит «Из разметки N» — имя входного файла без .json в markup/<dir>/plates.json (root — для теста)
function recordSource(id,file,root){return require('./markup-source.js').setSource(id,path.basename(file).replace(/\.json$/i,''),root);}
module.exports={cutRounds,cutsInput,keepPlates,recordSource};
if(require.main===module)main();

function main(){
  const AV=process.argv.slice(2),POS=AV.filter(a=>!/^[a-z]+=/.test(a)),NA=Object.fromEntries(AV.filter(a=>/^[a-z]+=/.test(a)).map(a=>a.split('=')));
  const fail=t=>{console.error('line-cuts: '+t);process.exit(1);},num=(k,d)=>{const v=NA[k]===undefined?d:+NA[k];if(!(v>0))fail(`${k}= — нужно число больше 0, а не «${NA[k]}»`);return v;};
  const [NS,FILE]=POS;if(!/^[1-9]\d*$/.test(NS||'')||!FILE)fail('node workshop-m3k8w/tools/line-cuts.js <N — номер круга> "<разметка.json>" [t=3 w=8 keep=<файл.json> gap=<мм>]');
  const T=num('t',3),W=num('w',8),TOL=3,MAX=3,O={snap:6,ext:25,sliver:300,simp:3,dup:4};   // параметры конвейера — как у line-plates.js по умолчанию
  const ROOT=path.join(__dirname,'..','..'),JS=path.join(__dirname,'..','js'),OUT=path.join(__dirname,'lineplates'),KEEP=NA.keep||path.join(OUT,'nocut-horse.json');
  const ctx={console,Math,TextDecoder,Buffer,Blob};ctx.window=ctx;vm.createContext(ctx);
  vm.runInContext(['mesh','edit','models-poly','figures','orig-shepherd5','tlines','ow-core'].map(f=>fs.readFileSync(path.join(JS,f+'.js'),'utf8')).join('\n;\n'),ctx);
  const g=s=>vm.runInContext(s,ctx);
  let j;try{j=JSON.parse(fs.readFileSync(FILE,'utf8'));}catch(e){fail(`не читается файл разметки «${FILE}»: ${e.message}`);}
  const ck=L.lpCheckInput(j,g('Object.fromEntries(Object.keys(FIGURES).map(k=>[k,FIGURES[k].name]))'));if(ck.error)fail(ck.error);
  if(ck.key!=='horse')fail('резы пока только для «Конь на стену» (#206): Овчарку 7 не режем');
  let keepList;try{keepList=NA.keep===undefined&&!fs.existsSync(KEEP)?[]:JSON.parse(fs.readFileSync(KEEP,'utf8'));}catch(e){fail(`не читается список «не резать» «${KEEP}»: ${e.message}`);}
  if(!Array.isArray(keepList)||keepList.some(x=>!x||!Array.isArray(x.at)||x.at.length!==3))fail(`список «не резать» «${KEEP}» — массив [{at:[x,y,z], why}]`);
  const ID='horsep'+NS,t0=Date.now();
  // модель коня — как в line-plates.js (MODELS.horse.load): GLB → owMesh (кадр фигуры, высота 1000 мм) → сварка по положению
  const f=path.join(ROOT,'workshop-m3k8w','models','horse','horse.glb');if(!fs.existsSync(f))fail(`нет модели коня «${f}» (в git её нет): положить horse.glb в workshop-m3k8w/models/horse/`);
  const b=fs.readFileSync(f);ctx.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);const o=g('(()=>{const o=owMesh(parseGLB(buf));return {V:o.V,F:o.F};})()');delete ctx.buf;
  const M=L.lpWeldMesh(o.V,o.F),G=g('owGrid')(M.V,M.F),owNear=g('owNear'),near=p=>owNear(G,p,8)||owNear(G,p,40),polyDev=g('polyDev');
  const S0=L.lpStrokes(j.mk,{simp:O.simp}),D=L.lpMergeDup(S0,O.dup),n=L.lpNetwork(D.S,{snap:O.snap,ext:O.ext}),dr=L.lpDrape(n.N,near);
  const net={N:dr.N2,E:n.E,N0:n.N},reg=L.lpRegions(M,net,near,{sliver:O.sliver}),p=L.lpPlates(M,net,reg);
  const keep=keepPlates(p,keepList);
  /* gap=<мм> — не брать диагональ, у хорды которой ближе gap мм чужой узел или ребро сети (сеть порвёт рез, он ляжет ломаной). По умолчанию выключено:
     на коне .15 с gap=7 резов легло 46 из 66, но гнутых осталось больше и угол от линии хуже (медиана 4,75 мм против 3,28 без него) */
  const clear=NA.gap===undefined?new Set():lpCutClear(p,{N:n.N,E:n.E},{gap:num('gap')});
  console.log(`${ID}: плит до резов ${p.P.length} (${((Date.now()-t0)/1000).toFixed(1)} с); «не резать» — точек ${keepList.length}, плит ${keep.size}; диагоналей у чужих линий ${clear.size}`);
  let last=null;
  const plan=ban=>{const r=lpCutPlan(p,{t:T,w:W,area:O.sliver,polyDev,ban:new Set([...clear,...ban]),keep});last=r;
    return r.cuts.map(c=>({key:c.a+'_'+c.b,a:p.lineP[c.a],b:p.lineP[c.b],i:c.a,j:c.b,plate:c.plate}));};
  const IN=path.join(OUT,'marks',ID+'-cuts-in.json'),WALL=-392;   // срез кончика задней стенки — как MODELS.horse.wall в line-plates.js
  // рез — прямая хорда между исходными точками линий углов (два конца, step ∞): штрих с серединой на модели после упрощения (simp) даёт лишний угол на прогибе,
  // и сеть делает из реза ломаную; на модель хорду кладёт сам сборщик (lpRegions)
  const input=cuts=>cutsInput(j,lpCutStrokes(cuts.map(c=>({a:c.i,b:c.j})),p.lineP,near,{step:Infinity}));
  /* круг: та же цепочка, что в line-plates.js (lp-core: … → lpPlates → lpLevel → lpWeld → lpWallCut), но с lineP у каждой вершины выхода —
     по нему узнаются рёбра резов (после выравнивания углы уходят от линий). В конце выход сверяется с файлом line-plates.js */
  const build=(cuts,r)=>{const tr=Date.now(),j2=input(cuts);
    const S=L.lpStrokes(j2.mk,{simp:O.simp}),D2=L.lpMergeDup(S,O.dup),n2=L.lpNetwork(D2.S,{snap:O.snap,ext:O.ext}),dr2=L.lpDrape(n2.N,near);
    const net2={N:dr2.N2,E:n2.E,N0:n2.N},p2=L.lpPlates(M,net2,L.lpRegions(M,net2,near,{sliver:O.sliver}));
    const lv=L.lpLevel(p2.V,p2.P,{anchor:p2.lineP}),Wd=L.lpWeld(lv.V,p2.P),WC=L.lpWallCut({V:Wd.V,P:Wd.P,S:[]},WALL);
    const lineP=WC.old.map(i=>i<0?null:p2.lineP[Wd.old[i]]);
    console.log(`${ID}: круг ${r} — резов ${cuts.length}, плит ${WC.P.length}, ${((Date.now()-tr)/1000).toFixed(1)} с`);return {V:WC.V,P:WC.P,lineP};};
  const R=cutRounds(build,plan,{w:W,tol:TOL,max:MAX});
  // сборка обычным сборщиком по файлу «линии Виталия + резы»
  fs.mkdirSync(path.dirname(IN),{recursive:true});fs.writeFileSync(IN,JSON.stringify(input(R.cuts)));
  console.log(`${ID}: сборка line-plates.js ${NS} ${path.relative(ROOT,IN)}`);
  cp.execFileSync(process.execPath,[path.join(__dirname,'line-plates.js'),NS,IN,'ticket=206'],{stdio:'inherit'});   // круг сборки — в своём тикете (Г7)
  const OJ=JSON.parse(fs.readFileSync(path.join(OUT,ID+'.json'),'utf8'));
  recordSource(ID,FILE);   // #213: сборка прошла — «Плиты N. Из разметки M» в списке мастерской
  const r4=x=>{const r=Math.sign(x)*Math.round(Math.abs(x)*1e4)/1e4;return Object.is(r,-0)?0:r;},P4=q=>q.map(r4),C=k=>P4(cen(p.V,p.P[k]));
  if(JSON.stringify(OJ.V)!==JSON.stringify(R.out.V.map(P4))||JSON.stringify(OJ.P)!==JSON.stringify(R.out.P))fail(`выход line-plates.js (${ID}.json) не совпал с проверкой кругов: ${ID} записан, но резы по нему не проверены`);
  const list=R.cuts.map((c,i)=>({no:i+1,a:P4(c.a),b:P4(c.b),plate:C(c.plate),round:R.rounds,laid:R.laid[i]}))
    .concat(R.banned.map((c,i)=>({no:R.cuts.length+i+1,a:P4(c.a),b:P4(c.b),plate:C(c.plate),round:c.round,ban:true})));   // запрещённые — в конце, с ban (для снимка)
  fs.writeFileSync(path.join(OUT,'marks',ID+'-cuts.json'),JSON.stringify(list)+'\n');
  const st=OJ.stat,lay=R.laid.filter(Boolean).length,r1=x=>Math.round(x*10)/10,at=x=>'('+x.at.map(Math.round).join(',')+')';
  console.log(`${ID}: резов ${R.cuts.length} (легло ${lay}${lay<R.cuts.length?'; не легли № '+R.laid.map((v,i)=>v?0:i+1).filter(Boolean).join(', '):''}); гнутых без реза ${last.stat.left}, с гнутым остатком ${last.stat.rest}; кругов ${R.rounds}`);
  console.log(`${ID}: узких (< ${W} мм): от резов ${R.narrowFromCuts.length} (запрещено ${R.banned.length}: `+(R.banned.map(x=>x.key+' круг '+x.round).join(', ')||'нет')+`), из линий ${R.narrowFromLines.length}`
    +(R.narrowFromLines.length?' — раздвинуть до 10 мм: '+R.narrowFromLines.map(x=>at(x)+' '+r1(x.w)+' мм').join(', '):''));
  R.narrowFromCuts.forEach(x=>console.log(`${ID}: узкая от реза после ${MAX} кругов — плита ${x.plate} ${at(x)} ${r1(x.w)} мм, рез ${x.cuts.join(', ')}`));
  console.log(`${ID}: углы от линии: медиана ${st.offMed} мм, p90 ${st.offP90} мм, > 3 мм — ${st.edgeOff3} из ${st.offN}; плит ${st.plates}, рёбер у одной плиты ${st.edgesOne}, у трёх и больше ${st.edgesMany}, симметрия ${st.sym?'да':'НЕТ'}; всего ${((Date.now()-t0)/1000).toFixed(1)} с`);}

/* ---------- сборщик плит по линиям обводки: CLI (#194, спека docs/superpowers/specs/2026-11-29-shepherd7-line-plates-design.md, план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md, задача 5) ----------
   node shepherd-v6j3w/tools/line-plates.js <N> "<разметка.json>" [snap=6 ext=25 sliver=300 small=1500 simp=3 dup=4 ticket=194]
   Вход — файл разметки мастерской (линии Виталия на «Овчарка 7 — оригинал»); модель — ORIG.shepherd5 (js/orig-shepherd5.js, кадр фигуры, мм).
   штрихи (lpStrokes, зеркало) → дубли (lpMergeDup) → сеть (lpNetwork) → узлы на модель (lpDrape) → куски (lpRegions) → плиты (lpPlates) → выравнивание в плоскость
   → tools/lineplates/shepherd7p<N>.json → node tools/make-shepherd.js shepherd7p<N> → js/plates-shepherd7p<N>.js, tools/report-shepherd7p<N>.md, tools/img/shepherd7p<N>_*.png.
   Копия входа — tools/lineplates/marks/shepherd7p<N>.json. Детерминированно: тот же файл → те же файлы (байт в байт).
   Плита = ровно кусок между линиями: по кривизне сборщик не режет (Р1). Не тот файл (Review Focus 5) — понятная ошибка, выход с кодом 1. */
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),L=require('./lp-core.js');
const JS=path.join(__dirname,'..','js'),OUT=path.join(__dirname,'lineplates');
const AV=process.argv.slice(2),POS=AV.filter(a=>!/^[a-z]+=/.test(a)),NA=Object.fromEntries(AV.filter(a=>/^[a-z]+=/.test(a)).map(a=>a.split('=')));
const [NS,FILE]=POS,num=(k,d)=>{const v=NA[k]===undefined?d:+NA[k];if(!(v>0))fail(`${k}= — нужно число больше 0, а не «${NA[k]}»`);return v;};
function fail(t){console.error('line-plates: '+t);process.exit(1);}
if(!/^[1-9]\d*$/.test(NS||'')||!FILE)fail('node shepherd-v6j3w/tools/line-plates.js <N — номер круга> "<разметка.json>" [snap=6 ext=25 sliver=300 small=1500 simp=3 dup=4 ticket=194]');
// пороги спеки (Р2, Р5, Г1, Г6) — параметры с этими значениями по умолчанию; small — мелкая плита, мм² (для отчёта)
const O={snap:num('snap',6),ext:num('ext',25),sliver:num('sliver',300),small:num('small',1500),simp:num('simp',3),dup:num('dup',4)};
const TICKET=num('ticket',194);   // тикет круга (Г7: круги после первого — в своём тикете), пишется в плиты и в отчёт
const ID='shepherd7p'+NS;
// движок сайта — в vm (как make-shepherd.js): подписи фигур для ошибки, выравнивание в плоскость (tools/plates/clean.js); модель и поиск ближайшей точки (ow-core.js)
const ctx={console,Math,TextDecoder,Buffer};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(['mesh','edit','models-poly','figures','orig-shepherd5','tlines','ow-core'].map(f=>fs.readFileSync(path.join(JS,f+'.js'),'utf8')).join('\n;\n'),ctx);
const g=s=>vm.runInContext(s,ctx);
let j;try{j=JSON.parse(fs.readFileSync(FILE,'utf8'));}catch(e){fail(`не читается файл разметки «${FILE}»: ${e.message}`);}
{const names=g('Object.fromEntries(Object.keys(FIGURES).map(k=>[k,FIGURES[k].name]))'),err=L.lpCheckInput(j,names);if(err)fail(err);}
fs.mkdirSync(path.join(OUT,'marks'),{recursive:true});fs.copyFileSync(FILE,path.join(OUT,'marks',ID+'.json'));
// модель оригинала: base64 → Float32Array (мм, кадр фигуры) и Uint32Array
const OR=g('ORIG.shepherd5'),b64=(s,T)=>{const b=Buffer.from(s,'base64'),ab=new ArrayBuffer(b.length);new Uint8Array(ab).set(b);return new T(ab);};
const M={V:b64(OR.V,Float32Array),F:b64(OR.F,Uint32Array)};
const G=g('owGrid')(M.V,M.F),owNear=g('owNear'),near=p=>owNear(G,p,8)||owNear(G,p,40);
const t0=Date.now();
const S0=L.lpStrokes(j.mk,{simp:O.simp}),D=L.lpMergeDup(S0,O.dup),n=L.lpNetwork(D.S,{snap:O.snap,ext:O.ext}),dr=L.lpDrape(n.N,near);
const net={N:dr.N2,E:n.E,N0:n.N};   // N0 — узлы до lpDrape (симметричны по построению): по ним lpPlates ищет зеркальные пары
const reg=L.lpRegions(M,net,near,{sliver:O.sliver}),p=L.lpPlates(M,net,reg);
/* выравнивание в плоскость (спека «Как устроено» п. 5): узел — общий для k плит, их плоскости в одной точке не сходятся — остаточная неплоскость
   → lpLevel (плоскость плиты по её вершинам ↔ вершина к плоскостям своих плит и к исходной точке линии — Р2, с симметрией), до 0,01 мм. clean.js solve здесь
   расходится: у многих узлов по две плиты, и плоскость, посчитанная по вершинам Ньюэллом, скачет */
const polyDev=g('polyDev'),dev=E=>Math.max(0,...E.P.map(Q=>polyDev(E.V,Q)));
const flat0=dev(p),lv=L.lpLevel(p.V,p.P,{anchor:p.lineP}),W=L.lpWeld(lv.V,p.P),E={V:W.V,P:W.P,S:[]},lineP=W.old.map(i=>p.lineP[i]),moved=lv.moved;   // выравнивание свело вершины в точку — одна
// отход вершины от исходной точки линии (Р2) — после выравнивания; левая (зеркальная) вершина — от зеркала точки правой
const off=E.V.map((v,i)=>{const q=lineP[i];return Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]);});
const edgeOff=Math.max(0,...off),off3=off.filter(x=>x>3).length,qt=(a,f)=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.min(b.length-1,Math.floor(b.length*f))]:0;};
const off0=p.V.map((v,i)=>{const q=p.lineP[i];return Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]);});
// замкнутость: ребро плит — ровно у двух плит
const ec=new Map();E.P.forEach(Q=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=a<b?a+'_'+b:b+'_'+a;ec.set(key,(ec.get(key)||0)+1);}));
const e1=[...ec.values()].filter(c=>c===1).length,e3=[...ec.values()].filter(c=>c>2).length;
const r2=x=>Math.round(x*100)/100,ms=Date.now()-t0;
const stat={strokes:(j.mk||[]).filter(s=>s&&s.k!=='cross').length,cross:(j.mk||[]).filter(s=>s&&s.k==='cross').length,withMirror:S0.length,dup:D.merged,nodes:n.N.length,edges:n.E.length,
  ext:n.ext.map(x=>({at:x.at.map(r2),len:r2(x.len)})),hang:n.hang.map(x=>({at:x.at.map(r2),gap:r2(x.gap)})),miss:dr.miss+reg.miss,regions:reg.R.length,glued:reg.merged,inner:reg.inner,open:reg.open,
  plates:E.P.length,small:W.pk.map(i=>p.src[i]).filter(r=>reg.R[r].area<O.small).length,weld:p.stat.weld+W.merged,fly:p.stat.fly,bridges:p.stat.bridges,axis:p.stat.axis,virt:p.stat.virt,asym:p.stat.asym,lost:p.stat.lost,
  dev:W.pk.map(i=>r2(p.dev[i])),flat0:r2(flat0),flat:r2(dev(E)),moved:r2(moved),edgeOff:r2(edgeOff),edgeOff3:off3,offMed:r2(qt(off,.5)),offP90:r2(qt(off,.9)),off0Med:r2(qt(off0,.5)),off0P90:r2(qt(off0,.9)),levelIt:lv.it,edgesOne:e1,edgesMany:e3,sym:L.lpSym(E.V,E.P),opts:O};
const about=`плиты сборщика \`tools/line-plates.js ${NS}\` по линиям обводки Виталия (\`${path.basename(FILE)}\`: ${stat.strokes} линий) на модели Meshy 7.1 \`Meshy_AI_welded_adult_shepherd_final_20261122\` (158 336 треугольников, «Овчарка 7 — оригинал»), плита = кусок между линиями, высота 1000 мм, морда на +Z, симметричная`;
const r4=x=>{const r=Math.sign(x)*Math.round(Math.abs(x)*1e4)/1e4;return Object.is(r,-0)?0:r;};   // по модулю: зеркальные точки остаются зеркальными
fs.writeFileSync(path.join(OUT,ID+'.json'),JSON.stringify({V:E.V.map(v=>v.map(r4)),P:E.P,lab:[],L:[],eye:[],about,ticket:TICKET,marks:'shepherd-v6j3w/tools/lineplates/marks/'+ID+'.json',stat})+'\n');
console.log(`${ID}: штрихов ${stat.strokes} (+ cross ${stat.cross} — пропущены), с зеркалом ${stat.withMirror}, слито дублей ${stat.dup}; узлов ${stat.nodes}, рёбер ${stat.edges}; продлено ${stat.ext.length}, висячих ${stat.hang.length}, не легло точек ${stat.miss}`);
console.log(`${ID}: кусков ${stat.regions}, обрезков приклеено ${stat.glued}, линий внутри куска ${stat.inner}; плит ${stat.plates} (мелких < ${O.small/100} см² — ${stat.small}), узлов «улетело» ${stat.fly}, мостиков ${stat.bridges}, на оси ${stat.axis}`);
console.log(`${ID}: неплоскость ${stat.flat0} → ${stat.flat} мм (сдвиг до ${stat.moved} мм), край от линии макс. ${stat.edgeOff} мм, медиана ${stat.offMed}, p90 ${stat.offP90} (до выравнивания ${stat.off0Med} / ${stat.off0P90}; > 3 мм — ${off3} из ${off.length}), шагов выравнивания ${lv.it}, рёбер у одной плиты ${e1}, у трёх и больше ${e3}, симметрия ${stat.sym?'да':'НЕТ'}; ${(ms/1000).toFixed(1)} с`);
cp.execFileSync(process.execPath,[path.join(__dirname,'make-shepherd.js'),ID],{stdio:'inherit'});

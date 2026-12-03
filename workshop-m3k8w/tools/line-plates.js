/* ---------- сборщик плит по линиям обводки: CLI (#194, спека docs/superpowers/specs/2026-11-29-shepherd7-line-plates-design.md, план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md, задача 5) ----------
   node workshop-m3k8w/tools/line-plates.js <N> "<разметка.json>" [snap=6 ext=25 sliver=300 small=1500 simp=3 dup=4 ticket=194|203]
   Вход — файл разметки мастерской; модель — по нему (#203, lpCheckInput): «Овчарка 7 — оригинал» → ORIG.shepherd5 (js/orig-shepherd5.js), id shepherd7p<N>;
   «Конь на стену» (открыт из файла) → horse-h8m2q/horse.glb (parseGLB → owMesh, как мастерская, + сварка по положению), id horsep<N>; у коня ещё срез
   кончика задней стенки плоскостью z = −392 мм (lpWallCut, решение Виталия 30.11). Кадр фигуры, мм.
   штрихи (lpStrokes, зеркало) → дубли (lpMergeDup) → сеть (lpNetwork) → узлы на модель (lpDrape) → куски (lpRegions) → плиты (lpPlates) → выравнивание в плоскость
   [→ срез кончика (конь)] → tools/lineplates/<id>.json → node tools/make-shepherd.js <id> → js/plates-<id>.js, tools/report-<id>.md, tools/img/<id>_*.png.
   Копия входа — tools/lineplates/marks/<id>.json. Детерминированно: тот же файл → те же файлы (байт в байт).
   Плита = ровно кусок между линиями: по кривизне сборщик не режет (Р1). Не тот файл (Review Focus 5) — понятная ошибка, выход с кодом 1. */
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),L=require('./lp-core.js');
const JS=path.join(__dirname,'..','js'),OUT=path.join(__dirname,'lineplates');
const AV=process.argv.slice(2),POS=AV.filter(a=>!/^[a-z]+=/.test(a)),NA=Object.fromEntries(AV.filter(a=>/^[a-z]+=/.test(a)).map(a=>a.split('=')));
const [NS,FILE]=POS,num=(k,d)=>{const v=NA[k]===undefined?d:+NA[k];if(!(v>0))fail(`${k}= — нужно число больше 0, а не «${NA[k]}»`);return v;};
function fail(t){console.error('line-plates: '+t);process.exit(1);}
if(!/^[1-9]\d*$/.test(NS||'')||!FILE)fail('node workshop-m3k8w/tools/line-plates.js <N — номер круга> "<разметка.json>" [snap=6 ext=25 sliver=300 small=1500 simp=3 dup=4 ticket=194|203]');
// пороги спеки (Р2, Р5, Г1, Г6) — параметры с этими значениями по умолчанию; small — мелкая плита, мм² (для отчёта)
const O={snap:num('snap',6),ext:num('ext',25),sliver:num('sliver',300),small:num('small',1500),simp:num('simp',3),dup:num('dup',4)};
// движок сайта — в vm (как make-shepherd.js): подписи фигур для ошибки, выравнивание в плоскость (tools/plates/clean.js); модель и поиск ближайшей точки (ow-core.js)
const ctx={console,Math,TextDecoder,Buffer,Blob};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(['mesh','edit','models-poly','figures','orig-shepherd5','tlines','ow-core'].map(f=>fs.readFileSync(path.join(JS,f+'.js'),'utf8')).join('\n;\n'),ctx);
const g=s=>vm.runInContext(s,ctx);
let j;try{j=JSON.parse(fs.readFileSync(FILE,'utf8'));}catch(e){fail(`не читается файл разметки «${FILE}»: ${e.message}`);}
const KEY=(()=>{const names=g('Object.fromEntries(Object.keys(FIGURES).map(k=>[k,FIGURES[k].name]))'),r=L.lpCheckInput(j,names);if(r.error)fail(r.error);return r.key;})();
/* модели сборщика (#203): prefix — id фигуры, ticket — тикет по умолчанию, load — модель {V: Float32Array, F: Uint32Array} в кадре фигуры (мм, тот же, что у линий разметки),
   wall — срез кончика задней стенки (z0, мм; нет — не режем), about(stat) — «из чего» для плит и отчёта */
const b64=(s,T)=>{const b=Buffer.from(s,'base64'),ab=new ArrayBuffer(b.length);new Uint8Array(ab).set(b);return new T(ab);};
const ROOT=path.join(__dirname,'..','..'),MODELS={
  shepherd:{prefix:'shepherd7p',ticket:194,load:()=>{const OR=g('ORIG.shepherd5');return {V:b64(OR.V,Float32Array),F:b64(OR.F,Uint32Array)};},
    about:st=>`плиты сборщика \`tools/line-plates.js ${NS}\` по линиям обводки Виталия (\`${path.basename(FILE)}\`: ${st.strokes} линий) на модели Meshy 7.1 \`Meshy_AI_welded_adult_shepherd_final_20261122\` (158 336 треугольников, «Овчарка 7 — оригинал»), плита = кусок между линиями, высота 1000 мм, морда на +Z, симметричная`},
  // конь: GLB так, как его открывает мастерская («Открыть модель»: parseGLB → owMesh — кадр фигуры, высота 1000 мм), затем сварка по положению: на стыках развёртки вершины раздвоены
  horse:{prefix:'horsep',ticket:203,glb:'horse-h8m2q/horse.glb',wall:-392,load:()=>{const f=path.join(ROOT,MODELS.horse.glb);
      if(!fs.existsSync(f))fail(`нет модели коня «${f}» (в git её нет — 53 МБ): положить horse.glb в horse-h8m2q/`);
      const b=fs.readFileSync(f);ctx.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);const o=g('(()=>{const o=owMesh(parseGLB(buf));return {V:o.V,F:o.F};})()');delete ctx.buf;
      const W=L.lpWeldMesh(o.V,o.F);console.log(`${ID}: модель ${path.basename(f)} — треугольников ${o.F.length/3}, вершин ${o.V.length/3} → после сварки ${W.V.length/3}`);return W;},
    about:st=>`плиты сборщика \`tools/line-plates.js ${NS}\` по линиям Виталия (\`${path.basename(FILE)}\`: ${st.strokes} линий) на модели Meshy «Конь на стену» \`horse-h8m2q/horse.glb\` (1 280 056 треугольников, без упрощения), плита = кусок между линиями, кончик задней стенки срезан плоскостью z = ${MODELS.horse.wall} мм (срез — ${st.wall.caps===1?'одна плита':st.wall.caps+' плиты'}), высота 1000 мм, морда на +Z, симметричная`}};
const MD=MODELS[KEY],TICKET=num('ticket',MD.ticket);   // тикет круга (Г7: круги после первого — в своём тикете), пишется в плиты и в отчёт
const ID=MD.prefix+NS;
fs.mkdirSync(path.join(OUT,'marks'),{recursive:true});fs.copyFileSync(FILE,path.join(OUT,'marks',ID+'.json'));
const M=MD.load();
const G=g('owGrid')(M.V,M.F),owNear=g('owNear'),near=p=>owNear(G,p,8)||owNear(G,p,40);
const t0=Date.now();
const S0=L.lpStrokes(j.mk,{simp:O.simp}),D=L.lpMergeDup(S0,O.dup),n=L.lpNetwork(D.S,{snap:O.snap,ext:O.ext}),dr=L.lpDrape(n.N,near);
const net={N:dr.N2,E:n.E,N0:n.N};   // N0 — узлы до lpDrape (симметричны по построению): по ним lpPlates ищет зеркальные пары
const reg=L.lpRegions(M,net,near,{sliver:O.sliver}),p=L.lpPlates(M,net,reg);
/* выравнивание в плоскость (спека «Как устроено» п. 5): узел — общий для k плит, их плоскости в одной точке не сходятся — остаточная неплоскость
   → lpLevel (плоскость плиты по её вершинам ↔ вершина к плоскостям своих плит и к исходной точке линии — Р2, с симметрией), до 0,01 мм. clean.js solve здесь
   расходится: у многих узлов по две плиты, и плоскость, посчитанная по вершинам Ньюэллом, скачет */
const nw=(V,Q)=>{let m=[0,0,0];Q.forEach((i,k)=>{const a=V[i],b=V[Q[(k+1)%Q.length]];m=[m[0]+(a[1]-b[1])*(a[2]+b[2]),m[1]+(a[2]-b[2])*(a[0]+b[0]),m[2]+(a[0]-b[0])*(a[1]+b[1])];});return m;};
const polyDev=g('polyDev'),dev=E=>Math.max(0,...E.P.map(Q=>polyDev(E.V,Q)));
const flat0=dev(p),lv=L.lpLevel(p.V,p.P,{anchor:p.lineP}),W=L.lpWeld(lv.V,p.P),moved=lv.moved;let E={V:W.V,P:W.P,S:[]},lineP=W.old.map(i=>p.lineP[i]),src=W.pk.map(i=>p.src[i]);   // выравнивание свело вершины в точку — одна
/* срез кончика задней стенки (конь, Task 2а): плиты режутся плоскостью z = wall, срез — плоская плита (src −1); точки на срезе — не на линиях Виталия:
   в отход от линии (Р2) не идут */
let WC=null;if(MD.wall!==undefined){WC=L.lpWallCut(E,MD.wall);E={V:WC.V,P:WC.P,S:[]};lineP=WC.old.map(i=>i<0?null:lineP[i]);src=WC.pk.map(i=>i<0?-1:src[i]);}
// отход вершины от исходной точки линии (Р2) — после выравнивания; левая (зеркальная) вершина — от зеркала точки правой
const off=E.V.map((v,i)=>{const q=lineP[i];return q?Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]):null;}).filter(x=>x!==null);
const edgeOff=Math.max(0,...off),off3=off.filter(x=>x>3).length,qt=(a,f)=>{const b=a.slice().sort((x,y)=>x-y);return b.length?b[Math.min(b.length-1,Math.floor(b.length*f))]:0;};
const off0=p.V.map((v,i)=>{const q=p.lineP[i];return Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]);});
// замкнутость: ребро плит — ровно у двух плит
const ec=new Map();E.P.forEach(Q=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=a<b?a+'_'+b:b+'_'+a;ec.set(key,(ec.get(key)||0)+1);}));
const e1=[...ec.values()].filter(c=>c===1).length,e3=[...ec.values()].filter(c=>c>2).length;
const r2=x=>Math.round(x*100)/100,ms=Date.now()-t0;
const stat={strokes:(j.mk||[]).filter(s=>s&&s.k!=='cross').length,cross:(j.mk||[]).filter(s=>s&&s.k==='cross').length,withMirror:S0.length,dup:D.merged,nodes:n.N.length,edges:n.E.length,
  ext:n.ext.map(x=>({at:x.at.map(r2),len:r2(x.len)})),hang:n.hang.map(x=>({at:x.at.map(r2),gap:r2(x.gap)})),miss:dr.miss+reg.miss,regions:reg.R.length,glued:reg.merged,inner:reg.inner,open:reg.open,
  plates:E.P.length,small:src.filter(r=>r>=0&&reg.R[r].area<O.small).length,weld:p.stat.weld+W.merged,fly:p.stat.fly,bridges:p.stat.bridges,axis:p.stat.axis,virt:p.stat.virt,asym:p.stat.asym,lost:p.stat.lost,
  dev:WC?WC.pk.map(i=>i<0?0:r2(p.dev[W.pk[i]])):W.pk.map(i=>r2(p.dev[i])),flat0:r2(flat0),flat:r2(dev(E)),moved:r2(moved),edgeOff:r2(edgeOff),edgeOff3:off3,offMed:r2(qt(off,.5)),offP90:r2(qt(off,.9)),off0Med:r2(qt(off0,.5)),off0P90:r2(qt(off0,.9)),levelIt:lv.it,edgesOne:e1,edgesMany:e3,sym:L.lpSym(E.V,E.P),opts:O};
if(WC){stat.offN=off.length;stat.wall={z:MD.wall,caps:WC.caps,cut:WC.cut,gone:WC.gone,bad:WC.bad,plate:WC.wall,capArea:WC.wall<0?0:r2(Math.abs(nw(E.V,E.P[WC.wall])[2])/2)};}
const about=MD.about(stat);
const r4=x=>{const r=Math.sign(x)*Math.round(Math.abs(x)*1e4)/1e4;return Object.is(r,-0)?0:r;};   // по модулю: зеркальные точки остаются зеркальными
fs.writeFileSync(path.join(OUT,ID+'.json'),JSON.stringify({V:E.V.map(v=>v.map(r4)),P:E.P,lab:[],L:[],eye:[],about,ticket:TICKET,marks:'workshop-m3k8w/tools/lineplates/marks/'+ID+'.json',stat})+'\n');
console.log(`${ID}: штрихов ${stat.strokes} (+ cross ${stat.cross} — пропущены), с зеркалом ${stat.withMirror}, слито дублей ${stat.dup}; узлов ${stat.nodes}, рёбер ${stat.edges}; продлено ${stat.ext.length}, висячих ${stat.hang.length}, не легло точек ${stat.miss}`);
console.log(`${ID}: кусков ${stat.regions}, обрезков приклеено ${stat.glued}, линий внутри куска ${stat.inner}; плит ${stat.plates} (мелких < ${O.small/100} см² — ${stat.small}), узлов «улетело» ${stat.fly}, мостиков ${stat.bridges}, на оси ${stat.axis}`);
if(WC)console.log(`${ID}: срез кончика z = ${MD.wall} мм — срезано плит ${WC.cut}, ушло целиком ${WC.gone}, плит среза ${WC.caps} (${stat.wall.capArea/100} см²), не сложилось ${WC.bad}`);
console.log(`${ID}: неплоскость ${stat.flat0} → ${stat.flat} мм (сдвиг до ${stat.moved} мм), край от линии макс. ${stat.edgeOff} мм, медиана ${stat.offMed}, p90 ${stat.offP90} (до выравнивания ${stat.off0Med} / ${stat.off0P90}; > 3 мм — ${off3} из ${off.length}), шагов выравнивания ${lv.it}, рёбер у одной плиты ${e1}, у трёх и больше ${e3}, симметрия ${stat.sym?'да':'НЕТ'}; ${(ms/1000).toFixed(1)} с`);
cp.execFileSync(process.execPath,[path.join(__dirname,'make-shepherd.js'),ID],{stdio:'inherit'});

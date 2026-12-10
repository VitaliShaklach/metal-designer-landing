/* ---------- сборщик плит из граней модели: CLI (#232, #233; спека docs/superpowers/specs/2026-12-10-shepherd-plus-design.md, план docs/superpowers/plans/2026-12-10-shepherd-plus.md, задача 3) ----------
   node workshop-m3k8w/tools/facet-plates.js <N> [deg=<градусы> tol=<мм>]   (deg= и tol= — только для новых кругов, N > 4)
   Модель — workshop-m3k8w/models/shepherdplus/shepherd-plus.glb (в git не идёт; переменная окружения FP_GLB — другой путь, для тестов), id shepherdplusp<N>.
   Круг 1: каждая грань модели — отдельная плита, 1 в 1: без слияния, без чистки, без выравнивания (треугольник и так плоский), без симметрии (модель несимметрична).
   Круги 2–4: соседние почти плоские грани сливаются в одну плиту (fp-core.js: угол и допуск — 5°/2 мм, 12°/5, 15°/6), плиты выравниваются в плоскость с общими углами (lpLevel без симметрии),
   края не спрямляются; зигзаги границ и отход фигуры от модели считаются в отчёт.
   Отход не больше допуска круга (критерий #233): выравнивание плит может увести общий угол дальше допуска — тогда куски у этого угла сливаются заново с допуском вдвое меньше
   (потом вчетверо, потом — отдельными треугольниками), и плиты выравниваются снова.
   Размер — оригинальный Meshy (Г2): единицы GLB — метры, высота 810 мм.
   GLB → parseGLB → owMesh (кадр мастерской, высота 1000) → ×H0/1000 → сварка по положению (lpWeldMesh) → fpMerge → fpPolys → (при слиянии: lpLevel → lpWeld) → tools/lineplates/<id>.json → node tools/make-shepherd.js <id>
   → js/plates-<id>.js, tools/report-<id>.md, tools/img/<id>_*.png. Детерминированно: та же модель → те же файлы (байт в байт). */
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),L=require('./lp-core.js'),FP=require('./fp-core.js');
const JS=path.join(__dirname,'..','js'),OUT=path.join(__dirname,'lineplates');
function fail(t){console.error('facet-plates: '+t);process.exit(1);}
const [NS,...ARGS]=process.argv.slice(2),USAGE='node workshop-m3k8w/tools/facet-plates.js <N — номер круга> [deg=<градусы> tol=<мм>]';
if(!/^[1-9]\d*$/.test(NS||''))fail(USAGE);
// пороги слияния по кругам (Global Constraints плана): угол между гранью и куском, ° / не дальше от плоскости куска, мм
const ROUNDS={1:[0,0],2:[5,2],3:[12,5],4:[15,6]};
const A={};for(const a of ARGS){const m=/^(deg|tol)=(\d+(?:\.\d+)?)$/.exec(a);if(!m||+m[2]<=0)fail(`не понял «${a}»: ${USAGE}`);A[m[1]]=+m[2];}
if(ROUNDS[NS]&&ARGS.length)fail(`у круга ${NS} пороги заданы (${ROUNDS[NS][0]}° / ${ROUNDS[NS][1]} мм); новые пороги — новым номером: facet-plates.js 5 deg=… tol=…`);
if(!ROUNDS[NS]&&!(A.deg&&A.tol))fail(`круг ${NS} новый — нужны оба порога: deg=<градусы> tol=<мм>`);
const [DEG,TOL]=ROUNDS[NS]||[A.deg,A.tol],MERGE=DEG>0;
const GLB=process.env.FP_GLB||path.join(__dirname,'..','models','shepherdplus','shepherd-plus.glb');
if(!fs.existsSync(GLB))fail(`нет модели «${GLB}» (в git она не идёт): положить shepherd-plus.glb в workshop-m3k8w/models/shepherdplus/`);
const ID='shepherdplusp'+NS,TICKET=NS==='1'?232:233;
// пороги отчёта (не режут и не чистят, только считают, Г3): мелкая плита < 15 см², узкая < 15 мм, короткое ребро < 13 мм — пороги мастерской
const O={deg:DEG,tol:TOL,small:1500,narrow:15,short:13};

const ctx={console,Math,TextDecoder,Blob};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(['mesh','tlines','ow-core'].map(f=>fs.readFileSync(path.join(JS,f+'.js'),'utf8')).join('\n;\n'),ctx);
const b=fs.readFileSync(GLB);ctx.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const raw=vm.runInContext('(()=>{const m=parseGLB(buf),o=owMesh(m);let lo=Infinity,hi=-Infinity;m.V.forEach(p=>{lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);});return {V:o.V,F:o.F,h:hi-lo};})()',ctx);delete ctx.buf;
const H0=Math.round(raw.h*1000),k=H0/1000;   // высота модели в её размере, мм
// 810 мм записаны ещё в make-shepherd.js (H варианта) и js/figures.js: другая высота — сборщик фигуры молча растянул бы плиты, и «отход 0» стал бы неправдой
if(H0!==810)fail(`высота модели ${H0} мм, а фигура «Овчарка плюс» рассчитана на 810 мм (make-shepherd.js, js/figures.js) — это другая модель`);
const M=L.lpWeldMesh(raw.V.map(x=>x*k),raw.F);

const V0=[];for(let i=0;i<M.V.length;i+=3)V0.push([M.V[i],M.V[i+1],M.V[i+2]]);
const merged=FP.fpMerge(M.V,M.F,{deg:DEG,tol:TOL}),R=Int32Array.from(merged.R);
let polys=FP.fpPolys(M.V,M.F,R),V=V0,P=polys.P,flat=0,off={max:0,mean:0},zig={zig:[],plates:[]},dropped=0,refit=0,rings=merged.rings;
if(MERGE){let lv,next=merged.n;const level=new Map();   // level: сколько раз кусок уже сливали заново
  for(;;){lv=L.lpLevel(V0,polys.P,{anchor:V0,sym:false});
    // та же мера, что в отчёте (fpOff): и сдвиг углов, и внутренние точки куска от его выровненной плоскости
    off=FP.fpOff(M.V,M.F,R,lv.V,polys.P);const far=new Set(polys.src.filter((_,f)=>off.plate[f]>TOL));
    const T=new Map();R.forEach((r,t)=>{if(!far.has(r))return;if(!T.has(r))T.set(r,[]);T.get(r).push(t);});
    const todo=[...T].filter(([,ts])=>ts.length>1).sort((a,b)=>a[0]-b[0]);if(!todo.length)break;   // каждый проход делит куски — в пределе одни треугольники, цикл конечен
    for(const [r,ts] of todo){const k=(level.get(r)||0)+1,sub=new Uint32Array(ts.length*3);ts.forEach((t,i)=>{for(let j=0;j<3;j++)sub[i*3+j]=M.F[t*3+j];});
      const q=FP.fpMerge(M.V,sub,k<3?{deg:DEG,tol:TOL/2**k}:{deg:0,tol:0}),id=new Map();
      ts.forEach((t,i)=>{if(!id.has(q.R[i])){id.set(q.R[i],next);level.set(next,k);next++;}R[t]=id.get(q.R[i]);});rings+=q.rings;refit++;}
    polys=FP.fpPolys(M.V,M.F,R);}
  const w=L.lpWeld(lv.V,polys.P);
  // off — с последнего прохода, до сварки: номера вершин и кусков те же, что у модели (сварка двигает не больше 0,01 мм)
  V=w.V;P=w.P;flat=lv.dev;dropped=w.dropped;zig=FP.fpZig(V,P,{dev:3});
  if(flat>0.01)fail(`круг ${NS}: плиты не выровнялись в плоскость, неплоскость ${flat.toFixed(3)} мм больше 0,01`);
  if(off.max>TOL)fail(`круг ${NS}: отход ${off.max.toFixed(2)} мм больше допуска ${TOL} мм даже без слияния у этих углов`);}

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>Math.hypot(a[0],a[1],a[2]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const area=Q=>{let s=[0,0,0];Q.forEach((i,k)=>{const c=cross(V[i],V[Q[(k+1)%Q.length]]);s=[s[0]+c[0],s[1]+c[1],s[2]+c[2]];});return len(s)/2;};
// ширина плиты — наименьшая по сторонам: самая дальняя вершина от прямой стороны (у треугольника — наименьшая высота)
const width=Q=>Math.min(...Q.map((i,k)=>{const a=V[i],d=sub(V[Q[(k+1)%Q.length]],a),l=len(d);return l<1e-9?0:Math.max(...Q.map(j=>len(cross(sub(V[j],a),d))/l));}));
// рёбра: сколько плит у каждого
const E=new Map();P.forEach(Q=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=a<b?a+'_'+b:b+'_'+a;E.set(key,(E.get(key)||0)+1);}));
let edgesOne=0,edgesMany=0,short=0;E.forEach((c,key)=>{if(c===1)edgesOne++;if(c>2)edgesMany++;const [a,b]=key.split('_').map(Number);if(len(sub(V[a],V[b]))<O.short)short++;});

// у круга без слияния отход и неплоскость — ноль по построению: плита и есть треугольник модели (это проверяет тест, сверяя файл с самим GLB)
const r2=x=>Math.round(x*100)/100,r5=x=>Math.ceil(x*1e5)/1e5;
const stat={tris:M.F.length/3,plates:P.length,rings,small:P.filter(Q=>area(Q)<O.small).length,narrow:P.filter(Q=>width(Q)<O.narrow).length,short,
  zig:zig.zig.length,zigPlates:zig.plates,flat:r5(flat),offMax:r2(off.max),offMean:r2(off.mean),edgesOne,edgesMany,opts:O};
if(MERGE)stat.refit=refit;
if(dropped)stat.dropped=dropped;
const about=`плиты сборщика \`tools/facet-plates.js ${NS}\` из граней модели Meshy \`shepherd-plus.glb\` (${stat.tris} треугольников): ${MERGE?`соседние грани слиты в плиту (угол ≤ ${DEG}°, не дальше ${TOL} мм от плоскости), плиты выровнены, края не спрямлялись,`:'грань = плита, без слияния и чистки,'} высота ${H0} мм, без симметрии`;
const r4=x=>{const r=Math.sign(x)*Math.round(Math.abs(x)*1e4)/1e4;return Object.is(r,-0)?0:r;};
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(path.join(OUT,ID+'.json'),JSON.stringify({V:V.map(v=>v.map(r4)),P,lab:[],L:[],eye:[],about,ticket:TICKET,stat})+'\n');
console.log(`${ID}: треугольников ${stat.tris}, вершин после сварки ${V.length}, высота ${H0} мм; плит ${stat.plates} (мелких < ${O.small/100} см² — ${stat.small}, узких < ${O.narrow} мм — ${stat.narrow}), рёбер короче ${O.short} мм — ${stat.short}; рёбер у одной плиты ${edgesOne}, у трёх и больше ${edgesMany}`+(MERGE?`; слияние ${DEG}° / ${TOL} мм: кусков разобрано на треугольники ${stat.rings}, слито заново из-за отхода ${refit}, плит пропало при сварке ${dropped}, зигзагов ${stat.zig} (плит ${stat.zigPlates.length}), неплоскость ${stat.flat} мм, отход макс. ${stat.offMax} / средн. ${stat.offMean} мм`:''));
cp.execFileSync(process.execPath,[path.join(__dirname,'make-shepherd.js'),ID],{stdio:'inherit'});

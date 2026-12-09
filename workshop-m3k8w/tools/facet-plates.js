/* ---------- сборщик плит из граней модели: CLI (#232, спека docs/superpowers/specs/2026-12-10-shepherd-plus-design.md, план docs/superpowers/plans/2026-12-10-shepherd-plus.md, задача 3) ----------
   node workshop-m3k8w/tools/facet-plates.js <N>
   Модель — workshop-m3k8w/models/shepherdplus/shepherd-plus.glb (в git не идёт; переменная окружения FP_GLB — другой путь, для тестов), id shepherdplusp<N>.
   Круг 1: каждая грань модели — отдельная плита, 1 в 1: без слияния, без чистки, без выравнивания (треугольник и так плоский), без симметрии (модель несимметрична).
   Круги 2–4 (слияние соседних граней) — следующий тикет.
   Размер — оригинальный Meshy (Г2): единицы GLB — метры, высота 810 мм.
   GLB → parseGLB → owMesh (кадр мастерской, высота 1000) → ×H0/1000 → сварка по положению (lpWeldMesh) → плиты → tools/lineplates/<id>.json → node tools/make-shepherd.js <id>
   → js/plates-<id>.js, tools/report-<id>.md, tools/img/<id>_*.png. Детерминированно: та же модель → те же файлы (байт в байт). */
const fs=require('fs'),path=require('path'),vm=require('vm'),cp=require('child_process'),L=require('./lp-core.js');
const JS=path.join(__dirname,'..','js'),OUT=path.join(__dirname,'lineplates');
function fail(t){console.error('facet-plates: '+t);process.exit(1);}
const NS=process.argv[2];
if(!/^[1-9]\d*$/.test(NS||''))fail('node workshop-m3k8w/tools/facet-plates.js <N — номер круга, сейчас только 1>');
if(NS!=='1')fail(`круг ${NS}: круги 2–4 (слияние граней) — следующий тикет, пока собирается только круг 1`);
const GLB=process.env.FP_GLB||path.join(__dirname,'..','models','shepherdplus','shepherd-plus.glb');
if(!fs.existsSync(GLB))fail(`нет модели «${GLB}» (в git она не идёт): положить shepherd-plus.glb в workshop-m3k8w/models/shepherdplus/`);
const ID='shepherdplusp'+NS,TICKET=232;
// пороги отчёта (не режут и не чистят, только считают, Г3): мелкая плита < 15 см², узкая < 15 мм, короткое ребро < 13 мм — пороги мастерской
const O={deg:0,tol:0,small:1500,narrow:15,short:13};

const ctx={console,Math,TextDecoder,Blob};ctx.window=ctx;vm.createContext(ctx);
vm.runInContext(['mesh','tlines','ow-core'].map(f=>fs.readFileSync(path.join(JS,f+'.js'),'utf8')).join('\n;\n'),ctx);
const b=fs.readFileSync(GLB);ctx.buf=b.buffer.slice(b.byteOffset,b.byteOffset+b.length);
const raw=vm.runInContext('(()=>{const m=parseGLB(buf),o=owMesh(m);let lo=Infinity,hi=-Infinity;m.V.forEach(p=>{lo=Math.min(lo,p[1]);hi=Math.max(hi,p[1]);});return {V:o.V,F:o.F,h:hi-lo};})()',ctx);delete ctx.buf;
const H0=Math.round(raw.h*1000),k=H0/1000;   // высота модели в её размере, мм
// 810 мм записаны ещё в make-shepherd.js (H варианта) и js/figures.js: другая высота — сборщик фигуры молча растянул бы плиты, и «отход 0» стал бы неправдой
if(H0!==810)fail(`высота модели ${H0} мм, а фигура «Овчарка плюс» рассчитана на 810 мм (make-shepherd.js, js/figures.js) — это другая модель`);
const M=L.lpWeldMesh(raw.V.map(x=>x*k),raw.F);

const V=[];for(let i=0;i<M.V.length;i+=3)V.push([M.V[i],M.V[i+1],M.V[i+2]]);
const P=[];for(let i=0;i<M.F.length;i+=3)P.push([M.F[i],M.F[i+1],M.F[i+2]]);

const sub=(a,b)=>[a[0]-b[0],a[1]-b[1],a[2]-b[2]],len=a=>Math.hypot(a[0],a[1],a[2]),cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
const area=Q=>{let s=[0,0,0];Q.forEach((i,k)=>{const c=cross(V[i],V[Q[(k+1)%Q.length]]);s=[s[0]+c[0],s[1]+c[1],s[2]+c[2]];});return len(s)/2;};
// ширина плиты — наименьшая по сторонам: самая дальняя вершина от прямой стороны (у треугольника — наименьшая высота)
const width=Q=>Math.min(...Q.map((i,k)=>{const a=V[i],d=sub(V[Q[(k+1)%Q.length]],a),l=len(d);return l<1e-9?0:Math.max(...Q.map(j=>len(cross(sub(V[j],a),d))/l));}));
// рёбра: сколько плит у каждого
const E=new Map();P.forEach(Q=>Q.forEach((a,k)=>{const b=Q[(k+1)%Q.length],key=a<b?a+'_'+b:b+'_'+a;E.set(key,(E.get(key)||0)+1);}));
let edgesOne=0,edgesMany=0,short=0;E.forEach((c,key)=>{if(c===1)edgesOne++;if(c>2)edgesMany++;const [a,b]=key.split('_').map(Number);if(len(sub(V[a],V[b]))<O.short)short++;});

// отход и неплоскость круга 1 — ноль по построению: плита и есть треугольник модели (это проверяет тест, сверяя файл с самим GLB)
const stat={tris:M.F.length/3,plates:P.length,rings:0,small:P.filter(Q=>area(Q)<O.small).length,narrow:P.filter(Q=>width(Q)<O.narrow).length,short,
  zig:0,zigPlates:[],flat:0,offMax:0,offMean:0,edgesOne,edgesMany,opts:O};
const about=`плиты сборщика \`tools/facet-plates.js ${NS}\` из граней модели Meshy \`shepherd-plus.glb\` (${stat.tris} треугольников): грань = плита, без слияния и чистки, высота ${H0} мм, без симметрии`;
const r4=x=>{const r=Math.sign(x)*Math.round(Math.abs(x)*1e4)/1e4;return Object.is(r,-0)?0:r;};
fs.mkdirSync(OUT,{recursive:true});
fs.writeFileSync(path.join(OUT,ID+'.json'),JSON.stringify({V:V.map(v=>v.map(r4)),P,lab:[],L:[],eye:[],about,ticket:TICKET,stat})+'\n');
console.log(`${ID}: треугольников ${stat.tris}, вершин после сварки ${V.length}, высота ${H0} мм; плит ${stat.plates} (мелких < ${O.small/100} см² — ${stat.small}, узких < ${O.narrow} мм — ${stat.narrow}), рёбер короче ${O.short} мм — ${stat.short}; рёбер у одной плиты ${edgesOne}, у трёх и больше ${edgesMany}`);
cp.execFileSync(process.execPath,[path.join(__dirname,'make-shepherd.js'),ID],{stdio:'inherit'});

// сборщик плит из граней модели (#232, план docs/superpowers/plans/2026-12-10-shepherd-plus.md, задача 3): node --test workshop-m3k8w/tools/facet-plates.test.js
// Нужна модель workshop-m3k8w/models/shepherdplus/shepherd-plus.glb (в git не идёт). Нет файла — тесты ПАДАЮТ, не пропускаются: пропуск прячет провал.
// Тест круга 1 пересобирает настоящие файлы фигуры (сборка детерминированная — они не меняются).
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),path=require('path'),cp=require('child_process');
const T=__dirname,CLI=path.join(T,'facet-plates.js'),GLB=path.join(T,'..','models','shepherdplus','shepherd-plus.glb');
const OUT=path.join(T,'lineplates','shepherdplusp1.json'),PLATES=path.join(T,'..','js','plates-shepherdplusp1.js'),REPORT=path.join(T,'report-shepherdplusp1.md');
const run=(args,env)=>cp.spawnSync(process.execPath,[CLI,...args],{encoding:'utf8',env:Object.assign({},process.env,env),maxBuffer:1<<26});
const need=()=>assert.ok(fs.existsSync(GLB),'нет модели — положить shepherd-plus.glb в workshop-m3k8w/models/shepherdplus/');

// треугольники прямо из файла GLB, мм (без движка мастерской)
function glbTris(){const b=fs.readFileSync(GLB),jl=b.readUInt32LE(12),j=JSON.parse(b.slice(20,20+jl)),bin=b.slice(28+jl),out=[];
  const read=n=>{const a=j.accessors[n],v=j.bufferViews[a.bufferView],at=(v.byteOffset||0)+(a.byteOffset||0),w={5123:2,5125:4,5126:4}[a.componentType],dim={SCALAR:1,VEC3:3}[a.type],step=v.byteStride||w*dim;
    return Array.from({length:a.count},(_,i)=>Array.from({length:dim},(_,k)=>{const o=at+i*step+k*w;return a.componentType===5126?bin.readFloatLE(o):w===2?bin.readUInt16LE(o):bin.readUInt32LE(o);}));};
  for(const m of j.meshes)for(const p of m.primitives){const V=read(p.attributes.POSITION),I=read(p.indices).map(x=>x[0]);for(let i=0;i<I.length;i+=3)out.push([I[i],I[i+1],I[i+2]].map(n=>V[n].map(x=>x*1000)));}
  return out;}

test('нет модели → код 1 и понятный текст',()=>{
  const r=run(['1'],{FP_GLB:path.join(T,'нет-такого.glb')});
  assert.strictEqual(r.status,1);
  assert.match(r.stderr,/нет модели .*положить shepherd-plus\.glb в workshop-m3k8w\/models\/shepherdplus\//);});

test('новый круг без порогов, пороги у кругов 1–4 и непонятный аргумент — ошибка, код 1 (#233)',()=>{
  for(const a of [['5'],['5','deg=8'],['2','deg=8','tol=3'],['5','deg=x','tol=3'],['5','deg=0','tol=3']]){const r=run(a);assert.strictEqual(r.status,1,a.join(' '));assert.match(r.stderr,/facet-plates/,a.join(' '));}});

test('без номера или с мусором — подсказка и код 1',()=>{
  for(const a of [[],['0'],['abc']]){const r=run(a);assert.strictEqual(r.status,1,a.join());assert.match(r.stderr,/facet-plates\.js <N/);}});

test('круг 1: грань = плита — 2628 плит, отход 0, замкнуто; файлы фигуры и отчёт; повторный запуск — те же байты',()=>{
  need();
  const r=run(['1']);assert.strictEqual(r.status,0,r.stderr);
  const a=fs.readFileSync(OUT,'utf8'),J=JSON.parse(a),s=J.stat;
  assert.strictEqual(s.tris,2628);assert.strictEqual(s.plates,2628);assert.strictEqual(J.P.length,2628);assert.strictEqual(J.V.length,1316);
  assert.ok(J.P.every(Q=>Q.length===3),'каждая плита — треугольник модели');
  assert.strictEqual(s.offMax,0);assert.strictEqual(s.offMean,0);assert.strictEqual(s.edgesOne,0);assert.strictEqual(s.edgesMany,0);
  assert.strictEqual(s.rings,0);assert.strictEqual(s.zig,0);assert.deepStrictEqual(s.zigPlates,[]);assert.ok(s.flat<=0.01);
  assert.strictEqual(J.ticket,232);
  // замкнутость — по самому файлу, а не по тому, что сборщик о себе написал
  const E=new Map();J.P.forEach(Q=>Q.forEach((v,k)=>{const w=Q[(k+1)%Q.length],key=Math.min(v,w)+'_'+Math.max(v,w);E.set(key,(E.get(key)||0)+1);}));
  assert.ok([...E.values()].every(c=>c===2));
  // «грань = плита, отход 0» — по самому GLB, а не по тому, что сборщик о себе написал: те же треугольники в тех же местах (единицы GLB — метры; кадр плит отличается только сдвигом)
  const model=glbTris(),low=pts=>[0,1,2].map(k=>pts.reduce((m,p)=>Math.min(m,p[k]),Infinity)),lm=low(model.flat()),lv=low(J.V);
  // каждая вершина модели — та же вершина плит с точностью 0,01 мм (не округлением: на границе округления соседние числа расходятся)
  const near=p=>{const q=p.map((x,k)=>x-lm[k]+lv[k]);let best=-1,d=Infinity;J.V.forEach((v,i)=>{const r=Math.hypot(v[0]-q[0],v[1]-q[1],v[2]-q[2]);if(r<d){d=r;best=i;}});assert.ok(d<0.01,'вершина модели дальше 0,01 мм от плит: '+d);return best;};
  const key=tris=>tris.map(t=>[...t].sort((x,y)=>x-y).join()).sort();
  assert.deepStrictEqual(key(J.P),key(model.map(t=>t.map(near))));
  // размер оригинальный (Г2): высота 810 мм
  const ys=J.V.map(v=>v[1]);assert.ok(Math.abs(Math.max(...ys)-Math.min(...ys)-810)<0.1,'высота '+(Math.max(...ys)-Math.min(...ys)));
  assert.ok(s.small>0&&s.narrow>0&&s.short>0,'мелкие, узкие и короткие рёбра посчитаны (Г3): '+[s.small,s.narrow,s.short]);
  const pl=fs.readFileSync(PLATES,'utf8'),rep=fs.readFileSync(REPORT,'utf8');
  assert.match(pl,/MODELS_POLY\.shepherdplusp1=/);
  assert.match(rep,/Замкнутость \/ симметрия.*симметрия — не проверяется/);
  assert.match(rep,/\| Плит конвейера \(вход\) \| 2628 \|/);assert.match(rep,/\| Деталей → позиций на резку \| \d+ → \d+/);
  assert.match(rep,/Габарит Ш × В × Г \| \d+ × 810 × \d+ мм/);
  assert.doesNotMatch(rep,/несимметричные точки/);
  ['front','side','iso'].forEach(v=>assert.ok(fs.existsSync(path.join(T,'img','shepherdplusp1_'+v+'.png')),v));
  const r2=run(['1']);assert.strictEqual(r2.status,0,r2.stderr);
  assert.strictEqual(fs.readFileSync(OUT,'utf8'),a);assert.strictEqual(fs.readFileSync(PLATES,'utf8'),pl);assert.strictEqual(fs.readFileSync(REPORT,'utf8'),rep);});

// #233 круги со слиянием: пересобирают настоящие файлы фигуры (детерминированно)
for(const [n,deg,tol] of [[2,5,2],[3,12,5],[4,15,6]])test(`круг ${n} (${deg}° / ${tol} мм): плит меньше, замкнуто, плоские, отход не больше допуска; повторный запуск — те же байты`,()=>{
  need();
  const id='shepherdplusp'+n,out=path.join(T,'lineplates',id+'.json'),pl=path.join(T,'..','js','plates-'+id+'.js'),rp=path.join(T,'report-'+id+'.md');
  const r=run([String(n)]);assert.strictEqual(r.status,0,r.stderr);
  const a=fs.readFileSync(out,'utf8'),J=JSON.parse(a),s=J.stat;
  assert.ok(s.plates<2628&&s.plates===J.P.length,'плит '+s.plates);assert.strictEqual(J.ticket,233);
  assert.deepStrictEqual([s.opts.deg,s.opts.tol],[deg,tol]);
  const E=new Map();J.P.forEach(Q=>Q.forEach((v,k)=>{const w=Q[(k+1)%Q.length],key=Math.min(v,w)+'_'+Math.max(v,w);E.set(key,(E.get(key)||0)+1);}));
  assert.strictEqual([...E.values()].filter(c=>c===1).length,0,'щели');assert.strictEqual([...E.values()].filter(c=>c>2).length,0,'ребро у трёх плит');
  assert.strictEqual(s.edgesOne,0);assert.strictEqual(s.edgesMany,0);
  // плоскость плиты — по самому файлу: нормаль Ньюэлла через центр, вершины не дальше 0,02 мм (в файле округление до 0,0001, плоскость МНК чуть отличается от Ньюэлла)
  let flat=0;J.P.forEach(Q=>{const V=Q.map(i=>J.V[i]),c=[0,1,2].map(k=>V.reduce((m,p)=>m+p[k],0)/V.length),nn=[0,0,0];V.forEach((p,i)=>{const q=V[(i+1)%V.length];for(let k=0;k<3;k++)nn[k]+=(p[(k+1)%3]-q[(k+1)%3])*(p[(k+2)%3]+q[(k+2)%3]);});
    const l=Math.hypot(...nn)||1;V.forEach(p=>flat=Math.max(flat,Math.abs(nn.reduce((m,x,k)=>m+x/l*(p[k]-c[k]),0))));});
  assert.ok(s.flat<=0.01,'неплоскость '+s.flat);assert.ok(flat<=0.02,'неплоскость по файлу '+flat);
  assert.ok(s.offMax>0&&s.offMax<=tol,'отход '+s.offMax+' при допуске '+tol);assert.ok(s.offMean<=s.offMax);
  const rep=fs.readFileSync(rp,'utf8');assert.match(rep,/Зигзагов на границах плит/);assert.match(rep,/разобранных обратно на треугольники/);
  if(s.zigPlates.length)['front','side','iso'].forEach(v=>assert.ok(fs.existsSync(path.join(T,'img',id+'_zig_'+v+'.png')),v));
  const plates=fs.readFileSync(pl,'utf8'),r2=run([String(n)]);assert.strictEqual(r2.status,0,r2.stderr);
  assert.strictEqual(fs.readFileSync(out,'utf8'),a);assert.strictEqual(fs.readFileSync(pl,'utf8'),plates);assert.strictEqual(fs.readFileSync(rp,'utf8'),rep);});

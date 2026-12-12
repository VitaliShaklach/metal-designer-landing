// #235 форма заготовки по шагам: кадры «плоский лист → после каждого сгиба» с одного ракурса. node --test workshop-m3k8w/tools/bend-shape.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),P=path.join(ROOT,'horse-r4t9p/js');
const c={console,TextDecoder,Math,Date};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','../../workshop-m3k8w/js/plates-horsep37','prod','slots','sheets','bend','bendseq'].map(f=>fs.readFileSync(path.join(P,f+'.js'),'utf8')).join('\n;\n'),c);
vm.runInContext('MODELS_POLY.horse=MODELS_POLY.horsep37',c);   // числа и номера деталей в тестах — плиты 37; на странице коня с 13.12 — плиты 38
const run=s=>vm.runInContext(s,c),get=s=>JSON.parse(run(`JSON.stringify(${s})`));
run(`HE=modelPoly('horse');HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);pairNumbers(HR,HE.V);no=pi=>HR.parts[pi].no;
  TWP=partTwins(HR,HE.V);G5I=[8,14,20,31,32,35,46].map(n=>HR.parts.find(p=>p.no===n).id);PB=bendPlanBlanks(HR,HE.V,{sheet:[1250,2500],bends:6,corner:false,groups:[G5I,G5I.map(p=>TWP[p])]},{t:2,gap:.5,useT:true});   /* #242: Г5 — ручная группа с углом коробки, через corner:false */blankNumbers(PB.BL,HR);bendSeqApply(PB.BL,HR,HE.V,PB.P.J);blankTwins(PB.BL,HR,PB.P.J);
  G5=PB.BL.find(b=>b.parts.map(no).sort((x,y)=>x-y).join()==='8,14,20,31,32,35,46');
  mid=P=>P.reduce((a,q)=>[a[0]+q[0]/P.length,a[1]+q[1]/P.length],[0,0]);flatOf=b=>new Map(b.regions.map(z=>[z.pi,mid(z.pts)]));
  F=bendShapeFrames(G5,HR,HE.V,PB.P.J,{flat:flatOf(G5)});`);
const dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1],a[2]-b[2]);
const frames=()=>get('F.frames');

test('Г5: кадров 7 — плоский лист и по кадру на сгиб, в порядке гибки на столе',()=>{
  const f=frames();
  assert.deepStrictEqual(f.map(x=>x.k),[0,1,2,3,4,5,6]);
  assert.deepStrictEqual(f.slice(1).map(x=>x.id),get('G5.order'));
  assert.deepStrictEqual(f.map(x=>x.next),get('[...G5.order,null]'));
  assert.deepStrictEqual(f[0].moved,[]);
});

test('Г5: оранжевое на шаге — то, что свисает на столе (одни и те же детали на обоих листах)',()=>{
  const f=frames(),mv=get('G5.seq.steps.map(s=>s.move.slice().sort((a,b)=>a-b))');
  f.slice(1).forEach((x,i)=>assert.deepStrictEqual(x.moved.slice().sort((a,b)=>a-b),mv[i]));
  f.forEach(x=>x.parts.forEach(p=>assert.strictEqual(p.move,x.moved.includes(p.pi))));
});

test('Г5: ракурс один — на шаге сдвинулись только оранжевые детали, остальные стоят где стояли',()=>{
  const f=frames();
  for(let k=1;k<f.length;k++)f[k].parts.forEach(p=>{const was=f[k-1].parts.find(q=>q.pi===p.pi),d=Math.max(...p.P.map((q,i)=>dist(q,was.P[i])));
    if(p.move)assert.ok(d>1,`сгиб ${k}: деталь ${p.pi} оранжевая, а не сдвинулась`);else assert.ok(d<1e-6,`сгиб ${k}: деталь ${p.pi} серая, а сдвинулась на ${d}`);});
});

test('Г5: первый кадр — плоский и лежит как на картинках развёртки, последний — форма модели',()=>{
  // плоскость: разогнуть наклон (tilt) — все точки на одной высоте
  const f=frames(),a=get('F.tilt')*Math.PI/180,z=f[0].parts.flatMap(p=>p.P.map(q=>-q[1]*Math.sin(a)+q[2]*Math.cos(a)));
  assert.ok(Math.max(...z)-Math.min(...z)<.5,'первый кадр не плоский');
  // как на развёртке: середины деталей — в ту же сторону друг от друга (расхождение — только поправка на толщину)
  const flat=new Map(get('[...flatOf(G5)]')),at=f[0].parts.map(p=>{const m=p.P.reduce((s,q)=>[s[0]+q[0]/p.P.length,s[1]+(q[1]*Math.cos(a)+q[2]*Math.sin(a))/p.P.length],[0,0]);return [m,flat.get(p.pi)];});
  const c0=[0,1].map(i=>at.reduce((s,x)=>s+x[0][i]/at.length,0)),c1=[0,1].map(i=>at.reduce((s,x)=>s+x[1][i]/at.length,0));
  at.forEach(([m,w])=>assert.ok(Math.hypot(m[0]-c0[0]-(w[0]-c1[0]),m[1]-c0[1]-(w[1]-c1[1]))<8,'плоский кадр повёрнут или зеркален против развёртки'));
  // последний кадр — жёсткая копия модели: расстояния между всеми вершинами те же
  const last=f[6].parts.flatMap(p=>p.P),mod=get(`F.frames[6].parts.flatMap(p=>HR.parts[p.pi].full.map(i=>HE.V[i]))`);
  for(let i=0;i<last.length;i++)for(let j=0;j<i;j++)assert.ok(Math.abs(dist(last[i],last[j])-dist(mod[i],mod[j]))<.5,'после всех сгибов форма не как у модели');
});

test('масштаб один: общая рамка накрывает все кадры; линии сгиба — все, с номерами шагов',()=>{
  const f=frames(),[x0,y0,x1,y1]=get('F.box');
  f.forEach(x=>{x.parts.forEach(p=>p.P.forEach(q=>assert.ok(q[0]>=x0-1e-6&&q[0]<=x1+1e-6&&q[1]>=y0-1e-6&&q[1]<=y1+1e-6)));assert.deepStrictEqual(x.lines.map(l=>l.k),[1,2,3,4,5,6]);});
});

test('все заготовки коня 37: кадры строятся, на каждом сгибе что-то поворачивается, неподвижная деталь не оранжевая никогда',()=>{
  assert.ok(run(`PB.BL.every(b=>{const F=bendShapeFrames(b,HR,HE.V,PB.P.J,{flat:flatOf(b)});return F.frames.length===b.bends.length+1&&b.parts.includes(F.root)&&F.frames.slice(1).every(f=>f.moved.length>0&&f.moved.length<b.parts.length&&!f.moved.includes(F.root))&&F.box.every(Number.isFinite);})`));
});

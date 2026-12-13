// #244 плиты под углом не склеиваются в одну деталь: плиты сравниваются целиком, а не по треугольникам. node --test workshop-m3k8w/tools/mesh-glue.test.js
const test=require('node:test'),assert=require('node:assert'),fs=require('fs'),vm=require('vm'),path=require('path');
const ROOT=path.join(__dirname,'../..'),JS=d=>path.join(ROOT,d,'js');
const last=Math.max(...fs.readdirSync(JS('workshop-m3k8w')).map(f=>+(/^plates-horsep(\d+)\.js$/.exec(f)||[])[1]||0));   // только последний круг коня (.claude/rules/smoke.md)
const load=(dir,plates)=>{const c={console,TextDecoder,Math,Map,Set};vm.createContext(c);
  vm.runInContext(['mesh','edit','models-poly','figures',...plates,'prod'].map(f=>fs.readFileSync(path.join(JS(dir),f+'.js'),'utf8')).join('\n;\n'),c);return c;};
const FIGS=[['workshop-m3k8w','horsep'+last],['horse-r4t9p','horse']];
const deg=(a,b)=>{const d=a[0]*b[0]+a[1]*b[1]+a[2]*b[2];return Math.acos(Math.max(-1,Math.min(1,d/Math.hypot(...a)/Math.hypot(...b))))*180/Math.PI;};
// нормаль плиты по Ньюэллу — по её контуру из файла фигуры, а не по треугольникам движка
const newell=Q=>Q.reduce((n,p,i)=>{const q=Q[(i+1)%Q.length];return [n[0]+(p[1]-q[1])*(p[2]+q[2]),n[1]+(p[2]-q[2])*(p[0]+q[0]),n[2]+(p[0]-q[0])*(p[1]+q[1])];},[0,0,0]);

for(const [dir,id] of FIGS){
  const c=load(dir,['plates-'+id]),get=s=>JSON.parse(vm.runInContext(`JSON.stringify(${s})`,c));
  vm.runInContext(`E=modelPoly('${id}');b=polyBase(E.V,E.P,E.S);R=buildParts(b,1.5,1.5);TW=pairNumbers(R,E.V)`,c);
  const E=get('({V:E.V,P:E.P})'),parts=get('R.parts.map(p=>({no:p.no,n:p.n,area:p.area,W:p.W,pl:[...new Set(p.tris.map(t=>b.T[t]))]}))'),TW=get('TW'),N=E.P.map(f=>newell(f.map(i=>E.V[i])));
  test(`${dir}, ${id}: в каждой детали плиты лежат в одной плоскости (не больше 1,5°)`,()=>{
    const bad=parts.map(p=>[p.no,Math.max(...p.pl.flatMap(a=>p.pl.map(q=>deg(N[a],N[q]))))]).filter(x=>x[1]>1.5).map(x=>`${x[0]} (${x[1].toFixed(0)}°)`);
    assert.deepStrictEqual(bad,[]);
  });
  test(`${dir}, ${id}: у каждой детали есть зеркальная пара, или она сама симметрична`,()=>{
    assert.deepStrictEqual(parts.filter((p,i)=>TW[i]<0).map(p=>p.no),[]);
  });
  test(`${dir}, ${id}: задняя стенка и две боковые полосы — три детали, полосы — пара N / N.1 с одним размером`,()=>{
    const back=E.P.findIndex(f=>f.every(i=>Math.abs(E.V[i][2])<1e-3)),w=parts.findIndex(p=>p.pl.includes(back));
    assert.deepStrictEqual(parts[w].pl,[back],'в детали стенки только сама стенка');assert.strictEqual(TW[w],w,'стенка симметрична сама себе');
    const strips=get(`R.parts[${w}].adj`).filter(i=>Math.abs(N[parts[i].pl[0]][0])/Math.hypot(...N[parts[i].pl[0]])>.9&&Math.abs(deg(N[back],N[parts[i].pl[0]])-76)<1);
    assert.strictEqual(strips.length,2);assert.strictEqual(TW[strips[0]],strips[1]);
    const [a,q]=strips.map(i=>parts[i]).sort((x,y)=>x.no-y.no);assert.strictEqual(+(q.no-a.no).toFixed(1),.1);assert.ok(Math.abs(a.area-q.area)<.01*a.area&&Math.abs(a.W-q.W)<1);
  });
}

// стенка 100 × 100 и полоса под 76°; у полосы на общей кромке точка в 0,02 мм от линии — тонкий треугольник полосы (1 мм²) лежит ровно в плоскости стенки
const MODEL=`V=[[0,0,0],[100,0,0],[100,100,0],[0,100,0],[-.02,50,0],[-9.7,0,38.8],[-9.7,100,38.8]];F=[[0,1,2],[0,2,3],[0,3,4],[0,4,5],[4,6,5],[4,3,6]];T=[0,0,1,1,1,1]`;
for(const dir of ['workshop-m3k8w','horse-r4t9p']){
  const c=load(dir,[]),get=s=>JSON.parse(vm.runInContext(`JSON.stringify(${s})`,c));vm.runInContext(MODEL,c);
  test(`${dir}: тонкий треугольник плиты в плоскости соседней не склеивает плиты`,()=>{
    assert.deepStrictEqual(get('buildParts({V,F,T},1.5,1.5).parts.map(p=>p.tris.slice().sort())'),[[0,1],[2,3,4,5]]);
  });
  test(`${dir}: плиты в одной плоскости по-прежнему одна деталь; без плит (OBJ) — по треугольникам, как раньше`,()=>{
    assert.strictEqual(get('buildParts({V:V.slice(0,4),F:F.slice(0,2),T:[0,1]},1.5,1.5).parts.length'),1);
    assert.deepStrictEqual(get('buildParts({V,F},1.5,1.5).parts.map(p=>p.tris.slice().sort())'),[[0,1,2],[3,4,5]]);
  });
}

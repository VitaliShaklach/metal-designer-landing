// проверка страницы коня (#226): node horse-r4t9p/tools/smoke.js — движок страницы (копия мастерской) на единственной фигуре «Конь» (плиты 37)
const fs=require('fs'),vm=require('vm'),path=require('path'),P=__dirname+'/../js/',ROOT=path.join(__dirname,'../..');
const c={console,TextDecoder,Math};vm.createContext(c);
vm.runInContext(['mesh','edit','models-poly','figures','plates-horse','prod','slots','sheets','bend','bendseq','bend3d','angles-core','tlines','ow-core','dims3d','finish'].map(f=>fs.readFileSync(P+f+'.js','utf8')).join('\n;\n'),c);
const run=s=>vm.runInContext(s,c);let bad=0;
const ok=(b,t)=>{console.log((b?'ok  ':'FAIL')+' '+t);if(!b)bad++;};

// одна фигура
ok(run("Object.keys(FIGURES).join()")==='horse'&&run("FIGURES.horse.name")==='Конь'&&run("FIGURES.horse.H")===1000&&run("FIGURES.horse.poly===true"),
  'фигура одна — «Конь», высота 1000 мм, из плит');

// та же геометрия, что «Конь — плиты 37» в мастерской
{const w=fs.readFileSync(path.join(ROOT,'workshop-m3k8w/js/plates-horsep37.js'),'utf8'),h=fs.readFileSync(P+'plates-horse.js','utf8');
  const body=s=>s.slice(s.indexOf('={V:')).split(String.fromCharCode(13)).join('');ok(body(w)===body(h),'plates-horse.js = workshop-m3k8w/js/plates-horsep37.js (вершины и грани 1 в 1)');}

// правила фигуры (workshop-m3k8w/tools/check.js — тот же проверяльщик, что у плит мастерской)
run(`HE=modelPoly('horse')`);
const {checkFigure}=require(path.join(ROOT,'workshop-m3k8w/tools/check.js'))(run);
{const E=JSON.parse(run('JSON.stringify({V:HE.V,P:HE.P})')),R=checkFigure({V:E.V,P:E.P,S:[]},{sym:true});
  const bads=['planar','needle','narrow','selfX','pierce','sym','open','short','step'].filter(k=>Array.isArray(R[k])&&R[k].length);
  ok(!bads.length,'конь: грани плоские, игл, узких, самопересечений, протыканий, коротких рёбер и ступенек нет, симметричен, открытых рёбер нет'+(bads.length?' — есть: '+bads.join(', '):''));}

// габарит и стена
{const ys=run('HE.V.map(v=>v[1])'),zs=run('HE.V.map(v=>v[2])');const back=run('HE.P.filter(f=>f.every(i=>Math.abs(HE.V[i][2])<1e-3)).length');
  ok(Math.abs(Math.min(...ys))<0.01&&Math.abs(Math.max(...ys)-1000)<0.01&&Math.min(...zs)>=-1e-6&&back===1,'высота ровно 1000 мм, за стену (z < 0) ничего не уходит, задняя стенка — одна плита на z = 0');}

// детали и гибка
run(`HR=buildParts(polyBase(HE.V,HE.P,HE.S),1.5,1.5);HP9=bendPlan(HR,HE.V,{sheet:[1250,2500]});HCNT=HR.parts.map(()=>0);HP9.blanks.forEach(b=>b.parts.forEach(i=>HCNT[i]++));`);
console.log('     Конь: деталей '+run('HR.parts.length')+', заготовок '+run('HP9.blanks.length')+', гнутых '+run('HP9.blanks.filter(b=>b.parts.length>1).length'));
ok(run('HR.parts.length')>=150&&run('HCNT.every(n=>n===1)'),'конь: деталей не меньше 150, каждая деталь ровно в одной заготовке');

// страница: подключены только существующие файлы, инструментов мастерской не видно, в выпадашке один конь
{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8');
  const src=[...html.matchAll(/<script src="([^"?]+)/g)].map(m=>m[1]),miss=src.filter(s=>!fs.existsSync(path.join(__dirname,'..',s)));
  ok(!miss.length,'все <script> страницы есть на диске'+(miss.length?' — нет: '+miss.join(', '):''));
  const hid=(/<style>([^<]*)\{display:none!important\}<\/style>/.exec(html)||[,''])[1].split(',');
  ok(['#modelLbl','#figLbl','#origBox','#mkBox','#traceRow','#calkaRow','#edMore'].every(s=>hid.includes(s)),'разметка, сверка, кальки, оригинал и выбор модели/фигуры спрятаны');
  const opts=[...((/<select id="figSel">([\s\S]*?)<\/select>/.exec(html)||[,''])[1]).matchAll(/value="([^"]+)"/g)].map(m=>m[1]);
  ok(opts.join()==='horse','в «Фигура» один пункт — horse');
  ok(!fs.readdirSync(P).some(f=>/^plates-horse(50|100|150|p\d+)\.js$/.test(f)),'старых коней (50/100/150) и кругов мастерской в js/ нет');}

// #225 набор деталей и выпадашка «Прозрачность» — та же правка, что в мастерской (js/xset.js, ui.js, view3d.js, index.html, css)
{const x={Set};vm.createContext(x);vm.runInContext(fs.readFileSync(P+'xset.js','utf8'),x);const r=s=>vm.runInContext(s,x);
  r('S=new Set();a=xsetTap(S,-1,3);b=xsetTap(S,a,8);');
  ok(r('a===3&&b===8&&S.has(3)&&S.has(8)&&S.size===2'),'клик по плите добавляет деталь в набор, клик по другой не снимает прежнюю; выбрана последняя');
  ok(r('xsetTap(S,8,8)===3&&S.size===1')&&r('xsetTap(S,3,-1)===-1&&S.size===0'),'повторный клик убирает деталь; клик мимо фигуры снимает набор');
  const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),grp=(/<div class="grp shut" data-g="xray" id="xrayGrp">([\s\S]*?)<\/div>\s*<\/div>/.exec(html)||[,''])[1];
  ok(['id="cXray"','id="xsetN"','id="bXsetClr"','id="bXshow"','Прозрачность'].every(s=>grp.includes(s))&&!/id="gridRow"[^\n]*\n[^\n]*id="xrayRow"/.test(html),'выпадашка «Прозрачность»: галочка, счётчик, «Сбросить набор»; под «Сеткой пола» галочки нет');
  const js=[...html.matchAll(/<script src="js\/([a-z0-9-]+)\.js/g)].map(m=>m[1]);
  ok(js.includes('xset')&&js.indexOf('xset')<js.indexOf('ui'),'js/xset.js подключён до ui.js');
  const ui=fs.readFileSync(P+'ui.js','utf8'),v3=fs.readFileSync(P+'view3d.js','utf8'),css=fs.readFileSync(path.join(__dirname,'../css/style.css'),'utf8');
  ok(ui.includes('ST.sel=ST.xray?xsetTap(ST.xset,ST.sel,pi):pi===ST.sel?-1:pi')&&ui.includes('xray:xv,xset:xs,xonly:xo')&&ui.includes('if(!ST.xray){ST.xset.clear();ST.xshow=false;}')&&ui.includes("$('xrayGrp').getClientRects()")&&v3.includes('function pickGhost')&&css.includes('body.owview #xrayGrp,body.origview #xrayGrp{display:none!important}'),
    '#227: без галочки клик — одна деталь, с галочкой набирает; «Оставить только выбранные» — видны только они (build3D xonly); сняли галочку — набор пуст; клавиша X — пока видна выпадашка');}

// #222 габариты на модели: линии на ближней к камере стороне, числа = габарит, высота от пола до верха, вынос не меньше 15 мм
run(`B={min:[-100,0,-50],max:[100,600,50],size:[200,600,100]};Lf=dimLayout(B,[300,400,900]);Lb=dimLayout(B,[-300,400,-900]);`);
ok(run('Lf.val.w')===200&&run('Lf.val.h')===600&&run('Lf.val.d')===100,'габариты: числа = размеры габарита');
ok(run('Lf.w.a[2]')===50&&run('Lf.w.b[2]')===50&&run('Lf.w.off[2]')>0&&run('Lf.w.a[1]')===0&&run('Lf.w.b[1]')===0&&run('Math.abs(Lf.w.b[0]-Lf.w.a[0])')===200,'габариты: ширина — на полу, спереди (глаз спереди), вынос вперёд');
ok(run('Lf.d.a[0]')===100&&run('Lf.d.b[0]')===100&&run('Lf.d.off[0]')>0&&run('Lf.d.a[1]')===0&&run('Math.abs(Lf.d.b[2]-Lf.d.a[2])')===100,'габариты: глубина — на полу, справа (глаз справа), вынос вправо');
ok(run('Lb.w.a[2]')===-50&&run('Lb.w.off[2]')<0&&run('Lb.d.a[0]')===-100&&run('Lb.d.off[0]')<0&&run('Lb.h.a[0]')===-100&&run('Lb.h.off[0]')<0,'габариты: глаз сзади слева — линии сзади и слева, вынос наружу');
ok(run('Math.min(Lf.h.a[1],Lf.h.b[1])')===0&&run('Math.max(Lf.h.a[1],Lf.h.b[1])')===600&&run('Lf.h.a[0]')===100&&run('Lf.h.a[2]')===-50&&run('Lf.h.off[0]')>0,'габариты: высота от пола до верха, в углу сбоку (x ближний, z дальний)');
run(`Ls=dimLayout({min:[0,0,0],max:[40,30,20],size:[40,30,20]},[100,100,100])`);
ok(['w','d','h'].every(k=>run(`Math.hypot(...Ls.${k}.off)`)===15),'габариты: маленькая фигура — вынос 15 мм');
ok(run('Math.hypot(...dimLayout({min:[0,0,0],max:[400,1000,300],size:[400,1000,300]},[0,500,2000]).w.off)')===80,'габариты: большая фигура — вынос 8 % наибольшего размера');
run(`Lsd=dimLayout(B,[2000,300,0]);Lfr=dimLayout(B,[0,300,2000]);`);
ok(run('Lsd.h.off[0]')===0&&run('Lsd.h.off[2]')<0&&run('Lsd.h.a[2]')===-50&&run('Lsd.d.off[0]')>0&&run('Lsd.d.off[1]')===0&&run('Lsd.side')!==run('Lf.side'),'габариты: вид точно сбоку — высота выносится вбок от дальнего края (вынос на камеру не виден), глубина остаётся на полу; сторона для перестройки другая');
ok(run('Lfr.w.off[2]')>0&&run('Lfr.w.off[1]')===0&&run('Lfr.h.off[0]')>0,'габариты: вид точно спереди — ширина на полу, высота выносится вбок');
{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),grp=(/data-g="size">([\s\S]*?)<\/div>\s*<div class="grp/.exec(html)||[,''])[1];
  ok(/<input type="checkbox" id="cGab">/.test(grp)&&grp.includes('Габариты на модели')&&!/id="cGab"[^>]*checked/.test(grp),'галочка «Габариты на модели» в «Размер фигуры», по умолчанию снята');
  const js=[...html.matchAll(/<script src="js\/([a-z0-9-]+)\.js/g)].map(m=>m[1]);ok(js.includes('dims3d')&&js.indexOf('dims3d')<js.indexOf('ui'),'js/dims3d.js подключён до ui.js');}

// #223 список «Вид» — отделка только для просмотра: рабочий и четыре гладкие отделки по тикету, по порядку
ok(run("typeof FINISHES!=='undefined'&&FINISHES.map(f=>f.id).slice(0,5).join()")==='work,white,black,mirror,gold','вид: первые пять вариантов по порядку — рабочий, белая, чёрная, зеркало, золото');
ok(run("typeof FINISHES!=='undefined'&&FINISHES.slice(0,5).map(f=>f.name).join('|')")==='Рабочий|Белая порошковая краска|Чёрная порошковая краска|Нержавейка зеркальная|Под золото (нитрид титана)','вид: названия как в тикете');
ok(run("typeof FINISHES!=='undefined'&&FINISHES.slice(1).every(f=>typeof f.color==='number'&&f.metal>=0&&f.metal<=1&&f.rough>=0&&f.rough<=1)"),'вид: у каждой отделки цвет, металл и шероховатость 0…1');
ok(run("typeof FINISHES!=='undefined'&&FINISHES.filter(f=>f.metal===1).map(f=>f.id).join()")==='mirror,gold,brushed'&&run("FINISHES.find(f=>f.id==='white').metal")===0,'вид: зеркало, золото и шлифованная нержавейка — металл (отражают окружение), белая краска — мат');
{const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),vbar=(/<div class="vbar">([\s\S]*?)<\/div>/.exec(html)||[,''])[1];
  ok(/id="bFit"[^>]*>[^<]*<\/button><select id="look"/.test(vbar),'список «Вид» (#look) в полосе видов сразу справа от «Всё»');
  const js=[...html.matchAll(/<script src="js\/([a-z0-9-]+)\.js/g)].map(m=>m[1]);ok(js.includes('finish')&&js.indexOf('finish')<js.indexOf('ui'),'js/finish.js подключён до ui.js');
  const v=[...html.matchAll(/<(?:script src|link rel="stylesheet" href)="[^"]*\?v=([^"]+)"/g)].map(m=>m[1]),n=(html.match(/<script src=|<link rel="stylesheet"/g)||[]).length;
  ok(v.length===n&&v.every(x=>x==='2026-12-11c'),'метка ?v=2026-12-11c у всех скриптов и стилей');
  const ui=fs.readFileSync(P+'ui.js','utf8');ok(/function setBase\(m,o=\{\}\)\{lookWork\(\);/.test(ui)&&/\$\('cEdit'\)\.addEventListener\('change',e=>\{lookWork\(\);/.test(ui)&&/\$\('cNums'\)\.addEventListener\('change',e=>\{lookWork\(\);/.test(ui)&&/if\(!tb&&!tr\)return;lookWork\(\);/.test(ui)&&/if\(t>=0\)lookWork\(\);/.test(ui)&&/function openFile\(files\)\{lookWork\(\);/.test(ui),
    'вид: рабочие действия возвращают «Рабочий» — смена фигуры и заготовка (setBase), открытие файла (openFile — модель идёт мимо setBase), «Править фигуру», «Номера деталей», строка таблицы, клик по грани');}

// #224 шлифованная нержавейка и сталь со сварными швами: швы — только рёбра между деталями, без гнутых; шлифовка вдоль длинной стороны детали
run(`cube=parseOBJ("v 0 0 0\\nv 100 0 0\\nv 100 100 0\\nv 0 100 0\\nv 0 0 100\\nv 100 0 100\\nv 100 100 100\\nv 0 100 100\\nf 1 4 3 2\\nf 5 6 7 8\\nf 1 2 6 5\\nf 2 3 7 6\\nf 3 4 8 7\\nf 4 1 5 8");CR=buildParts(cube);`);
ok(run("typeof seamSegs==='function'&&seamSegs(CR,cube.V).length")===12,'швы: у куба 12 рёбер между деталями');
ok(run("typeof seamSegs==='function'&&seamSegs(CR,cube.V,()=>true).length")===0,'швы: гнутые рёбра — не швы');
ok(run("typeof seamSegs==='function'&&seamSegs(CR,cube.V,e=>e.p.includes(0)).length")===8,'швы: гнутые только у детали 1 — остальные 8 рёбер остаются швами');
ok(run("typeof seamSegs==='function'&&seamSegs(CR,cube.V).every(([a,b])=>Math.abs(Math.hypot(b[0]-a[0],b[1]-a[1],b[2]-a[2])-100)<1e-9)"),'швы: отрезок = ребро куба, 100 мм');
ok(run("typeof seamSegs==='function'&&seamSegs(HR,HE.V).length")===396,'швы: у коня 396 рёбер между деталями (открытых краёв нет) — все швы');
ok(run('typeof brushAxis==="function"&&CR.parts.every(p=>{const u=brushAxis(p,cube.V);return Math.abs(Math.hypot(...u)-1)<1e-9&&Math.abs(u[0]*p.n[0]+u[1]*p.n[1]+u[2]*p.n[2])<1e-9;})'),'шлифовка: ось единичная и лежит в плоскости детали');
run(`bar=parseOBJ("v 0 0 0\\nv 300 0 0\\nv 300 100 0\\nv 0 100 0\\nv 0 0 100\\nv 300 0 100\\nv 300 100 100\\nv 0 100 100\\nf 1 4 3 2\\nf 5 6 7 8\\nf 1 2 6 5\\nf 2 3 7 6\\nf 3 4 8 7\\nf 4 1 5 8");BR=buildParts(bar);`);
ok(run('typeof brushAxis==="function"&&BR.parts.filter(p=>Math.abs(p.n[0])<.5).every(p=>Math.abs(Math.abs(brushAxis(p,bar.V)[0])-1)<1e-9)'),'шлифовка: брус 300×100×100 — на длинных плитах полосы вдоль 300 мм');
ok(run("typeof brushAxis==='function'&&HR.parts.every(p=>{const u=brushAxis(p,HE.V);return Math.abs(Math.hypot(...u)-1)<1e-6&&Math.abs(u[0]*p.n[0]+u[1]*p.n[1]+u[2]*p.n[2])<1e-6;})"),'шлифовка: у всех деталей коня ось единичная и в плоскости');
ok(run("FINISHES.map(f=>f.id).join()")==='work,white,black,mirror,gold,brushed,steel','вид: все семь вариантов по порядку');
ok(run("FINISHES.slice(5).map(f=>f.name).join('|')")==='Нержавейка шлифованная, швы|Сталь, сварные швы','вид: названия шестого и седьмого как в тикете');
ok(run("(f=>!!f&&f.brush===true&&f.seam&&f.seam.r>0)(FINISHES.find(f=>f.id==='brushed'))")&&run("(f=>!!f&&f.tone===.12&&f.seam&&f.seam.r>FINISHES.find(x=>x.id==='brushed').seam.r)(FINISHES.find(f=>f.id==='steel'))"),'вид: шлифовка — полосы и тонкие швы; сталь — разнотон ±12 % и швы толще');

console.log(bad?'\nFAIL: '+bad:'\nвсё ок');process.exit(bad?1:0);

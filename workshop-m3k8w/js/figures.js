/* ---------- Встроенные фигуры: гладкая форма из эллипсоидов → сетка → упрощение до граней ----------
   Мм, Y вверх, морда на +Z. Голова на стену — открытая спина (срез по плоскости стены). */
const SDF={
  ell:(p,c,r)=>{const x=(p[0]-c[0])/r[0],y=(p[1]-c[1])/r[1],z=(p[2]-c[2])/r[2];return (Math.hypot(x,y,z)-1)*Math.min(r[0],r[1],r[2]);},
  // эллипсоид, повёрнутый вокруг Z (a) и X (b), градусы
  ellR:(p,c,r,a=0,b=0)=>{let x=p[0]-c[0],y=p[1]-c[1],z=p[2]-c[2];const ca=Math.cos(-a*Math.PI/180),sa=Math.sin(-a*Math.PI/180);[x,y]=[ca*x-sa*y,sa*x+ca*y];
    const cb=Math.cos(-b*Math.PI/180),sb=Math.sin(-b*Math.PI/180);[y,z]=[cb*y-sb*z,sb*y+cb*z];return SDF.ell([x,y,z],[0,0,0],r);},
  cap:(p,a,b,r)=>{const ab=V3.sub(b,a),ap=V3.sub(p,a),t=Math.max(0,Math.min(1,V3.dot(ap,ab)/V3.dot(ab,ab)));return V3.len(V3.sub(ap,V3.mul(ab,t)))-r(t);},
  smin:(a,b,k)=>{const h=Math.max(k-Math.abs(a-b),0)/k;return Math.min(a,b)-h*h*k/4;},
  U:(k,...d)=>d.reduce((a,b)=>SDF.smin(a,b,k))};
// два уха / рога — зеркально по X
const sym=(f)=>p=>Math.min(f(p),f([-p[0],p[1],p[2]]));

const FIGURES={};

// построить фигуру: формула → плотная сетка → открытая спина
function figureMesh(id,cell=12){const f=FIGURES[id];if(f.poly)return f.build();if(f.mesh)return f.mesh();const sd=p=>Math.max(f.sdf(p),f.back-p[2],-p[1]);   // срез стеной сзади и снизу
  let m=sdfMesh(sd,f.box[0],f.box[1],cell);m=openCut(m,2,f.back,-1,cell*.8);return m;}

/* ---------- ленивые файлы фигур: need:'models' — фигура строится только после js/models.js ----------
   figureReady(id,cb,fail): файл уже есть — вернёт true, строить можно сразу (cb не зовётся); нет — добавит <script> один раз, вернёт false, cb — после onload.
   Версия файла — та же, что у figures.js (?v= из его src), отдельно поднимать не нужно. */
const LAZY={models:{ok:()=>typeof MODELS!=='undefined',wait:null}};
const LAZY_V=(typeof document!=='undefined'&&document.currentScript&&/\?v=[^&#]*/.exec(document.currentScript.src)||[''])[0];
function figureReady(id,cb,fail){return lazyReady(FIGURES[id]&&FIGURES[id].need,cb,fail);}
// то же для любого ленивого файла js/<n>.js по имени (фото-кальки #178 — PHOTOS, не фигура)
function lazyReady(n,cb,fail){const L=LAZY[n];if(!L||L.ok())return true;
  if(!L.wait){L.wait=[];const s=document.createElement('script'),end=()=>{const w=L.wait;L.wait=null;w.forEach(([c,f])=>L.ok()?c():f&&f());};
    s.src='js/'+n+'.js'+LAZY_V;s.onload=end;s.onerror=()=>{s.remove();end();};document.head.appendChild(s);}
  L.wait.push([cb,fail]);return false;}

/* ---------- Оригинал для обводки (#175, план docs/superpowers/plans/2026-11-25-shepherd7-workshop.md): ow — ключ в ORIG; рабочая фигура без расчёта, в гипсе (js/owork.js) ----------
   Овчарка 7 — модель Meshy 1 в 1 (158 336 треугольников), данные общие с видом Овчарки 5. Для другой модели — такая же строка + js/orig-<id>.js + <option> в index.html */
FIGURES.shepherd7_orig={name:'Овчарка 7 — оригинал',ow:'shepherd5',need:'orig-shepherd5',photos:'shepherd7'};
// #178 фото-кальки: photos — ключ в PHOTOS (js/photos-<ключ>.js, собирает tools/photo-fit.js): файл грузится при входе в фигуру (в нём только матрицы), картинки — по выбору кальки
LAZY['photos-shepherd7']={ok:()=>typeof PHOTOS!=='undefined'&&!!PHOTOS.shepherd7,wait:null};
LAZY['orig-shepherd5']={ok:()=>typeof ORIG!=='undefined'&&!!ORIG.shepherd5,wait:null};
/* ---------- Овчарка 7 — плиты N (#194, план docs/superpowers/plans/2026-11-29-shepherd7-line-plates.md): плиты по линиям обводки Виталия на «Овчарка 7 — оригинал» ----------
   Собирает tools/line-plates.js N "<разметка.json>" (дальше tools/make-shepherd.js shepherd7pN). S7P — круги сборки: новый круг — дописать номер, прошлые остаются.
   Пункт выпадашки — сразу после «Овчарка 7 — оригинал», добавляется отсюда (index.html на каждый круг не правим). Кальки удалены (#211): ref/refs у фигур нет. */
const S7P=[1];
S7P.forEach(n=>{const id='shepherd7p'+n,file='plates-'+id;FIGURES[id]={name:'Овчарка 7 — плиты '+n,H:1000,poly:true,plaster:true,need:file,build:()=>modelPoly(id)};
  LAZY[file]={ok:()=>typeof MODELS_POLY!=='undefined'&&!!MODELS_POLY[id],wait:null};});
/* ---------- #200 модели мастерской: «Конь | Овчарка» (#modelSel); список «Фигура» — только выбранной (figList в ui.js). model нет — овчарка.
   file — фигура из файла модели: открывается как «Открыть модель» (owFigFile в owork.js), lines и removed — линии по изломам (#199) и кривые, велённые удалить.
   Имя файла — ключ разметки в браузере: не переименовывать. horse.glb в git нет (workshop-m3k8w/models/horse/, в .gitignore) — на сайте конь пока не откроется */
FIGURES.horse_orig={name:'Конь на стену',model:'horse',seam:'dark',file:{url:'models/horse/horse.glb',name:'Конь на стену.glb',lines:'models/horse/lines.json',removed:'models/horse/removed.json'}};
const figModel=id=>(FIGURES[id]||{}).model||'shepherd';
/* ---------- Конь — плиты N (#203, план docs/superpowers/plans/2026-11-30-horse-plates.md): плиты по линиям Виталия на «Конь на стену» ----------
   Собирает tools/line-plates.js N "<разметка коня.json>" (дальше tools/make-shepherd.js horsepN). HP — круги сборки, как S7P. Модель «Конь» — в списке только при выбранном «Конь».
   Без калек (калька «Обводка» — не в этом тикете); пункт выпадашки — сразу после «Конь на стену» */
const HP=[1,2,3,4,5,6,7,8,9,10,11,12,21,22,23,24,25,26,27,28,29,30,31,32,33,34,35,36,37,38];
HP.forEach(n=>{const id='horsep'+n,file='plates-'+id;FIGURES[id]={name:'Конь — плиты '+n,model:'horse',H:1000,poly:true,plaster:true,need:file,build:()=>modelPoly(id)};
  LAZY[file]={ok:()=>typeof MODELS_POLY!=='undefined'&&!!MODELS_POLY[id],wait:null};});
/* ---------- #232 «Овчарка плюс» (спека docs/superpowers/specs/2026-12-10-shepherd-plus-design.md): новая модель Meshy, 2628 крупных граней, плиты — прямо из граней ----------
   Собирает tools/facet-plates.js N (дальше tools/make-shepherd.js shepherdpluspN). SPP — круги сборки, как HP. Размер оригинальный — 810 мм в высоту, а не 1000.
   Оригинал — из файла модели с текстурой (tex), файла линий нет. Не загрузился — открываются плиты (fallback): иначе на сайте до них не добраться, выбор модели вернулся бы назад.
   shepherd-plus.glb в git нет (workshop-m3k8w/models/shepherdplus/) */
FIGURES.shepherdplus_orig={name:'Овчарка плюс — оригинал',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus.glb',name:'Овчарка плюс.glb',tex:true,fallback:'shepherdplusp1'}};
// та же модель без цвета: гипс гранями с тёмными рёбрами (facets) — видно, что есть в самой форме (глаза), а что только в краске
FIGURES.shepherdplus_gray={name:'Овчарка плюс — оригинал (без цвета)',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus.glb',name:'Овчарка плюс.glb',facets:true,fallback:'shepherdplusp1'}};
/* #248 «Овчарка плюс 2» (план docs/superpowers/plans/2026-12-13-shepherd-plus-2-stat.md): та же собака со статью под фото живых овчарок, два хвоста. Форма сделана в Blender, файлы — без текстуры, по 28 КБ, в git есть.
   fallback нет нарочно: он открыл бы плиты старой модели. Не загрузилась — на экране остаётся прежняя фигура. Сравнение с фото — stat/ */
FIGURES.shepherdplus2_zara={name:'Овчарка плюс 2 — хвост вытянут',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus-2-zara.glb',name:'Овчарка плюс 2 — хвост вытянут.glb',facets:true}};
FIGURES.shepherdplus2_sabre={name:'Овчарка плюс 2 — хвост саблей',model:'shepherdplus',file:{url:'models/shepherdplus/shepherd-plus-2-sabre.glb',name:'Овчарка плюс 2 — хвост саблей.glb',facets:true}};
// #287 «Боня»: вариант 28 со страницы «Эскизы», упрощённая из Meshy, 29, 30 с ошейником и 30; гранями, без линий и без запасной фигуры
FIGURES.bonya={name:'Боня',model:'bonya',file:{url:'models/bonya/bonya-28.glb',name:'Боня.glb',facets:true}};
FIGURES.bonya1={name:'Боня 1 (меши)',model:'bonya',file:{url:'models/bonya/bonya-1-meshi.glb',name:'Боня 1 (меши).glb',facets:true}};
FIGURES.bonya2={name:'Боня 2',model:'bonya',file:{url:'models/bonya/bonya-29.glb',name:'Боня 2.glb',facets:true}};
FIGURES.bonya3={name:'Боня 3 (ошейник)',model:'bonya',file:{url:'models/bonya/bonya-30-osheynik.glb',name:'Боня 3 (ошейник).glb',facets:true}};
FIGURES.bonya4={name:'Боня 4',model:'bonya',file:{url:'models/bonya/bonya-30.glb',name:'Боня 4.glb',facets:true}};
// #288 «Боня — собрать»: любая голова на любом теле (js/sobrat.js); новая модель — номер в список, файлы — models/bonya/golova-<N>.json и telo-<N>.json. box — габарит «Бони 4», мм
FIGURES.bonya_sobrat={name:'Боня — собрать',model:'bonya',parts:{dir:'models/bonya/',golova:[100,200,300,400,500,600,700],telo:[140,200,300,400,500,600,700],was:'bonya4',box:[[-136.71,0,-788.15],[136.71,993.5,702.45]]}};
const SPP=[1,2,3,4];
SPP.forEach(n=>{const id='shepherdplusp'+n,file='plates-'+id;FIGURES[id]={name:'Овчарка плюс — плиты '+n,model:'shepherdplus',H:810,poly:true,plaster:true,need:file,build:()=>modelPoly(id)};
  LAZY[file]={ok:()=>typeof MODELS_POLY!=='undefined'&&!!MODELS_POLY[id],wait:null};});
// номер круга в подписи пункта: horsep4 → 4, shepherd7p1 → 1 (#213: «Плиты 4», с подписью «Из разметки N» её дополняет markup-store.js; FIGURES[id].name не меняется — он идёт в отчёты и DXF)
const plateNo=id=>(/(\d+)$/.exec(id)||[,id])[1];
// пункты кругов сборки — за своим оригиналом (index.html на каждый круг не правим)
(()=>{const sel=typeof document!=='undefined'&&document.getElementById?document.getElementById('figSel'):null;if(!sel)return;
  [['shepherd7_orig',S7P.map(n=>'shepherd7p'+n)],['horse_orig',HP.map(n=>'horsep'+n)],['shepherdplus_gray',SPP.map(n=>'shepherdplusp'+n)]].forEach(([base,ids])=>{let at=sel.querySelector('option[value="'+base+'"]');if(!at)return;
    ids.forEach(id=>{if(sel.querySelector('option[value="'+id+'"]'))return;const o=document.createElement('option');o.value=id;o.textContent='Плиты '+plateNo(id);at.after(o);at=o;});});})();

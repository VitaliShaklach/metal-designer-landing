/* ---------- вкладка «Варианты сборки» (#255): 3D и 8 рисунков на вариант. Только показ: заказ здесь не участвует ----------
   Сцена, состояния и ракурсы перенесены из черновика joint.html. Контуры пластин, ушей, ручки и прорезей — из geom.js и logo.js.
   Пример всегда один: металл 5, ход 3, лого «текст + значок», ручка A1-60 с сужением. Шипы и пазы — во всех четырёх вариантах,
   различается только то, что между пластинами. three.js грузится при первом открытии вкладки; вне функций THREE не трогать (smoke).
   Пока это пример Дровокола (нож 5, щель 8, ручка A1): варианты «С распоркой» и «Без распорки» и рисунки к ним — отдельный тикет (#300).
   Мир: X — вдоль стены, Y — вверх, Z (u) — от стены. Ухо u 0…5, пластина от u = 5, шип уходит в паз до u = 1 */
const JT=5,JK=5,JPLAY=3,JGAP=gapOf(JK,JPLAY),JCX=(JGAP+JT)/2;
// метка ?v= этого скрипта — её же получают рисунки, чтобы кеш не отдал старые
const JVER=typeof document!=='undefined'&&document.currentScript?new URL(document.currentScript.src).search:'';
const JPICS=false;   // рисунки img/joint/ к новым вариантам ещё не сняты (#300)
// ракурсы: [камера, точка взгляда]
const JCAM={fr:[[700,370,700],[0,205,60]],frn:[[280,290,940],[0,205,40]],frc:[[230,330,330],[0,210,30]],bk:[[-350,310,-900],[0,205,40]],bkc:[[-120,290,-290],[0,210,0]],top:[[90,760,260],[0,400,50]],
  dApart:[[-520,330,-760],[0,205,0]],dNear:[[-200,330,-330],[0,270,0]],dIn:[[-120,330,-330],[0,270,0]],
  dTop:[[0,760,210],[0,385,25]]};   // прямо над щелью: сбоку пластина закрывает распорку
const jShots=L=>L.map(([title,state,view])=>({title,state,view:JCAM[view]}));
const JOINTS=[
 {id:'D',title:'Г. Шипы и пазы + распорки',note:'Зелёное — распорка из того же листа 5 мм, шириной 8 мм (ровно щель). Стоит между пластинами вдоль шейки, лого не закрывает.',shots:jShots([
  ['Разобрано: вид сзади, распорки заходят со стороны стены',{ki:-120},'dApart'],['Крупно: распорка идёт в щель сзади',{ki:-45},'dNear'],
  ['Распорки встали между пластинами',{},'dIn'],['Обварить сзади: шипы и распорки (тёмное)',{welds:true},'dIn'],
  ['Сверху: распорка в глубине, ножу не мешает',{welds:true},'dTop'],['Спереди: распорки у самой стены',{welds:true},'frn'],
  ['Готово, с ножом',{knife:true,welds:true},'fr'],['Готово, вид сзади',{knife:true,welds:true},'bk']])},
 {id:'A',title:'А. Шипы и пазы',note:'Оранжевые выступы — часть пластины, вырезаны вместе с ней. В ушах под них прорезаны пазы.',shots:jShots([
  ['Разобрано: у каждой пластины сзади 3 шипа',{k:1},'fr'],['Крупно: два шипа идут в два паза среднего уха',{k:.45},'frc'],
  ['Собрано: щель 8 мм вышла сама',{},'frn'],['Сверху: ухо, две пластины, щель',{},'top'],
  ['Сзади, со стороны стены: концы шипов в пазах',{},'bkc'],['Обварить сзади (тёмное), зачистить заподлицо',{welds:true},'bkc'],
  ['Готово, с ножом',{knife:true},'fr'],['Готово, вид сзади',{knife:true,welds:true},'bk']])},
 {id:'B',title:'Б. Шипы и пазы + вставки 8 мм',note:'Зелёное — три вставки из листа 8 мм между пластинами, у заднего края, там, где нет лого. Остаются насовсем. Нужен второй лист, толще.',shots:jShots([
  ['Разобрано: вставки между пластинами',{k:1,kx:1},'fr'],['Крупно: вставка зажата между пластинами',{kx:.35,k:.3},'frc'],
  ['Собрано: щель держат вставки',{},'frn'],['Сверху: вставка в глубине щели',{},'top'],
  ['Сзади: концы шипов в пазах ушей',{},'bkc'],['Обварить сзади: шипы и вставки (тёмное)',{welds:true},'bkc'],
  ['Готово, с ножом',{knife:true,welds:true},'fr'],['Готово, вид сзади',{knife:true,welds:true},'bk']])},
 {id:'C',title:'В. Шипы и пазы + прокладка на время сварки',note:'Зелёное — прокладки 8 мм. Вставил, обварил шипы сзади, прокладки вынул. Между пластинами ничего не остаётся.',shots:jShots([
  ['Разобрано: прокладки временные',{k:1,kx:1},'fr'],['Прокладки в щели, можно варить',{},'frc'],
  ['Сверху: прокладка держит 8 мм',{},'top'],['Обварить сзади: шипы в пазах (тёмное)',{welds:true},'bkc'],
  ['Прокладки вынимаем',{welds:true,ki:110},'fr'],['Сверху: щель пустая',{welds:true,insert:false},'top'],
  ['Готово, с ножом',{knife:true,welds:true,insert:false},'fr'],['Готово, вид сзади',{knife:true,welds:true,insert:false},'bk']])}];
// что между пластинами: [низ, верх] по высоте. Вставки Б и прокладки В — там, где нет лого; швы вставок Б не заходят под верхнее ухо
const JINS=[[65,109],[273,292],[365,408]],JINS_D=35,JSEAM={B:[[65,109],[273,292],[365,379]],D:[]};

// пластина стороны side в плоскости (u от стены, y), вид снаружи: контур без шипов, шипы отдельно (они другого цвета), отверстие и прорези
function jointPlate(side){const p=platePart(side,'all',JT),f=([x,y,...r])=>[(side==='L'?x:PLATE.W-x)+JT,y,...r];
  return {pts:p.pts.map(f).filter(q=>q[0]>=JT-1e-9),tenons:TENON.y.map(y=>rectPts(TENON.weld,y-TENON.h/2,JT,y+TENON.h/2)),holes:p.holes.map(f),cuts:p.cuts.map(c=>c.map(f))};}
// положение деталей по ползунку «Собрано – Разобрано»: у Г распорки выезжают назад, у Б и В пластины расходятся; нож и швы — только на собранном
function jointState(id,k,knife,welds){const as=k<.02;return {k:id==='D'?0:k,ki:id==='D'?-120*k:null,kx:id==='B'||id==='C'?Math.max(0,k-.1):0,knife:as&&knife,welds:as&&welds,insert:id!=='C'||!as};}

/* ---------- 3D (только в браузере, после загрузки three.js) ---------- */
function jointScene(){
  const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:.15,roughness:.65,...o}),line=new THREE.LineBasicMaterial({color:0x2a3036});
  const M={plate:mat(0xaebccb),tenon:mat(0xe8761e),ear:mat(0xd9dee3),knife:mat(0x8c3b2e),bolt:mat(0xc9a44a),weld:mat(0x4a4f55),temp:mat(0x3f9c56)};
  const V=P=>P.map(p=>new THREE.Vector2(p[0],p[1])),turn=(P,ccw)=>areaS(P)>0===ccw?P:P.slice().reverse(),circle=([x,y,d])=>dedupe(arcPts(x,y,d/2,0,360));
  // деталь толщиной t: контур против часовой, отверстия и прорези — по часовой (так их ждёт ExtrudeGeometry); с тёмными рёбрами
  const solid=(P,t,m,holes=[])=>{const s=new THREE.Shape(V(turn(P,true)));holes.forEach(h=>s.holes.push(new THREE.Path(V(turn(h,false)))));
    const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false}),o=new THREE.Mesh(g,m);o.add(new THREE.LineSegments(new THREE.EdgesGeometry(g,30),line));return o;};
  // деталь нарисована в (u, y), толщина вдоль X, середина толщины — x0
  const side=(o,x0,t)=>{const g=new THREE.Group();o.rotation.y=-Math.PI/2;o.position.x=x0+t/2;g.add(o);return g;};
  const box=(w,h,d,x,y,z)=>{const m=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),M.weld);m.position.set(x,y,z);return m;};
  const root=new THREE.Group(),group=()=>{const g=new THREE.Group();root.add(g);return g;};
  const ear=earPart(JT,JK,JPLAY),at=(y,P)=>P.map(p=>[p[0]-EAR.L/2,p[1]-EAR.W/2+y]);
  TENON.y.forEach(y=>group().add(solid(at(y,ear.pts),JT,M.ear,[...ear.holes.map(h=>circle([h[0]-EAR.L/2,h[1]-EAR.W/2+y,h[2]])),...ear.cuts.map(c=>at(y,c))])));
  const plates=[['L',-1],['R',1]].map(([s,q])=>{const p=jointPlate(s),g=group();g.add(side(solid(p.pts,JT,M.plate,[...p.holes.map(circle),...p.cuts]),q*JCX,JT));p.tenons.forEach(t=>g.add(side(solid(t,JT,M.tenon),q*JCX,JT)));return g;});
  // нож: ручка на ASM_OPEN° ниже горизонта, на оси — болт с шайбами и гайками
  const knife=group(),h=handlePart('A',1,60,'t'),a=deg(ASM_OPEN),pu=PLATE.W-PLATE_PIVOT[0]+JT,py=PLATE_PIVOT[1],place=([x,y,...r])=>[pu+x*Math.cos(a)-y*Math.sin(a),py-x*Math.sin(a)-y*Math.cos(a),...r];
  knife.add(side(solid(h.pts.map(place),JT,M.knife,h.holes.map(place).map(circle)),0,JT));
  [[6,46,2,32],[12,2.5,-10.2,32],[12,2.5,10.2,32],[10.5,7.5,-15.2,6],[10.5,10,16.5,6]].forEach(([r,w,x,n])=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,n),M.bolt);m.rotation.z=Math.PI/2;m.position.set(x,py,pu);knife.add(m);});
  // между пластинами: что стоит и где его швы
  const between=(L,u0,d)=>{const g=group();L.forEach(([y0,y1])=>g.add(side(solid(rectPts(u0,y0,u0+d,y1),JGAP,M.temp),0,JGAP)));return g;};
  // распорка Г — контур strutPart: длина по высоте, ширина поперёк щели, толщина металла — вглубь
  const struts=group(),sa=strutAt(STRUT.len,JT),bar=solid(strutPart(STRUT.len,JGAP).pts.map(([x,y])=>[y-JGAP/2,sa.y0+x]),JT,M.temp);bar.position.z=JT+sa.r0;struts.add(bar);
  const ins={A:group(),B:between(JINS,JT,JINS_D),C:between(JINS,JT+12,JINS_D+45),D:struts};
  const tenonWelds=group();[-1,1].forEach(q=>TENON.y.forEach(y=>tenonWelds.add(box(JT+2.5,TENON.h+2.5,.9,q*JCX,y,TENON.weld-.5))));
  const seams=Object.entries(JSEAM).map(([id,L])=>{const g=group();L.forEach(([y0,y1])=>[-1,1].forEach(q=>g.add(box(3,y1-y0,1.2,q*JGAP/2,(y0+y1)/2,JT-.2))));return [id,g];});
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xffffff);scene.add(root,new THREE.AmbientLight(0xffffff,.62));
  [[.75,300,500,500],[.4,-400,100,-300]].forEach(([i,...p])=>{const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(...p);scene.add(l);});
  const rd=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam=new THREE.PerspectiveCamera(28,4/3,5,5000);
  // k — насколько пластины отодвинуты от стены, kx — раздвинуты в стороны, ki — вставка сдвинута от стены
  const draw=(id,{k=0,kx=0,ki=null,knife:kn=false,welds=false,insert=true}={})=>{plates.forEach((p,i)=>{p.position.z=k*75;p.position.x=(i?1:-1)*kx*40;});
    Object.entries(ins).forEach(([v,g])=>{g.visible=v===id&&insert;g.position.z=ki??k*75;});knife.position.z=k*75;knife.visible=kn;
    tenonWelds.visible=welds;seams.forEach(([v,g])=>{g.visible=welds&&v===id;});rd.render(scene,cam);};
  return {rd,cam,draw};}
const jointScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('не загрузился '+src));document.head.appendChild(s);});
const jointLib=()=>jointScript('../vendor/three/three.min.js').then(()=>jointScript('../vendor/three/OrbitControls.js'));

/* ---------- вкладка: список, описание, 3D, рисунки, крупный рисунок ---------- */
let jOpened=false;
function jointOpen(){if(jOpened)return;jOpened=true;
  const el=id=>document.getElementById(id),vr=el('jVar'),ex=el('jEx'),kn=el('jKnife'),wl=el('jWeld'),box=el('jBox'),big=el('jBig');
  const cur=()=>JOINTS.find(j=>j.id===vr.value),src=i=>`img/joint/${vr.value}${i}.png${JVER}`;
  let s3=null,n=0;
  const draw=()=>{if(s3)s3.draw(vr.value,jointState(vr.value,+ex.value,kn.checked,wl.checked));};
  const pick=()=>{const j=cur();el('jNote').textContent=j.note;el('jPics').innerHTML=(JPICS?j.shots:[]).map((s,i)=>`<button type="button" data-i="${i}"><span>${escH(s.title)}</span><img alt="" width="1200" height="900" src="${src(i)}"></button>`).join('');draw();};
  const zoom=i=>{const L=cur().shots;n=(i+L.length)%L.length;el('jTitle').textContent=`${n+1} из ${L.length}. ${L[n].title}`;el('jImg').src=src(n);el('jImg').alt=L[n].title;if(!big.open)big.showModal();};
  vr.innerHTML=JOINTS.map(j=>`<option value="${j.id}">${escH(j.title)}</option>`).join('');vr.value=JOINTS[0].id;
  el('jPics').onclick=e=>{const b=e.target.closest('button');if(b)zoom(+b.dataset.i);};el('jPrev').onclick=()=>zoom(n-1);el('jNext').onclick=()=>zoom(n+1);el('jClose').onclick=()=>big.close();
  big.onclick=e=>{if(e.target===big)big.close();};big.onkeydown=e=>{if(e.key==='ArrowLeft')zoom(n-1);if(e.key==='ArrowRight')zoom(n+1);};
  // нож и швы имеют смысл только на собранном
  ex.oninput=()=>{kn.disabled=wl.disabled=+ex.value>=.02;draw();};kn.onchange=wl.onchange=draw;vr.onchange=pick;
  pick();
  jointLib().then(()=>{const s=jointScene(),ctl=new THREE.OrbitControls(s.cam,s.rd.domElement);
    s.rd.setPixelRatio(Math.min(devicePixelRatio,2));s.cam.position.set(...(vr.value==='D'?JCAM.bk:JCAM.fr)[0]);ctl.target.set(...JCAM.fr[1]);
    box.textContent='';box.append(s.rd.domElement);s3=s;
    // перерисовка — только по действию пользователя и при смене размера; на скрытой вкладке размер 0, его не берём
    ctl.addEventListener('change',draw);
    new ResizeObserver(()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;s.rd.setSize(w,h);s.cam.aspect=w/h;s.cam.fov=w<h?28*h/w:28;s.cam.updateProjectionMatrix();draw();}).observe(box);
    ctl.update();draw();
  }).catch(e=>{console.warn(e);box.innerHTML='<p class="jfail">3D в этом браузере не запустилось'+(JPICS?', смотрите рисунки':'')+'</p>';ex.disabled=kn.disabled=wl.disabled=true;});}
// ?joint=D0 — один кадр 1200 × 900 во всю страницу: так снимает рисунки tools/joint-shots.js
function jointShot(code){const j=JOINTS.find(x=>x.id===code[0]),sh=j&&j.shots[+code.slice(1)];if(!sh)return;
  jointLib().then(()=>{const s=jointScene();s.rd.setSize(1200,900);s.cam.position.set(...sh.view[0]);s.cam.lookAt(...sh.view[1]);s.draw(j.id,sh.state);
    document.body.innerHTML='';document.body.style.padding=0;document.body.append(s.rd.domElement);document.body.dataset.ready=code;});}

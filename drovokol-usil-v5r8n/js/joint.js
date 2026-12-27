/* ---------- вкладка «Варианты сборки» (#300): 3D и рисунки, с распоркой и без. Только показ: заказ и DXF от неё не меняются ----------
   Третий вариант, «Нож с боковинами» (#302), — без 3D: семь рисунков по шагам, их рисует bar3d.js по толщинам, заточке и ручке из заказа.
   Кадры «С распоркой» — по порядку сборки, сцена и ракурсы из черновика .superpowers/shchepokol2/sborka.html; «Без распорки» — вариант А Дровокола (#255).
   Контуры пластин, ушей, ножа и прорезей — из geom.js и logo.js. Пример всегда один: пластины 5, нож 10, ход 3, лого «текст + значок», ручка B1-60 без сужения.
   three.js грузится при первом открытии вкладки; вне функций THREE не трогать (smoke).
   Мир: X — вдоль стены, Y — вверх, Z (u) — от стены. Ухо u 0…5, пластина от u = 5, шип уходит в паз до u = 1 */
const JT=5,JK=10,JPLAY=3,JGAP=gapOf(JK,JPLAY),JCX=(JGAP+JT)/2;
// метка ?v= этого скрипта — её же получают рисунки, чтобы кеш не отдал старые
const JVER=typeof document!=='undefined'&&document.currentScript?new URL(document.currentScript.src).search:'';
/* швы. seams — распорка к пластине: [пластина: −1 первая (левая), 1 вторая, спереди ли, низ, верх]; ears — пластина к уху: [пластина, высота]:
   спереди, в наружном углу, EARW мм; сзади в пазах не варим, ухо ложится на стену ровно (Виталий, 27.12).
   Спереди на высоте 150–170 шва нет: там к распорке ближе всего подходит клык. Ко второй пластине — только спереди: сзади между пластинами электродом не достать */
const JFRONT=[[82,110],[190,215],[295,325],[370,398]],JTOP=[440,465],JREAR=[[80,110],[150,180],[250,280],[350,380],[425,450]];
const jSeams=(q,front,L)=>L.map(([a,b])=>[q,front,a,b]);
const JSEAM1F=jSeams(-1,true,[...JFRONT,JTOP]),JSEAM1=[...JSEAM1F,...jSeams(-1,false,JREAR)],JEARS=[-1,1].flatMap(q=>TENON.y.map(y=>[q,y]));
const JWELDS={R:{seams:[...JSEAM1,...jSeams(1,true,JFRONT)],ears:JEARS},N:{seams:[],ears:JEARS}},EARW=30;
// ухо варится прямо сейчас: среднее ухо у второй пластины доведено до половины, остальные готовы или ждут
const JEARNOW=seams=>({seams,ears:[[1,460],[-1,460],[-1,240],[1,240,18]]}),JEARROD=[[JGAP/2+JT+3,244,JT+3],[.45,.75,.3]];
// ракурсы: [камера, точка взгляда]; b… — пластина лежит на столе, верх кадра — ось X
const JCAM={fr:[[830,430,800],[0,232,70]],frn:[[330,340,1080],[0,235,40]],near:[[250,470,-190],[0,240,25]],bk:[[-400,360,-1050],[0,235,40]],bkc:[[-120,320,-290],[0,240,0]],top:[[90,820,260],[0,460,50]],
  bench:[[480,45,610],[0,238,40]],bench2:[[540,25,680],[24,238,40]],benchF:[[230,150,350],[10,300,55]],benchB:[[230,150,-300],[10,300,30]],
  ears:[[-240,380,-1100],[0,238,40]],earF:[[190,275,300],[12,248,25]],seam:[[30,430,480],[0,345,30]],done:[[620,420,930],[0,235,110]]};
const jShots=L=>L.map(([title,state,view])=>({title,state,view:JCAM[view],lying:view.startsWith('bench')}));
// электрод: кончик и направление от кончика к держателю. На рисунках — у шва, который ещё не доведён до конца
const JR=strutAt(STRUT.len,JT),JZF=JT+JR.r1+3,JZB=JT+JR.r0-3;
const JONE={ears:false,right:false,table:true};   // на столе одна пластина
const JOINTS=[
 {id:'R',title:'С распоркой',note:'Зелёное — распорка из того же листа 5 мм, 405 × 13: держит щель, и пластины не гнутся. Сначала варим её к одной пластине с двух сторон, потом кладём вторую и варим только спереди. Спереди на высоте 150–170 мм шва нет: там проходит клык. К ушам пластины варим спереди, снаружи; сзади не варим — ухо ложится на стену ровно.',shots:jShots([
  ['Кладём одну пластину, к ней распорку',{...JONE,sx:70},'bench'],['Распорка стоит на ребре вдоль шейки, верх вровень с верхом пластины',{...JONE},'bench'],
  ['Варим распорку спереди',{...JONE,welds:{seams:jSeams(-1,true,[[295,325],[370,384]]),ears:[]},rod:[[-JGAP/2+3,386,JZF],[.75,.35,.75]]},'benchF'],
  ['Варим распорку сзади, с другой стороны',{...JONE,welds:{seams:[...JSEAM1F,...jSeams(-1,false,[[250,280],[350,366]])],ears:[]},rod:[[-JGAP/2+3,368,JZB],[.8,.35,-.7]]},'benchB'],
  ['Сверху кладём вторую пластину',{ears:false,table:true,kx:1,welds:{seams:JSEAM1,ears:[]}},'bench2'],
  ['Обе сразу вставляем в уши',{k:1,welds:{seams:JSEAM1,ears:[]}},'ears'],
  ['Варим пластины к ушам спереди, снаружи; сзади не варим',{welds:JEARNOW(JSEAM1),rod:JEARROD},'earF'],
  ['Варим вторую пластину к распорке спереди',{welds:{seams:[...JSEAM1,...jSeams(1,true,[[295,325],[370,384]])],ears:JEARS},rod:[[JGAP/2-3,386,JZF],[.75,.2,.6]]},'seam'],
  ['Готово, с ножом',{knife:true,welds:true},'done']])},
 {id:'N',title:'Без распорки',note:'Щель держат только шипы в пазах ушей. Синие выступы — часть пластины, вырезаны вместе с ней. К ушам пластины варим спереди, снаружи; сзади не варим — ухо ложится на стену ровно.',shots:jShots([
  ['Разобрано: у каждой пластины сзади 3 шипа',{k:1},'fr'],['Крупно: два шипа идут в два паза среднего уха',{k:.6},'near'],
  ['Собрано: щель 13 мм вышла сама',{},'frn'],['Сверху: ухо, две пластины, щель',{},'top'],
  ['Сзади, со стороны стены: концы шипов в пазах',{},'bkc'],['Варим пластины к ушам спереди, снаружи; сзади не варим',{welds:JEARNOW([]),rod:JEARROD},'earF'],
  ['Готово, с ножом',{knife:true,welds:true},'fr'],['Готово, вид сзади: швов нет, ухо ложится на стену ровно',{knife:true,welds:true},'bk']])},
 {id:'K',title:'Нож с боковинами',steps:true,note:'Как приварить к ножу две полоски и сделать из него колун: семь шагов по порядку. Сначала прихватите обе полоски, потом варите стороны по очереди: так нож меньше поведёт. Лезвие на всех рисунках внизу.'}];
const JABOUT='Толщины, линия заточки и ручка — из вкладки «Заказ». На заказ и DXF вкладка не влияет: сколько полосок вырезать, пишут в поле «Полоска для расширения ножа, шт».';
// кадры варианта j: [{title, html}] — картинки или рисунки шагов по заказу o
const jointFrames=(j,o)=>j.steps?BAR_STEPS.map((s,i)=>({title:s.title(o),html:barStepSVG(o,i)})):j.shots.map((s,i)=>({title:s.title,html:`<img alt="" width="1200" height="900" src="${jointPic(j.id,i)}">`}));
const jointPic=(id,i)=>`img/joint/${id}${i}.png${JVER}`;

// пластина стороны side в плоскости (u от стены, y), вид снаружи: контур без шипов, шипы отдельно (они другого цвета), отверстие и прорези
function jointPlate(side){const p=platePart(side,'all',JT),f=([x,y,...r])=>[(side==='L'?x:PLATE.W-x)+JT,y,...r];
  return {pts:p.pts.map(f).filter(q=>q[0]>=JT-1e-9),tenons:TENON.y.map(y=>rectPts(TENON.weld,y-TENON.h/2,JT,y+TENON.h/2)),holes:p.holes.map(f),cuts:p.cuts.map(c=>c.map(f))};}
// положение деталей по ползунку «Собрано – Разобрано»: обе пластины отходят от ушей, у «С распоркой» ещё и вторая — от первой; нож и швы — только на собранном
function jointState(id,k,knife,welds){const as=k<.02;return {k,kx:id==='R'?Math.max(0,k-.1):0,knife:as&&knife,welds:as&&welds,insert:id==='R'};}

/* ---------- 3D (только в браузере, после загрузки three.js) ---------- */
function jointScene(){
  const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:.15,roughness:.6,...o}),line=new THREE.LineBasicMaterial({color:0x2a3036});
  const M={first:mat(0xaebccb),second:mat(0x8fa9c4),tenon:mat(0x2f6fc0),ear:mat(0xdfe3e7),knife:mat(0x8c3b2e),bolt:mat(0xc9a44a),weld:mat(0xd9731a,{emissive:0x7a2c00,emissiveIntensity:.45}),strut:mat(0x3f9c56),
    rod:mat(0xb9b2a4),dark:mat(0x20262b),grip:mat(0xc22f1f),table:mat(0xf1efe9)};
  const V=P=>P.map(p=>new THREE.Vector2(p[0],p[1])),turn=(P,ccw)=>areaS(P)>0===ccw?P:P.slice().reverse(),circle=([x,y,d])=>dedupe(arcPts(x,y,d/2,0,360));
  // деталь толщиной t: контур против часовой, отверстия и прорези — по часовой (так их ждёт ExtrudeGeometry); с тёмными рёбрами
  const solid=(P,t,m,holes=[])=>{const s=new THREE.Shape(V(turn(P,true)));holes.forEach(h=>s.holes.push(new THREE.Path(V(turn(h,false)))));
    const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false}),o=new THREE.Mesh(g,m);o.add(new THREE.LineSegments(new THREE.EdgesGeometry(g,30),line));return o;};
  // деталь нарисована в (u, y), толщина вдоль X, середина толщины — x0
  const side=(o,x0,t)=>{const g=new THREE.Group();o.rotation.y=-Math.PI/2;o.position.x=x0+t/2;g.add(o);return g;};
  const root=new THREE.Group(),group=()=>{const g=new THREE.Group();root.add(g);return g;};
  const ears=group(),ear=earPart(JT,JK,JPLAY),at=(y,P)=>P.map(p=>[p[0]-ear.len/2,p[1]-EAR.W/2+y]);
  TENON.y.forEach(y=>ears.add(solid(at(y,ear.pts),JT,M.ear,[...ear.holes.map(h=>circle([h[0]-ear.len/2,h[1]-EAR.W/2+y,h[2]])),...ear.cuts.map(c=>at(y,c))])));
  const plates=[['L',-1,M.first],['R',1,M.second]].map(([s,q,m])=>{const p=jointPlate(s),g=group();g.add(side(solid(p.pts,JT,m,[...p.holes.map(circle),...p.cuts]),q*JCX,JT));p.tenons.forEach(t=>g.add(side(solid(t,JT,M.tenon),q*JCX,JT)));return g;});
  // нож: ручка на ASM_OPEN° ниже горизонта, на оси — болт с шайбами и гайкой
  const knife=group(),h=handlePart('B',1,60,'s',{k:JK}),a=deg(ASM_OPEN),pu=PLATE.W-PLATE_PIVOT[0]+JT,py=PLATE_PIVOT[1],place=([x,y,...r])=>[pu+x*Math.cos(a)-y*Math.sin(a),py-x*Math.sin(a)-y*Math.cos(a),...r];
  knife.add(side(solid(h.pts.map(place),JK,M.knife,h.holes.map(place).map(circle)),0,JK));
  // [радиус, длина, середина по X, граней]: стержень от головки, шайбы, головка, гайка; out — наружный бок пластин, 2,5 — шайба
  const out=JGAP/2+JT,axle=axleLen(JT,JK,JPLAY);
  [[6,axle,axle/2-out-2.5,32],[12,2.5,-out-1.25,32],[12,2.5,out+1.25,32],[10.5,7.5,-out-6.25,6],[10.5,10,out+7.5,6]].forEach(([r,w,x,n])=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,n),M.bolt);m.rotation.z=Math.PI/2;m.position.set(x,py,pu);knife.add(m);});
  // распорка — контур strutPart: длина по высоте, ширина поперёк щели, толщина металла — вглубь
  const strut=group(),bar=solid(strutPart(STRUT.len,JGAP).pts.map(([x,y])=>[y-JGAP/2,JR.y0+x]),JT,M.strut);bar.position.z=JT+JR.r0;strut.add(bar);
  // швы — чешуя в углу, вдоль Y от y0 до y1. Набор W собирается один раз
  const bead=new THREE.SphereGeometry(2.3,14,10),done=new Map();
  const weldGroup=W=>{if(done.has(W))return done.get(W);const g=group();done.set(W,g);
    const seam=(x,y0,y1,z)=>{for(let y=y0;y<=y1;y+=2.4){const b=new THREE.Mesh(bead,M.weld);b.scale.y=.8;b.position.set(x,y,z);g.add(b);}};
    W.seams.forEach(([q,front,y0,y1])=>seam(q*(JGAP/2-1),y0,y1,JT+(front?JR.r1+1:JR.r0-1)));
    W.ears.forEach(([q,y,len=EARW])=>seam(q*(out+1),y-EARW/2,y-EARW/2+len,JT+1));return g;};
  const scene=new THREE.Scene();scene.background=new THREE.Color(0xffffff);scene.add(root,new THREE.AmbientLight(0xffffff,.6));
  [[.7,600,500,500],[.35,-400,300,-400]].forEach(([i,...p])=>{const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(...p);scene.add(l);});
  const rd=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam=new THREE.PerspectiveCamera(28,4/3,5,5000);
  // k — насколько пластины отодвинуты от стены, kx — вторая отведена от первой, sx — распорка поднята над первой, мм; welds: true — все швы варианта, или свой набор
  const draw=(id,{k=0,kx=0,sx=0,knife:kn=false,welds=false,insert=id==='R',ears:er=true,right=true}={})=>{
    plates.forEach(p=>{p.position.z=k*75;});plates[1].position.x=kx*75;plates[1].visible=right;ears.visible=er;
    strut.visible=insert;strut.position.set(sx,0,k*75);knife.visible=kn;knife.position.z=k*75;
    const w=welds?weldGroup(welds===true?JWELDS[id]:welds):null;done.forEach(g=>{g.visible=g===w;g.position.z=k*75;});rd.render(scene,cam);};
  // только на рисунках: стол под пластиной и электрод с искрой у кончика tip, держатель в сторону dir
  const table=()=>{const t=new THREE.Mesh(new THREE.BoxGeometry(4,3000,2600),M.table);t.position.set(-JCX-JT/2-2.2,240,60);root.add(t);};
  const rod=(tip,dir)=>{const d=new THREE.Vector3(...dir).normalize(),p=new THREE.Vector3(...tip);
    [[1.6,8,1,M.dark],[2.6,150,8,M.rod],[1.6,14,158,M.dark],[9,26,165,M.grip],[7.5,95,190,M.dark]].forEach(([r,l,from,m])=>{const o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,24),m);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),d);o.position.copy(p).addScaledVector(d,from+l/2);root.add(o);});
    const cv=document.createElement('canvas');cv.width=cv.height=256;const g=cv.getContext('2d'),gr=g.createRadialGradient(128,128,4,128,128,120);[[0,'#fff'],[.18,'#fff6c8'],[.4,'rgba(255,180,40,.75)'],[1,'rgba(255,140,0,0)']].forEach(([t,c])=>gr.addColorStop(t,c));g.fillStyle=gr;g.fillRect(0,0,256,256);
    g.strokeStyle='#ff9d1e';g.lineWidth=3;for(let i=0;i<16;i++){const a=i*Math.PI/8+.2,r1=i%2?118:84;g.beginPath();g.moveTo(128+38*Math.cos(a),128+38*Math.sin(a));g.lineTo(128+r1*Math.cos(a),128+r1*Math.sin(a));g.stroke();}
    const spark=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false}));spark.scale.set(46,46,1);spark.position.copy(p);
    const glow=new THREE.PointLight(0xffb040,1.1,160);glow.position.copy(p).addScaledVector(d,14);root.add(spark,glow);};
  return {rd,cam,draw,table,rod};}
const jointScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('не загрузился '+src));document.head.appendChild(s);});
const jointLib=()=>jointScript('../vendor/three/three.min.js').then(()=>jointScript('../vendor/three/OrbitControls.js'));

/* ---------- вкладка: список, описание, 3D, рисунки, крупный рисунок ---------- */
let jShow=null;   // перерисовать открытую вкладку: заказ могли поменять
// getOrder — текущий заказ: он нужен только шагам
function jointOpen(getOrder){if(jShow){jShow();return;}
  const el=id=>document.getElementById(id),vr=el('jVar'),ex=el('jEx'),kn=el('jKnife'),wl=el('jWeld'),box=el('jBox'),big=el('jBig'),about=el('jAbout').textContent;
  const cur=()=>JOINTS.find(j=>j.id===vr.value);
  let s3=null,n=0,L=[];   // L — кадры выбранного варианта
  const draw=()=>{if(s3&&!cur().steps)s3.draw(vr.value,jointState(vr.value,+ex.value,kn.checked,wl.checked));};
  const pick=()=>{const j=cur();el('jNote').textContent=j.note;el('jAbout').textContent=j.steps?JABOUT:about;L=jointFrames(j,getOrder());
    el('jLive').hidden=!!j.steps;el('jGrid').classList.toggle('steps',!!j.steps);
    el('jPics').innerHTML=L.map((s,i)=>`<button type="button" data-i="${i}"><span>${j.steps?`<b>${i+1}.</b> `:''}${escH(s.title)}</span>${s.html}</button>`).join('');draw();};
  const zoom=i=>{const j=cur(),img=el('jImg'),svg=el('jSvg');n=(i+L.length)%L.length;el('jTitle').textContent=`${n+1} из ${L.length}. ${L[n].title}`;
    img.hidden=!!j.steps;svg.hidden=!j.steps;svg.innerHTML=j.steps?L[n].html:'';if(!j.steps){img.src=jointPic(j.id,n);img.alt=L[n].title;}if(!big.open)big.showModal();};
  vr.innerHTML=JOINTS.map(j=>`<option value="${j.id}">${escH(j.title)}</option>`).join('');vr.value=JOINTS[0].id;
  el('jPics').onclick=e=>{const b=e.target.closest('button');if(b)zoom(+b.dataset.i);};el('jPrev').onclick=()=>zoom(n-1);el('jNext').onclick=()=>zoom(n+1);el('jClose').onclick=()=>big.close();
  big.onclick=e=>{if(e.target===big)big.close();};big.onkeydown=e=>{if(e.key==='ArrowLeft')zoom(n-1);if(e.key==='ArrowRight')zoom(n+1);};
  // нож и швы имеют смысл только на собранном
  ex.oninput=()=>{kn.disabled=wl.disabled=+ex.value>=.02;draw();};kn.onchange=wl.onchange=draw;vr.onchange=pick;
  jShow=()=>{if(cur().steps)pick();};pick();
  jointLib().then(()=>{const s=jointScene(),ctl=new THREE.OrbitControls(s.cam,s.rd.domElement);
    s.rd.setPixelRatio(Math.min(devicePixelRatio,2));s.cam.position.set(...JCAM.fr[0]);ctl.target.set(...JCAM.fr[1]);
    box.textContent='';box.append(s.rd.domElement);s3=s;
    // перерисовка — только по действию пользователя и при смене размера; на скрытой вкладке размер 0, его не берём
    ctl.addEventListener('change',draw);
    new ResizeObserver(()=>{const w=box.clientWidth,h=box.clientHeight;if(!w||!h)return;s.rd.setSize(w,h);s.cam.aspect=w/h;s.cam.fov=w<h?28*h/w:28;s.cam.updateProjectionMatrix();draw();}).observe(box);
    ctl.update();draw();
  }).catch(e=>{console.warn(e);box.innerHTML='<p class="jfail">3D в этом браузере не запустилось, смотрите рисунки</p>';ex.disabled=kn.disabled=wl.disabled=true;});}
// ?joint=R0 — один кадр 1200 × 900 во всю страницу: так снимает рисунки tools/joint-shots.js
function jointShot(code){const j=JOINTS.find(x=>x.id===code[0]),sh=j&&!j.steps&&j.shots[+code.slice(1)];if(!sh)return;
  jointLib().then(()=>{const s=jointScene();s.rd.setSize(1200,900);if(sh.lying)s.cam.up.set(1,0,0);s.cam.position.set(...sh.view[0]);s.cam.lookAt(...sh.view[1]);
    if(sh.state.table)s.table();if(sh.state.rod)s.rod(...sh.state.rod);s.draw(j.id,sh.state);
    document.body.innerHTML='';document.body.style.padding=0;document.body.append(s.rd.domElement);document.body.dataset.ready=code;});}

/* ---------- вкладка «Варианты сборки» (#300): 3D и рисунки, с распоркой и без. Только показ: заказ и DXF от неё не меняются ----------
   Третий вариант, «Нож с боковинами» (#302): семь рисунков по шагам, их рисует bar3d.js по толщинам, заточке и ручке из заказа, 3D — bar-scene.js.
   У «С распоркой» и «Ножа с боковинами» 3D ведёт ползунок по шагам, отметка на каждый рисунок (#304): play.js, strut-play.js, bar-play.js; у «Без распорки» — «Собрано – Разобрано».
   Кадры «С распоркой» — по порядку сборки, сцена и ракурсы из черновика .superpowers/shchepokol2/sborka.html; «Без распорки» — вариант А Дровокола (#255).
   Контуры пластин, ушей, ножа и прорезей — из geom.js и logo.js. Пример всегда один: пластины 5, нож 10, ход 3, лого «текст + значок», ручка B1-60 без сужения.
   three.js грузится при первом открытии вкладки; вне функций THREE не трогать (smoke).
   Мир: X — вдоль стены, Y — вверх, Z (u) — от стены. Ухо u 0…5, пластина от u = 5, шип уходит в паз до u = 1 */
const JT=5,JK=10,JPLAY=3,JGAP=gapOf(JK,JPLAY),JCX=(JGAP+JT)/2;
// метка ?v= этого скрипта — её же получают рисунки, чтобы кеш не отдал старые
const JVER=typeof document!=='undefined'&&document.currentScript?new URL(document.currentScript.src).search:'';
/* швы. seams — распорка к пластине: [пластина: −1 первая (левая), 1 вторая, спереди ли, низ, верх]; ears — пластина к уху: [пластина, высота]:
   спереди, в наружном углу, EARW мм; сзади в пазах не варим, ухо ложится на стену ровно (Виталий, 27.12).
   Спереди на высоте 150–170 шва нет: там к распорке ближе всего подходит клык. Ко второй пластине сзади — в просветах между ушами: глубина 24 мм, щель 13, электрод проходит (#304) */
const JFRONT=[[82,110],[190,215],[295,325],[370,398]],JTOP=[440,465],JREAR=[[80,110],[150,180],[250,280],[350,380],[425,450]],JREAR2=[[80,110],[150,180],[290,320],[380,410]];
const jSeams=(q,front,L)=>L.map(([a,b])=>[q,front,a,b]);
const JSEAM1F=jSeams(-1,true,[...JFRONT,JTOP]),JSEAM1=[...JSEAM1F,...jSeams(-1,false,JREAR)],JSEAM2F=jSeams(1,true,JFRONT),JEARS=[-1,1].flatMap(q=>TENON.y.map(y=>[q,y]));
const JWELDS={R:{seams:[...JSEAM1,...JSEAM2F,...jSeams(1,false,JREAR2)],ears:JEARS},N:{seams:[],ears:JEARS}},EARW=30;
// ухо варится прямо сейчас: среднее ухо у второй пластины доведено до половины, остальные готовы или ждут
const JEARNOW=seams=>({seams,ears:[[1,460],[-1,460],[-1,240],[1,240,18]]});
// ракурсы: [камера, точка взгляда]; b… — пластина лежит на столе, верх кадра — ось X
const JCAM={fr:[[830,430,800],[0,232,70]],frn:[[330,340,1080],[0,235,40]],near:[[250,470,-190],[0,240,25]],bk:[[-400,360,-1050],[0,235,40]],bkc:[[-120,320,-290],[0,240,0]],top:[[90,820,260],[0,460,50]],
  bench:[[480,45,610],[0,238,40]],bench2:[[540,25,680],[24,238,40]],benchF:[[230,150,350],[10,300,55]],benchB:[[230,150,-300],[10,300,30]],
  ears:[[-240,380,-1100],[0,238,40]],earF:[[190,275,300],[12,248,25]],seam:[[30,430,480],[0,345,30]],seamB:[[-85,335,-420],[2,385,20]],done:[[620,420,930],[0,235,110]]};
const jShots=L=>L.map(([title,state,view])=>({title,state,view:JCAM[view],lying:view.startsWith('bench')}));
// электрод {tip — кончик, dir — куда держатель}: у шва распорки к пластине q на высоте y и у уха. Ко второй пластине он идёт почти прямо: с боков уже обе пластины.
// На рисунках — у шва, который ещё не доведён до конца; ползунок ведёт его по тем же местам
const JR=strutAt(STRUT.len,JT),JZF=JT+JR.r1+3,JZB=JT+JR.r0-3;
const jTip=(q,front,y)=>[q*(JGAP/2-3),y,front?JZF:JZB],jRod=(q,front)=>q<0?(front?[.75,.35,.75]:[.8,.35,-.7]):front?[-.18,.35,1]:[-.12,.45,-1],jEarTip=(q,y)=>[q*(JGAP/2+JT+3),y,JT+3],jEarRod=q=>[q*.45,.75,.3];
const jRodAt=(q,front,y)=>({tip:jTip(q,front,y),dir:jRod(q,front)}),JEARROD={tip:jEarTip(1,244),dir:jEarRod(1)};
const JONE={ears:false,right:false,table:true};   // на столе одна пластина
const JOINTS=[
 {id:'R',title:'С распоркой',play:{secs:STRUT_SECS,cam:(o,v)=>strutCam(v)},note:'Зелёное — распорка из того же листа 5 мм, 405 × 13: держит щель, и пластины не гнутся. Сначала варим её к одной пластине с двух сторон, потом кладём вторую и тоже варим спереди и сзади. Сзади ко второй — в просветах между ушами и до того, как изделие повешено на стену. Спереди на высоте 150–170 мм шва нет: там проходит клык. К ушам пластины варим спереди, снаружи; сзади уши не варим — они ложатся на стену ровно.',shots:jShots([
  ['Кладём одну пластину, к ней распорку',{...JONE,sx:70},'bench'],['Распорка стоит на ребре вдоль шейки, верх вровень с верхом пластины',{...JONE},'bench'],
  ['Варим распорку спереди',{...JONE,welds:{seams:jSeams(-1,true,[[295,325],[370,384]]),ears:[]},rod:jRodAt(-1,true,386)},'benchF'],
  ['Варим распорку сзади, с другой стороны',{...JONE,welds:{seams:[...JSEAM1F,...jSeams(-1,false,[[250,280],[350,366]])],ears:[]},rod:jRodAt(-1,false,368)},'benchB'],
  ['Сверху кладём вторую пластину',{ears:false,table:true,kx:1,welds:{seams:JSEAM1,ears:[]}},'bench2'],
  ['Обе сразу вставляем в уши',{k:1,welds:{seams:JSEAM1,ears:[]}},'ears'],
  ['Варим пластины к ушам спереди, снаружи; сзади не варим',{welds:JEARNOW(JSEAM1),rod:JEARROD},'earF'],
  ['Варим вторую пластину к распорке спереди',{welds:{seams:[...JSEAM1,...jSeams(1,true,[[295,325],[370,384]])],ears:JEARS},rod:jRodAt(1,true,386)},'seam'],
  ['Варим вторую пластину к распорке сзади, между ушами',{welds:{seams:[...JSEAM1,...JSEAM2F,...jSeams(1,false,[[290,320],[380,396]])],ears:JEARS},rod:jRodAt(1,false,398)},'seamB'],
  ['Готово, с ножом',{knife:true,welds:true},'done']])},
 {id:'N',title:'Без распорки',note:'Щель держат только шипы в пазах ушей. Синие выступы — часть пластины, вырезаны вместе с ней. К ушам пластины варим спереди, снаружи; сзади не варим — ухо ложится на стену ровно.',shots:jShots([
  ['Разобрано: у каждой пластины сзади 3 шипа',{k:1},'fr'],['Крупно: два шипа идут в два паза среднего уха',{k:.6},'near'],
  ['Собрано: щель 13 мм вышла сама',{},'frn'],['Сверху: ухо, две пластины, щель',{},'top'],
  ['Сзади, со стороны стены: концы шипов в пазах',{},'bkc'],['Варим пластины к ушам спереди, снаружи; сзади не варим',{welds:JEARNOW([]),rod:JEARROD},'earF'],
  ['Готово, с ножом',{knife:true,welds:true},'fr'],['Готово, вид сзади: швов нет, ухо ложится на стену ровно',{knife:true,welds:true},'bk']])},
 {id:'K',title:'Нож с боковинами',steps:true,play:{secs:BAR_SECS,cam:barCam},note:'Как приварить к ножу две полоски и сделать из него колун: семь шагов по порядку. Сначала прихватите обе полоски, потом варите стороны по очереди: так нож меньше поведёт. Лезвие на всех рисунках внизу.'}];
const JABOUT='Толщины, линия заточки и ручка — из вкладки «Заказ». На заказ и DXF вкладка не влияет: сколько полосок вырезать, пишут в поле «Полосок, шт» (блок «Полоски для расширения ножа»).';
// кадры варианта j: [{title, html}] — картинки или рисунки шагов по заказу o
const jointFrames=(j,o)=>j.steps?BAR_STEPS.map((s,i)=>({title:s.title(o),html:barStepSVG(o,i)})):j.shots.map((s,i)=>({title:s.title,html:`<img alt="" width="1200" height="900" src="${jointPic(j.id,i)}">`}));
const jointPic=(id,i)=>`img/joint/${id}${i}.png${JVER}`;

// пластина стороны side в плоскости (u от стены, y), вид снаружи: контур без шипов, шипы отдельно (они другого цвета), отверстие и прорези
function jointPlate(side){const p=platePart(side,'all',JT),f=([x,y,...r])=>[(side==='L'?x:PLATE.W-x)+JT,y,...r];
  return {pts:p.pts.map(f).filter(q=>q[0]>=JT-1e-9),tenons:TENON.y.map(y=>rectPts(TENON.weld,y-TENON.h/2,JT,y+TENON.h/2)),holes:p.holes.map(f),cuts:p.cuts.map(c=>c.map(f))};}
// «Без распорки», ползунок «Собрано – Разобрано»: обе пластины отходят от ушей; нож и швы — только на собранном
function jointState(k,knife,welds){const as=k<.02;return {k,knife:as&&knife,welds:as&&welds};}

/* ---------- 3D (только в браузере, после загрузки three.js) ---------- */
function jointScene(K=jointStage()){
  const {mat,solid,circle}=K,M={first:mat(0xaebccb),second:mat(0x8fa9c4),tenon:mat(0x2f6fc0),ear:mat(0xdfe3e7),knife:mat(0x8c3b2e),bolt:mat(0xc9a44a),weld:mat(0xd9731a,{emissive:0x7a2c00,emissiveIntensity:.45}),strut:mat(0x3f9c56),table:mat(0xf1efe9)};
  // деталь нарисована в (u, y), толщина вдоль X, середина толщины — x0
  const side=(o,x0,t)=>{const g=new THREE.Group();o.rotation.y=-Math.PI/2;o.position.x=x0+t/2;g.add(o);return g;};
  // wall — уши, они на стене; item — всё остальное: на столе лежит набок
  const sun=new THREE.Group(),scene=K.scene(sun),item=new THREE.Group(),group=(to=item)=>{const g=new THREE.Group();to.add(g);return g;};scene.add(item);
  const ears=group(scene),ear=earPart(JT,JK,JPLAY),at=(y,P)=>P.map(p=>[p[0]-ear.len/2,p[1]-EAR.W/2+y]);
  TENON.y.forEach(y=>ears.add(solid(at(y,ear.pts),JT,M.ear,[...ear.holes.map(h=>circle([h[0]-ear.len/2,h[1]-EAR.W/2+y,h[2]])),...ear.cuts.map(c=>at(y,c))])));
  const plates=[['L',-1,M.first],['R',1,M.second]].map(([s,q,m])=>{const p=jointPlate(s),g=group();g.add(side(solid(p.pts,JT,m,[...p.holes.map(circle),...p.cuts]),q*JCX,JT));p.tenons.forEach(t=>g.add(side(solid(t,JT,M.tenon),q*JCX,JT)));return g;});
  // нож: ручка на ASM_OPEN° ниже горизонта, на оси — болт с шайбами и гайкой
  const knife=group(),h=handlePart('B',1,60,'s',{k:JK}),a=deg(ASM_OPEN),pu=PLATE.W-PLATE_PIVOT[0]+JT,py=PLATE_PIVOT[1],place=([x,y,...r])=>[pu+x*Math.cos(a)-y*Math.sin(a),py-x*Math.sin(a)-y*Math.cos(a),...r];
  knife.add(side(solid(h.pts.map(place),JK,M.knife,h.holes.map(place).map(circle)),0,JK));
  // [радиус, длина, середина по X, граней]: слева стержень от головки, шайба, головка; справа шайба, гайка; out — наружный бок пластин, 2,5 — шайба
  const out=JGAP/2+JT,axle=axleLen(JT,JK,JPLAY),bolt=[[[6,axle,axle/2-out-2.5,32],[12,2.5,-out-1.25,32],[10.5,7.5,-out-6.25,6]],[[12,2.5,out+1.25,32],[10.5,10,out+7.5,6]]].map(L=>{const g=group();L.forEach(([r,w,x,n])=>{const m=new THREE.Mesh(new THREE.CylinderGeometry(r,r,w,n),M.bolt);m.rotation.z=Math.PI/2;m.position.set(x,py,pu);g.add(m);});return g;});
  // распорка — контур strutPart: длина по высоте, ширина поперёк щели, толщина металла — вглубь
  const strut=group(),bar=solid(strutPart(STRUT.len,JGAP).pts.map(([x,y])=>[y-JGAP/2,JR.y0+x]),JT,M.strut);bar.position.z=JT+JR.r0;strut.add(bar);
  // швы — чешуя в углу, вдоль Y от y0 до y1: одна сетка шариков, сколько и где — на каждый кадр
  const beads=new THREE.InstancedMesh(new THREE.SphereGeometry(2.3,14,10),M.weld,900),spot=new THREE.Object3D();beads.frustumCulled=false;item.add(beads);
  const weld=W=>{let n=0;const seam=(x,y0,y1,z)=>{for(let y=y0;y<=y1;y+=2.4){spot.scale.y=.8;spot.position.set(x,y,z);spot.updateMatrix();beads.setMatrixAt(n++,spot.matrix);}};
    if(W){W.seams.forEach(([q,front,y0,y1])=>seam(q*(JGAP/2-1),y0,y1,JT+(front?JR.r1+1:JR.r0-1)));W.ears.forEach(([q,y,len=EARW])=>seam(q*(out+1),y-EARW/2,y-EARW/2+len,JT+1));}
    beads.count=n;beads.visible=n>0;beads.instanceMatrix.needsUpdate=true;};
  const table=group(),top=new THREE.Mesh(new THREE.BoxGeometry(4,3000,2600),M.table);top.position.set(-JCX-JT/2-2.2,240,60);table.add(top);
  const rod=K.electrode(item),fade=Object.fromEntries(Object.entries({ears,right:plates[1],knife,boltL:bolt[0],boltR:bolt[1],table}).map(([k,g])=>[k,K.fader(g)]));
  /* k — насколько пластины отодвинуты от стены, kx — вторая отведена от первой, sx — распорка поднята над первой, мм; welds: true — все швы варианта, или свой набор; lay — изделие лежит на первой пластине;
     knife, bolt, ears, right, table — 0…1 или да/нет: деталь проявляется, нож и болт заодно встают на место; rod — электрод */
  const draw=(id,{k=0,kx=0,sx=0,lay=0,knife:kn=false,bolt:bo=1,welds=false,insert=id==='R',ears:er=true,right=true,table:tb=false,rod:r=null}={})=>{
    const z=k*75;item.rotation.z=sun.rotation.z=lay*Math.PI/2;[...plates,beads,...bolt].forEach(p=>{p.position.z=z;});plates[1].position.x=kx*75;fade.right(+right);fade.ears(+er);fade.table(+tb);
    strut.visible=insert;strut.position.set(sx,0,z);fade.knife(Math.min(1,kn*3));knife.position.z=z+190*(1-kn);
    const b=kn?+bo:0;fade.boltL(Math.min(1,b*3));fade.boltR(Math.min(1,b*3));bolt[0].position.x=-90*(1-b);bolt[1].position.x=90*(1-b);
    weld(welds===true?JWELDS[id]:welds);rod(r);K.rd.render(scene,K.cam);};
  return {rd:K.rd,cam:K.cam,draw};}
const jointScript=src=>new Promise((ok,no)=>{const s=document.createElement('script');s.src=src;s.onload=ok;s.onerror=()=>no(new Error('не загрузился '+src));document.head.appendChild(s);});
const jointLib=()=>jointScript('../vendor/three/three.min.js').then(()=>jointScript('../vendor/three/OrbitControls.js'));

/* ---------- вкладка: список, описание, 3D, рисунки, крупный рисунок ---------- */
let jShow=null,jStop=()=>{};   // показать открытую вкладку снова: заказ могли поменять; остановить проигрывание — ушли с вкладки
// getOrder — текущий заказ: он нужен только ножу с боковинами
function jointOpen(getOrder){if(jShow){jShow();return;}
  const el=id=>document.getElementById(id),vr=el('jVar'),ex=el('jEx'),kn=el('jKnife'),wl=el('jWeld'),box=el('jBox'),big=el('jBig'),about=el('jAbout').textContent;
  const cur=()=>JOINTS.find(j=>j.id===vr.value);
  let K=null,s3=null,bar=null,barKey='',ctl=null,o=getOrder(),j=cur(),n=0,L=[],moving=false;   // K — рендер, s3 — сборка, bar — нож по заказу barKey, L — кадры выбранного варианта
  // ракурс повернули сами: вариант → [камера, точка взгляда]; пока он есть, камера за ползунком не ездит. У «Без распорки» он всегда свой
  const mine={N:JCAM.fr},at={};   // at — где остановился ползунок варианта
  const knife=()=>{const key=JSON.stringify([o.t,o.k,edgeOf(o),firstHandle(o)]);if(key!==barKey){if(bar)bar.dispose();bar=barScene(K,o);barKey=key;}return bar;};
  const draw=()=>{if(!K)return;if(j.steps)knife().draw(barPlay(o,player.v));else s3.draw(j.id,j.play?strutPlay(player.v):jointState(+ex.value,kn.checked,wl.checked));};
  const look=()=>{if(!K)return;const c=mine[j.id]?null:j.play.cam(o,player.v),[p,t]=c?[camPos(c),c.at]:mine[j.id];moving=true;K.cam.position.set(...p);ctl.target.set(...t);ctl.update();moving=false;el('jView').disabled=!mine[j.id];draw();};
  const player=stepPlayer(el,v=>{at[j.id]=v;look();});jStop=player.stop;
  // у ползунка по шагам в поле входит весь кадр 4 : 3, как на рисунках; у «Без распорки» — как было
  const size=()=>{const w=box.clientWidth,h=box.clientHeight;if(!K||!w||!h)return;K.rd.setSize(w,h);K.cam.aspect=w/h;K.cam.fov=j.play?(w/h<4/3?2*Math.atan(Math.tan(deg(14))*4/3*h/w)*180/Math.PI:28):w<h?28*h/w:28;K.cam.updateProjectionMatrix();draw();};
  const pick=()=>{j=cur();o=getOrder();el('jNote').textContent=j.note;el('jAbout').textContent=j.steps?JABOUT:about;L=jointFrames(j,o);
    el('jOld').hidden=!!j.play;el('jPlay').hidden=el('jStep').hidden=!j.play;el('jLive').classList.toggle('play',!!j.play);el('jGrid').classList.toggle('steps',!!j.steps);
    el('jPics').innerHTML=L.map((s,i)=>`<button type="button" data-i="${i}"><span>${j.play?`<b>${i+1}.</b> `:''}${escH(s.title)}</span>${s.html}</button>`).join('');
    if(j.play)player.open(j.play.secs,L.map(s=>s.title),at[j.id]||0);else{player.stop();look();}size();};
  const zoom=i=>{player.stop();const img=el('jImg'),svg=el('jSvg');n=(i+L.length)%L.length;el('jTitle').textContent=`${n+1} из ${L.length}. ${L[n].title}`;
    img.hidden=!!j.steps;svg.hidden=!j.steps;svg.innerHTML=j.steps?L[n].html:'';if(!j.steps){img.src=jointPic(j.id,n);img.alt=L[n].title;}if(!big.open)big.showModal();};
  vr.innerHTML=JOINTS.map(q=>`<option value="${q.id}">${escH(q.title)}</option>`).join('');vr.value=JOINTS[0].id;
  el('jPics').onclick=e=>{const b=e.target.closest('button');if(b)zoom(+b.dataset.i);};el('jPrev').onclick=()=>zoom(n-1);el('jNext').onclick=()=>zoom(n+1);el('jClose').onclick=()=>big.close();
  big.onclick=e=>{if(e.target===big)big.close();};big.onkeydown=e=>{if(e.key==='ArrowLeft')zoom(n-1);if(e.key==='ArrowRight')zoom(n+1);};
  // нож и швы имеют смысл только на собранном
  ex.oninput=()=>{kn.disabled=wl.disabled=+ex.value>=.02;draw();};kn.onchange=wl.onchange=draw;vr.onchange=pick;
  el('jView').onclick=()=>{delete mine[j.id];look();el('jLine').focus();};
  jShow=()=>{if(j.steps)pick();};pick();
  const fail=e=>{console.warn(e);K=null;box.innerHTML='<p class="jfail">3D в этом браузере не запустилось, смотрите рисунки</p>';ex.disabled=kn.disabled=wl.disabled=el('jView').disabled=true;player.off();};
  jointLib().then(()=>{const k=jointStage(),s=jointScene(k);k.rd.setPixelRatio(Math.min(devicePixelRatio,2));ctl=new THREE.OrbitControls(k.cam,k.rd.domElement);
    box.textContent='';box.append(k.rd.domElement);s3=s;K=k;
    // перерисовка — только по действию пользователя, при проигрывании и смене размера; на скрытой вкладке размер 0, его не берём
    ctl.addEventListener('change',()=>{if(moving)return;mine[j.id]=[K.cam.position.toArray(),ctl.target.toArray()];el('jView').disabled=false;draw();});
    look();new ResizeObserver(size).observe(box);
  }).catch(fail);}
// ?joint=R0 — один кадр 1200 × 900 во всю страницу: так снимает рисунки tools/joint-shots.js
function jointShot(code){const j=JOINTS.find(x=>x.id===code[0]),sh=j&&!j.steps&&j.shots[+code.slice(1)];if(!sh)return;
  jointLib().then(()=>{const s=jointScene();s.rd.setSize(1200,900);if(sh.lying)s.cam.up.set(1,0,0);s.cam.position.set(...sh.view[0]);s.cam.lookAt(...sh.view[1]);s.draw(j.id,sh.state);
    document.body.innerHTML='';document.body.style.padding=0;document.body.append(s.rd.domElement);document.body.dataset.ready=code;});}

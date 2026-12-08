// #223 список «Вид» над моделью — как фигура будет выглядеть готовой. Только просмотр: расчёт, раскрой, DXF и чертежи не трогает (спека docs/superpowers/specs/2026-12-07-lynx-dims-and-finish-design.md, раздел 2)
// отделка — своя сетка FIN поверх той же фигуры CUR.M3; рабочая группа root спрятана, но клик по грани её по-прежнему находит (Raycaster r128 видимость не проверяет)
// FINISHES — чистая таблица (проверка в tools/smoke.js без THREE): id, название в списке, цвет, металл, шероховатость и сила отражений окружения (env) MeshStandardMaterial; у краски env меньше, а цвет белой — 0x9a9994: свет сцены рассчитан на тёмную сталь (лицевая грань получает ~1,8), с цветом 0xf0efea белая сливалась в силуэт без граней; так верхние грани белые, боковые — в тон
const FINISHES=[{id:'work',name:'Рабочий'},
  {id:'white',name:'Белая порошковая краска',color:0x9a9994,metal:0,rough:.8,env:.15},
  {id:'black',name:'Чёрная порошковая краска',color:0x1b1c1e,metal:.2,rough:.5,env:.6},
  {id:'mirror',name:'Нержавейка зеркальная',color:0xe8ecef,metal:1,rough:.08,env:1},
  {id:'gold',name:'Под золото (нитрид титана)',color:0xd4a640,metal:1,rough:.22,env:1},
  {id:'brushed',name:'Нержавейка шлифованная, швы',color:0xc9ced2,metal:1,rough:.35,env:1,brush:true,seam:{r:1,color:0xb08a6a}},
  {id:'steel',name:'Сталь, сварные швы',color:0x7c8186,metal:.7,rough:.5,env:.8,tone:.12,seam:{r:2.2,color:0x4a3426}}];
let FIN=null,FIN_ENV=null,FIN_BRUSH=null;
// #224 швы — рёбра между двумя деталями (не открытые края и не отверстия); bent(e) истина — ребро гнутое (сгиб заготовки), шва там нет. Чистая, проверка в tools/smoke.js
function seamSegs(R,V,bent){return R.edges.filter(e=>e.p.length===2&&!(bent&&bent(e))).map(e=>[V[e.a],V[e.b]]);}
// #224 ось шлифовки детали — вдоль её самой длинной стороны (по контуру loop), спроецирована на плоскость детали и единичная. Чистая
function brushAxis(p,V){const L=p.loop&&p.loop.length>1?p.loop:p.full||[],n=p.n;let best=null,bl=-1;
  L.forEach((a,k)=>{const b=L[(k+1)%L.length],d=[V[b][0]-V[a][0],V[b][1]-V[a][1],V[b][2]-V[a][2]],l=Math.hypot(d[0],d[1],d[2]);if(l>bl){bl=l;best=d;}});
  const pr=d=>{const s=d[0]*n[0]+d[1]*n[1]+d[2]*n[2];return [d[0]-s*n[0],d[1]-s*n[1],d[2]-s*n[2]];};let u=best?pr(best):[0,0,0];
  if(Math.hypot(u[0],u[1],u[2])<1e-9)u=pr(Math.abs(n[0])<.9?[1,0,0]:[0,1,0]);const l=Math.hypot(u[0],u[1],u[2]);return [u[0]/l,u[1]/l,u[2]/l];}
// текстура шлифовки строится один раз: тонкие светлые и тёмные полосы по горизонтали холста (вдоль u = вдоль оси шлифовки), повтор ~120 мм
function finishBrush(){if(FIN_BRUSH)return FIN_BRUSH;const cv=document.createElement('canvas');cv.width=cv.height=256;const x=cv.getContext('2d');x.fillStyle='#bdbdbd';x.fillRect(0,0,256,256);
  let s=12345;const rnd=()=>(s=(s*1103515245+12345)>>>0)/4294967296;for(let y=0;y<256;y++){const v=Math.round(150+rnd()*100);x.fillStyle=`rgba(${v},${v},${v},${.35+rnd()*.4})`;x.fillRect(0,y,256,1);}
  for(let k=0;k<60;k++){const y=rnd()*256,v=rnd()<.5?235:95;x.fillStyle=`rgba(${v},${v},${v},.5)`;x.fillRect(0,y,256,.6);}
  FIN_BRUSH=new THREE.CanvasTexture(cv);FIN_BRUSH.wrapS=FIN_BRUSH.wrapT=THREE.RepeatWrapping;return FIN_BRUSH;}
// швы одним InstancedMesh: цилиндр по оси Y длиной 1, поворот на отрезок, масштаб по Y = длина — один вызов отрисовки на все швы. frustumCulled=false: r128 отсекает InstancedMesh по сфере одного цилиндра у начала координат, без этого швы пропадали бы целиком; буфер матриц освобождает только im.dispose() (finishClear)
function finishSeams(segs,sm){const geo=new THREE.CylinderGeometry(sm.r,sm.r,1,6,1,true),mat=new THREE.MeshStandardMaterial({color:sm.color,metalness:.5,roughness:.7}),im=new THREE.InstancedMesh(geo,mat,segs.length);
  const m=new THREE.Matrix4(),q=new THREE.Quaternion(),Y=new THREE.Vector3(0,1,0),d=new THREE.Vector3(),c=new THREE.Vector3(),sc=new THREE.Vector3();
  segs.forEach(([a,b],i)=>{d.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);const l=d.length();c.set((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2);q.setFromUnitVectors(Y,d.multiplyScalar(1/(l||1)));sc.set(1,l,1);m.compose(c,q,sc);im.setMatrixAt(i,m);});
  im.instanceMatrix.needsUpdate=true;im.frustumCulled=false;return im;}
// окружение для отражений строится в коде один раз: сфера с переходом светлый верх — серый горизонт — тёмный низ и три светлые панели; со сторонних серверов ничего не грузится
function finishEnv(){if(FIN_ENV)return FIN_ENV;const sc=new THREE.Scene(),g=new THREE.SphereGeometry(50,32,16),P=g.getAttribute('position'),col=new Float32Array(P.count*3),top=new THREE.Color(0xffffff),mid=new THREE.Color(0x9aa0a6),low=new THREE.Color(0x2a2d30),c=new THREE.Color();
  for(let i=0;i<P.count;i++){const y=P.getY(i)/50;if(y>=0)c.copy(mid).lerp(top,y);else c.copy(mid).lerp(low,Math.min(1,-y*2));col.set([c.r,c.g,c.b],i*3);}
  g.setAttribute('color',new THREE.BufferAttribute(col,3));sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  const pm=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});[[0,40,0,-Math.PI/2,0,40,40],[-40,10,-10,0,Math.PI/2,18,40],[35,15,-25,0,-Math.PI/3,14,30]].forEach(([x,y,z,rx,ry,w,h])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),pm);m.position.set(x,y,z);m.rotation.set(rx,ry,0);sc.add(m);});
  const gen=new THREE.PMREMGenerator(renderer);FIN_ENV=gen.fromScene(sc,.02).texture;gen.dispose();sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});return FIN_ENV;}
function finishClear(){if(!FIN)return;FIN.traverse(o=>{if(o.isInstancedMesh)o.dispose();if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});scene.remove(FIN);FIN=null;}
// 'work' — рабочий вид как был; иначе отделка строится заново по текущей фигуре (смена размера — та же отделка на новой форме). Номера и подсказка под курсором в отделке спрятаны (#stage.fin, style.css)
function finishShow(id){if(typeof ok==='undefined'||!ok||!scene)return;finishClear();const f=FINISHES.find(x=>x.id===id);
  if(!f||f.id==='work'||!CUR||!CUR.M3){root.visible=true;scene.environment=null;stage.classList.remove('fin');req3D();return;}
  const {V,F}=CUR.M3,pos=new Float32Array(F.length*9);F.forEach((t,i)=>t.forEach((v,k)=>pos.set(V[v],i*9+k*3)));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.computeVertexNormals();
  const R=CUR.R,mo={color:f.color,metalness:f.metal,roughness:f.rough,flatShading:true,side:THREE.DoubleSide,envMapIntensity:f.env};
  /* #224 шлифовка: UV = (P·ось, P·(n×ось)) / 120 мм на плоскости детали; разнотон: цвет детали × (1 + tone·(h−0,5)·2), h — тот же хеш детали, что в build3D */
  if(f.brush&&R){const uv=new Float32Array(F.length*6),AX=R.parts.map(p=>{const a=brushAxis(p,V),n=p.n;return [a,[n[1]*a[2]-n[2]*a[1],n[2]*a[0]-n[0]*a[2],n[0]*a[1]-n[1]*a[0]]];});
    F.forEach((t,i)=>{const ax=AX[R.partOf[i]];if(!ax)return;t.forEach((v,k)=>{const P=V[v];uv[i*6+k*2]=(P[0]*ax[0][0]+P[1]*ax[0][1]+P[2]*ax[0][2])/120;uv[i*6+k*2+1]=(P[0]*ax[1][0]+P[1]*ax[1][1]+P[2]*ax[1][2])/120;});});
    g.setAttribute('uv',new THREE.BufferAttribute(uv,2));mo.map=mo.roughnessMap=finishBrush();}
  if(f.tone&&R){const col=new Float32Array(F.length*9);F.forEach((t,i)=>{const pi=R.partOf[i],h=((pi*2654435761)>>>0)/4294967296,k=1+f.tone*(h-.5)*2;for(let j=0;j<9;j++)col[i*9+j]=k;});g.setAttribute('color',new THREE.BufferAttribute(col,3));mo.vertexColors=true;}
  FIN=new THREE.Group();FIN.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial(mo)));
  /* швы только между деталями; сгибы заготовок (CUR.bentKey при включённой гибке) — не швы, как и в рабочем виде (view3d.js) */
  if(f.seam&&R){const bk=CUR.bentKey&&CUR.bentKey.size?CUR.bentKey:null,segs=seamSegs(R,V,bk?e=>bk.has(bendKey(e.p[0],e.p[1])):null);if(segs.length)FIN.add(finishSeams(segs,f.seam));}
  scene.add(FIN);
  root.visible=false;scene.environment=finishEnv();stage.classList.add('fin');req3D();}
if(typeof document!=='undefined'){const s=document.getElementById('look');if(s){s.innerHTML=FINISHES.map(f=>`<option value="${f.id}">${f.name}</option>`).join('');s.value='work';
  /* обводка модели и оригинал (OW, ST.orig) — свои сцены без CUR.M3: там список не действует. «Углы» рисуют градусы поверх фигуры (CSS2D в root прячется только сам) — выбор отделки их выключает.
     «Править фигуру» остаётся (из отделки доступна «Начать с заготовки»); нажатие по холсту в нём возвращает «Рабочий» (ui.js, pointerdown) */
  s.addEventListener('change',()=>{if(typeof OW!=='undefined'&&OW.on||ST.orig){s.value='work';return;}if(s.value!=='work'&&typeof ANG!=='undefined'&&ANG.on)angSet(false);ST.look=s.value;finishShow(ST.look);});}}

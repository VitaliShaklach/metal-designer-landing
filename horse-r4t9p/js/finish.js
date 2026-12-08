// #223 список «Вид» над моделью — как фигура будет выглядеть готовой. Только просмотр: расчёт, раскрой, DXF и чертежи не трогает (спека docs/superpowers/specs/2026-12-07-lynx-dims-and-finish-design.md, раздел 2)
// отделка — своя сетка FIN поверх той же фигуры CUR.M3; рабочая группа root спрятана, но клик по грани её по-прежнему находит (Raycaster r128 видимость не проверяет)
// FINISHES — чистая таблица (проверка в tools/smoke.js без THREE): id, название в списке, цвет, металл, шероховатость и сила отражений окружения (env) MeshStandardMaterial; у краски env меньше, а цвет белой — 0x9a9994: свет сцены рассчитан на тёмную сталь (лицевая грань получает ~1,8), с цветом 0xf0efea белая сливалась в силуэт без граней; так верхние грани белые, боковые — в тон
const FINISHES=[{id:'work',name:'Рабочий'},
  {id:'white',name:'Белая порошковая краска',color:0x9a9994,metal:0,rough:.8,env:.15},
  {id:'black',name:'Чёрная порошковая краска',color:0x1b1c1e,metal:.2,rough:.5,env:.6},
  {id:'mirror',name:'Нержавейка зеркальная',color:0xe8ecef,metal:1,rough:.08,env:1},
  {id:'gold',name:'Под золото (нитрид титана)',color:0xd4a640,metal:1,rough:.22,env:1}];
let FIN=null,FIN_ENV=null;
// окружение для отражений строится в коде один раз: сфера с переходом светлый верх — серый горизонт — тёмный низ и три светлые панели; со сторонних серверов ничего не грузится
function finishEnv(){if(FIN_ENV)return FIN_ENV;const sc=new THREE.Scene(),g=new THREE.SphereGeometry(50,32,16),P=g.getAttribute('position'),col=new Float32Array(P.count*3),top=new THREE.Color(0xffffff),mid=new THREE.Color(0x9aa0a6),low=new THREE.Color(0x2a2d30),c=new THREE.Color();
  for(let i=0;i<P.count;i++){const y=P.getY(i)/50;if(y>=0)c.copy(mid).lerp(top,y);else c.copy(mid).lerp(low,Math.min(1,-y*2));col.set([c.r,c.g,c.b],i*3);}
  g.setAttribute('color',new THREE.BufferAttribute(col,3));sc.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({vertexColors:true,side:THREE.BackSide})));
  const pm=new THREE.MeshBasicMaterial({color:0xffffff,side:THREE.DoubleSide});[[0,40,0,-Math.PI/2,0,40,40],[-40,10,-10,0,Math.PI/2,18,40],[35,15,-25,0,-Math.PI/3,14,30]].forEach(([x,y,z,rx,ry,w,h])=>{const m=new THREE.Mesh(new THREE.PlaneGeometry(w,h),pm);m.position.set(x,y,z);m.rotation.set(rx,ry,0);sc.add(m);});
  const gen=new THREE.PMREMGenerator(renderer);FIN_ENV=gen.fromScene(sc,.02).texture;gen.dispose();sc.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});return FIN_ENV;}
function finishClear(){if(!FIN)return;FIN.traverse(o=>{if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});scene.remove(FIN);FIN=null;}
// 'work' — рабочий вид как был; иначе отделка строится заново по текущей фигуре (смена размера — та же отделка на новой форме). Номера и подсказка под курсором в отделке спрятаны (#stage.fin, style.css)
function finishShow(id){if(typeof ok==='undefined'||!ok||!scene)return;finishClear();const f=FINISHES.find(x=>x.id===id);
  if(!f||f.id==='work'||!CUR||!CUR.M3){root.visible=true;scene.environment=null;stage.classList.remove('fin');req3D();return;}
  const {V,F}=CUR.M3,pos=new Float32Array(F.length*9);F.forEach((t,i)=>t.forEach((v,k)=>pos.set(V[v],i*9+k*3)));const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.computeVertexNormals();
  FIN=new THREE.Group();FIN.add(new THREE.Mesh(g,new THREE.MeshStandardMaterial({color:f.color,metalness:f.metal,roughness:f.rough,flatShading:true,side:THREE.DoubleSide,envMapIntensity:f.env})));scene.add(FIN);
  root.visible=false;scene.environment=finishEnv();stage.classList.add('fin');req3D();}
if(typeof document!=='undefined'){const s=document.getElementById('look');if(s){s.innerHTML=FINISHES.map(f=>`<option value="${f.id}">${f.name}</option>`).join('');s.value='work';
  /* обводка модели и оригинал (OW, ST.orig) — свои сцены без CUR.M3: там список не действует. «Углы» рисуют градусы поверх фигуры (CSS2D в root прячется только сам) — выбор отделки их выключает.
     «Править фигуру» остаётся (из отделки доступна «Начать с заготовки»); нажатие по холсту в нём возвращает «Рабочий» (ui.js, pointerdown) */
  s.addEventListener('change',()=>{if(typeof OW!=='undefined'&&OW.on||ST.orig){s.value='work';return;}if(s.value!=='work'&&typeof ANG!=='undefined'&&ANG.on)angSet(false);ST.look=s.value;finishShow(ST.look);});}}

// #222 габариты на модели — галочка «Габариты на модели» в «Размер фигуры»: ширина и глубина на полу у основания, высота сбоку от пола до верха; вид как у размеров мангала (editor/mangal/js/dims.js: цвет 0xd0561f, подпись .d3)
// dimLayout — чистая (проверка в tools/smoke.js без THREE): где линии на габарите при глазе eye. a, b — концы размерной линии на габарите, off — вынос наружу; стороны — ближние к глазу
// глаз почти точно по оси X (вид «Сбоку», |косинус| > 0,97) — вынос высоты по X смотрит на камеру и на экране не виден: подпись ложится на край фигуры. Тогда высота выносится по Z от дальнего края. Ширина и глубина всегда на полу
function dimLayout(box,eye){const mn=box.min,mx=box.max,s=box.size,c=[0,1,2].map(i=>(mn[i]+mx[i])/2),e=[0,1,2].map(i=>eye[i]-c[i]),ax=Math.abs(e[0])/(Math.hypot(...e)||1)>.97;
  const g=Math.max(15,.08*Math.max(...s)),sx=e[0]>=0?1:-1,sz=e[2]>=0?1:-1,x=sx>0?mx[0]:mn[0],z=sz>0?mx[2]:mn[2],zf=sz>0?mn[2]:mx[2],y=mn[1];
  return {w:{a:[mn[0],y,z],b:[mx[0],y,z],off:[0,0,sz*g]},d:{a:[x,y,mn[2]],b:[x,y,mx[2]],off:[sx*g,0,0]},h:{a:[x,y,zf],b:[x,mx[1],zf],off:ax?[0,0,-sz*g]:[sx*g,0,0]},val:{w:Math.round(s[0]),h:Math.round(s[1]),d:Math.round(s[2])},side:(sx>0?'+':'-')+(sz>0?'+':'-')+(ax?'x':'')};}
let DIMS=null;
// размерная линия как dim3 мангала: две выносные (от габарита с зазором 3 мм, за линию на 6 мм), линия, стрелки-галочки внутрь, число посередине
function dimLine(G,k,a,b,off,text){const V=THREE.Vector3,A=new V(...a),B=new V(...b),O=new V(...off),A2=A.clone().add(O),B2=B.clone().add(O),on=O.clone().normalize(),d=B2.clone().sub(A2).normalize(),L=A2.distanceTo(B2),ar=Math.min(25,.06*L),w=on.clone().multiplyScalar(ar*.28);
  const P=[A2,B2,A.clone().add(on.clone().multiplyScalar(3)),A2.clone().add(on.clone().multiplyScalar(6)),B.clone().add(on.clone().multiplyScalar(3)),B2.clone().add(on.clone().multiplyScalar(6))];
  [[A2,d],[B2,d.clone().negate()]].forEach(([t,dir])=>{const base=t.clone().add(dir.clone().multiplyScalar(ar));P.push(t,base.clone().add(w),t,base.clone().sub(w));});
  const ls=new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(P),new THREE.LineBasicMaterial({color:0xd0561f,depthTest:false,transparent:true}));ls.renderOrder=10;G.add(ls);
  const el=document.createElement('div');el.className='d3';el.dataset.dim=k;el.textContent=text;const lb=new THREE.CSS2DObject(el);lb.position.copy(A2.clone().lerp(B2,.5));G.add(lb);}
function dimsClear(){if(!DIMS)return;DIMS.traverse(o=>{if(o.element)o.element.remove();if(o.geometry)o.geometry.dispose();if(o.material)o.material.dispose();});scene.remove(DIMS);DIMS=null;}
// строит заново по текущей фигуре (CUR.M3) и камере; on=false — убирает
function dimsShow(on){if(typeof ok==='undefined'||!ok||!scene)return;dimsClear();if(!on||!CUR||!CUR.M3)return;const box=meshBox(CUR.M3.V),L=dimLayout(box,curCam().position.toArray());
  DIMS=new THREE.Group();DIMS.userData={box,side:L.side};['w','d','h'].forEach(k=>dimLine(DIMS,k,L[k].a,L[k].b,L[k].off,String(L.val[k])));scene.add(DIMS);req3D();}
// камера сдвинулась: перестраиваем, только если она перешла на другую сторону фигуры (по X или Z)
function dimsFollow(){if(!DIMS)return;if(dimLayout(DIMS.userData.box,curCam().position.toArray()).side!==DIMS.userData.side)dimsShow(true);}
if(typeof controls!=='undefined'&&controls)controls.addEventListener('change',dimsFollow);

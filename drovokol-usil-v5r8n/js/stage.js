/* ---------- 3D вкладки «Варианты сборки»: общее для сборки (joint.js) и ножа с боковинами (bar-scene.js) ----------
   Один рендер и одна камера, у каждой сцены свой свет. Зовут после загрузки three.js; вне функций THREE не трогать (smoke) */
function jointStage(){
  // polygonOffset — грань чуть глубже своих рёбер, иначе рёбра рябят пунктиром
  const mat=(c,o={})=>new THREE.MeshStandardMaterial({color:c,metalness:.15,roughness:.6,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1,...o}),line=new THREE.LineBasicMaterial({color:0x2a3036});
  const V=P=>P.map(p=>new THREE.Vector2(p[0],p[1])),turn=(P,ccw)=>areaS(P)>0===ccw?P:P.slice().reverse(),circle=([x,y,d])=>dedupe(arcPts(x,y,d/2,0,360));
  const wire=g=>new THREE.LineSegments(new THREE.EdgesGeometry(g,30),line);
  // деталь толщиной t: контур против часовой, отверстия и прорези — по часовой (так их ждёт ExtrudeGeometry); edges — тёмные рёбра
  const solid=(P,t,m,holes=[],edges=true)=>{const s=new THREE.Shape(V(turn(P,true)));holes.forEach(h=>s.holes.push(new THREE.Path(V(turn(h,false)))));
    const g=new THREE.ExtrudeGeometry(s,{depth:t,bevelEnabled:false}),o=new THREE.Mesh(g,m);if(edges)o.add(wire(g));return o;};
  const box=([x0,x1],[y0,y1],[z0,z1],m)=>{const g=new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),o=new THREE.Mesh(g,m);o.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);o.add(wire(g));return o;};
  // круглая деталь радиуса r вдоль d от точки p: с l0 по l1
  const rodOf=(p,d,r,l0,l1,m,n=24)=>{const u=new THREE.Vector3(...d).normalize(),o=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l1-l0,n),m);o.quaternion.setFromUnitVectors(new THREE.Vector3(0,1,0),u);o.position.set(...p).addScaledVector(u,(l0+l1)/2);return o;};
  // sun — свет сцены отдельной группой: у лежащего изделия он повёрнут вместе с ним, как на рисунках
  const scene=(sun=new THREE.Group())=>{const s=new THREE.Scene();s.background=new THREE.Color(0xffffff);s.add(new THREE.AmbientLight(0xffffff,.6),sun);
    [[.7,600,500,500],[.35,-400,300,-400]].forEach(([i,...p])=>{const l=new THREE.DirectionalLight(0xffffff,i);l.position.set(...p);sun.add(l);});return s;};
  // проявление группы: a от 0 (нет) до 1. Материалы у неё свои, чтобы не гасли чужие детали
  const fader=g=>{const own=new Map();g.traverse(o=>{if(o.material){if(!own.has(o.material))own.set(o.material,o.material.clone());o.material=own.get(o.material);}});
    return a=>{g.visible=a>.01;own.forEach(m=>{m.opacity=a;m.transparent=a<1||!!m.map;});};};
  /* электрод с искрой у кончика: set({tip, dir, on}) или set(null); spark — размер искры, мм.
     Свет искры не выключаем, а гасим: иначе three.js пересобирает материалы и картинка дёргается */
  const electrode=(parent,spark=46)=>{const g=new THREE.Group(),dark=mat(0x20262b),up=new THREE.Vector3(0,1,0);
    [[1.6,8,1,dark],[2.6,150,8,mat(0xb9b2a4)],[1.6,14,158,dark],[9,26,165,mat(0xc22f1f)],[7.5,95,190,dark]].forEach(([r,l,from,m])=>g.add(rodOf([0,0,0],[0,1,0],r,from,from+l,m)));
    const cv=document.createElement('canvas');cv.width=cv.height=256;const c=cv.getContext('2d'),gr=c.createRadialGradient(128,128,4,128,128,120);[[0,'#fff'],[.18,'#fff6c8'],[.4,'rgba(255,180,40,.75)'],[1,'rgba(255,140,0,0)']].forEach(([t,q])=>gr.addColorStop(t,q));c.fillStyle=gr;c.fillRect(0,0,256,256);
    c.strokeStyle='#ff9d1e';c.lineWidth=3;for(let i=0;i<16;i++){const a=i*Math.PI/8+.2,r1=i%2?118:84;c.beginPath();c.moveTo(128+38*Math.cos(a),128+38*Math.sin(a));c.lineTo(128+r1*Math.cos(a),128+r1*Math.sin(a));c.stroke();}
    const star=new THREE.Sprite(new THREE.SpriteMaterial({map:new THREE.CanvasTexture(cv),depthTest:false})),glow=new THREE.PointLight(0xffb040,0,160);star.scale.set(spark,spark,1);
    const fade=fader(g);parent.add(g,star,glow);
    return s=>{const on=s?s.on??1:0;fade(on);star.visible=on>.9;glow.intensity=on>.9?1.1:0;if(!s)return;
      const d=new THREE.Vector3(...s.dir).normalize();star.position.set(...s.tip);g.quaternion.setFromUnitVectors(up,d);g.position.copy(star.position).addScaledVector(d,(1-on)*40);glow.position.copy(star.position).addScaledVector(d,14);};};
  return {rd:new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true}),cam:new THREE.PerspectiveCamera(28,4/3,5,5000),mat,line,solid,box,rodOf,circle,scene,fader,electrode};}

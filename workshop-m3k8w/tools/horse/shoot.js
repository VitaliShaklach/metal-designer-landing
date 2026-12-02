// #199: снимки коня с текстурой без освещения и линиями поверх: зелёные — шов на картинке есть, красные — нет (номер Л…), жёлтые точки — шов без линии (номер П…).
// node workshop-m3k8w/tools/horse/shoot.js <res.json от verify.js> <папка> [views.json] [plain] — «plain»: все линии одним цветом, без номеров
const fs=require('fs'),path=require('path');
const {chromium}=require('@playwright/test');
const ROOT=path.join(__dirname,'../../..');
const VIEWS=[{n:'front',az:0,el:5},{n:'right',az:90,el:5},{n:'left',az:-90,el:5},{n:'quarter',az:40,el:10},{n:'input',az:-42,el:8},{n:'muzzle',az:35,el:5,at:[0,330,330],zoom:2.6},{n:'eye',az:70,el:8,at:[110,640,120],zoom:4}];
const HTML=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#d5d7dc;overflow:hidden}b{position:absolute;font:bold 13px sans-serif;color:#fff;background:#b00020;border-radius:3px;padding:0 3px;transform:translate(-50%,-50%);white-space:nowrap}b.m{color:#000;background:#ffd400}</style>
<script src="/vendor/three/three.min.js"></script>`+['mesh','tlines','markup','ow-core'].map(f=>`<script src="/workshop-m3k8w/js/${f}.js"></script>`).join('');

async function setup([res,plain]){
  const buf=await (await fetch('/workshop-m3k8w/models/horse/horse.glb')).arrayBuffer(),m=parseGLB(buf),o=owMesh(m);
  const R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(innerWidth,innerHeight);R.setClearColor(0xd5d7dc);document.body.appendChild(R.domElement);
  const scene=new THREE.Scene(),img=await createImageBitmap(m.img),cv=document.createElement('canvas');cv.width=img.width;cv.height=img.height;cv.getContext('2d').drawImage(img,0,0);
  const tex=new THREE.CanvasTexture(cv);tex.anisotropy=8;
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(o.V,3));g.setAttribute('uv',new THREE.BufferAttribute(o.T,2));g.setIndex(new THREE.BufferAttribute(o.F,1));
  scene.add(new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide})));
  const cyl=new THREE.CylinderGeometry(1,1,1,6,1,true),up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),Q=new THREE.Quaternion();
  function tubes(segs,color,r){const mesh=new THREE.InstancedMesh(cyl,new THREE.MeshBasicMaterial({color}),segs.length);segs.forEach(([a,b],i)=>{const A=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(A),l=d.length()||.001;
      Q.setFromUnitVectors(up,d.clone().normalize());M.compose(A.addScaledVector(d,.5),Q,new THREE.Vector3(r,l,r));mesh.setMatrixAt(i,M);});mesh.frustumCulled=false;scene.add(mesh);}
  const mir=p=>[-p[0],p[1],p[2]],good=[],bad=[],labels=[];
  res.strokes.forEach(s=>{const isBad=!plain&&!s.ok,list=isBad?bad:good;[s.pts,s.pts.map(mir)].forEach((P,side)=>{for(let i=1;i<P.length;i++)if(Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2])<6)list.push([P[i-1],P[i]]);
      if(isBad&&P.length>4)labels.push({t:'Л'+(s.i+1),p:P[P.length>>1],c:''});});});
  tubes(good,plain?0xff2d00:0x00b341,plain?1.1:1.2);if(bad.length)tubes(bad,0xff1030,1.6);
  if(!plain){const dots=[];res.missed.forEach((p,k)=>{p.pts.forEach(q=>dots.push(q,mir(q)));const near=p.pts.reduce((b,q)=>Math.hypot(...q.map((x,j)=>x-p.at[j]))<Math.hypot(...b.map((x,j)=>x-p.at[j]))?q:b,p.pts[0]);labels.push({t:'П'+(k+1),p:near,c:'m'},{t:'П'+(k+1),p:mir(near),c:'m'});});
    const dm=new THREE.InstancedMesh(new THREE.SphereGeometry(2,6,4),new THREE.MeshBasicMaterial({color:0xffd400}),dots.length);dots.forEach((q,i)=>{M.makeTranslation(...q);dm.setMatrixAt(i,M);});dm.frustumCulled=false;scene.add(dm);}
  const G=owGrid(o.V,o.F),cam=new THREE.PerspectiveCamera(18,innerWidth/innerHeight,10,20000);
  window.shot=v=>{const az=v.az*Math.PI/180,el=v.el*Math.PI/180,at=new THREE.Vector3(...(v.at||[0,500,0])),dist=3700/(v.zoom||1);
    cam.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(at);cam.lookAt(at);cam.updateMatrixWorld();R.render(scene,cam);
    document.querySelectorAll('b').forEach(b=>b.remove());const placed=[];
    for(const l of labels){const p=new THREE.Vector3(...l.p),s=p.clone().project(cam),x=(s.x+1)/2*innerWidth,y=(1-s.y)/2*innerHeight;if(Math.abs(s.x)>.98||Math.abs(s.y)>.98)continue;
      // видно ли: рядом с точкой модель не заслоняет её от камеры
      const to=cam.position.clone().sub(p),d=to.length();to.divideScalar(d);let hidden=false;for(let t=5;t<500&&!hidden;t+=4){const q=p.clone().addScaledVector(to,t),h=owNear(G,[q.x,q.y,q.z],2.5);if(h)hidden=true;if(t===5&&h)hidden=false;if(t<12)hidden=false;}
      if(hidden||placed.some(([a,b])=>Math.abs(a-x)<30&&Math.abs(b-y)<15))continue;placed.push([x,y]);const e=document.createElement('b');e.className=l.c;e.textContent=l.t;e.style.left=x+'px';e.style.top=y+'px';document.body.appendChild(e);}
    return placed.length;};
}

(async()=>{const [resF,dir,viewsF,mode]=process.argv.slice(2);if(!dir){console.error('node shoot.js <res.json> <папка> [views.json|-] [plain]');process.exit(1);}
  const res=JSON.parse(fs.readFileSync(resF,'utf8')),views=viewsF&&viewsF!=='-'?JSON.parse(fs.readFileSync(viewsF,'utf8')):VIEWS;fs.mkdirSync(dir,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--ignore-gpu-blocklist']}),page=await br.newPage({viewport:{width:1100,height:1100}});
  page.on('pageerror',e=>console.error(e.message));
  await page.route('http://horse.local/**',r=>{const u=new URL(r.request().url()).pathname;if(u==='/')return r.fulfill({contentType:'text/html',body:HTML});
    r.fulfill({path:path.join(ROOT,decodeURIComponent(u))});});
  await page.goto('http://horse.local/');await page.evaluate(setup,[res,mode==='plain']);
  for(const v of views){const n=await page.evaluate(v=>window.shot(v),v);await page.screenshot({path:path.join(dir,v.n+'.png')});console.log(v.n,'номеров',n);}
  await br.close();})();

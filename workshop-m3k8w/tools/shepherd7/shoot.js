// #228: снимки «Овчарка 7 — оригинал» с черновиком линий поверх. Модель и текстура — те же файлы, что у мастерской (js/orig-shepherd5.js, img/orig-shepherd5.png).
// Зелёные — проведённые линии (.15, обе половины — мастерская отражает сама); оранжевые с номером Н… — «нечёткий шов» (излом на размытом / бледном шве, не проведён);
// жёлтые точки с номером Б… — «шов без излома» (чёткий шов, излома рядом нет). Списки — по половине x ≥ 0 (на ней и номера).
// node workshop-m3k8w/tools/shepherd7/shoot.js <lines-report.json> <папка> [tex|tone|both]   — tex: текстура как есть (белые швы и размытые полосы), tone: гипс со светом
const fs=require('fs'),path=require('path');
const {chromium}=require('@playwright/test');
const ROOT=path.join(__dirname,'../../..');
const VIEWS=[{n:'front',az:0,el:5},{n:'side-xplus',az:90,el:5},{n:'side-xminus',az:-90,el:5},{n:'back',az:180,el:10},{n:'quarter',az:40,el:12},{n:'quarter-back',az:135,el:15},
  {n:'muzzle',az:25,el:8,at:[0,780,1020],zoom:3},{n:'muzzle-side',az:80,el:5,at:[0,780,1000],zoom:3},{n:'top',az:60,el:60}];
const HTML=`<!doctype html><meta charset="utf-8"><style>body{margin:0;background:#d5d7dc;overflow:hidden}b{position:absolute;font:bold 13px sans-serif;color:#fff;background:#d05a00;border-radius:3px;padding:0 3px;transform:translate(-50%,-50%);white-space:nowrap}b.m{color:#000;background:#ffd400}i{position:absolute;left:8px;top:6px;font:15px sans-serif}</style>
<script src="/vendor/three/three.min.js"></script>`+['mesh','tlines','markup','ow-core','orig','orig-shepherd5'].map(f=>`<script src="/workshop-m3k8w/js/${f}.js"></script>`).join('');

async function setup([rep,mode]){
  const r=ORIG.shepherd5,D=origDecode(r),R=new THREE.WebGLRenderer({antialias:true,preserveDrawingBuffer:true});R.setSize(innerWidth,innerHeight);R.setClearColor(0xd5d7dc);document.body.appendChild(R.domElement);
  const scene=new THREE.Scene(),g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(D.V,3));g.setAttribute('uv',new THREE.BufferAttribute(D.T,2));g.setAttribute('normal',new THREE.BufferAttribute(origNormals(D.V,D.F),3));g.setIndex(new THREE.BufferAttribute(D.F,1));
  const tex=await new Promise(ok=>new THREE.TextureLoader().load('/workshop-m3k8w/'+r.tex,ok));tex.anisotropy=8;
  const mTex=new THREE.MeshBasicMaterial({map:tex,side:THREE.DoubleSide}),mTone=new THREE.MeshLambertMaterial({color:0xa29b90,side:THREE.DoubleSide}),mesh=new THREE.Mesh(g,mTex);scene.add(mesh);
  scene.add(new THREE.HemisphereLight(0xffffff,0x444444,.45));const key=new THREE.DirectionalLight(0xffffff,.8);scene.add(key);
  const cyl=new THREE.CylinderGeometry(1,1,1,6,1,true),up=new THREE.Vector3(0,1,0),M=new THREE.Matrix4(),Q=new THREE.Quaternion();
  function tubes(segs,color,rad){const m=new THREE.InstancedMesh(cyl,new THREE.MeshBasicMaterial({color}),segs.length);segs.forEach(([a,b],i)=>{const A=new THREE.Vector3(...a),d=new THREE.Vector3(...b).sub(A),l=d.length()||.001;
      Q.setFromUnitVectors(up,d.clone().normalize());M.compose(A.addScaledVector(d,.5),Q,new THREE.Vector3(rad,l,rad));m.setMatrixAt(i,M);});m.frustumCulled=false;scene.add(m);}
  const mir=p=>[-p[0],p[1],p[2]],segs=P=>{const o=[];for(let i=1;i<P.length;i++)o.push([P[i-1],P[i]]);return o;},green=[],orange=[],labels=[];
  rep.drawn.forEach(s=>{green.push(...segs(s.pts),...segs(s.pts.map(mir)));});
  rep.fuzzy.forEach(s=>{orange.push(...segs(s.pts));labels.push({t:'Н'+s.n,p:s.pts[s.pts.length>>1],c:''});});
  tubes(green,0x00b341,1.3);if(orange.length)tubes(orange,0xff7a00,1.8);
  const dots=[];rep.noCrease.forEach(p=>{p.pts.forEach(q=>dots.push(q));const near=p.pts.reduce((b,q)=>Math.hypot(...q.map((x,j)=>x-p.at[j]))<Math.hypot(...b.map((x,j)=>x-p.at[j]))?q:b,p.pts[0]);labels.push({t:'Б'+p.n,p:near,c:'m'});});
  if(dots.length){const dm=new THREE.InstancedMesh(new THREE.SphereGeometry(1.8,6,4),new THREE.MeshBasicMaterial({color:0xffd400}),dots.length);dots.forEach((q,i)=>{M.makeTranslation(...q);dm.setMatrixAt(i,M);});dm.frustumCulled=false;scene.add(dm);}
  const G=owGrid(D.V,D.F),cam=new THREE.PerspectiveCamera(18,innerWidth/innerHeight,10,20000),cap=document.createElement('i');document.body.appendChild(cap);
  window.shot=(v,md)=>{mesh.material=md==='tone'?mTone:mTex;const az=v.az*Math.PI/180,el=v.el*Math.PI/180,at=new THREE.Vector3(...(v.at||[0,520,590])),dist=4300/(v.zoom||1);
    cam.position.set(Math.sin(az)*Math.cos(el),Math.sin(el),Math.cos(az)*Math.cos(el)).multiplyScalar(dist).add(at);cam.lookAt(at);cam.updateMatrixWorld();key.position.copy(cam.position).add(new THREE.Vector3(0,800,0));R.render(scene,cam);
    cap.textContent=v.n+' · '+(md==='tone'?'тон гипса':'текстура')+' · зелёные — проведено (.15), оранжевые Н — нечёткий шов, жёлтые Б — шов без излома';
    document.querySelectorAll('b').forEach(b=>b.remove());const placed=[];
    for(const l of labels){const p=new THREE.Vector3(...l.p),s=p.clone().project(cam),x=(s.x+1)/2*innerWidth,y=(1-s.y)/2*innerHeight;if(Math.abs(s.x)>.98||Math.abs(s.y)>.98)continue;
      const to=cam.position.clone().sub(p),d=to.length();to.divideScalar(d);let hidden=false;for(let t=12;t<600&&!hidden;t+=4){const q=p.clone().addScaledVector(to,t);if(owNear(G,[q.x,q.y,q.z],2.5))hidden=true;}
      if(hidden||placed.some(([a,b])=>Math.abs(a-x)<28&&Math.abs(b-y)<14))continue;placed.push([x,y]);const e=document.createElement('b');e.className=l.c;e.textContent=l.t;e.style.left=x+'px';e.style.top=y+'px';document.body.appendChild(e);}
    return placed.length;};
}

(async()=>{const [repF,dir,mode='both']=process.argv.slice(2);if(!dir){console.error('node shoot.js <lines-report.json> <папка> [tex|tone|both]');process.exit(1);}
  const rep=JSON.parse(fs.readFileSync(repF,'utf8'));fs.mkdirSync(dir,{recursive:true});
  const br=await chromium.launch({args:['--use-gl=angle','--use-angle=d3d11','--ignore-gpu-blocklist','--enable-gpu']}),page=await br.newPage({viewport:{width:1200,height:1200}});
  page.on('pageerror',e=>console.error(e.message));
  await page.route('http://shepherd.local/**',r=>{const u=new URL(r.request().url()).pathname;if(u==='/')return r.fulfill({contentType:'text/html',body:HTML});r.fulfill({path:path.join(ROOT,decodeURIComponent(u))});});
  await page.goto('http://shepherd.local/');await page.evaluate(setup,[rep,mode]);
  for(const md of mode==='both'?['tex','tone']:[mode])for(const v of VIEWS){const n=await page.evaluate(([v,md])=>window.shot(v,md),[v,md]);await page.screenshot({path:path.join(dir,v.n+'-'+md+'.png')});console.log(v.n,md,'номеров',n);}
  await br.close();})();

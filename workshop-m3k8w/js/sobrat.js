/* ---------- «Боня — собрать» (#288, план docs/superpowers/plans/2026-12-24-boni-golovy-i-tela.md) ----------
   Голова и тело из малого числа граней лежат отдельно: models/bonya/golova-<N>.json и telo-<N>.json — V (мм Бони 4), P (грани), F (те же грани треугольниками, по порядку P),
   N (номера граней: при правках не съезжают), ring (12 точек стыка по кругу, у всех одинаковые). Как их делать и проверять — tools/bonya/.
   Фигура FIGURES.<id>.parts складывает любую голову с любым телом и открывается в режиме обводки (owork.js), поэтому «Линия», «Карандаш», «Зачеркнуть» и «Сохранить» — те же.
   parts: {dir, golova:[…], telo:[…], was — id прежней Бони для «Что было», box — её габарит, мм}. Кадр у всех пар один, по box: сменили голову или тело — фигура не сдвинулась, а прежняя Боня стоит ровно под новой.
   Разметка в браузере — своя у каждой пары (ключ по имени «Боня — собрать 100+140»); в сохранённом файле — ещё и sobrat: какая голова и какое тело стояли */
const SB={fig:'',golova:0,telo:0,want:null,P:[],N:[],n:[0,0],nr:[],tp:[],seg:null,thin:null,spots:[],pts:[],was:false,nums:false,old:null,oldPts:[],oldWait:false,o3:null,cv:null,shown:[]};
const sbOn=()=>!!(SB.fig&&typeof OW!=='undefined'&&OW.on&&OW.fig===SB.fig);
const sbFrame=S=>owFrame(new Float32Array(S.box.flat()));
// пара → одна сетка: точки стыка — головы, у тела их нет
function sbJoin(H,T){const V=H.V.slice(),at=new Map(T.ring.map((j,i)=>[j,H.ring[i]])),ix=T.V.map((p,j)=>at.has(j)?at.get(j):V.push(p)-1);
  return {V,P:H.P.concat(T.P.map(p=>p.map(j=>ix[j]))),F:H.F.concat(T.F.map(f=>f.map(j=>ix[j]))),N:H.N.map(n=>'г'+n).concat(T.N.map(n=>'т'+n)),n:[H.P.length,T.P.length]};}
// что открыть: каждая из from — [голова, тело] или null; берём первую, что есть в списке, иначе — первую в списке
function sbPick(S,...from){return ['golova','telo'].map((k,i)=>{const p=from.find(p=>p&&S[k].includes(p[i]));return p?p[i]:S[k][0];});}
// выбор из адреса «#f=<id>&g=200&t=140»
function sbHash(h,id){if(!new RegExp('[#&]f='+id+'(&|$)').test(h||''))return null;const g=/[#&]g=(\d+)/.exec(h),t=/[#&]t=(\d+)/.exec(h);return [g?+g[1]:0,t?+t[1]:0];}
// место номера на грани Q (точки по кругу, n — нормаль): середина самого широкого места → {p, r — сколько мм до ближнего края}
function sbSpot(Q,n){const o=Q[0],l=Math.hypot(...Q[1].map((x,k)=>x-o[k]))||1,u=Q[1].map((x,k)=>(x-o[k])/l),v=[n[1]*u[2]-n[2]*u[1],n[2]*u[0]-n[0]*u[2],n[0]*u[1]-n[1]*u[0]],m=Q.length,
    q=Q.map(p=>[0,1].map(k=>p.reduce((s,x,i)=>s+(x-o[i])*(k?v:u)[i],0)));
  const far=(x,y)=>{let d=Infinity,inn=false;for(let i=0,j=m-1;i<m;j=i++){const [ax,ay]=q[j],[bx,by]=q[i],ex=bx-ax,ey=by-ay;if((ay>y)!==(by>y)&&x<ex*(y-ay)/ey+ax)inn=!inn;
      const k=Math.max(0,Math.min(1,((x-ax)*ex+(y-ay)*ey)/(ex*ex+ey*ey||1)));d=Math.min(d,Math.hypot(ax+ex*k-x,ay+ey*k-y));}return inn?d:-d;};
  const lo=[0,1].map(k=>Math.min(...q.map(p=>p[k]))),hi=[0,1].map(k=>Math.max(...q.map(p=>p[k]))),c=[0,1].map(k=>q.reduce((s,p)=>s+p[k],0)/m);let b=[c[0],c[1],far(...c)],s=Math.max(hi[0]-lo[0],hi[1]-lo[1])/12;
  for(let i=1;i<12;i++)for(let j=1;j<12;j++){const x=lo[0]+(hi[0]-lo[0])*i/12,y=lo[1]+(hi[1]-lo[1])*j/12,d=far(x,y);if(d>b[2])b=[x,y,d];}
  for(let k=0;k<24&&s>.05;k++){let up=false;for(const [dx,dy] of [[s,0],[-s,0],[0,s],[0,-s]]){const d=far(b[0]+dx,b[1]+dy);if(d>b[2]){b=[b[0]+dx,b[1]+dy,d];up=true;}}if(!up)s/=2;}
  return {p:o.map((x,k)=>x+u[k]*b[0]+v[k]*b[1]),r:b[2]};}
// V — точки в кадре фигуры, P — грани → нормали, границы граней (thin — по разу; seg — от каждой грани со своей нормалью, для толстых линий), место номера, грань каждого треугольника
function sbGeo(V,P){const nr=[],thin=[],pos=[],nrm=[],spots=[],tp=[],seen=new Set();
  P.forEach((p,f)=>{const Q=p.map(i=>[V[i*3],V[i*3+1],V[i*3+2]]),a=[0,0,0];Q.forEach((q,i)=>{const w=Q[(i+1)%Q.length];for(let k=0;k<3;k++){const y=(k+1)%3,z=(k+2)%3;a[k]+=(q[y]-w[y])*(q[z]+w[z]);}});
    const l=Math.hypot(...a)||1,n=a.map(x=>x/l);nr.push(n);spots.push({f,n,...sbSpot(Q,n)});for(let i=2;i<p.length;i++)tp.push(f);
    p.forEach((v,i)=>{const j=(i+1)%p.length,w=p[j],e=Math.min(v,w)+'_'+Math.max(v,w);pos.push(...Q[i],...Q[j]);nrm.push(...n,...n);if(!seen.has(e)){seen.add(e);thin.push(...Q[i],...Q[j]);}});});
  const seg=new Float32Array(pos);seg.nrm=new Float32Array(nrm);return {nr,spots,tp,seg,thin:new Float32Array(thin)};}

/* ---------- открыть пару ---------- */
const SB_FILE={};
const sbPart=(S,k,n)=>{const u=S.dir+k+'-'+n+'.json';if(!SB_FILE[u]){SB_FILE[u]=fetch(u,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.json();});SB_FILE[u].catch(()=>{delete SB_FILE[u];});}return SB_FILE[u];};
// из списка «Фигура», адреса или версии: SB.want — пара из сохранённого файла, она главнее всего
function sbLoad(id,after){const S=FIGURES[id].parts,w=SB.want;SB.want=null;const [g,t]=sbPick(S,w,sbHash(location.hash,id),(store('bonya-para')||'').split('+').map(Number));
  sbOpen(id,g,t,()=>{if(after)after();if(w&&(w[0]!==g||w[1]!==t))msg(`Пары ${w[0]} + ${w[1]} в списках нет — открыта ${g} + ${t}`);});}
function sbOpen(id,g,t,after){FIG_WANT=id;const F=FIGURES[id],S=F.parts,seq=++OW_SEQ,alive=()=>FIG_WANT===id&&seq===OW_SEQ;loading(true,'Собираю Боню…');
  Promise.all([sbPart(S,'golova',g),sbPart(S,'telo',t)]).then(([H,T])=>later(()=>{if(!alive())return;
      const same=sbOn()&&SB.fig===id,edit=same?ST.edit:true,X=sbJoin(H,T),V=owApply(new Float32Array(X.V.flat()),sbFrame(S));Object.assign(SB,{fig:id,golova:g,telo:t,P:X.P,N:X.N,n:X.n,...sbGeo(V,X.P)});
      SB.pts=[];for(let i=0;i<V.length;i+=3)SB.pts.push([V[i],V[i+1],V[i+2]]);
      owOpen({id:`${F.name} ${g}+${t}`,name:F.name,V,T:null,F:new Uint32Array(X.F.flat()),fig:id,seg:SB.thin,keep:same},'file');   // keep — та же фигура, другая пара: ракурс не трогаем
      OW.calkaOn=false;ST.edit=edit;$('cEdit').checked=edit;$('origNote').textContent='Прежняя Боня — галочка «Что было». Поправить: «Линия», «Карандаш», «Зачеркнуть» или номер грани';
      store('shepherd-fig',id);store('bonya-para',g+'+'+t);history.replaceState(null,'',`#f=${id}&g=${g}&t=${t}`);renderAll();msg(`Голова ${g}, тело ${t}`);if(after)after();},'Собираю Боню…'),
    ()=>{if(!alive())return;loading(false);const m='Голова или тело не загрузились — обновите страницу';if(OW.on||CUR){figShow(figNow());sbUI();msg(m);}else{figShow(S.was);loadFigure(S.was,()=>msg(m));}});}
// сохранённый файл из «Открыть модель»: та же пара и рисунок на ней (был другой — Ctrl+Z). → false: не наш файл
function sbFile(j){const s=j.sobrat,F=s&&FIGURES[s.fig];if(!F||!F.parts)return false;SB.want=[s.golova,s.telo];loadFigure(s.fig,()=>owMkPut(mkLoad(JSON.stringify(j.mk||[]))));return true;}
const sbSave=()=>sbOn()?{sobrat:{fig:SB.fig,golova:SB.golova,telo:SB.telo}}:{};

/* ---------- панель: списки, счёт граней, галочки ---------- */
function sbUI(){if(!SB.fig)return;const S=FIGURES[SB.fig].parts;[['sbGolova','golova'],['sbTelo','telo']].forEach(([id,k])=>{const e=$(id),h=S[k].map(n=>`<option value="${n}">${n} ${plural(n,'грань','грани','граней')}</option>`).join('');if(e.dataset.h!==h){e.dataset.h=h;e.innerHTML=h;}e.value=SB[k];});
  const n=SB.n[0]+SB.n[1];$('sbSum').textContent=`${SB.n[0]} + ${SB.n[1]} = ${n} ${plural(n,'грань','грани','граней')}`;}
// один раз, из ui.js (там $ и store); галочки помнятся в браузере
function sbInit(){const pick=()=>sbOpen(SB.fig,+$('sbGolova').value,+$('sbTelo').value),chk=(id,k,key)=>{const c=$(id);c.checked=SB[k]=store(key)==='1';c.addEventListener('change',()=>{SB[k]=c.checked;store(key,c.checked?'1':'0');if(OW.on)owRender();});};
  $('sbGolova').addEventListener('change',pick);$('sbTelo').addEventListener('change',pick);chk('cWas','was','bonya-was');chk('cFNums','nums','bonya-nums');}

/* ---------- «Что было»: прежняя Боня гипсом с тонкими линиями, новая поверх — стеклом с толстыми ----------
   Прежние грани местами торчат над новыми на несколько мм. Чтобы они не закрывали новые линии, новое рисуется вторым проходом: перед ним глубина стирается (depth.onBeforeRender),
   потом новая сетка пишет только глубину, поверх — стекло и линии. Штрихи разметки (renderOrder 3) идут следом и тоже видны всегда */
const SB_LINE=0x17120d,SB_GLASS=0x9cc4e8,SB_OLD_LINE=0x6f655b;
function sbOld(){if(SB.old)return SB.old;if(SB.oldWait)return null;SB.oldWait=true;const S=FIGURES[SB.fig].parts;msg('Загружаю прежнюю Боню…');
  fetch(FIGURES[S.was].file.url,{cache:'no-cache'}).then(r=>{if(!r.ok)throw new Error(r.status);return r.arrayBuffer();}).then(b=>{const m=parseGLB(b),n=m.V.length,V=new Float32Array(n*3),I=new Uint32Array(m.F.flat());m.V.forEach((p,i)=>V.set(p,i*3));
      const W=owApply(V,sbFrame(S)),I2=owOrient(V,I).F,seen=new Set();SB.oldPts=[];for(let i=0;i<W.length;i+=3){const p=[W[i],W[i+1],W[i+2]],k=p.map(x=>x.toFixed(1)).join();if(!seen.has(k)){seen.add(k);SB.oldPts.push(p);}}
      let g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(W,3));g.setIndex(new THREE.BufferAttribute(I2,1));g=g.toNonIndexed();g.computeVertexNormals();
      const mesh=new THREE.Mesh(g,new THREE.MeshLambertMaterial({color:owTone(OW.tone).color,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1})),lines=new THREE.LineSegments(new THREE.EdgesGeometry(g,1),new THREE.LineBasicMaterial({color:SB_OLD_LINE}));
      SB.old=new THREE.Group();SB.old.add(mesh,lines);SB.old.visible=false;scene.add(SB.old);SB.oldWait=false;if(sbOn()&&SB.was){msg('');owRender();}},
    ()=>{SB.oldWait=false;SB.was=false;$('cWas').checked=false;msg('Прежняя Боня не загрузилась — включите галочку ещё раз');owRender();});return null;}
function sbGlass(o){if(SB.o3&&SB.o3.o===o)return SB.o3;sbDrop();const g=new THREE.Group(),dm=new THREE.MeshBasicMaterial({colorWrite:false,transparent:true,side:THREE.DoubleSide,polygonOffset:true,polygonOffsetFactor:1,polygonOffsetUnits:1}),depth=new THREE.Mesh(o.geo,dm);
  depth.renderOrder=1;depth.onBeforeRender=r=>{r.state.buffers.depth.setMask(true);r.clearDepth();};const bold=rbMesh(SB.seg,rbTlMat(SB_LINE,2.6));bold.renderOrder=2.5;
  const glass=new THREE.MeshLambertMaterial({color:SB_GLASS,transparent:true,opacity:.26,depthWrite:false,side:THREE.FrontSide});g.add(depth,bold);root.add(g);return SB.o3={o,g,depth,bold,glass};}
function sbDrop(){const x=SB.o3;if(!x)return;SB.o3=null;root.remove(x.g);x.bold.geometry.dispose();x.depth.material.dispose();x.glass.dispose();}
// из owRender, когда материал сетки уже выбран
function sbRender(){const on=sbOn(),o=OW.o3;['sbBox','wasRow','numRow'].forEach(k=>{$(k).hidden=!on;});if(!on){sbHide();return;}sbUI();if(!o)return;
  const was=SB.was?sbOld():null;if(was||SB.o3){const x=sbGlass(o);x.g.visible=!!was;x.bold.visible=$('cFacet').checked;if(was){o.mesh.material=x.glass;o.edges.visible=false;was.children[0].material.color.copy(o.plaster.color);}}
  o.mesh.renderOrder=was?2:0;if(SB.old)SB.old.visible=!!was;}
// ушли на другую фигуру: прежняя Боня и номера — прочь, адрес пары — тоже, иначе после обновления страницы она откроется снова
function sbHide(){if(SB.old)SB.old.visible=false;if(SB.cv)SB.cv.style.display='none';SB.shown=[];['sbBox','wasRow','numRow'].forEach(k=>{$(k).hidden=true;});if(!SB.fig)return;if(sbHash(location.hash,SB.fig))history.replaceState(null,'',location.pathname+location.search);SB.fig='';}
// «Магнит» (mkTargets в ui.js): углы и линии новой Бони, при «Что было» — и углы прежней
const sbTargets=()=>[{pts:SB.pts,segs:[SB.thin]}].concat(SB.was&&SB.old?[{pts:SB.oldPts,segs:[]}]:[]);
const sbKey=()=>sbOn()?SB.golova+'+'+SB.telo+(SB.was&&SB.old?'+':''):'';

/* ---------- «Номера граней»: г37 — голова, т12 — тело ----------
   Рисуются на своём холсте над сценой перед каждым кадром (из lblVis): грань смотрит на нас, не закрыта и на экране не мельче SB_MIN px от середины до края — мелкие появятся, когда приблизить */
const SB_MIN=6.5;
function sbNums(){const on=sbOn()&&SB.nums,r=renderer&&renderer.domElement;let cv=SB.cv;if(!on){if(cv)cv.style.display='none';SB.shown=[];return;}
  if(!cv){cv=SB.cv=document.createElement('canvas');cv.id='sbNums';cv.setAttribute('aria-hidden','true');cv.style.cssText='position:absolute;inset:0;pointer-events:none;z-index:2';stage.appendChild(cv);}
  const W=r.clientWidth,H=r.clientHeight,k=renderer.getPixelRatio(),c=curCam(),x=cv.getContext('2d');cv.style.display='block';if(cv.width!==Math.round(W*k)||cv.height!==Math.round(H*k)){cv.width=Math.round(W*k);cv.height=Math.round(H*k);}
  x.setTransform(k,0,0,k,0,0);x.clearRect(0,0,W,H);x.font='600 11px "JetBrains Mono",monospace';x.textAlign='center';x.textBaseline='middle';x.lineJoin='round';x.lineWidth=3;x.strokeStyle='rgba(255,255,255,.92)';x.fillStyle='#1b1510';SB.shown=[];
  c.updateMatrixWorld();const ort=c.isOrthographicCamera,E=c.position,look=c.getWorldDirection(new THREE.Vector3()),v=new THREE.Vector3(),tan=Math.tan((c.fov||35)*Math.PI/360);
  for(const s of SB.spots){const p=s.p;let d=ort?[-look.x,-look.y,-look.z]:[E.x-p[0],E.y-p[1],E.z-p[2]];const l=Math.hypot(...d)||1;d=d.map(q=>q/l);const cos=d[0]*s.n[0]+d[1]*s.n[1]+d[2]*s.n[2];if(cos<.15)continue;
    const mm=ort?(c.top-c.bottom)/c.zoom/H:2*l*tan/H;if(s.r*Math.sqrt(cos)/mm<SB_MIN)continue;v.set(...p).project(c);if(Math.abs(v.x)>1||Math.abs(v.y)>1||v.z>1)continue;
    const far=ort?3000:l,h=owRay(OW.G,p.map((q,i)=>q+d[i]*far),d.map(q=>-q));if(h&&SB.tp[h.tri]!==s.f&&h.t<far-2)continue;
    const t=SB.N[s.f],X=(v.x+1)/2*W,Y=(1-v.y)/2*H;x.strokeText(t,X,Y);x.fillText(t,X,Y);SB.shown.push(t);}}

/* ---------- «С распоркой» ползунком (#304): что где стоит при положении v от 0 до 9 ----------
   Десять отметок — десять рисунков JOINTS (joint.js). Швы — из JWELDS.R и электрод — из jRod, те же, что на рисунках; заказ сюда не входит.
   Изделие собирают лёжа: lay = 1 — первая пластина на столе, стена сбоку; потом его ставят, lay = 0, и оно встаёт в уши */
const STRUT_SECS=[2,5,5,2.5,4.5,5.5,4,4,2.5];
// когда что варят: положения ползунка [с, по]
const STRUT_RUNS={front1:[1.12,1.95],rear1:[2.18,2.95],earsL:[5.14,5.5],earsR:[5.62,5.96],front2:[6.12,6.95],rear2:[7.22,7.95]};
// швы по очереди, последний — тот, что на рисунке. У задних швов второй пластины электрод между швами вынимают целиком (lift): по дороге ухо
function strutRuns(){const W=JWELDS.R,seam=([q,front,a,b])=>({key:[q,front,a,b],from:jTip(q,front,a),to:jTip(q,front,b),dir:jRod(q,front),len:b-a,...(q>0&&!front?{lift:70}:{})}),pick=(q,front,last)=>{const L=W.seams.filter(s=>s[0]===q&&s[1]===front),i=L.findIndex(s=>s[2]===last);return [...L.slice(0,i),...L.slice(i+1),L[i]].map(seam);};
  const ear=(q,y)=>({key:[q,y],from:jEarTip(q,y-EARW/2),to:jEarTip(q,y+EARW/2),dir:jEarRod(q),len:EARW}),[lo,mid,hi]=TENON.y;
  return {front1:pick(-1,true,370),rear1:pick(-1,false,350),earsL:[hi,mid,lo].map(y=>ear(-1,y)),earsR:[lo,hi,mid].map(y=>ear(1,y)),front2:pick(1,true,370),rear2:pick(1,false,380)};}
/* lay — лежит; table — стол; sx — распорка над первой пластиной, мм; right — вторая пластина видна, kx — на сколько поднята; ears — уши; k — изделие не дошло до ушей (доли 75 мм);
   knife и bolt — нож и болт на месте; welds — наборы, как у рисунков, последний шов не до конца; rod {tip, dir, on} — электрод или null */
function strutPlay(v){const R=strutRuns(),welds={seams:[],ears:[]};let rod=null;
  Object.entries(STRUT_RUNS).forEach(([id,[a,b]])=>{const r=seamRun(R[id],span(v,a,b)),on=shown(v,a,id==='earsL'?b:Math.ceil(b),.05);if(on>0)rod={tip:r.tip,dir:r.dir,on};
    R[id].forEach(({key},i)=>{const l=r.len[i];if(l<=0)return;if(id.startsWith('ears'))welds.ears.push([...key,l]);else welds.seams.push([key[0],key[1],key[2],key[2]+l]);});});
  return {insert:true,lay:1-glide(v,4.1,4.45),table:1-span(v,4.02,4.1),sx:70*(1-glide(v,.1,.9)),right:span(v,3.2,3.4),kx:3*(1-glide(v,3.25,3.92)),ears:span(v,4.46,4.6),k:glide(v,4.1,4.45)-glide(v,4.62,4.95),
    knife:glide(v,8.3,8.68),bolt:glide(v,8.66,8.93),welds,rod};}
// камера — ракурсы рисунков (JCAM). Лёжа изделие повёрнуто вокруг Z, ракурс вместе с ним; вдоль шва камера едет за электродом
function strutCam(v){const flat=([x,y,z])=>[-y,x,z],view=(id,lying,dy=0,m=1)=>{const P=JCAM[id].map(([x,y,z])=>[x*m,y+dy,z]).map(p=>lying?flat(p):p);return camFrom(...P);};
  const follow=(id,run,lying,y,m)=>{const [a,b]=STRUT_RUNS[run],R=strutRuns()[run];return w=>view(id,lying,seamRun(R,span(w,a,b)).tip[1]-y,m);};
  const F1=follow('benchF','front1',true,398),B1=follow('benchB','rear1',true,380),EL=follow('earF','earsL',false,255,-1),ER=follow('earF','earsR',false,255),F2=follow('seam','front2',false,398),B2=follow('seamB','rear2',false,410);
  const bench=view('bench',true),bench2=view('bench2',true),ears=view('ears'),done=view('done');
  // поворот — в ближнюю сторону: углы разных ракурсов разложены по порядку заранее
  const near=K=>{let was=null;return K.map(([a,c])=>{const f=typeof c==='function'?c:()=>c,y=f(a).yaw,add=was===null?0:360*Math.round((was-y)/360);was=y+add;return [a,w=>{const q=f(w);return {...q,yaw:q.yaw+add};}];});};
  return camAt(near([[0,bench],[1,bench],[1.12,F1],[1.95,F1],[2.02,F1],[2.17,B1],[2.95,B1],[3.02,B1],[3.22,bench2],[4.04,bench2],[4.5,ears],[5,ears],[5.13,EL],[5.5,EL],[5.61,ER],[5.96,ER],[6,ER],[6.11,F2],[6.95,F2],[7.02,F2],[7.2,B2],[7.95,B2],[8.05,B2],[8.32,done],[9,done]]),v);}

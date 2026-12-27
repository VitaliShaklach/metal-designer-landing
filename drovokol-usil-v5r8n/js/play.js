/* ---------- ползунок по шагам (#304): общее для «Ножа с боковинами» (bar-play.js) и «С распоркой» (strut-play.js) ----------
   Положение v: 0 — первый рисунок, целое i — рисунок i + 1, между ними — то, что делают на следующем шаге.
   Что где стоит — чистые функции от v: назад ползунок ведёт через те же положения. Без three.js, проверяет smoke */
const clamp01=v=>Math.min(1,Math.max(0,v)),span=(v,a,b)=>clamp01((v-a)/(b-a)),mix=(a,b,k)=>a+(b-a)*k,mixP=(a,b,k)=>a.map((q,i)=>mix(q,b[i],k));
const soft=k=>k*k*(3-2*k),glide=(v,a,b)=>soft(span(v,a,b));   // то же, что span, но с плавным началом и концом: так едут детали, а швы растут ровно
// инструмент работает от a до b: появляется за d до начала, уходит через d после конца
const shown=(v,a,b,d)=>Math.min(glide(v,a-d,a),1-glide(v,b,b+d));
// какой шаг показывать при v, если отметок n
const stepAt=(v,n)=>Math.min(n-1,Math.max(0,Math.ceil(v-1e-6)));
/* сварка швов L по очереди, p — сколько пройдено, 0…1. Шов: {from, to — где кончик электрода, dir — куда держатель, len — длина, мм, w — сколько на него времени (нет — len), lift — насколько поднять электрод на пути к следующему}.
   Выходит {len: [сварено, мм], tip, dir}; между швами электрод приподнят */
function seamRun(L,p){const gap=(a,b)=>Math.hypot(...a.to.map((q,i)=>q-b.from[i])),T=L.map(s=>s.w??s.len),H=L.map((s,i)=>i+1<L.length?12+.15*gap(s,L[i+1]):0),len=L.map(()=>0);
  let r=clamp01(p)*[...T,...H].reduce((a,b)=>a+b,0);
  for(let i=0;;i++){const s=L[i],n=L[i+1];
    if(r<T[i]||!n){const k=p>=1?1:Math.min(1,r/T[i]);len[i]=s.len*k;return {len,tip:mixP(s.from,s.to,k),dir:s.dir};}
    len[i]=s.len;r-=T[i];
    if(r<H[i]){const k=soft(r/H[i]),dir=mixP(s.dir,n.dir,k),up=(s.lift??12+.1*gap(s,n))*Math.sin(Math.PI*k);return {len,tip:mixP(s.to,n.from,k).map((q,j)=>q+dir[j]*up),dir};}
    r-=H[i];}}
/* камера: {yaw — вокруг вертикали от «спереди», el — насколько сверху, градусы; dist, мм; at — куда смотрим, мир}.
   K — [[v, ракурс]…], ракурс может сам зависеть от v (следит за электродом); между соседними — плавно */
function camAt(K,v){const val=c=>typeof c==='function'?c(v):c,i=K.findIndex(q=>q[0]>=v);if(i<1)return val(K[i<0?K.length-1:0][1]);
  const [a,A]=K[i-1],[b,B]=K[i],k=glide(v,a,b),p=val(A),q=val(B);return {yaw:mix(p.yaw,q.yaw,k),el:mix(p.el,q.el,k),dist:mix(p.dist,q.dist,k),at:mixP(p.at,q.at,k)};}
const camPos=c=>{const y=deg(c.yaw),e=deg(c.el);return [c.at[0]+c.dist*Math.sin(y)*Math.cos(e),c.at[1]+c.dist*Math.sin(e),c.at[2]+c.dist*Math.cos(y)*Math.cos(e)];};
// ракурс из точки камеры и точки взгляда
function camFrom(pos,at){const d=pos.map((q,i)=>q-at[i]),dist=Math.hypot(...d);return {yaw:Math.atan2(d[0],d[2])*180/Math.PI,el:Math.asin(d[1]/dist)*180/Math.PI,dist,at};}

/* ---------- ползунок, отметки, «←», «→», «▶» (только в браузере) ----------
   move(v) — показать положение v. secs — сколько секунд проигрывать каждый отрезок между отметками */
function stepPlayer(el,move){const line=el('jLine'),run=el('jRun'),ticks=el('jTicks');
  let v=0,secs=[],titles=[],raf=0,timer=0,dead=false;   // dead — 3D нет, управлять нечем
  const end=()=>secs.length,on=()=>!!(raf||timer);
  const label=()=>{run.textContent=on()?'❚❚':'▶\uFE0E';run.setAttribute('aria-label',on()?'Пауза':'Проиграть');};
  const stop=()=>{cancelAnimationFrame(raf);clearTimeout(timer);raf=timer=0;label();};
  const show=q=>{v=Math.min(end(),Math.max(0,q));const i=stepAt(v,titles.length),s=`${i+1}. ${titles[i]}`;line.value=v;line.setAttribute('aria-valuetext',s);el('jStep').textContent=s;
    el('jPics').querySelectorAll('button').forEach((b,k)=>k===i?b.setAttribute('aria-current','step'):b.removeAttribute('aria-current'));
    ticks.querySelectorAll('button').forEach((b,k)=>b.classList.toggle('on',k===i));move(v);};
  const go=q=>{stop();show(q);};
  const back=()=>go(Math.ceil(v-1e-6)-1),next=()=>go(Math.floor(v+1e-6)+1);
  function play(){if(on()){stop();return;}if(v>=end()-1e-6)show(0);
    // в системе выключена анимация — по отметкам, без движения
    if(matchMedia('(prefers-reduced-motion: reduce)').matches){const hop=()=>{show(Math.floor(v+1e-6)+1);if(v<end())timer=setTimeout(hop,2000);else stop();};timer=setTimeout(hop,600);label();return;}
    let was=0;const tick=t=>{const i=Math.min(end()-1,Math.floor(v+1e-6)),dt=was?Math.min(.1,(t-was)/1000):0;was=t;show(v+dt/secs[i]);if(v<end())raf=requestAnimationFrame(tick);else stop();};raf=requestAnimationFrame(tick);label();}
  line.oninput=()=>go(+line.value);
  // стрелками — по десятой шага, Page Up и Page Down — по шагу
  line.onkeydown=e=>{const d={ArrowRight:.1,ArrowUp:.1,ArrowLeft:-.1,ArrowDown:-.1}[e.key];if(d)go(Math.round((v+d)*100)/100);else if(e.key==='PageUp')next();else if(e.key==='PageDown')back();else return;e.preventDefault();};
  el('jBack').onclick=back;el('jFwd').onclick=next;run.onclick=play;ticks.onclick=e=>{const b=e.target.closest('button');if(b)go(+b.dataset.v);};
  // открыть вариант: длительности отрезков, подписи отметок, с какого места
  return {stop,get v(){return v;},open(s,t,from){stop();secs=s;titles=t;line.max=end();ticks.style.setProperty('--n',end());
    ticks.innerHTML=t.map((q,i)=>`<button type="button" tabindex="-1" data-v="${i}" style="--i:${i}" aria-label="Шаг ${i+1}"${dead?' disabled':''}>${i+1}</button>`).join('');show(from);},
    off(){stop();dead=true;[line,run,el('jBack'),el('jFwd'),...ticks.querySelectorAll('button')].forEach(b=>{b.disabled=true;});}};}

/* ---------- ухо к стене с размерами ----------
   earSVG — большая картинка «Заказа» и подсказка «Ход ножа», earCutSVG — голое ухо в блоке «Уши к стене».
   Пластины стоят в пазах, между ними нож и прокладки: сразу видно, что внутри, что снаружи и влезает ли нож. Прокладка = половина хода.
   Все числа — из геометрии (earPart, gapOf). Размера между серединами пазов здесь нет: его путали с внутренним, он — в «Чертежах».
   На svg.ear: data-in, data-out, data-len; data-key — то, при чём картинка та же и пластины едут плавно (меняется только ход) */
const EAR_VIEW={x:8,y0:-20,y1:71};   // поля слева и справа, низ и верх картинки, мм
// контур уха с отверстиями
const earMetal=(e,X,Y)=>`<polygon points="${svgPts(e.pts,X,Y)}" class="metal"/>`+e.holes.map(q=>`<circle cx="${f1(X(q[0]))}" cy="${f1(Y(q[1]))}" r="${f1(q[2]/2)}" class="hole"/>`).join('');
function earSVG(o,hl=false){const e=earPart(o.t,o.k,o.play),L=e.len,c=L/2,t=o.t,k=o.k,g=gapOf(k,o.play),out=g+2*t,pad=o.play/2,r=EAR.W/2,ph=TENON.h/2,V=EAR_VIEW,X=x=>x+V.x,Y=y=>V.y1-y,fs=4.6,big=6.6;
  const rect=(x0,y0,x1,y1,cls,st='')=>`<polygon points="${svgPts(rectPts(x0,y0,x1,y1),X,Y)}" class="${cls}"${st&&` style="${st}"`}/>`;
  const lead=(a,b,s,cls,anchor)=>`<g class="dm ${cls}"><line x1="${f1(X(a[0]))}" y1="${f1(Y(a[1]))}" x2="${f1(X(b[0]))}" y2="${f1(Y(b[1]))}"/><text x="${f1(X(b[0])+(anchor==='end'?-1:1))}" y="${f1(Y(b[1])+1.6)}" font-size="${fs}" text-anchor="${anchor}">${s}</text></g>`;
  // подписи пластин и прокладок — по бокам от размеров: не ближе, чем кончаются «ВНУТРИ …» и «НОЖ …»
  const px=Math.max(out/2+4,21),wx=Math.max(k/2+8,19),two=f=>f(-1,'end')+f(1,'start');
  return `<svg class="ear${hl?' hl':''}" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${L+2*V.x} ${V.y1-V.y0}" role="img" aria-label="Ухо к стене ${L} × ${EAR.W}: внутри ${mmText(g)}, снаружи ${mmText(out)}, нож ${k}" data-in="${g}" data-out="${out}" data-len="${L}" data-key="${t}/${k}/${L}">`
    +earMetal(e,X,Y)
    +rect(c-k/2,4,c+k/2,EAR.W-4,'knife')
    // пластина нарисована при ходе 0, на свой ход отъезжает сдвигом
    +[-1,1].map(s=>{const a=c+s*k/2,b=c+s*(k/2+t);return rect(Math.min(a,b),r-ph,Math.max(a,b),r+ph,'plate slot',`transform:translateX(${f2(s*pad)}px)`);}).join('')
    +`<g class="dyn">`+[-1,1].map(s=>{const a=c+s*k/2,b=a+s*pad;return rect(Math.min(a,b),r-6,Math.max(a,b),r+6,'gasket');}).join('')
    +two((s,a)=>lead([c+s*(g/2+t/2),r+8],[c+s*px,46],`пластина ${t}`,'cplate',a))+two((s,a)=>lead([c+s*(k/2+pad/2),r-3],[c+s*wx,-10],`прокладка ${mmText(pad)}`,'cgasket',a))
    +dimMark(X,Y,[c-out/2,r+ph],[c+out/2,r+ph],28,`СНАРУЖИ ${mmText(out)}`,'cout',big)+dimMark(X,Y,[c-g/2,r+ph],[c+g/2,r+ph],13,`ВНУТРИ ${mmText(g)}`,'cin',big)
    +dimMark(X,Y,[c-k/2,4],[c+k/2,4],-13,`НОЖ ${k}`,'cknife',big)+`</g></svg>`;}
/* ухо, как его вырежет лазер (#305): пазы пустые. Размеры — по пластинам, что в них встанут, поэтому паз выходит за них на 0,2 с каждой стороны:
   это объясняет earSlotNote. «Снаружи» — сверху, «внутри» — снизу, паз — сбоку: выноски не идут сквозь чужие подписи */
const CUT_VIEW={x:8,y0:-17,y1:56};
function earCutSVG(o){const e=earPart(o.t,o.k,o.play),c=e.len/2,g=gapOf(o.k,o.play),out=g+2*o.t,ph=TENON.h/2,r=EAR.W/2,V=CUT_VIEW,X=x=>x+V.x,Y=y=>V.y1-y,[x0,y0,x1,y1]=bounds(e.cuts[1]),s=`паз ${n1(x1-x0)} × ${n1(y1-y0)}`;
  return `<svg class="earcut" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${e.len+2*V.x} ${V.y1-V.y0}" role="img" aria-label="Ухо к стене под лазер, ${e.len} × ${EAR.W}: внутри ${mmText(g)}, снаружи ${mmText(out)}, ${s}">`
    +earMetal(e,X,Y)+cutsSVG(e.cuts,X,Y)+dimMark(X,Y,[c-out/2,r+ph],[c+out/2,r+ph],13,`СНАРУЖИ ${mmText(out)}`,'cout',6.6)+dimMark(X,Y,[c-g/2,r-ph],[c+g/2,r-ph],-13,`ВНУТРИ ${mmText(g)}`,'cin',6.6)
    +`<g class="dm cplate"><line x1="${f1(X((x0+x1)/2))}" y1="${f1(Y(y0+5))}" x2="${f1(X(c+23))}" y2="${f1(Y(-8))}"/><text x="${f1(X(c+24))}" y="${f1(Y(-11))}" font-size="5.4" text-anchor="start">${s}</text></g></svg>`;}
// почему между краями пазов не ровно «внутри»
const earSlotNote=o=>`Паз шире пластины на ${mmText(TENON.clear)} мм, чтобы шип вошёл. Поэтому между краями пазов ${n1(gapOf(o.k,o.play)-TENON.clear)}, а не ${mmText(gapOf(o.k,o.play))}. Это не ошибка.`;
// обновить картинку в box; поменялся только ход — на месте: пластины едут плавно, размеры и прокладки сразу новые. hl — подсветка пластин
function earPaint(box,o,hl){const s=box.querySelector('svg.ear'),d=document.createElement('div');d.innerHTML=earSVG(o,hl);const q=d.firstChild;
  if(!s||s.dataset.key!==q.dataset.key){box.replaceChildren(q);return;}
  Object.assign(s.dataset,q.dataset);s.setAttribute('aria-label',q.getAttribute('aria-label'));s.classList.toggle('hl',!!hl);
  const to=q.querySelectorAll('.slot');s.querySelectorAll('.slot').forEach((p,i)=>{p.style.transform=to[i].style.transform;});s.querySelector('.dyn').innerHTML=q.querySelector('.dyn').innerHTML;}

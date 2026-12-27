/* ---------- «Заточка»: нож в разрезе — какой угол выходит при какой кромке ----------
   Угол считает та же edgeAngle, что и линия заточки на ноже (geom.js). Все разрезы в одном масштабе. Вкладка только показывает */
const SHARP=[[5,7,'подходит'],[10,7,'тупо, мнёт дерево'],[10,14,'крепкая, как у колуна'],[10,16,'выбрано',true],[10,19,'острее, но слабее']];   // [нож, кромка, что выйдет, выделить]
// нож k в разрезе, лезвие вниз; b — ширина кромки (от острия до линии заточки)
function sharpSVG(k,b){const X=x=>x+20,Y=y=>44-y,a=Math.round(edgeAngle(k,b));
  return `<svg class="sharp" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 40 52" role="img" aria-label="Нож ${k} мм, кромка ${mmText(b)} мм, угол ${a}°">`
    +`<polygon points="${svgPts([[0,0],[k/2,b],[k/2,40],[-k/2,40],[-k/2,b]],X,Y)}" class="knife"/><line x1="${f1(X(-k/2))}" y1="${f1(Y(b))}" x2="${f1(X(k/2))}" y2="${f1(Y(b))}" class="edgel"/>`
    +dimMark(X,Y,[k/2,0],[k/2,b],-5,mmText(b),'cout',3.6,{turn:false})+`<g class="dm cin"><text x="${X(-11)}" y="${Y(4)}" font-size="5.4" text-anchor="middle">${a}°</text></g></svg>`;}
function sharpHtml(o){const card=(k,b,name,note,cls='')=>`<figure class="sharpc${cls}" data-angle="${Math.round(edgeAngle(k,b))}"><figcaption><b>${name}</b></figcaption>${sharpSVG(k,b)}<p>${note}</p></figure>`,size=(k,b)=>`${k} мм, кромка ${mmText(b)}`,b=edgeOf(o);
  return card(o.k,b,'Ваш нож',size(o.k,b),' own')+SHARP.map(([k,q,note,pick])=>card(k,q,size(k,q),note,pick?' pick':'')).join('');}

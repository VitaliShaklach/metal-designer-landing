/* ---------- «Нож с боковинами» в 3D (#304): детали по заказу o, расставляет их barPlay (bar-play.js) ----------
   Сечения — barSizes, нож — handlePart, как у рисунков bar3d.js и DXF; цвета тоже оттуда (B3_RGB).
   Детали собраны один раз. Швы, снятый угол и заточка — брусья длиной 1 вдоль лезвия: растут растяжением, без пересборки.
   Точка — [x, y, z] ножа; мир повёрнут на 180° вокруг Z: лезвие вниз, ось справа */
function barScene(K,o){
  const col=k=>new THREE.Color(...B3_RGB[k].map(v=>v/255)),M=Object.fromEntries(Object.keys(B3_RGB).map(k=>[k,K.mat(col(k),{metalness:.05,roughness:.75})])),red=new THREE.MeshBasicMaterial({color:0xdd1111,side:THREE.DoubleSide});
  const S=barSizes(o),{b,u0,u1,h,t,q,skinW,skinS}=S,e=HANDLE.W/2,p=firstKnife(o),[F,T]=BLADE(),L=T-F,up=Math.min(q,HANDLE.W-u1),end=skinS[skinS.length-1][0];
  const geo=(pos,nor)=>{const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));if(nor)g.setAttribute('normal',new THREE.Float32BufferAttribute(nor,3));return g;};
  // брус вдоль X от 0 до 1. P — сечение [[y, z]…]; flow — точки [с, по], между которыми поверхность гладкая; lines — у каких точек провести ребро, ends — обвести торцы
  function beam(P,m,{flow=[0,0],lines=P.map((_,i)=>i),ends=true}={}){const n=P.length,s=areaS(P)>0?1:-1,pos=[],nor=[],
      N=P.map((a,i)=>{const c=P[(i+1)%n],d=Math.hypot(c[0]-a[0],c[1]-a[1])||1;return [s*(c[1]-a[1])/d,-s*(c[0]-a[0])/d];}),avg=(a,c)=>{const d=Math.hypot(a[0]+c[0],a[1]+c[1])||1;return [(a[0]+c[0])/d,(a[1]+c[1])/d];};
    const tri=(...V)=>(s>0?V:V.reverse()).forEach(([x,y,z,nx,ny,nz])=>{pos.push(x,y,z);nor.push(nx,ny,nz);});
    P.forEach((a,i)=>{const j=(i+1)%n,c=P[j],inside=i>=flow[0]&&i<flow[1],A=inside&&i>flow[0]?avg(N[i-1],N[i]):N[i],C=inside&&i+1<flow[1]?avg(N[i],N[j]):N[i],v=(x,r,w)=>[x,...r,0,...w];
      tri(v(0,a,A),v(0,c,C),v(1,c,C));tri(v(0,a,A),v(1,c,C),v(1,a,A));});
    THREE.ShapeUtils.triangulateShape(P.map(r=>new THREE.Vector2(...r)),[]).forEach(f=>{const V=x=>f.map(i=>[x,...P[i],x?1:-1,0,0]);const ccw=areaS(f.map(i=>P[i]))>0===s>0;tri(...(ccw?V(1):V(1).reverse()));tri(...(ccw?V(0).reverse():V(0)));});
    const edge=[];lines.forEach(i=>edge.push(0,...P[i],1,...P[i]));if(ends)P.forEach((a,i)=>{const c=P[(i+1)%n];[0,1].forEach(x=>edge.push(x,...a,x,...c));});
    const g=new THREE.Mesh(geo(pos,nor),m);g.add(new THREE.LineSegments(geo(edge),K.line));return g;}
  // сечение [от кромки, z] → [y, z]
  const cut=A=>A.map(([u,z])=>[e-u,z]),place=(g,x0,len)=>{g.visible=len>1e-3;g.position.x=x0;g.scale.x=Math.max(len,1e-3);};
  // многоугольники в пространстве; mid — точка внутри детали: грани смотрят от неё
  const faces=(Q,mid,m)=>{const pos=[],nor=[];Q.forEach(P=>{const n=normal3(P),k=n.reduce((s,v,j)=>s+v*(P[0][j]-mid[j]),0)<0?-1:1,R=k<0?P.slice().reverse():P;R.slice(2).forEach((c,i)=>[R[0],R[i+1],c].forEach(r=>{pos.push(...r);nor.push(...n.map(v=>v*k));}));});
    return new THREE.Mesh(geo(pos,nor),m);};
  // плоская полоса шириной w по отрезку на боку ножа, z — над ним
  const strokes=(A,w,z)=>geo(A.flatMap(([x0,y0,x1,y1])=>{const d=Math.hypot(x1-x0,y1-y0),nx=(y0-y1)/d*w/2,ny=(x1-x0)/d*w/2,a=[x0+nx,y0+ny,z],c=[x1+nx,y1+ny,z],k=[x1-nx,y1-ny,z],l=[x0-nx,y0-ny,z];return [...a,...c,...k,...a,...k,...l];}));

  const scene=K.scene(),root=new THREE.Group(),flip=new THREE.Group(),knife=new THREE.Group();root.rotation.z=Math.PI;scene.add(root);root.add(flip);flip.position.x=BAR_TURN;knife.position.x=-BAR_TURN;flip.add(knife);
  let X1;   // конец лезвия у клыка: там кромка кончается скруглением
  // нож: пластина без лезвия, лезвие сразу сведённое, а сверху по клину с каждой стороны — их стачивают
  {const N=p.pts.length,i0=p.pts.findIndex(([x,y],i)=>{const c=p.pts[(i+1)%N];return Math.abs(y-e)<1e-6&&Math.abs(c[1]-e)<1e-6&&x>F&&c[0]<F;});
    X1=p.pts[i0][0];
    const body=K.solid([...p.pts.slice(0,i0+1),[X1,e-b],[F,e-b],[F,e],...p.pts.slice(i0+1)],o.k,M.knife,p.holes.map(K.circle),false);
    // рёбра — по целому контуру, без кромки лезвия: она у клиньев и меняется
    const full=K.solid(p.pts,o.k,M.knife,p.holes.map(K.circle)),W=full.children[0],a=W.geometry.attributes.position.array.slice();for(let i=0;i<a.length;i+=6)if(Math.abs(a[i+1]-e)<1e-4&&Math.abs(a[i+4]-e)<1e-4)[0,3].forEach(j=>{if(a[i+j]>X1-1e-3&&Math.min(a[i],a[i+3])<F)a[i+j]=F;});
    full.geometry.dispose();W.geometry.dispose();W.geometry=geo(a);body.add(W);body.position.z=-h;knife.add(body);}
  const core=beam(cut([[0,0],[b,h],[b,-h]]),M.bevel,{lines:[],ends:false});place(core,F,X1-F);knife.add(core);
  const tip=new THREE.LineSegments(geo([0,e,0,1,e,0]),K.line);knife.add(tip);
  // гравировка — только с одной стороны
  knife.add(new THREE.Mesh(strokes(p.engr.slice(0,-1),.7,h+.12),red));
  // сторона: всё, что на ней растёт и убывает
  const own=k=>M[k].clone(),sides=[1,-1].map(s=>{const g=new THREE.Group(),add=x=>{g.add(x);return x;};g.scale.z=s;knife.add(g);
    const rawM=own('strip'),weldM=own('weld');
    const end3=(x,d,ground)=>{const rim=[[u0,h],...(ground?[...skinS,[u1,h+t]]:[[u0,h+t],[u1,h+t]]),[u1,h]],pt=([u,z],w)=>w?[x+d*q*.7,e-u,h]:[x,e-u,z];
      return add(faces(rim.slice(1).map((a,i)=>[pt(rim[i]),pt(a),pt(a,1),pt(rim[i],1)].filter((r,j,A)=>!A.slice(0,j).some(c=>Math.hypot(...c.map((v,l)=>v-r[l]))<1e-6))).filter(P=>P.length>2),[x,e-(u0+u1)/2,h],M.weld));};
    // торцевой шов, пока растёт: клин вдоль торца от обуха к лезвию
    const endRaw=d=>{const w=add(new THREE.Group()),x=beam([[0,h],[0,h+t],[-d*q*.7,h]],M.weld);w.add(x);x.rotation.z=Math.PI/2;w.position.set(d>0?T:F,e-u1,0);return x;};
    const line=add(new THREE.Mesh(s>0?strokes([[F,e-b,T,e-b]],1.4,h+.14):strokes(Array.from({length:26},(_,i)=>[F+i*10,e-b,F+i*10+6.5,e-b]),1.4,h+.14),red));
    return {g,line,rawM,weldM,
      top:add(beam(cut([[end,h],[end,h+t],[u1,h+t],[u1,h]]),M.strip,{lines:[2,3]})),corner:add(beam(cut([[u0,h],[u0,h+t],[end,h+t],[end,h]]),rawM,{lines:[0,1]})),
      done:add(beam(cut([...skinS,[u1,h+t],[u1,h],[u0,h]]),M.strip,{flow:[0,skinS.length],lines:[skinS.length,skinS.length+1]})),
      back:add(beam(cut([[u1,h],[u1,h+q],[u1+up,h]]),M.weld)),front:add(beam(cut([[b,h],[u0,h+t*.6],[u0,h]]),weldM,{lines:[1]})),frontDone:add(beam(cut([...skinW,[u0,h]]),M.weld,{flow:[0,skinW.length-1],lines:[]})),
      wedge:add(beam(cut([[0,0],[0,h],[b,h]]),M.knife,{lines:[1],ends:false})),endT:endRaw(1),endF:endRaw(-1),endTDone:end3(T,1,true),endFDone:end3(F,-1,true)};});
  // полоски, пока не легли на место: лежат рядом, как на первом рисунке; вторая ждёт переворота
  const loose=[0,1].map(i=>{const g=beam([[0,0],[BAR_W,0],[BAR_W,t],[0,t]],M.strip);g.scale.x=L;root.add(g);const from=[F,e+38*(i+1),-h],to=[i?2*BAR_TURN-T:F,e-u1,h];return k=>{g.visible=k<1;const r=mixP(from,to,k);g.position.set(r[0],r[1],r[2]+30*Math.sin(Math.PI*k));};});
  // рукоять: накладки или труба
  const grip=new THREE.Group(),gripKit=(()=>{const [,P1,P2]=p.axis,len=Math.hypot(P2[0]-P1[0],P2[1]-P1[1]),stub=HANDLE_PROFILES[p.prof].stub;grip.position.set(P1[0],P1[1],0);grip.rotation.z=Math.atan2(P2[1]-P1[1],P2[0]-P1[0]);knife.add(grip);
    if(p.form==='s'){const P=[1,-1].map(s=>{const g=K.box([stub,len],[-e,e],s>0?[h,h+PAD_T]:[-h-PAD_T,-h],M.pad),z=g.position.z;grip.add(g);return k=>{g.position.z=z+s*70*(1-k);};}),f=K.fader(grip);return k=>{P.forEach(m=>m(k));f(Math.min(1,k*3));};}
    const g=K.rodOf([0,0,0],[1,0,0],TUBE_D/2,stub,len,M.tube,32),x=g.position.x;grip.add(g);const f=K.fader(grip);return k=>{g.position.x=x+160*(1-k);f(Math.min(1,k*3));};})();
  // струбцины: у второй стороны нижняя губка — под первой полоской. Скоба подходит со стороны обуха, потом винт
  const clamps=[0,1].map(side=>{const g=new THREE.Group(),screw=new THREE.Group(),y=e-u0-BAR_W/2,Y=-e-10,z=h+t,Z=z+24,lo=-h-(side?t:0),m=M.steel;sides[side].g.add(g);g.add(screw);
    [95,250].forEach(x=>{const X=[x-5,x+5],c=[x,y,z],d=[0,0,1];g.add(K.box(X,[Y,y+5],[lo-9,lo],m),K.box(X,[Y-9,Y],[lo-9,Z+9],m),K.box(X,[Y,y+6],[Z,Z+9],m));screw.add(K.rodOf(c,d,6,0,3,m),K.rodOf(c,d,3,3,Z-z+22,m),K.rodOf([x,y,Z+22],[1,0,0],2,-13,13,m));});
    const f=K.fader(g);return k=>{f(Math.min(1,k*4));g.position.y=-70*(1-span(k,0,.6));screw.position.z=18*(1-span(k,.6,1));};});
  // электрод и болгарка переходят на ту сторону, где работают. Болгарка: диск лежит на снимаемом, корпус — к рукояти
  const tools=new THREE.Group(),rod=K.electrode(tools,30),grinder=new THREE.Group();knife.add(tools);tools.add(grinder);
  grinder.add(K.rodOf([0,0,0],[0,0,1],34,0,3,M.disc,40),K.rodOf([0,0,0],[0,0,1],13,3,32,M.steel),K.rodOf([0,0,21],[-.8,.6,0],12,0,120,M.tool));
  const grind=K.fader(grinder),yellow=col('off');
  function grinderAt(s){if(!s){grind(0);return;}grind(s.on);const a=s.sharp?Math.atan2(h,b):Math.min(deg(35),Math.atan2(t,SKEW[0]+SKEW[1])),c=s.sharp?[e-b/2,h/2]:[e-u0,h+t*.55],d=[-Math.cos(a),Math.sin(a)],n=[Math.sin(a),Math.cos(a)],off=1+(1-s.on)*40;
    grinder.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new THREE.Vector3(-1,0,0),new THREE.Vector3(0,...d),new THREE.Vector3(0,...n)));grinder.position.set(s.x,c[0]+d[0]*29+n[0]*off,c[1]+d[1]*29+n[1]*off);}

  const draw=s=>{flip.rotation.y=s.turn*Math.PI;loose.forEach((m,i)=>m(s.place[i]));gripKit(s.grip);clamps.forEach((m,i)=>m(s.clamp&&s.clamp.side===i?s.clamp.on:0));
    sides.forEach((g,i)=>{const w=s.weld[i],c=s.cut[i],on=s.place[i]>=1,left=on?L-c:0,from=Math.max(F+c,T-w.front);
      place(g.top,F+c,left);place(g.corner,F+c,left);place(g.done,F,c);place(g.back,F,w.back);place(g.front,from,w.front?T-from:0);place(g.frontDone,F,c);
      // торцы: сырой — пока растёт, готовый — когда угол снят до него
      [['endT',w.endT,c>=L],['endF',w.endF,c>0]].forEach(([k,l,cutHere])=>{g[k].visible=l>0&&!cutHere;g[k].scale.x=Math.max(l,1e-3);g[k+'Done'].visible=cutHere;});
      const sharp=(X1-F)*s.sharp[i]/L;place(g.wedge,F+sharp,X1-F-sharp);g.rawM.color.copy(M.strip.color).lerp(yellow,s.warn);g.weldM.color.copy(M.weld.color).lerp(yellow,s.warn);
      if(i)g.line.geometry.setDrawRange(0,6*Math.round(26*s.mark));});
    const l=(X1-F)*Math.max(...s.sharp)/L;tip.visible=l>0;tip.position.x=F;tip.scale.x=Math.max(l,1e-3);
    const tool=s.rod||s.grinder;if(tool)tools.scale.z=tool.side?-1:1;rod(s.rod);grinderAt(s.grinder);K.rd.render(scene,K.cam);};
  const dispose=()=>scene.traverse(x=>{if(x.geometry)x.geometry.dispose();if(x.material&&x.material!==K.line){if(x.material.map)x.material.map.dispose();x.material.dispose();}});
  return {draw,dispose};}

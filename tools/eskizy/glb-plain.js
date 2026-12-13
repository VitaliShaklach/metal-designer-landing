// mesh JSON → GLB без текстуры: сваренные вершины и грани (модель «без цвета» для мастерской). node glb-plain.js in.json out.glb
const fs=require('fs'),[IN,OUT]=[process.argv[2],process.argv[3]],M=JSON.parse(fs.readFileSync(IN,'utf8'));
const K=new Map(),V=[],ix=[];for(let i=0;i<M.V.length;i+=3){const k=[0,1,2].map(j=>M.V[i+j].toFixed(2)).join();if(!K.has(k)){K.set(k,V.length/3);V.push(+M.V[i].toFixed(3),+M.V[i+1].toFixed(3),+M.V[i+2].toFixed(3));}ix.push(K.get(k));}
const F=M.F.map(i=>ix[i]),n=V.length/3;for(let i=0;i<F.length;i+=3)if(new Set(F.slice(i,i+3)).size<3)throw new Error('грань схлопнулась при сварке');
const pos=Buffer.from(new Float32Array(V).buffer),idx=Buffer.from(new Uint16Array(F).buffer),pad=b=>Buffer.concat([b,Buffer.alloc((4-b.length%4)%4)]),bin=Buffer.concat([pos,pad(idx)]);
const ext=f=>[0,1,2].map(k=>{let r=V[k];for(let i=k;i<V.length;i+=3)r=f(r,V[i]);return Math.fround(r);});
const J={asset:{version:'2.0',generator:'shepherd-plus-2'},scene:0,scenes:[{nodes:[0]}],nodes:[{mesh:0}],meshes:[{primitives:[{attributes:{POSITION:0},indices:1}]}],
 bufferViews:[{buffer:0,byteOffset:0,byteLength:pos.length,target:34962},{buffer:0,byteOffset:pos.length,byteLength:F.length*2,target:34963}],buffers:[{byteLength:bin.length}],
 accessors:[{bufferView:0,componentType:5126,count:n,type:'VEC3',min:ext(Math.min),max:ext(Math.max)},{bufferView:1,componentType:5123,count:F.length,type:'SCALAR'}]};
let js=Buffer.from(JSON.stringify(J));js=Buffer.concat([js,Buffer.alloc((4-js.length%4)%4,0x20)]);const h=Buffer.alloc(12);h.writeUInt32LE(0x46546C67,0);h.writeUInt32LE(2,4);h.writeUInt32LE(28+js.length+bin.length,8);
const c=(b,t)=>{const x=Buffer.alloc(8);x.writeUInt32LE(b.length,0);x.writeUInt32LE(t,4);return Buffer.concat([x,b]);};
fs.writeFileSync(OUT,Buffer.concat([h,c(js,0x4E4F534A),c(bin,0x004E4942)]));console.log(OUT,(fs.statSync(OUT).size/1024).toFixed(0)+' КБ','вершин',n,'граней',F.length/3,'высота',ext(Math.max)[1]-ext(Math.min)[1]);

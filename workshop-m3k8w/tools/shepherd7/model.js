// #228: общее для инструментов «Овчарка 7 — оригинал» — модель (ORIG.shepherd5 из js/orig-shepherd5.js), текстура (img/orig-shepherd5.png, та же, что у кальки «Текстура»),
// функции мастерской (ow-core.js и др.) через vm — те же, что у страницы. Ничего не меняет.
const fs=require('fs'),path=require('path'),vm=require('vm'),zlib=require('zlib');
const WS=path.join(__dirname,'../..'),ID='shepherd7_orig',NAME='Овчарка 7 — оригинал';

// PNG 8 бит, без чересстрочности: серый, RGB, RGBA, серый+альфа → {W, H, data RGBA, строка 0 — верх} (как getImageData)
function readPng(f){const b=fs.readFileSync(f);let o=8,W,H,bd,ct,il;const idat=[];
  while(o<b.length){const n=b.readUInt32BE(o),t=b.toString('ascii',o+4,o+8),d=b.subarray(o+8,o+8+n);o+=12+n;
    if(t==='IHDR'){W=d.readUInt32BE(0);H=d.readUInt32BE(4);bd=d[8];ct=d[9];il=d[12];}else if(t==='IDAT')idat.push(d);else if(t==='IEND')break;}
  if(bd!==8||il)throw new Error('PNG: нужен 8 бит без чересстрочности');
  const ch={0:1,2:3,4:2,6:4}[ct];if(!ch)throw new Error('PNG: палитра не поддержана');
  const raw=zlib.inflateSync(Buffer.concat(idat)),st=W*ch,out=new Uint8Array(W*H*4),prev=new Uint8Array(st),cur=new Uint8Array(st);
  for(let y=0;y<H;y++){const f0=raw[y*(st+1)],r=raw.subarray(y*(st+1)+1,(y+1)*(st+1));
    for(let x=0;x<st;x++){const a=x>=ch?cur[x-ch]:0,u=prev[x],c=x>=ch?prev[x-ch]:0;let v=r[x];
      if(f0===1)v+=a;else if(f0===2)v+=u;else if(f0===3)v+=(a+u)>>1;else if(f0===4){const p=a+u-c,pa=Math.abs(p-a),pb=Math.abs(p-u),pc=Math.abs(p-c);v+=pa<=pb&&pa<=pc?a:pb<=pc?u:c;}
      cur[x]=v&255;}
    for(let x=0;x<W;x++){const s=x*ch,d=(y*W+x)*4;if(ch<3){out[d]=out[d+1]=out[d+2]=cur[s];out[d+3]=ch===2?cur[s+1]:255;}else{out[d]=cur[s];out[d+1]=cur[s+1];out[d+2]=cur[s+2];out[d+3]=ch===4?cur[s+3]:255;}}
    prev.set(cur);}
  return {W,H,data:out};}
// RGBA {W,H,data} → PNG (для отладочных картинок)
function writePng(f,px){const {W,H,data}=px,raw=Buffer.alloc((W*4+1)*H);for(let y=0;y<H;y++){raw[y*(W*4+1)]=0;Buffer.from(data.buffer,data.byteOffset+y*W*4,W*4).copy(raw,y*(W*4+1)+1);}
  const crcT=new Int32Array(256).map((_,n)=>{let c=n;for(let k=0;k<8;k++)c=c&1?0xedb88320^(c>>>1):c>>>1;return c;}),crc=b=>{let c=-1;for(const x of b)c=crcT[(c^x)&255]^(c>>>8);return (c^-1)>>>0;};
  const chunk=(t,d)=>{const l=Buffer.alloc(4);l.writeUInt32BE(d.length);const td=Buffer.concat([Buffer.from(t,'ascii'),d]),c=Buffer.alloc(4);c.writeUInt32BE(crc(td));return Buffer.concat([l,td,c]);};
  const h=Buffer.alloc(13);h.writeUInt32BE(W,0);h.writeUInt32BE(H,4);h[8]=8;h[9]=6;
  fs.writeFileSync(f,Buffer.concat([Buffer.from([137,80,78,71,13,10,26,10]),chunk('IHDR',h),chunk('IDAT',zlib.deflateSync(raw)),chunk('IEND',Buffer.alloc(0))]));}

// функции страницы: mesh, tlines, markup, ow-core + константы owork.js (OW_SEAM) без самого owork.js (он про DOM)
function ctx(){const c={console,Math,TextDecoder,Blob,window:{}};vm.createContext(c);
  for(const f of ['mesh','tlines','markup','ow-core'])vm.runInContext(fs.readFileSync(path.join(WS,'js',f+'.js'),'utf8'),c);
  const ow=fs.readFileSync(path.join(WS,'js/owork.js'),'utf8'),m=ow.match(/const OW_SEAM=\[([\d.]+),([\d.]+)\]/);if(!m)throw new Error('OW_SEAM не найден в owork.js');
  c.OW_SEAM=[+m[1],+m[2]];
  const ph=ow.match(/OW_PHOTO_SEAM=\[([\d.]+),([\d.]+)\]/);c.OW_PHOTO_SEAM=ph?[+ph[1],+ph[2]]:null;
  return c;}
function loadModel(){const c=ctx(),src=fs.readFileSync(path.join(WS,'js/orig-shepherd5.js'),'utf8');vm.runInContext(src.replace(/window\.ORIG/g,'ORIG_W'),Object.assign(c,{ORIG_W:undefined}));
  const r=c.ORIG.shepherd5,u8=s=>{const b=Buffer.from(s,'base64');return new Uint8Array(b.buffer,b.byteOffset,b.length).slice();};
  const V=new Float32Array(u8(r.V).buffer),T=new Float32Array(u8(r.T).buffer),F=new Uint32Array(u8(r.F).buffer);
  return {c,V,T,F,tex:path.join(WS,r.tex)};}
function loadPhotos(c){const src=fs.readFileSync(path.join(WS,'js/photos-shepherd7.js'),'utf8');vm.runInContext(src.replace(/window\.PHOTOS/g,'PHOTOS_W'),Object.assign(c,{PHOTOS_W:undefined}));
  return c.PHOTOS.shepherd7.map(p=>({...p,px:readPng(path.join(WS,p.img)),head:p.head&&{...p.head,px:readPng(path.join(WS,p.head.img))}}));}
function artFile(c,mk,note){c.mk=mk;return JSON.stringify({type:'md-art',v:1,ow:{src:'fig',id:ID,name:NAME},name:NAME,...(note?{note}:{}),mk:JSON.parse(vm.runInContext('mkSave(mk)',c))});}

module.exports={readPng,writePng,ctx,loadModel,loadPhotos,artFile,WS,ID,NAME};

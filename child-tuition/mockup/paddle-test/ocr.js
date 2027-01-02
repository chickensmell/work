// 패들(PP-OCRv5 가벼운 모델) 브라우저 판독: 글자 찾기(det) + 한국어 읽기(rec). 그림은 밖으로 보내지 않음.
const OCR=(()=>{let det=null,rec=null,dict=null;
 async function init(base){ if(det) return; ort.env.wasm.numThreads=1; ort.env.wasm.proxy=false;
  ort.env.wasm.wasmPaths={mjs:new URL('ort-wasm-simd-threaded.mjs',base).href,wasm:new URL('ort-wasm-simd-threaded.wasm',base).href};
  const [d,r,t]=await Promise.all([fetch(new URL('det5.onnx',base)).then(x=>x.arrayBuffer()),fetch(new URL('rec_ko.onnx',base)).then(x=>x.arrayBuffer()),fetch(new URL('dict_ko.txt',base)).then(x=>x.text())]);
  det=await ort.InferenceSession.create(d,{executionProviders:['wasm']}); rec=await ort.InferenceSession.create(r,{executionProviders:['wasm']});
  dict=['',...t.replace(/\r/g,'').split('\n').filter((l,i,a)=>!(i===a.length-1&&l==='')),' ']; }
 function px(src){const c=document.createElement('canvas');c.width=src.width;c.height=src.height;c.getContext('2d').drawImage(src,0,0);return c;}
 async function detect(src,side){ const W0=src.width,H0=src.height,sc=Math.min(1,side/Math.max(W0,H0));
  const W=Math.max(32,Math.round(W0*sc/32)*32),H=Math.max(32,Math.round(H0*sc/32)*32);
  const c=document.createElement('canvas');c.width=W;c.height=H;const g=c.getContext('2d');g.drawImage(src,0,0,W,H);const d=g.getImageData(0,0,W,H).data;
  const m=[.485,.456,.406],sd=[.229,.224,.225],a=new Float32Array(3*W*H);for(let i=0;i<W*H;i++)for(let k=0;k<3;k++)a[k*W*H+i]=(d[i*4+k]/255-m[k])/sd[k];
  const o=await det.run({[det.inputNames[0]]:new ort.Tensor('float32',a,[1,3,H,W])});const p=o[det.outputNames[0]].data;
  const lab=new Int32Array(W*H),boxes=[];let n=0;
  for(let i=0;i<W*H;i++){ if(p[i]<=.3||lab[i])continue; n++; const q=[i];lab[i]=n; let x0=W,y0=H,x1=0,y1=0,cnt=0,sum=0;
   while(q.length){const j=q.pop(),x=j%W,y=(j/W)|0;cnt++;sum+=p[j];if(x<x0)x0=x;if(x>x1)x1=x;if(y<y0)y0=y;if(y>y1)y1=y;
    if(x>0&&p[j-1]>.3&&!lab[j-1]){lab[j-1]=n;q.push(j-1);} if(x<W-1&&p[j+1]>.3&&!lab[j+1]){lab[j+1]=n;q.push(j+1);}
    if(y>0&&p[j-W]>.3&&!lab[j-W]){lab[j-W]=n;q.push(j-W);} if(y<H-1&&p[j+W]>.3&&!lab[j+W]){lab[j+W]=n;q.push(j+W);} }
   if(cnt<6||sum/cnt<.6)continue; const bw=x1-x0+1,bh=y1-y0+1,off=bw*bh*1.5/(2*(bw+bh));
   boxes.push({x:Math.max(0,(x0-off)*W0/W),y:Math.max(0,(y0-off)*H0/H),w:Math.min(W0,(bw+2*off)*W0/W),h:Math.min(H0,(bh+2*off)*H0/H),ds:sum/cnt}); }
  boxes.sort((a,b)=>Math.abs(a.y-b.y)<Math.min(a.h,b.h)/2?a.x-b.x:a.y-b.y); return {boxes,W,H}; }
 async function read(src,b){ const H=48,w=Math.max(8,Math.min(1600,Math.round(b.w*H/b.h)));const c=document.createElement('canvas');c.width=w;c.height=H;const g=c.getContext('2d');
  g.drawImage(src,b.x,b.y,b.w,b.h,0,0,w,H);const d=g.getImageData(0,0,w,H).data,a=new Float32Array(3*w*H);
  for(let i=0;i<w*H;i++)for(let k=0;k<3;k++)a[k*w*H+i]=(d[i*4+k]/255-.5)/.5;
  const o=await rec.run({[rec.inputNames[0]]:new ort.Tensor('float32',a,[1,3,H,w])});const t=o[rec.outputNames[0]],[_,T,C]=t.dims,p=t.data;
  let s='',conf=[],prev=-1; for(let i=0;i<T;i++){let mi=0,mv=-1;for(let j=0;j<C;j++){const v=p[i*C+j];if(v>mv){mv=v;mi=j;}} if(mi!==0&&mi!==prev){s+=dict[mi]||'';conf.push(mv);} prev=mi;}
  return {text:s,conf:conf.length?conf.reduce((x,y)=>x+y,0)/conf.length:0}; }
 async function page(src,side=2400){ const t0=performance.now(); const {boxes}=await detect(src,side); const t1=performance.now(); const lines=[];
  for(const b of boxes){ if(b.w<4||b.h<4)continue; const r=await read(src,b); if(r.text.trim()) lines.push({...r,box:[b.x/src.width,b.y/src.height,(b.x+b.w)/src.width,(b.y+b.h)/src.height]}); }
  return {lines,detMs:Math.round(t1-t0),recMs:Math.round(performance.now()-t1)}; }
 return {init,page};})();

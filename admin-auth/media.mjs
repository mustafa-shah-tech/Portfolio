export const MAX_MEDIA_BYTES=256*1024;
export const MAX_MEDIA_COUNT=20;
const signature=[137,80,78,71,13,10,26,10];
const crcTable=Uint32Array.from({length:256},(_,i)=>{let c=i;for(let k=0;k<8;k++)c=(c&1)?(0xedb88320^(c>>>1)):c>>>1;return c>>>0;});
function crc(bytes,start,end){let c=0xffffffff;for(let i=start;i<end;i++)c=crcTable[(c^bytes[i])&255]^(c>>>8);return (c^0xffffffff)>>>0;}
export function inspectPng(bytes){
 if(!(bytes instanceof Uint8Array)||bytes.length<57||bytes.length>MAX_MEDIA_BYTES||!signature.every((n,i)=>bytes[i]===n))throw Error('Invalid PNG signature or size');
 const view=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);
 let pos=8,width=0,height=0,depth=0,color=0,header=false,ended=false,data=false,palette=false;
 const compressed=[];
 while(pos<bytes.length){
  if(pos+12>bytes.length)throw Error('Truncated PNG');
  const n=view.getUint32(pos),type=String.fromCharCode(...bytes.subarray(pos+4,pos+8));
  if(n>bytes.length-pos-12||crc(bytes,pos+4,pos+8+n)!==view.getUint32(pos+8+n))throw Error('Invalid PNG chunk');
  const start=pos+8;
  if(!header&&type!=='IHDR')throw Error('Missing PNG header');
  if(type==='IHDR'){
   if(header||n!==13)throw Error('Invalid PNG header');
   width=view.getUint32(start);height=view.getUint32(start+4);depth=bytes[start+8];color=bytes[start+9];
   if(!width||!height||width>2048||height>2048||width*height>1048576||depth!==8||![0,2,3,4,6].includes(color)||bytes[start+10]!==0||bytes[start+11]!==0||bytes[start+12]!==0)throw Error('Unsupported PNG dimensions or format');
   header=true;
  }else if(type==='PLTE'){
   if(palette||data||n<3||n>768||n%3||[0,4].includes(color))throw Error('Invalid PNG palette');palette=true;
  }else if(type==='IDAT'){
   if(color===3&&!palette)throw Error('Missing PNG palette');
   compressed.push(bytes.slice(start,start+n));data=true;
  }else if(type==='IEND'){
   if(n||!data||pos+12!==bytes.length)throw Error('Invalid PNG ending');ended=true;
  }else throw Error('PNG ancillary metadata or unsupported chunk; export a metadata-free PNG');
  pos+=n+12;
 }
 if(!ended)throw Error('Missing PNG ending');
 return {width,height,depth,color,compressed};
}
export async function validateMedia(req){
 const name=req.headers.get('X-Media-Name')||'';
 if(!/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,79}\.png$/.test(name))throw Error('Use a simple PNG filename without directories');
 if(req.headers.get('Content-Type')!=='image/png')throw Error('Only image/png accepted');
 const declared=req.headers.get('Content-Length');
 if(declared!==null&&(!/^\d+$/.test(declared)||Number(declared)>MAX_MEDIA_BYTES))throw Error('File too large');
 if(!req.body)throw Error('Missing file');
 const reader=req.body.getReader(),chunks=[];let size=0;
 try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>MAX_MEDIA_BYTES){await reader.cancel();throw Error('File too large');}chunks.push(value);}}finally{reader.releaseLock();}
 const bytes=new Uint8Array(size);let offset=0;for(const chunk of chunks){bytes.set(chunk,offset);offset+=chunk.length;}
 const {width,height,color,compressed}=inspectPng(bytes);
 const channels={0:1,2:3,3:1,4:2,6:4}[color],stride=width*channels+1,expected=stride*height;
 const stream=new Blob(compressed).stream().pipeThrough(new DecompressionStream('deflate')).getReader();
 let count=0;
 try{while(true){const {done,value}=await stream.read();if(done)break;if(count+value.length>expected){await stream.cancel();throw Error('PNG decompression limit exceeded');}for(let i=0;i<value.length;i++)if((count+i)%stride===0&&value[i]>4)throw Error('Invalid PNG filter');count+=value.length;}}finally{await stream.cancel().catch(()=>{});stream.releaseLock();}
 if(count!==expected)throw Error('Invalid PNG image data');
 const sha=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('');
 return {name,width,height,size,sha,bytes};
}
export function mediaPage(){return '<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex,nofollow"><title>Local media</title><style>body{font:16px/1.5 system-ui;background:#0d1623;color:#edf4ff;max-width:900px;margin:auto;padding:1rem}a{color:#91baff}button,input{margin:.5rem}li{margin:.5rem;overflow-wrap:anywhere}</style><main><a href="/admin">Overview</a><h1>Local media drafts</h1><p>Metadata-free PNG only, up to 256 KiB, maximum 20 files. Existing public assets are not changed. Do not upload private information.</p><label for="file">PNG file</label><input id="file" type="file" accept="image/png"><button id="upload" disabled>Save local file</button><p role="status" id="status"></p><ul id="items"></ul></main><script src="/admin/media.js"></script></html>';}
export const mediaScript=`const q=id=>document.getElementById(id);let csrf='';
async function refresh(){const r=await fetch('/api/media');if(!r.ok)throw Error('List failed');q('items').replaceChildren();for(const item of (await r.json()).items){const li=document.createElement('li'),a=document.createElement('a');a.href='/api/media/'+item.id;a.textContent=item.name;a.download=item.name;li.append(a,document.createTextNode(' — '+item.width+' × '+item.height+'; '+item.size+' bytes'));q('items').append(li);}}
q('upload').onclick=async()=>{const f=q('file').files[0];if(!f)return;q('upload').disabled=true;try{const r=await fetch('/api/media',{method:'POST',headers:{'Content-Type':f.type,'X-Media-Name':f.name,'X-CSRF-Token':csrf},body:f});if(!r.ok)throw Error((await r.text()).slice(0,200));q('status').textContent='Saved locally';await refresh();}catch(e){q('status').textContent=e.message;}finally{q('upload').disabled=false;}};
(async()=>{const s=await fetch('/auth/session');if(!s.ok)throw Error('Sign in required');csrf=s.headers.get('X-CSRF-Token');await refresh();q('upload').disabled=false;})().catch(e=>q('status').textContent=e.message);
`;

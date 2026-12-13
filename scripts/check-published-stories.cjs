'use strict';
// Static GETs only. No DOM, JS, analytics, counter endpoints, CMS or publishing calls.
const fs=require('node:fs');
const path=require('node:path');
const assert=require('node:assert/strict');
const seo=require('./search-discovery.js');
const {dimensions}=require('./build-search-discovery.cjs');
const articles=seo.rows(require('../articles.json'));
const origin='https://databrew.co.kr/';
const local=p=>fs.readFileSync(path.join(__dirname,'..',p));
const normalize=b=>b.toString('utf8').replace(/\r\n/g,'\n');
async function get(p,kind) {
  const url=new URL(p,origin);
  assert.equal(url.origin,new URL(origin).origin);
  const r=await fetch(url,{redirect:'error',cache:'no-store',signal:AbortSignal.timeout(15000)});
  assert.equal(r.status,200,p+' HTTP '+r.status);
  assert.ok((r.headers.get('content-type')||'').startsWith(kind),p+' content type');
  assert.doesNotMatch(r.headers.get('x-robots-tag')||'',/noindex|noimageindex|max-image-preview\s*:\s*(none|standard)/i);
  return Buffer.from(await r.arrayBuffer());
}
const queue=[];
const count={articles:0,images:0,policies:0,collections:0};
function htmlTask(p,group){
  queue.push([p||'/',async()=>{
    const b=await get(p,'text/html');
    if(normalize(b)!==normalize(local(p+'index.html')))throw Error('HTML differs from build');
    count[group]++;
  }]);
}
for(const a of articles){
  seo.validate(a);
  htmlTask(a.url,'articles');
  const img=a.representative;
  queue.push([img.path,async()=>{
    const b=await get(img.path,'image/');
    assert.deepEqual(dimensions(b),[img.width,img.height]);
    if(!local(img.path).equals(b))throw Error('Image differs from build');
    count.images++;
  }]);
}
for(const s of Object.keys(seo.policies))htmlTask(s+'/','policies');
for(const p of ['','stories/','now/'])htmlTask(p,'collections');
async function worker(){
  while(queue.length){
    const [name,run]=queue.shift();
    try{await run();}catch(err){process.exitCode=1;console.error(name,err.message);}
  }
}
Promise.all(Array.from({length:3},worker)).then(()=>console.log(JSON.stringify(count)));

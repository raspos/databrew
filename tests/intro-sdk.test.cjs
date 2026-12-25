const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),crypto=require('node:crypto');
test('approved introduction pages have one shared loader and route to the hub',()=>{
 const sdk=fs.readFileSync('databrew-analytics.js','utf8').replaceAll('\r\n','\n');
 const ctx={};vm.runInNewContext(sdk,ctx);
 const {pilotProject,projectIntroductions}=ctx.databrewPilot;
 const intros=fs.readdirSync('projects').filter(id=>fs.existsSync('projects/'+id+'/index.html')).sort();
 assert.deepEqual([...projectIntroductions].sort(),intros);
 assert.equal(intros.length,39);
 const hash=crypto.createHash('sha256').update(sdk).digest('hex').slice(0,12);
 assert.ok(fs.readFileSync('analytics.js','utf8').includes('databrew-analytics.js?v='+hash));
 for(const id of intros){
  const html=fs.readFileSync('projects/'+id+'/index.html','utf8');
  assert.equal((html.match(/<script[^>]+src="[^"]*\/(?:analytics|detail)\.js(?:\?[^"]*)?"/g)||[]).length,1,id);
  const info=pilotProject('databrew.co.kr','/projects/'+id+'/');
  assert.equal(info?.project,'databrew');assert.equal(info?.type,'project');
 }
 for(const p of ['/projects/prototype/','/projects/bokwatch/secret','/admin/','/api/','/studio/'])assert.equal(pilotProject('databrew.co.kr',p),null);
});

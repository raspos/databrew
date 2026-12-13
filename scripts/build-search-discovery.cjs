'use strict';
const fs = require('node:fs');
const path = require('node:path');
const seo = require('./search-discovery.js');
const editorial = require('./editorial.cjs');
const charts = require('./story-charts.json');
const root = path.resolve(__dirname, '..');
const read = p => fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');

function dimensions(b) {
  if (b.subarray(0,8).toString('hex')==='89504e470d0a1a0a' && b.toString('ascii',12,16)==='IHDR') {
    return [b.readUInt32BE(16),b.readUInt32BE(20)];
  }
  if (b.toString('ascii',8,12)==='WEBP') {
    switch (b.toString('ascii',12,16)) {
      case 'VP8X': return [b.readUIntLE(24,3)+1,b.readUIntLE(27,3)+1];
      case 'VP8L': return [(b.readUInt16LE(21)&16383)+1,((b.readUInt32LE(21)>>>14)&16383)+1];
      case 'VP8 ': return [b.readUInt16LE(26)&16383,b.readUInt16LE(28)&16383];
    }
  }
  if (b.readUInt16BE(0)===0xffd8) {
    for(let i=2;i<b.length-9 && b[i]===255;) {
      if (b[i+1]===255) {i++;continue;}
      if ([192,193,194,195,197,198,199,201,202,203,205,206,207].includes(b[i+1])) {
        return [b.readUInt16BE(i+7),b.readUInt16BE(i+5)];
      }
      if (b[i+1]===218) break;
      i+=2+b.readUInt16BE(i+2);
    }
  }
  throw Error('Unknown image format');
}

function assertImage(a,h) {
  seo.validate(a);
  const img = a.representative;
  const [w,ht] = dimensions(fs.readFileSync(path.join(root,img.path)));
  if (w!==img.width || ht!==img.height) throw Error(img.path+' does not match its recorded size');
  if (img.path!==a.url+'preview.png') return;
  const [title, ,unit,points] = charts[a.id];
  const text = seo.plain(seo.body(h)).replace(/,/g,'').replace(/4만5000/g,'4.5만');
  for (const val of Object.values(points)) {
    for (const fact of String(val).split(' · ')) {
      if(!text.includes(fact.replace(/^-/,'') )) throw Error(a.id+': missing source for '+fact);
    }
  }
  const alt = title+' · '+Object.entries(points).map(([k,v])=>k+' '+v+unit).join(', ');
  if (alt!==img.alt) throw Error('Outdated chart caption '+img.path);
}

function generate() {
  const list=JSON.parse(read('articles.json')), htmls={}, outputs={};
  const articles=seo.rows(list);
  if (new Set(articles.map(a=>a.url)).size!==list.filter(a=>!/^https?:\/\/\S+$/.test(a.url)).length)
    throw Error('Duplicate, missing or invalid local article');
  for (const a of articles) {
    const p=a.url+'index.html', h=read(p);
    assertImage(a,h);
    htmls[a.url]=h;
    outputs[p]=seo.enrich(a,h);
  }
  outputs['rss.xml']=seo.feed(list,htmls);
  outputs['sitemap.xml']=seo.sitemap(list,read('sitemap.xml'));
  outputs['stories/index.html']=seo.archive(list,read('stories/index.html'));
  outputs['index.html']=seo.footer(seo.largePreview(read('index.html')));
  outputs['now/index.html']=seo.footer(seo.largePreview(read('now/index.html')));
  for (const slug of Object.keys(seo.policies)) outputs[slug+'/index.html']=editorial(slug);
  return outputs;
}

if(require.main===module) {
  const check=process.argv.includes('--check'), stale=[];
  for (const [p,content] of Object.entries(generate())) {
    const file=path.join(root,p);
    if(fs.existsSync(file)&&read(p)===content)continue;
    stale.push(p);
    if (!check) {
      fs.mkdirSync(path.dirname(file),{recursive:true});
      fs.writeFileSync(file,content,'utf8');
    }
  }
  console.log(stale.length?stale.join('\n'):'Search discovery up to date');
  if(check&&stale.length)process.exitCode=1;
}
module.exports={dimensions,generate};

'use strict';
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const seo = require('../scripts/search-discovery.js');
const {generate,dimensions} = require('../scripts/build-search-discovery.cjs');
const list = require('../articles.json');
const root = path.resolve(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const site = 'https://databrew.co.kr/';

function schema(h) {
  const tags = [...h.matchAll(/<script type="application\/ld\+json" id="databrew-article-schema">([\s\S]*?)<\/script>/g)];
  assert.equal(tags.length,1);
  return JSON.parse(tags[0][1]);
}

function policies(h) {
  const nav=h.match(/<nav data-databrew-policies\b[^>]*>([\s\S]*?)<\/nav>/g);
  assert.equal(nav?.length,1);
  assert.deepEqual([...nav[0].matchAll(/href="([^"]+)"/g)].map(m=>m[1]),['/about/','/editorial-policy/','/contact/','/privacy/']);
  assert.equal(seo.plain(nav[0]).replace(/\s/g,''),'ABOUT·편집원칙·문의·개인정보처리방침');
  assert.equal(seo.footer(h),h);
}

for(const a of seo.rows(list)) {
  test(a.id+' metadata, visible byline, canonical, dates and preview',()=>{
    const h = read(a.url+'index.html'), data = schema(h);
    assert.equal(data['@type'],'Article');
    assert.equal(data.headline,a.title);
    assert.equal(data.description,a.summary);
    assert.equal(data.author.name,a.author||a.outlet);
    assert.equal(data.publisher.name,'databrew');
    assert.equal(data.datePublished,a.date);
    assert.equal(data.dateModified,a.updated||a.date);
    assert.equal(data.url,site+a.url);
    assert.equal(data.mainEntityOfPage['@id'],data.url);
    assert.ok(seo.plain(h.match(/<h1\b[^>]*>[\s\S]*?<\/h1>/)[0]).includes(a.title));
    assert.ok(h.match(/class="byline"[^>]*>([^<]+)/)[1].includes(data.author.name));
    assert.equal(h.match(/rel="canonical"/g).length,1);
    assert.ok(h.includes('rel="canonical" href="'+data.url+'"'));
    assert.equal(h.match(/name="robots"/g).length,1);
    assert.ok(h.includes('max-image-preview:large'));
    assert.equal(h.match(/property="og:image"/g).length,1);
    assert.equal(h.match(/property="og:image" content="([^"]+)"/)[1],data.image.url);
    assert.equal(h.match(/name="twitter:image" content="([^"]+)"/)[1],data.image.url);
    assert.equal(data.image.url,site+a.representative.path);
    const [width,height]=dimensions(fs.readFileSync(path.join(root,a.representative.path)));
    assert.ok(width>=1200 && width*9===height*16);
    assert.equal(width,data.image.width);
    assert.equal(height,data.image.height);
    assert.ok(h.includes('data-databrew-source'));
    assert.ok(h.includes('detail.js'));
    policies(h);
    assert.ok(seo.enrich(a,h)===h);
  });
}

test('preview preserves robots directives and never changes excluded pages',()=>{
  for(const directive of ['noindex,follow','none','noindex, nofollow']) {
    const h='<meta content="'+directive+'" name="robots"></head>';
    assert.equal(seo.largePreview(h),h);
  }
  const source='<meta name="robots" content="index, noarchive, max-snippet:60, max-image-preview:standard"></head>';
  assert.equal(seo.largePreview(source),source.replace('standard','large'));
  assert.throws(()=>seo.largePreview(source+source));
});

test('preflight rejects absent rights, undersized, wrong aspect, offsite or incomplete input',()=>{
  const a=seo.rows(list)[0];
  for(const k of [{image:null,representative:null},{date:'2026-02-30'},{updated:'1900-01-01'},{summary:''},{outlet:''},{url:'articles/../'}])
    assert.throws(()=>seo.validate({...a,...k}));
  for(const k of [{width:1199},{height:350},{alt:' '},{source:''},{credit:''},{rights:''},{path:'https://example.org/photo.jpg'},{path:'shots/../a.jpg'}])
    assert.throws(()=>seo.validate({...a,representative:{...a.representative,...k}}));
});

test('metadata is escaped and JSON-LD cannot close the script element',()=>{
  const a = {...seo.rows(list)[0],title:'<b>" & </script><script>alert(0)</script>'};
  const h=seo.articleMeta(a);
  assert.equal(schema(h).headline,a.title);
  assert.equal(h.match(/<script/g).length,1);
});

test('build reproduces committed outputs, article and policy URLs are listed, external media stay out of RSS',()=>{
  for(const [p,h] of Object.entries(generate())) assert.ok(read(p)===h,p);
  for(const slug of Object.keys(seo.policies)) {
    const p=slug+'/index.html';
    assert.ok(read('sitemap.xml').includes('<loc>'+site+slug+'/</loc>'));
    assert.ok(read(p).includes('rel="canonical" href="'+site+slug+'/"'));
    policies(read(p));
  }
  for(const a of seo.rows(list)) {
    assert.ok(read('sitemap.xml').includes('<loc>'+site+a.url+'</loc>'));
    assert.equal(read('rss.xml').includes('<link>'+site+a.url+'</link>'),a.outlet!=='중앙일보');
  }
  for(const p of ['index.html','stories/index.html','now/index.html']) {
    const h=read(p);
    policies(h);
    assert.ok(h.includes('max-image-preview:large'));
    assert.ok(!h.includes('databrew-article-schema'));
  }
});

test('CMS checks image and source before writes, preserves publication date',async()=>{
  const h=read('admin/index.html');
  for(const m of h.matchAll(/<script[^>]*>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
  const a=structuredClone(seo.rows(list)[0]);
  const values={fCover:'preview.png',fCoverAlt:'표',fCredit:'databrew',fSource:'기사',fRights:'original',fSourceNote:'기사 기준일',fAiNote:'기록 없음'};
  const ctx={DataBrewSEO:seo,cur:a,originalSource:'old',renderPage:a=>a,kstDay:()=>a.date,SITE:site,
    Image:class {naturalWidth=1600;naturalHeight=900;async decode(){}},
    $:key=>({value:values[key],checked:values.checked})};
  vm.createContext(ctx);
  vm.runInContext(h.slice(h.indexOf('async function prepareStory'),h.indexOf('function save()')),ctx);
  await assert.rejects(ctx.prepareStory(a,'old',[],true),/출처/);
  values.checked=true;
  const out=await ctx.prepareStory(a,'old',[],true);
  assert.equal(out.date,a.date);
  assert.equal(out.updated,list.find(b=>b.id===a.id).updated);
  ctx.Image=class {async decode(){throw Error('missing');}};
  await assert.rejects(ctx.prepareStory(a,'edited',[],true),/열리지/);
  ctx.originalSource=null;
  await assert.rejects(ctx.prepareStory(a,'edited',[],true),/덮어쓰기/);
});

test('reader navigation is distinct from all seven indexed pages',()=>{
  assert.equal(Object.keys(seo.policies).length,7);
  assert.equal(Object.keys(seo.footerLinks).length,4);
  const about=read('about/index.html');
  for (const path of ['/#watch','/#craft','/stories/','https://people.databrew.co.kr/','/#videos','/now/','/author/'])
    assert.ok(about.includes('href="'+path+'"'),path);
  assert.ok(about.includes('데이터로 세상을 읽고, AI로 저널리즘의 가능성을 넓힙니다.'));
  for (const path of ['/data-methodology/','/ai-policy/','/corrections/'])
    assert.ok(read('editorial-policy/index.html').includes('href="'+path+'"'));
  assert.match(read('contact/index.html'),/비공개 취재 자료/);
  assert.match(read('corrections/index.html'),/href="\/contact\/"/);
  assert.match(read('author/index.html'),/프로딴짓러/);
  assert.doesNotMatch(read('author/index.html'),/중앙일보|mailto:/);
});
